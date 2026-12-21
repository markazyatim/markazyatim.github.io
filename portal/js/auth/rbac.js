// portal/js/auth/rbac.js

// Matriks Hak Akses Menu berdasarkan Role (Jabatan)
export const DAFTAR_IZIN_MENU = {
    "Super Admin": ["dashboard", "sdm", "anak", "keuangan", "tahfidz", "asrama", "inventaris", "presensi", "email", "profil-pegawai", "mikro", "portal-anak", "kegiatan", "pengaturan", "konten-publik"],
    "Tata Usaha": ["dashboard", "sdm", "anak", "keuangan", "inventaris", "presensi", "email", "profil-pegawai", "mikro", "kegiatan"],
    "Bendahara": ["dashboard", "keuangan", "presensi", "email", "profil-pegawai", "kegiatan"],
    "Pengasuh": ["dashboard", "anak", "asrama", "inventaris", "presensi", "email", "profil-pegawai", "mikro", "kegiatan"],
    "Musyrif": ["dashboard", "tahfidz", "presensi", "email", "profil-pegawai", "kegiatan"],
    "Security": ["dashboard", "presensi", "email", "profil-pegawai", "mikro", "kegiatan"],
    "Anak Asuh": ["dashboard", "portal-anak", "email", "profil-pegawai"],
    "Ketua Yayasan": ["dashboard", "kegiatan"]
};

let izinRoleTersimpan = {};

export function aturIzinRole(mapIzin) {
    izinRoleTersimpan = mapIzin && typeof mapIzin === "object" ? mapIzin : {};
}

export function daftarHalamanPortal() {
    return [...new Set(Object.values(DAFTAR_IZIN_MENU).flat())]
        .filter((page) => page !== "pengaturan" && page !== "konten-publik");
}

export function daftarJabatanPortal() {
    return [...new Set([...Object.keys(DAFTAR_IZIN_MENU), ...Object.keys(izinRoleTersimpan)])];
}

/**
 * Fungsi untuk menyembunyikan menu di Sidebar yang tidak sesuai jabatan
 * serta otomatis menyembunyikan label grup bila seluruh item di dalamnya tersembunyi.
 * @param {string|string[]} roleUser - Jabatan pegawai yang sedang login
 */
export function terapkanHakAkses(roleUser) {
    const roles = (Array.isArray(roleUser) ? roleUser : [roleUser]).filter(Boolean);
    const isSuperAdmin = roles.includes("Super Admin");
    const menuDiizinkan = isSuperAdmin
        ? [...daftarHalamanPortal(), "pengaturan", "konten-publik"]
        : roles.includes("Anak Asuh")
            ? ["dashboard", "portal-anak", "email", "profil-pegawai"]
            : [...new Set([
                "dashboard",
                ...roles.flatMap((role) => Array.isArray(izinRoleTersimpan[role])
                    ? izinRoleTersimpan[role]
                    : DAFTAR_IZIN_MENU[role] || ["dashboard"])
            ])].filter((page) => page !== "pengaturan" && page !== "konten-publik");

    const groupVisibility = new Map();
    const semuaMenu = document.querySelectorAll(".nav-menu li");

    semuaMenu.forEach((liElement) => {
        if (liElement.classList.contains("nav-group-label")) return;
        const link = liElement.querySelector("a");
        if (!link) return;
        const href = link.getAttribute("href") || "";
        const namaMenu = href.startsWith("#") ? href.substring(1) : "";
        if (namaMenu === "logout") return;

        const isAllowed = menuDiizinkan.includes(namaMenu);
        liElement.style.display = isAllowed ? "block" : "none";

        const group = liElement.dataset.group;
        if (group && isAllowed) {
            groupVisibility.set(group, true);
        }
    });

    document.querySelectorAll(".nav-menu li.nav-group-label").forEach((labelEl) => {
        const group = labelEl.dataset.group;
        labelEl.style.display = groupVisibility.get(group) ? "block" : "none";
    });

    // Sinkronkan tombol Kotak Masuk & link Profil di header dengan izin menu
    const headerInboxBtn = document.getElementById("header-inbox-button");
    if (headerInboxBtn) {
        headerInboxBtn.classList.toggle("hidden", !menuDiizinkan.includes("email"));
    }
    const headerProfileLink = document.querySelector("a.user-profile");
    if (headerProfileLink) {
        headerProfileLink.style.pointerEvents = menuDiizinkan.includes("profil-pegawai") ? "auto" : "none";
    }
}
