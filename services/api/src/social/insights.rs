use super::*;

pub async fn analytics(State(s): State<AppState>) -> Json<Value> {
    let db = s.db.lock().await;
    let warnings: Vec<_> = db
        .accounts
        .iter()
        .filter_map(|a| {
            a.sync_error
                .as_ref()
                .map(|error| json!({"provider":a.provider,"error":error}))
        })
        .collect();
    Json(
        json!({"source":"live","records":db.metrics,"warnings":warnings,"synced_at":db.accounts.iter().filter_map(|a|a.synced_at.as_ref()).max(),"notice":"Akumulasi metrik konten asli. Metrik yang tidak disediakan platform bernilai null; bukan nol. Filter tanggal mengacu tanggal unggah."}),
    )
}
pub async fn sync(State(s): State<AppState>) -> Result<Json<Value>> {
    if s.db.lock().await.accounts.is_empty() {
        return Err(bad("Hubungkan akun Instagram atau TikTok terlebih dahulu."));
    }
    if s.social
        .syncing
        .swap(true, std::sync::atomic::Ordering::SeqCst)
    {
        return Ok(Json(json!({"started":false,"syncing":true})));
    }
    tokio::spawn(async move {
        if run_sync(&s).await.is_err() {
            eprintln!("Insights sync could not persist results");
        }
        s.social
            .syncing
            .store(false, std::sync::atomic::Ordering::SeqCst);
    });
    Ok(Json(json!({"started":true,"syncing":true})))
}
async fn run_sync(s: &AppState) -> Result<()> {
    let _guard = s.social.operation.lock().await;
    let providers: Vec<_> =
        s.db.lock()
            .await
            .accounts
            .iter()
            .map(|a| a.provider.clone())
            .collect();
    if providers.is_empty() {
        return Err(bad("Hubungkan akun Instagram atau TikTok terlebih dahulu."));
    }
    let mut results = Vec::new();
    for provider in providers {
        let fetched = fetch(s, &provider).await;
        let mut db = s.db.lock().await;
        let mut next = db.clone();
        match fetched {
            Ok((records, partial)) => {
                let count = records.len();
                next.metrics.retain(|m| m.platform != provider);
                next.metrics.extend(records);
                if let Some(a) = next.accounts.iter_mut().find(|a| a.provider == provider) {
                    a.synced_at = Some(Utc::now().to_rfc3339());
                    a.sync_error = partial.clone();
                }
                results
                    .push(json!({"provider":provider,"ok":true,"count":count,"warning":partial}));
            }
            Err(ApiError(_, error)) => {
                if let Some(a) = next.accounts.iter_mut().find(|a| a.provider == provider) {
                    a.sync_error = Some(error.clone());
                }
                results.push(json!({"provider":provider,"ok":false,"error":error}));
            }
        }
        persist(&s.dir, &next)?;
        *db = next;
    }
    Ok(())
}
async fn fetch(s: &AppState, provider: &str) -> Result<(Vec<Metric>, Option<String>)> {
    let (account, token) = token_for(s, provider).await?;
    let mut records = Vec::new();
    let mut cursor: Option<Value> = None;
    let mut partial = false;
    let mut has_more = false;
    for _ in 0..5 {
        let body = if provider == "tiktok" {
            if !token.scope.split(',').any(|v| v.trim() == "video.list") {
                return Err(bad("Hubungkan TikTok kembali dan berikan izin video.list."));
            }
            let mut data = json!({"max_count":20});
            if let Some(c) = &cursor {
                data["cursor"] = c.clone();
            }
            provider_json(s.social.client.post("https://open.tiktokapis.com/v2/video/list/").bearer_auth(&token.access_token).query(&[("fields","id,title,create_time,cover_image_url,share_url,view_count,like_count,comment_count,share_count")]).json(&data),"TikTok").await?
        } else {
            let mut request=s.social.client.get(s.social.config.graph(&format!("{}/media",account.user_id))).bearer_auth(&token.access_token).query(&[("fields","id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,media_url,like_count,comments_count"),("limit","25")]);
            if let Some(c) = &cursor {
                request = request.query(&[("after", c.as_str().unwrap_or(""))]);
            }
            provider_json(request, "Instagram").await?
        };
        let list = if provider == "tiktok" {
            body.pointer("/data/videos")
        } else {
            body.get("data")
        }
        .and_then(Value::as_array)
        .ok_or(ApiError(
            StatusCode::BAD_GATEWAY,
            "Daftar konten provider tidak valid.".into(),
        ))?;
        for item in list {
            let mut metric = normalize(provider, &account.user_id, item)?;
            if provider == "instagram" {
                // Unsupported or unavailable insights stay null; profile counts remain actual counts.
                let insights = provider_json(
                    s.social
                        .client
                        .get(
                            s.social
                                .config
                                .graph(&format!("{}/insights", required(item, "id")?)),
                        )
                        .bearer_auth(&token.access_token)
                        .query(&[("metric", "views,likes,comments,shares,saved")]),
                    "Instagram",
                )
                .await;
                if let Ok(body) = insights {
                    if let Some(data) = body.get("data").and_then(Value::as_array) {
                        for value in data {
                            let count = value
                                .pointer("/total_value/value")
                                .or_else(|| value.pointer("/values/0/value"))
                                .and_then(Value::as_u64);
                            match value.get("name").and_then(Value::as_str) {
                                Some("views") => metric.views = count,
                                Some("likes") => metric.likes = count.or(metric.likes),
                                Some("comments") => metric.comments = count.or(metric.comments),
                                Some("shares") => metric.shares = count,
                                Some("saved") => metric.saves = count,
                                _ => {}
                            }
                        }
                    }
                } else {
                    partial = true;
                    for metric_name in ["views", "shares", "saved"] {
                        if let Ok(single) = provider_json(
                            s.social
                                .client
                                .get(
                                    s.social
                                        .config
                                        .graph(&format!("{}/insights", required(item, "id")?)),
                                )
                                .bearer_auth(&token.access_token)
                                .query(&[("metric", metric_name)]),
                            "Instagram",
                        )
                        .await
                        {
                            let value = single
                                .pointer("/data/0/total_value/value")
                                .or_else(|| single.pointer("/data/0/values/0/value"))
                                .and_then(Value::as_u64);
                            match metric_name {
                                "views" => metric.views = value,
                                "shares" => metric.shares = value,
                                "saved" => metric.saves = value,
                                _ => {}
                            }
                        }
                    }
                }
            }
            records.push(metric);
        }
        has_more = if provider == "tiktok" {
            body.pointer("/data/has_more")
                .and_then(Value::as_bool)
                .unwrap_or(false)
        } else {
            body.pointer("/paging/next").is_some()
        };
        cursor = if provider == "tiktok" {
            body.pointer("/data/cursor").cloned()
        } else {
            body.pointer("/paging/cursors/after").cloned()
        };
        if !has_more || cursor.is_none() {
            break;
        }
    }
    let warning = if partial {
        Some("Sebagian insights Instagram tidak tersedia. Periksa izin insights dan jenis media; nilai yang tidak tersedia tidak diisi dengan angka buatan.".into())
    } else if has_more {
        Some(
            "Sinkronisasi dibatasi 5 halaman terbaru per akun. Konten lebih lama belum dimuat."
                .into(),
        )
    } else {
        None
    };
    Ok((records, warning))
}
fn normalize(provider: &str, account: &str, v: &Value) -> Result<Metric> {
    let remote_id = required(v, "id")?;
    let date = if provider == "tiktok" {
        DateTime::from_timestamp(
            v.get("create_time")
                .and_then(Value::as_i64)
                .ok_or(bad("Tanggal TikTok tidak tersedia."))?,
            0,
        )
        .ok_or(bad("Tanggal TikTok tidak valid."))?
        .to_rfc3339()
    } else {
        required(v, "timestamp")?
    };
    let date = DateTime::parse_from_rfc3339(&date)
        .or_else(|_| DateTime::parse_from_str(&date, "%Y-%m-%dT%H:%M:%S%z"))
        .map_err(|_| bad("Tanggal media provider tidak valid."))?
        .to_rfc3339();
    let text = v
        .get(if provider == "tiktok" {
            "title"
        } else {
            "caption"
        })
        .and_then(Value::as_str)
        .unwrap_or("");
    let format = if provider == "tiktok" {
        "Video"
    } else {
        match v.get("media_type").and_then(Value::as_str) {
            Some("CAROUSEL_ALBUM") => "Carousel",
            Some("VIDEO") => "Reels",
            _ => "Foto",
        }
    };
    Ok(Metric {
        id: format!("{provider}:{remote_id}"),
        account_id: account.into(),
        title: if text.is_empty() {
            format!("Konten {remote_id}")
        } else {
            text.chars().take(120).collect()
        },
        platform: provider.into(),
        format: format.into(),
        date,
        views: v.get("view_count").and_then(Value::as_u64),
        likes: v.get("like_count").and_then(Value::as_u64),
        comments: v
            .get(if provider == "tiktok" {
                "comment_count"
            } else {
                "comments_count"
            })
            .and_then(Value::as_u64),
        shares: v.get("share_count").and_then(Value::as_u64),
        saves: None,
        thumbnail_url: v
            .get(if provider == "tiktok" {
                "cover_image_url"
            } else if format == "Reels" {
                "thumbnail_url"
            } else {
                "media_url"
            })
            .and_then(Value::as_str)
            .map(str::to_owned),
        permalink: v
            .get(if provider == "tiktok" {
                "share_url"
            } else {
                "permalink"
            })
            .and_then(Value::as_str)
            .map(str::to_owned),
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn provider_metrics_preserve_missing_values() {
        let m=normalize("tiktok","account",&json!({"id":"real-id","title":"Title","create_time":1700000000,"view_count":120,"like_count":0,"comment_count":2,"share_count":3})).unwrap_or_else(|_|panic!("normalize"));
        assert_eq!(m.views, Some(120));
        assert_eq!(m.likes, Some(0));
        assert_eq!(m.saves, None);
    }
}
