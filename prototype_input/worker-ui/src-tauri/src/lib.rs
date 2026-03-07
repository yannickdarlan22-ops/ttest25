use tauri::Manager;
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::CommandChild;
use std::sync::{Arc, Mutex};

pub struct WorkerAgent(pub Arc<Mutex<Option<CommandChild>>>);

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Tuer tout process worker-agent.exe zombie éventuel
            let _ = std::process::Command::new("taskkill")
                .args(["/F", "/IM", "worker-agent.exe"])
                .output();
            std::thread::sleep(std::time::Duration::from_millis(600));

            match app.shell().sidecar("worker-agent") {
                Ok(sidecar) => {
                    match sidecar.spawn() {
                        Ok((_rx, child)) => {
                            app.manage(WorkerAgent(Arc::new(Mutex::new(Some(child)))));
                        }
                        Err(e) => {
                            eprintln!("[worker-agent] Erreur spawn: {e}");
                            app.manage(WorkerAgent(Arc::new(Mutex::new(None))));
                        }
                    }
                }
                Err(e) => {
                    eprintln!("[worker-agent] Sidecar introuvable: {e}");
                    app.manage(WorkerAgent(Arc::new(Mutex::new(None))));
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let arc = window.state::<WorkerAgent>().0.clone();
                if let Ok(mut guard) = arc.lock() {
                    let maybe_child: Option<CommandChild> = guard.take();
                    if let Some(child) = maybe_child {
                        let _ = child.kill();
                    }
                };
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running worker-agent UI");
}
