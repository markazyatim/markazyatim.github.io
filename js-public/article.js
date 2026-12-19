import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { db } from "../portal/js/config/firebase.js";
import { sanitizeRichHtml } from "./rich-content.js";

const ARTICLE_COLLECTIONS = new Set(["program", "berita"]);

async function loadArticle() {
    const params = new URLSearchParams(window.location.search);
    const collectionName = params.get("jenis");
    const id = params.get("id");
    const status = document.getElementById("artikel-status");
    const article = document.getElementById("detail-artikel");

    if (!ARTICLE_COLLECTIONS.has(collectionName) || !id) {
        status.textContent = "Tautan artikel tidak valid.";
        return;
    }

    try {
        const [snapshot, websiteSnapshot] = await Promise.all([
            getDoc(doc(db, collectionName, id)),
            getDoc(doc(db, "pengaturan", "website"))
        ]);
        const website = websiteSnapshot.exists() ? websiteSnapshot.data() : {};
        document.querySelectorAll("[data-site-setting]").forEach((element) => {
            const value = website[element.dataset.siteSetting];
            element.textContent = value ? String(value) : "Belum ada data";
        });
        if (!snapshot.exists() || snapshot.data().dipublikasikan !== true) {
            status.textContent = "Artikel tidak ditemukan atau belum diterbitkan.";
            return;
        }

        const data = snapshot.data();
        const title = data.judul || data.nama || "Artikel";
        const backLink = document.getElementById("artikel-kembali");
        const cover = document.getElementById("artikel-sampul");
        document.title = `${title} - ${website.nama_yayasan || "Yayasan"}`;
        document.getElementById("artikel-judul").textContent = title;
        document.getElementById("artikel-ringkasan").textContent = data.ringkasan || data.deskripsi || "";
        document.getElementById("artikel-meta").textContent = [
            data.kategori || (collectionName === "program" ? "Program" : "Berita"),
            formatDate(data.tanggal)
        ].filter(Boolean).join(" · ");
        document.getElementById("artikel-isi").innerHTML = sanitizeRichHtml(
            data.isi || data.deskripsi || data.ringkasan || ""
        );
        backLink.href = collectionName === "program" ? "program.html" : "berita.html";
        backLink.textContent = collectionName === "program" ? "Kembali ke Program" : "Kembali ke Berita";
        if (isCloudinaryImage(data.image_url)) {
            cover.src = data.image_url;
            cover.alt = title;
            cover.classList.remove("hidden");
        }
        status.classList.add("hidden");
        article.classList.remove("hidden");
    } catch (error) {
        console.error("Gagal memuat artikel:", error);
        status.textContent = error.code === "permission-denied" || error.code === "not-found"
            ? "Artikel tidak ditemukan atau belum diterbitkan."
            : "Artikel gagal dimuat. Periksa koneksi lalu coba lagi.";
        status.classList.add("public-data-error");
    }
}

function isCloudinaryImage(value) {
    return typeof value === "string"
        && /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(value);
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime())
        ? String(value)
        : new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(date);
}

loadArticle();
