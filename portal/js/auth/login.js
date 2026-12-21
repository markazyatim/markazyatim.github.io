// portal/js/auth/login.js

import { auth, db } from '../config/firebase.js';
import { signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

import { tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { aturIzinRole, terapkanHakAkses } from './rbac.js?v=20261221-4';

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

/**
 * Fungsi untuk melakukan Login
 */
export async function prosesLogin(email, password) {
    try {
        setTombolLoading("btn-login", true, "Masuk Aplikasi");

        // 1. Cek email dan password ke server Firebase
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        const pegawaiRef = doc(db, "pegawai", user.uid);
        const pegawaiSnap = await getDoc(pegawaiRef);
        if (!pegawaiSnap.exists()) {
            await signOut(auth);
            tampilkanNotifikasi("Belum ada data pegawai untuk akun ini. Hubungi Super Admin.", "error");
            return false;
        }
        const pegawaiData = pegawaiSnap.data();
        if (pegawaiData.jenis_akun === "anak") {
            window.location.replace("../portal-anak/");
            return false;
        }
        const roleSettings = await getDoc(doc(db, "pengaturan", "otoritas"));
        aturIzinRole(roleSettings.exists() ? roleSettings.data().roles : {});

        const employeeRoles = Array.isArray(pegawaiData.roles)
            ? pegawaiData.roles
            : [pegawaiData.role];
        const nama = pegawaiData.nama;

        terapkanHakAkses(employeeRoles);

        // 4. Ubah teks & foto profil di Header dan Sidebar
        document.getElementById("user-name-display").textContent = nama;
        document.getElementById("user-role-badge").textContent = employeeRoles.join(" · ");
        updateHeaderAvatar(pegawaiData.profile_photo_url, nama);

        tampilkanNotifikasi(`Selamat datang, ${nama}!`, 'success');
        return true; // Berhasil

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
        return false; // Gagal
    } finally {
        setTombolLoading("btn-login", false, "Masuk Aplikasi");
    }
}

export async function kirimLinkResetPassword(email) {
    await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Fungsi untuk melakukan Logout
 */
export async function prosesLogoutFirebase() {
    try {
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
            callbackGagal();
            return;
        }

        try {
            const pegawaiRef = doc(db, "pegawai", user.uid);
            const pegawaiSnap = await getDoc(pegawaiRef);
            if (!pegawaiSnap.exists()) {
                tampilkanNotifikasi("Belum ada data pegawai untuk akun ini. Hubungi Super Admin.", "error");
                await signOut(auth);
                callbackGagal();
                return;
            }
            const pegawaiData = pegawaiSnap.data();
            if (pegawaiData.jenis_akun === "anak") {
                window.location.replace("../portal-anak/");
                return;
            }
            const roleSettings = await getDoc(doc(db, "pengaturan", "otoritas"));
            aturIzinRole(roleSettings.exists() ? roleSettings.data().roles : {});
            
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
        callbackSukses(user.uid);
    });
}