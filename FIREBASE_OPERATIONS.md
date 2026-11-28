# Operasional Firebase

Dokumen ini mencakup akses data, pemulihan akun, audit, dan backup untuk proyek Firebase `newmarkaz`.

## 1. Firestore Security Rules dan indeks

Rules berada di `firestore.rules`; indeks email berada di `firestore.indexes.json`. Portal dan website publik menggunakan Firebase Authentication dan Firestore langsung; source website tidak memakai Cloud Functions.

Sebelum menerapkan pada produksi:

1. Pastikan setidaknya satu akun Super Admin memiliki dokumen `pegawai/{UID_AUTH}` dengan `role: "Super Admin"`.
2. Jalankan Rules di Firebase Emulator dan uji sebagai pengguna tanpa login, tiap jabatan, dan Super Admin.
3. Uji operasi yang dipakai aplikasi: login, pembuatan akun pegawai, profil, impor/ekspor, presensi, donasi publik, keuangan, jurnal, email internal, pengaturan, konten publik, dan unggah metadata Cloudinary.
4. Deploy Rules dan indeks dari direktori proyek menggunakan Firebase CLI yang sudah terautentikasi:

   ```text
   firebase deploy --only firestore:rules,firestore:indexes
   ```

`firebase.json` menunjuk file Rules dan indeks. Jangan mengganti Rules produksi sebelum setidaknya satu akun admin dapat login dan pengujian akses lulus.

Source website ini tidak lagi mengandung Cloud Functions. Jika fungsi lama sudah pernah di-deploy, menghapus source lokal tidak menghapus deployment di Firebase. Periksa dengan `firebase functions:list --project newmarkaz`, lalu hapus fungsi lama yang tidak dipakai dari Firebase Console → Functions atau dengan `firebase functions:delete NAMA_FUNGSI --region us-central1 --project newmarkaz`. Periksa nama dan region sebelum menghapus karena penghapusan bersifat permanen.

Email menggunakan koleksi `internal_mail` untuk pesan, `pegawai_email` untuk direktori pegawai, dan `anak_kontak` untuk direktori kontak anak yang hanya menyimpan nama serta UID tautan, bukan alamat email login. `anak_email` adalah data lama yang hanya dapat dibaca Super Admin. Pegawai dapat berkirim pesan dua arah dengan pegawai lain dan mengirim pesan satu arah kepada anak; anak hanya dapat berkirim pesan dua arah dengan anak lain. Firestore Rules menolak pesan dari anak kepada pegawai. Query kotak masuk dan pesan terkirim membutuhkan indeks gabungan yang sudah dicantumkan di `firestore.indexes.json`.

Email internal tidak menggunakan penghapusan otomatis atau TTL; pesan tetap tersimpan sampai pengguna menghapusnya melalui fitur Sampah. Pesan lama yang mungkin masih memiliki field `expires_at` tidak lagi disembunyikan atau diubah oleh portal.

Dasbor pegawai memiliki widget yang dipilih Super Admin berdasarkan jabatan melalui panel **Widget per jabatan** di halaman Dasbor. Pengaturan target donasi, batas saldo, target setoran, dan jam malam juga dilakukan di panel tersebut. Form data widget menyediakan impor dan ekspor JSON/XLSX yang dibatasi pada jenis data yang sedang dipilih. Data operasional tambahan disimpan di `dashboard_data` dan dibatasi Rules berdasarkan menu: Asrama, Operasional, Keuangan, atau Tahfidz. Akun anak menggunakan aplikasi tersendiri di folder `portal-anak/`; saldo dan transaksi tampil dari `tabungan_transaksi`, yang hanya dapat ditulis pegawai dengan akses Keuangan dan dibaca anak yang bersangkutan. Prestasi anak tersimpan di `prestasi_anak`. Transaksi kas baru memiliki kategori agar widget saldo dapat memisahkan Zakat, Wakaf, Infaq, Dapur, dan Listrik.

Log Aktivitas Kritis belum mencatat aktivitas otomatis. Firestore Rules menutup penulisan `audit_logs`; membuat audit yang dapat dipercaya memerlukan pencatatan terpusat di server, sehingga widget tidak mengaku sebagai catatan audit yang lengkap. Terapkan Rules dan indeks terbaru sebelum memakai widget atau formulir data dasbor. Pengaturan widget hanya dapat diubah Super Admin dan tidak dapat memberikan hak data melebihi hak akses menu suatu jabatan.

Website publik membaca dokumen konten yang memang disediakan untuk umum dari Firestore. Dokumen berita dan program hanya dapat dibaca publik jika `dipublikasikan` bernilai `true`. Rules membatasi pengubahan konten ke Super Admin. Pemakaian Firestore tetap tunduk pada kuota gratis; cek Firebase Console jika jumlah baca/tulis meningkat.

Super Admin dapat membuat akun pegawai langsung dari portal. Akun dibuat melalui Firebase Authentication dengan password awal berupa nama lengkap (minimal 6 karakter), lalu profil dicatat di Firestore. Pegawai dapat memiliki maksimal tiga jabatan; hak akses menu dan widget pegawai tersebut merupakan gabungan jabatan. **Ketua Yayasan adalah jabatan terpisah dari Super Admin.** Akun Super Admin dan akun anak tidak ditampilkan dalam daftar pegawai. Proses pembuatan akun menggunakan sesi Authentication sementara agar sesi Super Admin tidak terganti.

Saat mendaftarkan anak di Buku Induk, Super Admin mengisi email, nama panggilan, dan tanggal lahir. Username portal otomatis mengikuti nama panggilan; email tetap menjadi kredensial login Firebase. Password awal mengikuti tanggal lahir `ddmmyy`, lalu anak diwajibkan mengganti password pada login pertama. Password tidak disimpan di dokumen Firestore. Firebase Authentication **Email/Password** dan email password-reset harus aktif. Jalankan Rules terbaru sebelum membuat akun anak; pembuatan akun juga menambahkan profil anak, tautan ke buku induk, serta kontak tanpa email pada `anak_kontak`.

Impor data pegawai melalui JSON/Excel hanya menambahkan dokumen data pegawai; impor tersebut tidak membuat akun Authentication. Gunakan tombol **Tambah Pegawai** untuk membuat akun dan profil sekaligus.

## 2. Pemulihan password

Portal menyediakan tombol **Lupa password?**. Pengguna memasukkan email akun pada form login; Firebase mengirim tautan pemulihan jika akun terdaftar.

Di Firebase Console:

1. **Authentication → Sign-in method**: aktifkan **Email/Password**.
2. **Authentication → Templates**: atur nama pengirim, alamat balasan, subjek, dan template **Password reset**.
3. **Authentication → Settings → Authorized domains**: tambahkan domain produksi portal dan hapus domain yang tidak digunakan. `localhost` hanya diperlukan untuk pengembangan lokal.
4. Aktifkan **Email enumeration protection**. Jika mengatur **password policy**, pastikan kebijakan tidak menolak password awal yang saat ini mengikuti nama lengkap pegawai; minta pegawai menggantinya menjadi minimal 8 karakter setelah masuk. Untuk keamanan lebih baik, rencanakan migrasi ke password sementara acak.
5. Uji pengiriman dan tautan pemulihan pada akun uji sebelum diumumkan ke pegawai.

## 3. Backup dan pemulihan

Backup terjadwal Firestore perlu diaktifkan di Google Cloud Console dan dikenakan biaya penyimpanan/pemulihan. Untuk mengaktifkan backup harian:

1. Buka [Google Cloud Firestore Databases](https://console.cloud.google.com/firestore/databases) pada project yang benar.
2. Pada database `(default)`, buka **View backups** atau **Edit settings**, lalu **Edit** di bagian disaster recovery.
3. Aktifkan **Daily**, pilih retensi sesuai kebijakan dan anggaran (contoh awal: 14 hari), lalu simpan.
4. Pastikan jadwal terlihat aktif dan lakukan uji restore ke database baru/non-produksi. Jangan menimpa database produksi untuk pengujian.
5. Catat pemilik operasional backup, jalur persetujuan restore, dan waktu pemulihan yang ditargetkan. Backup Firestore tidak mencakup Firebase Security Rules maupun kebijakan TTL yang mungkin digunakan untuk koleksi lain.

Pertimbangkan salinan ekspor terpisah ke bucket Cloud Storage khusus dan project/lokasi yang sesuai bila diperlukan untuk pemulihan lintas insiden. Beri akses bucket berbasis least privilege, retensi/versioning yang sesuai, dan uji restore berkala. Backup Firestore dan ekspor bukan pengganti backup konfigurasi: simpan salinan Rules, indeks, serta konfigurasi deployment di repositori privat yang aksesnya dibatasi. Jangan menyimpan kredensial service account di repositori.

Untuk pilihan, biaya, batas retensi, dan prosedur restore terbaru, ikuti [dokumentasi resmi backup Firestore](https://cloud.google.com/firestore/docs/backups).

## 4. Batasan dan langkah keamanan tambahan

- Aturan validasi donasi publik mengurangi format yang tidak sah, tetapi Firestore Rules bukan pembatas laju. Aktifkan Firebase App Check untuk Web (reCAPTCHA Enterprise atau provider yang sesuai) dan enforce pada Firestore setelah SDK serta domain produksi diuji. Pertimbangkan memindahkan penulisan donasi publik ke endpoint backend dengan validasi dan perlindungan anti-spam.
- Validasi lokasi presensi dan foto saat ini berasal dari browser pengguna; Rules memastikan pengguna hanya dapat menulis presensinya sendiri, tetapi tidak membuktikan GPS atau foto tidak dimanipulasi. Untuk kebutuhan verifikasi yang kuat, validasi token App Check dan kebijakan presensi di backend.
- Uji restore backup secara berkala ke database terpisah. Salinan backup saja belum terbukti sampai proses pemulihan berhasil dan data hasilnya diperiksa.
- Backup Firestore tidak mencakup file gambar Cloudinary. Pastikan akses Cloudinary, histori aset, dan prosedur pemulihan aset gambar dikelola terpisah dari backup Firestore.
