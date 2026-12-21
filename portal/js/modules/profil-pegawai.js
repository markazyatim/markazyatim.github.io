import { auth, db } from "../config/firebase.js";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, updateProfile } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { uploadImageToCloudinary } from "../config/cloud.js";
import { tampilkanNotifikasi } from "../utils/ui.js";
import { syncEmployeeMailDirectory } from "../utils/mail-directory.js";

const PROFILE_FIELDS = [
    ["nama", "Nama lengkap", "text"],
    ["no_wa", "Nomor WhatsApp", "tel"],
    ["nik", "NIK", "text"],
    ["tempat_lahir", "Tempat lahir", "text"],
    ["tanggal_lahir", "Tanggal lahir", "date"],
    ["jenis_kelamin", "Jenis kelamin", "text"],
    ["alamat", "Alamat", "textarea"],
    ["pendidikan", "Pendidikan terakhir", "text"],
    ["kontak_darurat", "Kontak darurat", "text"]
];

export async function initProfilPegawai() {
    const view = document.getElementById("view-profil-pegawai");
    const user = auth.currentUser;
    if (!user) return;

    view.innerHTML = `
        <div class="employee-cover" id="employee-cover">
            <label class="cover-upload" for="employee-cover-file"><i class="fas fa-camera"></i> Ubah foto sampul</label>
            <input id="employee-cover-file" type="file" accept="image/*" hidden>
        </div>
        <section class="employee-profile-card card">
            <label class="employee-avatar-upload" for="employee-avatar-file">
                <img id="employee-avatar" alt="Foto profil pegawai">
                <span><i class="fas fa-camera"></i> Ubah foto</span>
            </label>
            <input id="employee-avatar-file" type="file" accept="image/*" hidden>
            <div class="employee-profile-heading"><p class="settings-eyebrow">PROFIL PEGAWAI</p><h2 id="employee-profile-name">Memuat profil...</h2><p id="employee-profile-subtitle" class="text-muted"></p></div>
        </section>
        <div class="employee-profile-layout">
            <section class="card">
                <h3>Informasi pegawai</h3>
                <p class="text-muted">Email dan jabatan dikelola oleh administrator. Informasi pribadi dapat diperbarui di bawah ini.</p>
                <div class="employee-profile-details" id="employee-profile-details"></div>
                <form id="employee-profile-form" class="employee-profile-form"></form>
                <button id="employee-profile-save" class="btn-primary" type="submit" form="employee-profile-form">Simpan profil</button>
            </section>
            <section class="card employee-password-card">
                <h3>Keamanan akun</h3>
                <p class="text-muted">Password awal akun adalah nama lengkap Anda. Demi keamanan, segera ganti dengan password pribadi yang kuat.</p>
                <form id="employee-password-form">
                    <div class="form-group"><label for="employee-current-password">Password saat ini</label><div class="password-input-wrap"><input id="employee-current-password" type="password" autocomplete="current-password" required><button type="button" class="password-toggle" data-password-toggle aria-label="Tampilkan password" aria-pressed="false"><i class="fas fa-eye"></i></button></div></div>
                    <div class="form-group"><label for="employee-new-password">Password baru</label><div class="password-input-wrap"><input id="employee-new-password" type="password" minlength="8" autocomplete="new-password" required><button type="button" class="password-toggle" data-password-toggle aria-label="Tampilkan password" aria-pressed="false"><i class="fas fa-eye"></i></button></div><small>Minimal 8 karakter.</small></div>
                    <div class="form-group"><label for="employee-confirm-password">Ulangi password baru</label><div class="password-input-wrap"><input id="employee-confirm-password" type="password" minlength="8" autocomplete="new-password" required><button type="button" class="password-toggle" data-password-toggle aria-label="Tampilkan password" aria-pressed="false"><i class="fas fa-eye"></i></button></div></div>
                    <button class="btn-primary" id="employee-password-save" type="submit">Ganti password</button>
                </form>
            </section>
        </div>
    `;

    const employeeRef = doc(db, "pegawai", user.uid);
    const snapshot = await getDoc(employeeRef);
    if (!snapshot.exists()) {
        tampilkanNotifikasi("Data profil pegawai tidak ditemukan.", "error");
        return;
    }

    const data = snapshot.data();
    const emailLink = document.querySelector('.nav-link[href="#email"]');
    const avatar = document.getElementById("employee-avatar");
    const cover = document.getElementById("employee-cover");
    const name = data.nama || user.displayName || user.email || "Pegawai";
    document.getElementById("employee-profile-name").textContent = name;
    const assignedRoles = Array.isArray(data.roles) ? data.roles : [data.role || "Pegawai"];
    document.getElementById("employee-profile-subtitle").textContent = `${assignedRoles.join(" · ")} · ${data.email || user.email || ""}`;
    const safeProfilePhoto = /^https:\/\//i.test(String(data.profile_photo_url || "")) ? data.profile_photo_url : "";
    const safeCoverPhoto = /^https:\/\//i.test(String(data.cover_photo_url || "")) ? data.cover_photo_url : "";
    avatar.src = safeProfilePhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=087f5b&color=fff&size=240`;
    if (safeCoverPhoto) {
        cover.style.backgroundImage = `linear-gradient(0deg, rgba(9,32,23,.32), rgba(9,32,23,.02)), url("${encodeURI(safeCoverPhoto)}")`;
    }
    const headerAvatar = document.getElementById("header-avatar");
    if (headerAvatar && safeProfilePhoto) {
        const image = document.createElement("img");
        image.src = safeProfilePhoto;
        image.alt = "Foto profil";
        headerAvatar.replaceChildren(image);
    }

    const hiddenFields = new Set([
        "profile_photo_url", "cover_photo_url", "created_at", "updated_at",
        "created_by", "updated_by", "auth_uid", "password", "must_change_password", "anak_uid"
    ]);
    const details = Object.entries(data)
        .filter(([key, value]) => !hiddenFields.has(key) && value !== null && value !== undefined && String(value).trim() !== "" && typeof value !== "object")
        .map(([key, value]) => `<div><span>${escapeHtml(labelFor(key))}</span><strong>${escapeHtml(String(value))}</strong></div>`)
        .join("");
    document.getElementById("employee-profile-details").innerHTML = details || `<p class="text-muted">Belum ada data tambahan.</p>`;
    const profileForm = document.getElementById("employee-profile-form");
    profileForm.innerHTML = PROFILE_FIELDS.map(([key, label, type]) => {
        const value = String(data[key] ?? "");
        let input = "";
        if (type === "textarea") {
            input = `<textarea id="profile-${key}" name="${key}" rows="3">${escapeHtml(value)}</textarea>`;
        } else if (key === "jenis_kelamin") {
            const preset = ["", "Laki-laki", "Perempuan"];
            const extraOption = value && !preset.includes(value)
                ? `<option value="${escapeHtml(value)}" selected>${escapeHtml(value)}</option>`
                : "";
            input = `<select id="profile-${key}" name="${key}">
                <option value="" ${value === "" ? "selected" : ""}>Belum dipilih</option>
                <option value="Laki-laki" ${value === "Laki-laki" ? "selected" : ""}>Laki-laki</option>
                <option value="Perempuan" ${value === "Perempuan" ? "selected" : ""}>Perempuan</option>
                ${extraOption}
            </select>`;
        } else {
            input = `<input id="profile-${key}" name="${key}" type="${type}" value="${escapeHtml(value)}"${key === "nama" ? " required" : ""}>`;
        }
        return `<div class="form-group"><label for="profile-${key}">${label}</label>${input}</div>`;
    }).join("");

    profileForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = document.getElementById("employee-profile-save");
        button.disabled = true;
        try {
            const changes = Object.fromEntries(PROFILE_FIELDS.map(([key]) => [
                key,
                (profileForm.querySelector(`[name="${key}"]`)?.value || "").trim()
            ]));
            if (changes.nama.length < 2) throw new Error("Nama lengkap harus diisi minimal 2 karakter.");
            await updateDoc(employeeRef, { ...changes, updated_by: user.uid });
            if (emailLink && emailLink.parentElement.style.display !== "none") {
                await syncEmployeeMailDirectory(user.uid, { ...data, ...changes });
            }
            await updateProfile(user, { displayName: changes.nama });
            document.getElementById("employee-profile-name").textContent = changes.nama;
            document.getElementById("user-name-display").textContent = changes.nama;
            tampilkanNotifikasi("Profil berhasil diperbarui.", "success");
            await initProfilPegawai();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan profil.", "error");
        } finally {
            button.disabled = false;
        }
    });

    document.getElementById("employee-password-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const currentPassword = document.getElementById("employee-current-password").value;
        const newPassword = document.getElementById("employee-new-password").value;
        const confirmation = document.getElementById("employee-confirm-password").value;
        if (newPassword.length < 8) {
            tampilkanNotifikasi("Password baru minimal 8 karakter.", "error");
            return;
        }
        if (newPassword !== confirmation) {
            tampilkanNotifikasi("Konfirmasi password baru tidak cocok.", "error");
            return;
        }
        const button = document.getElementById("employee-password-save");
        button.disabled = true;
        try {
            const credential = EmailAuthProvider.credential(user.email, currentPassword);
            await reauthenticateWithCredential(user, credential);
            await updatePassword(user, newPassword);
            event.currentTarget.reset();
            tampilkanNotifikasi("Password berhasil diganti.", "success");
        } catch (error) {
            console.error(error);
            const message = error.code === "auth/wrong-password" || error.code === "auth/invalid-credential"
                ? "Password saat ini tidak sesuai."
                : error.code === "auth/weak-password"
                    ? "Gunakan password yang lebih kuat."
                    : "Gagal mengganti password. Silakan masuk ulang jika sesi Anda sudah kedaluwarsa.";
            tampilkanNotifikasi(message, "error");
        } finally {
            button.disabled = false;
        }
    });

    for (const [inputId, field, context] of [
        ["employee-avatar-file", "profile_photo_url", "employee_profile"],
        ["employee-cover-file", "cover_photo_url", "employee_cover"]
    ]) {
        document.getElementById(inputId).addEventListener("change", async (event) => {
            const file = event.currentTarget.files?.[0];
            if (!file) return;
            try {
                const uploaded = await uploadImageToCloudinary(file, context);
                await updateDoc(employeeRef, { [field]: uploaded.url, updated_by: user.uid });
                if (field === "profile_photo_url") {
                    avatar.src = uploaded.url;
                    if (headerAvatar) {
                        const image = document.createElement("img");
                        image.src = uploaded.url;
                        image.alt = "Foto profil";
                        headerAvatar.replaceChildren(image);
                    }
                }
                else cover.style.backgroundImage = `linear-gradient(0deg, rgba(9,32,23,.32), rgba(9,32,23,.02)), url("${uploaded.url}")`;
                tampilkanNotifikasi(field === "profile_photo_url" ? "Foto profil diperbarui." : "Foto sampul diperbarui.", "success");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi(error.message || "Gagal memperbarui foto.", "error");
            } finally {
                event.currentTarget.value = "";
            }
        });
    }
}

function labelFor(field) {
    return field.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}
