# Instapload

Aplikasi workspace kreator untuk web, Android, dan iOS. Frontend React Native + Expo + TypeScript; backend Rust + Axum. Kebutuhan asli dan batas MVP ada di [PRD.md](PRD.md).

**Status: MVP development lokal.** Draft dan media benar-benar tersimpan di backend. Analytics dan rekomendasi memakai data contoh berlabel demo. OAuth Instagram/TikTok, sinkronisasi insights, serta publishing sosial **belum diimplementasikan**; memilih platform atau tanggal tidak mengirim konten ke akun sosial.

## Menjalankan di Windows

Node.js 22+ dan Rust stable sudah tersedia pada mesin ini. Dependensi npm, crate Rust, dan toolchain GNU portable telah dipasang. Gunakan `npm.cmd` di PowerShell apabila `npm.ps1` diblokir execution policy.

Terminal pertama, dari root proyek:

```powershell
npm.cmd run api
```

Terminal kedua:

```powershell
npm.cmd run web
```

Buka **http://localhost:8081**. API berjalan di **http://localhost:8080/api/health**. Aplikasi masih dapat menampilkan contoh analytics saat API offline, tetapi tidak akan mengklaim berhasil menyimpan draft.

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
npx.cmd eas-cli build --platform android --profile preview
npx.cmd eas-cli build --platform ios --profile production
```

`eas.json` sudah disediakan. Ganti bundle identifier/package `com.instapload.app` dengan identifier milik Anda sebelum distribusi. Build APK/IPA, signing, dan pengujian perangkat fisik belum dijalankan.

## Fitur yang tersedia

- Dashboard adaptif, grafik tayangan, distribusi platform, ranking konten. Navigasi Expo Router menggunakan URL `/dashboard`, `/calendar`, `/content`, `/analytics`, `/ideas`, dan `/accounts`.
- Filter Instagram/TikTok dan periode 7/30 hari; semua angka dan rekomendasi mengikuti filter.
- Analytics: interaksi = likes + komentar + shares + saves; engagement rate = total interaksi / total views. Ranking format/jam memakai rata-rata views per sampel. Ekspor CSV di web, share CSV di mobile.
- Rekomendasi heuristik dengan alasan dari dataset demo; tombol membuat draft yang dapat diedit. Tidak memakai model AI eksternal atau mengklaim prediksi hasil.
- Composer: pilih/unggah foto atau video maksimal 50 MB, caption, platform, format, simpan/edit draft atau rencana lokal dengan zona waktu perangkat.
- Kalender bulanan, pilih tanggal, lihat/edit rencana konten.
- Pustaka dengan pencarian/filter, preview foto, hapus dengan konfirmasi. Video ditampilkan sebagai penanda media, belum ada player/transcoding.
- Halaman akun menjelaskan status dan kebutuhan OAuth; tidak meminta password sosial.

## Penyimpanan dan API

`services/api/data/database.json` berisi draft/metadata media. Upload disimpan di `services/api/data/uploads/`. Penulisan database memakai file sementara dan atomic replace; akses penulisan diserialkan dalam satu proses. Cadangkan seluruh folder `data`. Jalankan satu instance API per folder data. Jangan gunakan penyimpanan ini sebagai database produksi multi-instance.

Header berkas dicek untuk JPEG, PNG, WebP, serta container MP4/MOV yang didukung; pemeriksaan ini bukan decode penuh, antivirus, atau validasi spesifikasi publikasi platform. Menghapus draft atau melepas media tidak menghapus berkas upload agar tidak merusak referensi; cleanup media yatim belum tersedia.

| Endpoint | Fungsi |
| --- | --- |
| `GET /api/health` | Status local development dan publishing nonaktif |
| `GET /api/posts` | Daftar draft/rencana tersimpan |
| `POST /api/posts` | Buat draft/rencana |
| `PUT /api/posts/:id` | Edit konten |
| `DELETE /api/posts/:id` | Hapus konten |
| `POST /api/media` | Upload raw binary body, maksimal 50 MB |
| `GET /api/media/:id` | Baca media berdasarkan ID |
| `GET /api/analytics` | Dataset demo 56 sampel |
| `GET /api/integrations` | Status provider belum tersedia |
| `POST /api/integrations/:provider/connect` | `501`, OAuth belum diimplementasikan |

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

## Integrasi sosial berikutnya

Username diambil setelah OAuth resmi dan pemilik akun memberikan izin. Login dengan username saja tidak memberi hak upload.

Instagram memerlukan aplikasi Meta, akun profesional, redirect HTTPS, izin publishing/insights, serta app review sesuai skenario. TikTok memerlukan aplikasi developer, Login Kit dan izin Content Posting API; Direct Post dibatasi privat sebelum audit. Daftar scope dan metrik harus disesuaikan dengan persetujuan aplikasi dan dokumentasi terbaru.

Sebelum publikasi nyata perlu dibuat: OAuth callback + validasi state, token vault/enkripsi token di backend, refresh/revoke, sinkronisasi insights, adapter publishing per platform, creator info/privacy/consent TikTok, pemrosesan media, status polling/webhook dan worker dengan retry/idempotency. Untuk hosting publik juga perlu auth pengguna, isolasi tenant, database produksi, object storage, HTTPS, pembatasan request dan observability. Tidak ada secret sosial yang perlu ditempelkan ke chat atau frontend.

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
scripts/api.ps1    Startup Windows + portable linker path
docs/              Catatan verifikasi
PRD.md             Prompt asli, kebutuhan, dan scope
```
