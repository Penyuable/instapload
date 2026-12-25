# Instapload

Aplikasi workspace kreator untuk web, Android, dan iOS. Frontend React Native + Expo + TypeScript; backend Rust + Axum. Kebutuhan asli dan batas MVP ada di [PRD.md](PRD.md).

**Status: aplikasi satu workspace lokal dengan integrasi API asli.** OAuth Instagram/TikTok, token vault terenkripsi, sinkronisasi insights, preview media, persetujuan publikasi, dan worker pengiriman sudah diimplementasikan. Tidak ada analytics dummy. Tanpa akun terhubung, analytics dan saran konten kosong. Pengguna belum memiliki aplikasi developer/domain HTTPS, sehingga koneksi dan publikasi akun asli belum dapat diuji. Ikuti [panduan konfigurasi](docs/INTEGRATIONS.md).

## Menjalankan di Windows

Node.js 22+ dan Rust stable sudah tersedia pada mesin ini. Dependensi npm, crate Rust, dan toolchain GNU portable telah dipasang. Gunakan `npm.cmd` di PowerShell apabila `npm.ps1` diblokir execution policy.

Untuk menjalankan web dan backend sekaligus dari root proyek:

```bash
npm install
npm run dev
```

Gunakan `Ctrl+C` untuk menghentikan keduanya. Pastikan server lama pada port 8080/8081 sudah dihentikan sebelum menjalankan perintah ini. Dependensi frontend tetap dipasang terpisah melalui `npm --prefix apps/client ci` bila belum ada.

Untuk menjalankan layanan secara terpisah, terminal pertama:

```powershell
npm.cmd run api
```

Terminal kedua:

```powershell
npm.cmd run web
```

Buka **http://localhost:8081/dashboard**. API berjalan di **http://localhost:8080/api/health**. Saat API offline, aplikasi menampilkan kesalahan atau cache akun asli yang sebelumnya sudah dimuat; tidak membuat data pengganti.

Untuk instalasi ulang frontend:

```powershell
npm.cmd --prefix apps/client ci
```

Untuk Linux/macOS, jalankan `cargo run` dari `services/api` dan `npm run web` dari root. Script `npm run api` khusus Windows. Backend membaca `.env` di direktori `services/api`; frontend membaca `.env` di `apps/client`. Salin `.env.example` bila perlu mengubah konfigurasi. File `.env` tidak masuk Git.

## Android dan iOS

```powershell
npm.cmd start
```

Pindai QR menggunakan Expo Go yang kompatibel dengan SDK proyek atau gunakan development build. Untuk ponsel fisik di LAN yang sama:

1. Set `EXPO_PUBLIC_API_URL=http://IP-KOMPUTER:8080` di `apps/client/.env`.
2. Set `API_BIND=0.0.0.0:8080` di `services/api/.env`, lalu restart API dan Metro.
3. Gunakan hanya jaringan development tepercaya; backend ini belum memiliki autentikasi/isolation workspace.

`localhost` pada ponsel menunjuk ponsel itu sendiri. Android Emulator memakai `http://10.0.2.2:8080`. iOS Simulator di Mac dapat memakai `localhost` jika API berjalan pada Mac yang sama. Konfigurasi CORS default membolehkan web `http://localhost:8081`; ubah `FRONTEND_ORIGIN` jika origin web berubah. Native fetch tidak memakai CORS.

Untuk emulator Android yang telah terpasang: `npm.cmd run android`. Simulator/build iOS lokal memerlukan macOS + Xcode. Build cloud dapat memakai EAS setelah login akun Expo dan menyiapkan signing:

```powershell
cd apps/client
npx.cmd eas-cli@latest build --platform android --profile preview
npx.cmd eas-cli@latest build --platform ios --profile production
```

`eas.json` sudah disediakan. Ganti bundle identifier/package `com.instapload.app` dengan identifier milik Anda sebelum distribusi. Build APK/IPA, signing, dan pengujian perangkat fisik belum dijalankan.

## Fitur yang tersedia

- Dashboard adaptif, grafik tayangan, distribusi platform, ranking konten. Navigasi Expo Router menggunakan URL `/dashboard`, `/calendar`, `/content`, `/analytics`, `/ideas`, dan `/accounts`.
- Filter Instagram/TikTok dan periode 7/30 hari; semua angka dan rekomendasi mengikuti filter.
- Analytics memakai data provider; interaksi = likes + komentar + shares. Engagement rate memakai konten dengan interaksi dan views lengkap pada populasi yang sama. Saves diekspor terpisah jika tersedia. Metrik yang hilang tetap `null`, bukan nol. Grafik mengelompokkan akumulasi views menurut tanggal unggah, bukan histori views harian.
- Rekomendasi heuristik dengan alasan dari performa akun; tidak dibuat jika views belum tersedia. Tidak memakai model AI eksternal atau mengklaim prediksi hasil.
- Composer: pilih/unggah foto atau video maksimal 50 MB, caption, platform, format, simpan/edit draft atau rencana lokal dengan zona waktu perangkat.
- Kalender bulanan, pilih tanggal, lihat/edit rencana konten.
- Pustaka dengan pencarian/filter, preview foto/video pada dialog publikasi, hapus dengan konfirmasi, dan riwayat job pengiriman.
- Halaman akun menyediakan login OAuth resmi, status konfigurasi, sinkronisasi, dan pemutusan koneksi/revoke. Aplikasi tidak meminta password sosial.
- Publisher Instagram untuk satu JPEG atau Reels; publisher TikTok untuk satu video dengan creator info, pilihan privasi eksplisit, disclosure dan consent. Status terbit memerlukan konfirmasi platform; operasi yang belum terkonfirmasi tidak diputar ulang otomatis.

## Penyimpanan dan API

`services/api/data/database.json` berisi draft, metadata media, akun dengan token terenkripsi, cache insights, dan job publikasi. Upload disimpan di `data/uploads/`. Kunci lokal dibuat di `data/token.key` jika `TOKEN_ENCRYPTION_KEY` tidak disediakan. Cadangkan data beserta kunci aslinya. Penulisan database memakai atomic replace dan satu proses. Penyimpanan ini belum untuk produksi multi-instance.

Header berkas dicek untuk JPEG, PNG, WebP, serta container MP4/MOV yang didukung; pemeriksaan ini bukan decode penuh, antivirus, atau validasi spesifikasi publikasi platform. Menghapus draft atau melepas media tidak menghapus berkas upload agar tidak merusak referensi; cleanup media yatim belum tersedia.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/health` | Status API, mode live, jumlah akun terhubung |
| `GET /api/posts` | Daftar draft/rencana tersimpan |
| `POST /api/posts` | Buat draft/rencana |
| `PUT /api/posts/:id` | Edit konten |
| `DELETE /api/posts/:id` | Hapus konten |
| `POST /api/media` | Upload raw binary body, maksimal 50 MB |
| `GET /api/media/:id` | Baca media berdasarkan ID |
| `GET /api/media/:id/info` | Metadata media untuk preview |
| `GET /api/public-media/:id?grant=...` | Media publikasi dengan grant satu jam |
| `GET /api/analytics` | Cache metrik asli, nilai hilang tetap null |
| `POST /api/analytics/sync` | Mulai sinkronisasi background |
| `GET /api/integrations` | Akun, status konfigurasi dan sinkronisasi |
| `POST /api/integrations/:provider/connect` | Ticket login resmi; 503 jika konfigurasi belum lengkap |
| `GET /api/oauth/:provider/start` | Ticket → redirect provider dan cookie state |
| `GET /api/oauth/:provider/callback` | Validasi state, exchange token, redirect kembali |
| `DELETE /api/integrations/:provider` | Hapus token/cache lokal dan coba revoke provider |
| `GET /api/tiktok/creator` | Creator info untuk UI privasi/consent |
| `POST /api/posts/:id/publish` | Antrekan snapshot publikasi yang disetujui |
| `GET /api/publishing` | Riwayat dan status job |

Contoh payload draft:

```json
{
  "title": "3 tips bikin konten konsisten",
  "caption": "Mulai dari satu ide kecil. #kreator",
  "platforms": ["instagram", "tiktok"],
  "format": "Reels",
  "status": "draft",
  "scheduled_at": null,
  "media_id": null
}
```

Rencana memakai `status: "planned"` dan `scheduled_at` ISO 8601 berzona waktu di masa depan. API tidak menerima status `published` dari klien.

## Mengaktifkan integrasi sosial

Username diambil setelah OAuth resmi dan pemilik akun memberikan izin. Login dengan username saja tidak memberi hak upload.

Instagram memerlukan aplikasi Meta, akun profesional, redirect HTTPS, izin publishing/insights, serta app review sesuai skenario. TikTok memerlukan aplikasi developer, Login Kit dan izin Content Posting API; Direct Post dibatasi privat sebelum audit. Daftar scope dan metrik harus disesuaikan dengan persetujuan aplikasi dan dokumentasi terbaru.

Isi konfigurasi pada `services/api/.env` mengikuti [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md), termasuk redirect URI yang tepat. Kode integrasi telah tersedia, tetapi persetujuan aplikasi dan pengujian sandbox/live harus dilakukan dengan akun yang sah. Kalender tetap rencana lokal; publish dijalankan melalui tombol publikasi dan consent eksplisit.

Jangan mengekspos seluruh API operator lokal ke internet. Panduan menjelaskan reverse proxy untuk callback OAuth dan media publikasi bergrant. Layanan publik multiuser masih memerlukan auth workspace, isolasi tenant, database/object storage produksi, webhook, pembatasan request, dan observability.

Referensi: [Expo web](https://docs.expo.dev/workflow/web/), [Meta Instagram API](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api), [TikTok Content Posting](https://developers.tiktok.com/doc/en/content-posting-api-get-started/), [TikTok sharing guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines/).

## Pemeriksaan

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:api
npm.cmd run build:web
npm.cmd --prefix apps/client audit
```

Tes backend di Windows dengan toolchain portable proyek:

```powershell
$env:PATH = "$PWD\.tools\w64devkit\bin;$env:PATH"
cd services/api
cargo test
cargo clippy -- -D warnings
```

`.cargo/config.toml` menggunakan library linker self-contained Rust untuk target Windows GNU. `.tools/w64devkit` tidak masuk Git. Pada mesin baru, pasang MinGW-w64 lengkap atau toolchain MSVC/Visual Studio Build Tools yang sesuai Rust; versi portable yang dipakai di mesin ini berasal dari [rilis resmi w64devkit](https://github.com/skeeto/w64devkit/releases/tag/v2.12.1) dengan SHA-256 `4b83a2d99084cd47a63d7845cfcf6cb21423a2b941ef59f7b17d152d82e3333a`.

Dependensi transitif css-what, domutils, minimatch, dan plist di-override ke versi perbaikan karena audit awal pada template Expo. Lockfile disimpan. Hasil verifikasi ada di [docs/VALIDATION.md](docs/VALIDATION.md).

## Struktur

```text
apps/client/       React Native, Expo, TypeScript
  src/             UI, screens, composer, API client, analytics logic
services/api/      Rust API dan tes backend
  src/social/      OAuth, insights, token vault dan publisher asli
scripts/api.ps1    Startup Windows + portable linker path
docs/              Catatan verifikasi
PRD.md             Prompt asli, kebutuhan, dan scope
```
