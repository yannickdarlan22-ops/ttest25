#![windows_subsystem = "windows"]
use eframe::{egui, NativeOptions};
use reqwest::blocking::Client;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
enum Algorithm { RoundRobin, LeastConnections }

#[derive(Clone, Debug, Deserialize, Serialize)]
struct Backend {
    id: Uuid,
    name: String,
    url: String,
    healthy: bool,
    active_connections: u32,
    last_error: Option<String>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
struct Pool {
    id: Uuid,
    name: String,
    algorithm: Algorithm,
    backends: Vec<Backend>,
}

struct App {
    api: String,
    pools: Vec<Pool>,
    selected: Option<Uuid>,
    new_pool_name: String,
    new_backend_name: String,
    new_backend_url: String,
    info: String,
    client: Client,
}

impl Default for App {
    fn default() -> Self {
        Self {
            api: "http://127.0.0.1:8088".into(),
            pools: vec![],
            selected: None,
            new_pool_name: "frontend-pool".into(),
            new_backend_name: "api-1".into(),
            new_backend_url: "http://127.0.0.1:9001".into(),
            info: "Prêt".into(),
            client: Client::new(),
        }
    }
}

impl App {
    fn refresh(&mut self) {
        let url = format!("{}/pools", self.api);
        match self.client.get(url).send() {
            Ok(r) => match r.json::<Vec<Pool>>() {
                Ok(p) => { self.pools = p; self.info = "Pools rechargés".into(); }
                Err(e) => self.info = format!("JSON error: {e}"),
            },
            Err(e) => self.info = format!("API offline: {e}"),
        }
    }

    fn create_pool(&mut self, algo: Algorithm) {
        let url = format!("{}/pools", self.api);
        let body = serde_json::json!({"name": self.new_pool_name, "algorithm": algo});
        match self.client.post(url).json(&body).send() {
            Ok(resp) if resp.status().is_success() => { self.info = "Pool créé".into(); self.refresh(); }
            Ok(resp) => self.info = format!("Erreur create pool: {}", resp.status()),
            Err(e) => self.info = format!("Erreur create pool: {e}"),
        }
    }

    fn add_backend(&mut self) {
        let Some(pid) = self.selected else { self.info = "Sélectionne un pool".into(); return; };
        let url = format!("{}/pools/{}/backends", self.api, pid);
        let body = serde_json::json!({"name": self.new_backend_name, "url": self.new_backend_url});
        match self.client.post(url).json(&body).send() {
            Ok(resp) if resp.status().is_success() => { self.info = "Backend ajouté".into(); self.refresh(); }
            Ok(resp) => self.info = format!("Erreur add backend: {}", resp.status()),
            Err(e) => self.info = format!("Erreur add backend: {e}"),
        }
    }

    fn route_once(&mut self) {
        let Some(pid) = self.selected else { self.info = "Sélectionne un pool".into(); return; };
        let url = format!("{}/pools/{}/route", self.api, pid);
        match self.client.post(url).send() {
            Ok(resp) => {
                if resp.status().is_success() {
                    self.info = "Routage OK".into();
                    self.refresh();
                } else {
                    self.info = format!("Routage KO: {}", resp.status());
                }
            }
            Err(e) => self.info = format!("Erreur route: {e}"),
        }
    }
}

impl eframe::App for App {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        let mut visuals = egui::Visuals::dark();
        visuals.panel_fill = egui::Color32::from_rgb(15, 17, 25);
        visuals.window_fill = egui::Color32::from_rgb(22, 24, 34);
        ctx.set_visuals(visuals);

        egui::TopBottomPanel::top("top").show(ctx, |ui| {
            ui.horizontal(|ui| {
                ui.heading("Load Balancer Studio");
                if ui.button("Refresh").clicked() { self.refresh(); }
                if ui.button("Route once").clicked() { self.route_once(); }
                ui.label(format!("Status: {}", self.info));
            });
        });

        egui::SidePanel::left("left").min_width(320.0).show(ctx, |ui| {
            ui.heading("Configuration");
            ui.label("API URL");
            ui.text_edit_singleline(&mut self.api);
            ui.separator();

            ui.label("Nouveau pool");
            ui.text_edit_singleline(&mut self.new_pool_name);
            ui.horizontal(|ui| {
                if ui.button("Create RR").clicked() { self.create_pool(Algorithm::RoundRobin); }
                if ui.button("Create LC").clicked() { self.create_pool(Algorithm::LeastConnections); }
            });

            ui.separator();
            ui.label("Nouveau backend");
            ui.text_edit_singleline(&mut self.new_backend_name);
            ui.text_edit_singleline(&mut self.new_backend_url);
            if ui.button("Add backend to selected pool").clicked() { self.add_backend(); }
        });

        egui::CentralPanel::default().show(ctx, |ui| {
            ui.columns(2, |cols| {
                cols[0].heading("Pools");
                egui::ScrollArea::vertical().show(&mut cols[0], |ui| {
                    for p in &self.pools {
                        let selected = self.selected == Some(p.id);
                        if ui.selectable_label(selected, format!("{} ({:?})", p.name, p.algorithm)).clicked() {
                            self.selected = Some(p.id);
                        }
                    }
                });

                cols[1].heading("Backends");
                if let Some(sel) = self.selected {
                    if let Some(pool) = self.pools.iter().find(|p| p.id == sel) {
                        egui::ScrollArea::vertical().show(&mut cols[1], |ui| {
                            for b in &pool.backends {
                                let color = if b.healthy { egui::Color32::LIGHT_GREEN } else { egui::Color32::LIGHT_RED };
                                ui.colored_label(color, format!("{} | {} | conn={} | {}", b.name, b.url, b.active_connections, if b.healthy {"healthy"} else {"down"}));
                            }
                        });
                    }
                }
            });
        });
    }
}

fn main() -> eframe::Result<()> {
    let options = NativeOptions { viewport: egui::ViewportBuilder::default().with_inner_size([1300.0, 820.0]), ..Default::default() };
    eframe::run_native("Load Balancer Studio", options, Box::new(|_| Ok(Box::new(App::default()))))
}
