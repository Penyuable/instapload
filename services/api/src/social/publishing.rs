use super::*;

#[derive(Deserialize)]
pub struct PublishRequest {
    platforms: Vec<String>,
    consent: bool,
    #[serde(default)]
    music_usage_confirmed: bool,
    #[serde(default)]
    tiktok: PublishOptions,
}
fn terminal(status: &str) -> bool {
    ["published", "failed", "needs_review"].contains(&status)
}
pub async fn jobs(State(s): State<AppState>) -> Json<Vec<Job>> {
    Json(s.db.lock().await.jobs.clone())
}
pub async fn creator_info(State(s): State<AppState>) -> Result<Json<Value>> {
    let _guard = s.social.operation.lock().await;
    let (account, token) = token_for(&s, "tiktok").await?;
    let info = query_creator(&s, &token).await?;
    Ok(Json(
        json!({"account":{"user_id":account.user_id,"username":account.username},"creator":info}),
    ))
}
async fn query_creator(s: &AppState, token: &Token) -> Result<Value> {
    if !token.scope.split(',').any(|v| v.trim() == "video.publish") {
        return Err(bad(
            "TikTok belum memberikan izin video.publish. Hubungkan akun kembali.",
        ));
    }
    let body = provider_json(
        s.social
            .client
            .post("https://open.tiktokapis.com/v2/post/publish/creator_info/query/")
            .bearer_auth(&token.access_token)
            .header(header::CONTENT_TYPE, "application/json; charset=UTF-8"),
        "TikTok",
    )
    .await?;
    body.get("data")
        .cloned()
        .ok_or(bad("Creator info TikTok tidak tersedia."))
}
fn check_tiktok(options: &PublishOptions, creator: &Value) -> Result<()> {
    let privacy = options
        .privacy_level
        .as_deref()
        .ok_or(bad("Pilih privasi TikTok secara eksplisit."))?;
    if !creator
        .get("privacy_level_options")
        .and_then(Value::as_array)
        .is_some_and(|a| a.iter().any(|v| v.as_str() == Some(privacy)))
    {
        return Err(bad(
            "Pilihan privasi tidak diizinkan oleh akun TikTok. Muat ulang creator info.",
        ));
    }
    for (key, disabled) in [
        ("comment_disabled", options.disable_comment),
        ("duet_disabled", options.disable_duet),
        ("stitch_disabled", options.disable_stitch),
    ] {
        if creator.get(key).and_then(Value::as_bool) == Some(true) && !disabled {
            return Err(bad(
                "Pengaturan interaksi tidak sesuai pembatasan kreator TikTok.",
            ));
        }
    }
    if options.commercial_content && !(options.brand_organic || options.brand_content) {
        return Err(bad("Pilih jenis konten komersial TikTok."));
    }
    if !options.commercial_content && (options.brand_organic || options.brand_content) {
        return Err(bad("Aktifkan disclosure untuk konten komersial."));
    }
    if options.brand_content && privacy == "SELF_ONLY" {
        return Err(bad(
            "Konten branded TikTok tidak dapat memakai privasi Hanya saya.",
        ));
    }
    Ok(())
}
fn video_seconds(s: &AppState, media: &Media) -> Result<f64> {
    if media.mime != "video/mp4" {
        return Err(bad("Publikasi video memerlukan berkas MP4/MOV yang valid."));
    }
    let file =
        std::fs::File::open(s.dir.join("uploads").join(&media.filename)).map_err(internal)?;
    let video = mp4::Mp4Reader::read_header(file, media.size as u64)
        .map_err(|_| bad("Metadata video tidak dapat dibaca. Ekspor ulang sebagai MP4 H.264."))?;
    let duration = video.duration().as_secs_f64();
    if duration <= 0.0 {
        return Err(bad("Durasi video tidak valid."));
    }
    Ok(duration)
}
pub async fn enqueue(
    State(s): State<AppState>,
    Path(id): Path<String>,
    Json(input): Json<PublishRequest>,
) -> Result<impl IntoResponse> {
    if !input.consent {
        return Err(bad("Persetujuan publikasi wajib diberikan."));
    }
    if input.platforms.is_empty()
        || input.platforms.len() > 2
        || input
            .platforms
            .iter()
            .any(|p| !["instagram", "tiktok"].contains(&p.as_str()))
        || (input.platforms.len() == 2 && input.platforms[0] == input.platforms[1])
    {
        return Err(bad("Platform publikasi tidak valid."));
    }
    let _guard = s.social.operation.lock().await;
    let (post, media) = {
        let db = s.db.lock().await;
        let post = db
            .posts
            .iter()
            .find(|p| p.id == id)
            .cloned()
            .ok_or(bad("Draft tidak ditemukan."))?;
        let media = db
            .media
            .iter()
            .find(|m| Some(&m.id) == post.media_id.as_ref())
            .cloned()
            .ok_or(bad("Unggah media sebelum mempublikasikan."))?;
        (post, media)
    };
    if post.format == "Carousel" {
        return Err(bad(
            "Publisher saat ini mendukung satu foto JPEG atau satu video. Carousel memerlukan beberapa media.",
        ));
    }
    let mut created = Vec::new();
    for provider in &input.platforms {
        if !post.platforms.contains(provider) {
            return Err(bad("Platform tujuan harus ada pada draft."));
        }
        s.social.config.require(provider)?;
        let (account, token) = token_for(&s, provider).await?;
        {
            let db = s.db.lock().await;
            if db.jobs.iter().any(|j| {
                j.provider == *provider
                    && (!terminal(&j.status)
                        || j.post_id == id
                            && ["published", "needs_review"].contains(&j.status.as_str()))
            }) {
                return Err(bad(
                    "Masih ada publikasi aktif, atau draft ini sudah dikirim/perlu pemeriksaan di platform. Periksa riwayat publikasi terlebih dahulu.",
                ));
            }
        }
        if provider == "instagram" {
            if media.mime != "image/jpeg" && media.mime != "video/mp4" {
                return Err(bad(
                    "Instagram menerima JPEG untuk foto atau MP4/MOV untuk Reels. Ubah media terlebih dahulu.",
                ));
            }
            if media.mime == "video/mp4" {
                video_seconds(&s, &media)?;
            }
        }
        if provider == "tiktok" {
            if !input.music_usage_confirmed {
                return Err(bad("Konfirmasi Music Usage TikTok sebelum publikasi."));
            }
            let duration = video_seconds(&s, &media)?;
            let info = query_creator(&s, &token).await?;
            check_tiktok(&input.tiktok, &info)?;
            let max = info
                .get("max_video_post_duration_sec")
                .and_then(Value::as_f64)
                .ok_or(bad("Batas durasi TikTok tidak tersedia."))?;
            if duration > max {
                return Err(bad("Durasi video melebihi batas akun TikTok."));
            }
        }
        let now = Utc::now().to_rfc3339();
        created.push(Job {
            id: Uuid::new_v4().to_string(),
            post_id: id.clone(),
            provider: provider.clone(),
            account_id: account.user_id,
            status: "queued".into(),
            remote_id: None,
            result_id: None,
            error: None,
            created_at: now.clone(),
            updated_at: now,
            options: input.tiktok.clone(),
            attempts: 0,
            snapshot: post.clone(),
        });
    }
    let mut db = s.db.lock().await;
    let mut next = db.clone();
    next.jobs.extend(created.clone());
    persist(&s.dir, &next)?;
    *db = next;
    Ok((StatusCode::ACCEPTED, Json(json!({"jobs":created}))))
}
async fn store_job(s: &AppState, job: &Job) -> Result<()> {
    let mut db = s.db.lock().await;
    let mut next = db.clone();
    let position = next
        .jobs
        .iter()
        .position(|j| j.id == job.id)
        .ok_or(bad("Job tidak ditemukan."))?;
    next.jobs[position] = job.clone();
    next.jobs[position].updated_at = Utc::now().to_rfc3339();
    persist(&s.dir, &next)?;
    *db = next;
    Ok(())
}
pub async fn worker(s: AppState) {
    // A remote write interrupted by a crash is never replayed automatically.
    {
        let mut db = s.db.lock().await;
        let mut next = db.clone();
        for j in &mut next.jobs {
            if ["initializing", "uploading", "publishing"].contains(&j.status.as_str()) {
                j.status = "needs_review".into();
                j.error=Some("Server terhenti saat menulis ke platform. Periksa akun tujuan sebelum mencoba ulang.".into());
            }
        }
        if persist(&s.dir, &next).is_ok() {
            *db = next;
        } else {
            eprintln!("Publish worker cannot recover persistent jobs; worker stopped");
            return;
        }
    }
    let mut tick = tokio::time::interval(std::time::Duration::from_secs(10));
    loop {
        tick.tick().await;
        let jobs = {
            let db = s.db.lock().await;
            db.jobs
                .iter()
                .filter(|j| !terminal(&j.status))
                .cloned()
                .collect::<Vec<_>>()
        };
        for mut job in jobs {
            let _guard = s.social.operation.lock().await;
            if let Err(ApiError(_, message)) = advance(&s, &mut job).await {
                job.error = Some(message);
                job.status =
                    if ["initializing", "uploading", "publishing"].contains(&job.status.as_str()) {
                        "needs_review".into()
                    } else if job.status == "processing" && job.attempts < 120 {
                        "processing".into()
                    } else {
                        "failed".into()
                    };
                if store_job(&s, &job).await.is_err() {
                    eprintln!("Publish state cannot be persisted; worker stopped");
                    return;
                }
            }
        }
    }
}
async fn advance(s: &AppState, job: &mut Job) -> Result<()> {
    let (account, token) = token_for(s, &job.provider).await?;
    if account.user_id != job.account_id {
        return Err(bad("Akun tujuan berubah. Publikasi dibatalkan."));
    }
    if job.status == "queued" {
        let media = {
            let db = s.db.lock().await;
            db.media
                .iter()
                .find(|m| Some(&m.id) == job.snapshot.media_id.as_ref())
                .cloned()
                .ok_or(bad("Media publikasi tidak ditemukan."))?
        };
        job.status = "initializing".into();
        store_job(s, job).await?;
        if job.provider == "instagram" {
            let public = format!("{}/api/media/{}", s.social.config.public_api, media.id);
            let mut params = vec![("caption", job.snapshot.caption.clone())];
            if media.mime == "image/jpeg" {
                params.push(("image_url", public));
            } else {
                params.push(("video_url", public));
                params.push(("media_type", "REELS".into()));
            }
            let body = provider_json(
                s.social
                    .client
                    .post(s.social.config.graph(&format!("{}/media", account.user_id)))
                    .bearer_auth(&token.access_token)
                    .form(&params),
                "Instagram",
            )
            .await?;
            job.remote_id = Some(required(&body, "id")?);
            job.status = "processing".into();
            store_job(s, job).await?;
        } else {
            let info = query_creator(s, &token).await?;
            check_tiktok(&job.options, &info)?;
            let body=provider_json(s.social.client.post("https://open.tiktokapis.com/v2/post/publish/video/init/").bearer_auth(&token.access_token).json(&json!({"post_info":{"title":job.snapshot.caption,"privacy_level":job.options.privacy_level,"disable_duet":job.options.disable_duet,"disable_comment":job.options.disable_comment,"disable_stitch":job.options.disable_stitch,"brand_content_toggle":job.options.brand_content,"brand_organic_toggle":job.options.brand_organic,"is_aigc":job.options.is_aigc},"source_info":{"source":"FILE_UPLOAD","video_size":media.size,"chunk_size":media.size,"total_chunk_count":1}})),"TikTok").await?;
            let data = body
                .get("data")
                .ok_or(bad("TikTok tidak mengembalikan sesi upload."))?;
            job.remote_id = Some(required(data, "publish_id")?);
            let url = reqwest::Url::parse(&required(data, "upload_url")?)
                .map_err(|_| bad("Upload URL TikTok tidak valid."))?;
            if url.scheme() != "https"
                || !url.host_str().is_some_and(|h| {
                    h == "open-upload.tiktokapis.com" || h.ends_with(".tiktokapis.com")
                })
            {
                return Err(bad("Upload host TikTok tidak diizinkan."));
            }
            job.status = "uploading".into();
            store_job(s, job).await?;
            let bytes = tokio::fs::read(s.dir.join("uploads").join(&media.filename))
                .await
                .map_err(internal)?;
            let uploaded=s.social.client.put(url).header(header::CONTENT_TYPE,"video/mp4").header(header::CONTENT_RANGE,format!("bytes 0-{}/{}",media.size-1,media.size)).body(bytes).timeout(std::time::Duration::from_secs(180)).send().await.map_err(|_| ApiError(StatusCode::BAD_GATEWAY,"Transfer video TikTok belum terkonfirmasi. Periksa status sebelum mencoba ulang.".into()))?;
            if !uploaded.status().is_success() {
                return Err(bad(
                    "TikTok menolak transfer video. Periksa status di akun tujuan.",
                ));
            }
            job.status = "processing".into();
            store_job(s, job).await?;
        }
    } else if job.status == "processing" {
        job.attempts += 1;
        if job.attempts > 120 {
            job.status = "needs_review".into();
            job.error=Some("Pemrosesan belum selesai setelah batas polling. Periksa status di platform tujuan.".into());
            return store_job(s, job).await;
        }
        let id = job
            .remote_id
            .as_deref()
            .ok_or(bad("ID publikasi provider tidak tersedia."))?;
        if job.provider == "instagram" {
            let status = provider_json(
                s.social
                    .client
                    .get(s.social.config.graph(id))
                    .bearer_auth(&token.access_token)
                    .query(&[("fields", "status_code")]),
                "Instagram",
            )
            .await?;
            match status.get("status_code").and_then(Value::as_str) {
                Some("FINISHED") => {
                    let container = id.to_owned();
                    job.status = "publishing".into();
                    store_job(s, job).await?;
                    let response = provider_json(
                        s.social
                            .client
                            .post(
                                s.social
                                    .config
                                    .graph(&format!("{}/media_publish", account.user_id)),
                            )
                            .bearer_auth(&token.access_token)
                            .form(&[("creation_id", container)]),
                        "Instagram",
                    )
                    .await?;
                    job.result_id = Some(required(&response, "id")?);
                    job.status = "published".into();
                    job.error = None;
                }
                Some("PUBLISHED") => {
                    job.status = "published".into();
                    job.error = None;
                }
                Some("ERROR" | "EXPIRED") => {
                    job.status = "failed".into();
                    job.error=Some("Instagram tidak dapat memproses media. Periksa spesifikasi file dan izin publishing.".into());
                }
                _ => {}
            }
        } else {
            let status = provider_json(
                s.social
                    .client
                    .post("https://open.tiktokapis.com/v2/post/publish/status/fetch/")
                    .bearer_auth(&token.access_token)
                    .json(&json!({"publish_id":id})),
                "TikTok",
            )
            .await?;
            match status.pointer("/data/status").and_then(Value::as_str) {
                Some("PUBLISH_COMPLETE") => {
                    job.status = "published".into();
                    job.result_id = status
                        .pointer("/data/publicaly_available_post_id/0")
                        .or_else(|| status.pointer("/data/publicly_available_post_id/0"))
                        .and_then(Value::as_str)
                        .map(str::to_owned);
                    job.error = None;
                }
                Some("FAILED") => {
                    job.status = "failed".into();
                    job.error = Some(format!(
                        "TikTok gagal mempublikasikan: {}",
                        status
                            .pointer("/data/fail_reason")
                            .and_then(Value::as_str)
                            .unwrap_or("lihat status akun")
                    ));
                }
                _ => {}
            }
        }
        store_job(s, job).await?;
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tiktok_privacy_is_explicit_and_account_specific() {
        let info = json!({"privacy_level_options":["SELF_ONLY"],"duet_disabled":true});
        let mut options = PublishOptions::default();
        assert!(check_tiktok(&options, &info).is_err());
        options.privacy_level = Some("PUBLIC_TO_EVERYONE".into());
        assert!(check_tiktok(&options, &info).is_err());
        options.privacy_level = Some("SELF_ONLY".into());
        options.disable_duet = true;
        assert!(check_tiktok(&options, &info).is_ok());
        options.brand_content = true;
        options.commercial_content = true;
        assert!(check_tiktok(&options, &info).is_err());
    }
}
