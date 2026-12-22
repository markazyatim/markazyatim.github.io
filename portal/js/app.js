// portal/js/app.js

import {
    prosesLogin,
    prosesLogoutFirebase,
    pantauSesiLogin,
    kirimLinkResetPassword,
    gantiPasswordWajib
} from './auth/login.js?v=20261222-3';

// Impor fungsi inisialisasi dari masing-masing modul
import { initDashboard } from './modules/dashboard.js?v=20261222-2';
import { initSDM } from './modules/sdm.js?v=20261222-3';
import { initAnak } from './modules/anak.js?v=20261222-2';
import { initKeuangan } from './modules/keuangan.js?v=20261222-2';
import { initTahfidz } from './modules/tahfidz.js?v=20261221-5';
import { initAsrama } from './modules/asrama.js?v=20261222-2';
import { initInventaris } from './modules/inventaris.js?v=20261222-2';
import { initMikro } from './modules/mikro.js?v=20261221-5';
import { initPortalAnak } from './modules/portal-anak.js?v=20261221-3';
import { initPresensi } from './modules/presensi.js?v=20261221-5';
import { initPengaturan } from './modules/pengaturan.js?v=20261221-5';
import { initProfilPegawai } from './modules/profil-pegawai.js?v=20261222-1';
import { initEmailInternal } from './modules/email.js?v=20261221-2';
import { initKegiatan } from './modules/kegiatan.js?v=20261221-1';
import { setTombolLoading, tampilkanNotifikasi } from './utils/ui.js?v=20261221-5';

// Variabel penanda agar modul tidak dipanggil/dimuat berkali-kali saat refresh menu
let isModulesInitialized = false;
let initializedUserId = null;
let isPasswordChangeRequired = false;
let activeUserIdForPwdChange = null;

document.addEventListener("DOMContentLoaded", () => {
    const formLogin = document.getElementById("form-login");
    const layarLogin = document.getElementById("layar-login");
    const layarGantiPassword = document.getElementById("layar-ganti-password");
    const formGantiPasswordAwal = document.getElementById("form-ganti-password-awal");
    const forcePwdError = document.getElementById("force-pwd-error");
    const layarAplikasi = document.getElementById("layar-aplikasi");
    const btnToggleSidebar = document.getElementById("btn-toggle-sidebar");
    const hasPageAccess = (page) => {
        const link = document.querySelector(`.nav-link[href="#${page}"]`);
        return Boolean(link) && link.parentElement.style.display !== "none";
    };

    const resetForcePasswordForm = () => {
        formGantiPasswordAwal?.reset();
        if (forcePwdError) {
            forcePwdError.textContent = "";
            forcePwdError.classList.add("hidden");
        }
        layarGantiPassword?.querySelectorAll("[data-password-toggle]").forEach((toggle) => {
            const input = toggle.parentElement?.querySelector("input");
            if (input) input.type = "password";
            toggle.setAttribute("aria-label", "Tampilkan password");
            toggle.setAttribute("aria-pressed", "false");
            toggle.innerHTML = '<i class="fas fa-eye"></i>';
        });
    };

    const showForcePasswordScreen = (userId, pegawaiData) => {
        isPasswordChangeRequired = true;
        activeUserIdForPwdChange = userId;
        layarLogin.classList.add("hidden");
        layarLogin.classList.remove("active-view");
        layarAplikasi.classList.add("hidden");
        layarGantiPassword?.classList.remove("hidden");
        layarGantiPassword?.classList.add("active-view");
        resetForcePasswordForm();

        const roles = Array.isArray(pegawaiData?.roles) && pegawaiData.roles.length
            ? pegawaiData.roles
            : [pegawaiData?.role || "Pegawai"].filter(Boolean);
        const nameEl = document.getElementById("force-pwd-name");
        const emailEl = document.getElementById("force-pwd-email");
        const roleEl = document.getElementById("force-pwd-role");
        if (nameEl) nameEl.textContent = pegawaiData?.nama || "Pegawai";
        if (emailEl) emailEl.textContent = pegawaiData?.email || "-";
        if (roleEl) roleEl.textContent = roles.join(" · ");
        setTimeout(() => document.getElementById("force-pwd-new")?.focus(), 80);
    };

    const bukaPortalSetelahAutentikasi = (userId) => {
        isPasswordChangeRequired = false;
        activeUserIdForPwdChange = null;
        layarLogin.classList.add("hidden");
        layarLogin.classList.remove("active-view");
        layarGantiPassword?.classList.add("hidden");
        layarGantiPassword?.classList.remove("active-view");
        layarAplikasi.classList.remove("hidden");

        handleRouting();

        if (!isModulesInitialized) {
            initDashboard();
            if (hasPageAccess("kegiatan")) {
                initKegiatan().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat modul kegiatan.", "error");
                });
            }
            if (hasPageAccess("sdm")) {
                initSDM().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat data pegawai.", "error");
                });
            }
            if (hasPageAccess("anak")) {
                initAnak().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat buku induk anak.", "error");
                });
            }
            if (hasPageAccess("keuangan")) {
                initKeuangan().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat modul keuangan.", "error");
                });
            }
            if (hasPageAccess("tahfidz")) {
                initTahfidz().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat modul tahfidz.", "error");
                });
            }
            if (hasPageAccess("asrama")) {
                initAsrama().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat modul asrama.", "error");
                });
            }
            if (hasPageAccess("inventaris")) {
                initInventaris().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat modul inventaris.", "error");
                });
            }
            if (hasPageAccess("pengaturan") || hasPageAccess("konten-publik")) {
                initPengaturan().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat halaman pengaturan.", "error");
                });
            }
            if (hasPageAccess("presensi")) {
                initPresensi().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat modul presensi.", "error");
                });
            }
            if (hasPageAccess("mikro")) initMikro();
            if (hasPageAccess("portal-anak")) initPortalAnak();
            if (hasPageAccess("profil-pegawai")) {
                initProfilPegawai().catch((error) => {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memuat profil pegawai.", "error");
                });
            }
            if (hasPageAccess("email")) initEmailInternal();

            isModulesInitialized = true;
            initializedUserId = userId;
        }
    };

    document.getElementById("btn-reset-password").addEventListener("click", async () => {
        const email = document.getElementById("login-email").value.trim();
        if (!email) {
            tampilkanNotifikasi("Masukkan email akun pada kolom Email terlebih dahulu.", "error");
            document.getElementById("login-email").focus();
            return;
        }
        const button = document.getElementById("btn-reset-password");
        button.disabled = true;
        try {
            await kirimLinkResetPassword(email);
            tampilkanNotifikasi("Jika email terdaftar, tautan reset password akan dikirim ke alamat tersebut.", "success");
        } catch (error) {
            console.error(error);
            const message = error.code === "auth/invalid-email"
                ? "Format email tidak valid."
                : error.code === "auth/user-not-found"
                    ? "Jika email terdaftar, tautan reset password akan dikirim ke alamat tersebut."
                : error.code === "auth/too-many-requests"
                    ? "Terlalu banyak permintaan. Silakan coba beberapa saat lagi."
                    : "Gagal mengirim tautan reset. Periksa konfigurasi email Firebase.";
            tampilkanNotifikasi(message, "error");
        } finally {
            button.disabled = false;
        }
    });

    formGantiPasswordAwal?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const newPassword = document.getElementById("force-pwd-new").value;
        const confirmPassword = document.getElementById("force-pwd-confirm").value;
        const showError = (message) => {
            if (forcePwdError) {
                forcePwdError.textContent = message;
                forcePwdError.classList.remove("hidden");
            } else {
                tampilkanNotifikasi(message, "error");
            }
        };
        if (forcePwdError) {
            forcePwdError.textContent = "";
            forcePwdError.classList.add("hidden");
        }
        if (newPassword.length < 8) {
            showError("Password baru minimal 8 karakter.");
            document.getElementById("force-pwd-new")?.focus();
            return;
        }
        if (newPassword !== confirmPassword) {
            showError("Konfirmasi password baru belum cocok.");
            document.getElementById("force-pwd-confirm")?.focus();
            return;
        }

        setTombolLoading("btn-simpan-password-awal", true, "Simpan Password & Masuk");
        try {
            const uid = await gantiPasswordWajib(newPassword);
            resetForcePasswordForm();
            window.history.replaceState(null, "", "#dashboard");
            bukaPortalSetelahAutentikasi(uid || activeUserIdForPwdChange);
            tampilkanNotifikasi("Password berhasil diganti. Selamat datang di portal!", "success");
        } catch (error) {
            console.error("Gagal mengganti password awal pegawai:", error);
            if (error.stage === "firestore") {
                showError("Password login Anda sudah berhasil diubah, tetapi status akun gagal diperbarui. Muat ulang halaman atau hubungi Super Admin.");
            } else if (error.code === "auth/requires-recent-login") {
                showError("Sesi login Anda sudah terlalu lama. Klik Keluar, masuk kembali dengan password lama, lalu segera ganti password.");
            } else if (error.code === "auth/weak-password") {
                showError("Password terlalu lemah. Gunakan minimal 8 karakter kombinasi huruf dan angka.");
            } else if (error.code === "auth/network-request-failed") {
                showError("Koneksi internet terputus. Periksa jaringan Anda lalu coba lagi.");
            } else {
                showError(error.message || "Gagal memperbarui password. Silakan coba lagi.");
            }
        } finally {
            setTombolLoading("btn-simpan-password-awal", false, "Simpan Password & Masuk");
        }
    });

    document.getElementById("btn-logout-ganti-password")?.addEventListener("click", async () => {
        resetForcePasswordForm();
        await prosesLogoutFirebase();
        document.getElementById("login-email").value = "";
        document.getElementById("login-password").value = "";
    });

    document.getElementById("header-inbox-button").addEventListener("click", () => {
        window.location.hash = "email";
    });
    document.addEventListener("click", (event) => {
        const toggle = event.target.closest("[data-password-toggle]");
        if (!toggle) return;
        const input = toggle.parentElement.querySelector("input");
        const showPassword = input.type === "password";
        input.type = showPassword ? "text" : "password";
        toggle.setAttribute("aria-label", showPassword ? "Sembunyikan password" : "Tampilkan password");
        toggle.setAttribute("aria-pressed", String(showPassword));
        toggle.innerHTML = `<i class="fas ${showPassword ? "fa-eye-slash" : "fa-eye"}"></i>`;
    });

    // Pastikan tombol login punya ID agar bisa diberi efek loading oleh ui.js
    const btnLogin = formLogin.querySelector("button[type='submit']");
    if(btnLogin) btnLogin.id = "btn-login";
    const dateChip = document.getElementById("header-date-chip");
    if (dateChip) {
        dateChip.innerHTML = `<i class="fas fa-calendar-day"></i> ${new Date().toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`;
    }
    btnToggleSidebar.setAttribute("aria-expanded", String(window.innerWidth > 900));
    btnToggleSidebar.addEventListener("click", () => {
        if (window.innerWidth <= 900) {
            const isOpen = layarAplikasi.classList.toggle("sidebar-open");
            btnToggleSidebar.setAttribute("aria-expanded", String(isOpen));
        } else {
            const isCollapsed = layarAplikasi.classList.toggle("sidebar-collapsed");
            btnToggleSidebar.setAttribute("aria-expanded", String(!isCollapsed));
        }
    });
    layarAplikasi.addEventListener("click", (event) => {
        if (window.innerWidth <= 900
            && layarAplikasi.classList.contains("sidebar-open")
            && !event.target.closest(".sidebar")
            && !event.target.closest("#btn-toggle-sidebar")) {
            layarAplikasi.classList.remove("sidebar-open");
            btnToggleSidebar.setAttribute("aria-expanded", "false");
        }
    });
    document.querySelectorAll(".nav-link").forEach((link) => {
        link.addEventListener("click", () => {
            layarAplikasi.classList.remove("sidebar-open");
            if (window.innerWidth <= 900) btnToggleSidebar.setAttribute("aria-expanded", "false");
        });
    });

    // 1. CEK SESI LOGIN (Bekerja otomatis saat web baru dibuka atau di-refresh)
    pantauSesiLogin(
        (userId, pegawaiData) => {
            if (isModulesInitialized && initializedUserId !== userId) {
                window.location.reload();
                return;
            }
            if (pegawaiData?.must_change_password === true) {
                showForcePasswordScreen(userId, pegawaiData);
                return;
            }
            bukaPortalSetelahAutentikasi(userId);
        },
        () => {
            if (initializedUserId) {
                window.location.reload();
                return;
            }
            isPasswordChangeRequired = false;
            activeUserIdForPwdChange = null;
            resetForcePasswordForm();
            layarGantiPassword?.classList.add("hidden");
            layarGantiPassword?.classList.remove("active-view");
            layarAplikasi.classList.add("hidden");
            layarLogin.classList.remove("hidden");
            layarLogin.classList.add("active-view");

            window.location.hash = "";

            isModulesInitialized = false;
            initializedUserId = null;
        }
    );

    // 2. EVENT SAAT TOMBOL LOGIN DIKLIK
    formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("login-email").value;
        const password = document.getElementById("login-password").value;

        const hasil = await prosesLogin(email, password);
        if (hasil?.ok && !hasil.mustChangePassword && !isPasswordChangeRequired) {
            window.location.hash = "dashboard";
        }
    });

    // 3. FUNGSI ROUTING (NAVIGASI SPA)
    function handleRouting() {
        let hash = window.location.hash || "#dashboard";
        let viewName = hash.substring(1);

        if (viewName === "logout") {
            prosesLogout();
            return;
        }

        // Kunci navigasi bila pegawai belum mengganti password awal
        if (isPasswordChangeRequired) return;

        const targetLink = document.querySelector(`.nav-link[href="${hash}"]`);
        if (targetLink && targetLink.parentElement.style.display === "none") {
            window.location.hash = "dashboard";
            return;
        }

        const semuaView = document.querySelectorAll(".view-section");
        semuaView.forEach(view => {
            view.classList.add("hidden");
            view.classList.remove("active-view");
        });

        const targetView = document.getElementById(`view-${viewName}`);
        if (targetView) {
            targetView.classList.remove("hidden");
            targetView.classList.add("active-view");
        } else {
            const defaultView = document.getElementById("view-dashboard");
            if(defaultView) {
                defaultView.classList.remove("hidden");
                defaultView.classList.add("active-view");
            }
        }

        const semuaLinkMenu = document.querySelectorAll(".nav-link");
        semuaLinkMenu.forEach(link => link.classList.remove("active"));

        const activeLink = targetView
            ? document.querySelector(`.nav-link[href="${hash}"]`)
            : document.querySelector('.nav-link[href="#dashboard"]');
        if (activeLink) {
            activeLink.classList.add("active");
            const pageTitleEl = document.getElementById("header-page-title");
            if (pageTitleEl) {
                pageTitleEl.textContent = activeLink.textContent.replace(/\s+\d+\s*$/, "").trim();
            }
            const groupLabel = activeLink.closest("li")?.dataset?.groupLabel;
            const groupEl = document.getElementById("header-page-group");
            if (groupEl) {
                groupEl.textContent = groupLabel || "Portal Internal";
            }
        }

        if (isModulesInitialized && (viewName === "dashboard" || !targetView)) {
            initDashboard();
        }

        if ((viewName === "asrama" || viewName === "anak") && window.sessionStorage.getItem("portal_open_asrama_master") === "1") {
            const tabBtn = targetView?.querySelector('[data-subtab-target="master-asrama"]');
            if (tabBtn) {
                window.sessionStorage.removeItem("portal_open_asrama_master");
                tabBtn.click();
            }
        }
    }

    window.addEventListener("hashchange", handleRouting);

    // 4. FUNGSI LOGOUT (KONFIRMASI)
    async function prosesLogout() {
        const konfirmasi = confirm("Apakah Anda yakin ingin keluar dari sistem?");
        if (konfirmasi) {
            await prosesLogoutFirebase();
            document.getElementById("login-email").value = "";
            document.getElementById("login-password").value = "";
        } else {
            window.location.hash = isPasswordChangeRequired ? "" : "dashboard";
        }
    }
});
