# Instapload — Product Requirements Document

## Prompt asli
> saya ingin membuat apps multiplatform, dimana bisa di akses di web, mobile android dan ios, disitu kita bisa jadi apps untuk software upload ke sosial media kayak ig, tiktok, berdasarkan username (login tiktok dan ig) selain itu ada analytics tentang terbanyak dari apa, terus sugestion konten selanjutnya dan apa gitu, pakai react native sebagai frontend, backend pakai rust (install semua jika belum ada)

## Tujuan
Aplikasi universal untuk kreator mengelola konten Instagram dan TikTok, memahami konten terbaik, serta merencanakan konten berikutnya. Nama produk: Instapload. Bahasa antarmuka: Indonesia.

## Platform dan stack
- Web, Android, iOS: React Native + Expo + TypeScript, layout adaptif.
- API: Rust + Axum. Penyimpanan lokal persisten untuk MVP; service repository dapat diganti PostgreSQL saat produksi.
- OAuth melalui API resmi platform. Username adalah identitas akun yang telah diotorisasi, bukan pengganti izin akses. Aplikasi tidak meminta password Instagram/TikTok.

## Arah desain UI
- Minimalis modern: permukaan putih, latar abu-abu lembut, teks dan tombol utama charcoal, serta aksen hijau yang terbatas. Hindari dominasi ungu.
- Tidak menggunakan emoji/emoticon dekoratif dalam antarmuka; ikon navigasi dan aksi tetap fungsional.
- Gunakan judul singkat, jarak yang lapang, border halus, dan ringkasan operasional sebagai pengganti banner ilustratif.
- Status akun ditampilkan ringkas. Penjelasan dan nama konfigurasi developer hanya muncul ketika pengguna membuka panduan penyiapan.

## Fitur yang diimplementasikan
1. Dashboard: ringkasan views, interaksi, engagement rate, jumlah konten, akumulasi views menurut tanggal unggah, daftar konten terbaik dan rekomendasi. Tidak mengklaim memiliki histori views harian atau followers jika API belum menyediakannya.
2. Konten: pencarian dan filter status/platform, buat/edit/hapus draft, upload media lokal ke backend, rencana jadwal, preview caption.
3. Kalender: navigasi bulan, pilih tanggal, daftar rencana konten.
4. Analytics: filter platform dan periode, ranking views/interaksi, perbandingan format dan jam unggah dari data yang tersedia.
5. Ide konten: rekomendasi heuristik dengan alasan berbasis metrik; dapat dijadikan draft, bukan klaim prediksi AI.
6. Akun: OAuth resmi, token terenkripsi, refresh/revoke, status konfigurasi dan sinkronisasi. Tanpa kredensial yang valid tidak ada sukses koneksi/publikasi palsu.
7. API tervalidasi, penyimpanan persisten, responsive web/mobile, keadaan kosong tanpa akun dan tanpa data dummy.
8. Publikasi Instagram JPEG/Reels dan TikTok video: preview, akun tujuan, creator info dan pilihan privasi/consent eksplisit, antrean persisten dan polling status provider.

## Alur konten
Pilih media → pilih platform → isi caption/judul/format → simpan draft atau rencana tanggal. Status `planned` hanya rencana lokal. Untuk mengirim sekarang: hubungkan akun → buka Publikasikan → periksa preview dan tujuan → pilih pengaturan/consent → antrekan → pantau konfirmasi provider. Carousel dan publish terjadwal otomatis belum didukung.

## Integrasi produksi dan batasan
- Instagram: akun Business/Creator, aplikasi Meta, OAuth redirect HTTPS, izin publishing/insights, app review sesuai penggunaan.
- TikTok: developer app, Login Kit, Content Posting API, izin yang disetujui, UI privacy/consent sesuai creator info. Direct Post sebelum audit dibatasi privat.
- App secrets/token harus di backend; gunakan secret manager/enkripsi token, rotasi dan revoke. Jangan simpan token sosial di frontend.
- OAuth, token vault, refresh/revoke, insights, consent dan worker publikasi sudah diimplementasikan. Pengguna menyatakan belum memiliki aplikasi developer/domain HTTPS; aktivasi dan validasi akun asli menunggu konfigurasi tersebut. Panduan: docs/INTEGRATIONS.md.
- Analytics hanya berasal dari akun terhubung. Metrik tidak tersedia tetap null, tidak dipalsukan sebagai nol. Grafik memakai tanggal unggah dan nilai lifetime saat sync. Sinkronisasi mencakup maksimal 5 halaman terbaru per akun.
- Backend merupakan workspace lokal satu operator. Auth pengguna, isolasi tenant, webhook, object storage, rate limiting menyeluruh dan observability diperlukan sebelum akses pengelolaan publik. Endpoint publikasi yang responsnya tidak terkonfirmasi tidak diulang otomatis; status perlu diperiksa.
- iOS native build membutuhkan macOS/Xcode atau EAS Build. Windows dapat menjalankan web dan Android melalui Expo.

## Kriteria penerimaan MVP
- Frontend dapat diekspor sebagai web dan typecheck lolos.
- Backend dapat dibangun dan tes API/domain lolos.
- Draft yang dibuat via API tetap ada setelah server dimulai ulang; validasi tanggal/platform/media diterapkan.
- Upload dibatasi ukuran dan jenis media, disimpan di server, dapat di-preview.
- Filter analytics mengubah perhitungan data akun; saran mencantumkan dasarnya. Tanpa akun/data, dashboard dan rekomendasi kosong.
- SVG web tidak menghasilkan atribut DOM transform-origin dari prop origin.
- Dashboard dan menu utama dapat digunakan pada layar desktop dan mobile.
- Konfigurasi konektor yang belum tersedia tidak menghasilkan koneksi/publikasi palsu.

## Tahap berikutnya
1. Registrasi aplikasi Meta dan TikTok, domain produksi dan kebijakan privasi/penghapusan data.
2. Isi konfigurasi dan uji OAuth, insights serta publikasi di sandbox/akun resmi; kode konektor telah tersedia.
3. Auth workspace + database produksi + object storage + deployment HTTPS.
4. Build Android/iOS, tes perangkat nyata, review toko aplikasi dan audit platform.

## Referensi resmi
- https://docs.expo.dev/workflow/web/
- https://developers.tiktok.com/doc/en/content-posting-api-get-started/
- https://developers.tiktok.com/doc/content-sharing-guidelines/
- https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api
