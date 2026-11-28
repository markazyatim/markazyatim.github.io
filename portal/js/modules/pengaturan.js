import { auth, db } from "../config/firebase.js";
import { addDoc, collection, doc, getDoc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { aturIzinRole, DAFTAR_IZIN_MENU, daftarHalamanPortal } from "../auth/rbac.js";
import { setTombolLoading, tampilkanNotifikasi } from "../utils/ui.js";
import { pasangImporEkspor, pasangImporEksporDokumen } from "../utils/data-transfer.js";
import { CLOUD_NAME, UPLOAD_PRESET, downloadCloudinaryImage, uploadImageToCloudinary } from "../config/cloud.js";

const HALAMAN_LABEL = {
    dashboard: "Dasbor utama",
    sdm: "Data pegawai",
    anak: "Buku induk anak",
    keuangan: "Keuangan & donasi",
    tahfidz: "Jurnal tahfidz",
    asrama: "Pantauan asrama",
    presensi: "Presensi pegawai",
    email: "Email internal",
    "profil-pegawai": "Profil saya",
    mikro: "Operasional harian",
    "portal-anak": "Portal anak asuh",
    "konten-publik": "Konten Publik"
};
export async function initPengaturan() {
    const view = document.getElementById("view-pengaturan");
    const user = auth.currentUser;
    if (!user) return;
    const userSnapshot = await getDoc(doc(db, "pegawai", user.uid));
    if (!userSnapshot.exists() || !(
        userSnapshot.data().role === "Super Admin"
        || userSnapshot.data().roles?.includes("Super Admin")
    )) return;

    view.innerHTML = `
        <div class="settings-heading">
            <div><p class="settings-eyebrow">KONFIGURASI SISTEM</p><h2>Pengaturan</h2><p class="text-muted">Kelola presensi dan hak akses menu.</p></div>
            <i class="fas fa-gear"></i>
        </div>
        <div class="settings-sections">
            <section class="card settings-card">
                <div class="settings-title"><div><p class="settings-eyebrow">KEHADIRAN PEGAWAI</p><h3>Pengaturan presensi</h3></div><i class="fas fa-user-clock"></i></div>
                <form id="form-pengaturan-presensi">
                    <label class="presensi-switch"><span><strong>Wajib foto kamera</strong><small>Pegawai harus mengambil foto saat presensi.</small></span><input type="checkbox" id="presensi-kamera-aktif"></label>
                    <label class="presensi-switch"><span><strong>Batasi lokasi kantor</strong><small>Presensi hanya bisa dilakukan dalam radius yang ditentukan.</small></span><input type="checkbox" id="presensi-gps-aktif"></label>
                    <div class="presensi-location-fields">
                        <div class="form-group"><label for="presensi-latitude">Latitude kantor</label><input id="presensi-latitude" type="number" step="any" placeholder="-seperti -0.12345"></div>
                        <div class="form-group"><label for="presensi-longitude">Longitude kantor</label><input id="presensi-longitude" type="number" step="any" placeholder="seperti 100.12345"></div>
                        <div class="form-group"><label for="presensi-radius">Radius maksimal (meter)</label><input id="presensi-radius" type="number" min="1" max="10000" required></div>
                    </div>
                    <button id="btn-simpan-pengaturan-presensi" type="submit" class="btn-primary">Simpan Pengaturan Presensi</button>
                </form>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">INFORMASI PUBLIK</p><h3>Pengaturan website</h3></div><i class="fas fa-globe"></i></div>
                <form id="form-pengaturan-website" class="settings-website-grid">
                    <div class="form-group"><label for="website-nama">Nama yayasan</label><input id="website-nama" name="nama_yayasan" required></div>
                    <div class="form-group"><label for="website-tagline">Tagline beranda</label><input id="website-tagline" name="tagline" required></div>
                    <div class="form-group"><label for="website-alamat">Alamat</label><input id="website-alamat" name="alamat" required></div>
                    <div class="form-group"><label for="website-telepon">Nomor telepon / WhatsApp</label><input id="website-telepon" name="telepon" required></div>
                    <div class="form-group"><label for="website-bank">Nama bank</label><input id="website-bank" name="nama_bank" required></div>
                    <div class="form-group"><label for="website-rekening">Nomor rekening</label><input id="website-rekening" name="nomor_rekening" required></div>
                    <div class="form-group"><label for="website-pemilik-rekening">Nama pemilik rekening</label><input id="website-pemilik-rekening" name="pemilik_rekening" required></div>
                    <div class="form-group"><label for="website-deskripsi">Deskripsi beranda</label><textarea id="website-deskripsi" name="deskripsi_beranda" rows="3" required></textarea></div>
                    <div class="form-group"><label for="website-statistik-anak">Statistik anak asuh</label><input id="website-statistik-anak" name="statistik_anak" type="number" min="0"></div>
                    <div class="form-group"><label for="website-statistik-asrama">Statistik asrama</label><input id="website-statistik-asrama" name="statistik_asrama" type="number" min="0"></div>
                    <div class="form-group"><label for="website-statistik-donatur">Statistik donatur</label><input id="website-statistik-donatur" name="statistik_donatur" type="number" min="0"></div>
                    <div class="form-group"><label for="website-unit-usaha-nama">Nama unit usaha (opsional)</label><input id="website-unit-usaha-nama" name="unit_usaha_nama"></div>
                    <div class="form-group"><label for="website-unit-usaha-deskripsi">Deskripsi unit usaha (opsional)</label><textarea id="website-unit-usaha-deskripsi" name="unit_usaha_deskripsi" rows="2"></textarea></div>
                    <div class="form-group"><label for="website-unit-usaha-url">Situs unit usaha (opsional, HTTPS)</label><input id="website-unit-usaha-url" name="unit_usaha_url" type="url" placeholder="https://"></div>
                    <div class="form-group"><label for="website-unit-usaha-telepon">Telepon / WhatsApp unit usaha (opsional)</label><input id="website-unit-usaha-telepon" name="unit_usaha_telepon" type="tel"></div>
                    <div class="form-group"><label for="website-qris-file">Gambar QRIS</label><input id="website-qris-file" type="file" accept="image/*"><small>Gambar otomatis dikompres sebelum upload.</small><label class="settings-clear-image"><input id="website-qris-clear" type="checkbox"> Hapus QRIS saat disimpan</label><img id="website-qris-preview" class="settings-image-preview hidden" alt="Pratinjau QRIS"></div>
                    <div class="form-group"><label for="website-banner-file">Banner beranda</label><input id="website-banner-file" type="file" accept="image/*"><small>Gambar otomatis dikompres sebelum upload.</small><label class="settings-clear-image"><input id="website-banner-clear" type="checkbox"> Hapus banner saat disimpan</label><img id="website-banner-preview" class="settings-image-preview hidden" alt="Pratinjau banner beranda"></div>
                    <button id="btn-simpan-pengaturan-website" type="submit" class="btn-primary">Simpan Pengaturan Website</button>
                </form>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">KONTEN PUBLIK</p><h3>Profil yayasan</h3></div><i class="fas fa-building"></i></div>
                <form id="form-konten-profil">
                    <div class="form-group"><label for="profil-sejarah">Sejarah</label><textarea id="profil-sejarah" rows="4"></textarea></div>
                    <div class="form-group"><label for="profil-visi">Visi</label><textarea id="profil-visi" rows="3"></textarea></div>
                    <div class="form-group"><label for="profil-misi">Misi</label><textarea id="profil-misi" rows="3"></textarea></div>
                    <button id="btn-simpan-konten-profil" type="submit" class="btn-primary">Simpan Profil</button>
                </form>
                <hr>
                <h4>Tambah foto pengurus</h4>
                <form id="form-konten-pengurus">
                    <div class="form-group"><label for="pengurus-nama">Nama</label><input id="pengurus-nama" required></div>
                    <div class="form-group"><label for="pengurus-jabatan">Jabatan</label><input id="pengurus-jabatan" required></div>
                    <div class="form-group"><label for="pengurus-gambar">Foto pengurus (wajib)</label><input id="pengurus-gambar" type="file" accept="image/*" required><small>Gambar otomatis dikompres sebelum upload.</small></div>
                    <button id="btn-simpan-konten-pengurus" type="submit" class="btn-primary">Simpan Pengurus</button>
                </form>
                <hr>
                <h4>Tambah dokumen legalitas</h4>
                <form id="form-konten-legalitas">
                    <div class="form-group"><label for="legalitas-nama">Nama dokumen</label><input id="legalitas-nama" required></div>
                    <div class="form-group"><label for="legalitas-keterangan">Nomor / keterangan</label><input id="legalitas-keterangan" required></div>
                    <div class="form-group"><label for="legalitas-gambar">Scan gambar dokumen (opsional)</label><input id="legalitas-gambar" type="file" accept="image/*"></div>
                    <button id="btn-simpan-konten-legalitas" type="submit" class="btn-primary">Simpan Dokumen</button>
                </form>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">KONTEN PUBLIK</p><h3>Program dan berita</h3></div><i class="fas fa-newspaper"></i></div>
                <form id="form-konten-program">
                    <h4>Tambah program</h4>
                    <div class="form-group"><label for="program-nama">Nama program</label><input id="program-nama" required></div>
                    <div class="form-group"><label for="program-deskripsi">Deskripsi</label><textarea id="program-deskripsi" rows="3" required></textarea></div>
                    <div class="form-group"><label for="program-gambar">Gambar program (opsional)</label><input id="program-gambar" type="file" accept="image/*"></div>
                    <button id="btn-simpan-konten-program" type="submit" class="btn-primary">Simpan Program</button>
                </form>
                <hr>
                <form id="form-konten-berita">
                    <h4>Tambah berita</h4>
                    <div class="form-group"><label for="berita-judul">Judul</label><input id="berita-judul" required></div>
                    <div class="form-group"><label for="berita-ringkasan">Ringkasan</label><textarea id="berita-ringkasan" rows="3" required></textarea></div>
                    <div class="form-group"><label for="berita-gambar">Gambar berita (opsional)</label><input id="berita-gambar" type="file" accept="image/*"></div>
                    <button id="btn-simpan-konten-berita" type="submit" class="btn-primary">Simpan Berita</button>
                </form>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">ALBUM GAMBAR</p><h3>Cloudinary dan histori gambar</h3></div><i class="fas fa-images"></i></div>
                <p class="settings-help">Cloud name: <strong>${CLOUD_NAME}</strong> · Upload preset: <strong>${UPLOAD_PRESET}</strong>. Semua gambar otomatis dikompres sebelum dikirim.</p>
                <div class="settings-website-grid">
                    <a class="btn-primary" href="https://console.cloudinary.com/console/c-${CLOUD_NAME}/media_library" target="_blank" rel="noopener noreferrer">Buka Cloudinary Media Library</a>
                </div>
                <div id="cloudinary-media-history" class="cloudinary-media-grid"><p class="text-muted">Memuat histori gambar...</p></div>
            </section>

            <section class="card settings-card">
                <div class="settings-title"><div><p class="settings-eyebrow">OTORITAS PENGGUNA</p><h3>Pengaturan akses halaman per jabatan</h3></div><i class="fas fa-user-shield"></i></div>
                <p class="settings-help">Pilih menu yang dapat dibuka setiap jabatan. Super Admin selalu memiliki seluruh akses.</p>
                <div class="settings-role-create">
                    <div class="form-group"><label for="role-baru">Tambah jabatan baru</label><input id="role-baru" maxlength="60" placeholder="Contoh: Kepala Dapur"></div>
                    <button type="button" class="btn-primary" id="btn-tambah-role">Tambah Jabatan</button>
                </div>
                <div class="form-group"><label for="pilih-role">Jabatan yang diatur</label><select id="pilih-role"></select></div>
                <form id="form-izin-role">
                    <div id="matriks-izin-role" class="settings-permission-grid"></div>
                    <button id="btn-simpan-izin-role" type="submit" class="btn-primary">Simpan Hak Akses</button>
                </form>
            </section>
        </div>
    `;
    const publicContentView = document.getElementById("view-konten-publik");
    publicContentView.innerHTML = `
        <div class="settings-heading">
            <div><p class="settings-eyebrow">WEBSITE YAYASAN</p><h2>Konten Publik</h2><p class="text-muted">Kelola informasi, profil, pengurus, program, berita, legalitas, dan gambar yang tampil di website publik.</p></div>
            <i class="fas fa-globe"></i>
        </div>
        <div class="settings-sections"></div>
    `;
    const publicSections = publicContentView.querySelector(".settings-sections");
    view.querySelectorAll("[data-public-content]").forEach((section) => publicSections.appendChild(section));
    pasangImporEksporDokumen({
        root: view,
        documentPath: ["pengaturan", "presensi"],
        fields: ["kameraAktif", "gpsAktif", "latitude", "longitude", "radius"],
        fileName: "pengaturan-presensi",
        numberFields: ["latitude", "longitude", "radius"],
        booleanFields: ["kameraAktif", "gpsAktif"],
        onImported: (config) => {
            if (config.kameraAktif !== undefined) document.getElementById("presensi-kamera-aktif").checked = config.kameraAktif;
            if (config.gpsAktif !== undefined) document.getElementById("presensi-gps-aktif").checked = config.gpsAktif;
            if (config.latitude !== undefined) document.getElementById("presensi-latitude").value = config.latitude ?? "";
            if (config.longitude !== undefined) document.getElementById("presensi-longitude").value = config.longitude ?? "";
            if (config.radius !== undefined) document.getElementById("presensi-radius").value = config.radius ?? "";
        }
    });
    pasangImporEksporDokumen({
        root: publicContentView,
        documentPath: ["pengaturan", "website"],
        fields: ["nama_yayasan", "tagline", "alamat", "telepon", "nama_bank", "nomor_rekening", "pemilik_rekening", "deskripsi_beranda", "statistik_anak", "statistik_asrama", "statistik_donatur", "unit_usaha_nama", "unit_usaha_deskripsi", "unit_usaha_url", "unit_usaha_telepon", "qris_url", "qris_media_id", "qris_public_id", "banner_url", "banner_media_id", "banner_public_id"],
        fileName: "pengaturan-website",
        numberFields: ["statistik_anak", "statistik_asrama", "statistik_donatur"],
        onImported: (values) => {
            website = { ...website, ...values };
            Object.entries(values).forEach(([key, value]) => {
                const input = document.querySelector(`[name="${key}"]`);
                if (input) input.value = value ?? "";
            });
            setImagePreview("website-qris-preview", website.qris_url || "");
            setImagePreview("website-banner-preview", website.banner_url || "");
        }
    });
    pasangImporEksporDokumen({
        root: publicContentView,
        documentPath: ["pengaturan", "profil"],
        fields: ["sejarah", "visi", "misi"],
        fileName: "profil-yayasan",
        onImported: (profile) => {
            if (profile.sejarah !== undefined) document.getElementById("profil-sejarah").value = profile.sejarah;
            if (profile.visi !== undefined) document.getElementById("profil-visi").value = profile.visi;
            if (profile.misi !== undefined) document.getElementById("profil-misi").value = profile.misi;
        }
    });
    [
        {
            collectionName: "pengurus_yayasan",
            fields: ["nama", "jabatan", "foto_url", "foto_media_id", "foto_public_id"],
            required: ["nama", "jabatan"],
            fileName: "pengurus-yayasan"
        },
        {
            collectionName: "legalitas_yayasan",
            fields: ["nama", "keterangan", "image_url", "image_media_id", "image_public_id"],
            required: ["nama", "keterangan"],
            fileName: "legalitas-yayasan"
        },
        {
            collectionName: "program",
            fields: ["nama", "deskripsi", "image_url", "image_media_id", "image_public_id", "dipublikasikan"],
            required: ["nama", "deskripsi"],
            fileName: "program-yayasan"
        },
        {
            collectionName: "berita",
            fields: ["judul", "ringkasan", "image_url", "image_media_id", "image_public_id", "tanggal", "dipublikasikan"],
            required: ["judul", "ringkasan", "tanggal"],
            fileName: "berita-yayasan"
        }
    ].forEach((transfer) => pasangImporEkspor({
        root: publicContentView,
        ...transfer
    }));

    const presensiRef = doc(db, "pengaturan", "presensi");
    const websiteRef = doc(db, "pengaturan", "website");
    const profileRef = doc(db, "pengaturan", "profil");
    const accessRef = doc(db, "pengaturan", "otoritas");
    let roles = {};
    let website = {};

    try {
        const [presensiSnapshot, websiteSnapshot, profileSnapshot, accessSnapshot] = await Promise.all([
            getDoc(presensiRef),
            getDoc(websiteRef),
            getDoc(profileRef),
            getDoc(accessRef)
        ]);
        if (presensiSnapshot.exists()) {
            const config = presensiSnapshot.data();
            document.getElementById("presensi-kamera-aktif").checked = Boolean(config.kameraAktif);
            document.getElementById("presensi-gps-aktif").checked = Boolean(config.gpsAktif);
            document.getElementById("presensi-latitude").value = config.latitude ?? "";
            document.getElementById("presensi-longitude").value = config.longitude ?? "";
            document.getElementById("presensi-radius").value = config.radius ?? "";
        }
        website = websiteSnapshot.exists() ? websiteSnapshot.data() : {};
        Object.entries(website).forEach(([key, value]) => {
            const input = document.querySelector(`[name="${key}"]`);
            if (input) input.value = value ?? "";
        });
        if (website.qris_url) setImagePreview("website-qris-preview", website.qris_url);
        if (website.banner_url) setImagePreview("website-banner-preview", website.banner_url);
        if (profileSnapshot.exists()) {
            const profile = profileSnapshot.data();
            document.getElementById("profil-sejarah").value = profile.sejarah || "";
            document.getElementById("profil-visi").value = profile.visi || "";
            document.getElementById("profil-misi").value = profile.misi || "";
        }
        roles = accessSnapshot.exists() && accessSnapshot.data().roles
            ? accessSnapshot.data().roles
            : { ...DAFTAR_IZIN_MENU };
        if (!Array.isArray(roles["Ketua Yayasan"])) roles["Ketua Yayasan"] = ["dashboard"];
        roles["Super Admin"] = [...daftarHalamanPortal(), "pengaturan", "konten-publik"];
        aturIzinRole(roles);
    } catch (error) {
        console.error(error);
        tampilkanNotifikasi("Gagal memuat semua pengaturan. Periksa koneksi dan hak akses Firebase.", "error");
        return;
    }

    document.getElementById("form-pengaturan-presensi").addEventListener("submit", async (event) => {
        event.preventDefault();
        const gpsAktif = document.getElementById("presensi-gps-aktif").checked;
        const latitudeValue = document.getElementById("presensi-latitude").value;
        const longitudeValue = document.getElementById("presensi-longitude").value;
        const latitude = latitudeValue === "" ? null : Number(latitudeValue);
        const longitude = longitudeValue === "" ? null : Number(longitudeValue);
        const radius = Number(document.getElementById("presensi-radius").value);
        if (gpsAktif && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
            tampilkanNotifikasi("Masukkan latitude antara -90 hingga 90 dan longitude antara -180 hingga 180.", "error");
            return;
        }
        if (!Number.isFinite(radius) || radius < 1 || radius > 10000) {
            tampilkanNotifikasi("Radius harus antara 1 hingga 10.000 meter.", "error");
            return;
        }
        setTombolLoading("btn-simpan-pengaturan-presensi", true, "Simpan Pengaturan Presensi");
        try {
            await setDoc(presensiRef, {
                kameraAktif: document.getElementById("presensi-kamera-aktif").checked,
                gpsAktif,
                latitude,
                longitude,
                radius,
                updated_at: new Date().toISOString(),
                updated_by: user.uid
            });
            tampilkanNotifikasi("Pengaturan presensi berhasil disimpan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal menyimpan pengaturan presensi.", "error");
        } finally {
            setTombolLoading("btn-simpan-pengaturan-presensi", false, "Simpan Pengaturan Presensi");
        }
    });

    document.getElementById("form-pengaturan-website").addEventListener("submit", async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-pengaturan-website", true, "Simpan Pengaturan Website");
        try {
            const values = Object.fromEntries(new FormData(event.currentTarget).entries());
            const qrisFile = document.getElementById("website-qris-file").files[0];
            const bannerFile = document.getElementById("website-banner-file").files[0];
            if (qrisFile) {
                const media = await uploadImageToCloudinary(qrisFile, "qris");
                values.qris_url = media.url;
                values.qris_media_id = media.id;
                values.qris_public_id = media.public_id;
            } else if (document.getElementById("website-qris-clear").checked) {
                values.qris_url = "";
                values.qris_media_id = "";
                values.qris_public_id = "";
            } else if (website.qris_url) {
                values.qris_url = website.qris_url;
                values.qris_media_id = website.qris_media_id || "";
                values.qris_public_id = website.qris_public_id || "";
            }
            if (bannerFile) {
                const media = await uploadImageToCloudinary(bannerFile, "banner-beranda");
                values.banner_url = media.url;
                values.banner_media_id = media.id;
                values.banner_public_id = media.public_id;
            } else if (document.getElementById("website-banner-clear").checked) {
                values.banner_url = "";
                values.banner_media_id = "";
                values.banner_public_id = "";
            } else if (website.banner_url) {
                values.banner_url = website.banner_url;
                values.banner_media_id = website.banner_media_id || "";
                values.banner_public_id = website.banner_public_id || "";
            }
            await setDoc(websiteRef, { ...values, updated_at: new Date().toISOString(), updated_by: user.uid });
            website = { ...website, ...values };
            if (values.qris_url) setImagePreview("website-qris-preview", values.qris_url);
            if (values.banner_url) setImagePreview("website-banner-preview", values.banner_url);
            tampilkanNotifikasi("Pengaturan website berhasil disimpan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan pengaturan website.", "error");
        } finally {
            setTombolLoading("btn-simpan-pengaturan-website", false, "Simpan Pengaturan Website");
        }
    });

    document.getElementById("form-konten-profil").addEventListener("submit", async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-konten-profil", true, "Simpan Profil");
        try {
            await setDoc(profileRef, {
                sejarah: document.getElementById("profil-sejarah").value.trim(),
                visi: document.getElementById("profil-visi").value.trim(),
                misi: document.getElementById("profil-misi").value.trim(),
                updated_at: new Date().toISOString(),
                updated_by: user.uid
            }, { merge: true });
            tampilkanNotifikasi("Profil yayasan berhasil disimpan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal menyimpan profil yayasan.", "error");
        } finally {
            setTombolLoading("btn-simpan-konten-profil", false, "Simpan Profil");
        }
    });

    document.getElementById("form-konten-legalitas").addEventListener("submit", async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-konten-legalitas", true, "Simpan Dokumen");
        try {
            const imageFile = document.getElementById("legalitas-gambar").files[0];
            const image = imageFile ? await uploadImageToCloudinary(imageFile, "legalitas") : null;
            await addDoc(collection(db, "legalitas_yayasan"), {
                nama: document.getElementById("legalitas-nama").value.trim(),
                keterangan: document.getElementById("legalitas-keterangan").value.trim(),
                image_url: image?.url || "",
                image_media_id: image?.id || "",
                image_public_id: image?.public_id || "",
                created_at: new Date().toISOString(),
                created_by: user.uid
            });
            event.currentTarget.reset();
            tampilkanNotifikasi("Dokumen legalitas berhasil ditambahkan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan dokumen legalitas.", "error");
        } finally {
            setTombolLoading("btn-simpan-konten-legalitas", false, "Simpan Dokumen");
        }
    });

    document.getElementById("form-konten-pengurus").addEventListener("submit", async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-konten-pengurus", true, "Simpan Pengurus");
        try {
            const image = await uploadImageToCloudinary(document.getElementById("pengurus-gambar").files[0], "pengurus");
            await addDoc(collection(db, "pengurus_yayasan"), {
                nama: document.getElementById("pengurus-nama").value.trim(),
                jabatan: document.getElementById("pengurus-jabatan").value.trim(),
                foto_url: image.url,
                foto_media_id: image.id,
                foto_public_id: image.public_id,
                created_at: new Date().toISOString(),
                created_by: user.uid
            });
            event.currentTarget.reset();
            tampilkanNotifikasi("Data pengurus berhasil ditambahkan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan data pengurus.", "error");
        } finally {
            setTombolLoading("btn-simpan-konten-pengurus", false, "Simpan Pengurus");
        }
    });

    document.getElementById("form-konten-program").addEventListener("submit", async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-konten-program", true, "Simpan Program");
        try {
            const imageFile = document.getElementById("program-gambar").files[0];
            const image = imageFile ? await uploadImageToCloudinary(imageFile, "program") : null;
            await addDoc(collection(db, "program"), {
                nama: document.getElementById("program-nama").value.trim(),
                deskripsi: document.getElementById("program-deskripsi").value.trim(),
                image_url: image?.url || "",
                image_media_id: image?.id || "",
                image_public_id: image?.public_id || "",
                dipublikasikan: true,
                created_at: new Date().toISOString(),
                created_by: user.uid
            });
            event.currentTarget.reset();
            tampilkanNotifikasi("Program berhasil ditambahkan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan program.", "error");
        } finally {
            setTombolLoading("btn-simpan-konten-program", false, "Simpan Program");
        }
    });

    document.getElementById("form-konten-berita").addEventListener("submit", async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-konten-berita", true, "Simpan Berita");
        try {
            const imageFile = document.getElementById("berita-gambar").files[0];
            const image = imageFile ? await uploadImageToCloudinary(imageFile, "berita") : null;
            await addDoc(collection(db, "berita"), {
                judul: document.getElementById("berita-judul").value.trim(),
                ringkasan: document.getElementById("berita-ringkasan").value.trim(),
                image_url: image?.url || "",
                image_media_id: image?.id || "",
                image_public_id: image?.public_id || "",
                tanggal: new Date().toLocaleDateString("sv-SE"),
                dipublikasikan: true,
                created_at: new Date().toISOString(),
                created_by: user.uid
            });
            event.currentTarget.reset();
            tampilkanNotifikasi("Berita berhasil ditambahkan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan berita.", "error");
        } finally {
            setTombolLoading("btn-simpan-konten-berita", false, "Simpan Berita");
        }
    });

    function renderImageHistory(snapshot) {
        const history = document.getElementById("cloudinary-media-history");
        const entries = snapshot.docs
            .map((item) => ({ id: item.id, ...item.data() }))
            .sort((first, second) => String(second.uploaded_at || "").localeCompare(String(first.uploaded_at || "")));
        history.replaceChildren();
        if (!entries.length) {
            history.innerHTML = '<p class="text-muted">Belum ada data</p>';
            return;
        }
        entries.forEach((media) => {
            const card = document.createElement("article");
            card.className = "cloudinary-media-card";
            card.innerHTML = `
                <img src="${escapeHtml(media.url)}" alt="${escapeHtml(media.original_name || "Gambar")}" loading="lazy">
                <div><strong>${escapeHtml(media.original_name || media.public_id || "Gambar")}</strong><small>${escapeHtml(media.context || "umum")} · ${formatBytes(media.bytes)}</small></div>
                <div class="cloudinary-media-actions">
                    <button type="button" class="btn-icon" data-download="${escapeHtml(media.id)}" aria-label="Unduh gambar"><i class="fas fa-download"></i></button>
                    <button type="button" class="btn-icon text-danger" data-delete="${escapeHtml(media.id)}" aria-label="Buka gambar di Cloudinary untuk dihapus secara manual"><i class="fas fa-trash"></i></button>
                </div>
            `;
            history.appendChild(card);
        });
        history.querySelectorAll("[data-download]").forEach((button) => {
            button.addEventListener("click", async () => {
                const media = entries.find((item) => item.id === button.dataset.download);
                try {
                    await downloadCloudinaryImage(media);
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi(error.message || "Gagal mengunduh gambar.", "error");
                }
            });
        });
        history.querySelectorAll("[data-delete]").forEach((button) => {
            button.addEventListener("click", () => {
                const media = entries.find((item) => item.id === button.dataset.delete);
                if (!media || !/^https:\/\/res\.cloudinary\.com\/li5arsxx\/image\/upload\//i.test(media.url)) {
                    tampilkanNotifikasi("Tautan gambar Cloudinary tidak valid.", "error");
                    return;
                }
                const opened = window.open(media.url, "_blank", "noopener,noreferrer");
                if (!opened) {
                    tampilkanNotifikasi("Browser memblokir tab baru. Izinkan pop-up untuk membuka gambar.", "error");
                    return;
                }
                tampilkanNotifikasi(`Gambar dibuka. Hapus secara manual di Cloudinary Media Library menggunakan public ID: ${media.public_id}`, "success");
            });
        });
    }
    onSnapshot(collection(db, "cloudinary_media"), renderImageHistory, (error) => {
        console.error(error);
        document.getElementById("cloudinary-media-history").innerHTML = '<p class="text-danger">Gagal memuat histori gambar.</p>';
        tampilkanNotifikasi("Gagal memuat histori gambar. Periksa izin akses Firebase.", "error");
    });
    const roleSelect = document.getElementById("pilih-role");
    const renderRoleOptions = (selectedRole = roleSelect.value) => {
        roleSelect.innerHTML = "";
        Object.keys(roles).sort((first, second) => first === "Super Admin" ? -1 : second === "Super Admin" ? 1 : first.localeCompare(second, "id")).forEach((role) => {
            const option = document.createElement("option");
            option.value = role;
            option.textContent = role;
            roleSelect.appendChild(option);
        });
        if (Object.hasOwn(roles, selectedRole)) roleSelect.value = selectedRole;
    };
    const renderRolePermissions = () => {
        const selectedRole = roleSelect.value;
        const matrix = document.getElementById("matriks-izin-role");
        const isSuperAdmin = selectedRole === "Super Admin";
        const allowed = new Set(roles[selectedRole] || ["dashboard"]);
        matrix.innerHTML = "";
        daftarHalamanPortal().forEach((page) => {
            const label = document.createElement("label");
            label.className = "settings-permission-option";
            label.innerHTML = `<input type="checkbox" value="${page}" ${allowed.has(page) ? "checked" : ""} ${isSuperAdmin ? "disabled" : ""}><span>${HALAMAN_LABEL[page] || page}</span>`;
            matrix.appendChild(label);
        });
        const saveButton = document.getElementById("btn-simpan-izin-role");
        saveButton.disabled = isSuperAdmin;
        saveButton.textContent = isSuperAdmin ? "Super Admin memiliki seluruh akses" : "Simpan Hak Akses";
    };

    renderRoleOptions();
    renderRolePermissions();
    roleSelect.addEventListener("change", renderRolePermissions);

    document.getElementById("btn-tambah-role").addEventListener("click", async () => {
        const input = document.getElementById("role-baru");
        const name = input.value.trim();
        if (!name) {
            tampilkanNotifikasi("Isi nama jabatan terlebih dahulu.", "error");
            return;
        }

        function setImagePreview(id, url) {
            const preview = document.getElementById(id);
            if (!preview || !url) return;
            preview.src = url;
            preview.classList.remove("hidden");
        }

        function formatBytes(bytes) {
            if (!Number.isFinite(Number(bytes)) || Number(bytes) <= 0) return "Belum ada data";
            return `${(Number(bytes) / 1024).toFixed(0)} KB`;
        }

        function escapeHtml(value) {
            return String(value ?? "").replace(/[&<>"']/g, (character) => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[character]);
        }
        if (Object.hasOwn(roles, name)) {
            tampilkanNotifikasi("Jabatan tersebut sudah tersedia.", "error");
            return;
        }
        roles[name] = ["dashboard"];
        try {
            await setDoc(accessRef, { roles, updated_at: new Date().toISOString(), updated_by: user.uid });
            aturIzinRole(roles);
            renderRoleOptions(name);
            renderRolePermissions();
            window.dispatchEvent(new Event("role-permissions-updated"));
            input.value = "";
            tampilkanNotifikasi("Jabatan dibuat. Atur halaman yang dapat diakses lalu simpan hak aksesnya.", "success");
        } catch (error) {
            delete roles[name];
            console.error(error);
            tampilkanNotifikasi("Gagal membuat jabatan baru.", "error");
        }
    });

    document.getElementById("form-izin-role").addEventListener("submit", async (event) => {
        event.preventDefault();
        const role = roleSelect.value;
        if (!role || role === "Super Admin") return;
        const selected = [...document.querySelectorAll("#matriks-izin-role input:checked")].map((input) => input.value);
        if (!selected.includes("dashboard")) selected.unshift("dashboard");
        roles[role] = selected;
        setTombolLoading("btn-simpan-izin-role", true, "Simpan Hak Akses");
        try {
            await setDoc(accessRef, { roles, updated_at: new Date().toISOString(), updated_by: user.uid });
            aturIzinRole(roles);
            window.dispatchEvent(new Event("role-permissions-updated"));
            tampilkanNotifikasi(`Hak akses jabatan ${role} berhasil disimpan. Perubahan berlaku pada login berikutnya.`, "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal menyimpan hak akses.", "error");
        } finally {
            setTombolLoading("btn-simpan-izin-role", false, "Simpan Hak Akses");
            renderRolePermissions();
        }
    });
}
