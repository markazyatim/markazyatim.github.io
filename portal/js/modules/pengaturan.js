import { auth, db } from "../config/firebase.js";
import { addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { aturIzinRole, DAFTAR_IZIN_MENU, daftarHalamanPortal } from "../auth/rbac.js?v=20261221-5";
import { setTombolLoading, tampilkanNotifikasi } from "../utils/ui.js?v=20261221-5";
import { pasangImporEkspor, pasangImporEksporDokumen } from "../utils/data-transfer.js?v=20261221-5";
import { CLOUD_NAME, UPLOAD_PRESET, downloadCloudinaryImage, uploadImageToCloudinary } from "../config/cloud.js";
import { sanitizeRichHtml } from "../../../js-public/rich-content.js";

const SYSTEM_ROLES = new Set([
    "Super Admin", "Tata Usaha", "Bendahara", "Pengasuh",
    "Musyrif", "Security", "Anak Asuh", "Ketua Yayasan"
]);
let pengaturanUnsubs = [];

const HALAMAN_LABEL = {
    dashboard: "Dasbor utama",
    sdm: "Data pegawai",
    anak: "Buku induk anak",
    keuangan: "Keuangan & donasi",
    tahfidz: "Jurnal tahfidz",
    asrama: "Pantauan asrama",
    inventaris: "Inventaris asrama",
    presensi: "Presensi pegawai",
    email: "Email internal",
    "profil-pegawai": "Profil saya",
    mikro: "Operasional harian",
    "portal-anak": "Portal anak asuh",
    kegiatan: "Kegiatan & Asrama Putri",
    "konten-publik": "Konten Publik"
};

function escapePublicContent(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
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

function setImagePreview(id, url) {
    const preview = document.getElementById(id);
    if (!preview) return;
    if (url) {
        preview.src = url;
        preview.classList.remove("hidden");
    } else {
        preview.removeAttribute("src");
        preview.classList.add("hidden");
    }
}

function formatBytes(bytes) {
    if (!Number.isFinite(Number(bytes)) || Number(bytes) <= 0) return "Belum ada data";
    return `${(Number(bytes) / 1024).toFixed(0)} KB`;
}

async function migrateLegacyPublicRecords(website, userId) {
    if (website.multi_content_migrated) return 0;
    const [accounts, businesses] = await Promise.all([
        getDocs(collection(db, "rekening_yayasan")),
        getDocs(collection(db, "unit_usaha"))
    ]);
    const batch = writeBatch(db);
    const legacyAccount = {
        nama_bank: String(website.nama_bank || "").trim(),
        nomor_rekening: String(website.nomor_rekening || "").trim(),
        pemilik_rekening: String(website.pemilik_rekening || "").trim()
    };
    const legacyBusiness = {
        nama: String(website.unit_usaha_nama || "").trim(),
        deskripsi: String(website.unit_usaha_deskripsi || "").trim(),
        url: String(website.unit_usaha_url || "").trim(),
        telepon: String(website.unit_usaha_telepon || "").trim()
    };
    const accountExists = accounts.docs.some((item) =>
        String(item.data().nomor_rekening || "") === legacyAccount.nomor_rekening
        && legacyAccount.nomor_rekening
    );
    const businessExists = businesses.docs.some((item) =>
        String(item.data().nama || "").trim() === legacyBusiness.nama && legacyBusiness.nama
    );

    let migratedRecords = 0;
    if (!accountExists && Object.values(legacyAccount).some(Boolean)) {
        batch.set(doc(collection(db, "rekening_yayasan")), {
            ...legacyAccount,
            created_at: new Date().toISOString(),
            created_by: userId,
            migrated_from: "pengaturan/website"
        });
        migratedRecords += 1;
    }
    if (!businessExists && Object.values(legacyBusiness).some(Boolean)) {
        batch.set(doc(collection(db, "unit_usaha")), {
            ...legacyBusiness,
            created_at: new Date().toISOString(),
            created_by: userId,
            migrated_from: "pengaturan/website"
        });
        migratedRecords += 1;
    }
    batch.set(doc(db, "pengaturan", "website"), {
        multi_content_migrated: true,
        nama_bank: "",
        nomor_rekening: "",
        pemilik_rekening: "",
        unit_usaha_nama: "",
        unit_usaha_deskripsi: "",
        unit_usaha_url: "",
        unit_usaha_telepon: ""
    }, { merge: true });
    await batch.commit();
    return migratedRecords;
}

function bindPublicCollection({ form, list, collectionName, user, imageContext, imageFields, editorId, category }) {
    let records = [];
    let editingRecord = null;
    const editor = editorId ? document.getElementById(editorId) : null;
    const imageInput = imageFields ? form.querySelector('input[type="file"]') : null;
    const saveButton = form.querySelector('button[type="submit"]');
    const saveLabel = saveButton.dataset.saveLabel || saveButton.textContent.trim();
    const cancelButton = form.querySelector("[data-cancel-edit]");
    let previewEl = null;
    if (imageInput) {
        previewEl = document.createElement("img");
        previewEl.className = "settings-image-preview hidden";
        previewEl.alt = "Pratinjau gambar tersimpan";
        imageInput.parentElement?.appendChild(previewEl);
    }
    const setFormPreview = (url) => {
        if (!previewEl) return;
        if (/^https:\/\//i.test(String(url || ""))) {
            previewEl.src = url;
            previewEl.classList.remove("hidden");
        } else {
            previewEl.removeAttribute("src");
            previewEl.classList.add("hidden");
        }
    };

    function resetForm() {
        form.reset();
        if (editor) editor.innerHTML = "";
        const dateInput = form.querySelector('input[type="date"]');
        if (dateInput) dateInput.value = new Date().toLocaleDateString("sv-SE");
        editingRecord = null;
        setFormPreview("");
        saveButton.textContent = saveLabel;
        cancelButton.classList.add("hidden");
    }

    function render() {
        if (!records.length) {
            list.innerHTML = '<p class="text-muted">Belum ada data.</p>';
            return;
        }
        list.innerHTML = records.map((record) => {
            const title = record.judul || record.nama || record.nama_bank || "Data";
            const detail = collectionName === "rekening_yayasan"
                ? `${record.nomor_rekening || ""}${record.pemilik_rekening ? ` · a.n. ${record.pemilik_rekening}` : ""}`
                : record.jabatan || record.keterangan || record.ringkasan
                    || record.deskripsi || record.nomor_rekening || "";
            const imageUrl = record.foto_url || record.image_url || "";
            const status = record.dipublikasikan === false ? "Draf" : "Terbit";
            return `
                <article class="content-record">
                    ${/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(imageUrl) ? `<img src="${escapePublicContent(imageUrl)}" alt="" loading="lazy">` : ""}
                    <div class="content-record-copy">
                        <strong>${escapePublicContent(title)}</strong>
                        <span>${escapePublicContent(detail)}</span>
                        ${record.tanggal ? `<small>${escapePublicContent(record.tanggal)} · ${status}</small>` : ""}
                    </div>
                    <div class="content-record-actions">
                        <button type="button" class="btn-secondary" data-edit-record="${escapePublicContent(record.id)}">Edit</button>
                        <button type="button" class="btn-secondary text-danger" data-delete-record="${escapePublicContent(record.id)}">Hapus</button>
                    </div>
                </article>
            `;
        }).join("");
    }

    function startEdit(record) {
        editingRecord = record;
        [...form.elements].forEach((input) => {
            if (!input.name || input.type === "file") return;
            if (input.type === "checkbox") input.checked = Boolean(record[input.name]);
            else if (collectionName === "program" && input.name === "judul") input.value = record.judul || record.nama || "";
            else if (collectionName === "program" && input.name === "ringkasan") input.value = record.ringkasan || record.deskripsi || "";
            else if (input.type === "date") input.value = record[input.name] || new Date().toLocaleDateString("sv-SE");
            else input.value = record[input.name] ?? "";
        });
        if (editor) editor.innerHTML = sanitizeRichHtml(record.isi || record.deskripsi || "");
        if (imageFields) setFormPreview(record[imageFields.url] || "");
        saveButton.textContent = "Simpan Perubahan";
        cancelButton.classList.remove("hidden");
        form.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const editorHtml = editor ? sanitizeRichHtml(editor.innerHTML) : "";
        const editorText = editor ? editor.textContent.trim() : "";
        if (editor && !editorText) {
            tampilkanNotifikasi("Isi artikel tidak boleh kosong.", "error");
            editor.focus();
            return;
        }

        const values = Object.fromEntries(new FormData(form).entries());
        if (editor) values.isi = editorHtml;
        if (category) values.kategori = category;
        if (collectionName === "program") {
            values.nama = String(values.judul || "").trim();
            values.deskripsi = String(values.ringkasan || "").trim();
        }
        if (form.querySelector('[name="dipublikasikan"]')) {
            values.dipublikasikan = form.querySelector('[name="dipublikasikan"]').checked;
        }
        Object.keys(values).forEach((key) => {
            if (typeof values[key] === "string") values[key] = values[key].trim();
        });
        if (values.url) {
            try {
                if (new URL(values.url).protocol !== "https:") throw new Error();
            } catch {
                tampilkanNotifikasi("Situs unit usaha harus menggunakan tautan HTTPS yang valid.", "error");
                return;
            }
        }

        saveButton.disabled = true;
        saveButton.textContent = "Menyimpan...";
        try {
            if (imageFields) {
                const file = imageInput.files[0];
                if (file) {
                    const media = await uploadImageToCloudinary(file, imageContext);
                    values[imageFields.url] = media.url;
                    values[imageFields.mediaId] = media.id;
                    values[imageFields.publicId] = media.public_id;
                } else if (editingRecord) {
                    values[imageFields.url] = editingRecord[imageFields.url] || "";
                    values[imageFields.mediaId] = editingRecord[imageFields.mediaId] || "";
                    values[imageFields.publicId] = editingRecord[imageFields.publicId] || "";
                } else {
                    values[imageFields.url] = "";
                    values[imageFields.mediaId] = "";
                    values[imageFields.publicId] = "";
                }
            }

            const now = new Date().toISOString();
            const record = {
                ...values,
                created_at: editingRecord?.created_at || now,
                created_by: editingRecord?.created_by || user.uid,
                updated_at: now,
                updated_by: user.uid
            };
            if (editingRecord) {
                await updateDoc(doc(db, collectionName, editingRecord.id), record);
                tampilkanNotifikasi("Konten berhasil diperbarui.", "success");
            } else {
                await addDoc(collection(db, collectionName), record);
                tampilkanNotifikasi("Konten berhasil ditambahkan.", "success");
            }
            resetForm();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan konten.", "error");
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = editingRecord ? "Simpan Perubahan" : saveLabel;
        }
    });

    cancelButton.addEventListener("click", resetForm);
    list.addEventListener("click", async (event) => {
        const editButton = event.target.closest("[data-edit-record]");
        const deleteButton = event.target.closest("[data-delete-record]");
        if (editButton) {
            const record = records.find((item) => item.id === editButton.dataset.editRecord);
            if (record) startEdit(record);
            return;
        }
        if (!deleteButton) return;
        const record = records.find((item) => item.id === deleteButton.dataset.deleteRecord);
        if (!record || !window.confirm(`Hapus "${record.judul || record.nama || record.nama_bank || "data"}"?`)) return;
        deleteButton.disabled = true;
        try {
            await deleteDoc(doc(db, collectionName, record.id));
            if (editingRecord?.id === record.id) resetForm();
            tampilkanNotifikasi("Konten berhasil dihapus.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal menghapus konten.", "error");
        } finally {
            deleteButton.disabled = false;
        }
    });

    return onSnapshot(collection(db, collectionName), (snapshot) => {
        records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
            .sort((first, second) => String(second.tanggal || second.updated_at || second.created_at || "")
                .localeCompare(String(first.tanggal || first.updated_at || first.created_at || "")));
        render();
    }, (error) => {
        console.error(error);
        list.innerHTML = '<p class="text-danger">Gagal memuat data. Periksa izin dan koneksi Firebase.</p>';
        tampilkanNotifikasi(`Gagal memuat koleksi ${collectionName}.`, "error");
    });
}

function setupRichEditors(root) {
    root.querySelectorAll("[data-editor-toolbar]").forEach((toolbar) => {
        const editor = document.getElementById(toolbar.dataset.editorToolbar);
        toolbar.addEventListener("mousedown", (event) => {
            if (event.target.closest("button")) event.preventDefault();
        });
        toolbar.addEventListener("click", (event) => {
            const button = event.target.closest("[data-rich-command]");
            if (!button || !editor) return;
            const command = button.dataset.richCommand;
            editor.focus();
            if (command === "createLink") {
                const href = window.prompt("Masukkan tautan HTTPS atau email:");
                if (!href) return;
                try {
                    const url = new URL(href);
                    if (url.protocol !== "https:" && url.protocol !== "mailto:") throw new Error();
                } catch {
                    tampilkanNotifikasi("Tautan harus menggunakan HTTPS atau mailto.", "error");
                    return;
                }
                document.execCommand(command, false, href);
            } else {
                document.execCommand(command, false, button.dataset.richValue || null);
            }
        });
    });
}

export async function initPengaturan() {
    pengaturanUnsubs.forEach((unsub) => { try { unsub?.(); } catch {} });
    pengaturanUnsubs = [];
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
                        <div class="form-group"><label for="presensi-latitude">Latitude kantor</label><input id="presensi-latitude" type="number" step="any" placeholder="Misal: 2.9845"></div>
                        <div class="form-group"><label for="presensi-longitude">Longitude kantor</label><input id="presensi-longitude" type="number" step="any" placeholder="Misal: 99.6158"></div>
                        <div class="form-group"><label for="presensi-radius">Radius maksimal (meter)</label><input id="presensi-radius" type="number" min="1" max="10000" placeholder="Misal: 100"></div>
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
                    <div class="form-group"><label for="website-deskripsi">Deskripsi beranda</label><textarea id="website-deskripsi" name="deskripsi_beranda" rows="3" required></textarea></div>
                    <p class="settings-help">Statistik anak dan asrama dihitung dari Buku Induk. Donatur aktif dihitung dari donasi disetujui dalam 90 hari terakhir. Sinkronisasi berlangsung selama sesi Super Admin aktif dan dilanjutkan saat login berikutnya.</p>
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
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">DATA PENGURUS</p><h3>Pengurus yayasan</h3></div><i class="fas fa-users"></i></div>
                <form id="form-konten-pengurus">
                    <div class="form-group"><label for="pengurus-nama">Nama</label><input id="pengurus-nama" name="nama" required></div>
                    <div class="form-group"><label for="pengurus-jabatan">Jabatan</label><input id="pengurus-jabatan" name="jabatan" required></div>
                    <div class="form-group"><label for="pengurus-gambar">Foto (opsional)</label><input id="pengurus-gambar" type="file" accept="image/*"><small>Gambar otomatis dikompres sebelum upload.</small></div>
                    <div class="content-form-actions"><button type="submit" class="btn-primary" data-save-label="Simpan Pengurus">Simpan Pengurus</button><button type="button" class="btn-secondary hidden" data-cancel-edit>Batalkan edit</button></div>
                </form>
                <div id="daftar-pengurus-admin" class="content-record-list"></div>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">DOKUMEN PUBLIK</p><h3>Legalitas yayasan</h3></div><i class="fas fa-file-shield"></i></div>
                <form id="form-konten-legalitas">
                    <div class="form-group"><label for="legalitas-nama">Nama dokumen</label><input id="legalitas-nama" name="nama" required></div>
                    <div class="form-group"><label for="legalitas-keterangan">Nomor / keterangan</label><input id="legalitas-keterangan" name="keterangan" required></div>
                    <div class="form-group"><label for="legalitas-gambar">Scan gambar (opsional)</label><input id="legalitas-gambar" type="file" accept="image/*"></div>
                    <div class="content-form-actions"><button type="submit" class="btn-primary" data-save-label="Simpan Dokumen">Simpan Dokumen</button><button type="button" class="btn-secondary hidden" data-cancel-edit>Batalkan edit</button></div>
                </form>
                <div id="daftar-legalitas-admin" class="content-record-list"></div>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">DONASI</p><h3>Rekening yayasan</h3></div><i class="fas fa-building-columns"></i></div>
                <form id="form-konten-rekening">
                    <div class="form-group"><label for="rekening-bank">Nama bank</label><input id="rekening-bank" name="nama_bank" required></div>
                    <div class="form-group"><label for="rekening-nomor">Nomor rekening</label><input id="rekening-nomor" name="nomor_rekening" required></div>
                    <div class="form-group"><label for="rekening-pemilik">Nama pemilik rekening</label><input id="rekening-pemilik" name="pemilik_rekening" required></div>
                    <div class="content-form-actions"><button type="submit" class="btn-primary" data-save-label="Simpan Rekening">Simpan Rekening</button><button type="button" class="btn-secondary hidden" data-cancel-edit>Batalkan edit</button></div>
                </form>
                <div id="daftar-rekening-admin" class="content-record-list"></div>
            </section>

            <section class="card settings-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">UNIT USAHA</p><h3>Daftar unit usaha</h3></div><i class="fas fa-store"></i></div>
                <form id="form-konten-unit-usaha">
                    <div class="form-group"><label for="unit-usaha-nama">Nama unit usaha</label><input id="unit-usaha-nama" name="nama" required></div>
                    <div class="form-group"><label for="unit-usaha-deskripsi">Deskripsi</label><textarea id="unit-usaha-deskripsi" name="deskripsi" rows="3" required></textarea></div>
                    <div class="form-group"><label for="unit-usaha-url">Situs (opsional, HTTPS)</label><input id="unit-usaha-url" name="url" type="url" placeholder="https://"></div>
                    <div class="form-group"><label for="unit-usaha-telepon">Telepon / WhatsApp (opsional)</label><input id="unit-usaha-telepon" name="telepon" type="tel"></div>
                    <div class="content-form-actions"><button type="submit" class="btn-primary" data-save-label="Simpan Unit Usaha">Simpan Unit Usaha</button><button type="button" class="btn-secondary hidden" data-cancel-edit>Batalkan edit</button></div>
                </form>
                <div id="daftar-unit-usaha-admin" class="content-record-list"></div>
            </section>

            <section class="card settings-card blog-admin-card" data-public-content>
                <div class="settings-title"><div><p class="settings-eyebrow">BLOG PUBLIK</p><h3>Program dan berita</h3></div><i class="fas fa-newspaper"></i></div>
                <p class="settings-help">Buat posting bertanggal, simpan sebagai draf, lalu terbitkan kapan saja. Isi mendukung format artikel, daftar, dan tautan.</p>
                <div class="blog-admin-columns">
                    <section>
                        <h4>Posting Program</h4>
                        <form id="form-konten-program">
                            <div class="form-group"><label for="program-nama">Judul</label><input id="program-nama" name="judul" required></div>
                            <div class="form-group"><label for="program-tanggal">Tanggal artikel</label><input id="program-tanggal" name="tanggal" type="date" required></div>
                            <div class="form-group"><label for="program-ringkasan">Ringkasan</label><textarea id="program-ringkasan" name="ringkasan" rows="3" required></textarea></div>
                            <div class="form-group"><label>Isi artikel</label><div class="rich-editor-toolbar" data-editor-toolbar="program-isi"><button type="button" data-rich-command="bold"><strong>B</strong></button><button type="button" data-rich-command="italic"><em>I</em></button><button type="button" data-rich-command="insertUnorderedList">Daftar</button><button type="button" data-rich-command="insertOrderedList">Nomor</button><button type="button" data-rich-command="formatBlock" data-rich-value="h2">Subjudul</button><button type="button" data-rich-command="formatBlock" data-rich-value="blockquote">Kutipan</button><button type="button" data-rich-command="createLink">Tautan</button></div><div id="program-isi" class="rich-editor" contenteditable="true" role="textbox" aria-multiline="true"></div></div>
                            <div class="form-group"><label for="program-gambar">Gambar sampul (opsional)</label><input id="program-gambar" type="file" accept="image/*"></div>
                            <label class="presensi-switch"><span><strong>Terbitkan sekarang</strong><small>Jika tidak dicentang, posting disimpan sebagai draf.</small></span><input id="program-dipublikasikan" name="dipublikasikan" type="checkbox"></label>
                            <div class="content-form-actions"><button type="submit" class="btn-primary" data-save-label="Simpan Program">Simpan Program</button><button type="button" class="btn-secondary hidden" data-cancel-edit>Batalkan edit</button></div>
                        </form>
                        <div id="daftar-program-admin" class="content-record-list"></div>
                    </section>
                    <section>
                        <h4>Posting Berita</h4>
                        <form id="form-konten-berita">
                            <div class="form-group"><label for="berita-judul">Judul</label><input id="berita-judul" name="judul" required></div>
                            <div class="form-group"><label for="berita-tanggal">Tanggal artikel</label><input id="berita-tanggal" name="tanggal" type="date" required></div>
                            <div class="form-group"><label for="berita-ringkasan">Ringkasan</label><textarea id="berita-ringkasan" name="ringkasan" rows="3" required></textarea></div>
                            <div class="form-group"><label>Isi artikel</label><div class="rich-editor-toolbar" data-editor-toolbar="berita-isi"><button type="button" data-rich-command="bold"><strong>B</strong></button><button type="button" data-rich-command="italic"><em>I</em></button><button type="button" data-rich-command="insertUnorderedList">Daftar</button><button type="button" data-rich-command="insertOrderedList">Nomor</button><button type="button" data-rich-command="formatBlock" data-rich-value="h2">Subjudul</button><button type="button" data-rich-command="formatBlock" data-rich-value="blockquote">Kutipan</button><button type="button" data-rich-command="createLink">Tautan</button></div><div id="berita-isi" class="rich-editor" contenteditable="true" role="textbox" aria-multiline="true"></div></div>
                            <div class="form-group"><label for="berita-gambar">Gambar sampul (opsional)</label><input id="berita-gambar" type="file" accept="image/*"></div>
                            <label class="presensi-switch"><span><strong>Terbitkan sekarang</strong><small>Jika tidak dicentang, posting disimpan sebagai draf.</small></span><input id="berita-dipublikasikan" name="dipublikasikan" type="checkbox"></label>
                            <div class="content-form-actions"><button type="submit" class="btn-primary" data-save-label="Simpan Berita">Simpan Berita</button><button type="button" class="btn-secondary hidden" data-cancel-edit>Batalkan edit</button></div>
                        </form>
                        <div id="daftar-berita-admin" class="content-record-list"></div>
                    </section>
                </div>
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
                <div class="settings-role-picker-row">
                    <div class="form-group"><label for="pilih-role">Jabatan yang diatur</label><select id="pilih-role"></select></div>
                    <button type="button" class="btn-secondary text-danger hidden" id="btn-hapus-role"><i class="fas fa-trash"></i> Hapus Jabatan Kustom</button>
                </div>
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
            <div><p class="settings-eyebrow">WEBSITE YAYASAN</p><h2>Konten Publik</h2><p class="text-muted">Kelola profil, banyak pengurus, legalitas, rekening, unit usaha, serta artikel Program dan Berita.</p></div>
            <i class="fas fa-globe"></i>
        </div>
        <div class="settings-sections"></div>
    `;
    const publicSections = publicContentView.querySelector(".settings-sections");
    view.querySelectorAll("[data-public-content]").forEach((section) => publicSections.appendChild(section));
    setupRichEditors(publicContentView);
    pasangImporEksporDokumen({
        root: document.getElementById("form-pengaturan-presensi").closest(".settings-card"),
        beforeSelector: "#form-pengaturan-presensi",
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
        root: document.getElementById("form-pengaturan-website").closest(".settings-card"),
        beforeSelector: "#form-pengaturan-website",
        documentPath: ["pengaturan", "website"],
        fields: ["nama_yayasan", "tagline", "alamat", "telepon", "deskripsi_beranda", "qris_url", "qris_media_id", "qris_public_id", "banner_url", "banner_media_id", "banner_public_id"],
        fileName: "pengaturan-website",
        onImported: (values) => {
            website = { ...website, ...values };
            const websiteForm = document.getElementById("form-pengaturan-website");
            Object.entries(values).forEach(([key, value]) => {
                const input = websiteForm?.querySelector(`[name="${CSS.escape(key)}"]`);
                if (input && input.type !== "file") input.value = value ?? "";
            });
            setImagePreview("website-qris-preview", website.qris_url || "");
            setImagePreview("website-banner-preview", website.banner_url || "");
        }
    });
    pasangImporEksporDokumen({
        root: document.getElementById("form-konten-profil").closest(".settings-card"),
        beforeSelector: "#form-konten-profil",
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
            fileName: "pengurus-yayasan",
            formSelector: "#form-konten-pengurus",
            label: "Data pengurus"
        },
        {
            collectionName: "legalitas_yayasan",
            fields: ["nama", "keterangan", "image_url", "image_media_id", "image_public_id"],
            required: ["nama", "keterangan"],
            fileName: "legalitas-yayasan",
            formSelector: "#form-konten-legalitas",
            label: "Dokumen legalitas"
        },
        {
            collectionName: "rekening_yayasan",
            fields: ["nama_bank", "nomor_rekening", "pemilik_rekening"],
            required: ["nama_bank", "nomor_rekening", "pemilik_rekening"],
            fileName: "rekening-yayasan",
            formSelector: "#form-konten-rekening",
            label: "Rekening yayasan"
        },
        {
            collectionName: "unit_usaha",
            fields: ["nama", "deskripsi", "url", "telepon"],
            required: ["nama", "deskripsi"],
            fileName: "unit-usaha",
            formSelector: "#form-konten-unit-usaha",
            label: "Unit usaha"
        },
        {
            collectionName: "program",
            fields: ["judul", "nama", "ringkasan", "deskripsi", "isi", "tanggal", "kategori", "image_url", "image_media_id", "image_public_id", "dipublikasikan"],
            required: ["judul", "ringkasan", "isi", "tanggal"],
            dateFields: ["tanggal"],
            booleanFields: ["dipublikasikan"],
            fileName: "program-yayasan",
            formSelector: "#form-konten-program",
            label: "Posting program"
        },
        {
            collectionName: "berita",
            fields: ["judul", "ringkasan", "isi", "tanggal", "kategori", "image_url", "image_media_id", "image_public_id", "dipublikasikan"],
            required: ["judul", "ringkasan", "isi", "tanggal"],
            dateFields: ["tanggal"],
            booleanFields: ["dipublikasikan"],
            fileName: "berita-yayasan",
            formSelector: "#form-konten-berita",
            label: "Posting berita"
        }
    ].forEach(({ formSelector, ...transfer }) => {
        const form = publicContentView.querySelector(formSelector);
        pasangImporEkspor({
            root: form.closest(".settings-card"),
            beforeSelector: formSelector,
            ...transfer
        });
    });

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
        if (!website.multi_content_migrated) {
            try {
                const migratedRecords = await migrateLegacyPublicRecords(website, user.uid);
                if (migratedRecords) {
                    tampilkanNotifikasi("Data rekening/unit usaha lama dipindahkan ke daftar multi-entri.", "success");
                }
                website = {
                    ...website,
                    multi_content_migrated: true,
                    nama_bank: "",
                    nomor_rekening: "",
                    pemilik_rekening: "",
                    unit_usaha_nama: "",
                    unit_usaha_deskripsi: "",
                    unit_usaha_url: "",
                    unit_usaha_telepon: ""
                };
            } catch (error) {
                console.error("Migrasi konten publik lama gagal:", error);
                tampilkanNotifikasi("Gagal memindahkan rekening/unit usaha lama. Data lama tetap dipertahankan; periksa aturan Firestore.", "error");
            }
        }
        const websiteFormEl = document.getElementById("form-pengaturan-website");
        Object.entries(website).forEach(([key, value]) => {
            const input = websiteFormEl?.querySelector(`[name="${CSS.escape(key)}"]`);
            if (input && input.type !== "file") input.value = value ?? "";
        });
        setImagePreview("website-qris-preview", website.qris_url || "");
        setImagePreview("website-banner-preview", website.banner_url || "");
        if (profileSnapshot.exists()) {
            const profile = profileSnapshot.data();
            document.getElementById("profil-sejarah").value = profile.sejarah || "";
            document.getElementById("profil-visi").value = profile.visi || "";
            document.getElementById("profil-misi").value = profile.misi || "";
        }
        roles = accessSnapshot.exists() && accessSnapshot.data().roles
            ? accessSnapshot.data().roles
            : { ...DAFTAR_IZIN_MENU };
        if (!Array.isArray(roles["Ketua Yayasan"])) roles["Ketua Yayasan"] = ["dashboard", "kegiatan"];
        roles["Super Admin"] = [...daftarHalamanPortal(), "pengaturan", "konten-publik"];
        aturIzinRole(roles);
    } catch (error) {
        console.error(error);
        tampilkanNotifikasi("Gagal memuat semua pengaturan. Periksa koneksi dan hak akses Firebase.", "error");
        return;
    }

    const today = new Date().toLocaleDateString("sv-SE");
    ["program-tanggal", "berita-tanggal"].forEach((id) => {
        const input = document.getElementById(id);
        if (!input.value) input.value = today;
    });
    [
        {
            form: "#form-konten-pengurus",
            list: "#daftar-pengurus-admin",
            collectionName: "pengurus_yayasan",
            imageContext: "pengurus",
            imageFields: { url: "foto_url", mediaId: "foto_media_id", publicId: "foto_public_id" }
        },
        {
            form: "#form-konten-legalitas",
            list: "#daftar-legalitas-admin",
            collectionName: "legalitas_yayasan",
            imageContext: "legalitas",
            imageFields: { url: "image_url", mediaId: "image_media_id", publicId: "image_public_id" }
        },
        {
            form: "#form-konten-rekening",
            list: "#daftar-rekening-admin",
            collectionName: "rekening_yayasan"
        },
        {
            form: "#form-konten-unit-usaha",
            list: "#daftar-unit-usaha-admin",
            collectionName: "unit_usaha"
        },
        {
            form: "#form-konten-program",
            list: "#daftar-program-admin",
            collectionName: "program",
            editorId: "program-isi",
            category: "Program",
            imageContext: "program",
            imageFields: { url: "image_url", mediaId: "image_media_id", publicId: "image_public_id" }
        },
        {
            form: "#form-konten-berita",
            list: "#daftar-berita-admin",
            collectionName: "berita",
            editorId: "berita-isi",
            category: "Berita",
            imageContext: "berita",
            imageFields: { url: "image_url", mediaId: "image_media_id", publicId: "image_public_id" }
        }
    ].forEach((config) => {
        pengaturanUnsubs.push(bindPublicCollection({
            ...config,
            form: publicContentView.querySelector(config.form),
            list: publicContentView.querySelector(config.list),
            user
        }));
    });

    const gpsCheckbox = document.getElementById("presensi-gps-aktif");
    const radiusInput = document.getElementById("presensi-radius");
    const syncRadiusRequired = () => {
        radiusInput.required = Boolean(gpsCheckbox.checked);
    };
    gpsCheckbox.addEventListener("change", syncRadiusRequired);
    syncRadiusRequired();

    document.getElementById("form-pengaturan-presensi").addEventListener("submit", async (event) => {
        event.preventDefault();
        const gpsAktif = gpsCheckbox.checked;
        const latitudeValue = document.getElementById("presensi-latitude").value;
        const longitudeValue = document.getElementById("presensi-longitude").value;
        const radiusRaw = radiusInput.value;
        const latitude = latitudeValue === "" ? null : Number(latitudeValue);
        const longitude = longitudeValue === "" ? null : Number(longitudeValue);
        const radius = radiusRaw === "" ? null : Number(radiusRaw);
        if (gpsAktif && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
            tampilkanNotifikasi("Masukkan latitude antara -90 hingga 90 dan longitude antara -180 hingga 180.", "error");
            return;
        }
        if ((gpsAktif || radius !== null) && (!Number.isFinite(radius) || radius < 1 || radius > 10000)) {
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
            await setDoc(websiteRef, {
                ...values,
                statistik_anak: deleteField(),
                statistik_asrama: deleteField(),
                statistik_donatur: deleteField(),
                updated_at: new Date().toISOString(),
                updated_by: user.uid
            }, { merge: true });
            website = { ...website, ...values };
            delete website.statistik_anak;
            delete website.statistik_asrama;
            delete website.statistik_donatur;
            setImagePreview("website-qris-preview", values.qris_url || "");
            setImagePreview("website-banner-preview", values.banner_url || "");
            document.getElementById("website-qris-clear").checked = false;
            document.getElementById("website-banner-clear").checked = false;
            document.getElementById("website-qris-file").value = "";
            document.getElementById("website-banner-file").value = "";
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
    pengaturanUnsubs.push(onSnapshot(collection(db, "cloudinary_media"), renderImageHistory, (error) => {
        console.error(error);
        document.getElementById("cloudinary-media-history").innerHTML = '<p class="text-danger">Gagal memuat histori gambar.</p>';
        tampilkanNotifikasi("Gagal memuat histori gambar. Periksa izin akses Firebase.", "error");
    }));
    const roleSelect = document.getElementById("pilih-role");
    const deleteRoleButton = document.getElementById("btn-hapus-role");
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
        const isCustomRole = Boolean(selectedRole) && !SYSTEM_ROLES.has(selectedRole);
        deleteRoleButton?.classList.toggle("hidden", !isCustomRole);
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

    deleteRoleButton?.addEventListener("click", async () => {
        const role = roleSelect.value;
        if (!role || SYSTEM_ROLES.has(role)) return;
        if (!window.confirm(`Hapus jabatan kustom "${role}"? Pastikan tidak ada pegawai aktif yang masih memegang jabatan ini.`)) return;
        deleteRoleButton.disabled = true;
        const backup = roles[role];
        delete roles[role];
        try {
            await setDoc(accessRef, { roles, updated_at: new Date().toISOString(), updated_by: user.uid });
            aturIzinRole(roles);
            renderRoleOptions("Super Admin");
            renderRolePermissions();
            window.dispatchEvent(new Event("role-permissions-updated"));
            tampilkanNotifikasi(`Jabatan "${role}" berhasil dihapus.`, "success");
        } catch (error) {
            roles[role] = backup;
            console.error(error);
            tampilkanNotifikasi("Gagal menghapus jabatan kustom.", "error");
        } finally {
            deleteRoleButton.disabled = false;
        }
    });

    document.getElementById("btn-tambah-role").addEventListener("click", async () => {
        const input = document.getElementById("role-baru");
        const name = input.value.trim();
        if (!name) {
            tampilkanNotifikasi("Isi nama jabatan terlebih dahulu.", "error");
            return;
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
