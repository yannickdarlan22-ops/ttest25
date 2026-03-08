use std::path::PathBuf;
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

fn find_sidecar(base: &PathBuf) -> Option<PathBuf> {
    for name in ["worker-agent.exe", "worker-agent-x86_64-pc-windows-msvc.exe"] {
        let p = base.join(name);
        if p.exists() {
            return Some(p);
        }
    }
    None
}

fn spawn_hidden(path: &PathBuf) {
    let mut cmd = Command::new(path);
    cmd.current_dir(path.parent().unwrap_or(path.as_path()));

    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let _ = cmd.spawn();
}

pub fn run() {
    tauri::Builder::default()
        .setup(|_app| {
            let _ = Command::new("taskkill").args(["/F", "/IM", "worker-agent.exe"]).output();
            std::thread::sleep(std::time::Duration::from_millis(500));

            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            let dir = exe.parent().ok_or("exe parent introuvable")?.to_path_buf();
            if let Some(sidecar) = find_sidecar(&dir) {
                spawn_hidden(&sidecar);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running worker-agent UI");
}
