import { auth, db } from "../portal/js/config/firebase.js";
import {
    addDoc, collection, doc, getDoc, getDocs, onSnapshot, query,
    serverTimestamp, updateDoc, where
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import {
    onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updatePassword
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";

const loginScreen = document.getElementById("login-screen");
const passwordScreen = document.getElementById("password-screen");
const portalApp = document.getElementById("portal-app");
const page = document.getElementById("child-page");
const status = document.getElementById("portal-status");
let profile;
let child;
let currentPage = "beranda";
let activeMessageFolder = "inbox";
let unsubscribeTransactions;
let unsubscribeInbox;
let unsubscribeSent;
let transactions = [];
let inbox = [];
let sent = [];
let childDirectory = [];

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);
const money = (value) => new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(Number(value) || 0);
const dateLabel = (value) => {
    const date = value?.toDate ? value.toDate() : new Date(value || "");
    return Number.isNaN(date.getTime()) ? "-" : new Intl.DateTimeFormat("id-ID", {
        day: "numeric", month: "short", year: "numeric"
    }).format(date);
};
const setStatus = (message, isError = false) => {
    status.textContent = message;
    status.style.color = isError ? "#b42318" : "";
};
const updateSubscriptions = () => {
    unsubscribeTransactions?.();
    unsubscribeInbox?.();
    unsubscribeSent?.();
};

onAuthStateChanged(auth, async (user) => {
    updateSubscriptions();
    if (!user) {
        profile = null;
        child = null;
        portalApp.classList.add("hidden");
        passwordScreen.classList.add("hidden");
        loginScreen.classList.remove("hidden");
        return;
    }
    try {
        const profileSnapshot = await getDoc(doc(db, "pegawai", user.uid));
        if (!profileSnapshot.exists() || profileSnapshot.data().jenis_akun !== "anak"
            || !profileSnapshot.data().anak_uid) {
            await signOut(auth);
            throw new Error("Akun ini bukan akun Portal Anak. Silakan hubungi pengasuh.");
        }
        profile = { uid: user.uid, ...profileSnapshot.data() };
        const childSnapshot = await getDoc(doc(db, "anak", profile.anak_uid));
        if (!childSnapshot.exists() || childSnapshot.data().akun_uid !== user.uid) {
            await signOut(auth);
            throw new Error("Data anak belum terhubung ke akun. Hubungi administrator.");
        }
        child = { id: childSnapshot.id, ...childSnapshot.data() };
        loginScreen.classList.add("hidden");
        if (profile.must_change_password) {
            passwordScreen.classList.remove("hidden");
            portalApp.classList.add("hidden");
            return;
        }
        passwordScreen.classList.add("hidden");
        portalApp.classList.remove("hidden");
        setStatus("");
        startSubscriptions();
        render();
    } catch (error) {
        console.error("Gagal memuat akun Portal Anak:", error);
        document.getElementById("login-error").textContent = error.message || "Gagal memuat akun.";
        if (auth.currentUser) await signOut(auth);
    }
});

document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    const errorBox = document.getElementById("login-error");
    button.disabled = true;
    errorBox.style.color = "";
    errorBox.textContent = "";
    try {
        await signInWithEmailAndPassword(
            auth,
            document.getElementById("login-email").value.trim(),
            document.getElementById("login-password").value
        );
    } catch (error) {
        console.error("Login Portal Anak gagal:", error);
        errorBox.style.color = "";
        errorBox.textContent = error.code === "auth/invalid-credential"
            ? "Email atau password tidak sesuai."
            : "Tidak dapat masuk. Periksa koneksi atau hubungi pengasuh.";
    } finally {
        button.disabled = false;
    }
});
document.getElementById("reset-password-button").addEventListener("click", async () => {
    const email = document.getElementById("login-email").value.trim();
    const errorBox = document.getElementById("login-error");
    errorBox.style.color = "";
    errorBox.textContent = "";
    if (!email) {
        errorBox.textContent = "Masukkan email akun terlebih dahulu.";
        return;
    }
    try {
        await sendPasswordResetEmail(auth, email);
        errorBox.style.color = "#087252";
        errorBox.textContent = "Jika email terdaftar, tautan reset akan dikirim.";
    } catch (error) {
        console.error("Gagal mengirim reset password akun anak:", error);
        errorBox.style.color = "";
        errorBox.textContent = "Tautan reset tidak dapat dikirim. Periksa email atau hubungi pengasuh.";
    }
});

document.getElementById("password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button[type='submit']");
    const newPassword = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;
    const errorBox = document.getElementById("password-error");
    errorBox.textContent = "";
    if (newPassword.length < 8) {
        errorBox.textContent = "Gunakan password minimal 8 karakter.";
        return;
    }
    if (newPassword !== confirmPassword) {
        errorBox.textContent = "Kedua password belum sama.";
        return;
    }
    button.disabled = true;
    try {
        await updatePassword(auth.currentUser, newPassword);
        await updateDoc(doc(db, "pegawai", auth.currentUser.uid), {
            must_change_password: false,
            updated_by: auth.currentUser.uid
        });
        if (profile) profile.must_change_password = false;
        event.currentTarget.reset();
        passwordScreen.classList.add("hidden");
        portalApp.classList.remove("hidden");
        startSubscriptions();
        render();
    } catch (error) {
        console.error("Gagal mengganti password awal:", error);
        errorBox.textContent = error.code === "auth/weak-password"
            ? "Gunakan password minimal 8 karakter."
            : "Password tidak berhasil diperbarui. Coba lagi atau hubungi pengasuh.";
    } finally {
        button.disabled = false;
    }
});

function navigateToPage(targetPage) {
    currentPage = targetPage;
    document.querySelectorAll(".bottom-nav button").forEach((item) =>
        item.classList.toggle("active", item.dataset.page === targetPage));
    render();
}

document.getElementById("logout-button").addEventListener("click", () => signOut(auth));
document.querySelector(".topbar .brand")?.addEventListener("click", (event) => {
    event.preventDefault();
    navigateToPage("beranda");
});
document.querySelectorAll(".bottom-nav button").forEach((button) => {
    button.addEventListener("click", () => navigateToPage(button.dataset.page));
});

function startSubscriptions() {
    unsubscribeTransactions?.();
    unsubscribeInbox?.();
    unsubscribeSent?.();
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    unsubscribeTransactions = onSnapshot(
        query(collection(db, "tabungan_transaksi"), where("akun_uid", "==", uid)),
        (snapshot) => {
            transactions = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
                .sort((a, b) => (b.created_at?.seconds || Number.MAX_SAFE_INTEGER) - (a.created_at?.seconds || Number.MAX_SAFE_INTEGER));
            if (currentPage === "beranda" || currentPage === "tabungan") render();
        },
        (error) => { console.error(error); setStatus("Riwayat tabungan belum dapat dimuat.", true); }
    );
    unsubscribeInbox = onSnapshot(
        query(collection(db, "internal_mail"), where("to_uid", "==", uid)),
        (snapshot) => {
            inbox = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
            if (currentPage === "pesan") renderMessages();
        },
        (error) => { console.error(error); setStatus("Pesan masuk belum dapat dimuat.", true); }
    );
    unsubscribeSent = onSnapshot(
        query(collection(db, "internal_mail"), where("from_uid", "==", uid)),
        (snapshot) => {
            sent = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
            if (currentPage === "pesan") renderMessages();
        },
        (error) => { console.error(error); setStatus("Pesan terkirim belum dapat dimuat.", true); }
    );
}

function render() {
    if (!child || !profile) return;
    const balance = transactions.reduce((total, transaction) =>
        total + (transaction.jenis === "masuk" ? Number(transaction.nominal) : -Number(transaction.nominal)), 0);
    const title = {
        beranda: "Ringkasanmu", tabungan: "Tabungan", perkembangan: "Perkembangan",
        harapan: "Kotak Harapan", pesan: "Pesan", profil: "Profil"
    }[currentPage];
    if (currentPage === "beranda") {
        page.innerHTML = `
            <section class="welcome"><div><span class="eyebrow-light">ASSALAMUALAIKUM</span><h1>Hai, ${escapeHtml(child.nama_panggilan || child.nama)}!</h1><p>Senang melihatmu kembali. Tetap semangat belajar dan bertumbuh.</p></div><div class="welcome-icon"><i class="fa-solid fa-star"></i></div></section>
            <section class="wallet-card"><div><p>Total tabunganmu</p><strong>${money(balance)}</strong></div><i class="fa-solid fa-wallet"></i></section>
            <div class="section-heading"><div><h2>${title}</h2><p>Catatan terbaru untukmu</p></div></div>
            <div class="grid">
                <article class="card"><h3><i class="fa-solid fa-star"></i> Prestasi terbaru</h3><div id="home-achievements" class="record-list"><p class="muted">Memuat catatan...</p></div></article>
                <article class="card"><h3><i class="fa-solid fa-book-open"></i> Perkembangan belajar</h3><div id="home-progress" class="record-list"><p class="muted">Memuat catatan...</p></div></article>
                <article class="card"><h3><i class="fa-solid fa-piggy-bank"></i> Transaksi terbaru</h3>${transactionList(transactions.slice(0, 3))}</article>
                <article class="card"><h3><i class="fa-solid fa-paper-plane"></i> Harapanmu</h3><div id="home-hopes" class="record-list"><p class="muted">Memuat catatan...</p></div></article>
            </div>`;
        loadChildNotes();
        loadHopes();
    } else if (currentPage === "tabungan") {
        page.innerHTML = `<section class="section-heading"><div><h2>${title}</h2><p>Saldo dan riwayat transaksi tabunganmu.</p></div></section><article class="wallet-card"><div><p>Saldo saat ini</p><strong>${money(balance)}</strong></div><i class="fa-solid fa-wallet"></i></article><article class="card" style="margin-top:16px"><div class="record-list">${transactionList(transactions)}</div></article>`;
    } else if (currentPage === "perkembangan") {
        page.innerHTML = `<section class="section-heading"><div><h2>${title}</h2><p>Prestasi dan catatan perkembanganmu.</p></div></section><div class="grid"><article class="card"><h3>Prestasi</h3><div id="achievement-list" class="record-list"><p class="muted">Memuat catatan...</p></div></article><article class="card"><h3>Jurnal tahfidz</h3><div id="progress-list" class="record-list"><p class="muted">Memuat catatan...</p></div></article><article class="card"><h3>Catatan asrama</h3><div id="dorm-list" class="record-list"><p class="muted">Memuat catatan...</p></div></article></div>`;
        loadChildNotes();
    } else if (currentPage === "harapan") {
        page.innerHTML = `<section class="section-heading"><div><h2>Harapan &amp; Ruang Cerita</h2><p>Sampaikan kebutuhan kepada pengasuh atau ceritakan hal yang sedang kamu rasakan.</p></div></section><div class="grid"><article class="card"><h3>Kotak Harapan</h3><form id="hope-form" class="message-form"><label>Harapan / kebutuhan<input id="hope-text" minlength="2" maxlength="500" required placeholder="Contoh: ingin buku cerita baru"></label><button class="primary-button" type="submit">Kirim harapan</button></form><div id="hope-list" class="record-list"><p class="muted">Memuat catatan...</p></div></article><article class="card"><h3>Ruang Cerita Rahasia</h3><p class="muted">Ceritamu hanya dapat dibaca olehmu, pengasuh, dan Super Admin.</p><form id="story-form" class="message-form"><label>Ceritakan perasaanmu<textarea id="story-text" minlength="2" maxlength="5000" required placeholder="Tulis apa yang ingin kamu sampaikan..."></textarea></label><button class="primary-button" type="submit">Kirim cerita</button></form><div id="story-list" class="record-list"><p class="muted">Memuat cerita...</p></div></article></div>`;
        loadHopes();
        document.getElementById("hope-form").addEventListener("submit", sendHope);
        document.getElementById("story-form").addEventListener("submit", sendStory);
    } else if (currentPage === "pesan") {
        page.innerHTML = `<section class="section-heading"><div><h2>${title}</h2><p>Kirim pesan kepada teman yang memiliki akun Portal Anak.</p></div></section><article class="card"><form id="child-message-form" class="message-form"><label>Kepada<select id="child-message-to" required><option value="">Memuat daftar teman...</option></select></label><label>Subjek<input id="child-message-subject" maxlength="160" required></label><label>Pesan<textarea id="child-message-body" maxlength="20000" required></textarea></label><button class="primary-button" type="submit">Kirim pesan</button></form><div class="message-tabs"><button type="button" class="${activeMessageFolder === "inbox" ? "active" : ""}" data-folder="inbox">Masuk</button><button type="button" class="${activeMessageFolder === "sent" ? "active" : ""}" data-folder="sent">Terkirim</button></div><div id="child-message-list" class="record-list"></div></article>`;
        loadChildDirectory();
        document.getElementById("child-message-form").addEventListener("submit", sendChildMessage);
        document.querySelectorAll("[data-folder]").forEach((button) => button.addEventListener("click", () => {
            activeMessageFolder = button.dataset.folder;
            document.querySelectorAll("[data-folder]").forEach((item) =>
                item.classList.toggle("active", item === button));
            renderMessages();
        }));
        renderMessages();
    } else {
        page.innerHTML = `<section class="section-heading"><div><h2>${title}</h2><p>Informasi akunmu.</p></div></section><article class="card"><div class="profile-grid">
            <label>Nama<input value="${escapeHtml(child.nama)}" readonly></label>
            <label>Nama panggilan / username<input value="${escapeHtml(child.username || child.nama_panggilan || child.nama)}" readonly></label>
            <label>Email login<input value="${escapeHtml(profile.email)}" readonly></label>
            <label>Tanggal lahir<input value="${escapeHtml(child.tanggal_lahir)}" readonly></label>
            <label>Asrama<input value="${escapeHtml(child.asrama)}" readonly></label>
            <label>Musyrif / halaqoh<input value="${escapeHtml(child.musyrif || child.halaqoh)}" readonly></label>
        </div><p class="muted">Untuk memperbarui informasi profil, silakan hubungi pengasuh.</p></article>`;
    }
}

function transactionList(records) {
    if (!records.length) return `<p class="empty">Belum ada transaksi tabungan.</p>`;
    return `<div class="record-list">${records.map((item) => `<div class="record-item">
        <div><strong>${escapeHtml(item.keterangan || "Transaksi tabungan")}</strong><small>${escapeHtml(dateLabel(item.created_at))}</small></div>
        <span class="${item.jenis === "masuk" ? "amount-in" : "amount-out"}">${item.jenis === "masuk" ? "+" : "-"}${money(item.nominal)}</span>
    </div>`).join("")}</div>`;
}

function recordTimestampMs(record) {
    const raw = record?.tanggal || record?.created_at;
    if (!raw) return 0;
    const dt = raw?.toDate ? raw.toDate() : new Date(raw);
    return Number.isNaN(dt.getTime()) ? 0 : dt.getTime();
}

function formatChildNoteHeading(collectionName, record) {
    if (collectionName === "tahfidz") {
        const jenis = record.jenis || "Setoran";
        const surah = record.surah || record.materi || "Hafalan";
        return `${jenis} · ${surah}`;
    }
    if (collectionName === "jurnal_asrama") {
        return record.jenis || "Catatan asrama";
    }
    return record.judul || record.nama || record.materi || record.kegiatan || "Catatan perkembangan";
}

function formatChildNoteDetail(collectionName, record) {
    if (collectionName === "tahfidz") {
        const parts = [];
        if (record.nilai) parts.push(`Nilai: ${record.nilai}`);
        if (record.catatan) parts.push(record.catatan);
        return parts.join(" · ");
    }
    return record.deskripsi || record.keterangan || record.catatan || record.detail || "";
}

async function loadChildNotes() {
    const jobs = [
        ["prestasi_anak", "anak_uid", child.id, "achievement-list", "home-achievements"],
        ["tahfidz", "nama_santri", child.nama, "progress-list", "home-progress"],
        ["jurnal_asrama", "nama_santri", child.nama, "dorm-list"],
    ];
    await Promise.all(jobs.map(async ([collectionName, field, value, ...targetIds]) => {
        if (!targetIds.some((id) => document.getElementById(id))) return;
        try {
            const snapshot = await getDocs(query(collection(db, collectionName), where(field, "==", value)));
            const sortedRecords = snapshot.docs
                .map((item) => item.data())
                .sort((a, b) => recordTimestampMs(b) - recordTimestampMs(a));
            targetIds.forEach((id) => {
                const element = document.getElementById(id);
                if (!element) return;
                const slice = id.startsWith("home-") ? sortedRecords.slice(0, 4) : sortedRecords.slice(0, 12);
                element.innerHTML = slice.length ? slice.map((record) => {
                    const heading = formatChildNoteHeading(collectionName, record);
                    const detail = formatChildNoteDetail(collectionName, record);
                    return `<div class="record-item"><div><strong>${escapeHtml(heading)}</strong><small>${escapeHtml(detail)}</small></div><span class="record-meta">${escapeHtml(dateLabel(record.tanggal || record.created_at))}</span></div>`;
                }).join("") : `<p class="empty">Belum ada catatan.</p>`;
            });
        } catch (error) {
            console.error(`Gagal memuat ${collectionName}:`, error);
            targetIds.forEach((id) => {
                const element = document.getElementById(id);
                if (element) element.innerHTML = `<p class="empty">Catatan belum dapat dimuat.</p>`;
            });
        }
    }));
}

async function loadHopes() {
    const list = document.getElementById("hope-list");
    const homeHopes = document.getElementById("home-hopes");
    const storyList = document.getElementById("story-list");
    if (!list && !homeHopes && !storyList) return;
    try {
        const uid = auth.currentUser?.uid;
        if (!uid) return;
        const [snapshot, storiesSnapshot] = await Promise.all([
            list || homeHopes ? getDocs(query(collection(db, "kotak_harapan"), where("pemohon_uid", "==", uid))) : Promise.resolve(null),
            storyList ? getDocs(query(collection(db, "ruang_curhat"), where("pemohon_uid", "==", uid))) : Promise.resolve(null)
        ]);
        if (snapshot) {
            const records = snapshot.docs.map((item) => item.data()).sort((a, b) =>
                String(b.tanggal || "").localeCompare(String(a.tanggal || "")));
            const renderHopeItems = (items) => items.length
                ? items.map((record) => `<div class="record-item"><div><strong>${escapeHtml(record.barang)}</strong><small>${escapeHtml(record.status || "Menunggu tanggapan pengasuh")}</small></div><span class="record-meta">${escapeHtml(dateLabel(record.tanggal))}</span></div>`).join("")
                : `<p class="empty">Belum ada harapan yang dikirim.</p>`;
            if (list) list.innerHTML = renderHopeItems(records);
            if (homeHopes) homeHopes.innerHTML = renderHopeItems(records.slice(0, 4));
        }
        if (storyList && storiesSnapshot) {
            const stories = storiesSnapshot.docs.map((item) => item.data()).sort((a, b) =>
                String(b.tanggal || "").localeCompare(String(a.tanggal || "")));
            storyList.innerHTML = stories.length ? stories.map((record) => `<div class="record-item"><div><strong>Cerita terkirim</strong><small>${escapeHtml(record.pesan)}</small></div><span class="record-meta">${escapeHtml(dateLabel(record.tanggal))}</span></div>`).join("") : `<p class="empty">Belum ada cerita yang dikirim.</p>`;
        }
    } catch (error) {
        console.error("Gagal memuat harapan anak:", error);
        if (list) list.innerHTML = `<p class="empty">Harapan belum dapat dimuat.</p>`;
        if (homeHopes) homeHopes.innerHTML = `<p class="empty">Harapan belum dapat dimuat.</p>`;
        if (storyList) storyList.innerHTML = `<p class="empty">Cerita belum dapat dimuat.</p>`;
    }
}

async function sendHope(event) {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    const text = document.getElementById("hope-text").value.trim();
    if (text.length < 2) {
        setStatus("Tulis harapan minimal 2 karakter.", true);
        return;
    }
    button.disabled = true;
    try {
        await addDoc(collection(db, "kotak_harapan"), {
            nama: profile.nama || child.nama,
            barang: text,
            tanggal: new Date().toISOString(),
            pemohon_uid: auth.currentUser.uid
        });
        event.currentTarget.reset();
        setStatus("Harapanmu sudah dikirim kepada pengasuh.");
        loadHopes();
    } catch (error) {
        console.error("Gagal mengirim harapan:", error);
        setStatus("Harapan belum terkirim. Coba lagi.", true);
    } finally {
        button.disabled = false;
    }
}

async function sendStory(event) {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    const text = document.getElementById("story-text").value.trim();
    if (text.length < 2) {
        setStatus("Tulis ceritamu minimal 2 karakter.", true);
        return;
    }
    button.disabled = true;
    try {
        await addDoc(collection(db, "ruang_curhat"), {
            nama: profile.nama || child.nama,
            pesan: text,
            tanggal: new Date().toISOString(),
            pemohon_uid: auth.currentUser.uid
        });
        event.currentTarget.reset();
        setStatus("Ceritamu sudah terkirim secara rahasia.");
        loadHopes();
    } catch (error) {
        console.error("Gagal mengirim cerita anak:", error);
        setStatus("Cerita belum terkirim. Coba lagi.", true);
    } finally {
        button.disabled = false;
    }
}

async function loadChildDirectory() {
    const select = document.getElementById("child-message-to");
    if (!select) return;
    try {
        const snapshot = await getDocs(query(collection(db, "anak_kontak")));
        childDirectory = snapshot.docs.map((item) => ({ uid: item.id, ...item.data() }))
            .filter((item) => item.uid !== auth.currentUser.uid)
            .sort((a, b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id"));
        select.innerHTML = childDirectory.length
            ? `<option value="">Pilih teman</option>${childDirectory.map((item) =>
                `<option value="${escapeHtml(item.uid)}">${escapeHtml(item.nama)}</option>`).join("")}`
            : `<option value="">Belum ada akun teman yang terdaftar</option>`;
    } catch (error) {
        console.error("Gagal memuat daftar teman:", error);
        select.innerHTML = `<option value="">Daftar teman belum dapat dimuat</option>`;
    }
}

async function sendChildMessage(event) {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    const toUid = document.getElementById("child-message-to").value;
    const recipient = childDirectory.find((item) => item.uid === toUid);
    const subject = document.getElementById("child-message-subject").value.trim();
    const body = document.getElementById("child-message-body").value.trim();
    if (!recipient) return setStatus("Pilih teman yang terdaftar.", true);
    if (!subject || !body) return setStatus("Subjek dan isi pesan wajib diisi.", true);
    button.disabled = true;
    try {
        await addDoc(collection(db, "internal_mail"), {
            from_uid: auth.currentUser.uid,
            from_name: profile.nama || child.nama,
            to_uid: recipient.uid,
            to_name: recipient.nama,
            subject,
            body,
            created_at: serverTimestamp(),
            read_at: null,
            recipient_deleted: false,
            sender_deleted: false
        });
        event.currentTarget.reset();
        setStatus("Pesan sudah dikirim.");
    } catch (error) {
        console.error("Gagal mengirim pesan anak:", error);
        setStatus("Pesan tidak terkirim. Pastikan penerima adalah anak dengan akun aktif.", true);
    } finally {
        button.disabled = false;
    }
}

function renderMessages() {
    const list = document.getElementById("child-message-list");
    if (!list) return;
    const records = (activeMessageFolder === "inbox" ? inbox : sent)
        .filter((message) => activeMessageFolder === "inbox" ? !message.recipient_deleted : !message.sender_deleted)
        .sort((a, b) => (b.created_at?.seconds || Number.MAX_SAFE_INTEGER) - (a.created_at?.seconds || Number.MAX_SAFE_INTEGER));
    list.innerHTML = records.length ? records.map((message) => {
        const incoming = message.to_uid === auth.currentUser.uid;
        return `<article class="record-item"><div><strong>${escapeHtml(message.subject || "(Tanpa subjek)")}</strong><small>${incoming ? "Dari" : "Kepada"} ${escapeHtml(incoming ? message.from_name : message.to_name)} · ${escapeHtml(message.body || "")}</small></div><span class="record-meta">${escapeHtml(message.created_at ? dateLabel(message.created_at) : "Baru saja")}</span></article>`;
    }).join("") : `<p class="empty">Belum ada pesan di folder ini.</p>`;
}
