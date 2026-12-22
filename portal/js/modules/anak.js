// portal/js/modules/anak.js

import { auth, createIsolatedAuthApp, db } from '../config/firebase.js';
import {
    collection, addDoc, getDocs, onSnapshot, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import {
    createUserWithEmailAndPassword, deleteUser, getAuth, inMemoryPersistence,
    setPersistence, signOut
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { deleteApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading, setupSlideDrawer, wireSubTabs } from '../utils/ui.js?v=20261221-5';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261221-5';
import { uploadImageToCloudinary } from '../config/cloud.js';
import { getSelectedChildRadio, renderChildRadioPicker } from '../utils/child-picker.js?v=20261221-5';
import { updatePublicStatisticsFromChildren, updatePublicStatisticsFromDorms } from '../utils/public-statistics.js?v=20261222-2';
import { mountMasterAsramaPanel } from '../utils/asrama-manager.js?v=20261222-2';
import {
    extractMusyrifOptions,
    getSelectableAsrama,
    isAsramaAktif,
    normalizeMasterKey
} from '../utils/master-data.mjs?v=20261222-2';

const FIELD_LABELS = {
    nama: "Nama Anak",
    nama_panggilan: "Nama Panggilan",
    username: "Username",
    email: "Email akun anak",
    nik: "NIK",
    kk: "KK",
    tempat_lahir: "Tempat Lahir",
    tanggal_lahir: "Tanggal Lahir",
    jenis_kelamin: "Jenis Kelamin",
    ayah: "Ayah",
    ibu: "Ibu",
    job_ayah: "Job Ayah",
    job_ibu: "Job Ibu",
    hp_ayah: "HP Ayah",
    hp_ibu: "HP Ibu",
    tanggal_masuk: "Tanggal Masuk",
    anak_ke: "Anak ke",
    jumlah_saudara: "Jlh Saudara",
    status: "Status",
    asrama: "Asrama",
    musyrif: "Musyrif",
    riwayat_medis: "Riwayat Medis"
};
const CHILD_FIELDS = Object.keys(FIELD_LABELS);
let unsubscribeChildrenSnapshot;
let unsubscribePrestasiSnapshot;
let unsubscribeMusyrifPegawai;
let unsubscribeMusyrifDirectory;
let cleanupMasterAsramaAnak;
let activeAnakTab = "data-anak";

function ensureSelectValue(selectEl, value) {
    if (!selectEl) return;
    const text = String(value ?? "").trim();
    if (!text) {
        selectEl.value = "";
        return;
    }
    const exists = [...selectEl.options].some((opt) => opt.value === text);
    if (!exists) {
        const opt = document.createElement("option");
        opt.value = text;
        opt.textContent = `${text} (nilai tersimpan)`;
        opt.dataset.legacyOption = "1";
        selectEl.appendChild(opt);
    }
    selectEl.value = text;
}

export async function initAnak() {
    console.log("Modul Anak Dimuat");
    unsubscribeChildrenSnapshot?.();
    unsubscribePrestasiSnapshot?.();
    unsubscribeMusyrifPegawai?.();
    unsubscribeMusyrifDirectory?.();
    cleanupMasterAsramaAnak?.();
    const currentProfile = auth.currentUser
        ? await getDoc(doc(db, "pegawai", auth.currentUser.uid))
        : null;
    const childPickerContext = {
        uid: auth.currentUser?.uid || "",
        employee: currentProfile?.exists() ? currentProfile.data() : {}
    };
    const empData = childPickerContext.employee || {};
    const empRoles = Array.isArray(empData.roles) ? empData.roles : [empData.role].filter(Boolean);
    const canProvisionChildAccounts = currentProfile?.exists() && empRoles.includes("Super Admin");
    const canReadSdm = canProvisionChildAccounts
        || document.querySelector('.nav-link[href="#sdm"]')?.parentElement?.style.display !== "none";

    const tabelAnak = document.getElementById("tabel-anak");
    const viewAnak = document.getElementById("view-anak");

    // 1. SUB-TABS & WRAPPER PANEL (Data Anak vs Prestasi Anak)
    if (!document.getElementById("anak-subtabs")) {
        const headerEl = viewAnak.querySelector(".flex-between");
        const tableCard = tabelAnak.closest(".card");
        const tabsBar = document.createElement("div");
        tabsBar.id = "anak-subtabs";
        tabsBar.className = "subtabs";
        tabsBar.setAttribute("role", "tablist");
        tabsBar.innerHTML = `
            <button type="button" class="subtab-btn is-active" data-subtab-target="data-anak" role="tab"><i class="fas fa-child-reaching"></i> Data Anak <span id="anak-total-badge" class="subtab-badge hidden">0</span></button>
            <button type="button" class="subtab-btn" data-subtab-target="prestasi-anak" role="tab"><i class="fas fa-trophy"></i> Prestasi Anak <span id="prestasi-total-badge" class="subtab-badge hidden">0</span></button>
            <button type="button" class="subtab-btn" data-subtab-target="master-asrama" role="tab"><i class="fas fa-building"></i> Master Asrama <span id="anak-asrama-tab-badge" class="subtab-badge hidden">0</span></button>
        `;
        const dataPanel = document.createElement("div");
        dataPanel.id = "anak-panel-data";
        dataPanel.dataset.subtabPanel = "data-anak";
        const prestasiPanel = document.createElement("div");
        prestasiPanel.id = "anak-panel-prestasi";
        prestasiPanel.dataset.subtabPanel = "prestasi-anak";
        prestasiPanel.className = "hidden";
        const masterAsramaPanel = document.createElement("div");
        masterAsramaPanel.id = "anak-panel-master-asrama";
        masterAsramaPanel.dataset.subtabPanel = "master-asrama";
        masterAsramaPanel.className = "hidden";

        headerEl.after(tabsBar, dataPanel, prestasiPanel, masterAsramaPanel);
        if (tableCard) {
            tableCard.classList.remove("mt-20");
            dataPanel.appendChild(tableCard);
        }
        prestasiPanel.innerHTML = `
            <section class="card child-achievement-admin" id="anak-prestasi-card">
                <div class="card-head-inline">
                    <div>
                        <p class="page-eyebrow">APRESIASI SANTRI</p>
                        <h3>Catat &amp; Riwayat Prestasi Anak</h3>
                    </div>
                </div>
                <form id="form-prestasi-anak" class="child-record-grid mt-12">
                    <fieldset id="prestasi-anak-select" class="form-group child-radio-picker"></fieldset>
                    <div class="form-group"><label for="prestasi-tanggal">Tanggal</label><input id="prestasi-tanggal" type="date" required></div>
                    <div class="form-group"><label for="prestasi-judul">Prestasi</label><input id="prestasi-judul" maxlength="160" required></div>
                    <div class="form-group"><label for="prestasi-deskripsi">Keterangan</label><textarea id="prestasi-deskripsi" maxlength="2000" rows="2"></textarea></div>
                    <button class="btn-primary" type="submit"><i class="fas fa-save"></i> Simpan Prestasi</button>
                </form>
                <div class="table-filter-bar mt-20">
                    <input type="search" id="prestasi-filter-search" placeholder="Cari nama anak, judul prestasi, atau keterangan..." aria-label="Cari prestasi anak">
                    <span id="prestasi-filter-count" class="table-filter-count"></span>
                </div>
                <div class="table-scroll">
                    <table class="table">
                        <thead><tr><th>Tanggal</th><th>Nama Anak</th><th>Prestasi</th><th>Keterangan</th>${canProvisionChildAccounts ? "<th>Aksi</th>" : ""}</tr></thead>
                        <tbody id="tabel-prestasi"><tr><td colspan="${canProvisionChildAccounts ? 5 : 4}" class="text-center text-muted">Memuat riwayat prestasi...</td></tr></tbody>
                    </table>
                </div>
            </section>
        `;
    }
    const activateAnakTab = wireSubTabs(viewAnak, { defaultTab: activeAnakTab });
    if (!viewAnak.dataset.subtabsWired) {
        viewAnak.dataset.subtabsWired = "1";
        viewAnak.querySelectorAll("[data-subtab-target]").forEach((btn) => {
            btn.addEventListener("click", () => { activeAnakTab = btn.dataset.subtabTarget; });
        });
    }
    if (window.sessionStorage.getItem("portal_open_asrama_master") === "1") {
        window.sessionStorage.removeItem("portal_open_asrama_master");
        activeAnakTab = "master-asrama";
        activateAnakTab("master-asrama");
    }

    const dataPanelEl = document.getElementById("anak-panel-data");
    const prestasiPanelEl = document.getElementById("anak-panel-prestasi");
    pasangImporEkspor({
        root: dataPanelEl,
        beforeSelector: ".card",
        collectionName: "anak",
        fields: CHILD_FIELDS,
        required: ["nama", "status", "asrama", "musyrif"],
        numberFields: ["anak_ke", "jumlah_saudara"],
        dateFields: ["tanggal_lahir", "tanggal_masuk"],
        fieldLabels: FIELD_LABELS,
        fileName: "buku-induk-anak",
        label: "Buku induk anak"
    });
    if (!dataPanelEl.querySelector("[data-child-import-note]")) {
        const importNote = document.createElement("p");
        importNote.dataset.childImportNote = "";
        importNote.className = "page-sub";
        importNote.style.margin = "-6px 0 12px";
        importNote.textContent = "Impor buku induk hanya menambahkan data. Gunakan Anak Baru untuk membuat akun login Portal Anak dan menautkannya dengan data anak.";
        dataPanelEl.querySelector("[data-transfer-group]")?.after(importNote);
    }

    if (!document.getElementById("form-tambah-anak-container")) {
        const formHTML = `
            <div id="form-tambah-anak-container" class="hidden" role="dialog" aria-modal="true" aria-labelledby="form-anak-heading">
                <div class="drawer-header">
                    <h3 id="form-anak-heading">Registrasi Anak Asuh Baru</h3>
                    <button type="button" id="btn-close-anak-drawer" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body">
                    <form id="form-tambah-anak">
                        <input type="hidden" id="edit-anak-id" value="">
                        <div class="child-record-grid">
                            <div class="form-group"><label for="input-nama-anak">Nama Anak</label><input id="input-nama-anak" name="nama" required></div>
                            <div class="form-group"><label for="input-nama-panggilan-anak">Nama Panggilan</label><input id="input-nama-panggilan-anak" name="nama_panggilan" required></div>
                            <div class="form-group"><label for="input-username-anak">Username Portal</label><input id="input-username-anak" name="username" readonly required><small>Username otomatis mengikuti nama panggilan. Login portal tetap menggunakan email.</small></div>
                            <div class="form-group"><label for="input-email-anak">Email untuk login portal anak</label><input id="input-email-anak" name="email" type="email" autocomplete="email" required><small id="input-email-anak-hint">Password awal menggunakan tanggal lahir format ddmmyy dan akan diminta untuk diganti saat login pertama.</small></div>
                            <div class="form-group"><label for="input-nik-anak">NIK</label><input id="input-nik-anak" name="nik" inputmode="numeric"></div>
                            <div class="form-group"><label for="input-kk-anak">KK</label><input id="input-kk-anak" name="kk" inputmode="numeric"></div>
                            <div class="form-group"><label for="input-tempat-lahir-anak">Tempat Lahir</label><input id="input-tempat-lahir-anak" name="tempat_lahir"></div>
                            <div class="form-group"><label for="input-tanggal-lahir-anak">Tanggal Lahir</label><input id="input-tanggal-lahir-anak" name="tanggal_lahir" type="date"></div>
                            <div class="form-group"><label for="input-jenis-kelamin-anak">Jenis Kelamin</label><select id="input-jenis-kelamin-anak" name="jenis_kelamin"><option value="">Belum ada data</option><option value="Laki-laki">Laki-laki</option><option value="Perempuan">Perempuan</option></select></div>
                            <div class="form-group"><label for="input-ayah-anak">Ayah</label><input id="input-ayah-anak" name="ayah"></div>
                            <div class="form-group"><label for="input-ibu-anak">Ibu</label><input id="input-ibu-anak" name="ibu"></div>
                            <div class="form-group"><label for="input-job-ayah-anak">Job Ayah</label><input id="input-job-ayah-anak" name="job_ayah"></div>
                            <div class="form-group"><label for="input-job-ibu-anak">Job Ibu</label><input id="input-job-ibu-anak" name="job_ibu"></div>
                            <div class="form-group"><label for="input-hp-ayah-anak">HP Ayah</label><input id="input-hp-ayah-anak" name="hp_ayah" inputmode="tel"></div>
                            <div class="form-group"><label for="input-hp-ibu-anak">HP Ibu</label><input id="input-hp-ibu-anak" name="hp_ibu" inputmode="tel"></div>
                            <div class="form-group"><label for="input-tanggal-masuk-anak">Tanggal Masuk</label><input id="input-tanggal-masuk-anak" name="tanggal_masuk" type="date"></div>
                            <div class="form-group"><label for="input-anak-ke-anak">Anak ke</label><input id="input-anak-ke-anak" name="anak_ke" type="number" min="1"></div>
                            <div class="form-group"><label for="input-jumlah-saudara-anak">Jlh Saudara</label><input id="input-jumlah-saudara-anak" name="jumlah_saudara" type="number" min="0"></div>
                            <div class="form-group"><label for="input-status-anak">Status</label><select id="input-status-anak" name="status" required><option value="">Pilih status</option><option value="Yatim">Yatim</option><option value="Piatu">Piatu</option><option value="Yatim Piatu">Yatim Piatu</option><option value="Dhuafa">Dhuafa</option><option value="Alumni / Tidak Aktif">Alumni / Tidak Aktif</option></select></div>
                            <div class="form-group">
                                <label for="input-asrama-anak">Asrama <span class="req-mark" aria-hidden="true">*</span></label>
                                <select id="input-asrama-anak" name="asrama" required>
                                    <option value="">Memuat daftar asrama...</option>
                                </select>
                                <div class="sdm-inline-meta-actions">
                                    <small id="input-asrama-anak-hint">Wajib memilih dari Master Data Asrama aktif.</small>
                                    <button type="button" id="btn-go-master-asrama-anak" class="link-action-btn"><i class="fas fa-plus"></i> Daftarkan</button>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="input-musyrif-anak">Musyrif <span class="req-mark" aria-hidden="true">*</span></label>
                                <select id="input-musyrif-anak" name="musyrif" required>
                                    <option value="">Memuat daftar musyrif...</option>
                                </select>
                                <div class="sdm-inline-meta-actions">
                                    <small id="input-musyrif-anak-hint">Diambil dari pegawai berjabatan Musyrif.</small>
                                    <button type="button" id="btn-go-sdm-musyrif" class="link-action-btn"><i class="fas fa-user-plus"></i> Atur Pegawai</button>
                                </div>
                            </div>
                            <div class="form-group"><label for="input-foto-anak">Foto wajah (otomatis dikompres)</label><input type="file" id="input-foto-anak" accept="image/*"></div>
                            <div class="form-group" style="grid-column: 1 / -1;"><label for="input-riwayat-medis-anak">Riwayat Medis</label><textarea id="input-riwayat-medis-anak" name="riwayat_medis" rows="2"></textarea></div>
                        </div>
                    </form>
                </div>
                <div class="drawer-footer">
                    <button type="button" id="btn-batal-anak" class="btn-secondary">Batal</button>
                    <button type="submit" form="form-tambah-anak" id="btn-simpan-anak" class="btn-primary">Simpan Data</button>
                </div>
            </div>
        `;
        viewAnak.insertAdjacentHTML('beforeend', formHTML);
    }
    if (!document.getElementById("anak-filter-bar")) {
        const tableCard = tabelAnak.closest(".card");
        tableCard?.insertAdjacentHTML("afterbegin", `
            <div id="anak-filter-bar" class="table-filter-bar">
                <input type="search" id="anak-filter-search" placeholder="Cari nama, NIK, asrama, musyrif, atau orang tua..." aria-label="Cari buku induk anak">
                <select id="anak-filter-asrama" aria-label="Filter asrama"><option value="">Semua Asrama</option></select>
                <select id="anak-filter-status" aria-label="Filter status">
                    <option value="">Semua Status</option>
                    <option value="Yatim">Yatim</option>
                    <option value="Piatu">Piatu</option>
                    <option value="Yatim Piatu">Yatim Piatu</option>
                    <option value="Dhuafa">Dhuafa</option>
                    <option value="Alumni / Tidak Aktif">Alumni / Tidak Aktif</option>
                </select>
                <span id="anak-filter-count" class="table-filter-count"></span>
            </div>
        `);
    }

    async function syncChildContactDirectory(childDocs) {
        const accounts = childDocs
            .map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }))
            .filter(({ data }) => typeof data.akun_uid === "string" && data.akun_uid);
        if (!accounts.length) return;

        const existingSnapshot = await getDocs(collection(db, "anak_kontak"));
        const existingContacts = new Map(existingSnapshot.docs.map((contact) => [contact.id, contact.data()]));
        const updates = accounts.filter(({ id, data }) => {
            const contact = existingContacts.get(data.akun_uid);
            return !contact || contact.nama !== data.nama || contact.anak_uid !== id;
        });
        await Promise.all(updates.map(({ id, data }) => setDoc(doc(db, "anak_kontak", data.akun_uid), {
            nama: data.nama || "",
            anak_uid: id,
            updated_at: serverTimestamp()
        })));
    }
    pasangImporEkspor({
        root: prestasiPanelEl,
        beforeSelector: ".card",
        collectionName: "prestasi_anak",
        fields: ["anak_uid", "nama", "judul", "deskripsi", "tanggal"],
        required: ["anak_uid", "nama", "judul", "tanggal"],
        dateFields: ["tanggal"],
        serverTimestampFields: ["created_at"],
        fileName: "prestasi-anak",
        label: "Prestasi anak"
    });

    const btnTambah = viewAnak.querySelector('.flex-between .btn-primary');
    const formContainer = document.getElementById("form-tambah-anak-container");
    const formHeading = document.getElementById("form-anak-heading");
    const editIdInput = document.getElementById("edit-anak-id");
    const btnBatal = document.getElementById("btn-batal-anak");
    const btnCloseAnakDrawer = document.getElementById("btn-close-anak-drawer");
    const btnSimpanAnak = document.getElementById("btn-simpan-anak");
    const formAnak = document.getElementById("form-tambah-anak");
    const emailInput = document.getElementById("input-email-anak");
    const emailHint = document.getElementById("input-email-anak-hint");
    const achievementForm = document.getElementById("form-prestasi-anak");
    const achievementChildSelect = document.getElementById("prestasi-anak-select");
    const nicknameInput = document.getElementById("input-nama-panggilan-anak");
    const usernameInput = document.getElementById("input-username-anak");
    const asramaSelect = document.getElementById("input-asrama-anak");
    const asramaHint = document.getElementById("input-asrama-anak-hint");
    const musyrifSelect = document.getElementById("input-musyrif-anak");
    const musyrifHint = document.getElementById("input-musyrif-anak-hint");
    const btnGoMasterAsrama = document.getElementById("btn-go-master-asrama-anak");
    const btnGoSdmMusyrif = document.getElementById("btn-go-sdm-musyrif");
    let latestChildDocs = [];
    let masterDorms = [];
    let musyrifPegawaiList = [];
    let musyrifDirList = [];

    if (btnGoSdmMusyrif) btnGoSdmMusyrif.hidden = !canReadSdm;

    const renderAsramaSelect = (preferredValue = asramaSelect?.value || "", preferredId = "") => {
        if (!asramaSelect) return;
        const activeDorms = getSelectableAsrama(masterDorms);
        const cleanPref = String(preferredValue || "").trim();
        const prefKey = normalizeMasterKey(cleanPref);
        const matchedActive = activeDorms.find((d) =>
            (preferredId && d.id === preferredId)
            || (prefKey && normalizeMasterKey(d.nama) === prefKey)
        );
        const options = [];
        if (activeDorms.length) {
            options.push(`<option value="">Pilih asrama terdaftar</option>`);
            activeDorms.forEach((dorm) => {
                options.push(`<option value="${escapeHtml(dorm.nama)}" data-asrama-id="${escapeHtml(dorm.id)}">${escapeHtml(dorm.nama)} · ${escapeHtml(dorm.kategori)}</option>`);
            });
        } else {
            options.push(`<option value="">Belum ada asrama aktif terdaftar</option>`);
        }
        if (cleanPref && !matchedActive) {
            options.push(`<option value="${escapeHtml(cleanPref)}" data-asrama-id="" data-legacy-option="1">${escapeHtml(cleanPref)} (belum di Master / nonaktif)</option>`);
        }
        asramaSelect.innerHTML = options.join("");
        asramaSelect.value = matchedActive ? matchedActive.nama : cleanPref;
        if (asramaHint) {
            asramaHint.textContent = activeDorms.length
                ? "Pilih dari Master Data Asrama yang berstatus Aktif."
                : "Belum ada asrama aktif. Klik Daftarkan untuk membuka Master Asrama.";
        }
    };

    const renderMusyrifSelect = (preferredName = musyrifSelect?.value || "", preferredUid = "") => {
        if (!musyrifSelect) return;
        const eligibleMusyrifs = extractMusyrifOptions(musyrifPegawaiList, musyrifDirList);
        const cleanPref = String(preferredName || "").trim();
        const prefKey = normalizeMasterKey(cleanPref);
        const matched = eligibleMusyrifs.find((m) =>
            (preferredUid && m.uid === preferredUid)
            || (prefKey && normalizeMasterKey(m.nama) === prefKey)
        );
        const options = [];
        if (eligibleMusyrifs.length) {
            options.push(`<option value="">Pilih Musyrif</option>`);
            eligibleMusyrifs.forEach((m) => {
                const suffix = m.isImported ? " (impor - belum login)" : "";
                options.push(`<option value="${escapeHtml(m.nama)}" data-uid="${escapeHtml(m.uid)}">${escapeHtml(m.nama)}${suffix}</option>`);
            });
        } else {
            options.push(`<option value="">Belum ada pegawai berjabatan Musyrif</option>`);
        }
        if (cleanPref && !matched) {
            options.push(`<option value="${escapeHtml(cleanPref)}" data-uid="${escapeHtml(preferredUid || "")}" data-legacy-option="1">${escapeHtml(cleanPref)} (data lama / bukan Musyrif)</option>`);
        }
        musyrifSelect.innerHTML = options.join("");
        musyrifSelect.value = matched ? matched.nama : cleanPref;
        if (musyrifHint) {
            musyrifHint.textContent = eligibleMusyrifs.length
                ? "Diambil dari pegawai aktif berjabatan Musyrif."
                : "Belum ada pegawai berjabatan Musyrif. Tambahkan jabatan Musyrif di Data Pegawai.";
        }
    };

    const refreshDormFilter = () => {
        const dormFilterEl = document.getElementById("anak-filter-asrama");
        if (!dormFilterEl) return;
        const prevDorm = dormFilterEl.value;
        const dormMap = new Map();
        masterDorms.forEach((d) => {
            const clean = String(d.nama || "").trim();
            const key = normalizeMasterKey(clean);
            if (key && !dormMap.has(key)) dormMap.set(key, clean);
        });
        latestChildDocs.forEach((docSnap) => {
            const clean = String(docSnap.data().asrama || "").trim();
            const key = normalizeMasterKey(clean);
            if (key && !dormMap.has(key)) dormMap.set(key, clean);
        });
        const dormOptions = [...dormMap.values()].sort((a, b) => a.localeCompare(b, "id"));
        dormFilterEl.innerHTML = `<option value="">Semua Asrama</option>${dormOptions.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join("")}`;
        if (prevDorm && [...dormMap.keys()].includes(normalizeMasterKey(prevDorm))) {
            dormFilterEl.value = dormOptions.find((d) => normalizeMasterKey(d) === normalizeMasterKey(prevDorm)) || prevDorm;
        }
    };

    nicknameInput.oninput = () => { usernameInput.value = nicknameInput.value.trim(); };

    const resetChildFormMode = () => {
        formAnak.reset();
        formAnak.querySelectorAll("option[data-legacy-option]").forEach((opt) => opt.remove());
        editIdInput.value = "";
        formHeading.textContent = "Registrasi Anak Asuh Baru";
        btnSimpanAnak.textContent = "Simpan Data";
        const nameInput = document.getElementById("input-nama-anak");
        if (nameInput) nameInput.readOnly = false;
        emailInput.readOnly = false;
        emailInput.required = true;
        nicknameInput.required = true;
        usernameInput.required = true;
        renderAsramaSelect("", "");
        renderMusyrifSelect("", "");
        if (emailHint) {
            emailHint.textContent = "Password awal menggunakan tanggal lahir format ddmmyy dan akan diminta untuk diganti saat login pertama.";
        }
    };
    const anakDrawer = setupSlideDrawer(formContainer, { onClose: resetChildFormMode });

    if (btnGoMasterAsrama) {
        btnGoMasterAsrama.onclick = () => {
            anakDrawer.close();
            activeAnakTab = "master-asrama";
            activateAnakTab("master-asrama");
        };
    }
    if (btnGoSdmMusyrif) {
        btnGoSdmMusyrif.onclick = () => {
            anakDrawer.close();
            window.location.hash = "sdm";
        };
    }

    const openEditChildForm = (childId, data) => {
        resetChildFormMode();
        editIdInput.value = childId;
        formHeading.textContent = `Edit Data Anak — ${data.nama || ""}`;
        btnSimpanAnak.textContent = "Simpan Perubahan";
        CHILD_FIELDS.forEach((field) => {
            if (field === "asrama" || field === "musyrif") return;
            const input = formAnak.elements.namedItem(field);
            if (!input) return;
            if (input instanceof HTMLSelectElement) {
                ensureSelectValue(input, data[field] ?? "");
            } else {
                input.value = data[field] ?? "";
            }
        });
        renderAsramaSelect(data.asrama || "", data.asrama_id || "");
        renderMusyrifSelect(data.musyrif || data.halaqoh || "", data.musyrif_uid || "");
        if (!usernameInput.value && nicknameInput.value) {
            usernameInput.value = nicknameInput.value.trim();
        }
        emailInput.required = false;
        nicknameInput.required = false;
        usernameInput.required = false;
        const nameInput = document.getElementById("input-nama-anak");
        if (data.akun_uid) {
            emailInput.readOnly = true;
            if (nameInput && !canProvisionChildAccounts) {
                nameInput.readOnly = true;
            }
            if (emailHint) {
                emailHint.textContent = canProvisionChildAccounts
                    ? "Email login terkunci karena akun Portal Anak sudah aktif."
                    : "Email login & nama akun Portal Anak aktif hanya dapat diubah oleh Super Admin.";
            }
        } else if (emailHint) {
            emailHint.textContent = "Opsional saat mengubah biodata. Gunakan tombol Buat akun portal jika ingin membuat akun login.";
        }
        anakDrawer.open();
        setTimeout(() => (nameInput?.readOnly ? document.getElementById("input-asrama-anak") : nameInput)?.focus(), 120);
    };

    btnTambah.onclick = () => {
        resetChildFormMode();
        anakDrawer.open();
        setTimeout(() => document.getElementById("input-nama-anak")?.focus(), 120);
    };
    btnBatal.onclick = () => {
        anakDrawer.close();
        resetChildFormMode();
    };
    if (btnCloseAnakDrawer) {
        btnCloseAnakDrawer.onclick = () => {
            anakDrawer.close();
            resetChildFormMode();
        };
    }

    formAnak.onsubmit = async (e) => {
        e.preventDefault();
        const editingId = editIdInput.value.trim();
        const defaultBtnLabel = editingId ? "Simpan Perubahan" : "Simpan Data";
        setTombolLoading("btn-simpan-anak", true, defaultBtnLabel);

        try {
            const fotoFile = document.getElementById("input-foto-anak").files[0];
            const foto = fotoFile ? await uploadImageToCloudinary(fotoFile, "foto-anak") : null;
            const formValues = Object.fromEntries(new FormData(formAnak).entries());
            const childRecord = Object.fromEntries(CHILD_FIELDS.map((field) => [field, String(formValues[field] ?? "").trim()]));
            childRecord.username = childRecord.nama_panggilan || childRecord.username;
            if (childRecord.anak_ke) childRecord.anak_ke = Number(childRecord.anak_ke);
            if (childRecord.jumlah_saudara) childRecord.jumlah_saudara = Number(childRecord.jumlah_saudara);
            if (!childRecord.asrama) {
                throw new Error("Pilih Asrama dari Master Data Asrama terlebih dahulu.");
            }
            if (!childRecord.musyrif) {
                throw new Error("Pilih Musyrif dari daftar pegawai berjabatan Musyrif.");
            }
            const selectedAsramaOpt = asramaSelect?.selectedOptions?.[0];
            const selectedMusyrifOpt = musyrifSelect?.selectedOptions?.[0];
            const relationFields = {
                asrama_id: selectedAsramaOpt?.dataset?.asramaId || "",
                musyrif_uid: selectedMusyrifOpt?.dataset?.uid || ""
            };
            if (!auth.currentUser) throw new Error("Sesi login berakhir. Silakan masuk kembali.");

            if (editingId) {
                const existingDoc = latestChildDocs.find((item) => item.id === editingId)?.data();
                const updatePayload = {
                    ...childRecord,
                    ...relationFields,
                    halaqoh: childRecord.musyrif,
                    updated_by: auth.currentUser.uid,
                    updated_at: new Date().toISOString()
                };
                if (existingDoc?.akun_uid) {
                    updatePayload.email = existingDoc.email || childRecord.email;
                    if (!canProvisionChildAccounts && existingDoc.nama) {
                        updatePayload.nama = existingDoc.nama;
                    }
                }
                if (foto) {
                    updatePayload.foto_url = foto.url;
                    updatePayload.foto_media_id = foto.id;
                    updatePayload.foto_public_id = foto.public_id;
                }
                await updateDoc(doc(db, "anak", editingId), updatePayload);
                if (existingDoc?.akun_uid && canProvisionChildAccounts && childRecord.nama && childRecord.nama !== existingDoc.nama) {
                    await updateDoc(doc(db, "pegawai", existingDoc.akun_uid), {
                        nama: childRecord.nama,
                        updated_by: auth.currentUser.uid
                    }).catch((syncErr) => console.error("Gagal menyinkronkan nama akun portal anak:", syncErr));
                }
                tampilkanNotifikasi("Data anak berhasil diperbarui.", "success");
            } else if (canProvisionChildAccounts) {
                await buatAkunPortalAnak({ ...childRecord, ...relationFields }, {
                    createdBy: auth.currentUser.uid,
                    foto,
                    createRecord: true
                });
                tampilkanNotifikasi("Data anak dan akun portal berhasil dibuat. Password awal mengikuti tanggal lahir (ddmmyy); minta anak menggantinya saat login pertama.", "success");
            } else {
                await addDoc(collection(db, "anak"), {
                    ...childRecord,
                    ...relationFields,
                    halaqoh: childRecord.musyrif,
                    foto_url: foto?.url || "",
                    foto_media_id: foto?.id || "",
                    foto_public_id: foto?.public_id || "",
                    created_by: auth.currentUser.uid,
                    created_at: serverTimestamp()
                });
                tampilkanNotifikasi("Data anak berhasil ditambahkan. Super Admin dapat membuat akun Portal Anak dari detail data ini.", "success");
            }

            anakDrawer.close();
            resetChildFormMode();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan data anak.", "error");
        } finally {
            setTombolLoading("btn-simpan-anak", false, editIdInput.value ? "Simpan Perubahan" : "Simpan Data");
        }
    };
    achievementForm.onsubmit = async (event) => {
        event.preventDefault();
        const selected = getSelectedChildRadio(achievementChildSelect);
        if (!selected) {
            tampilkanNotifikasi("Pilih anak untuk dicatat prestasinya.", "error");
            return;
        }
        const button = achievementForm.querySelector("button[type='submit']");
        button.disabled = true;
        try {
            await addDoc(collection(db, "prestasi_anak"), {
                anak_uid: selected.childId,
                nama: selected.name,
                judul: document.getElementById("prestasi-judul").value.trim(),
                deskripsi: document.getElementById("prestasi-deskripsi").value.trim(),
                tanggal: document.getElementById("prestasi-tanggal").value,
                created_by: auth.currentUser.uid,
                created_at: serverTimestamp()
            });
            achievementForm.reset();
            tampilkanNotifikasi("Prestasi anak berhasil disimpan.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan prestasi anak.", "error");
        } finally {
            button.disabled = false;
        }
    };

    // TAMPILKAN DATA ANAK SECARA REALTIME + PENCARIAN & FILTER
    const searchInput = document.getElementById("anak-filter-search");
    const dormFilter = document.getElementById("anak-filter-asrama");
    const statusFilter = document.getElementById("anak-filter-status");
    const countLabel = document.getElementById("anak-filter-count");

    const renderChildrenTable = () => {
        const keyword = (searchInput?.value || "").trim().toLowerCase();
        const selectedDorm = (dormFilter?.value || "").trim().toLowerCase();
        const selectedStatus = statusFilter?.value || "";

        const filteredDocs = latestChildDocs.filter((docSnap) => {
            const data = docSnap.data();
            if (selectedDorm && String(data.asrama || "").trim().toLowerCase() !== selectedDorm) return false;
            if (selectedStatus && data.status !== selectedStatus) return false;
            if (keyword) {
                const hay = [
                    data.nama, data.nama_panggilan, data.nik, data.asrama,
                    data.musyrif, data.halaqoh, data.ayah, data.ibu, data.status
                ].join(" ").toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });

        if (countLabel) {
            countLabel.textContent = latestChildDocs.length
                ? `Menampilkan ${filteredDocs.length} dari ${latestChildDocs.length} anak`
                : "";
        }

        tabelAnak.innerHTML = "";
        if (!filteredDocs.length) {
            tabelAnak.innerHTML = `<tr><td colspan="20" class="text-center text-muted">${latestChildDocs.length ? "Tidak ada data anak yang cocok dengan filter." : "Belum ada data"}</td></tr>`;
            return;
        }

        filteredDocs.forEach((docSnap) => {
            const data = docSnap.data();
            const id = docSnap.id;
            
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${displayCell(data.nama)}</strong>${/^https:\/\//i.test(String(data.foto_url || "")) ? `<br><img class="child-record-photo" src="${escapeHtml(data.foto_url)}" alt="Foto ${escapeHtml(data.nama || "anak")}" loading="lazy">` : ""}</td>
                <td>${displayCell(data.nik)}</td>
                <td>${displayCell(data.kk)}</td>
                <td>${displayCell(data.tempat_lahir)}</td>
                <td>${displayCell(data.tanggal_lahir)}</td>
                <td>${displayCell(data.jenis_kelamin)}</td>
                <td>${displayCell(data.ayah)}</td>
                <td>${displayCell(data.ibu)}</td>
                <td>${displayCell(data.job_ayah)}</td>
                <td>${displayCell(data.job_ibu)}</td>
                <td>${displayCell(data.hp_ayah)}</td>
                <td>${displayCell(data.hp_ibu)}</td>
                <td>${displayCell(data.tanggal_masuk)}</td>
                <td>${displayCell(data.anak_ke)}</td>
                <td>${displayCell(data.jumlah_saudara)}</td>
                <td>
                    <span class="ui-badge ${/\b(alumni|tidak aktif|nonaktif|keluar)\b/i.test(String(data.status || "")) ? "ui-badge-slate" : "ui-badge-amber"}">
                        ${displayCell(data.status)}
                    </span>
                </td>
                <td>${displayCell(data.asrama)}</td>
                <td>${displayCell(data.musyrif || data.halaqoh)}</td>
                <td>${displayCell(data.riwayat_medis)}</td>
                <td>
                    ${data.akun_uid
                        ? `<small class="text-muted">Portal aktif · ${escapeHtml(data.username || data.nama_panggilan || data.email)}</small>`
                        : canProvisionChildAccounts ? `<details class="child-account-setup">
                            <summary>Buat akun portal</summary>
                            <form data-child-account="${escapeHtml(id)}">
                                <label>Email login<input type="email" name="email" value="${escapeHtml(data.email || "")}" required></label>
                                <label>Nama panggilan<input name="nama_panggilan" value="${escapeHtml(data.nama_panggilan || "")}" required></label>
                                <small>Password awal mengikuti tanggal lahir (ddmmyy).</small>
                                <button type="submit" class="btn-primary">Buat akun</button>
                            </form>
                        </details>` : `<small class="text-muted">Akun portal belum dibuat</small>`}
                    <div class="action-btn-group">
                        <button type="button" class="inventory-action-button btn-edit-anak" data-id="${escapeHtml(id)}" title="Edit biodata"><i class="fas fa-pen"></i> Edit</button>
                        <button type="button" class="btn-icon text-danger btn-hapus-anak" data-id="${escapeHtml(id)}" title="Hapus"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            `;
            tabelAnak.appendChild(tr);
        });

        viewAnak.querySelectorAll(".btn-edit-anak").forEach((btn) => {
            btn.onclick = (e) => {
                const childId = e.currentTarget.getAttribute("data-id");
                const childSnap = latestChildDocs.find((item) => item.id === childId);
                if (childSnap) openEditChildForm(childId, childSnap.data());
            };
        });

        viewAnak.querySelectorAll(".btn-hapus-anak").forEach(btn => {
            btn.onclick = async (e) => {
                const idHapus = e.currentTarget.getAttribute("data-id");
                if (confirm("Hapus data anak ini secara permanen?")) {
                    try {
                        const childData = latestChildDocs.find((item) => item.id === idHapus)?.data();
                        if (childData?.akun_uid) {
                            tampilkanNotifikasi("Data ini sudah memiliki akun portal. Klik Edit lalu ubah status menjadi Alumni / Tidak Aktif agar riwayat akun dan transaksi tetap aman.", "error");
                            return;
                        }
                        await deleteDoc(doc(db, "anak", idHapus));
                        tampilkanNotifikasi("Data anak dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus data anak. Periksa izin akses.", "error");
                    }
                }
            };
        });
        viewAnak.querySelectorAll("[data-child-account]").forEach((form) => {
            form.onsubmit = async (event) => {
                event.preventDefault();
                const childId = form.dataset.childAccount;
                const childSnapshot = latestChildDocs.find((item) => item.id === childId);
                const existingChild = childSnapshot?.data();
                if (!existingChild || existingChild.akun_uid) return;
                const button = form.querySelector("button[type='submit']");
                button.disabled = true;
                try {
                    await buatAkunPortalAnak({
                        ...existingChild,
                        email: form.querySelector("[name='email']").value.trim(),
                        nama_panggilan: form.querySelector("[name='nama_panggilan']").value.trim()
                    }, {
                        createdBy: auth.currentUser.uid,
                        childRef: doc(db, "anak", childId)
                    });
                    tampilkanNotifikasi("Akun portal anak berhasil dibuat. Password awal mengikuti tanggal lahir (ddmmyy); minta anak menggantinya saat login pertama.", "success");
                } catch (error) {
                    console.error(error);
                    const message = error.code === "auth/email-already-in-use"
                        ? "Email tersebut sudah digunakan akun Firebase lain."
                        : error.message || "Gagal membuat akun portal anak.";
                    tampilkanNotifikasi(message, "error");
                } finally {
                    button.disabled = false;
                }
            };
        });
    };

    searchInput?.addEventListener("input", renderChildrenTable);
    dormFilter?.addEventListener("change", renderChildrenTable);
    statusFilter?.addEventListener("change", renderChildrenTable);

    const masterAsramaContainer = document.getElementById("anak-panel-master-asrama");
    cleanupMasterAsramaAnak = mountMasterAsramaPanel(masterAsramaContainer, {
        instanceId: "anak-view",
        isSuperAdmin: canProvisionChildAccounts,
        onDormsUpdate: (dorms, snapshot) => {
            masterDorms = dorms;
            const activeCount = dorms.filter(isAsramaAktif).length;
            const tabBadge = document.getElementById("anak-asrama-tab-badge");
            if (tabBadge) {
                tabBadge.textContent = String(activeCount);
                tabBadge.classList.toggle("hidden", activeCount === 0);
            }
            const curEditing = editIdInput.value.trim()
                ? latestChildDocs.find((item) => item.id === editIdInput.value.trim())?.data()
                : null;
            renderAsramaSelect(
                asramaSelect?.value || curEditing?.asrama || "",
                asramaSelect?.selectedOptions?.[0]?.dataset?.asramaId || curEditing?.asrama_id || ""
            );
            refreshDormFilter();
            if (snapshot) {
                updatePublicStatisticsFromDorms(snapshot).catch((error) => {
                    console.error("Gagal memperbarui statistik publik dari Master Asrama:", error);
                });
            }
        }
    });

    unsubscribeMusyrifDirectory = onSnapshot(collection(db, "musyrif_direktori"), (snapshot) => {
        musyrifDirList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        const curEditing = editIdInput.value.trim()
            ? latestChildDocs.find((item) => item.id === editIdInput.value.trim())?.data()
            : null;
        renderMusyrifSelect(
            musyrifSelect?.value || curEditing?.musyrif || curEditing?.halaqoh || "",
            musyrifSelect?.selectedOptions?.[0]?.dataset?.uid || curEditing?.musyrif_uid || ""
        );
    }, (error) => {
        console.error("Gagal memuat direktori musyrif:", error);
        musyrifDirList = [];
        renderMusyrifSelect();
    });

    if (canReadSdm) {
        unsubscribeMusyrifPegawai = onSnapshot(collection(db, "pegawai"), (snapshot) => {
            musyrifPegawaiList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
            const curEditing = editIdInput.value.trim()
                ? latestChildDocs.find((item) => item.id === editIdInput.value.trim())?.data()
                : null;
            renderMusyrifSelect(
                musyrifSelect?.value || curEditing?.musyrif || curEditing?.halaqoh || "",
                musyrifSelect?.selectedOptions?.[0]?.dataset?.uid || curEditing?.musyrif_uid || ""
            );
        }, (error) => {
            console.error("Gagal memuat daftar pegawai Musyrif:", error);
            musyrifPegawaiList = [];
            renderMusyrifSelect();
        });
    }

    const anakRef = collection(db, "anak");
    unsubscribeChildrenSnapshot = onSnapshot(anakRef, { includeMetadataChanges: true }, (snapshot) => {
        updatePublicStatisticsFromChildren(snapshot).catch((error) => {
            console.error("Gagal memperbarui statistik publik dari Buku Induk:", error);
            tampilkanNotifikasi("Statistik publik gagal diperbarui dari Buku Induk.", "error");
        });
        latestChildDocs = snapshot.docs;
        const anakTotalBadge = document.getElementById("anak-total-badge");
        if (anakTotalBadge) {
            anakTotalBadge.textContent = String(snapshot.size);
            anakTotalBadge.classList.toggle("hidden", snapshot.empty);
        }
        const children = snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }));
        renderChildRadioPicker(achievementChildSelect, children, childPickerContext, {
            groupName: "prestasi-anak-radio",
            legend: "Nama anak"
        });

        refreshDormFilter();

        if (snapshot.empty) {
            renderChildrenTable();
            return;
        }

        if (canProvisionChildAccounts) {
            syncChildContactDirectory(snapshot.docs).catch((error) => {
                console.error("Gagal menyinkronkan direktori kontak anak:", error);
                tampilkanNotifikasi("Gagal memperbarui direktori kontak anak.", "error");
            });
        }

        renderChildrenTable();
    }, (error) => {
        console.error(error);
        tabelAnak.innerHTML = `<tr><td colspan="20" class="text-center text-danger">Gagal memuat data anak.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data anak. Periksa koneksi dan izin akses.", "error");
    });

    // TAMPILKAN RIWAYAT PRESTASI ANAK REALTIME
    const prestasiTable = document.getElementById("tabel-prestasi");
    const prestasiSearch = document.getElementById("prestasi-filter-search");
    const prestasiCount = document.getElementById("prestasi-filter-count");
    let allPrestasiRecords = [];

    const renderPrestasiTable = () => {
        if (!prestasiTable) return;
        const keyword = (prestasiSearch?.value || "").trim().toLowerCase();
        const filtered = allPrestasiRecords.filter((rec) => {
            if (!keyword) return true;
            const hay = `${rec.nama || ""} ${rec.judul || ""} ${rec.deskripsi || ""} ${rec.tanggal || ""}`.toLowerCase();
            return hay.includes(keyword);
        });
        if (prestasiCount) {
            prestasiCount.textContent = allPrestasiRecords.length
                ? `Menampilkan ${filtered.length} dari ${allPrestasiRecords.length} prestasi`
                : "";
        }
        const colspan = canProvisionChildAccounts ? 5 : 4;
        if (!filtered.length) {
            prestasiTable.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted">${allPrestasiRecords.length ? "Tidak ada prestasi yang cocok." : "Belum ada catatan prestasi."}</td></tr>`;
            return;
        }
        prestasiTable.innerHTML = filtered.map((rec) => `
            <tr>
                <td>${displayCell(rec.tanggal)}</td>
                <td><strong>${displayCell(rec.nama)}</strong></td>
                <td>${displayCell(rec.judul)}</td>
                <td>${displayCell(rec.deskripsi)}</td>
                ${canProvisionChildAccounts ? `<td><button type="button" class="btn-icon text-danger" data-delete-prestasi="${escapeHtml(rec.id)}" title="Hapus prestasi"><i class="fas fa-trash"></i></button></td>` : ""}
            </tr>
        `).join("");
        if (canProvisionChildAccounts) {
            prestasiTable.querySelectorAll("[data-delete-prestasi]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus catatan prestasi ini?")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "prestasi_anak", btn.dataset.deletePrestasi));
                        tampilkanNotifikasi("Catatan prestasi dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus catatan prestasi.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };
    prestasiSearch?.addEventListener("input", renderPrestasiTable);
    unsubscribePrestasiSnapshot = onSnapshot(collection(db, "prestasi_anak"), (snapshot) => {
        allPrestasiRecords = snapshot.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.tanggal || "").localeCompare(String(a.tanggal || "")));
        const prestasiTotalBadge = document.getElementById("prestasi-total-badge");
        if (prestasiTotalBadge) {
            prestasiTotalBadge.textContent = String(allPrestasiRecords.length);
            prestasiTotalBadge.classList.toggle("hidden", allPrestasiRecords.length === 0);
        }
        renderPrestasiTable();
    }, (error) => {
        console.error("Gagal memuat riwayat prestasi anak:", error);
        if (prestasiTable) {
            prestasiTable.innerHTML = `<tr><td colspan="${canProvisionChildAccounts ? 5 : 4}" class="text-center text-danger">Gagal memuat riwayat prestasi.</td></tr>`;
        }
    });
}

async function buatAkunPortalAnak(childData, { createdBy, foto, createRecord = false, childRef }) {
    if (!childData.email || !childData.tanggal_lahir) {
        throw new Error("Email dan tanggal lahir wajib diisi untuk membuat akun portal.");
    }
    if (!createdBy) throw new Error("Sesi Super Admin tidak ditemukan.");
    const [year, month, day] = String(childData.tanggal_lahir).split("-");
    if (!year || !month || !day) throw new Error("Format tanggal lahir tidak valid.");
    const nickname = String(childData.nama_panggilan || childData.nama || "").trim();
    if (!nickname) throw new Error("Nama panggilan wajib diisi.");
    const record = {
        ...childData,
        email: childData.email.trim(),
        nama_panggilan: nickname,
        username: nickname
    };
    const childAuthApp = createIsolatedAuthApp();
    const childAuth = getAuth(childAuthApp);
    let createdUser = null;
    let profileCreated = false;
    let directoryCreated = false;
    let childRecordRef = childRef || null;
    try {
        await setPersistence(childAuth, inMemoryPersistence);
        const credential = await createUserWithEmailAndPassword(childAuth, record.email, `${day}${month}${year.slice(-2)}`);
        createdUser = credential.user;
        if (createRecord) {
            childRecordRef = await addDoc(collection(db, "anak"), {
                ...record,
                akun_uid: createdUser.uid,
                halaqoh: record.musyrif,
                foto_url: foto?.url || "",
                foto_media_id: foto?.id || "",
                foto_public_id: foto?.public_id || "",
                created_by: createdBy,
                created_at: serverTimestamp()
            });
        }
        await setDoc(doc(db, "pegawai", createdUser.uid), {
            nama: record.nama,
            email: record.email,
            role: "Anak Asuh",
            roles: ["Anak Asuh"],
            jenis_akun: "anak",
            anak_uid: childRecordRef.id,
            must_change_password: true,
            created_by: createdBy,
            created_at: serverTimestamp(),
            profile_photo_url: foto?.url || record.foto_url || "",
            cover_photo_url: ""
        });
        profileCreated = true;
        await setDoc(doc(db, "anak_kontak", createdUser.uid), {
            nama: record.nama,
            anak_uid: childRecordRef.id,
            updated_at: serverTimestamp()
        });
        directoryCreated = true;
        if (!createRecord) {
            await updateDoc(childRecordRef, {
                email: record.email,
                nama_panggilan: nickname,
                username: nickname,
                akun_uid: createdUser.uid
            });
        }
        createdUser = null;
    } catch (error) {
        if (createdUser && directoryCreated) {
            await deleteDoc(doc(db, "anak_kontak", createdUser.uid));
        }
        if (createdUser && profileCreated) {
            await deleteDoc(doc(db, "pegawai", createdUser.uid));
        }
        if (createRecord && childRecordRef) await deleteDoc(childRecordRef);
        if (createdUser) {
            try {
                await deleteUser(createdUser);
            } catch (cleanupError) {
                console.error("Gagal membatalkan akun anak setelah registrasi gagal:", cleanupError);
                throw new Error("Akun gagal ditautkan dan tidak dapat dibatalkan otomatis. Hubungi administrator sebelum mencoba lagi.");
            }
        }
        throw error;
    } finally {
        try { await signOut(childAuth); } catch (error) { console.error("Gagal mengakhiri sesi akun anak sementara:", error); }
        try { await deleteApp(childAuthApp); } catch (error) { console.error("Gagal membersihkan aplikasi Firebase anak sementara:", error); }
    }
}

function displayCell(value) {
    const text = String(value ?? "").trim();
    return text ? escapeHtml(text) : "-";
}