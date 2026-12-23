# Instapload — Product Requirements Document

## Prompt asli
> saya ingin membuat apps multiplatform, dimana bisa di akses di web, mobile android dan ios, disitu kita bisa jadi apps untuk software upload ke sosial media kayak ig, tiktok, berdasarkan username (login tiktok dan ig) selain itu ada analytics tentang terbanyak dari apa, terus sugestion konten selanjutnya dan apa gitu, pakai react native sebagai frontend, backend pakai rust (install semua jika belum ada)

## Tujuan
Aplikasi universal untuk kreator mengelola konten Instagram dan TikTok, memahami konten terbaik, serta merencanakan konten berikutnya. Nama produk: Instapload. Bahasa antarmuka: Indonesia.

## Platform dan stack
- Web, Android, iOS: React Native + Expo + TypeScript, layout adaptif.
- API: Rust + Axum. Penyimpanan lokal persisten untuk MVP; service repository dapat diganti PostgreSQL saat produksi.
- OAuth melalui API resmi platform. Username adalah identitas akun yang telah diotorisasi, bukan pengganti izin akses. Aplikasi tidak meminta password Instagram/TikTok.

## MVP yang diimplementasikan
1. Dashboard: ringkasan views, engagement, followers, performa harian, daftar konten terbaik, rekomendasi.
2. Konten: pencarian dan filter status/platform, buat/edit/hapus draft, upload media lokal ke backend, rencana jadwal, preview caption.
3. Kalender: navigasi bulan, pilih tanggal, daftar rencana konten.
4. Analytics: filter platform dan periode, ranking views/interaksi, perbandingan format dan jam unggah dari data yang tersedia.
5. Ide konten: rekomendasi heuristik dengan alasan berbasis metrik; dapat dijadikan draft, bukan klaim prediksi AI.
6. Akun: status koneksi dan persyaratan integrasi, tanpa menampilkan sukses koneksi/publikasi palsu.
7. API tervalidasi, penyimpanan draft/media, pesan kegagalan, responsive web/mobile, data contoh berlabel demo.

## Alur konten
Pilih media → pilih platform → isi caption/judul/format → simpan draft atau rencana tanggal. Status `planned` hanya rencana lokal; tidak menyatakan terkirim ke jejaring sosial. Publikasi nyata baru tersedia setelah konektor OAuth, izin, dan worker produksi selesai.

## Integrasi produksi dan batasan
- Instagram: akun Business/Creator, aplikasi Meta, OAuth redirect HTTPS, izin publishing/insights, app review sesuai penggunaan.
- TikTok: developer app, Login Kit, Content Posting API, izin yang disetujui, UI privacy/consent sesuai creator info. Direct Post sebelum audit dibatasi privat.
- App secrets/token harus di backend; gunakan secret manager/enkripsi token, rotasi dan revoke. Jangan simpan token sosial di frontend.
- Implementasi MVP tidak melakukan OAuth atau publikasi nyata. Endpoint integrasi mengembalikan status konfigurasi dan alasan belum tersedia.
- Analytics MVP memakai dataset demo. Filter/ranking/rekomendasi dihitung dari dataset tersebut; bukan data akun pengguna. Sinkronisasi insights nyata memerlukan konektor.
- Auth pengguna, isolasi tenant, antrean publikasi/retry/idempotency, webhook, token vault, object storage, rate limiting dan observability merupakan persyaratan sebelum akses publik. Backend MVP hanya untuk development lokal.
- iOS native build membutuhkan macOS/Xcode atau EAS Build. Windows dapat menjalankan web dan Android melalui Expo.

## Kriteria penerimaan MVP
- Frontend dapat diekspor sebagai web dan typecheck lolos.
- Backend dapat dibangun dan tes API/domain lolos.
- Draft yang dibuat via API tetap ada setelah server dimulai ulang; validasi tanggal/platform/media diterapkan.
- Upload dibatasi ukuran dan jenis media, disimpan di server, dapat di-preview.
- Filter analytics mengubah perhitungan; saran mencantumkan dasar data demo.
- Dashboard dan menu utama dapat digunakan pada layar desktop dan mobile.
- Konfigurasi konektor yang belum tersedia tidak menghasilkan koneksi/publikasi palsu.

## Tahap berikutnya
1. Registrasi aplikasi Meta dan TikTok, domain produksi dan kebijakan privasi/penghapusan data.
2. Implementasi/test OAuth, token vault, sinkronisasi insights, consent dan publish worker di sandbox resmi.
3. Auth workspace + database produksi + object storage + deployment HTTPS.
4. Build Android/iOS, tes perangkat nyata, review toko aplikasi dan audit platform.

## Referensi resmi
- https://docs.expo.dev/workflow/web/
- https://developers.tiktok.com/doc/en/content-posting-api-get-started/
- https://developers.tiktok.com/doc/content-sharing-guidelines/
- https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api
