use tauri::Manager;
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::CommandChild;
use std::sync::{Arc, Mutex};

pub struct LbServer(pub Arc<Mutex<Option<CommandChild>>>);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .setup(|app| {
            // Tuer tout lb-server zombie d'une session précédente
            let _ = std::process::Command::new("taskkill")
                .args(["/F", "/IM", "lb-server.exe"])
                .output();

            // Laisser le port se libérer
            std::thread::sleep(std::time::Duration::from_millis(800));

            // Démarrer lb-server comme sidecar
            match app.shell().sidecar("lb-server") {
                Ok(sidecar) => {
                    match sidecar.spawn() {
                        Ok((_rx, child)) => {
                            app.manage(LbServer(Arc::new(Mutex::new(Some(child)))));
                        }
                        Err(e) => {
                            eprintln!("[lb-server] Erreur spawn: {e}");
                            app.manage(LbServer(Arc::new(Mutex::new(None))));
                        }
                    }
                }
                Err(e) => {
                    eprintln!("[lb-server] Sidecar introuvable: {e}");
                    app.manage(LbServer(Arc::new(Mutex::new(None))));
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let arc = window.state::<LbServer>().0.clone();
                if let Ok(mut guard) = arc.lock() {
                    let maybe_child: Option<CommandChild> = guard.take();
                    if let Some(child) = maybe_child {
                        let _ = child.kill();
                    }
                };
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
