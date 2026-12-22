// portal/js/modules/sdm.js

import { auth, createIsolatedAuthApp, db } from '../config/firebase.js';
import { deleteApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import {
    createUserWithEmailAndPassword,
    deleteUser,
    getAuth,
    inMemoryPersistence,
    sendPasswordResetEmail,
    setPersistence,
    signOut
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { collection, onSnapshot, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading, setupSlideDrawer } from '../utils/ui.js?v=20261221-5';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261221-5';
import { daftarJabatanPortal } from '../auth/rbac.js?v=20261221-5';
import { roleCanUseInternalMail } from '../utils/mail-directory.js';
import {
    EMPLOYEE_BIODATA_FIELDS,
    EMPLOYEE_DETAIL_ORDER,
    EMPLOYEE_FIELD_LABELS,
    EMPLOYEE_TRANSFER_FIELDS,
    buildLocalAvatarDataUri,
    employeeLabelFor,
    normalizeEmployeeBiodataValues,
    renderBiodataFieldHtml
} from '../utils/employee-schema.mjs?v=20261222-1';
import { getSelectableAsrama, normalizeMasterKey } from '../utils/master-data.mjs?v=20261222-2';

let unsubscribeEmployeeSnapshot;
let unsubscribeDormSnapshot;
let rolePermissionsListener;
let roleFilterListener;

const SDM_SETTINGS_REF_PATH = ["pengaturan", "sdm"];

function psQuote(value) {
    return `'${String(value ?? "").replace(/'/g, "''")}'`;
}

function getEmployeeRoles(data) {
    return Array.isArray(data?.roles) && data.roles.length
        ? data.roles
        : [data?.role].filter(Boolean);
}

async function copyText(text, okMessage = "Berhasil disalin ke clipboard.") {
    try {
        await navigator.clipboard.writeText(text);
        tampilkanNotifikasi(okMessage, "success");
    } catch {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand("copy");
            tampilkanNotifikasi(okMessage, "success");
        } catch {
            tampilkanNotifikasi("Gagal menyalin otomatis. Salin teks secara manual.", "error");
        } finally {
            ta.remove();
        }
    }
}

export async function initSDM() {
    console.log("Modul SDM Dimuat");
    unsubscribeEmployeeSnapshot?.();
    unsubscribeDormSnapshot?.();
    if (rolePermissionsListener) window.removeEventListener("role-permissions-updated", rolePermissionsListener);
    if (roleFilterListener) window.removeEventListener("role-permissions-updated", roleFilterListener);

    const currentUser = auth.currentUser;
    const currentEmployee = currentUser
        ? await getDoc(doc(db, "pegawai", currentUser.uid))
        : null;
    const canManageEmployees = currentEmployee?.exists()
        && (currentEmployee.data().role === "Super Admin"
            || currentEmployee.data().roles?.includes("Super Admin"));

    let adminDefaultPassword = "";
    if (canManageEmployees) {
        try {
            const sdmSettingsSnap = await getDoc(doc(db, ...SDM_SETTINGS_REF_PATH));
            if (sdmSettingsSnap.exists()) {
                adminDefaultPassword = String(sdmSettingsSnap.data().default_password || "");
            }
        } catch (error) {
            console.error("Gagal memuat pengaturan password default SDM:", error);
        }
    }

    const tabelPegawai = document.getElementById("tabel-pegawai");
    const viewSdm = document.getElementById("view-sdm");
    const headerActions = viewSdm.querySelector(".page-header-actions") || viewSdm.querySelector(".flex-between");

    // 1. FILTER & IMPOR/EKSPOR (Label & skema seragam)
    if (!document.getElementById("sdm-filter-bar")) {
        tabelPegawai.closest(".card")?.insertAdjacentHTML("afterbegin", `
            <div id="sdm-filter-bar" class="table-filter-bar">
                <input type="search" id="sdm-filter-search" placeholder="Cari nama, email, nomor WA, NIK, atau asrama..." aria-label="Cari pegawai">
                <select id="sdm-filter-role" aria-label="Filter jabatan"><option value="">Semua Jabatan</option></select>
                <span id="sdm-filter-count" class="table-filter-count"></span>
            </div>
        `);
    }
    pasangImporEkspor({
        root: tabelPegawai.closest(".card"),
        beforeSelector: "#sdm-filter-bar",
        collectionName: "pegawai",
        fields: EMPLOYEE_TRANSFER_FIELDS,
        fieldLabels: EMPLOYEE_FIELD_LABELS,
        required: ["nama", "email", "role"],
        arrayFields: ["roles"],
        defaultFields: { jenis_akun: "impor" },
        fileName: "data-pegawai",
        label: "Data pegawai"
    });
    if (!viewSdm.querySelector("[data-employee-import-note]")) {
        const importNote = document.createElement("p");
        importNote.dataset.employeeImportNote = "";
        importNote.className = "page-sub";
        importNote.style.margin = "-6px 0 12px";
        importNote.textContent = "Impor hanya menambahkan data pegawai. Gunakan Tambah Pegawai untuk membuat akun login dan profil lengkap sekaligus.";
        viewSdm.querySelector("[data-transfer-group]")?.after(importNote);
    }

    // 2. DRAWER 1 — TAMBAH / EDIT PEGAWAI (Satu skema penuh, selaras Profil Saya & Detail)
    const biodataFieldsHtml = EMPLOYEE_BIODATA_FIELDS
        .map((field) => renderBiodataFieldHtml(field, "", { idPrefix: "emp-form" }))
        .join("");

    if (!document.getElementById("drawer-pegawai")) {
        const oldDrawer = document.getElementById("form-tambah-pegawai-container");
        oldDrawer?.remove();
        viewSdm.insertAdjacentHTML("beforeend", `
            <div id="drawer-pegawai" class="hidden" role="dialog" aria-modal="true" aria-labelledby="drawer-pegawai-heading">
                <div class="drawer-header">
                    <h3 id="drawer-pegawai-heading">Tambah Pegawai Baru</h3>
                    <button type="button" id="btn-close-pegawai-drawer" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body">
                    <form id="form-pegawai">
                        <input type="hidden" id="emp-edit-id" value="">

                        <div class="drawer-section">
                            <h4 class="drawer-section-title"><i class="fas fa-shield-halved"></i> Akun Login</h4>
                            <div class="form-group">
                                <label for="emp-form-email">Email Login <span class="req-mark" aria-hidden="true">*</span></label>
                                <input type="email" id="emp-form-email" name="email" placeholder="nama@yayasan.com" autocomplete="off" required>
                                <small id="emp-form-email-hint">Digunakan pegawai untuk masuk ke portal.</small>
                            </div>
                            <div class="form-group" id="emp-form-password-wrap">
                                <label for="emp-form-password">Password Awal <span class="req-mark" aria-hidden="true">*</span></label>
                                <div class="password-input-wrap">
                                    <input type="password" id="emp-form-password" name="password_awal" minlength="6" placeholder="Minimal 6 karakter" autocomplete="new-password" required>
                                    <button type="button" class="password-toggle" data-password-toggle aria-label="Tampilkan password" aria-pressed="false"><i class="fas fa-eye"></i></button>
                                </div>
                                <div class="sdm-inline-meta-actions">
                                    <small id="emp-form-password-hint">Otomatis dari Password Default. Pegawai wajib mengganti password saat login pertama.</small>
                                    <button type="button" id="btn-apply-default-password" class="link-action-btn">Pakai Default</button>
                                </div>
                            </div>
                        </div>

                        <div class="drawer-section">
                            <h4 class="drawer-section-title"><i class="fas fa-id-card"></i> Identitas &amp; Biodata Lengkap</h4>
                            <div class="form-grid-2">
                                ${biodataFieldsHtml}
                            </div>
                        </div>

                        <div class="drawer-section">
                            <h4 class="drawer-section-title"><i class="fas fa-user-tag"></i> Jabatan &amp; Penugasan</h4>
                            <fieldset class="form-group employee-role-options">
                                <legend>Jabatan (pilih 1–3) <span class="req-mark" aria-hidden="true">*</span></legend>
                                <div id="input-roles-pegawai"></div>
                            </fieldset>
                            <div id="input-asrama-pengasuh-wrap" class="form-group employee-asrama-field" hidden>
                                <label for="input-asrama-pengasuh">Asrama Pengasuh <span class="req-mark" aria-hidden="true">*</span></label>
                                <select id="input-asrama-pengasuh" name="asrama">
                                    <option value="">Memuat daftar asrama...</option>
                                </select>
                                <div class="sdm-inline-meta-actions">
                                    <small id="input-asrama-pengasuh-hint">Diambil dari Master Data Asrama yang aktif.</small>
                                    <button type="button" id="btn-go-register-asrama-sdm" class="link-action-btn"><i class="fas fa-plus"></i> Kelola Asrama</button>
                                </div>
                            </div>
                        </div>
                    </form>
                </div>
                <div class="drawer-footer">
                    <button type="button" id="btn-batal-pegawai" class="btn-secondary">Batal</button>
                    <button type="submit" form="form-pegawai" id="btn-simpan-pegawai" class="btn-primary">Simpan Data Pegawai</button>
                </div>
            </div>
        `);
    }

    // 3. DRAWER 2 — DETAIL LENGKAP PEGAWAI
    if (!document.getElementById("drawer-pegawai-detail")) {
        viewSdm.insertAdjacentHTML("beforeend", `
            <div id="drawer-pegawai-detail" class="hidden" role="dialog" aria-modal="true" aria-labelledby="detail-pegawai-name">
                <div class="drawer-header">
                    <h3>Detail Lengkap Pegawai</h3>
                    <button type="button" id="btn-close-detail-drawer" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body" id="drawer-pegawai-detail-body"></div>
                <div class="drawer-footer" id="drawer-pegawai-detail-footer"></div>
            </div>
        `);
    }

    // 4. DRAWER 3 — PENGATURAN PASSWORD DEFAULT ADMIN
    if (!document.getElementById("drawer-password-default")) {
        viewSdm.insertAdjacentHTML("beforeend", `
            <div id="drawer-password-default" class="hidden" role="dialog" aria-modal="true" aria-labelledby="pwd-default-heading">
                <div class="drawer-header">
                    <h3 id="pwd-default-heading">Password Default Pegawai</h3>
                    <button type="button" id="btn-close-pwd-default" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body">
                    <div class="sdm-notice-box">
                        <i class="fas fa-shield-halved"></i>
                        <div>
                            <strong>Tersimpan Khusus Super Admin</strong>
                            <p>Nilai ini disimpan di <code>pengaturan/sdm</code> yang hanya dapat dibaca dan diubah oleh Super Admin. Digunakan otomatis saat menambah pegawai baru dan saat menyiapkan reset password.</p>
                        </div>
                    </div>
                    <form id="form-password-default" class="mt-14">
                        <div class="form-group">
                            <label for="input-default-password">Password Default yang Ditentukan Admin</label>
                            <div class="password-input-wrap">
                                <input type="password" id="input-default-password" minlength="6" maxlength="100" placeholder="Contoh: Markaz2026!" autocomplete="new-password" required>
                                <button type="button" class="password-toggle" data-password-toggle aria-label="Tampilkan password" aria-pressed="false"><i class="fas fa-eye"></i></button>
                            </div>
                            <small>Minimal 6 karakter (disarankan 8+ karakter kombinasi huruf &amp; angka). Ingatkan pegawai segera menggantinya melalui menu Profil Saya.</small>
                        </div>
                    </form>
                </div>
                <div class="drawer-footer">
                    <button type="button" id="btn-batal-pwd-default" class="btn-secondary">Batal</button>
                    <button type="submit" form="form-password-default" id="btn-simpan-pwd-default" class="btn-primary"><i class="fas fa-save"></i> Simpan Default</button>
                </div>
            </div>
        `);
    }

    // 5. DRAWER 4 — RESET PASSWORD PEGAWAI OLEH ADMIN
    if (!document.getElementById("drawer-reset-password")) {
        viewSdm.insertAdjacentHTML("beforeend", `
            <div id="drawer-reset-password" class="hidden" role="dialog" aria-modal="true" aria-labelledby="reset-pwd-heading">
                <div class="drawer-header">
                    <h3 id="reset-pwd-heading">Reset Password Pegawai</h3>
                    <button type="button" id="btn-close-reset-pwd" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body" id="drawer-reset-pwd-body">
                    <div class="sdm-target-summary">
                        <strong id="reset-target-name">-</strong>
                        <span id="reset-target-email" class="cell-meta">-</span>
                        <span id="reset-target-status" class="ui-badge ui-badge-emerald">Akun Aktif</span>
                    </div>

                    <div id="reset-impor-warning" class="sdm-notice-box is-warn hidden mt-14">
                        <i class="fas fa-triangle-exclamation"></i>
                        <div>
                            <strong>Belum Memiliki Akun Login</strong>
                            <p>Baris ini berasal dari impor data. Buat akun login terlebih dahulu agar reset password dapat dilakukan.</p>
                        </div>
                    </div>

                    <div id="reset-active-controls">
                        <div class="drawer-section mt-14">
                            <h4 class="drawer-section-title"><i class="fas fa-shield-halved"></i> Kebijakan Login Pertama</h4>
                            <p class="page-sub" id="reset-must-change-desc">Tandai akun agar pegawai langsung diarahkan mengganti password saat login berikutnya (misalnya untuk akun lama atau setelah reset manual di Firebase Console).</p>
                            <button type="button" id="btn-flag-must-change" class="btn-secondary w-100 mt-12">
                                <i class="fas fa-lock"></i> Wajibkan Ganti Password di Login Berikutnya
                            </button>
                        </div>

                        <div class="drawer-section mt-14">
                            <h4 class="drawer-section-title"><i class="fas fa-envelope-open-text"></i> Cara 1 — Kirim Link Reset ke Email (Langsung Aktif)</h4>
                            <p class="page-sub">Firebase mengirim tautan resmi ke email pegawai sehingga pegawai dapat langsung membuat password baru tanpa backend tambahan.</p>
                            <button type="button" id="btn-send-reset-email" class="btn-primary w-100 mt-12">
                                <i class="fas fa-paper-plane"></i> Kirim Tautan Reset Password ke Email
                            </button>
                        </div>

                        <div class="drawer-section mt-14">
                            <h4 class="drawer-section-title"><i class="fas fa-terminal"></i> Cara 2 — Reset Paksa ke Password Default Admin (Admin SDK)</h4>
                            <div class="sdm-notice-box is-info">
                                <i class="fas fa-circle-info"></i>
                                <div>
                                    <p>Keamanan Firebase Authentication memblokir perubahan password akun lain langsung dari browser. Untuk menimpa password akun menjadi password default Anda, jalankan perintah Admin SDK di bawah lewat PowerShell. Skrip juga otomatis menandai akun wajib mengganti password saat login berikutnya.</p>
                                </div>
                            </div>
                            <div class="form-group mt-12">
                                <label for="reset-target-password">Password Default / Baru</label>
                                <div class="password-input-wrap">
                                    <input type="password" id="reset-target-password" minlength="6" placeholder="Otomatis terisi dari Password Default" autocomplete="new-password">
                                    <button type="button" class="password-toggle" data-password-toggle aria-label="Tampilkan password" aria-pressed="false"><i class="fas fa-eye"></i></button>
                                </div>
                                <div class="sdm-inline-meta-actions">
                                    <small id="reset-default-hint">Dapat disesuaikan khusus untuk pegawai ini.</small>
                                    <button type="button" id="btn-copy-reset-password" class="link-action-btn"><i class="fas fa-copy"></i> Salin Password</button>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="reset-cli-command">Perintah PowerShell (Admin SDK)</label>
                                <textarea id="reset-cli-command" rows="3" readonly class="sdm-code-box"></textarea>
                                <small>Prasyarat sekali: <code>npm install firebase-admin</code> dan simpan kunci Service Account proyek <code>newmarkaz</code> sebagai <code>serviceAccountKey.json</code> (sudah masuk <code>.gitignore</code>).</small>
                            </div>
                            <div class="sdm-copy-row">
                                <button type="button" id="btn-copy-cli-direct" class="btn-gold btn-sm"><i class="fas fa-copy"></i> Salin Perintah (dengan Password)</button>
                                <button type="button" id="btn-copy-cli-safe" class="btn-secondary btn-sm"><i class="fas fa-shield"></i> Salin Mode Interaktif</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="drawer-footer">
                    <button type="button" id="btn-done-reset-pwd" class="btn-secondary">Tutup</button>
                </div>
            </div>
        `);
    }

    if (!document.getElementById("employee-asrama-options")) {
        // Legacy datalist no longer needed because Pengasuh dorm uses <select> from collection("asrama")
    }

    // Referensi DOM
    const btnTambah = document.getElementById("btn-tambah-pegawai") || viewSdm.querySelector(".flex-between .btn-primary");
    const btnPasswordDefault = document.getElementById("btn-password-default");
    const drawerPegawaiEl = document.getElementById("drawer-pegawai");
    const drawerPegawaiHeading = document.getElementById("drawer-pegawai-heading");
    const formPegawai = document.getElementById("form-pegawai");
    const editIdInput = document.getElementById("emp-edit-id");
    const emailInput = document.getElementById("emp-form-email");
    const emailHint = document.getElementById("emp-form-email-hint");
    const passwordWrap = document.getElementById("emp-form-password-wrap");
    const passwordInput = document.getElementById("emp-form-password");
    const passwordHint = document.getElementById("emp-form-password-hint");
    const btnApplyDefault = document.getElementById("btn-apply-default-password");
    const btnSimpanPegawai = document.getElementById("btn-simpan-pegawai");
    const roleOptions = document.getElementById("input-roles-pegawai");
    const newDormField = document.getElementById("input-asrama-pengasuh-wrap");
    const newDormInput = document.getElementById("input-asrama-pengasuh");

    const employeeRoleList = () => daftarJabatanPortal().filter((role) => role !== "Anak Asuh");

    if (btnTambah) btnTambah.hidden = !canManageEmployees;
    if (btnPasswordDefault) btnPasswordDefault.hidden = !canManageEmployees;
    if (!canManageEmployees && headerActions) {
        const importToolbar = viewSdm.querySelector("[data-transfer-group]");
        importToolbar?.querySelector(".data-import-label")?.setAttribute("hidden", "");
        importToolbar?.querySelector("[data-import]")?.setAttribute("hidden", "");
    }

    const syncRoleCheckboxesRules = () => {
        const selected = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
        roleOptions.querySelectorAll("input").forEach((input) => {
            input.disabled = (selected.includes("Super Admin") && input.value !== "Super Admin")
                || (input.value === "Super Admin" && selected.some((item) => item !== "Super Admin"));
        });
        const requiresDorm = selected.includes("Pengasuh");
        newDormField.hidden = !requiresDorm;
        newDormInput.required = requiresDorm;
    };

    const populateRoles = (presetRoles = null) => {
        const selectedRoles = Array.isArray(presetRoles)
            ? presetRoles
            : [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
        roleOptions.replaceChildren();
        employeeRoleList().forEach((role) => {
            const label = document.createElement("label");
            label.className = "employee-role-option";
            label.innerHTML = `<input type="checkbox" value="${escapeHtml(role)}"><span>${escapeHtml(role)}</span>`;
            const checkbox = label.querySelector("input");
            checkbox.checked = selectedRoles.includes(role);
            checkbox.addEventListener("change", () => {
                const checked = roleOptions.querySelectorAll("input:checked");
                if (checked.length > 3) {
                    checkbox.checked = false;
                    tampilkanNotifikasi("Satu akun dapat memegang maksimal 3 jabatan.", "error");
                }
                syncRoleCheckboxesRules();
            });
            roleOptions.appendChild(label);
        });
        syncRoleCheckboxesRules();
    };
    populateRoles();
    rolePermissionsListener = () => populateRoles();
    window.addEventListener("role-permissions-updated", rolePermissionsListener);

    const setSelectWithLegacy = (selectEl, value) => {
        if (!selectEl) return;
        const clean = String(value ?? "").trim();
        selectEl.querySelectorAll("option[data-legacy-option]").forEach((opt) => opt.remove());
        if (clean && ![...selectEl.options].some((opt) => opt.value === clean)) {
            const opt = document.createElement("option");
            opt.value = clean;
            opt.textContent = `${clean} (nilai tersimpan)`;
            opt.dataset.legacyOption = "1";
            selectEl.appendChild(opt);
        }
        selectEl.value = clean;
    };

    let registeredDorms = [];
    const renderPengasuhDormSelect = (currentValue = newDormInput.value) => {
        if (!newDormInput) return;
        const activeDorms = getSelectableAsrama(registeredDorms);
        const cleanCurrent = String(currentValue || "").trim();
        const hasCurrent = cleanCurrent && activeDorms.some((d) => normalizeMasterKey(d.nama) === normalizeMasterKey(cleanCurrent));
        const options = [];
        if (activeDorms.length) {
            options.push(`<option value="">Pilih asrama terdaftar</option>`);
            activeDorms.forEach((dorm) => {
                options.push(`<option value="${escapeHtml(dorm.nama)}">${escapeHtml(dorm.nama)} · ${escapeHtml(dorm.kategori)}</option>`);
            });
        } else {
            options.push(`<option value="">Belum ada asrama aktif terdaftar</option>`);
        }
        if (cleanCurrent && !hasCurrent) {
            options.push(`<option value="${escapeHtml(cleanCurrent)}" data-legacy-option="1">${escapeHtml(cleanCurrent)} (belum di Master / nonaktif)</option>`);
        }
        newDormInput.innerHTML = options.join("");
        newDormInput.value = cleanCurrent || "";
        const hintEl = document.getElementById("input-asrama-pengasuh-hint");
        if (hintEl) {
            hintEl.textContent = activeDorms.length
                ? "Pilih dari Master Data Asrama yang berstatus Aktif."
                : "Belum ada asrama terdaftar. Klik Kelola Asrama untuk mendaftarkannya terlebih dahulu.";
        }
    };

    document.getElementById("btn-go-register-asrama-sdm")?.addEventListener("click", () => {
        sdmDrawer.close();
        window.sessionStorage.setItem("portal_open_asrama_master", "1");
        const canOpenAsrama = document.querySelector('.nav-link[href="#asrama"]')?.parentElement?.style.display !== "none";
        window.location.hash = canOpenAsrama ? "asrama" : "anak";
    });

    const resetEmployeeForm = () => {
        formPegawai.reset();
        formPegawai.querySelectorAll("option[data-legacy-option]").forEach((opt) => opt.remove());
        editIdInput.value = "";
        drawerPegawaiHeading.textContent = "Tambah Pegawai Baru";
        btnSimpanPegawai.textContent = "Simpan Data Pegawai";
        emailInput.readOnly = false;
        emailHint.textContent = "Digunakan pegawai untuk masuk ke portal.";
        passwordWrap.hidden = false;
        passwordInput.required = true;
        passwordInput.type = "password";
        passwordInput.value = adminDefaultPassword || "";
        passwordHint.textContent = adminDefaultPassword
            ? "Terisi dari Password Default admin. Pegawai wajib mengganti password saat login pertama."
            : "Belum ada Password Default. Isi manual atau atur lewat tombol Password Default. Pegawai wajib menggantinya saat login pertama.";
        populateRoles([]);
        renderPengasuhDormSelect("");
    };

    const sdmDrawer = setupSlideDrawer(drawerPegawaiEl, { onClose: resetEmployeeForm });
    const detailDrawer = setupSlideDrawer(document.getElementById("drawer-pegawai-detail"));
    const pwdDefaultDrawer = setupSlideDrawer(document.getElementById("drawer-password-default"));
    const resetPwdDrawer = setupSlideDrawer(document.getElementById("drawer-reset-password"));

    const openAddEmployeeDrawer = () => {
        if (!canManageEmployees) return;
        resetEmployeeForm();
        sdmDrawer.open();
        setTimeout(() => document.getElementById("emp-form-email")?.focus(), 120);
    };

    const openEditEmployeeDrawer = (empId, data) => {
        if (!canManageEmployees) return;
        resetEmployeeForm();
        editIdInput.value = empId;
        drawerPegawaiHeading.textContent = `Edit Pegawai — ${data.nama || ""}`;
        btnSimpanPegawai.textContent = "Simpan Perubahan";
        emailInput.value = data.email || "";
        emailInput.readOnly = true;
        emailHint.textContent = "Email login terkunci karena terhubung ke Firebase Authentication.";
        passwordWrap.hidden = true;
        passwordInput.required = false;

        EMPLOYEE_BIODATA_FIELDS.forEach((field) => {
            const el = formPegawai.elements.namedItem(field.key);
            if (!el) return;
            if (el instanceof HTMLSelectElement) setSelectWithLegacy(el, data[field.key] ?? "");
            else el.value = data[field.key] ?? "";
        });
        const roles = getEmployeeRoles(data);
        populateRoles(roles);
        renderPengasuhDormSelect(data.asrama || "");
        syncRoleCheckboxesRules();
        sdmDrawer.open();
        setTimeout(() => document.getElementById("emp-form-nama")?.focus(), 120);
    };

    const openDetailDrawer = (empId, data) => {
        const body = document.getElementById("drawer-pegawai-detail-body");
        const footer = document.getElementById("drawer-pegawai-detail-footer");
        const roles = getEmployeeRoles(data);
        const safePhoto = /^https:\/\//i.test(String(data.profile_photo_url || "")) ? data.profile_photo_url : "";
        const avatarSrc = safePhoto || buildLocalAvatarDataUri(data.nama || "MY", 120);
        const isImported = data.jenis_akun === "impor";

        const gridHtml = EMPLOYEE_DETAIL_ORDER.map((key) => {
            let value = data[key];
            if (key === "roles") value = roles.join(" · ");
            else if (key === "jenis_akun") value = isImported ? "Data Impor (belum punya akun login)" : "Pegawai (Akun Portal Aktif)";
            else if (key === "asrama") value = roles.includes("Pengasuh") ? (data.asrama || "Belum diatur") : "—";
            const clean = String(value ?? "").trim() || "-";
            return `<div class="${key === "alamat" ? "form-field-full" : ""}"><span>${escapeHtml(employeeLabelFor(key))}</span><strong>${escapeHtml(clean)}</strong></div>`;
        }).join("");

        body.innerHTML = `
            <div class="sdm-detail-hero">
                <img src="${escapeHtml(avatarSrc)}" alt="Avatar ${escapeHtml(data.nama || "Pegawai")}" class="sdm-detail-avatar">
                <div>
                    <h4 id="detail-pegawai-name">${escapeHtml(data.nama || "Pegawai")}</h4>
                    <p class="cell-meta">${escapeHtml(data.email || "-")}</p>
                    <div class="sdm-detail-badges">
                        <span class="ui-badge ui-badge-emerald">${escapeHtml(roles.join(" · ") || "Pegawai")}</span>
                        ${isImported ? `<span class="ui-badge ui-badge-amber">Belum Punya Akun Login</span>` : `<span class="ui-badge ui-badge-sky">Akun Aktif</span>`}
                        ${!isImported && data.must_change_password === true ? `<span class="ui-badge ui-badge-amber">Wajib Ganti Password</span>` : ""}
                    </div>
                </div>
            </div>
            <div class="employee-profile-details sdm-detail-grid">${gridHtml}</div>
        `;

        footer.innerHTML = canManageEmployees
            ? `
                <button type="button" class="btn-secondary" id="detail-action-reset"><i class="fas fa-key"></i> Reset Password</button>
                <button type="button" class="btn-primary" id="detail-action-edit"><i class="fas fa-pen"></i> Edit Pegawai</button>
            `
            : `<button type="button" class="btn-secondary" id="detail-action-close">Tutup</button>`;

        footer.querySelector("#detail-action-close")?.addEventListener("click", () => detailDrawer.close());
        footer.querySelector("#detail-action-edit")?.addEventListener("click", () => openEditEmployeeDrawer(empId, data));
        footer.querySelector("#detail-action-reset")?.addEventListener("click", () => openResetPasswordDrawer(empId, data));
        detailDrawer.open();
    };

    let activeResetEmployee = null;
    const resetTargetPwdInput = document.getElementById("reset-target-password");
    const resetCliBox = document.getElementById("reset-cli-command");

    const updateResetCliPreview = () => {
        if (!activeResetEmployee || !resetCliBox) return;
        const email = activeResetEmployee.data.email || "";
        const targetPwd = resetTargetPwdInput?.value || "";
        const base = `node scripts/reset-password-pegawai.mjs --email ${psQuote(email)}`;
        resetCliBox.value = targetPwd.length >= 6
            ? `${base} --password ${psQuote(targetPwd)}`
            : base;
    };

    const btnFlagMustChange = document.getElementById("btn-flag-must-change");
    const resetMustChangeDesc = document.getElementById("reset-must-change-desc");

    const syncMustChangeButton = (employeeData) => {
        if (!btnFlagMustChange || !resetMustChangeDesc) return;
        const alreadyRequired = employeeData?.must_change_password === true;
        btnFlagMustChange.disabled = alreadyRequired;
        btnFlagMustChange.innerHTML = alreadyRequired
            ? '<i class="fas fa-circle-check"></i> Sudah Wajib Ganti Password saat Login Berikutnya'
            : '<i class="fas fa-lock"></i> Wajibkan Ganti Password di Login Berikutnya';
        resetMustChangeDesc.textContent = alreadyRequired
            ? "Status aktif: begitu pegawai ini login, portal langsung mengarahkan ke layar Ganti Password Awal."
            : "Tandai akun agar pegawai langsung diarahkan mengganti password saat login berikutnya (misalnya untuk akun lama atau setelah reset manual di Firebase Console).";
    };

    const openResetPasswordDrawer = (empId, data) => {
        if (!canManageEmployees) return;
        activeResetEmployee = { id: empId, data };
        const isImported = data.jenis_akun === "impor";
        document.getElementById("reset-target-name").textContent = data.nama || "Pegawai";
        document.getElementById("reset-target-email").textContent = data.email || "-";
        const statusEl = document.getElementById("reset-target-status");
        statusEl.className = `ui-badge ${isImported ? "ui-badge-amber" : data.must_change_password === true ? "ui-badge-amber" : "ui-badge-emerald"}`;
        statusEl.textContent = isImported
            ? "Data Impor (Tanpa Auth)"
            : data.must_change_password === true
                ? "Wajib Ganti Password"
                : "Akun Login Aktif";
        document.getElementById("reset-impor-warning").classList.toggle("hidden", !isImported);
        document.getElementById("reset-active-controls").classList.toggle("hidden", isImported);
        syncMustChangeButton(data);
        resetTargetPwdInput.type = "password";
        resetTargetPwdInput.value = adminDefaultPassword || "";
        document.getElementById("reset-default-hint").textContent = adminDefaultPassword
            ? "Otomatis diisi dari Password Default admin. Bisa disesuaikan untuk pegawai ini."
            : "Password Default belum diatur. Anda bisa mengetiknya langsung atau atur lewat tombol Password Default.";
        updateResetCliPreview();
        resetPwdDrawer.open();
    };

    btnFlagMustChange?.addEventListener("click", async () => {
        if (!activeResetEmployee || !canManageEmployees || !auth.currentUser) return;
        const { id, data } = activeResetEmployee;
        if (data.jenis_akun === "impor" || data.must_change_password === true) return;
        btnFlagMustChange.disabled = true;
        try {
            await updateDoc(doc(db, "pegawai", id), {
                must_change_password: true,
                updated_by: auth.currentUser.uid
            });
            activeResetEmployee.data = { ...data, must_change_password: true };
            const statusEl = document.getElementById("reset-target-status");
            if (statusEl) {
                statusEl.className = "ui-badge ui-badge-amber";
                statusEl.textContent = "Wajib Ganti Password";
            }
            syncMustChangeButton(activeResetEmployee.data);
            tampilkanNotifikasi(`Akun ${data.nama || "pegawai"} ditandai wajib mengganti password saat login berikutnya.`, "success");
        } catch (error) {
            console.error("Gagal menandai wajib ganti password:", error);
            tampilkanNotifikasi("Gagal memperbarui status wajib ganti password. Pastikan firestore.rules terbaru sudah di-deploy.", "error");
            btnFlagMustChange.disabled = false;
        }
    });

    resetTargetPwdInput?.addEventListener("input", updateResetCliPreview);
    document.getElementById("btn-copy-reset-password")?.addEventListener("click", () => {
        const val = resetTargetPwdInput?.value || "";
        if (!val) {
            tampilkanNotifikasi("Isi password terlebih dahulu sebelum menyalin.", "error");
            return;
        }
        copyText(val, "Password default disalin ke clipboard.");
    });
    document.getElementById("btn-copy-cli-direct")?.addEventListener("click", () => {
        if (!activeResetEmployee) return;
        const val = resetTargetPwdInput?.value || "";
        if (val.length < 6) {
            tampilkanNotifikasi("Isi password minimal 6 karakter terlebih dahulu.", "error");
            resetTargetPwdInput?.focus();
            return;
        }
        updateResetCliPreview();
        copyText(resetCliBox.value, "Perintah reset Admin SDK (dengan password) disalin. Hapus riwayat terminal jika perlu.");
    });
    document.getElementById("btn-copy-cli-safe")?.addEventListener("click", () => {
        if (!activeResetEmployee) return;
        const safeCmd = `node scripts/reset-password-pegawai.mjs --email ${psQuote(activeResetEmployee.data.email || "")}`;
        copyText(safeCmd, "Perintah reset mode interaktif disalin ke clipboard.");
    });
    document.getElementById("btn-send-reset-email")?.addEventListener("click", async (event) => {
        if (!activeResetEmployee?.data?.email) return;
        const btn = event.currentTarget;
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';
        try {
            await sendPasswordResetEmail(auth, activeResetEmployee.data.email.trim());
            tampilkanNotifikasi(`Tautan reset password telah dikirim ke ${activeResetEmployee.data.email}.`, "success");
        } catch (error) {
            console.error("Gagal mengirim email reset password:", error);
            const msg = error.code === "auth/too-many-requests"
                ? "Terlalu banyak permintaan. Coba lagi beberapa menit lagi."
                : error.code === "auth/invalid-email"
                    ? "Format email pegawai tidak valid."
                    : "Gagal mengirim tautan reset. Periksa konfigurasi Authentication Firebase.";
            tampilkanNotifikasi(msg, "error");
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
    });

    // Event tombol pembuka & penutup semua drawer
    if (btnTambah) btnTambah.onclick = openAddEmployeeDrawer;
    document.getElementById("btn-batal-pegawai").onclick = () => { sdmDrawer.close(); resetEmployeeForm(); };
    document.getElementById("btn-close-pegawai-drawer").onclick = () => { sdmDrawer.close(); resetEmployeeForm(); };
    document.getElementById("btn-close-detail-drawer").onclick = () => detailDrawer.close();
    document.getElementById("btn-close-reset-pwd").onclick = () => resetPwdDrawer.close();
    document.getElementById("btn-done-reset-pwd").onclick = () => resetPwdDrawer.close();

    btnApplyDefault?.addEventListener("click", () => {
        if (!adminDefaultPassword) {
            tampilkanNotifikasi("Password Default belum diatur. Klik tombol Password Default di atas tabel.", "error");
            return;
        }
        passwordInput.value = adminDefaultPassword;
        tampilkanNotifikasi("Password Default diterapkan ke form.", "success");
    });

    const openPwdDefaultDrawer = () => {
        if (!canManageEmployees) return;
        const input = document.getElementById("input-default-password");
        input.type = "password";
        input.value = adminDefaultPassword || "";
        pwdDefaultDrawer.open();
        setTimeout(() => input.focus(), 120);
    };
    if (btnPasswordDefault) btnPasswordDefault.onclick = openPwdDefaultDrawer;
    document.getElementById("btn-close-pwd-default").onclick = () => pwdDefaultDrawer.close();
    document.getElementById("btn-batal-pwd-default").onclick = () => pwdDefaultDrawer.close();

    document.getElementById("form-password-default").onsubmit = async (event) => {
        event.preventDefault();
        if (!canManageEmployees || !auth.currentUser) return;
        const nextDefault = document.getElementById("input-default-password").value;
        if (nextDefault.length < 6) {
            tampilkanNotifikasi("Password Default minimal 6 karakter.", "error");
            return;
        }
        setTombolLoading("btn-simpan-pwd-default", true, '<i class="fas fa-save"></i> Simpan Default');
        try {
            await setDoc(doc(db, ...SDM_SETTINGS_REF_PATH), {
                default_password: nextDefault,
                updated_at: new Date().toISOString(),
                updated_by: auth.currentUser.uid
            }, { merge: true });
            adminDefaultPassword = nextDefault;
            pwdDefaultDrawer.close();
            tampilkanNotifikasi("Password Default pegawai berhasil disimpan.", "success");
        } catch (error) {
            console.error("Gagal menyimpan Password Default:", error);
            tampilkanNotifikasi("Gagal menyimpan Password Default. Periksa hak akses Super Admin.", "error");
        } finally {
            setTombolLoading("btn-simpan-pwd-default", false, '<i class="fas fa-save"></i> Simpan Default');
        }
    };

    // 6. SIMPAN TAMBAH / EDIT PEGAWAI
    formPegawai.onsubmit = async (e) => {
        e.preventDefault();
        const editingId = editIdInput.value.trim();
        const defaultBtnLabel = editingId ? "Simpan Perubahan" : "Simpan Data Pegawai";
        setTombolLoading("btn-simpan-pegawai", true, defaultBtnLabel);

        try {
            if (!auth.currentUser) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            if (!canManageEmployees) throw new Error("Hanya Super Admin yang dapat mengelola data pegawai.");

            const formValues = Object.fromEntries(new FormData(formPegawai).entries());
            const biodata = normalizeEmployeeBiodataValues(formValues);
            const email = emailInput.value.trim();
            const roles = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
            const role = roles[0];
            const asrama = newDormInput.value.trim();

            if (biodata.nama.length < 2) throw new Error("Nama lengkap minimal 2 karakter.");
            if (!editingId && !email) throw new Error("Email login wajib diisi.");
            if (!roles.length) throw new Error("Pilih setidaknya satu jabatan.");
            if (roles.length > 3) throw new Error("Satu akun dapat memegang maksimal 3 jabatan.");
            if (roles.includes("Super Admin") && roles.length > 1) throw new Error("Super Admin tidak dapat digabung dengan jabatan lain.");
            if (roles.includes("Pengasuh") && !asrama) throw new Error("Isi asrama untuk pegawai dengan jabatan Pengasuh.");

            if (editingId) {
                await setDoc(doc(db, "pegawai", editingId), {
                    ...biodata,
                    role,
                    roles,
                    asrama: roles.includes("Pengasuh") ? asrama : "",
                    updated_by: auth.currentUser.uid
                }, { merge: true });
                tampilkanNotifikasi("Data pegawai dan jabatan berhasil diperbarui.", "success");
            } else {
                const passwordAwal = passwordInput.value;
                if (passwordAwal.length < 6) {
                    throw new Error("Password awal minimal 6 karakter.");
                }
                const secondaryApp = createIsolatedAuthApp();
                const secondaryAuth = getAuth(secondaryApp);
                let createdUser = null;
                try {
                    await setPersistence(secondaryAuth, inMemoryPersistence);
                    const credential = await createUserWithEmailAndPassword(secondaryAuth, email, passwordAwal);
                    createdUser = credential.user;
                    await setDoc(doc(db, "pegawai", createdUser.uid), {
                        ...biodata,
                        email,
                        role,
                        roles,
                        ...(roles.includes("Pengasuh") ? { asrama } : {}),
                        must_change_password: true,
                        created_at: serverTimestamp(),
                        created_by: auth.currentUser.uid,
                        profile_photo_url: "",
                        cover_photo_url: ""
                    });
                    createdUser = null;
                } catch (error) {
                    if (createdUser) {
                        try {
                            await deleteUser(createdUser);
                        } catch (cleanupError) {
                            console.error("Gagal membatalkan akun pegawai setelah data profil gagal disimpan:", cleanupError);
                            throw new Error("Data pegawai gagal disimpan dan akun login tidak dapat dibatalkan otomatis. Hubungi administrator sebelum mencoba lagi.");
                        }
                    }
                    throw error;
                } finally {
                    try { await signOut(secondaryAuth); } catch (error) { console.error("Gagal mengakhiri sesi pembuatan akun sementara:", error); }
                    try { await deleteApp(secondaryApp); } catch (error) { console.error("Gagal membersihkan aplikasi Firebase sementara:", error); }
                }
                tampilkanNotifikasi("Akun dan data pegawai berhasil ditambahkan. Pegawai wajib mengganti password saat login pertama.", "success");
            }

            sdmDrawer.close();
            resetEmployeeForm();
        } catch (error) {
            console.error(error);
            const message = error.code === "auth/email-already-in-use"
                ? "Email tersebut sudah digunakan oleh akun Firebase lain."
                : error.code === "auth/weak-password"
                    ? "Password terlalu lemah (minimal 6 karakter)."
                    : error.code === "auth/invalid-email"
                        ? "Format email tidak valid."
                        : error.message || "Gagal menyimpan data pegawai.";
            tampilkanNotifikasi(message, "error");
        } finally {
            setTombolLoading("btn-simpan-pegawai", false, editIdInput.value ? "Simpan Perubahan" : "Simpan Data Pegawai");
        }
    };

    // 7. TABEL REALTIME PEGAWAI (4 Kolom Rapi + Aksi Drawer)
    const pegawaiRef = collection(db, "pegawai");
    unsubscribeDormSnapshot = onSnapshot(collection(db, "asrama"), (snapshot) => {
        registeredDorms = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderPengasuhDormSelect(newDormInput.value);
    }, (error) => {
        console.error("Gagal memuat Master Data Asrama:", error);
        registeredDorms = [];
        renderPengasuhDormSelect(newDormInput.value);
    });

    const sdmSearch = document.getElementById("sdm-filter-search");
    const sdmRoleFilter = document.getElementById("sdm-filter-role");
    const sdmCountLabel = document.getElementById("sdm-filter-count");
    let visibleEmployees = [];

    const populateRoleFilter = () => {
        if (!sdmRoleFilter) return;
        const prev = sdmRoleFilter.value;
        const list = employeeRoleList().filter((r) => r !== "Super Admin");
        sdmRoleFilter.innerHTML = `<option value="">Semua Jabatan</option>${list.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("")}`;
        if (prev && list.includes(prev)) sdmRoleFilter.value = prev;
    };
    populateRoleFilter();
    roleFilterListener = populateRoleFilter;
    window.addEventListener("role-permissions-updated", roleFilterListener);

    const renderEmployeesTable = () => {
        const keyword = (sdmSearch?.value || "").trim().toLowerCase();
        const roleFilterVal = sdmRoleFilter?.value || "";
        const filtered = visibleEmployees.filter(({ data, employeeRoles }) => {
            if (roleFilterVal && !employeeRoles.includes(roleFilterVal)) return false;
            if (keyword) {
                const hay = [data.nama, data.email, data.no_wa, data.nik, data.asrama, data.alamat, employeeRoles.join(" ")].join(" ").toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });

        if (sdmCountLabel) {
            sdmCountLabel.textContent = visibleEmployees.length
                ? `Menampilkan ${filtered.length} dari ${visibleEmployees.length} pegawai`
                : "";
        }

        tabelPegawai.innerHTML = "";
        if (!filtered.length) {
            tabelPegawai.innerHTML = `<tr><td colspan="4" class="text-center text-muted">${visibleEmployees.length ? "Tidak ada pegawai yang cocok dengan filter." : "Belum ada pegawai. Akun Super Admin dan akun anak tidak ditampilkan dalam daftar ini."}</td></tr>`;
            return;
        }

        filtered.forEach(({ id, data, employeeRoles }) => {
            const safePhoto = /^https:\/\//i.test(String(data.profile_photo_url || "")) ? data.profile_photo_url : "";
            const avatarSrc = safePhoto || buildLocalAvatarDataUri(data.nama || "MY", 84);
            const isImported = data.jenis_akun === "impor";
            const dormBadge = employeeRoles.includes("Pengasuh")
                ? `<br><small class="cell-meta"><i class="fas fa-bed"></i> ${escapeHtml(data.asrama || "Asrama belum diatur")}</small>`
                : "";
            const nikLine = data.nik ? `<br><small class="cell-meta">NIK: ${escapeHtml(data.nik)}</small>` : "";

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>
                    <div class="sdm-emp-cell">
                        <img src="${escapeHtml(avatarSrc)}" alt="" class="sdm-emp-avatar" loading="lazy">
                        <div class="sdm-emp-copy">
                            <strong>${escapeHtml(data.nama || "-")}</strong>
                            <small class="cell-meta">${escapeHtml(data.email || "-")}</small>
                            ${isImported
                                ? `<span class="badge-soft-warn">Data impor (belum punya akun login)</span>`
                                : data.must_change_password === true
                                    ? `<span class="badge-soft-warn">Wajib ganti password</span>`
                                    : ""}
                        </div>
                    </div>
                </td>
                <td>
                    <span class="ui-badge ui-badge-emerald">${employeeRoles.map(escapeHtml).join(" · ")}</span>
                    ${dormBadge}
                </td>
                <td>
                    <span class="cell-num">${escapeHtml(data.no_wa || "-")}</span>
                    ${nikLine}
                </td>
                <td>
                    <div class="action-btn-group">
                        <button type="button" class="btn-secondary btn-sm btn-detail-pegawai" data-id="${escapeHtml(id)}" title="Lihat data lengkap"><i class="fas fa-eye"></i> Detail</button>
                        ${canManageEmployees ? `
                            <button type="button" class="btn-secondary btn-sm btn-edit-pegawai" data-id="${escapeHtml(id)}" title="Edit biodata & jabatan"><i class="fas fa-pen"></i> Edit</button>
                            <button type="button" class="btn-icon btn-reset-pegawai" data-id="${escapeHtml(id)}" title="Reset password"><i class="fas fa-key"></i></button>
                            <button type="button" class="btn-icon text-danger btn-hapus" data-id="${escapeHtml(id)}" title="Hapus pegawai"><i class="fas fa-trash"></i></button>
                        ` : ""}
                    </div>
                </td>
            `;
            tabelPegawai.appendChild(tr);
        });

        tabelPegawai.querySelectorAll(".btn-detail-pegawai").forEach((btn) => {
            btn.onclick = () => {
                const entry = visibleEmployees.find((item) => item.id === btn.dataset.id);
                if (entry) openDetailDrawer(entry.id, entry.data);
            };
        });
        tabelPegawai.querySelectorAll(".btn-edit-pegawai").forEach((btn) => {
            btn.onclick = () => {
                const entry = visibleEmployees.find((item) => item.id === btn.dataset.id);
                if (entry) openEditEmployeeDrawer(entry.id, entry.data);
            };
        });
        tabelPegawai.querySelectorAll(".btn-reset-pegawai").forEach((btn) => {
            btn.onclick = () => {
                const entry = visibleEmployees.find((item) => item.id === btn.dataset.id);
                if (entry) openResetPasswordDrawer(entry.id, entry.data);
            };
        });
        tabelPegawai.querySelectorAll(".btn-hapus").forEach((btn) => {
            btn.onclick = async () => {
                const idHapus = btn.dataset.id;
                if (confirm("Hapus profil pegawai ini dari portal?\n\nCatatan: Akses portal langsung dicabut, namun akun email di Firebase Authentication tetap tersimpan di Firebase Console bila perlu dihapus permanen.")) {
                    try {
                        await deleteDoc(doc(db, "pegawai", idHapus));
                        tampilkanNotifikasi("Pegawai dihapus dari portal.", "success");
                    } catch (error) {
                        console.error("Gagal menghapus data pegawai:", error);
                        tampilkanNotifikasi("Gagal menghapus pegawai. Periksa hak akses dan status akun.", "error");
                    }
                }
            };
        });
    };

    sdmSearch?.addEventListener("input", renderEmployeesTable);
    sdmRoleFilter?.addEventListener("change", renderEmployeesTable);

    const accessSettingsPromise = getDoc(doc(db, "pengaturan", "otoritas"))
        .then((snapshot) => snapshot.exists() ? snapshot.data().roles || {} : {});
    unsubscribeEmployeeSnapshot = onSnapshot(pegawaiRef, (snapshot) => {
        accessSettingsPromise.then((configuredRoles) => {
            snapshot.docChanges().forEach((change) => {
                const directoryRef = doc(db, "pegawai_email", change.doc.id);
                const musyrifDirRef = doc(db, "musyrif_direktori", change.doc.id);
                if (change.type === "removed") {
                    deleteDoc(directoryRef).catch((error) => {
                        console.error("Gagal menghapus entri direktori pegawai:", error);
                        tampilkanNotifikasi("Gagal memperbarui direktori email pegawai.", "error");
                    });
                    if (canManageEmployees) {
                        deleteDoc(musyrifDirRef).catch((error) => {
                            console.error("Gagal menghapus entri direktori musyrif:", error);
                        });
                    }
                    return;
                }

                const employee = change.doc.data();
                const employeeRoles = getEmployeeRoles(employee);
                if (canManageEmployees && employee.jenis_akun !== "anak"
                    && employeeRoles.some((role) => roleCanUseInternalMail(role, configuredRoles))
                    && employee.nama && employee.email) {
                    setDoc(directoryRef, {
                        nama: employee.nama,
                        email: employee.email,
                        role: employee.role,
                        roles: employeeRoles,
                        updated_at: serverTimestamp()
                    }).catch((error) => {
                        console.error("Gagal menyinkronkan pegawai ke direktori email:", error);
                        tampilkanNotifikasi("Gagal memperbarui daftar penerima email.", "error");
                    });
                } else if (canManageEmployees) {
                    deleteDoc(directoryRef).catch((error) => {
                        console.error("Gagal menyinkronkan hak akses direktori email:", error);
                    });
                }

                // Sinkronkan direktori Musyrif minimal (nama + asrama saja, tanpa kontak pribadi)
                if (canManageEmployees) {
                    if (employee.jenis_akun !== "anak"
                        && employeeRoles.includes("Musyrif")
                        && String(employee.nama || "").trim()) {
                        setDoc(musyrifDirRef, {
                            nama: employee.nama,
                            asrama: employee.asrama || "",
                            updated_at: serverTimestamp()
                        }).catch((error) => {
                            console.error("Gagal menyinkronkan direktori musyrif:", error);
                        });
                    } else {
                        deleteDoc(musyrifDirRef).catch((error) => {
                            console.error("Gagal membersihkan direktori musyrif:", error);
                        });
                    }
                }
            });
        }).catch((error) => {
            console.error("Gagal memuat hak akses untuk direktori email:", error);
            tampilkanNotifikasi("Gagal memuat pengaturan hak akses direktori email.", "error");
        });

        visibleEmployees = [];
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const employeeRoles = getEmployeeRoles(data);
            if (employeeRoles.includes("Super Admin") || data.jenis_akun === "anak") return;
            visibleEmployees.push({ id: docSnap.id, data, employeeRoles });
        });
        visibleEmployees.sort((a, b) => String(a.data.nama || "").localeCompare(String(b.data.nama || ""), "id"));
        renderEmployeesTable();
    }, (error) => {
        console.error(error);
        tabelPegawai.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Gagal memuat data pegawai.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data pegawai. Periksa koneksi dan izin akses.", "error");
    });
}
