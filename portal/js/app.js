// portal/js/app.js

import { prosesLogin, prosesLogoutFirebase, pantauSesiLogin, kirimLinkResetPassword } from './auth/login.js?v=20261221-5';

// Impor fungsi inisialisasi dari masing-masing modul
import { initDashboard } from './modules/dashboard.js?v=20261222-2';
import { initSDM } from './modules/sdm.js?v=20261222-2';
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
import { tampilkanNotifikasi } from './utils/ui.js?v=20261221-5';

// Variabel penanda agar modul tidak dipanggil/dimuat berkali-kali saat refresh menu
let isModulesInitialized = false;
let initializedUserId = null;

document.addEventListener("DOMContentLoaded", () => {
    const formLogin = document.getElementById("form-login");
    const layarLogin = document.getElementById("layar-login");
    const layarAplikasi = document.getElementById("layar-aplikasi");
    const btnToggleSidebar = document.getElementById("btn-toggle-sidebar");
    const hasPageAccess = (page) => {
        const link = document.querySelector(`.nav-link[href="#${page}"]`);
        return Boolean(link) && link.parentElement.style.display !== "none";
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
        (userId) => {
            if (isModulesInitialized && initializedUserId !== userId) {
                window.location.reload();
                return;
            }
            // JIKA SUDAH LOGIN:
            
            // a. Buka kunci tampilan
            layarLogin.classList.add("hidden");
            layarLogin.classList.remove("active-view");
            layarAplikasi.classList.remove("hidden");
            
            // b. Arahkan ke menu sesuai URL terakhir
            handleRouting(); 
            
            // c. Hidupkan semua modul operasional (CRUD) HANYA jika belum pernah dihidupkan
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
        },
        () => {
            if (initializedUserId) {
                window.location.reload();
                return;
            }
            // JIKA BELUM LOGIN (Atau sudah logout):
            
            // a. Paksa kembali ke layar login
            layarAplikasi.classList.add("hidden");
            layarLogin.classList.remove("hidden");
            layarLogin.classList.add("active-view");
            
            // b. Bersihkan hash URL agar tidak "nyangkut" di menu internal
            window.location.hash = ""; 
            
            // c. Reset penanda modul
            isModulesInitialized = false;
            initializedUserId = null;
        }
    );

    // 2. EVENT SAAT TOMBOL LOGIN DIKLIK
    formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const email = document.getElementById("login-email").value;
        const password = document.getElementById("login-password").value;

        // Panggil fungsi Firebase dari auth/login.js
        const sukses = await prosesLogin(email, password);
        
        if (sukses) {
            window.location.hash = "dashboard"; // Arahkan otomatis ke menu Dasbor
        }
    });

    // 3. FUNGSI ROUTING (NAVIGASI SPA)
    // Berfungsi menyembunyikan layar yang tidak relevan dan menampilkan layar yang dituju
    function handleRouting() {
        let hash = window.location.hash || "#dashboard";
        let viewName = hash.substring(1); // Hilangkan tanda '#'

        // Jika user mengklik menu logout
        if(viewName === "logout") {
            prosesLogout();
            return;
        }

        const targetLink = document.querySelector(`.nav-link[href="${hash}"]`);
        if (targetLink && targetLink.parentElement.style.display === "none") {
            window.location.hash = "dashboard";
            return;
        }

        // a. Sembunyikan semua <section> konten
        const semuaView = document.querySelectorAll(".view-section");
        semuaView.forEach(view => {
            view.classList.add("hidden");
            view.classList.remove("active-view");
        });

        // b. Tampilkan <section> yang sesuai dengan URL
        const targetView = document.getElementById(`view-${viewName}`);
        if (targetView) {
            targetView.classList.remove("hidden");
            targetView.classList.add("active-view");
        } else {
            // Jika ID tidak ditemukan (misal user mengetik URL asal), paksa ke dashboard
            const defaultView = document.getElementById("view-dashboard");
            if(defaultView) {
                defaultView.classList.remove("hidden");
                defaultView.classList.add("active-view");
            }
        }

        // c. Beri penanda visual (warna) pada menu Sidebar yang sedang aktif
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

        // d. Segarkan Dasbor otomatis setiap kali pengguna kembali ke #dashboard setelah inisialisasi
        if (isModulesInitialized && (viewName === "dashboard" || !targetView)) {
            initDashboard();
        }

        // e. Buka sub-tab Master Asrama secara langsung jika navigasi berasal dari tombol pintas
        if ((viewName === "asrama" || viewName === "anak") && window.sessionStorage.getItem("portal_open_asrama_master") === "1") {
            const tabBtn = targetView?.querySelector('[data-subtab-target="master-asrama"]');
            if (tabBtn) {
                window.sessionStorage.removeItem("portal_open_asrama_master");
                tabBtn.click();
            }
        }
    }

    // Dengarkan kejadian setiap kali pengguna mengklik menu (hash berubah)
    window.addEventListener("hashchange", handleRouting);

    // 4. FUNGSI LOGOUT (KONFIRMASI)
    async function prosesLogout() {
        const konfirmasi = confirm("Apakah Anda yakin ingin keluar dari sistem?");
        if (konfirmasi) {
            await prosesLogoutFirebase(); // Putus koneksi dari server Firebase
            
            // Bersihkan inputan password untuk keamanan
            document.getElementById("login-email").value = "";
            document.getElementById("login-password").value = "";
        } else {
            // Jika batal keluar, kembalikan posisi menu ke dashboard
            window.location.hash = "dashboard";
        }
    }
});