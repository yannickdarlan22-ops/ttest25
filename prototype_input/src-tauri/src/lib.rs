use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Command, Stdio};

#[cfg(windows)]
use std::os::windows::process::CommandExt;

fn find_sidecar(base: &PathBuf) -> Option<PathBuf> {
    for name in ["lb-server.exe", "lb-server-x86_64-pc-windows-msvc.exe"] {
        let p = base.join(name);
        if p.exists() {
            return Some(p);
        }
    }
    None
}

fn port_open(port: u16) -> bool {
    TcpStream::connect(("127.0.0.1", port)).is_ok()
}

fn spawn_hidden(path: &PathBuf) {
    let mut cmd = Command::new(path);
    cmd.current_dir(path.parent().unwrap_or(path.as_path()))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let _ = cmd.spawn();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .setup(|_app| {
            if port_open(8090) {
                return Ok(());
            }

            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            let dir = exe.parent().ok_or("exe parent introuvable")?.to_path_buf();
            if let Some(sidecar) = find_sidecar(&dir) {
                spawn_hidden(&sidecar);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
