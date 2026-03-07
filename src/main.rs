use std::{collections::HashMap, net::SocketAddr, sync::Arc, time::Duration};

use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use chrono::{DateTime, Utc};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use tokio::sync::RwLock;
use tracing::{error, info};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Algorithm {
    RoundRobin,
    LeastConnections,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Backend {
    id: Uuid,
    name: String,
    url: String,
    weight: u32,
    healthy: bool,
    active_connections: u32,
    last_check: Option<DateTime<Utc>>,
    last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Pool {
    id: Uuid,
    name: String,
    algorithm: Algorithm,
    backends: Vec<Backend>,
    rr_index: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct AppConfig {
    health_interval_seconds: u64,
    request_timeout_seconds: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct AppStateData {
    pools: HashMap<Uuid, Pool>,
    config: AppConfig,
}

type SharedState = Arc<RwLock<AppStateData>>;

#[derive(Debug, Deserialize)]
struct CreatePoolRequest {
    name: String,
    algorithm: Algorithm,
}

#[derive(Debug, Deserialize)]
struct AddBackendRequest {
    name: String,
    url: String,
    weight: Option<u32>,
}

#[derive(Debug, Serialize)]
struct RouteDecision {
    pool_id: Uuid,
    backend_id: Uuid,
    backend_name: String,
    backend_url: String,
    algorithm: Algorithm,
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter("info")
        .init();

    let state = Arc::new(RwLock::new(AppStateData {
        pools: HashMap::new(),
        config: AppConfig {
            health_interval_seconds: 10,
            request_timeout_seconds: 3,
        },
    }));

    spawn_health_checker(state.clone());

    let app = Router::new()
        .route("/health", get(health))
        .route("/pools", get(list_pools).post(create_pool))
        .route("/pools/{pool_id}", get(get_pool))
        .route("/pools/{pool_id}/backends", post(add_backend))
        .route("/pools/{pool_id}/route", post(route_request))
        .with_state(state);

    let addr: SocketAddr = "127.0.0.1:8088".parse().unwrap();
    info!("Load balancer backend started on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn health() -> impl IntoResponse {
    (StatusCode::OK, Json(serde_json::json!({"status":"ok"})))
}

async fn list_pools(State(state): State<SharedState>) -> impl IntoResponse {
    let data = state.read().await;
    let pools: Vec<Pool> = data.pools.values().cloned().collect();
    (StatusCode::OK, Json(pools))
}

async fn create_pool(
    State(state): State<SharedState>,
    Json(req): Json<CreatePoolRequest>,
) -> impl IntoResponse {
    let pool = Pool {
        id: Uuid::new_v4(),
        name: req.name,
        algorithm: req.algorithm,
        backends: vec![],
        rr_index: 0,
    };

    let mut data = state.write().await;
    data.pools.insert(pool.id, pool.clone());

    (StatusCode::CREATED, Json(pool))
}

async fn get_pool(Path(pool_id): Path<Uuid>, State(state): State<SharedState>) -> impl IntoResponse {
    let data = state.read().await;
    match data.pools.get(&pool_id) {
        Some(pool) => (StatusCode::OK, Json(pool.clone())).into_response(),
        None => (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({"error":"pool_not_found"})),
        )
            .into_response(),
    }
}

async fn add_backend(
    Path(pool_id): Path<Uuid>,
    State(state): State<SharedState>,
    Json(req): Json<AddBackendRequest>,
) -> impl IntoResponse {
    let mut data = state.write().await;
    let Some(pool) = data.pools.get_mut(&pool_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({"error":"pool_not_found"})),
        )
            .into_response();
    };

    let backend = Backend {
        id: Uuid::new_v4(),
        name: req.name,
        url: req.url,
        weight: req.weight.unwrap_or(1),
        healthy: false,
        active_connections: 0,
        last_check: None,
        last_error: Some("not_checked_yet".into()),
    };

    pool.backends.push(backend.clone());
    (StatusCode::CREATED, Json(backend)).into_response()
}

async fn route_request(Path(pool_id): Path<Uuid>, State(state): State<SharedState>) -> impl IntoResponse {
    let mut data = state.write().await;
    let Some(pool) = data.pools.get_mut(&pool_id) else {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({"error":"pool_not_found"})),
        )
            .into_response();
    };

    let healthy_indices: Vec<usize> = pool
        .backends
        .iter()
        .enumerate()
        .filter(|(_, b)| b.healthy)
        .map(|(idx, _)| idx)
        .collect();

    if healthy_indices.is_empty() {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({"error":"no_healthy_backend"})),
        )
            .into_response();
    }

    let selected_idx = match pool.algorithm {
        Algorithm::RoundRobin => {
            let idx = healthy_indices[pool.rr_index % healthy_indices.len()];
            pool.rr_index = (pool.rr_index + 1) % healthy_indices.len();
            idx
        }
        Algorithm::LeastConnections => *healthy_indices
            .iter()
            .min_by_key(|idx| pool.backends[**idx].active_connections)
            .unwrap(),
    };

    let backend = &mut pool.backends[selected_idx];
    backend.active_connections = backend.active_connections.saturating_add(1);

    let decision = RouteDecision {
        pool_id,
        backend_id: backend.id,
        backend_name: backend.name.clone(),
        backend_url: backend.url.clone(),
        algorithm: pool.algorithm.clone(),
    };

    (StatusCode::OK, Json(decision)).into_response()
}

fn spawn_health_checker(state: SharedState) {
    tokio::spawn(async move {
        let client = Client::new();
        loop {
            let (interval, timeout) = {
                let data = state.read().await;
                (
                    data.config.health_interval_seconds,
                    data.config.request_timeout_seconds,
                )
            };

            {
                let mut data = state.write().await;
                for pool in data.pools.values_mut() {
                    for backend in pool.backends.iter_mut() {
                        let check_url = format!("{}/health", backend.url.trim_end_matches('/'));
                        let res = client
                            .get(check_url)
                            .timeout(Duration::from_secs(timeout))
                            .send()
                            .await;

                        backend.last_check = Some(Utc::now());
                        match res {
                            Ok(resp) if resp.status().is_success() => {
                                backend.healthy = true;
                                backend.last_error = None;
                            }
                            Ok(resp) => {
                                backend.healthy = false;
                                backend.last_error = Some(format!("status={}", resp.status()));
                            }
                            Err(e) => {
                                backend.healthy = false;
                                backend.last_error = Some(e.to_string());
                                error!("health check failed for {}: {}", backend.url, e);
                            }
                        }
                    }
                }
            }

            tokio::time::sleep(Duration::from_secs(interval)).await;
        }
    });
}
