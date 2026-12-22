// portal/js/auth/login.js

import { auth, db } from '../config/firebase.js';
import {
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    signOut,
    onAuthStateChanged,
    updatePassword
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

import { tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js?v=20261221-5';
import { aturIzinRole, terapkanHakAkses } from './rbac.js?v=20261221-5';

let cachedSessionInfo = null;

function updateHeaderAvatar(photoUrl, name = "Pegawai") {
    const headerAvatar = document.getElementById("header-avatar");
    if (!headerAvatar) return;
    if (/^https:\/\//i.test(String(photoUrl || ""))) {
        const img = document.createElement("img");
        img.src = photoUrl;
        img.alt = `Foto ${name}`;
        headerAvatar.replaceChildren(img);
    } else {
        headerAvatar.innerHTML = '<i class="fas fa-user"></i>';
    }
}

async function loadEmployeeSessionData(uid, useCache = false) {
    const now = Date.now();
    if (useCache && cachedSessionInfo && cachedSessionInfo.uid === uid && (now - cachedSessionInfo.ts) < 8000) {
        return cachedSessionInfo;
    }
    const [pegawaiSnap, roleSettings] = await Promise.all([
        getDoc(doc(db, "pegawai", uid)),
        getDoc(doc(db, "pengaturan", "otoritas"))
    ]);
    const result = {
        uid,
        ts: now,
        exists: pegawaiSnap.exists(),
        pegawaiData: pegawaiSnap.exists() ? pegawaiSnap.data() : null,
        rolesMap: roleSettings.exists() ? (roleSettings.data().roles || {}) : {}
    };
    cachedSessionInfo = result;
    return result;
}

/**
 * Fungsi untuk melakukan Login
 */
export async function prosesLogin(email, password) {
    try {
        setTombolLoading("btn-login", true, "Masuk Aplikasi");

        // 1. Cek email dan password ke server Firebase
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        const session = await loadEmployeeSessionData(user.uid, false);
        if (!session.exists) {
            cachedSessionInfo = null;
            await signOut(auth);
            tampilkanNotifikasi("Belum ada data pegawai untuk akun ini. Hubungi Super Admin.", "error");
            return { ok: false, mustChangePassword: false };
        }
        const pegawaiData = session.pegawaiData;
        if (pegawaiData.jenis_akun === "anak") {
            window.location.replace("../portal-anak/");
            return { ok: false, mustChangePassword: false };
        }
        aturIzinRole(session.rolesMap);

        const employeeRoles = Array.isArray(pegawaiData.roles)
            ? pegawaiData.roles
            : [pegawaiData.role];
        const nama = pegawaiData.nama;
        const mustChangePassword = pegawaiData.must_change_password === true;

        terapkanHakAkses(employeeRoles);

        // 4. Ubah teks & foto profil di Header dan Sidebar
        document.getElementById("user-name-display").textContent = nama;
        document.getElementById("user-role-badge").textContent = employeeRoles.join(" · ");
        updateHeaderAvatar(pegawaiData.profile_photo_url, nama);

        tampilkanNotifikasi(
            mustChangePassword
                ? "Login berhasil. Silakan ganti password awal Anda terlebih dahulu."
                : `Selamat datang, ${nama}!`,
            'success'
        );
        return { ok: true, mustChangePassword };

    } catch (error) {
        console.error(error);
        // Terjemahkan error bahasa inggris Firebase ke bahasa manusia
        if (error.code === 'auth/invalid-credential') {
            tampilkanNotifikasi("Email atau Password salah!", 'error');
        } else if (error.code === 'auth/too-many-requests') {
            tampilkanNotifikasi("Terlalu banyak percobaan. Coba lagi nanti.", 'error');
        } else {
            tampilkanNotifikasi("Terjadi kesalahan sistem. Hubungi Admin.", 'error');
        }
        return { ok: false, mustChangePassword: false };
    } finally {
        setTombolLoading("btn-login", false, "Masuk Aplikasi");
    }
}

export async function gantiPasswordWajib(newPassword) {
    const user = auth.currentUser;
    if (!user) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
    if (String(newPassword || "").length < 8) {
        throw new Error("Password baru minimal 8 karakter.");
    }

    await updatePassword(user, newPassword);
    try {
        await updateDoc(doc(db, "pegawai", user.uid), {
            must_change_password: false,
            updated_by: user.uid
        });
    } catch (error) {
        error.stage = "firestore";
        throw error;
    }

    if (cachedSessionInfo && cachedSessionInfo.uid === user.uid && cachedSessionInfo.pegawaiData) {
        cachedSessionInfo.pegawaiData = {
            ...cachedSessionInfo.pegawaiData,
            must_change_password: false
        };
    } else {
        cachedSessionInfo = null;
    }
    return user.uid;
}

export async function kirimLinkResetPassword(email) {
    await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Fungsi untuk melakukan Logout
 */
export async function prosesLogoutFirebase() {
    try {
        cachedSessionInfo = null;
        await signOut(auth);
        tampilkanNotifikasi("Anda telah berhasil keluar.", 'success');
    } catch (error) {
        tampilkanNotifikasi("Gagal keluar dari sistem.", 'error');
    }
}

/**
 * Fungsi Pemantau Sesi (Agar tidak perlu login ulang saat web di-refresh)
 */
export function pantauSesiLogin(callbackSukses, callbackGagal) {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            cachedSessionInfo = null;
            callbackGagal();
            return;
        }

        let pegawaiData = null;
        try {
            const session = await loadEmployeeSessionData(user.uid, true);
            if (!session.exists) {
                cachedSessionInfo = null;
                tampilkanNotifikasi("Belum ada data pegawai untuk akun ini. Hubungi Super Admin.", "error");
                await signOut(auth);
                callbackGagal();
                return;
            }
            pegawaiData = session.pegawaiData;
            if (pegawaiData.jenis_akun === "anak") {
                window.location.replace("../portal-anak/");
                return;
            }
            aturIzinRole(session.rolesMap);

            const employeeRoles = Array.isArray(pegawaiData.roles)
                ? pegawaiData.roles
                : [pegawaiData.role];
            const nama = pegawaiData.nama;

            terapkanHakAkses(employeeRoles);
            document.getElementById("user-name-display").textContent = nama;
            document.getElementById("user-role-badge").textContent = employeeRoles.join(" · ");
            updateHeaderAvatar(pegawaiData.profile_photo_url, nama);
        } catch (error) {
            console.error("Gagal memeriksa sesi pegawai:", error);
            tampilkanNotifikasi("Gagal memeriksa sesi. Periksa koneksi dan aturan akses Firebase, lalu coba masuk kembali.", "error");
            try {
                await signOut(auth);
            } catch (signOutError) {
                console.error("Gagal mengakhiri sesi setelah pemeriksaan gagal:", signOutError);
            }
            callbackGagal();
            return;
        }
        callbackSukses(user.uid, pegawaiData);
    });
}
