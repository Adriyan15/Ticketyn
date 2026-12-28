# Ticketyn

Aplikasi web lokal untuk pemesanan tiket konser Kelompok 1. Proyek menggunakan Node.js 24, HTML, CSS, JavaScript, dan SQLite. Semua pustaka yang dibutuhkan sudah disertakan. Tidak perlu XAMPP, MySQL, layanan internet, atau npm install.

## Menjalankan di Windows

1. Klon repositori atau ekstrak seluruh ZIP ke folder yang bisa ditulis. Jangan membuka HTML langsung dari arsip.
2. Gunakan Node.js 24 LTS atau lebih baru. Jika belum terpasang, unduh dari https://nodejs.org/.
3. Klik dua kali **Mulai.cmd**. Biarkan jendela server terbuka.
4. Jika peramban belum terbuka, kunjungi http://127.0.0.1:4317/. Untuk berhenti, tekan Ctrl+C di jendela server.

Alternatif manual dari terminal di folder proyek menggunakan perintah `node server.js`. Jika port 4317 sedang digunakan aplikasi lain, jalankan `$env:TICKETYN_PORT=4321` di PowerShell, kemudian `node server.js` dan kunjungi http://127.0.0.1:4321/. Gunakan alamat yang sama di kedua jendela.

## Akun demo

| Peran | Email | Kata sandi |
|---|---|---|
| Pembeli | nadia@ticketyn.test | nadia123 |
| Admin | raka@ticketyn.test | raka123 |

Gunakan jendela biasa untuk pembeli dan satu jendela Incognito untuk admin. Tab biasa yang dibuka pada profil yang sama akan berbagi sesi. Di ponsel, menu akun ada di kanan atas. Pembeli juga dapat mendaftar akun baru.

## Demonstrasi

1. Buka katalog. Cari konser berdasarkan nama atau lokasi. Gunakan filter kota, tanggal, rentang harga, dan pengurutan.
2. Pilih kategori dan jumlah tiket. Setelah masuk, konfirmasi pesanan dan periksa total. Kuota berkurang ketika pesanan tersimpan.
3. Di layar pembayaran, unduh PDF contoh yang berisi kode pesanan dan nominal. Unggah kembali PDF itu atau gunakan gambar contoh JPG atau PNG hingga 5 MB. Semua metode adalah simulasi. Jangan mengirim uang, data pribadi atau bukti bank asli.
4. Pada akun admin, buka Dashboard, lalu Perlu verifikasi. Cari kode pesanan, periksa bukti, dan setujui atau tolak dengan alasan. Jika ditolak, pembeli dapat mengirim ulang bukti dari menu Pesanan.
5. Setelah persetujuan, buka E-ticket sebagai pembeli dan unduh PDF. Setiap tiket memiliki satu QR yang memuat kode unik. Admin dapat mencari tiket dan mengubah status aktifnya. Pemindaian untuk check-in di tempat konser tidak termasuk lingkup aplikasi.
6. Di menu Konser, admin dapat menambah konser, mengunggah poster, mengubah informasi, menambah atau menutup kategori, mengatur harga dan sisa kuota, serta menonaktifkan konser. Transaksi lama menyimpan harga saat pembelian.

Pratinjau bukti PDF menampilkan halaman pertama. Pilih **Buka berkas** untuk memperbesar dokumen atau membaca halaman lainnya. Pratinjau menggunakan PDF.js 5.7.284 yang disertakan bersama lisensinya di `public/pdfjs/` dan berjalan tanpa koneksi internet.

Pesanan baru berstatus menunggu pembayaran atau ditolak dapat dibatalkan oleh pembeli. Masa tunggu 24 jam dihitung dari pembuatan atau penolakan terakhir. Saat ada permintaan berikutnya setelah batas itu, aplikasi mengembalikan stok. Pesanan yang sedang menunggu pemeriksaan admin tidak kedaluwarsa otomatis. Semua jadwal menggunakan WIB. Batas per pesanan adalah 500 tiket atau sisa kuota, mana yang lebih kecil.

## Database dan kode sumber

- Pada peluncuran pertama, server membuat `data/dev.db` dan mengisinya dengan data simulasi. Tiga konser contoh mengikuti nama di Figma dengan tanggal pada tahun berikutnya agar masih bisa dipesan saat pengaturan awal. Kode SP-2026-001 hingga 003 adalah contoh dari wireframe.
- `schema.sql` mendefinisikan tujuh tabel tugas dari struktur dev.db awal. Server juga membuat tabel sessions, files, dan settings untuk sesi, berkas biner dan penanda inisialisasi.
- Untuk memakai data lama, hentikan server terlebih dahulu. Simpan cadangan folder data. Jalankan server dengan folder data baru yang berisi salinan dev.db asli kelompok. Di PowerShell, misalnya setelah menyalin berkas ke folder data-lama, jalankan `$env:TICKETYN_DATA="$PWD\data-lama"` lalu `node server.js`. Gunakan database dengan skema yang sama. Server menambahkan data demo satu kali dan melengkapi kode tiket kurang pada transaksi yang disetujui. Konser yang tanggalnya lewat tidak ditampilkan di katalog pembeli. Bukti lama yang hanya berupa jalur berkas tidak otomatis ikut tersedia.
- Untuk memulai dengan data simulasi baru, hentikan server, pindahkan seluruh folder data ke tempat cadangan, lalu jalankan ulang. Jangan unggah database berisi sesi, akun, atau bukti pengguna ke repositori publik.
- `server.js` menangani API HTTP, transaksi database, autentikasi dan penerbitan tiket. `public/` berisi tampilan, font, dan gambar proyek. `vendor/` berisi bcryptjs, QRCode dari qrcode-terminal, dan pdf-lib beserta lisensinya.
- Jalankan `node --test test.cjs` untuk menguji alur pada database sementara yang terpisah. Node dapat menampilkan peringatan bahwa modul sqlite masih eksperimental.

## Batas penggunaan

Server hanya mendengarkan alamat lokal komputer. Akun demo menggunakan kredensial yang diketahui bersama. Gunakan untuk tugas atau demonstrasi lokal, bukan untuk menerima pembayaran atau menyimpan data produksi.
