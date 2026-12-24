# Mengaktifkan akun Instagram dan TikTok

Kode integrasi sudah memakai API resmi. Tidak ada seed analytics, akun contoh, token contoh, atau fallback metrik buatan. Tanpa kredensial yang valid, koneksi tetap nonaktif dan data tetap kosong.

Pengguna telah menyatakan belum memiliki aplikasi developer dan domain HTTPS. Karena itu login/publikasi akun asli belum dapat diverifikasi pada lingkungan ini. Panduan ini menyiapkan langkah yang perlu dilakukan setelah aplikasi developer tersedia.

## 1. Konfigurasi backend

Dari root proyek, salin contoh konfigurasi (jangan menimpa `.env` yang sudah berisi secret):

```powershell
Copy-Item services/api/.env.example services/api/.env
```

Isi variabel berikut di `services/api/.env`:

```dotenv
API_BIND=127.0.0.1:8080
FRONTEND_ORIGIN=http://localhost:8081
PUBLIC_API_URL=https://api.domain-milik-anda.com
INSTAGRAM_APP_ID=isi_instagram_app_id
INSTAGRAM_APP_SECRET=isi_instagram_app_secret
META_GRAPH_VERSION=v27.0
TIKTOK_CLIENT_KEY=isi_client_key
TIKTOK_CLIENT_SECRET=isi_client_secret
```

Anda boleh mengaktifkan satu platform terlebih dahulu. Jangan menggunakan ID/secret contoh di atas sebagai kredensial sungguhan. Jangan simpan secret di `EXPO_PUBLIC_*`, frontend, Git, tangkapan layar, atau chat.

Default `OAUTH_RETURN_URL` adalah `FRONTEND_ORIGIN/accounts`. Untuk build native yang memiliki scheme `instapload`, operator dapat mengubahnya menjadi `instapload://accounts`. Login menggunakan alur web OAuth di backend, termasuk saat dimulai dari aplikasi native. Konfigurasi platform di portal dan pengujian pada build native tetap diperlukan.

Restart backend setelah mengubah `.env`. Menu **Akun sosial** memperlihatkan nama konfigurasi yang masih kurang, tanpa memperlihatkan nilainya.

## 2. Domain HTTPS untuk callback dan pengambilan media

`PUBLIC_API_URL` harus mengarah ke reverse proxy HTTPS yang dapat mengakses backend lokal. Domain ini harus Anda kuasai dan daftarkan di portal developer. Alamat `localhost` bukan callback web TikTok yang valid.

Backend saat ini merupakan **workspace lokal untuk satu operator**, belum layanan SaaS dengan autentikasi/multi-tenant. Pertahankan endpoint pengelolaan akun, draft, upload, insights, dan publish pada loopback. Jangan mengekspos seluruh port 8080 ke internet.

Contoh lokasi Nginx untuk domain publik; konfigurasi sertifikat HTTPS disediakan sesuai infrastruktur Anda:

```nginx
location ~ ^/api/oauth/(instagram|tiktok)/(start|callback)$ {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    access_log off;
}

location ~ ^/api/public-media/[0-9a-f-]+$ {
    limit_except GET { deny all; }
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    access_log off;
}

location / { return 404; }
```

Login dimulai lewat `POST /api/integrations/:provider/connect` di API lokal. Server mengeluarkan ticket singkat sekali pakai untuk membuka endpoint `/start` publik. Callback memerlukan cookie HttpOnly + Secure + SameSite=Lax dan state yang cocok serta belum dipakai. State/ticket kedaluwarsa setelah 10 menit; restart server membatalkan sesi OAuth yang belum selesai. Query callback/ticket/grant jangan dicatat ke access log.

Media publikasi Instagram memakai `/api/public-media/:id?grant=...`. Grant terikat pada satu media dan berlaku satu jam. Endpoint `/api/media/:id` biasa serta `/info` tetap untuk aplikasi lokal. Tautan publikasi tetap valid setelah restart jika kunci token asli dipertahankan.

## 3. Instagram — Instagram API with Instagram Login

1. Buat aplikasi Meta dan tambahkan Instagram API dengan **Instagram Login**.
2. Gunakan **Instagram App ID dan Instagram App Secret** pada bagian API setup Instagram. Jangan tertukar dengan Facebook App ID/Secret.
3. Siapkan akun Instagram Business atau Creator. Tambahkan akun developer/tester sesuai pengaturan aplikasi.
4. Daftarkan redirect URI persis seperti berikut, termasuk konsistensi trailing slash:

   `https://api.domain-milik-anda.com/api/oauth/instagram/callback`

5. Siapkan izin `instagram_business_basic`, `instagram_business_content_publish`, dan `instagram_business_manage_insights`. App review/Advanced Access diperlukan sesuai akun yang dilayani; mengikuti alur standard access tidak otomatis memberi akses akun pelanggan.
6. Isi `.env`, restart backend, klik **Hubungkan akun** di Instapload, dan berikan izin di domain resmi Instagram.
7. Setelah callback sukses, sinkronisasi berjalan di backend. Jika sebagian insights tidak tersedia, aplikasi menampilkan peringatannya dan mempertahankan nilai `null`.

Publisher mendukung **satu foto JPEG** atau **satu video sebagai Reels**. PNG/WebP masih dapat disimpan sebagai media draft, tetapi ditolak dengan instruksi yang jelas saat publikasi Instagram. Carousel belum didukung karena composer masih satu media. Video diperiksa metadata/durasinya sebelum dikirim; spesifikasi codec/aspek/rate limit tetap divalidasi oleh Meta.

Alur token: authorization code → token singkat → token panjang → profil akun. Token panjang disimpan terenkripsi dan diperbarui menjelang kedaluwarsa saat digunakan. Jika token sudah tidak dapat diperbarui, hubungkan ulang melalui OAuth.

Referensi resmi: [Business Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login), [Insights](https://developers.facebook.com/documentation/instagram-platform/insights), [Publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing), [Graph API versions](https://developers.facebook.com/docs/graph-api/guides/versioning).

## 4. TikTok — Login Kit, Display API, Content Posting API

1. Buat aplikasi di TikTok Developer Portal. Aktifkan konfigurasi web Login Kit, Display API, dan Content Posting API yang diperlukan.
2. Daftarkan redirect URI HTTPS statis berikut:

   `https://api.domain-milik-anda.com/api/oauth/tiktok/callback`

3. Ajukan/aktifkan scope `user.info.basic`, `video.list`, dan `video.publish` sesuai persetujuan aplikasi. Verifikasi kepemilikan domain `PUBLIC_API_URL` atau URL prefix `https://api.domain-milik-anda.com/api/public-media/` di URL properties TikTok. Jika scope belum disetujui, sesuaikan `TIKTOK_SCOPES` untuk tahap pengujian; fitur tanpa scope tetap ditolak.
4. Tambahkan akun sandbox/tester jika aplikasi belum dirilis, isi client key/secret di `.env`, lalu hubungkan dari Instapload.
5. Sinkronisasi menggunakan video **publik** yang dikembalikan Display API. Akun tanpa video publik akan tetap menunjukkan daftar kosong.
6. Untuk publish, buat draft berisi satu video MP4/MOV yang dapat dibaca metadatanya. Buka **Publikasikan**, periksa preview dan nama akun, pilih privasi dari creator info, atur komentar/Duet/Stitch, disclosure komersial/AI jika relevan, serta konfirmasi Music Usage dan persetujuan publikasi.

Tidak ada privasi default. Backend mengambil creator info kembali sebelum init dan menolak pilihan yang tidak diizinkan, termasuk batas durasi akun. Karena media sudah disimpan di server, publisher memakai `PULL_FROM_URL` pada domain/prefix yang telah diverifikasi. Tautan media HTTPS bergrant harus dapat diunduh tanpa redirect selama proses berlangsung. Batas upload aplikasi tetap 50 MB; aplikasi tidak menambahkan musik, watermark, atau materi lain ke media pengguna.

Sebelum audit, TikTok dapat membatasi Direct Post ke privat. Akun, pilihan privasi, izin dan batas API dapat membatasi pengiriman meskipun kredensial valid. Aplikasi tidak menjanjikan publikasi publik sebelum persetujuan provider. Pedoman TikTok mengharuskan produk ditujukan untuk kreator dengan audiens pengguna luas; utilitas yang hanya untuk akun internal tim tidak memenuhi tujuan audit. Implementasi workspace lokal ini masih memerlukan auth dan rancangan multiuser sebelum pengajuan produk publik.

Referensi resmi: [Login web](https://developers.tiktok.com/docs/en/login-kit-web), [Token exchange](https://developers.tiktok.com/docs/en/oauth-get-a-user-access-token), [List videos](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-list), [Creator info](https://developers.tiktok.com/docs/en/content-posting-api-reference-query-creator-info), [Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post), [Sharing guidelines](https://developers.tiktok.com/docs/en/content-sharing-guidelines).

## 5. Makna analytics

- Semua metrik merupakan akumulasi konten saat disinkronkan. Grafik mengelompokkan akumulasi tersebut berdasarkan **tanggal unggah**. Grafik bukan histori views yang terjadi per hari.
- Interaksi yang dapat dibandingkan lintas platform = likes + komentar + shares. Engagement rate dihitung dari konten dengan ketiga metrik dan views yang tersedia, dibagi views pada populasi yang sama. Saves diekspor terpisah jika provider menyediakannya; TikTok Display API tidak menyediakannya.
- `null` berarti tidak disediakan/tidak tersedia, sedangkan `0` merupakan nilai nol dari provider. Metrik `null` tidak dimasukkan ranking atau denominator rata-rata.
- Ranking format memakai rata-rata views per konten; jam unggah menggunakan zona waktu perangkat dan menunjukkan korelasi dengan akumulasi views, bukan data audiens sedang aktif atau prediksi sebab-akibat.
- Sinkronisasi saat ini dibatasi 5 halaman terbaru per akun (Instagram hingga 125 konten, TikTok hingga 100). Jika masih ada halaman berikutnya, status memberi tahu bahwa cakupan terbatas.
- Rekomendasi adalah heuristik dari metrik akun, bukan output model AI atau janji performa. Tidak ada rekomendasi berbasis performa jika views belum tersedia.

## 6. Antrean, kegagalan, dan data lokal

Setiap pengiriman menyimpan snapshot media/caption dan akun tujuan agar edit draft berikutnya tidak mengubah job yang sudah disetujui. Satu platform hanya memproses satu publikasi aktif sekaligus. Status `published` diberikan berdasarkan konfirmasi provider. Proses sinkronisasi dan publikasi diserialkan untuk menjaga pembaruan token tetap konsisten.

Saat server terhenti di tengah init/upload/publish, status menjadi `needs_review` dan tidak dikirim ulang otomatis. Job yang sudah memiliki ID pemrosesan dapat melanjutkan polling. Jika status perlu diperiksa, lihat akun platform sebelum mencoba membuat pengiriman lain. Tidak ada klaim exactly-once ketika respons remote tidak diterima. Retry otomatis untuk operasi tulis tidak diaktifkan.

Jadwal pada kalender tetap **rencana lokal**, bukan worker publikasi terjadwal. Publikasi nyata saat ini dilakukan dengan tindakan **Publikasikan sekarang** dan konfirmasi eksplisit.

`data/database.json` menyimpan akun (dengan token terenkripsi), cache metrik, draft dan job. Jika `TOKEN_ENCRYPTION_KEY` tidak diset, backend membuat `data/token.key`. Cadangkan direktori data beserta kunci aslinya; kehilangan kunci memerlukan login ulang. Jika memakai secret manager, sediakan key base64 32 byte yang konsisten dan jangan menggantinya tanpa migrasi token.

Memutus koneksi menghapus token lokal dan cache metrik serta mencoba revoke pada provider. Jika revoke tidak terkonfirmasi, UI meminta pengguna mencabut akses juga melalui pengaturan akun provider. Draft dan posting yang sudah terbit tidak dihapus.

## Sebelum menjadi layanan publik multiuser

Implementasi ini belum memiliki autentikasi workspace, isolasi tenant, PostgreSQL/object storage, deployment multi-instance, rate limiting menyeluruh, webhook terverifikasi, atau cleanup media yatim. Tambahkan komponen tersebut sebelum membuka endpoint pengelolaan ke pengguna lain. Menyalakan HTTPS saja tidak mengubah API operator lokal ini menjadi layanan multiuser.
