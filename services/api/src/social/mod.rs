use super::*;
use axum::extract::Query;
use base64::{
    Engine,
    engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD},
};
use chacha20poly1305::{
    ChaCha20Poly1305, KeyInit,
    aead::{Aead, OsRng, rand_core::RngCore},
};
use serde_json::{Value, json};
use std::collections::HashMap;

mod insights;
mod oauth;
mod publishing;
pub use insights::{analytics, sync};
pub use oauth::{callback, disconnect, start};
pub use publishing::{creator_info, enqueue, jobs, worker};

#[derive(Clone, Default)]
pub struct Config {
    pub instagram_id: String,
    pub instagram_secret: String,
    pub tiktok_key: String,
    pub tiktok_secret: String,
    pub public_api: String,
    pub graph_version: String,
    pub instagram_scopes: String,
    pub tiktok_scopes: String,
    pub return_url: String,
}
impl Config {
    pub fn from_env() -> Self {
        let env = |name: &str| std::env::var(name).unwrap_or_default();
        let frontend = std::env::var("FRONTEND_ORIGIN").unwrap_or("http://localhost:8081".into());
        Self { instagram_id:env("INSTAGRAM_APP_ID"), instagram_secret:env("INSTAGRAM_APP_SECRET"), tiktok_key:env("TIKTOK_CLIENT_KEY"), tiktok_secret:env("TIKTOK_CLIENT_SECRET"), public_api:env("PUBLIC_API_URL").trim_end_matches('/').into(), graph_version:std::env::var("META_GRAPH_VERSION").unwrap_or("v27.0".into()), instagram_scopes:std::env::var("INSTAGRAM_SCOPES").unwrap_or("instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights".into()), tiktok_scopes:std::env::var("TIKTOK_SCOPES").unwrap_or("user.info.basic,video.list,video.publish".into()), return_url:std::env::var("OAUTH_RETURN_URL").unwrap_or(format!("{frontend}/accounts")) }
    }
    fn missing(&self, provider: &str) -> Vec<&'static str> {
        let mut missing = Vec::new();
        match provider {
            "instagram" => {
                if self.instagram_id.is_empty() {
                    missing.push("INSTAGRAM_APP_ID");
                }
                if self.instagram_secret.is_empty() {
                    missing.push("INSTAGRAM_APP_SECRET");
                }
            }
            "tiktok" => {
                if self.tiktok_key.is_empty() {
                    missing.push("TIKTOK_CLIENT_KEY");
                }
                if self.tiktok_secret.is_empty() {
                    missing.push("TIKTOK_CLIENT_SECRET");
                }
            }
            _ => missing.push("provider"),
        }
        if reqwest::Url::parse(&self.public_api)
            .ok()
            .filter(|u| {
                u.scheme() == "https"
                    && u.host_str().is_some()
                    && u.query().is_none()
                    && u.fragment().is_none()
                    && u.username().is_empty()
            })
            .is_none()
        {
            missing.push("PUBLIC_API_URL (HTTPS)");
        }
        missing
    }
    fn require(&self, provider: &str) -> Result<()> {
        if !["instagram", "tiktok"].contains(&provider) {
            return Err(ApiError(
                StatusCode::NOT_FOUND,
                "Platform tidak ditemukan.".into(),
            ));
        }
        let missing = self.missing(provider);
        if !missing.is_empty() {
            return Err(ApiError(
                StatusCode::SERVICE_UNAVAILABLE,
                format!("Lengkapi konfigurasi backend: {}.", missing.join(", ")),
            ));
        }
        Ok(())
    }
    fn callback(&self, provider: &str) -> String {
        format!("{}/api/oauth/{provider}/callback", self.public_api)
    }
    fn graph(&self, path: &str) -> String {
        format!("https://graph.instagram.com/{}/{path}", self.graph_version)
    }
}
pub struct Pending {
    provider: String,
    expires: i64,
    phase: &'static str,
}
pub struct Runtime {
    config: Config,
    client: reqwest::Client,
    cipher: ChaCha20Poly1305,
    pending: Mutex<HashMap<String, Pending>>,
    pub operation: Mutex<()>,
    syncing: std::sync::atomic::AtomicBool,
}
impl Runtime {
    pub fn media_grant(&self, id: &str) -> Result<String> {
        use chacha20poly1305::aead::Payload;
        let mut nonce = [0u8; 12];
        OsRng.fill_bytes(&mut nonce);
        let payload = serde_json::to_vec(&json!({"id":id,"expires":Utc::now().timestamp()+3600}))
            .map_err(internal)?;
        let encrypted = self
            .cipher
            .encrypt(
                (&nonce).into(),
                Payload {
                    msg: &payload,
                    aad: b"instapload-public-media-v1",
                },
            )
            .map_err(|_| internal("media grant"))?;
        Ok(URL_SAFE_NO_PAD.encode([nonce.to_vec(), encrypted].concat()))
    }
    pub fn verify_media_grant(&self, id: &str, grant: &str) -> Result<()> {
        use chacha20poly1305::aead::Payload;
        let denied = || {
            ApiError(
                StatusCode::UNAUTHORIZED,
                "Tautan media tidak valid atau kedaluwarsa.".into(),
            )
        };
        let raw = URL_SAFE_NO_PAD.decode(grant).map_err(|_| denied())?;
        if raw.len() < 28 {
            return Err(denied());
        }
        let bytes = self
            .cipher
            .decrypt(
                raw[..12].into(),
                Payload {
                    msg: &raw[12..],
                    aad: b"instapload-public-media-v1",
                },
            )
            .map_err(|_| denied())?;
        let payload: Value = serde_json::from_slice(&bytes).map_err(|_| denied())?;
        if payload.get("id").and_then(Value::as_str) != Some(id)
            || payload.get("expires").and_then(Value::as_i64).unwrap_or(0) <= Utc::now().timestamp()
        {
            return Err(denied());
        }
        Ok(())
    }
    pub fn new(config: Config, key: [u8; 32]) -> Self {
        Self {
            config,
            client: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(25))
                .redirect(reqwest::redirect::Policy::none())
                .build()
                .expect("Cannot initialize HTTPS client"),
            cipher: ChaCha20Poly1305::new((&key).into()),
            pending: Mutex::new(HashMap::new()),
            operation: Mutex::new(()),
            syncing: std::sync::atomic::AtomicBool::new(false),
        }
    }
    #[cfg(test)]
    pub fn unconfigured() -> Self {
        Self::new(Config::default(), [7; 32])
    }
    fn seal(&self, token: &Token) -> Result<String> {
        let mut nonce = [0u8; 12];
        OsRng.fill_bytes(&mut nonce);
        let encrypted = self
            .cipher
            .encrypt(
                (&nonce).into(),
                serde_json::to_vec(token).map_err(internal)?.as_ref(),
            )
            .map_err(|_| internal("vault"))?;
        Ok(STANDARD.encode([nonce.to_vec(), encrypted].concat()))
    }
    fn open(&self, sealed: &str) -> Result<Token> {
        let raw = STANDARD.decode(sealed).map_err(|_| internal("vault"))?;
        if raw.len() < 28 {
            return Err(internal("vault"));
        }
        let decrypted=self.cipher.decrypt(raw[..12].into(),&raw[12..]).map_err(|_| ApiError(StatusCode::INTERNAL_SERVER_ERROR,"Token vault tidak dapat dibuka. Periksa TOKEN_ENCRYPTION_KEY atau token.key asli.".into()))?;
        serde_json::from_slice(&decrypted).map_err(internal)
    }
}
pub fn vault_key(dir: &std::path::Path) -> std::result::Result<[u8; 32], String> {
    if let Ok(key) = std::env::var("TOKEN_ENCRYPTION_KEY") {
        return STANDARD
            .decode(key.trim())
            .map_err(|_| String::from("TOKEN_ENCRYPTION_KEY harus base64"))?
            .try_into()
            .map_err(|_| "TOKEN_ENCRYPTION_KEY harus berisi 32 byte".into());
    }
    let path = dir.join("token.key");
    match std::fs::read(&path) {
        Ok(raw) => raw
            .try_into()
            .map_err(|_| "token.key invalid; jangan hapus kunci akun yang telah terhubung".into()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            let mut key = [0u8; 32];
            OsRng.fill_bytes(&mut key);
            let mut options = std::fs::OpenOptions::new();
            options.write(true).create_new(true);
            #[cfg(unix)]
            {
                use std::os::unix::fs::OpenOptionsExt;
                options.mode(0o600);
            }
            let mut f = options.open(path).map_err(|_| "Cannot create token.key")?;
            f.write_all(&key).map_err(|_| "Cannot save token.key")?;
            f.sync_all().map_err(|_| "Cannot sync token.key")?;
            Ok(key)
        }
        Err(_) => Err("Cannot read token.key".into()),
    }
}
#[derive(Clone, Serialize, Deserialize)]
struct Token {
    access_token: String,
    refresh_token: Option<String>,
    expires_at: i64,
    scope: String,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Account {
    pub provider: String,
    pub user_id: String,
    pub username: String,
    sealed_token: String,
    pub connected_at: String,
    pub synced_at: Option<String>,
    pub sync_error: Option<String>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Metric {
    pub id: String,
    pub account_id: String,
    pub title: String,
    pub platform: String,
    pub format: String,
    pub date: String,
    pub views: Option<u64>,
    pub likes: Option<u64>,
    pub comments: Option<u64>,
    pub shares: Option<u64>,
    pub saves: Option<u64>,
    pub thumbnail_url: Option<String>,
    pub permalink: Option<String>,
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct PublishOptions {
    pub privacy_level: Option<String>,
    #[serde(default)]
    pub disable_comment: bool,
    #[serde(default)]
    pub disable_duet: bool,
    #[serde(default)]
    pub disable_stitch: bool,
    #[serde(default)]
    pub commercial_content: bool,
    #[serde(default)]
    pub brand_organic: bool,
    #[serde(default)]
    pub brand_content: bool,
    #[serde(default)]
    pub is_aigc: bool,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Job {
    pub id: String,
    pub post_id: String,
    pub provider: String,
    pub account_id: String,
    pub status: String,
    pub remote_id: Option<String>,
    pub result_id: Option<String>,
    pub error: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub options: PublishOptions,
    pub attempts: u32,
    pub snapshot: Post,
}

pub async fn connect(
    State(s): State<AppState>,
    Path(provider): Path<String>,
) -> Result<Json<Value>> {
    s.social.config.require(&provider)?;
    let ticket = Uuid::new_v4().to_string();
    let mut pending = s.social.pending.lock().await;
    pending.retain(|_, p| p.expires > Utc::now().timestamp());
    if pending.len() >= 128 {
        return Err(ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Terlalu banyak permintaan login.".into(),
        ));
    }
    pending.insert(
        ticket.clone(),
        Pending {
            provider: provider.clone(),
            expires: Utc::now().timestamp() + 600,
            phase: "start",
        },
    );
    Ok(Json(
        json!({"url":format!("{}/api/oauth/{provider}/start?ticket={ticket}",s.social.config.public_api),"expires_in":600}),
    ))
}

pub async fn integrations(State(s): State<AppState>) -> Json<Value> {
    let db = s.db.lock().await;
    let accounts:Vec<_>=db.accounts.iter().map(|a| json!({"provider":a.provider,"user_id":a.user_id,"username":a.username,"connected_at":a.connected_at,"synced_at":a.synced_at,"sync_error":a.sync_error})).collect();
    let providers: Vec<_> = ["instagram", "tiktok"]
        .iter()
        .map(|p| {
            let missing = s.social.config.missing(p);
            json!({"id":p,"available":missing.is_empty(),"missing":missing})
        })
        .collect();
    Json(
        json!({"mode":"live","accounts":accounts,"providers":providers,"syncing":s.social.syncing.load(std::sync::atomic::Ordering::SeqCst)}),
    )
}
async fn provider_json(request: reqwest::RequestBuilder, provider: &str) -> Result<Value> {
    let response=request.send().await.map_err(|_| ApiError(StatusCode::BAD_GATEWAY,format!("Koneksi {provider} gagal atau timeout. Periksa status sebelum mencoba publikasi kembali.")))?;
    let status = response.status();
    let body: Value = response.json().await.map_err(|_| {
        ApiError(
            StatusCode::BAD_GATEWAY,
            format!("Respons {provider} tidak valid."),
        )
    })?;
    let provider_error = body.get("error");
    let failed = if provider == "TikTok" {
        provider_error
            .and_then(|e| e.get("code"))
            .and_then(Value::as_str)
            .is_some_and(|v| v != "ok")
            || provider_error.is_some_and(Value::is_string)
    } else {
        provider_error.is_some()
    };
    if !status.is_success() || failed {
        let code = provider_error
            .and_then(|e| e.get("code"))
            .map(|v| v.to_string())
            .unwrap_or_else(|| status.as_u16().to_string());
        return Err(ApiError(
            StatusCode::BAD_GATEWAY,
            format!(
                "{provider} menolak permintaan (kode {code}). Periksa izin, spesifikasi media, status akun, dan batas API."
            ),
        ));
    }
    Ok(body)
}
async fn token_for(s: &AppState, provider: &str) -> Result<(Account, Token)> {
    let account =
        s.db.lock()
            .await
            .accounts
            .iter()
            .find(|a| a.provider == provider)
            .cloned()
            .ok_or(bad("Hubungkan akun tujuan terlebih dahulu."))?;
    let mut token = s.social.open(&account.sealed_token)?;
    if token.expires_at <= Utc::now().timestamp() + 300 {
        let c = &s.social.config;
        let body = if provider == "tiktok" {
            let refresh = token
                .refresh_token
                .as_deref()
                .ok_or(bad("Login TikTok kembali untuk memperbarui izin."))?;
            provider_json(
                s.social
                    .client
                    .post("https://open.tiktokapis.com/v2/oauth/token/")
                    .form(&[
                        ("client_key", c.tiktok_key.as_str()),
                        ("client_secret", &c.tiktok_secret),
                        ("grant_type", "refresh_token"),
                        ("refresh_token", refresh),
                    ]),
                "TikTok",
            )
            .await?
        } else {
            if token.expires_at <= Utc::now().timestamp() {
                return Err(bad("Sesi Instagram kedaluwarsa. Hubungkan akun kembali."));
            }
            provider_json(
                s.social
                    .client
                    .get("https://graph.instagram.com/refresh_access_token")
                    .query(&[
                        ("grant_type", "ig_refresh_token"),
                        ("access_token", &token.access_token),
                    ]),
                "Instagram",
            )
            .await?
        };
        token.access_token = required(&body, "access_token")?;
        token.refresh_token = body
            .get("refresh_token")
            .and_then(Value::as_str)
            .map(str::to_owned)
            .or(token.refresh_token);
        token.expires_at = Utc::now().timestamp()
            + body
                .get("expires_in")
                .and_then(Value::as_i64)
                .ok_or(bad("Masa berlaku token tidak tersedia."))?;
        let sealed = s.social.seal(&token)?;
        let mut db = s.db.lock().await;
        let mut next = db.clone();
        if let Some(a) = next
            .accounts
            .iter_mut()
            .find(|a| a.provider == provider && a.user_id == account.user_id)
        {
            a.sealed_token = sealed;
        }
        persist(&s.dir, &next)?;
        *db = next;
    }
    Ok((account, token))
}
fn required(v: &Value, key: &str) -> Result<String> {
    v.get(key)
        .and_then(|v| {
            v.as_str()
                .map(str::to_owned)
                .or_else(|| v.as_u64().map(|n| n.to_string()))
        })
        .filter(|v| !v.is_empty())
        .ok_or(ApiError(
            StatusCode::BAD_GATEWAY,
            format!("Provider tidak mengembalikan {key}."),
        ))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn media_link_is_bound_to_one_media_id() {
        let runtime = Runtime::unconfigured();
        let grant = runtime
            .media_grant("media-a")
            .unwrap_or_else(|_| panic!("grant"));
        assert!(runtime.verify_media_grant("media-a", &grant).is_ok());
        assert!(runtime.verify_media_grant("media-b", &grant).is_err());
    }
    #[test]
    fn vault_roundtrip_and_no_plaintext_in_storage() {
        let r = Runtime::unconfigured();
        let t = Token {
            access_token: "sensitive-test-token".into(),
            refresh_token: None,
            expires_at: 123,
            scope: "basic".into(),
        };
        let sealed = r.seal(&t).unwrap_or_else(|_| panic!("seal"));
        assert!(!sealed.contains("sensitive-test-token"));
        assert_eq!(
            r.open(&sealed)
                .unwrap_or_else(|_| panic!("open"))
                .access_token,
            t.access_token
        );
    }
    #[test]
    fn configuration_requires_explicit_credentials_and_https() {
        let c = Config::default();
        assert!(c.require("instagram").is_err());
        assert!(c.require("other").is_err());
    }
}
