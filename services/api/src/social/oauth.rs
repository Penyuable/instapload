use super::*;
use axum::response::Redirect;

fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    headers
        .get(header::COOKIE)?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|part| {
            part.trim()
                .strip_prefix(&format!("{name}="))
                .map(str::to_owned)
        })
}
fn state_cookie(provider: &str, state: &str, clear: bool) -> String {
    format!(
        "instapload_oauth_{provider}={state}; HttpOnly; Secure; SameSite=Lax; Path=/api/oauth/{provider}/; Max-Age={}",
        if clear { 0 } else { 600 }
    )
}
#[derive(Deserialize)]
pub struct Start {
    ticket: String,
}
pub async fn start(
    State(s): State<AppState>,
    Path(provider): Path<String>,
    Query(q): Query<Start>,
) -> Result<Response> {
    let c = &s.social.config;
    c.require(&provider)?;
    let state = Uuid::new_v4().to_string();
    let mut pending = s.social.pending.lock().await;
    pending.retain(|_, p| p.expires > Utc::now().timestamp());
    let ticket = pending.remove(&q.ticket).ok_or(bad(
        "Tautan login kedaluwarsa. Mulai dari tombol Hubungkan di aplikasi.",
    ))?;
    if ticket.provider != provider || ticket.phase != "start" {
        return Err(bad("Tautan login tidak cocok."));
    }
    if pending.len() >= 128 {
        return Err(ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Terlalu banyak percobaan login. Coba beberapa menit lagi.".into(),
        ));
    }
    pending.insert(
        state.clone(),
        Pending {
            provider: provider.clone(),
            expires: Utc::now().timestamp() + 600,
            phase: "callback",
        },
    );
    drop(pending);
    let mut url = reqwest::Url::parse(if provider == "instagram" {
        "https://www.instagram.com/oauth/authorize"
    } else {
        "https://www.tiktok.com/v2/auth/authorize/"
    })
    .map_err(internal)?;
    url.query_pairs_mut()
        .append_pair(
            if provider == "instagram" {
                "client_id"
            } else {
                "client_key"
            },
            if provider == "instagram" {
                &c.instagram_id
            } else {
                &c.tiktok_key
            },
        )
        .append_pair("redirect_uri", &c.callback(&provider))
        .append_pair("response_type", "code")
        .append_pair("state", &state)
        .append_pair(
            "scope",
            if provider == "instagram" {
                &c.instagram_scopes
            } else {
                &c.tiktok_scopes
            },
        );
    let mut response = Redirect::temporary(url.as_str()).into_response();
    response.headers_mut().insert(
        header::SET_COOKIE,
        state_cookie(&provider, &state, false)
            .parse()
            .map_err(internal)?,
    );
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
    response
        .headers_mut()
        .insert(header::REFERRER_POLICY, "no-referrer".parse().unwrap());
    Ok(response)
}
#[derive(Deserialize)]
pub struct Callback {
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
}
pub async fn callback(
    State(s): State<AppState>,
    Path(provider): Path<String>,
    headers: HeaderMap,
    Query(q): Query<Callback>,
) -> Result<Response> {
    s.social.config.require(&provider)?;
    let state = q.state.as_deref().ok_or(bad(
        "OAuth state tidak tersedia. Mulai login dari aplikasi.",
    ))?;
    if cookie_value(&headers, &format!("instapload_oauth_{provider}")).as_deref() != Some(state) {
        return Err(bad(
            "Sesi login tidak cocok. Mulai login kembali di browser yang sama.",
        ));
    }
    let pending = s
        .social
        .pending
        .lock()
        .await
        .remove(state)
        .ok_or(bad("Sesi OAuth kedaluwarsa atau sudah digunakan."))?;
    if pending.provider != provider
        || pending.phase != "callback"
        || pending.expires < Utc::now().timestamp()
    {
        return Err(bad("Sesi OAuth kedaluwarsa."));
    }
    let outcome = if q.error.is_some() {
        "cancelled"
    } else if let Some(code) = q.code {
        let _guard = s.social.operation.lock().await;
        match exchange(&s, &provider, &code).await {
            Ok(()) => "connected",
            Err(_) => "failed",
        }
    } else {
        "failed"
    };
    let mut destination = reqwest::Url::parse(&s.social.config.return_url)
        .map_err(|_| bad("OAUTH_RETURN_URL tidak valid."))?;
    if !["http", "https", "instapload"].contains(&destination.scheme()) {
        return Err(bad("OAUTH_RETURN_URL memakai scheme yang tidak didukung."));
    }
    destination
        .query_pairs_mut()
        .append_pair("oauth", outcome)
        .append_pair("provider", &provider);
    let mut response = Redirect::to(destination.as_str()).into_response();
    response.headers_mut().insert(
        header::SET_COOKIE,
        state_cookie(&provider, "", true)
            .parse()
            .map_err(internal)?,
    );
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
    response
        .headers_mut()
        .insert(header::REFERRER_POLICY, "no-referrer".parse().unwrap());
    Ok(response)
}
async fn exchange(s: &AppState, provider: &str, code: &str) -> Result<()> {
    let c = &s.social.config;
    let (token, user_id, username) = if provider == "instagram" {
        let short = provider_json(
            s.social
                .client
                .post("https://api.instagram.com/oauth/access_token")
                .multipart(
                    reqwest::multipart::Form::new()
                        .text("client_id", c.instagram_id.clone())
                        .text("client_secret", c.instagram_secret.clone())
                        .text("grant_type", "authorization_code")
                        .text("redirect_uri", c.callback(provider))
                        .text("code", code.to_owned()),
                ),
            "Instagram",
        )
        .await?;
        let short = short
            .get("data")
            .and_then(Value::as_array)
            .and_then(|a| a.first())
            .unwrap_or(&short);
        let access = required(short, "access_token")?;
        let long = provider_json(
            s.social
                .client
                .get("https://graph.instagram.com/access_token")
                .query(&[
                    ("grant_type", "ig_exchange_token"),
                    ("client_secret", c.instagram_secret.as_str()),
                    ("access_token", &access),
                ]),
            "Instagram",
        )
        .await?;
        let token = Token {
            access_token: required(&long, "access_token")?,
            refresh_token: None,
            expires_at: Utc::now().timestamp()
                + long
                    .get("expires_in")
                    .and_then(Value::as_i64)
                    .ok_or(bad("Masa berlaku token Instagram tidak tersedia."))?,
            scope: c.instagram_scopes.clone(),
        };
        let profile = provider_json(
            s.social
                .client
                .get(c.graph("me"))
                .bearer_auth(&token.access_token)
                .query(&[("fields", "user_id,username")]),
            "Instagram",
        )
        .await?;
        let id = profile
            .get("user_id")
            .or_else(|| profile.get("id"))
            .ok_or(bad("ID akun Instagram tidak tersedia."))?;
        let user_id = id
            .as_str()
            .map(str::to_owned)
            .or_else(|| id.as_u64().map(|n| n.to_string()))
            .ok_or(bad("ID akun Instagram tidak valid."))?;
        let username = required(&profile, "username")?;
        (token, user_id, username)
    } else {
        let body = provider_json(
            s.social
                .client
                .post("https://open.tiktokapis.com/v2/oauth/token/")
                .form(&[
                    ("client_key", c.tiktok_key.as_str()),
                    ("client_secret", &c.tiktok_secret),
                    ("grant_type", "authorization_code"),
                    ("redirect_uri", &c.callback(provider)),
                    ("code", code),
                ]),
            "TikTok",
        )
        .await?;
        let token = Token {
            access_token: required(&body, "access_token")?,
            refresh_token: Some(required(&body, "refresh_token")?),
            expires_at: Utc::now().timestamp()
                + body
                    .get("expires_in")
                    .and_then(Value::as_i64)
                    .ok_or(bad("Masa berlaku token TikTok tidak tersedia."))?,
            scope: required(&body, "scope")?,
        };
        if !token
            .scope
            .split(',')
            .any(|s| s.trim() == "user.info.basic")
        {
            return Err(bad("Izin profil TikTok belum diberikan."));
        }
        let profile = provider_json(
            s.social
                .client
                .get("https://open.tiktokapis.com/v2/user/info/")
                .bearer_auth(&token.access_token)
                .query(&[("fields", "open_id,display_name")]),
            "TikTok",
        )
        .await?;
        let user = profile
            .pointer("/data/user")
            .ok_or(bad("Profil TikTok tidak tersedia."))?;
        (
            token,
            required(user, "open_id")?,
            required(user, "display_name")?,
        )
    };
    let account = Account {
        provider: provider.into(),
        user_id: user_id.clone(),
        username,
        sealed_token: s.social.seal(&token)?,
        connected_at: Utc::now().to_rfc3339(),
        synced_at: None,
        sync_error: None,
    };
    let mut db = s.db.lock().await;
    let mut next = db.clone();
    if next.jobs.iter().any(|j| {
        j.provider == provider
            && !["published", "failed", "needs_review"].contains(&j.status.as_str())
    }) {
        return Err(bad(
            "Tunggu proses publikasi selesai sebelum mengganti akun.",
        ));
    }
    next.accounts.retain(|a| a.provider != provider);
    next.metrics.retain(|m| m.platform != provider);
    next.accounts.push(account);
    persist(&s.dir, &next)?;
    *db = next;
    Ok(())
}
pub async fn disconnect(
    State(s): State<AppState>,
    Path(provider): Path<String>,
) -> Result<Json<Value>> {
    let _guard = s.social.operation.lock().await;
    let account =
        s.db.lock()
            .await
            .accounts
            .iter()
            .find(|a| a.provider == provider)
            .cloned()
            .ok_or(bad("Akun belum terhubung."))?;
    {
        let db = s.db.lock().await;
        if db.jobs.iter().any(|j| {
            j.provider == provider
                && !["published", "failed", "needs_review"].contains(&j.status.as_str())
        }) {
            return Err(bad(
                "Tunggu publikasi yang sedang berlangsung sebelum memutus koneksi.",
            ));
        }
    }
    let token = s.social.open(&account.sealed_token).ok();
    let revoked = if let Some(token) = token {
        if provider == "tiktok" {
            provider_json(
                s.social
                    .client
                    .post("https://open.tiktokapis.com/v2/oauth/revoke/")
                    .form(&[
                        ("client_key", s.social.config.tiktok_key.as_str()),
                        ("client_secret", &s.social.config.tiktok_secret),
                        ("token", &token.access_token),
                    ]),
                "TikTok",
            )
            .await
            .is_ok()
        } else {
            provider_json(
                s.social
                    .client
                    .delete(
                        s.social
                            .config
                            .graph(&format!("{}/permissions", account.user_id)),
                    )
                    .bearer_auth(&token.access_token),
                "Instagram",
            )
            .await
            .is_ok()
        }
    } else {
        false
    };
    let mut db = s.db.lock().await;
    let mut next = db.clone();
    next.accounts.retain(|a| a.provider != provider);
    next.metrics.retain(|m| m.platform != provider);
    persist(&s.dir, &next)?;
    *db = next;
    Ok(Json(
        json!({"disconnected":true,"revoked":revoked,"notice":if revoked {"Koneksi dan izin dicabut."}else{"Token lokal dihapus. Cabut izin juga lewat pengaturan akun sosial; konfirmasi provider belum diterima."}}),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn oauth_ticket_cookie_and_cancellation_are_single_use() {
        let dir = tempfile::tempdir().unwrap();
        let runtime = Runtime::new(
            Config {
                instagram_id: "test-app".into(),
                instagram_secret: "test-secret".into(),
                public_api: "https://api.example.com".into(),
                return_url: "http://localhost:8081/accounts".into(),
                ..Config::default()
            },
            [1; 32],
        );
        let s = AppState {
            db: Arc::new(Mutex::new(Database::default())),
            dir: dir.path().into(),
            social: Arc::new(runtime),
        };
        let Json(result) = super::super::connect(State(s.clone()), Path("instagram".into()))
            .await
            .unwrap_or_else(|_| panic!("ticket"));
        let link = reqwest::Url::parse(result["url"].as_str().unwrap()).unwrap();
        let ticket = link
            .query_pairs()
            .find(|(key, _)| key == "ticket")
            .unwrap()
            .1
            .into_owned();
        let response = start(
            State(s.clone()),
            Path("instagram".into()),
            Query(Start {
                ticket: ticket.clone(),
            }),
        )
        .await
        .unwrap_or_else(|_| panic!("start"));
        let cookie = response.headers()[header::SET_COOKIE].to_str().unwrap();
        assert!(
            cookie.contains("HttpOnly")
                && cookie.contains("Secure")
                && cookie.contains("SameSite=Lax")
        );
        let target =
            reqwest::Url::parse(response.headers()[header::LOCATION].to_str().unwrap()).unwrap();
        assert_eq!(target.host_str(), Some("www.instagram.com"));
        let state = target
            .query_pairs()
            .find(|(key, _)| key == "state")
            .unwrap()
            .1
            .into_owned();
        assert!(
            start(
                State(s.clone()),
                Path("instagram".into()),
                Query(Start { ticket })
            )
            .await
            .is_err()
        );
        let mut headers = HeaderMap::new();
        headers.insert(
            header::COOKIE,
            format!("instapload_oauth_instagram={state}")
                .parse()
                .unwrap(),
        );
        let response = callback(
            State(s.clone()),
            Path("instagram".into()),
            headers.clone(),
            Query(Callback {
                code: None,
                state: Some(state.clone()),
                error: Some("access_denied".into()),
            }),
        )
        .await
        .unwrap_or_else(|_| panic!("cancel callback"));
        assert!(
            response.headers()[header::LOCATION]
                .to_str()
                .unwrap()
                .contains("oauth=cancelled")
        );
        assert!(
            callback(
                State(s),
                Path("instagram".into()),
                headers,
                Query(Callback {
                    code: None,
                    state: Some(state),
                    error: Some("access_denied".into())
                })
            )
            .await
            .is_err()
        );
    }
    #[test]
    fn cookies_require_exact_provider_binding() {
        let mut h = HeaderMap::new();
        h.insert(
            header::COOKIE,
            "other=value; instapload_oauth_tiktok=state-a"
                .parse()
                .unwrap(),
        );
        assert_eq!(
            cookie_value(&h, "instapload_oauth_tiktok").as_deref(),
            Some("state-a")
        );
        assert_eq!(cookie_value(&h, "instapload_oauth_instagram"), None);
    }
    #[tokio::test]
    async fn callback_with_forged_state_is_rejected_before_token_exchange() {
        let dir = tempfile::tempdir().unwrap();
        let runtime = Runtime::new(
            Config {
                instagram_id: "id".into(),
                instagram_secret: "secret".into(),
                public_api: "https://api.example.com".into(),
                ..Config::default()
            },
            [1; 32],
        );
        let s = AppState {
            db: Arc::new(Mutex::new(Database::default())),
            dir: dir.path().into(),
            social: Arc::new(runtime),
        };
        let result = callback(
            State(s),
            Path("instagram".into()),
            HeaderMap::new(),
            Query(Callback {
                code: Some("untrusted-code".into()),
                state: Some("forged-state".into()),
                error: None,
            }),
        )
        .await;
        assert!(matches!(result, Err(ApiError(StatusCode::BAD_REQUEST, _))));
    }
}
