use axum::{
    Json, Router,
    body::Bytes,
    extract::{DefaultBodyLimit, Path, State},
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
    routing::{get, post, put},
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::{io::Write, path::PathBuf, sync::Arc};
use tokio::sync::Mutex;
use tower_http::cors::CorsLayer;
use uuid::Uuid;

#[derive(Clone)]
struct AppState {
    db: Arc<Mutex<Database>>,
    dir: PathBuf,
}
#[derive(Default, Clone, Serialize, Deserialize)]
struct Database {
    posts: Vec<Post>,
    media: Vec<Media>,
}
#[derive(Clone, Serialize, Deserialize)]
struct Post {
    id: String,
    title: String,
    caption: String,
    platforms: Vec<String>,
    format: String,
    status: String,
    scheduled_at: Option<String>,
    media_id: Option<String>,
    created_at: String,
}
#[derive(Clone, Serialize, Deserialize)]
struct Media {
    id: String,
    mime: String,
    size: usize,
    filename: String,
}
#[derive(Clone, Deserialize)]
struct PostInput {
    title: String,
    caption: String,
    platforms: Vec<String>,
    format: String,
    status: String,
    scheduled_at: Option<String>,
    media_id: Option<String>,
}
struct ApiError(StatusCode, String);
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(serde_json::json!({"error":self.1}))).into_response()
    }
}
type Result<T> = std::result::Result<T, ApiError>;
fn bad(s: &str) -> ApiError {
    ApiError(StatusCode::BAD_REQUEST, s.into())
}
fn internal(_: impl std::fmt::Display) -> ApiError {
    ApiError(
        StatusCode::INTERNAL_SERVER_ERROR,
        "Penyimpanan gagal. Coba kembali.".into(),
    )
}

fn validate(input: &PostInput) -> Result<()> {
    if input.title.trim().is_empty() || input.title.chars().count() > 120 {
        return Err(bad("Judul wajib diisi, maksimal 120 karakter."));
    }
    if input.caption.chars().count() > 2200 {
        return Err(bad("Caption maksimal 2.200 karakter."));
    }
    if input.platforms.is_empty()
        || input.platforms.len() > 2
        || input
            .platforms
            .iter()
            .any(|p| p != "instagram" && p != "tiktok")
    {
        return Err(bad("Pilih Instagram atau TikTok."));
    }
    if !["Reels", "Video", "Carousel", "Foto"].contains(&input.format.as_str()) {
        return Err(bad("Format konten tidak valid."));
    }
    if !["draft", "planned"].contains(&input.status.as_str()) {
        return Err(bad("Hanya draft dan rencana lokal yang didukung."));
    }
    if input.status == "planned" && input.scheduled_at.is_none() {
        return Err(bad("Tanggal rencana wajib diisi."));
    }
    if let Some(s) = &input.scheduled_at {
        let time = DateTime::parse_from_rfc3339(s)
            .map_err(|_| bad("Tanggal harus ISO 8601 dengan zona waktu."))?;
        if input.status == "planned" && time <= Utc::now() {
            return Err(bad("Tanggal rencana harus di masa depan."));
        }
    }
    Ok(())
}
fn persist(dir: &std::path::Path, db: &Database) -> Result<()> {
    let mut temp = tempfile::NamedTempFile::new_in(dir).map_err(internal)?;
    temp.write_all(&serde_json::to_vec_pretty(db).map_err(internal)?)
        .map_err(internal)?;
    temp.as_file().sync_all().map_err(internal)?;
    temp.persist(dir.join("database.json")).map_err(internal)?;
    Ok(())
}
async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({"status":"ok","mode":"local-development","social_publishing":false}))
}
async fn list_posts(State(s): State<AppState>) -> Json<Vec<Post>> {
    Json(s.db.lock().await.posts.clone())
}
async fn save_post(
    State(s): State<AppState>,
    Json(input): Json<PostInput>,
) -> Result<impl IntoResponse> {
    save(s, None, input)
        .await
        .map(|p| (StatusCode::CREATED, Json(p)))
}
async fn update_post(
    State(s): State<AppState>,
    Path(id): Path<String>,
    Json(input): Json<PostInput>,
) -> Result<Json<Post>> {
    save(s, Some(id), input).await.map(Json)
}
async fn save(s: AppState, id: Option<String>, input: PostInput) -> Result<Post> {
    validate(&input)?;
    let mut db = s.db.lock().await;
    if let Some(m) = &input.media_id
        && !db.media.iter().any(|a| &a.id == m)
    {
        return Err(bad("Media tidak ditemukan. Unggah kembali."));
    }
    let existing = if let Some(ref id) = id {
        Some(db.posts.iter().position(|p| &p.id == id).ok_or(ApiError(
            StatusCode::NOT_FOUND,
            "Konten tidak ditemukan.".into(),
        ))?)
    } else {
        None
    };
    let p = Post {
        id: id.unwrap_or_else(|| Uuid::new_v4().to_string()),
        title: input.title.trim().into(),
        caption: input.caption,
        platforms: input.platforms,
        format: input.format,
        status: input.status,
        scheduled_at: input.scheduled_at,
        media_id: input.media_id,
        created_at: existing
            .map(|i| db.posts[i].created_at.clone())
            .unwrap_or_else(|| Utc::now().to_rfc3339()),
    };
    let mut next = db.clone();
    if let Some(i) = existing {
        next.posts[i] = p.clone();
    } else {
        next.posts.insert(0, p.clone());
    }
    persist(&s.dir, &next)?;
    *db = next;
    Ok(p)
}
async fn delete_post(State(s): State<AppState>, Path(id): Path<String>) -> Result<StatusCode> {
    let mut db = s.db.lock().await;
    let mut next = db.clone();
    next.posts.retain(|p| p.id != id);
    if next.posts.len() == db.posts.len() {
        return Err(ApiError(
            StatusCode::NOT_FOUND,
            "Konten tidak ditemukan.".into(),
        ));
    }
    persist(&s.dir, &next)?;
    *db = next;
    Ok(StatusCode::NO_CONTENT)
}
fn detect_mime(data: &[u8]) -> Option<(&'static str, &'static str)> {
    if data.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(("image/png", "png"))
    } else if data.starts_with(&[0xff, 0xd8, 0xff]) {
        Some(("image/jpeg", "jpg"))
    } else if data.len() >= 12 && &data[..4] == b"RIFF" && &data[8..12] == b"WEBP" {
        Some(("image/webp", "webp"))
    } else if data.len() >= 12
        && &data[4..8] == b"ftyp"
        && [
            b"isom", b"iso2", b"mp41", b"mp42", b"avc1", b"M4V ", b"qt  ",
        ]
        .iter()
        .any(|brand| brand.as_slice() == &data[8..12])
    {
        Some(("video/mp4", "mp4"))
    } else {
        None
    }
}
async fn upload(State(s): State<AppState>, body: Bytes) -> Result<impl IntoResponse> {
    let (mime, ext) =
        detect_mime(&body).ok_or(bad("Gunakan JPEG, PNG, WebP, atau video MP4/MOV."))?;
    let id = Uuid::new_v4().to_string();
    let filename = format!("{id}.{ext}");
    let path = s.dir.join("uploads").join(&filename);
    tokio::fs::write(&path, &body).await.map_err(internal)?;
    let m = Media {
        id,
        mime: mime.into(),
        size: body.len(),
        filename,
    };
    let mut db = s.db.lock().await;
    let mut next = db.clone();
    next.media.push(m.clone());
    if let Err(e) = persist(&s.dir, &next) {
        let _ = tokio::fs::remove_file(path).await;
        return Err(e);
    }
    *db = next;
    Ok((StatusCode::CREATED, Json(m)))
}
async fn media(State(s): State<AppState>, Path(id): Path<String>) -> Result<Response> {
    let db = s.db.lock().await;
    let m = db
        .media
        .iter()
        .find(|m| m.id == id)
        .ok_or(ApiError(
            StatusCode::NOT_FOUND,
            "Media tidak ditemukan.".into(),
        ))?
        .clone();
    drop(db);
    let bytes = tokio::fs::read(s.dir.join("uploads").join(m.filename))
        .await
        .map_err(internal)?;
    let mut headers = HeaderMap::new();
    headers.insert(header::CONTENT_TYPE, m.mime.parse().map_err(internal)?);
    headers.insert(header::X_CONTENT_TYPE_OPTIONS, "nosniff".parse().unwrap());
    Ok((headers, bytes).into_response())
}
async fn integrations() -> Json<serde_json::Value> {
    Json(
        serde_json::json!({"mode":"demo","accounts":[],"providers":[{"id":"instagram","available":false,"reason":"Memerlukan aplikasi Meta, akun profesional, OAuth dan izin publishing/insights."},{"id":"tiktok","available":false,"reason":"Memerlukan aplikasi TikTok, Login Kit, izin Content Posting API dan audit."}]}),
    )
}
async fn connect(Path(provider): Path<String>) -> Result<Json<serde_json::Value>> {
    if !["instagram", "tiktok"].contains(&provider.as_str()) {
        return Err(ApiError(
            StatusCode::NOT_FOUND,
            "Platform tidak ditemukan.".into(),
        ));
    }
    Err(ApiError(
        StatusCode::NOT_IMPLEMENTED,
        "OAuth belum diaktifkan. Ikuti panduan integrasi di README; tidak ada akun yang terhubung."
            .into(),
    ))
}
async fn analytics() -> Json<serde_json::Value> {
    let samples = [
        (
            "Rutinitas pagi yang bikin produktif",
            "Reels",
            "instagram",
            48200,
        ),
        ("3 tools favorit kreator", "Video", "tiktok", 72100),
        (
            "Di balik layar: studio kecilku",
            "Reels",
            "instagram",
            31500,
        ),
        ("Cara bikin konten dalam 15 menit", "Video", "tiktok", 58900),
        ("Checklist sebelum posting", "Carousel", "instagram", 22400),
        ("Satu hari jadi content creator", "Video", "tiktok", 41200),
        (
            "5 ide konten saat kehabisan ide",
            "Carousel",
            "instagram",
            36700,
        ),
        ("Setup meja kerja minimalis", "Foto", "instagram", 18200),
    ];
    let records: Vec<_> = (0..56).map(|i| { let (title, format, platform, base) = samples[i % samples.len()]; let views = base * (70 + (i * 17 % 60)) / 100; let d = Utc::now() - chrono::Duration::days((i/2) as i64); serde_json::json!({"id":format!("sample-{i}"),"title":title,"format":format,"platform":platform,"date":d.to_rfc3339(),"hour":([9,12,18,19,20,21][i%6]),"views":views,"likes":views/19,"comments":views/260,"shares":views/145,"saves":views/96}) }).collect();
    Json(
        serde_json::json!({"source":"demo","records":records,"notice":"Data ilustrasi, bukan insights akun Anda."}),
    )
}
fn app(state: AppState, origin: &str) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/posts", get(list_posts).post(save_post))
        .route("/api/posts/{id}", put(update_post).delete(delete_post))
        .route("/api/media", post(upload))
        .route("/api/media/{id}", get(media))
        .route("/api/analytics", get(analytics))
        .route("/api/integrations", get(integrations))
        .route("/api/integrations/{provider}/connect", post(connect))
        .fallback(|| async {
            (
                StatusCode::NOT_FOUND,
                Json(serde_json::json!({"error":"Endpoint tidak ditemukan."})),
            )
        })
        .layer(DefaultBodyLimit::max(50 * 1024 * 1024))
        .layer(
            CorsLayer::new()
                .allow_origin(
                    origin
                        .parse::<axum::http::HeaderValue>()
                        .expect("FRONTEND_ORIGIN invalid"),
                )
                .allow_methods([
                    axum::http::Method::GET,
                    axum::http::Method::POST,
                    axum::http::Method::PUT,
                    axum::http::Method::DELETE,
                ])
                .allow_headers([header::CONTENT_TYPE]),
        )
        .with_state(state)
}
#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt::init();
    let dir = PathBuf::from(std::env::var("DATA_DIR").unwrap_or("data".into()));
    std::fs::create_dir_all(dir.join("uploads")).expect("Cannot create data directory");
    let db = match std::fs::read(dir.join("database.json")) {
        Ok(bytes) => serde_json::from_slice(&bytes)
            .expect("Database invalid: restore backup before starting"),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Database::default(),
        Err(e) => panic!("Cannot read database: {e}"),
    };
    let bind = std::env::var("API_BIND").unwrap_or("127.0.0.1:8080".into());
    let origin = std::env::var("FRONTEND_ORIGIN").unwrap_or("http://localhost:8081".into());
    let listener = tokio::net::TcpListener::bind(&bind)
        .await
        .expect("Port unavailable");
    println!("Instapload local API: http://{bind} — demo analytics; social publishing disabled");
    axum::serve(
        listener,
        app(
            AppState {
                db: Arc::new(Mutex::new(db)),
                dir,
            },
            &origin,
        ),
    )
    .with_graceful_shutdown(async {
        let _ = tokio::signal::ctrl_c().await;
    })
    .await
    .unwrap();
}

#[cfg(test)]
mod tests {
    use super::*;
    use tower::ServiceExt;
    #[tokio::test]
    async fn raw_media_roundtrip_and_missing_reference_validation() {
        let temp = tempfile::tempdir().unwrap();
        std::fs::create_dir(temp.path().join("uploads")).unwrap();
        let state = AppState {
            db: Arc::new(Mutex::new(Database::default())),
            dir: temp.path().into(),
        };
        let router = app(state.clone(), "http://localhost:8081");
        let raw = b"\x89PNG\r\n\x1a\nheader-sniff-fixture";
        let response = router
            .clone()
            .oneshot(
                axum::http::Request::builder()
                    .method("POST")
                    .uri("/api/media")
                    .body(axum::body::Body::from(raw.as_slice()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::CREATED);
        let bytes = axum::body::to_bytes(response.into_body(), 4096)
            .await
            .unwrap();
        let uploaded: Media = serde_json::from_slice(&bytes).unwrap();
        let response = router
            .clone()
            .oneshot(
                axum::http::Request::builder()
                    .uri(format!("/api/media/{}", uploaded.id))
                    .body(axum::body::Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.headers()[header::CONTENT_TYPE], "image/png");
        assert_eq!(
            axum::body::to_bytes(response.into_body(), 4096)
                .await
                .unwrap()
                .as_ref(),
            raw
        );
        let response = router
            .oneshot(
                axum::http::Request::builder()
                    .method("POST")
                    .uri("/api/media")
                    .header(header::CONTENT_TYPE, "image/jpeg")
                    .body(axum::body::Body::from("<html>not an image</html>"))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::BAD_REQUEST);
        let mut post = input();
        post.media_id = Some("missing-media".into());
        assert!(save(state, None, post).await.is_err());
    }
    fn input() -> PostInput {
        PostInput {
            title: "Test konten".into(),
            caption: "Caption".into(),
            platforms: vec!["instagram".into()],
            format: "Reels".into(),
            status: "draft".into(),
            scheduled_at: None,
            media_id: None,
        }
    }
    #[test]
    fn rejects_invalid_plans_and_platforms() {
        let mut p = input();
        assert!(validate(&p).is_ok());
        p.status = "published".into();
        assert!(validate(&p).is_err());
        p.status = "planned".into();
        assert!(validate(&p).is_err());
        p.scheduled_at = Some("2020-01-01T00:00:00Z".into());
        assert!(validate(&p).is_err());
        p.status = "draft".into();
        p.platforms = vec!["unknown".into()];
        assert!(validate(&p).is_err());
    }
    #[test]
    fn refuses_html_disguised_as_media() {
        assert!(detect_mime(b"<html>unsafe</html>").is_none());
        assert!(detect_mime(b"\x89PNG\r\n\x1a\nrest").is_some());
    }
    #[tokio::test]
    async fn draft_survives_reload_and_delete() {
        let temp = tempfile::tempdir().unwrap();
        let state = AppState {
            db: Arc::new(Mutex::new(Database::default())),
            dir: temp.path().into(),
        };
        let post = save(state.clone(), None, input())
            .await
            .unwrap_or_else(|_| panic!("save failed"));
        let db: Database =
            serde_json::from_slice(&std::fs::read(temp.path().join("database.json")).unwrap())
                .unwrap();
        assert_eq!(db.posts[0].id, post.id);
        let mut changed = input();
        changed.title = "Updated".into();
        assert_eq!(
            save(state.clone(), Some(post.id.clone()), changed)
                .await
                .unwrap_or_else(|_| panic!("update failed"))
                .title,
            "Updated"
        );
        delete_post(State(state), Path(post.id))
            .await
            .unwrap_or_else(|_| panic!("delete failed"));
        let db: Database =
            serde_json::from_slice(&std::fs::read(temp.path().join("database.json")).unwrap())
                .unwrap();
        assert!(db.posts.is_empty());
    }
    #[tokio::test]
    async fn api_exposes_demo_and_refuses_fake_connection() {
        let temp = tempfile::tempdir().unwrap();
        let router = app(
            AppState {
                db: Arc::new(Mutex::new(Database::default())),
                dir: temp.path().into(),
            },
            "http://localhost:8081",
        );
        let response = router
            .clone()
            .oneshot(
                axum::http::Request::builder()
                    .uri("/api/analytics")
                    .body(axum::body::Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        let response = router
            .oneshot(
                axum::http::Request::builder()
                    .method("POST")
                    .uri("/api/integrations/tiktok/connect")
                    .body(axum::body::Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::NOT_IMPLEMENTED);
    }
}
