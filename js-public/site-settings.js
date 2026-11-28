import { db } from "../portal/js/config/firebase.js";
import { collection, doc, getDoc, getDocs, limit, query, where } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

const NO_DATA = "Belum ada data";
const LOAD_ERROR = "Gagal memuat data";

async function loadPublicWebsite() {
    try {
        const [websiteSnapshot, profileSnapshot, legalitasSnapshot, boardSnapshot, programSnapshot, newsSnapshot, reportSnapshot] = await Promise.all([
            getDoc(doc(db, "pengaturan", "website")),
            getDoc(doc(db, "pengaturan", "profil")),
            getDocs(query(collection(db, "legalitas_yayasan"), limit(100))),
            getDocs(query(collection(db, "pengurus_yayasan"), limit(100))),
            getDocs(query(collection(db, "program"), where("dipublikasikan", "==", true), limit(100))),
            getDocs(query(collection(db, "berita"), where("dipublikasikan", "==", true), limit(100))),
            getDocs(query(collection(db, "laporan_transparansi"), limit(100)))
        ]);
        const website = websiteSnapshot.exists() ? websiteSnapshot.data() : {};
        const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
        const legalitas = legalitasSnapshot.docs.map((item) => item.data());
        const pengurus = boardSnapshot.docs.map((item) => item.data());
        const program = programSnapshot.docs.map((item) => item.data());
        const berita = newsSnapshot.docs.map((item) => item.data());
        const reports = reportSnapshot.docs.map((item) => item.data());
        renderSiteSettings(website);
        updatePageTitle(website.nama_yayasan);
        renderProfile(profile, legalitas, pengurus);
        renderPrograms(program);
        renderNewsAndTransparency(berita, reports);
    } catch (error) {
        console.error("Gagal memuat konten publik dari Firebase:", error);
        updatePageTitle("");
        renderLoadFailure();
    }
}

function updatePageTitle(name) {
    const labels = {
        "index.html": "Beranda",
        "profil.html": "Profil & Legalitas",
        "program.html": "Program",
        "berita.html": "Transparansi & Berita",
        "donasi.html": "Donasi"
    };
    const page = location.pathname.split("/").pop() || "index.html";
    document.title = `${name || NO_DATA} - ${labels[page] || "Yayasan"}`;
}

function renderLoadFailure() {
    document.querySelectorAll("[data-site-setting], [data-profile-setting]").forEach((element) => {
        element.textContent = LOAD_ERROR;
    });
    const banner = document.getElementById("hero-banner-image");
    if (banner) banner.classList.add("hidden");
    const qrisImage = document.getElementById("qris-yayasan");
    if (qrisImage) qrisImage.classList.add("hidden");
    const qrisNote = document.getElementById("qris-belum-tersedia");
    if (qrisNote) {
        qrisNote.textContent = LOAD_ERROR;
        qrisNote.classList.remove("hidden");
    }

    const legalTable = document.getElementById("tabel-legalitas");
    if (legalTable) legalTable.replaceChildren(errorRow(2));
    ["grid-pengurus", "grid-program", "grid-program-beranda", "grid-berita"].forEach((id) => {
        const grid = document.getElementById(id);
        if (grid) grid.replaceChildren(errorMessage());
    });
    const transparencyTable = document.getElementById("tabel-transparansi");
    if (transparencyTable) transparencyTable.replaceChildren(errorRow(4));

    const message = document.createElement("p");
    message.className = "public-data-error";
    message.setAttribute("role", "alert");
    message.textContent = "Konten belum dapat dimuat dari Firebase. Periksa koneksi atau konfigurasi layanan.";
    document.querySelector(".navbar")?.insertAdjacentElement("afterend", message);
}

function renderSiteSettings(settings) {
    document.querySelectorAll("[data-site-setting]").forEach((element) => {
        const value = settings[element.dataset.siteSetting];
        element.textContent = value !== undefined && value !== null && String(value).trim()
            ? String(value).trim()
            : NO_DATA;
    });

    const banner = document.getElementById("hero-banner-image");
    if (banner && isImageUrl(settings.banner_url)) {
        banner.src = settings.banner_url;
        banner.classList.remove("hidden");
    }

    const qrisImage = document.getElementById("qris-yayasan");
    const qrisNote = document.getElementById("qris-belum-tersedia");
    if (qrisImage && qrisNote && isImageUrl(settings.qris_url)) {
        qrisImage.src = settings.qris_url;
        qrisImage.classList.remove("hidden");
        qrisNote.classList.add("hidden");
    }
}

function renderProfile(profile, legalDocuments, boardMembers) {
    document.querySelectorAll("[data-profile-setting]").forEach((element) => {
        const value = profile[element.dataset.profileSetting];
        element.textContent = typeof value === "string" && value.trim() ? value.trim() : NO_DATA;
    });

    const legalTable = document.getElementById("tabel-legalitas");
    if (legalTable) {
        legalTable.replaceChildren();
        if (!legalDocuments.length) {
            legalTable.appendChild(emptyRow(2));
        } else {
            legalDocuments.forEach((data) => {
                const row = document.createElement("tr");
                row.innerHTML = `<td>${escapeHtml(data.nama || NO_DATA)}</td><td>${escapeHtml(data.keterangan || NO_DATA)}${isImageUrl(data.image_url) ? ` <a href="${escapeHtml(data.image_url)}" target="_blank" rel="noopener noreferrer">Lihat dokumen</a>` : ""}</td>`;
                legalTable.appendChild(row);
            });
        }
    }

    const boardGrid = document.getElementById("grid-pengurus");
    if (!boardGrid) return;
    boardGrid.replaceChildren();
    if (!boardMembers.length) {
        boardGrid.appendChild(emptyMessage());
        return;
    }
    boardMembers.forEach((member) => {
        const card = document.createElement("article");
        card.className = "card";
        card.innerHTML = `${isImageUrl(member.foto_url) ? `<img src="${escapeHtml(member.foto_url)}" alt="${escapeHtml(member.nama || "Pengurus")}" loading="lazy">` : ""}<h3>${escapeHtml(member.nama || NO_DATA)}</h3><p>${escapeHtml(member.jabatan || NO_DATA)}</p>`;
        boardGrid.appendChild(card);
    });
}

function renderPrograms(programs) {
    const grids = [
        document.getElementById("grid-program"),
        document.getElementById("grid-program-beranda")
    ].filter(Boolean);
    grids.forEach((grid) => grid.replaceChildren());
    if (!programs.length) {
        grids.forEach((grid) => grid.appendChild(emptyMessage()));
        return;
    }
    programs.forEach((program) => {
        const card = document.createElement("article");
        card.className = "card";
        card.innerHTML = `${isImageUrl(program.image_url) ? `<img src="${escapeHtml(program.image_url)}" alt="${escapeHtml(program.nama || "Program")}" loading="lazy">` : ""}<h3>${escapeHtml(program.nama || NO_DATA)}</h3><p>${escapeHtml(program.deskripsi || NO_DATA)}</p>`;
        grids.forEach((grid) => grid.appendChild(card.cloneNode(true)));
    });
}

function renderNewsAndTransparency(stories, reports) {
    const newsGrid = document.getElementById("grid-berita");
    if (newsGrid) {
        newsGrid.replaceChildren();
        if (!stories.length) newsGrid.appendChild(emptyMessage());
        stories.forEach((story) => {
            const card = document.createElement("article");
            card.className = "card";
            card.innerHTML = `${isImageUrl(story.image_url) ? `<img src="${escapeHtml(story.image_url)}" alt="${escapeHtml(story.judul || "Berita")}" loading="lazy">` : ""}<h3>${escapeHtml(story.judul || NO_DATA)}</h3><p>${escapeHtml(story.ringkasan || NO_DATA)}</p>${story.tanggal ? `<small>${escapeHtml(story.tanggal)}</small>` : ""}`;
            newsGrid.appendChild(card);
        });
    }

    const transparencyTable = document.getElementById("tabel-transparansi");
    if (transparencyTable) {
        transparencyTable.replaceChildren();
        if (!reports.length) {
            transparencyTable.appendChild(emptyRow(4));
            return;
        }
        reports.forEach((data) => {
            const row = document.createElement("tr");
            row.innerHTML = `<td>${escapeHtml(data.periode || NO_DATA)}</td><td>${escapeHtml(formatCurrency(data.penerimaan))}</td><td>${escapeHtml(formatCurrency(data.penyaluran))}</td><td>${escapeHtml(data.keterangan || NO_DATA)}</td>`;
            transparencyTable.appendChild(row);
        });
    }
}

function isImageUrl(value) {
    return typeof value === "string" && /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(value);
}

function emptyMessage() {
    const element = document.createElement("p");
    element.className = "public-empty";
    element.textContent = NO_DATA;
    return element;
}

function emptyRow(columns) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = columns;
    cell.className = "public-empty";
    cell.textContent = NO_DATA;
    row.appendChild(cell);
    return row;
}

function errorMessage() {
    const element = document.createElement("p");
    element.className = "public-empty public-data-error";
    element.textContent = LOAD_ERROR;
    return element;
}

function errorRow(columns) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = columns;
    cell.className = "public-data-error";
    cell.textContent = LOAD_ERROR;
    row.appendChild(cell);
    return row;
}

function formatCurrency(value) {
    if (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))) return NO_DATA;
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value));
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

loadPublicWebsite();
