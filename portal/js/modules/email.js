import { auth, db } from "../config/firebase.js";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    limit,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    updateDoc,
    where
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { tampilkanNotifikasi } from "../utils/ui.js";
import { roleCanUseInternalMail, syncEmployeeMailDirectory } from "../utils/mail-directory.js";

let unsubscribeInbox;
let unsubscribeSent;
let unsubscribeRecipients = [];

export function initEmailInternal() {
    unsubscribeInbox?.();
    unsubscribeSent?.();
    unsubscribeRecipients.forEach((unsubscribe) => unsubscribe());
    unsubscribeRecipients = [];
    const view = document.getElementById("view-email");
    view.innerHTML = `
        <div class="mail-heading"><div><p class="settings-eyebrow">KOMUNIKASI INTERNAL</p><h2>Email Internal</h2><p class="text-muted">Kirim pesan kepada pegawai lain atau anak asuh di portal.</p></div><button id="mail-compose-open" class="btn-primary"><i class="fas fa-pen"></i> Tulis pesan</button></div>
        <div class="mail-layout">
            <aside class="card mail-folders">
                <button class="mail-folder active" data-folder="inbox"><i class="fas fa-inbox"></i> Kotak masuk <span id="mail-inbox-count"></span></button>
                <button class="mail-folder" data-folder="sent"><i class="fas fa-paper-plane"></i> Terkirim</button>
                <button class="mail-folder" data-folder="trash"><i class="fas fa-trash"></i> Sampah</button>
            </aside>
            <section class="card mail-main">
                <div id="mail-compose" class="mail-compose hidden">
                    <h3>Pesan baru</h3>
                    <form id="mail-compose-form">
                        <div class="form-group"><label for="mail-to">Kepada</label><select id="mail-to" required><option value="">Memuat daftar pegawai...</option></select></div>
                        <div class="form-group"><label for="mail-subject">Subjek</label><input id="mail-subject" maxlength="160" required></div>
                        <div class="form-group"><label for="mail-body">Pesan</label><textarea id="mail-body" rows="7" maxlength="20000" required></textarea></div>
                        <div class="mail-compose-actions"><button type="button" class="btn-icon" id="mail-compose-cancel" aria-label="Batal"><i class="fas fa-xmark"></i></button><button type="submit" class="btn-primary" id="mail-send"><i class="fas fa-paper-plane"></i> Kirim</button></div>
                    </form>
                </div>
                <div class="mail-list-header"><h3 id="mail-folder-title">Kotak masuk</h3><input id="mail-search" type="search" placeholder="Cari email..." aria-label="Cari email"></div>
                <div id="mail-list" class="mail-list"><p class="text-muted">Memuat pesan...</p></div>
                <article id="mail-detail" class="mail-detail hidden"></article>
            </section>
        </div>
    `;

    let activeFolder = "inbox";
    let messages = [];
    let recipients = [];
    let childRecipients = [];
    let inboxMessages = [];
    let sentMessages = [];
    const user = auth.currentUser;

    if (!user) {
        document.getElementById("mail-list").innerHTML = `<p class="mail-empty">Silakan masuk untuk melihat email.</p>`;
        return;
    }

    let userDirectory = { nama: user.displayName || user.email || "Pegawai" };
    const handleSnapshot = (kind, snapshot) => {
        const records = snapshot.docs.map((message) => ({
            id: message.id,
            ...message.data(),
            created_at: message.data().created_at?.toDate?.().toISOString() || null,
            read_at: message.data().read_at?.toDate?.().toISOString() || null
        }));
        if (kind === "inbox") inboxMessages = records;
        else sentMessages = records;
        const combined = new Map([...inboxMessages, ...sentMessages].map((message) => [message.id, message]));
        const pendingFallback = "9999-12-31T23:59:59.999Z";
        messages = [...combined.values()].sort((first, second) =>
            (second.created_at || pendingFallback).localeCompare(first.created_at || pendingFallback));
        render();
        updateUnreadBadge();
    };

    const showLoadError = (error, target, message) => {
        console.error(message, error);
        const element = document.getElementById(target);
        if (element instanceof HTMLSelectElement) {
            element.innerHTML = `<option value="">${message}</option>`;
        } else if (element) {
            element.innerHTML = `<p class="mail-empty text-danger">${message}</p>`;
        }
        tampilkanNotifikasi(message, "error");
    };

    const updateUnreadBadge = () => {
        const count = messages.filter((message) => message.to_uid === user.uid
            && !message.read_at
            && !message.recipient_deleted).length;
        const badge = document.getElementById("mail-unread-badge");
        const headerBadge = document.getElementById("header-mail-unread-badge");
        badge.textContent = count > 99 ? "99+" : String(count);
        badge.classList.toggle("hidden", count === 0);
        headerBadge.textContent = count > 99 ? "99+" : String(count);
        headerBadge.classList.toggle("hidden", count === 0);
        document.getElementById("mail-inbox-count").textContent = count ? String(count) : "";
    };

    const render = () => {
        const title = { inbox: "Kotak masuk", sent: "Terkirim", trash: "Sampah" }[activeFolder];
        document.getElementById("mail-folder-title").textContent = title;
        const searchTerm = document.getElementById("mail-search").value.trim().toLowerCase();
        const visible = messages.filter((message) => {
            const ownTrash = message.to_uid === user.uid ? message.recipient_deleted : message.sender_deleted;
            const matchesFolder = activeFolder === "trash" ? ownTrash
                : activeFolder === "sent" ? message.from_uid === user.uid && !message.sender_deleted
                    : message.to_uid === user.uid && !message.recipient_deleted;
            const text = `${message.subject} ${message.body} ${message.from_name} ${message.to_name}`.toLowerCase();
            return matchesFolder && text.includes(searchTerm);
        });
        const list = document.getElementById("mail-list");
        if (!visible.length) {
            list.innerHTML = `<p class="mail-empty">Belum ada email.</p>`;
            return;
        }
        list.innerHTML = visible.map((message) => {
            const incoming = message.to_uid === user.uid;
            const unread = incoming && !message.read_at;
            const otherParty = incoming ? message.from_name : message.to_name;
            const bodyText = String(message.body || "");
            const subjectText = String(message.subject || "(Tanpa subjek)");
            return `<button class="mail-row${unread ? " unread" : ""}" data-open="${escapeHtml(message.id)}">
                <span class="mail-row-icon"><i class="fas ${unread ? "fa-envelope" : "fa-envelope-open"}"></i></span>
                <span class="mail-row-content"><strong>${escapeHtml(otherParty || "Pegawai")}</strong><span>${escapeHtml(subjectText)}</span><small>${escapeHtml(bodyText.slice(0, 110))}</small></span>
                <time>${formatDate(message.created_at) || "Baru saja"}</time>
            </button>`;
        }).join("");
    };

    view.querySelectorAll(".mail-folder").forEach((button) => {
        button.addEventListener("click", () => {
            activeFolder = button.dataset.folder;
            view.querySelectorAll(".mail-folder").forEach((item) => item.classList.toggle("active", item === button));
            document.getElementById("mail-detail").classList.add("hidden");
            document.getElementById("mail-list").classList.remove("hidden");
            render();
        });
    });
    document.getElementById("mail-search").addEventListener("input", render);

    document.getElementById("mail-list").addEventListener("click", async (event) => {
        const row = event.target.closest("[data-open]");
        if (!row) return;
        const message = messages.find((item) => item.id === row.dataset.open);
        if (!message) return;
        if (message.to_uid === user.uid && !message.read_at) {
            try {
                await updateDoc(doc(db, "internal_mail", message.id), { read_at: serverTimestamp() });
                message.read_at = new Date().toISOString();
                updateUnreadBadge();
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal memperbarui status pesan. Periksa izin Firestore.", "error");
            }
        }
        showMessage(message);
    });

    const showMessage = (message) => {
        const detail = document.getElementById("mail-detail");
        const incoming = message.to_uid === user.uid;
        const deleted = incoming ? message.recipient_deleted : message.sender_deleted;
        const subjectText = String(message.subject || "(Tanpa subjek)");
        const bodyText = String(message.body || "");
        detail.innerHTML = `
            <button type="button" class="mail-back" id="mail-back"><i class="fas fa-arrow-left"></i> Kembali ke daftar</button>
            <h2>${escapeHtml(subjectText)}</h2>
            <p class="mail-detail-meta"><strong>${escapeHtml(incoming ? message.from_name : "Saya")}</strong> kepada ${escapeHtml(message.to_name || "-")} · ${formatDate(message.created_at) || "Baru saja"}</p>
            <div class="mail-message-body">${escapeHtml(bodyText).replace(/\n/g, "<br>")}</div>
            <div class="mail-detail-actions">
                ${incoming && activeFolder !== "trash" ? `<button id="mail-reply" class="btn-primary"><i class="fas fa-reply"></i> Balas</button>` : ""}
                <button id="mail-delete" class="btn-icon text-danger" title="${deleted ? "Pulihkan" : "Pindahkan ke sampah"}"><i class="fas ${deleted ? "fa-rotate-left" : "fa-trash"}"></i> ${deleted ? "Pulihkan" : "Hapus"}</button>
            </div>`;
        detail.classList.remove("hidden");
        document.getElementById("mail-list").classList.add("hidden");
        document.getElementById("mail-back").onclick = () => {
            detail.classList.add("hidden");
            document.getElementById("mail-list").classList.remove("hidden");
        };
        const replyButton = document.getElementById("mail-reply");
        if (replyButton) replyButton.onclick = () => {
            const composeBox = document.getElementById("mail-compose");
            const toSelect = document.getElementById("mail-to");
            composeBox.classList.remove("hidden");
            toSelect.value = message.from_uid || "";
            if (message.from_uid && toSelect.value !== message.from_uid) {
                tampilkanNotifikasi("Pengirim belum muncul di daftar penerima aktif. Pilih penerima secara manual.", "error");
            }
            document.getElementById("mail-subject").value = subjectText.startsWith("Re: ") ? subjectText : `Re: ${subjectText}`;
            document.getElementById("mail-body").value = `\n\n— Pesan sebelumnya —\n${bodyText}`;
            document.getElementById("mail-detail").classList.add("hidden");
            document.getElementById("mail-list").classList.remove("hidden");
            composeBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        };
        document.getElementById("mail-delete").onclick = async () => {
            try {
                const field = incoming ? "recipient_deleted" : "sender_deleted";
                await updateDoc(doc(db, "internal_mail", message.id), { [field]: !deleted });
                tampilkanNotifikasi(deleted ? "Email dipulihkan." : "Email dipindahkan ke sampah.", "success");
                detail.classList.add("hidden");
                document.getElementById("mail-list").classList.remove("hidden");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal memperbarui email. Periksa izin Firestore.", "error");
            }
        };
    };

    const compose = document.getElementById("mail-compose");
    document.getElementById("mail-compose-open").onclick = () => compose.classList.remove("hidden");
    document.getElementById("mail-compose-cancel").onclick = () => {
        compose.classList.add("hidden");
        document.getElementById("mail-compose-form").reset();
    };
    document.getElementById("mail-compose-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = document.getElementById("mail-send");
        button.disabled = true;
        try {
            const recipient = [...recipients, ...childRecipients]
                .find((item) => item.uid === document.getElementById("mail-to").value);
            if (!recipient) throw new Error("Pilih penerima yang valid.");
            const senderProfile = await senderProfilePromise;
            if (!senderProfile) throw new Error("Data profil pengirim belum dapat dimuat.");
            const subject = document.getElementById("mail-subject").value.trim();
            const body = document.getElementById("mail-body").value.trim();
            if (!subject || !body) throw new Error("Subjek dan isi pesan wajib diisi.");
            await addDoc(collection(db, "internal_mail"), {
                from_uid: user.uid,
                from_name: userDirectory.nama,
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
            compose.classList.add("hidden");
            tampilkanNotifikasi("Email berhasil dikirim.", "success");
            activeFolder = "sent";
            view.querySelectorAll(".mail-folder").forEach((item) => item.classList.toggle("active", item.dataset.folder === activeFolder));
            render();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Email gagal dikirim. Periksa koneksi dan izin Firestore.", "error");
        } finally {
            button.disabled = false;
        }
    });

    const senderProfilePromise = getDoc(doc(db, "pegawai", user.uid)).then(async (profile) => {
        if (!profile.exists()) throw new Error("Data pegawai tidak ditemukan.");
        const data = profile.data();
        userDirectory.nama = data.nama || userDirectory.nama;
        await syncEmployeeMailDirectory(user.uid, { ...data, nama: userDirectory.nama });
        return data;
    }).catch((error) => {
        console.error("Gagal menyiapkan direktori email pribadi:", error);
        tampilkanNotifikasi("Gagal memuat profil pengirim email.", "error");
        return null;
    });

    getDoc(doc(db, "pengaturan", "otoritas")).then((settings) => {
        const roles = settings.exists() ? settings.data().roles || {} : {};
        const renderRecipients = () => {
            const select = document.getElementById("mail-to");
            if (!select) return;
            const previousSelection = select.value;
            const employeeOptions = recipients.map((recipient) =>
                `<option value="${escapeHtml(recipient.uid)}">${escapeHtml(recipient.nama)} — ${escapeHtml(recipient.email)}</option>`
            ).join("");
            const childOptions = childRecipients.map((recipient) =>
                `<option value="${escapeHtml(recipient.uid)}">${escapeHtml(recipient.nama)} — Anak Asuh</option>`
            ).join("");
            select.innerHTML = employeeOptions || childOptions
                ? `<option value="">Pilih penerima</option>${employeeOptions ? `<optgroup label="Pegawai">${employeeOptions}</optgroup>` : ""}${childOptions ? `<optgroup label="Anak Asuh">${childOptions}</optgroup>` : ""}`
                : `<option value="">Belum ada penerima email yang tersedia</option>`;
            if (previousSelection) select.value = previousSelection;
        };
        unsubscribeRecipients.push(onSnapshot(
            query(collection(db, "pegawai_email"), orderBy("nama"), limit(500)),
            (snapshot) => {
                recipients = snapshot.docs
                    .map((item) => ({ uid: item.id, ...item.data() }))
                    .filter((recipient) => recipient.uid !== user.uid && recipient.email
                        && roleCanUseInternalMail(recipient.roles || recipient.role, roles));
                renderRecipients();
            },
            (error) => showLoadError(error, "mail-to", "Gagal memuat daftar penerima. Periksa aturan Firestore.")
        ));
        unsubscribeRecipients.push(onSnapshot(
            query(collection(db, "anak_kontak"), orderBy("nama"), limit(500)),
            (snapshot) => {
                childRecipients = snapshot.docs
                    .map((item) => ({ uid: item.id, ...item.data() }))
                    .filter((recipient) => recipient.uid !== user.uid);
                renderRecipients();
            },
            (error) => showLoadError(error, "mail-to", "Gagal memuat daftar anak yang dapat menerima email.")
        ));
    }).catch((error) => showLoadError(error, "mail-to", "Gagal memuat pengaturan hak akses email."));

    unsubscribeInbox = onSnapshot(
        query(collection(db, "internal_mail"), where("to_uid", "==", user.uid), orderBy("created_at", "desc"), limit(100)),
        (snapshot) => handleSnapshot("inbox", snapshot),
        (error) => showLoadError(error, "mail-list", "Gagal memuat kotak masuk. Periksa aturan Firestore.")
    );
    unsubscribeSent = onSnapshot(
        query(collection(db, "internal_mail"), where("from_uid", "==", user.uid), orderBy("created_at", "desc"), limit(100)),
        (snapshot) => handleSnapshot("sent", snapshot),
        (error) => showLoadError(error, "mail-list", "Gagal memuat email terkirim. Periksa aturan Firestore.")
    );
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}
