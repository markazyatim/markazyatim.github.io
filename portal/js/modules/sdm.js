// portal/js/modules/sdm.js

import { auth, createIsolatedAuthApp, db } from '../config/firebase.js';
import { deleteApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import {
    createUserWithEmailAndPassword,
    deleteUser,
    getAuth,
    inMemoryPersistence,
    setPersistence,
    signOut
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { collection, onSnapshot, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading, setupSlideDrawer } from '../utils/ui.js?v=20261221-5';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261221-5';
import { daftarJabatanPortal } from '../auth/rbac.js?v=20261221-5';
import { roleCanUseInternalMail } from '../utils/mail-directory.js';

let unsubscribeEmployeeSnapshot;
let unsubscribeDormSnapshot;
let rolePermissionsListener;
let roleFilterListener;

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
    const tabelPegawai = document.getElementById("tabel-pegawai");
    const viewSdm = document.getElementById("view-sdm");
    if (!document.getElementById("sdm-filter-bar")) {
        tabelPegawai.closest(".card")?.insertAdjacentHTML("afterbegin", `
            <div id="sdm-filter-bar" class="table-filter-bar">
                <input type="search" id="sdm-filter-search" placeholder="Cari nama, email, nomor WA, atau asrama..." aria-label="Cari pegawai">
                <select id="sdm-filter-role" aria-label="Filter jabatan"><option value="">Semua Jabatan</option></select>
                <span id="sdm-filter-count" class="table-filter-count"></span>
            </div>
        `);
    }
    pasangImporEkspor({
        root: tabelPegawai.closest(".card"),
        beforeSelector: "#sdm-filter-bar",
        collectionName: "pegawai",
        fields: ["nama", "email", "no_wa", "role", "roles", "asrama", "nik", "tempat_lahir", "tanggal_lahir", "jenis_kelamin", "alamat", "pendidikan", "kontak_darurat", "created_at"],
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
        importNote.textContent = "Impor hanya menambahkan data pegawai. Gunakan Tambah Pegawai untuk membuat akun login dan data pegawai sekaligus.";
        viewSdm.querySelector("[data-transfer-group]")?.after(importNote);
    }

    // 1. BUAT FORM TAMBAH PEGAWAI (Disuntikkan ke HTML)
    // Kita buat form ini tersembunyi, dan akan muncul saat tombol "Tambah Pegawai" diklik
    if (!document.getElementById("form-tambah-pegawai-container")) {
        const formHTML = `
            <div id="form-tambah-pegawai-container" class="hidden" role="dialog" aria-modal="true" aria-labelledby="form-pegawai-heading">
                <div class="drawer-header">
                    <h3 id="form-pegawai-heading">Tambah Pegawai Baru</h3>
                    <button type="button" id="btn-close-pegawai-drawer" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body">
                    <p class="page-sub" style="margin-bottom:16px;">Password awal akun adalah nama lengkap pegawai (minimal 6 karakter). Minta pegawai menggantinya melalui halaman Profil Saya setelah masuk.</p>
                    <form id="form-tambah-pegawai">
                        <div class="form-grid-2">
                            <div class="form-group">
                                <label for="input-nama-pegawai">Nama Lengkap</label>
                                <input type="text" id="input-nama-pegawai" minlength="6" required>
                            </div>
                            <div class="form-group">
                                <label for="input-email-pegawai">Email (Untuk Login)</label>
                                <input type="email" id="input-email-pegawai" required>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="input-wa-pegawai">Nomor WhatsApp</label>
                            <input type="text" id="input-wa-pegawai" required>
                        </div>
                        <fieldset class="form-group employee-role-options">
                            <legend>Jabatan (pilih maksimal 3)</legend>
                            <div id="input-roles-pegawai"></div>
                        </fieldset>
                        <div id="input-asrama-pengasuh-wrap" class="form-group employee-asrama-field" hidden>
                            <label for="input-asrama-pengasuh">Asrama Pengasuh</label>
                            <input id="input-asrama-pengasuh" name="asrama" list="employee-asrama-options" maxlength="100">
                            <small>Gunakan nama asrama yang sama dengan Buku Induk Anak.</small>
                        </div>
                    </form>
                </div>
                <div class="drawer-footer">
                    <button type="button" id="btn-batal-pegawai" class="btn-secondary">Batal</button>
                    <button type="submit" form="form-tambah-pegawai" id="btn-simpan-pegawai" class="btn-primary">Simpan Data Pegawai</button>
                </div>
            </div>
        `;
        viewSdm.querySelector('.flex-between').insertAdjacentHTML('afterend', formHTML);
    }
    if (!document.getElementById("employee-asrama-options")) {
        viewSdm.insertAdjacentHTML("beforeend", `<datalist id="employee-asrama-options"></datalist>`);
    }
    const roleOptions = document.getElementById("input-roles-pegawai");
    const employeeRoleList = () => daftarJabatanPortal().filter((role) => role !== "Anak Asuh");
    const newDormField = document.getElementById("input-asrama-pengasuh-wrap");
    const newDormInput = document.getElementById("input-asrama-pengasuh");
    const updateNewDormRequirement = () => {
        const selected = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
        const requiresDorm = selected.includes("Pengasuh");
        newDormField.hidden = !requiresDorm;
        newDormInput.required = requiresDorm;
    };
    const populateRoles = () => {
        const selectedRoles = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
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
                const selected = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
                roleOptions.querySelectorAll("input").forEach((input) => {
                    input.disabled = selected.includes("Super Admin") && input.value !== "Super Admin"
                        || input.value === "Super Admin" && selected.some((item) => item !== "Super Admin");
                });
                updateNewDormRequirement();
            });
            roleOptions.appendChild(label);
        });
        const selected = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
        roleOptions.querySelectorAll("input").forEach((input) => {
            input.disabled = selected.includes("Super Admin") && input.value !== "Super Admin"
                || input.value === "Super Admin" && selected.some((item) => item !== "Super Admin");
        });
        updateNewDormRequirement();
    };
    populateRoles();
    rolePermissionsListener = populateRoles;
    window.addEventListener("role-permissions-updated", rolePermissionsListener);

    // 2. LOGIKA BUKA/TUTUP DRAWER FORM
    const btnTambah = viewSdm.querySelector(".flex-between .btn-primary");
    const formContainer = document.getElementById("form-tambah-pegawai-container");
    const btnBatal = document.getElementById("btn-batal-pegawai");
    const btnCloseDrawer = document.getElementById("btn-close-pegawai-drawer");
    const formPegawai = document.getElementById("form-tambah-pegawai");

    btnTambah.hidden = !canManageEmployees;
    if (!canManageEmployees) {
        const importToolbar = viewSdm.querySelector("[data-transfer-group]");
        importToolbar?.querySelector(".data-import-label")?.setAttribute("hidden", "");
        importToolbar?.querySelector("[data-import]")?.setAttribute("hidden", "");
    }

    const resetNewEmployeeForm = () => {
        formPegawai.reset();
        roleOptions.querySelectorAll("input").forEach((input) => {
            input.checked = false;
            input.disabled = false;
        });
        updateNewDormRequirement();
    };
    const sdmDrawer = setupSlideDrawer(formContainer, { onClose: resetNewEmployeeForm });
    btnTambah.onclick = () => {
        if (!canManageEmployees) return;
        resetNewEmployeeForm();
        sdmDrawer.open();
        setTimeout(() => document.getElementById("input-nama-pegawai")?.focus(), 120);
    };
    btnBatal.onclick = () => {
        sdmDrawer.close();
        resetNewEmployeeForm();
    };
    if (btnCloseDrawer) {
        btnCloseDrawer.onclick = () => {
            sdmDrawer.close();
            resetNewEmployeeForm();
        };
    }

    // 3. LOGIKA SIMPAN DATA KE FIREBASE
    formPegawai.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-pegawai", true, "Simpan Data Pegawai");

        try {
            // Ambil referensi koleksi "pegawai" di Firestore
            const nama = document.getElementById("input-nama-pegawai").value.trim();
            const email = document.getElementById("input-email-pegawai").value.trim();
            const noWa = document.getElementById("input-wa-pegawai").value.trim();
            const roles = [...roleOptions.querySelectorAll("input:checked")].map((input) => input.value);
            const role = roles[0];
            const asrama = newDormInput.value.trim();
            if (!roles.length) throw new Error("Pilih setidaknya satu jabatan.");
            if (roles.length > 3) throw new Error("Satu akun dapat memegang maksimal 3 jabatan.");
            if (roles.includes("Super Admin") && roles.length > 1) throw new Error("Super Admin tidak dapat digabung dengan jabatan lain.");
            if (roles.includes("Pengasuh") && !asrama) throw new Error("Isi asrama untuk pegawai dengan jabatan Pengasuh.");
            if (nama.length < 6) throw new Error("Nama lengkap minimal 6 karakter karena digunakan sebagai password awal.");
            if (!auth.currentUser) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            if (!canManageEmployees) throw new Error("Hanya Super Admin yang dapat menambahkan pegawai.");

            const secondaryApp = createIsolatedAuthApp();
            const secondaryAuth = getAuth(secondaryApp);
            let createdUser = null;
            try {
                await setPersistence(secondaryAuth, inMemoryPersistence);
                const credential = await createUserWithEmailAndPassword(secondaryAuth, email, nama);
                createdUser = credential.user;
                await setDoc(doc(db, "pegawai", createdUser.uid), {
                    nama,
                    email,
                    no_wa: noWa,
                    role,
                    roles,
                    ...(roles.includes("Pengasuh") ? { asrama } : {}),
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
                try {
                    await signOut(secondaryAuth);
                } catch (error) {
                    console.error("Gagal mengakhiri sesi pembuatan akun sementara:", error);
                }
                try {
                    await deleteApp(secondaryApp);
                } catch (error) {
                    console.error("Gagal membersihkan aplikasi Firebase sementara:", error);
                }
            }

            tampilkanNotifikasi("Akun dan data pegawai berhasil ditambahkan. Password awal adalah nama lengkap pegawai.", "success");
            sdmDrawer.close();
            resetNewEmployeeForm();

        } catch (error) {
            console.error(error);
            const message = error.code === "auth/email-already-in-use"
                ? "Email tersebut sudah digunakan oleh akun Firebase lain."
                : error.code === "auth/weak-password"
                    ? "Nama terlalu pendek untuk menjadi password awal (minimal 6 karakter)."
                    : error.message || "Gagal membuat akun dan data pegawai.";
            tampilkanNotifikasi(message, "error");
        } finally {
            setTombolLoading("btn-simpan-pegawai", false, "Simpan Data Pegawai");
        }
    };

    // 4. LOGIKA TAMPILKAN TABEL SECARA REALTIME (onSnapshot)
    const pegawaiRef = collection(db, "pegawai");
    if (canManageEmployees) {
        unsubscribeDormSnapshot = onSnapshot(collection(db, "anak"), (snapshot) => {
            const dormNames = [...new Set(snapshot.docs
                .map((child) => String(child.data().asrama || "").trim())
                .filter(Boolean))].sort((first, second) => first.localeCompare(second, "id"));
            const dormOptions = document.getElementById("employee-asrama-options");
            dormOptions.replaceChildren(...dormNames.map((name) => {
                const option = document.createElement("option");
                option.value = name;
                return option;
            }));
        }, (error) => {
            console.error("Gagal memuat saran asrama dari Buku Induk:", error);
            tampilkanNotifikasi("Gagal memuat daftar asrama dari Buku Induk Anak.", "error");
        });
    }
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
                const hay = [data.nama, data.email, data.no_wa, data.asrama, employeeRoles.join(" ")].join(" ").toLowerCase();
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
            tabelPegawai.innerHTML = `<tr><td colspan="3" class="text-center text-muted">${visibleEmployees.length ? "Tidak ada pegawai yang cocok dengan filter." : "Belum ada pegawai. Akun Super Admin dan akun anak tidak ditampilkan dalam daftar ini."}</td></tr>`;
            return;
        }

        filtered.forEach(({ id, data, employeeRoles }) => {
            const details = [
                ["Email", data.email], ["Nomor WhatsApp", data.no_wa], ["NIK", data.nik],
                ["Asrama Pengasuh", data.asrama],
                ["Tempat lahir", data.tempat_lahir], ["Tanggal lahir", data.tanggal_lahir],
                ["Jenis kelamin", data.jenis_kelamin], ["Alamat", data.alamat],
                ["Pendidikan", data.pendidikan], ["Kontak darurat", data.kontak_darurat]
            ].map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value || "-")}</p>`).join("");
            const roleCheckboxes = employeeRoleList().map((role) => `
                <label class="employee-role-option">
                    <input type="checkbox" name="role" value="${escapeHtml(role)}" ${employeeRoles.includes(role) ? "checked" : ""}>
                    <span>${escapeHtml(role)}</span>
                </label>`).join("");
            
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>
                    <strong>${escapeHtml(data.nama)}</strong><br>
                    <span class="cell-meta">${escapeHtml(data.email)} · ${escapeHtml(data.no_wa || "-")}</span>
                    ${data.jenis_akun === "impor" ? `<br><span class="badge-soft-warn">Data impor (belum punya akun login)</span>` : ""}
                </td>
                <td>
                    <span class="ui-badge ui-badge-emerald">
                        ${employeeRoles.map(escapeHtml).join(" · ")}
                    </span>
                </td>
                <td>
                    <details class="employee-row-details">
                        <summary>Lihat data lengkap</summary>
                        <div class="employee-row-detail-grid">${details}<p><strong>Jenis akun:</strong> ${escapeHtml(data.jenis_akun || "Pegawai")}</p></div>
                    </details>
                    ${canManageEmployees ? `<details class="employee-row-details employee-inline-edit">
                        <summary>Edit biodata</summary>
                        <form data-employee-profile="${escapeHtml(id)}">
                            <label>Nama lengkap<input name="nama" value="${escapeHtml(data.nama || "")}" minlength="2" required></label>
                            <label>Nomor WA<input name="no_wa" value="${escapeHtml(data.no_wa || "")}"></label>
                            <label>NIK<input name="nik" value="${escapeHtml(data.nik || "")}"></label>
                            <label>Jenis kelamin
                                <select name="jenis_kelamin">
                                    <option value="" ${!data.jenis_kelamin ? "selected" : ""}>Belum dipilih</option>
                                    <option value="Laki-laki" ${data.jenis_kelamin === "Laki-laki" ? "selected" : ""}>Laki-laki</option>
                                    <option value="Perempuan" ${data.jenis_kelamin === "Perempuan" ? "selected" : ""}>Perempuan</option>
                                </select>
                            </label>
                            <label>Pendidikan terakhir<input name="pendidikan" value="${escapeHtml(data.pendidikan || "")}"></label>
                            <label>Alamat<input name="alamat" value="${escapeHtml(data.alamat || "")}"></label>
                            <label>Kontak darurat<input name="kontak_darurat" value="${escapeHtml(data.kontak_darurat || "")}"></label>
                            <button type="submit" class="btn-primary">Simpan Biodata</button>
                        </form>
                    </details>
                    <details class="employee-role-editor">
                        <summary>Ubah jabatan</summary>
                        <form data-employee-roles="${escapeHtml(id)}">
                            <div class="employee-role-edit-options">${roleCheckboxes}</div>
                            <div class="form-group employee-asrama-field" data-employee-dorm-field hidden>
                                <label>Asrama Pengasuh<input name="asrama" list="employee-asrama-options" value="${escapeHtml(data.asrama || "")}" maxlength="100"></label>
                                <small>Gunakan nama asrama yang sama dengan Buku Induk Anak.</small>
                            </div>
                            <button type="submit" class="btn-primary">Simpan Jabatan</button>
                        </form>
                    </details>
                    <button class="btn-icon text-danger btn-hapus" data-id="${escapeHtml(id)}" title="Hapus"><i class="fas fa-trash"></i></button>` : ""}
                </td>
            `;
            tabelPegawai.appendChild(tr);
        });

        viewSdm.querySelectorAll("[data-employee-profile]").forEach((form) => {
            form.onsubmit = async (event) => {
                event.preventDefault();
                const empId = form.dataset.employeeProfile;
                const fd = new FormData(form);
                const nama = String(fd.get("nama") || "").trim();
                if (nama.length < 2) {
                    tampilkanNotifikasi("Nama lengkap minimal 2 karakter.", "error");
                    return;
                }
                const button = form.querySelector("button[type='submit']");
                button.disabled = true;
                try {
                    await setDoc(doc(db, "pegawai", empId), {
                        nama,
                        no_wa: String(fd.get("no_wa") || "").trim(),
                        nik: String(fd.get("nik") || "").trim(),
                        jenis_kelamin: String(fd.get("jenis_kelamin") || "").trim(),
                        pendidikan: String(fd.get("pendidikan") || "").trim(),
                        alamat: String(fd.get("alamat") || "").trim(),
                        kontak_darurat: String(fd.get("kontak_darurat") || "").trim(),
                        updated_by: auth.currentUser.uid
                    }, { merge: true });
                    tampilkanNotifikasi("Biodata pegawai berhasil diperbarui.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui biodata pegawai. Periksa hak akses.", "error");
                } finally {
                    button.disabled = false;
                }
            };
        });

        viewSdm.querySelectorAll("[data-employee-roles]").forEach((form) => {
            const dormField = form.querySelector("[data-employee-dorm-field]");
            const dormInput = form.querySelector("[name='asrama']");
            const roleInputs = [...form.querySelectorAll("input[name='role']")];
            const updateDormRequirement = () => {
                const selected = roleInputs.filter((input) => input.checked).map((input) => input.value);
                roleInputs.forEach((input) => {
                    input.disabled = (selected.includes("Super Admin") && input.value !== "Super Admin")
                        || (input.value === "Super Admin" && selected.some((item) => item !== "Super Admin"));
                });
                const requiresDorm = selected.includes("Pengasuh");
                dormField.hidden = !requiresDorm;
                dormInput.required = requiresDorm;
            };
            roleInputs.forEach((input) => {
                input.addEventListener("change", () => {
                    if (roleInputs.filter((item) => item.checked).length > 3) {
                        input.checked = false;
                        tampilkanNotifikasi("Satu akun dapat memegang maksimal 3 jabatan.", "error");
                    }
                    updateDormRequirement();
                });
            });
            updateDormRequirement();
            form.onsubmit = async (event) => {
                event.preventDefault();
                const roles = roleInputs.filter((input) => input.checked).map((input) => input.value);
                const asrama = dormInput.value.trim();
                if (!roles.length || roles.length > 3 || (roles.includes("Super Admin") && roles.length > 1)) {
                    tampilkanNotifikasi("Pilih 1–3 jabatan. Super Admin harus menjadi satu-satunya jabatan.", "error");
                    return;
                }
                if (roles.includes("Pengasuh") && !asrama) {
                    tampilkanNotifikasi("Isi asrama untuk pegawai dengan jabatan Pengasuh.", "error");
                    return;
                }
                try {
                    await setDoc(doc(db, "pegawai", form.dataset.employeeRoles), {
                        role: roles[0],
                        roles,
                        asrama: roles.includes("Pengasuh") ? asrama : "",
                        updated_by: auth.currentUser.uid
                    }, { merge: true });
                    tampilkanNotifikasi("Jabatan pegawai berhasil diperbarui.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui jabatan pegawai. Periksa hak akses.", "error");
                }
            };
        });

        // Pasang fungsi hapus hanya pada tombol hapus milik modul SDM
        viewSdm.querySelectorAll(".btn-hapus").forEach(btn => {
            btn.onclick = async (e) => {
                const idHapus = e.currentTarget.getAttribute("data-id");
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
                if (change.type === "removed") {
                    deleteDoc(directoryRef).catch((error) => {
                        console.error("Gagal menghapus entri direktori pegawai:", error);
                        tampilkanNotifikasi("Gagal memperbarui direktori email pegawai.", "error");
                    });
                    return;
                }

                const employee = change.doc.data();
                const employeeRoles = Array.isArray(employee.roles) ? employee.roles : [employee.role].filter(Boolean);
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
            });
        }).catch((error) => {
            console.error("Gagal memuat hak akses untuk direktori email:", error);
            tampilkanNotifikasi("Gagal memuat pengaturan hak akses direktori email.", "error");
        });

        visibleEmployees = [];
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const employeeRoles = Array.isArray(data.roles) ? data.roles : [data.role].filter(Boolean);
            if (employeeRoles.includes("Super Admin") || data.jenis_akun === "anak") return;
            visibleEmployees.push({ id: docSnap.id, data, employeeRoles });
        });
        visibleEmployees.sort((a, b) => String(a.data.nama || "").localeCompare(String(b.data.nama || ""), "id"));
        renderEmployeesTable();
    }, (error) => {
        console.error(error);
        tabelPegawai.innerHTML = `<tr><td colspan="3" class="text-center text-danger">Gagal memuat data pegawai.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data pegawai. Periksa koneksi dan izin akses.", "error");
    });
}