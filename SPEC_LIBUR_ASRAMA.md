# SPESIFIKASI LENGKAP HALAMAN INTERAKTIF: `libur-asrama.html`
## Rumah Anak Yatim Putri Abu Darda — Yayasan Markaz Yatim Duafa Qurani

**Periode:** 19 Desember 2026 – 10 Januari 2027 (Masuk Sekolah: Senin, 11 Januari 2027)  
**Pasangan Pengasuh Putri:** Sulistiawan & Yeni Ramadhani  
**Manhaj:** Manhaj Salaf (Ahlus Sunnah wal Jama'ah)  
**Anak Asuh Putri:** 11 Orang (2 SD, 4 SMP, 5 SMA)  
**Armada:** Becak Motor (Betor) & Sepeda Motor milik panti (hanya hitung BBM & parkir)  
**Konsumsi Outing Mingguan:** Bekal sarapan/makan & air minum dibawa dari dapur asrama (`Rp0`)  
**Penjagaan Asrama:** Saat 7–8 anak stay berangkat rihlah, petugas/musyrifah lain tetap berjaga di asrama (asrama tidak pernah kosong).

---

## 1. ARSITEKTUR FILE & NAVIGASI PROYEK

1. **Halaman Baru di Root:** `libur-asrama.html`
2. **Modular CSS & JS:**
   - `assets/css/libur-asrama.css` (Royal Dark Emerald & Gold luxury glassmorphism + print stylesheet khusus sobekan A4 Surat Izin Pulang & Kartu Pegangan Wali)
   - `js-public/libur-asrama.js` (ES module terintegrasi dengan `../portal/js/config/firebase.js`, Firebase Auth & Firestore realtime `onSnapshot`)
3. **Tambahkan Tautan Navbar (`Libur Asrama` -> `libur-asrama.html`) di:**
   - `index.html` (dropdown `Halaman` desktop DAN bagian `Halaman lainnya` pada mobile drawer)
   - `profil.html` (navbar `.nav-links`)
   - `program.html` (navbar `.nav-links`)
   - `berita.html` (navbar `.nav-links`)
   - `artikel.html` (navbar `.nav-links`)
   - *(Jangan ubah struktur/desain halaman lama selain menambahkan link menu secara rapi).*

---

## 2. DESAIN UI/UX: ROYAL DARK EMERALD & GOLD (LUXURY, RESPONSIF PC & PONSEL)

- **Palet Warna:**
  - Latar Utama: Deep Royal Emerald Night (`#051814` ke `#0a2a23` dengan radial glow zamrud `#14453d` & kilau emas lembut `rgba(212, 175, 55, 0.08)`).
  - Kartu Glassmorphism: `rgba(12, 39, 33, 0.72)` dengan `backdrop-filter: blur(18px)`, border tipis emas lembut `rgba(212, 175, 55, 0.24)`, shadow mendalam.
  - Aksen Utama: Royal Gold (`#d4af37` / `#f3d27a`), Emerald Bright (`#10b981` / `#34d399`), dan Amber/Crimson untuk peringatan batas jam kembali & pembatalan Rihlah Besar.
  - Teks: Ivory White (`#f8fafc` / `#f3efe6`) untuk heading & isi agar kontras tinggi dan nyaman dibaca di HP maupun monitor, Muted Sage (`#a7c4bc`) untuk subteks.
- **Tipografi:** Google Fonts `Outfit` / `Cinzel` atau `Playfair Display` (untuk aksen judul mewah) + `Plus Jakarta Sans` (untuk teks isi & angka tabel yang tajam).
- **Navigasi & Responsivitas:**
  - Sticky top header mewah dengan tombol kembali ke Beranda (`index.html`), badge status login (Pengunjung Umum / Mode Pengasuh Aktif), dan tombol **Login Pegawai / Logout**.
  - Tab navigasi utama yang rapi di PC (horizontal pill bar) dan nyaman di ponsel (scrollable pill bar / bottom quick-nav tanpa horizontal overflow di body).
  - Semua tabel berubah menjadi kartu responsif atau wrapper scroll halus di layar mobile (`< 768px`).
  - Tombol sentuh minimal `44px` agar mudah ditekan jari di ponsel.
  - **Mode Print (`@media print`):** Khusus untuk fitur cetak **Formulir Surat Izin Pulang & Kartu Pegangan Wali**, saat tombol cetak ditekan, hanya mencetak formulir 1 halaman A4 berlatar putih bersih teks gelap dengan **Bagian 1 (Arsip Panti)** di atas, **Garis Gunting (`✂`)** di tengah, dan **Bagian 2 (Kartu Pegangan Wali)** di bawah.

---

## 3. HAK AKSES & INTEGRASI FIREBASE FIRESTORE (`newmarkaz`)

Gunakan konfigurasi Firebase yang sudah ada di `portal/js/config/firebase.js` (`export { db, auth }`).

### Aturan Akses Ketat:
1. **Pengunjung Umum (Tanpa Login):**
   - **HANYA dapat melihat 2 Tab Publik:**
     1. **Jadwal 3 Gelombang** (filter gelombang, kartu siapa Libur vs Stay, jadwal serah-terima, hitung mundur/pengingat penting).
     2. **SOP & Tata Tertib Manhaj Salaf** (accordion/pencarian ketentuan penjemputan mahram, penjagaan ibadah di rumah, syarat kolektif Rihlah Besar, sanksi individu, uzur syar'i).
   - **TIDAK DAPAT melihat maupun mengedit** tab internal (Outing & Plan B, Kontrol 11 Anak, RAB & Ceklis, Surat Izin & WA H-1, Pengaturan Override). Pada tab-tab tersebut, tampilkan indikator terkunci (`🔒 Khusus Pengasuh / Pegawai`) dan tombol/modal **Login Akun Pegawai** (Email & Password Firebase Auth) yang memverifikasi apakah user terdaftar di koleksi `pegawai/{uid}`.
   - Tetap membaca `pengaturan/website` (`nama_yayasan`, `alamat`, `telepon`) secara otomatis untuk menampilkan identitas yayasan di header/footer.

2. **Mode Pengasuh / Pegawai (Setelah Login Akun Pegawai di `pegawai/{uid}`):**
   - Membuka akses penuh **SEMUA TAB** secara realtime (tersinkron otomatis antar PC & HP via `onSnapshot`):
     - Tab 1: **Jadwal 3 Gelombang**
     - Tab 2: **SOP & Tata Tertib**
     - Tab 3: **Program Outing, Rundown, Cuaca/Betor, Plan B, Kegiatan Harian & Piket**
     - Tab 4: **Kontrol 11 Anak & Status Rihlah Besar** (interaktif simpan ke Firestore: wali/mahram penjemput, waktu jemput, waktu kembali, status `Belum`/`Tepat`/`Terlambat`, jumlah hari terlambat, catatan uzur syar'i; **indikator otomatis** apakah Rihlah Besar 9 Jan **DILAKSANAKAN** atau **DIBATALKAN**, serta kalkulasi otomatis sanksi individu `2× hari keterlambatan`).
     - Tab 5: **RAB Interaktif & Ceklis Perlengkapan** (rincian Per Rihlah, Per Gelombang, Rihlah Besar Terkunci Paket B, dan Total Keseluruhan; toggle simulasi tarif kolam `Rp15.000` vs `Rp10.000`, status Rihlah Besar otomatis mengikuti hasil Kontrol 11 Anak atau toggle simulasi, serta ceklis perlengkapan H-1 yang tersimpan realtime di Firestore).
     - Tab 6: **Surat Izin Cetak A4 (Sobekan) & Pengingat WA H-1** (pilih nama dari 11 anak, otomatis mengisi jenjang, gelombang, batas kembali Jumat 16.00 WIB, alamat & WA pengasuh dari `pengaturan/website` atau override; bisa isi nama wali, status mahram, nomor WA wali, alamat tujuan libur, simpan ke Firestore, cetak 1 lembar A4 sobekan 2 bagian, dan tombol **Kirim Pengingat WA H-1** yang langsung membuka `https://wa.me/...` dengan pesan sopan & tegas sesuai gelombang anak).
     - Panel **Pengaturan Kontak Override (di Mode Pengasuh):** Mengambil default dari Firestore `pengaturan/website` (`nama_yayasan`, `alamat`, `telepon`), namun pengasuh dapat mengubah/override khusus untuk halaman Libur Asrama (misal nomor WA khusus Pasangan Pengasuh Sulistiawan/Yeni, alamat lengkap Kisaran, nama Ketua/Bendahara Yayasan) dan menyimpannya ke Firestore.

### Skema Koleksi Firestore Baru & `firestore.rules`:
Gunakan koleksi `libur_asrama` (misal dokumen `libur_asrama/2026_2027_putri`):
- Di `firestore.rules`, tambahkan aturan khusus untuk `match /libur_asrama/{docId}`:
  - `allow read, write: if employeeExists() && !isChildAccount(request.auth.uid);` (hanya pegawai aktif non-Anak Asuh seperti Pengasuh, Super Admin, Tata Usaha, Bendahara, Musyrif, Ketua Yayasan yang boleh membaca & menulis data operasional liburan, absensi 11 anak, nomor WA wali, ceklis perlengkapan, dan override kontak — publik sama sekali tidak bisa membaca data pribadi anak/wali dari koleksi ini!).
- Setelah mengedit `firestore.rules`, jalankan `firebase deploy --only firestore:rules` di folder proyek.

---

## 4. DATA FINAL WAJIB (HARUS PERSIS SESUAI KESEPATAN)

### A. Daftar 11 Anak Asuh Putri & Jadwal 3 Gelombang × 7 Hari (TETAP — Tanpa Tukar Jadwal)
- **Gelombang 1 (Sabtu, 19 Des – Jumat, 25 Des 2026 | Jemput mulai 08.00, Kembali maks. 16.00 WIB):**
  - **Libur (4 anak):** Nanay (SD), Rani (SMP), Vina (SMA — Kembar), Vani (SMA — Kembar)
  - **Stay (7 anak):** Suci (SD), Icha (SMP), Aisyah (SMP), Halimah (SMP), Intan (SMA), Fia (SMA), Dira (SMA)
  - **Pengingat WA H-1:** Kamis, 24 Des 2026 pukul 16.00 WIB
- **Gelombang 2 (Sabtu, 26 Des 2026 – Jumat, 1 Jan 2027 | Jemput mulai 08.00, Kembali maks. 16.00 WIB):**
  - **Libur (3 anak):** Icha (SMP), Aisyah (SMP), Intan (SMA)
  - **Stay (8 anak):** Nanay (SD), Suci (SD), Rani (SMP), Halimah (SMP), Vina (SMA), Vani (SMA), Fia (SMA), Dira (SMA)
  - **Pengingat WA H-1:** Kamis, 31 Des 2026 pukul 16.00 WIB
- **Gelombang 3 (Sabtu, 2 Jan – Jumat, 8 Jan 2027 | Jemput mulai 08.00, Kembali maks. 16.00 WIB):**
  - **Libur (4 anak):** Suci (SD), Halimah (SMP), Fia (SMA), Dira (SMA)
  - **Stay (7 anak):** Nanay (SD), Rani (SMP), Icha (SMP), Aisyah (SMP), Vina (SMA), Vani (SMA), Intan (SMA)
  - **Pengingat WA H-1:** Kamis, 7 Jan 2027 pukul 16.00 WIB
- **Kumpul Lengkap (Sabtu, 9 Jan – Minggu, 10 Jan 2027):**
  - Sabtu, 9 Jan 2027: **Rihlah Besar — Belanja Cerdas & Masak Besar / Walimah Syukur di Asrama** (Syarat Kolektif: Seluruh 11 anak tepat waktu).
  - Minggu, 10 Jan 2027: Persiapan masuk sekolah (Masuk Sekolah: **Senin, 11 Januari 2027**).

### B. SOP & Tata Tertib Resmi (Manhaj Salaf)
1. **Jadwal Bersifat Tetap:** Tidak ada aturan tukar jadwal; wajib mengikuti pembagian resmi.
2. **Syarat Wali / Mahram Penjemput (Akhwat):** Dijemput/diantar orang tua kandung, wali resmi, atau mahram sah. SMP/SMA (baligh) dilarang pulang sendiri, naik ojek/angkutan umum sendirian tanpa mahram, atau dijemput laki-laki non-mahram.
3. **Jam Serah-Terima:** Jemput Sabtu mulai `08.00 WIB`, kembali Jumat maksimal `16.00 WIB`.
4. **Tanpa Penjemputan Pihak Panti:** Pengantaran kembali sepenuhnya tanggung jawab wali; tidak ada layanan penjemputan langsung ke rumah wali.
5. **Surat Izin & Kartu Pegangan Wali:** Wajib tanda tangan formulir 2 bagian (Arsip Panti & Kartu Pegangan Wali dibawa pulang).
6. **Amanah Ibadah & Adab Syar'i di Rumah Wali:** Shalat 5 waktu tepat waktu, dzikir pagi-petang, muroja'ah Al-Qur'an harian, hijab syar'i longgar & menutup aurat sempurna, jauhi ikhtilat/khalwat, jauhi musik & tontonan melalaikan, tidak ikut perayaan Natal maupun Tahun Baru Masehi (*tasyabbuh*).
7. **Barang Bawaan:** Bawa pakaian syar'i pribadi, perlengkapan ibadah & mushaf saku; seragam/buku/sepatu sekolah tetap di asrama.
8. **Syarat Kolektif Rihlah Besar (9 Jan 2027):** Hanya dilaksanakan jika seluruh 11 anak kembali tepat waktu. Satu anak terlambat tanpa uzur syar'i → Rihlah Besar **otomatis batal untuk seluruh anak**.
9. **Sanksi Individu Keterlambatan:** Khusus anak yang terlambat tanpa uzur syar'i dikenai **potong jatah libur semester berikutnya 2× lipat per hari keterlambatan** + tunda izin keluar akhir pekan 1 bulan. Anak yang patuh tidak dikenai pemotongan.
10. **Uzur Syar'i & H-1:** Lapor sakit/musibah maksimal **Jumat pukul 13.00 WIB** ke Pasangan Pengasuh Putri (Sulistiawan / Yeni Ramadhani). Balas WA pengingat Kamis pukul 16.00 WIB.
11. **Penjagaan Asrama & Pembagian Peran:** Petugas/musyrifah lain tetap berjaga di asrama selama 3–4 jam rihlah. Ibu Yeni Ramadhani mendampingi utama keseharian & kegiatan akhwat (termasuk ruang khusus muslimah); Bapak Sulistiawan mengoordinasikan keamanan perjalanan, armada Betor & Motor milik panti, administrasi, dan komunikasi wali laki-laki/mahram.

### C. Jadwal Outing Class Syar'i (3× Seminggu — Tanpa Pos Damkar, Tanpa Bioskop, Tanpa Waterboom Campur)
- **Gelombang 1 (7 anak stay):**
  - Minggu, 20 Des (06.30–10.00): Jalan Sehat Taman Hutan Kota (jauhi musik CFD), sarapan bekal, Dzikir Pagi, Dhuha & Muroja'ah di Masjid Agung H. Achmad Bakrie.
  - Selasa, 22 Des (09.00–12.00) *[Tukar Hari]*: Rihlah Literasi — Perpustakaan Daerah & Museum Asahan (Jl. HOS Cokroaminoto).
  - Kamis, 24 Des (08.30–11.30) *[Cuti Bersama]*: Olahraga Sunnah — Berenang di Kolam Khusus Muslimah/Akhwat (tertutup, cek H-2).
- **Gelombang 2 (8 anak stay):**
  - Minggu, 27 Des (06.30–10.00): Taman Hutan Kota & Masjid Agung H. Achmad Bakrie.
  - Selasa, 29 Des (09.00–12.00) *[Tukar Hari]*: Rihlah Literasi — Perpustakaan Daerah & Museum Asahan (Jl. HOS Cokroaminoto).
  - Kamis, 31 Des (08.30–11.30): Olahraga Sunnah — Berenang di Kolam Khusus Muslimah/Akhwat (tertutup, cek H-2).
- **Gelombang 3 (7 anak stay):**
  - Minggu, 3 Jan (06.30–10.00): Taman Hutan Kota & Masjid Agung H. Achmad Bakrie.
  - Selasa, 5 Jan (08.30–11.30) *[Isra Mikraj]*: Kolam Khusus Muslimah (konfirmasi jam khusus wanita di tgl merah; jika ditiadakan, aktifkan Plan B).
  - Kamis, 7 Jan (09.00–12.00): Perpustakaan Daerah & Museum Asahan.
- **Rihlah Besar (Sabtu, 9 Jan 2027 — 08.00–14.00 WIB, Semua 11 Anak):**
  - **Terkunci Paket B:** Edukasi Muamalah **Belanja Cerdas** di Pasar/Swalayan Kisaran (3 tim campur SD–SMA, modal Rp25.000/anak) dilanjutkan **Lomba Masak Besar & Walimah Syukur** di Asrama.
- Sertakan **Rundown detail di lokasi**, **Protokol Cuaca (cek H-1 20.00 & Hari-H 06.00)**, **SOP Armada Betor & Motor Panti** (anak SD wajib di bak Betor bersama pendamping, rapikan gamis/khimar agar tidak kena rantai/roda, helm SNI, dilarang bonceng tiga, terpal hujan), **Panduan Lalu Lintas Kisaran**, **Matriks Plan B (5 kendala)**, **Jadwal Harian Asrama (Senin, Rabu, Jumat)**, dan **Pembagian Piket 3 Gelombang**.

### D. RAB Final (Bekal dari Rumah Rp0, Armada Betor & Motor Milik Panti — BBM Saja)
- **Per Rihlah (3× Sesi):**
  - Minggu (Taman/Masjid): Rp30.000/sesi (BBM Rp25rb + parkir Rp5rb) × 3 = **Rp90.000**
  - Literasi (Perpus/Museum): Rp50.000/sesi (BBM Rp25rb + parkir Rp5rb + buku resensi/ATK/surat Rp20rb) × 3 = **Rp150.000**
  - Kolam Muslimah: Gel. 1 & 3 = Rp185.000 (9 org × Rp15rb + BBM/parkir Rp35rb + loker/pelampung Rp15rb); Gel. 2 = Rp200.000 (10 org × Rp15rb + Rp35rb + Rp15rb) → Total 3× = **Rp570.000**
  - Cadangan P3K, Mantel Plastik & Tambal Ban: Rp30.000/gelombang × 3 = **Rp90.000**
- **Per Gelombang:**
  - Gelombang 1 (9 org): **Rp295.000**
  - Gelombang 2 (10 org): **Rp310.000**
  - Gelombang 3 (9 org): **Rp295.000**
  - **Subtotal 3 Gelombang (9 Sesi): Rp900.000**
- **Rihlah Besar (Sabtu, 9 Jan 2027 — Terkunci Paket B):**
  - Modal Belanja Cerdas (11 anak × Rp25.000): Rp275.000
  - Buah, Minuman Segar & Perlengkapan Walimah: Rp55.000
  - BBM Betor & Motor + Parkir Dalam Kota: Rp40.000
  - **Subtotal Rihlah Besar: Rp370.000**
- **TOTAL KESELURUHAN:** **Rp1.270.000** *(atau Rp900.000 jika Rihlah Besar dibatalkan).*
- Sertakan 10 item **Ceklis Perlengkapan Rihlah** yang bisa dicentang & tersimpan realtime di Firestore.


---

## 5. INTEGRASI DASBOR UTAMA (`index.html`) & PORTAL ADMIN (`portal/#kegiatan`)

- **Dasbor Utama (`index.html`):** Tambahkan ringkasan **Libur Asrama Putri** di bagian/bab Kegiatan (`data-nav="3"` / `04 Kegiatan`) lengkap dengan tautan langsung ke `libur-asrama.html` tanpa mengubah alur kamera atau tur 3D.
- **Portal Admin (`portal/`):** Buat halaman/menu SPA tersendiri bernama **`Kegiatan`** (`#kegiatan`) di sidebar `portal/index.html` dan routing `portal/js/app.js`, dapat diakses semua jabatan pegawai terdaftar (bukan Anak Asuh), memakai modul `portal/js/modules/kegiatan.js` yang terhubung ke Firestore `libur_asrama/2026_2027_putri` & `pengaturan/website`.

- **Tampilan Jadwal ala Notion (Kalender + Timeline + Sinkron Google Calendar):** Modul bersama `js-public/libur-calendar.js` dan `assets/css/libur-calendar.css` terpasang di `libur-asrama.html` (tema *Royal Dark Emerald & Gold*) dan `portal/#kegiatan` (tema terang bersih). Pengunjung publik melihat 9 agenda gelombang/utama; pegawai terverifikasi melihat 18 agenda lengkap termasuk 9 sesi outing. Dilengkapi tombol `+ Google Calendar` per agenda dan unduh file `.ics` (RFC 5545, `Asia/Jakarta`, pengingat H-1) untuk impor seluruh jadwal sekaligus.
- **Ikon Prakiraan Cuaca Kisaran, Asahan (09.00–13.00 WIB):** Terintegrasi pada setiap tanggal di tampilan Kalender maupun Timeline (`js-public/libur-calendar.js`). Mengambil data per jam `09:00–13:00 WIB` untuk koordinat Kisaran (`2.9845, 99.6158`) dari Open-Meteo Forecast API (prakiraan langsung hingga 16 hari + 31 hari terakhir) dan melengkapi tanggal di luar jendela 16 hari dengan referensi pola historis tanggal yang sama dari Open-Meteo Archive API. Hanya menampilkan ikon cuaca ringkas di setiap tanggal dengan detail suhu & peluang hujan saat diarahkan kursor (*tooltip*).
- **SOP & Tata Tertib Resmi Outing Class (5 Bab · 14 Pasal — Khusus Anak-Anak, Pengasuh & Musyrifah):** Modul bersama `js-public/libur-sop.js` difokuskan 100% pada SOP kegiatan Outing Class (SOP wali tidak lagi dicantumkan karena sudah disampaikan terpisah). Memuat Nomor `SOP-OUTING/RAY-PUTRI/01/XII/2026`, 5 Bab / 14 Pasal (BAB I: Anak-Anak Peserta Outing, BAB II: Pasangan Pengasuh, BAB III: Musyrifah Pendamping & Jaga Asrama, BAB IV: Standar Cuaca/Armada/Konsumsi, BAB V: Darurat/Plan B & Disiplin), serta **Definisi, Pembagian Peran (PIC), dan Prosedur Langkah demi Langkah (5 Tahap)** di bagian Outing Class dan tombol **Cetak/Simpan PDF A4** lengkap dengan kolom pengesahan Ketua Yayasan, Perwakilan Musyrifah, dan Pasangan Pengasuh Putri.
- **Tampilan Ringkas Bergambar (Ilustrasi SVG) + Teks Lengkap Tetap Tersedia (SOP & Plan B):** Pada halaman SOP (`panel-sop` di `libur-asrama.html` & bagian SOP di `portal/#kegiatan`) dan halaman Plan B (`panel-outing` di `libur-asrama.html` & tab Outing/Plan B di `portal/#kegiatan`), seluruh ketentuan diringkas menjadi kartu visual dengan ilustrasi vektor SVG kustom, *chip* poin cepat, dan tombol **`📖 Baca teks selengkapnya`** (serta tombol global **`Buka Semua Teks Lengkap / Ringkas Semua`**) agar nyaman dipindai tanpa menghilangkan satu pun teks formal lengkap maupun dokumen cetak PDF A4.
- **Sinkronisasi Acuan Standar `.docx` + Loop Pengasuh 10 Hari + Tab Laporan Harian & Serah Terima (`?v=20261220-8`):** Modul baru `js-public/libur-laporan.js` menghubungkan rotasi loop 10 harian otomatis (mulai 19 Des 2026: **Bpk. Sulistiawan → Bpk. Guntur → Ustadz Zaidun**, hanya nama bapaknya saja), aturan jam hadir (**Jumat & Minggu wajib 08.00–17.00 WIB `★`**; hari lain fleksibel cek pagi & malam), **10 blok warna Tugas Umum Pengasuh** (berlaku masa sekolah & libur), serta **Tab Laporan Harian (10 Hari) & Laporan Akhir Serah Terima** yang tersimpan realtime ke Firestore (`libur_asrama/2026_2027_putri.laporan_shift`) dan siap cetak A4. Seluruh data di `libur-asrama.html`, `js-public/libur-calendar.js`, `js-public/libur-sop.js`, `js-public/libur-asrama.js`, dan `portal/js/modules/kegiatan.js` telah diselaraskan: **Masuk Sekolah Sabtu, 9 Jan 2027**, **Rihlah Besar Minggu, 10 Jan 2027**, **Vina & Vani** tanpa label *Kembar*, tanpa layanan jemput, serta lokasi **Perpustakaan Kisaran** dan **Kolam Renang, Kisaran (Akhwat)**.
