import { db } from "../portal/js/config/firebase.js";
import { collection, doc, getDoc, getDocs, limit, query, where } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

const NO_DATA = "Belum ada data";
const LOAD_ERROR = "Gagal memuat data";

async function loadPublicWebsite() {
    const [website, profile, legalitas, pengurus, rekening, program, berita, reports] = await Promise.all([
        loadSection("pengaturan website", async () => {
            const snapshot = await getDoc(doc(db, "pengaturan", "website"));
            return snapshot.exists() ? snapshot.data() : {};
        }, {}),
        loadSection("profil yayasan", async () => {
            const snapshot = await getDoc(doc(db, "pengaturan", "profil"));
            return snapshot.exists() ? snapshot.data() : {};
        }, {}),
        loadSection("legalitas", async () => {
            const snapshot = await getDocs(query(collection(db, "legalitas_yayasan"), limit(100)));
            return snapshot.docs.map((item) => item.data());
        }, []),
        loadSection("pengurus", async () => {
            const snapshot = await getDocs(query(collection(db, "pengurus_yayasan"), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("rekening yayasan", async () => {
            if (!document.getElementById("daftar-rekening")) return [];
            const snapshot = await getDocs(query(collection(db, "rekening_yayasan"), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("program", async () => {
            const snapshot = await getDocs(query(collection(db, "program"), where("dipublikasikan", "==", true), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("berita", async () => {
            const snapshot = await getDocs(query(collection(db, "berita"), where("dipublikasikan", "==", true), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("laporan transparansi", async () => {
            const snapshot = await getDocs(query(collection(db, "laporan_transparansi"), limit(100)));
            return snapshot.docs.map((item) => item.data());
        }, [])
    ]);

    renderSiteSettings(website.value, website.failed);
    updatePageTitle(website.value.nama_yayasan);
    const legacyAccount = website.value.multi_content_migrated ? [] : [{
        nama_bank: website.value.nama_bank,
        nomor_rekening: website.value.nomor_rekening,
        pemilik_rekening: website.value.pemilik_rekening
    }].filter((account) => account.nama_bank || account.nomor_rekening || account.pemilik_rekening);
    const accounts = [...legacyAccount];
    if (!rekening.failed) {
        rekening.value.forEach((account) => {
            if (!accounts.some((existing) => existing.nomor_rekening === account.nomor_rekening)) {
                accounts.push(account);
            }
        });
    }
    renderDonationAccounts(accounts, rekening.failed && !accounts.length);
    renderProfile(profile.value, legalitas.value, pengurus.value, {
        profile: profile.failed,
        legalitas: legalitas.failed,
        pengurus: pengurus.failed
    });
    renderPrograms(program.value, program.failed);
    renderNewsAndTransparency(berita.value, reports.value, {
        berita: berita.failed,
        reports: reports.failed
    });
    if ([website, profile, legalitas, pengurus, rekening, program, berita, reports].some((section) => section.failed)) {
        showPartialDataWarning();
    }
}

async function loadSection(name, load, fallback) {
    try {
        return { value: await load(), failed: false };
    } catch (error) {
        console.error(`Gagal memuat ${name} dari Firebase:`, error);
        return { value: fallback, failed: true };
    }
}

function updatePageTitle(name) {
    const labels = {
        "index.html": "Beranda",
        "profil.html": "Profil & Legalitas",
        "program.html": "Program",
        "berita.html": "Transparansi & Berita",
        "donasi.html": "Donasi",
        "artikel.html": "Artikel"
    };
    const page = location.pathname.split("/").pop() || "index.html";
    document.title = `${name || NO_DATA} - ${labels[page] || "Yayasan"}`;
}

function renderDonationAccounts(accounts, failed) {
    const container = document.getElementById("daftar-rekening");
    if (!container) return;
    container.replaceChildren();
    if (failed) {
        container.appendChild(errorMessage());
        return;
    }
    if (!accounts.length) {
        container.appendChild(emptyMessage());
        return;
    }
    accounts.forEach((account) => {
        const card = document.createElement("article");
        card.className = "donation-account";
        card.innerHTML = `
            <strong>${escapeHtml(account.nama_bank || NO_DATA)}</strong>
            <span class="donation-account-number">${escapeHtml(account.nomor_rekening || NO_DATA)}</span>
            <span>a.n. ${escapeHtml(account.pemilik_rekening || NO_DATA)}</span>
        `;
        container.appendChild(card);
    });
}

function showPartialDataWarning() {
    if (document.getElementById("public-data-warning")) return;
    const message = document.createElement("p");
    message.id = "public-data-warning";
    message.className = "public-data-error";
    message.setAttribute("role", "alert");
    message.textContent = "Sebagian konten tidak dapat dimuat dari Firebase. Bagian lain tetap tersedia.";
    document.querySelector(".navbar")?.insertAdjacentElement("afterend", message);
}

function renderSiteSettings(settings, failed) {
    document.querySelectorAll("[data-site-setting]").forEach((element) => {
        const key = element.dataset.siteSetting;
        const value = settings[key];
        const text = value !== undefined && value !== null ? String(value).trim() : "";
        element.textContent = failed
            ? LOAD_ERROR
            : key === "nomor_rekening" && /^0+$/.test(text)
                ? NO_DATA
                : text || NO_DATA;
    });

    const banner = document.getElementById("hero-banner-image");
    if (banner && isImageUrl(settings.banner_url) && !failed) {
        banner.src = settings.banner_url;
        banner.classList.remove("hidden");
    }

    const qrisImage = document.getElementById("qris-yayasan");
    const qrisNote = document.getElementById("qris-belum-tersedia");
    if (qrisImage && qrisNote && isImageUrl(settings.qris_url) && !failed) {
        qrisImage.src = settings.qris_url;
        qrisImage.classList.remove("hidden");
        qrisNote.classList.add("hidden");
    } else if (failed && qrisImage && qrisNote) {
        qrisImage.classList.add("hidden");
        qrisNote.textContent = LOAD_ERROR;
        qrisNote.classList.remove("hidden");
    }
}

function renderProfile(profile, legalDocuments, boardMembers, failures) {
    document.querySelectorAll("[data-profile-setting]").forEach((element) => {
        const value = profile[element.dataset.profileSetting];
        element.textContent = failures.profile
            ? LOAD_ERROR
            : typeof value === "string" && value.trim() ? value.trim() : NO_DATA;
    });

    const legalTable = document.getElementById("tabel-legalitas");
    if (legalTable) {
        legalTable.replaceChildren();
        if (failures.legalitas) {
            legalTable.appendChild(errorRow(2));
        } else if (!legalDocuments.length) {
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
    if (failures.pengurus) {
        boardGrid.appendChild(errorMessage());
        return;
    }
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

function renderPrograms(programs, failed) {
    const grids = [
        document.getElementById("grid-program"),
        document.getElementById("grid-program-beranda")
    ].filter(Boolean);
    grids.forEach((grid) => grid.replaceChildren());
    if (failed) {
        grids.forEach((grid) => grid.appendChild(errorMessage()));
        return;
    }
    if (!programs.length) {
        grids.forEach((grid) => grid.appendChild(emptyMessage()));
        return;
    }
    [...programs].sort(sortPostsNewestFirst).forEach((program) => {
        const card = buildPostCard(program, "program");
        grids.forEach((grid) => grid.appendChild(card.cloneNode(true)));
    });
}

function renderNewsAndTransparency(stories, reports, failures) {
    const newsGrid = document.getElementById("grid-berita");
    if (newsGrid) {
        newsGrid.replaceChildren();
        if (failures.berita) {
            newsGrid.appendChild(errorMessage());
        } else if (!stories.length) {
            newsGrid.appendChild(emptyMessage());
        }
        (failures.berita ? [] : [...stories].sort(sortPostsNewestFirst)).forEach((story) => {
            newsGrid.appendChild(buildPostCard(story, "berita"));
        });
    }

    const transparencyTable = document.getElementById("tabel-transparansi");
    if (transparencyTable) {
        transparencyTable.replaceChildren();
        if (failures.reports) {
            transparencyTable.appendChild(errorRow(4));
            return;
        }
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

function sortPostsNewestFirst(first, second) {
    const firstDate = Date.parse(first.tanggal || first.created_at || "") || 0;
    const secondDate = Date.parse(second.tanggal || second.created_at || "") || 0;
    return secondDate - firstDate;
}

function buildPostCard(post, type) {
    const title = post.judul || post.nama || NO_DATA;
    const summary = post.ringkasan || post.deskripsi || NO_DATA;
    const card = document.createElement("article");
    card.className = "card blog-card";
    card.innerHTML = `
        ${isImageUrl(post.image_url) ? `<img src="${escapeHtml(post.image_url)}" alt="${escapeHtml(title)}" loading="lazy">` : ""}
        ${post.tanggal ? `<small class="blog-date">${escapeHtml(formatPostDate(post.tanggal))}</small>` : ""}
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(summary)}</p>
        <a class="btn btn-outline blog-read-link" href="artikel.html?jenis=${type}&id=${encodeURIComponent(post.id || "")}">Baca artikel</a>
    `;
    return card;
}

function formatPostDate(value) {
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime())
        ? String(value)
        : new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(date);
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
