use axum::{extract::Path, http::StatusCode, response::IntoResponse, routing::{get, patch, post}, Json, Router};
use serde_json::{json, Value};

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/workers", get(workers))
        .route("/api/workers/{worker_id}", get(worker_detail))
        .route("/api/workers/{worker_id}/actions", post(worker_action))
        .route("/api/workers/{worker_id}/metrics/series", get(worker_metrics_series))
        .route("/api/workers/{worker_id}/logs", get(worker_logs))
        .route("/api/queues", get(queues))
        .route("/api/requests/enqueue", post(enqueue_request))
        .route("/api/routing/rules", get(routing_rules).patch(routing_rules_patch))
        .route("/api/routing/decide", post(routing_decide))
        .route("/api/alerts", get(alerts))
        .route("/api/playbook/rules", get(playbook_rules).post(playbook_rules_create))
        .route("/api/playbook/history", get(playbook_history))
        .route("/api/playbook/execute", post(playbook_execute))
        .route("/api/users", get(users))
        .route("/api/credits/summary", get(credits_summary))
        .route("/api/settings", get(settings).patch(settings_patch))
        .route("/api/settings/certs", get(settings_certs))
        .route("/api/settings/keys", get(settings_keys));

    let listener = tokio::net::TcpListener::bind("127.0.0.1:8089").await.unwrap();
    println!("API v1 skeleton running on http://127.0.0.1:8089");
    axum::serve(listener, app).await.unwrap();
}

async fn health() -> impl IntoResponse { Json(json!({"status":"ok"})) }
async fn workers() -> impl IntoResponse { Json(json!([])) }
async fn worker_detail(Path(worker_id): Path<String>) -> impl IntoResponse { Json(json!({"id":worker_id,"status":"running"})) }
async fn worker_action(Path(worker_id): Path<String>, Json(body): Json<Value>) -> impl IntoResponse { (StatusCode::OK, Json(json!({"ok":true,"workerId":worker_id,"action":body.get("action")}))) }
async fn worker_metrics_series(Path(worker_id): Path<String>) -> impl IntoResponse { Json(json!({"workerId":worker_id,"cpu":[],"ram":[],"gpu":[],"latencyP95":[]})) }
async fn worker_logs(Path(worker_id): Path<String>) -> impl IntoResponse { Json(json!({"workerId":worker_id,"lines":[]})) }
async fn queues() -> impl IntoResponse { Json(json!({"vip":{"count":0,"avgWaitTime":0,"requestsPerMin":0,"requests":[]},"premium":{"count":0,"avgWaitTime":0,"requestsPerMin":0,"requests":[]},"free":{"count":0,"avgWaitTime":0,"requestsPerMin":0,"requests":[]}})) }
async fn enqueue_request(Json(body): Json<Value>) -> impl IntoResponse { (StatusCode::ACCEPTED, Json(json!({"accepted":true,"request":body}))) }
async fn routing_rules() -> impl IntoResponse { Json(json!({"vipPrimaryFirst":true,"premiumWeighted":true,"freeThrottle":true})) }
async fn routing_rules_patch(Json(body): Json<Value>) -> impl IntoResponse { Json(json!({"updated":true,"rules":body})) }
async fn routing_decide(Json(body): Json<Value>) -> impl IntoResponse { Json(json!({"requestId":body.get("requestId"),"queueTier":"vip","workerId":"worker-mac-01","score":82,"reason":"best_composite_score"})) }
async fn alerts() -> impl IntoResponse { Json(json!([])) }
async fn playbook_rules() -> impl IntoResponse { Json(json!([])) }
async fn playbook_rules_create(Json(body): Json<Value>) -> impl IntoResponse { (StatusCode::CREATED, Json(json!({"created":true,"rule":body}))) }
async fn playbook_history() -> impl IntoResponse { Json(json!([])) }
async fn playbook_execute(Json(body): Json<Value>) -> impl IntoResponse { Json(json!({"executed":true,"input":body})) }
async fn users() -> impl IntoResponse { Json(json!([])) }
async fn credits_summary() -> impl IntoResponse { Json(json!({"totalCreditsToday":0,"totalRequestsToday":0,"activeUsers":0})) }
async fn settings() -> impl IntoResponse { Json(json!({"mtls":true,"thresholds":{},"notifications":{},"rbac":{}})) }
async fn settings_patch(Json(body): Json<Value>) -> impl IntoResponse { Json(json!({"updated":true,"settings":body})) }
async fn settings_certs() -> impl IntoResponse { Json(json!([])) }
async fn settings_keys() -> impl IntoResponse { Json(json!([])) }
