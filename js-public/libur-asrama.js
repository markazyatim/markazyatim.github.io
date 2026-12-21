import { auth, db } from "../portal/js/config/firebase.js";
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";
import {
    doc,
    getDoc,
    onSnapshot,
    setDoc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { createNotionScheduleController } from "./libur-calendar.js?v=20261221-1";
import { renderFormalSopHtml, renderOutingSopBlocksHtml, renderPlanBVisualHtml, handleToggleAllDetails, printOfficialSop } from "./libur-sop.js?v=20261221-1";
import { getTodayShiftInfo, getShiftByBlock, renderGeneralDutiesHtml, renderLaporanShiftPanelHtml, printLaporanShiftA4 } from "./libur-laporan.js?v=20261221-1";

const DATA_REF = doc(db, "libur_asrama", "2026_2027_putri");
const WEBSITE_REF = doc(db, "pengaturan", "website");
const DATA_YEAR = "2026_2027_putri";

const CHILDREN = [
    { id: "nanay", name: "Nanay", grade: "SD", wave: 1 },
    { id: "suci", name: "Suci", grade: "SD", wave: 3 },
    { id: "rani", name: "Rani", grade: "SMP", wave: 1 },
    { id: "icha", name: "Icha", grade: "SMP", wave: 2 },
    { id: "aisyah", name: "Aisyah", grade: "SMP", wave: 2 },
    { id: "halimah", name: "Halimah", grade: "SMP", wave: 3 },
    { id: "vina", name: "Vina", grade: "SMA", wave: 1 },
    { id: "vani", name: "Vani", grade: "SMA", wave: 1 },
    { id: "intan", name: "Intan", grade: "SMA", wave: 2 },
    { id: "fia", name: "Fia", grade: "SMA", wave: 3 },
    { id: "dira", name: "Dira", grade: "SMA", wave: 3 }
];

const WAVES = [
    {
        id: 1,
        dates: "Sabtu, 19 Des – Jumat, 25 Des 2026",
        startLabel: "19 Des · 08.00",
        returnDate: "2026-12-25",
        reminder: "2026-12-24",
        pengasuh: "Bpk. Sulistiawan",
        holiday: ["nanay", "rani", "vina", "vani"],
        outingCount: 7
    },
    {
        id: 2,
        dates: "Sabtu, 26 Des 2026 – Jumat, 1 Jan 2027",
        startLabel: "26 Des · 08.00",
        returnDate: "2027-01-01",
        reminder: "2026-12-31",
        pengasuh: "Bpk. Sulistiawan (26–28) → Bpk. Guntur (29–1)",
        holiday: ["icha", "aisyah", "intan"],
        outingCount: 8
    },
    {
        id: 3,
        dates: "Sabtu, 2 Jan – Jumat, 8 Jan 2027",
        startLabel: "2 Jan · 08.00",
        returnDate: "2027-01-08",
        reminder: "2027-01-07",
        pengasuh: "Bpk. Guntur (2–7) → Ustadz Zaidun (8 Jan)",
        holiday: ["suci", "halimah", "fia", "dira"],
        outingCount: 7
    }
];

const OUTING_WAVES = [
    {
        wave: 1,
        stay: "7 anak",
        events: [
            ["Minggu, 20 Des", "06.30–10.00", "Taman Hutan Kota & Masjid Agung (Bpk. Sulistiawan + Musyrifah). Jauhi musik CFD; sarapan bekal dapur, Dzikir Pagi, Dhuha & Muroja'ah."],
            ["Selasa, 22 Des", "09.00–12.00", "Perpustakaan Kisaran — Baca 1 buku & 5 poin resensi. (Tukar Hari · Bpk. Sulistiawan)"],
            ["Kamis, 24 Des", "08.30–11.30", "Kolam Renang, Kisaran (Khusus Akhwat) — cek H-2 tertutup khusus wanita. (Cuti Bersama · Bpk. Sulistiawan)"]
        ]
    },
    {
        wave: 2,
        stay: "8 anak",
        events: [
            ["Minggu, 27 Des", "06.30–10.00", "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie. (Bpk. Sulistiawan + Musyrifah)"],
            ["Selasa, 29 Des", "09.00–12.00", "Perpustakaan Kisaran — Awal Shift 2. (Tukar Hari · Bpk. Guntur)"],
            ["Kamis, 31 Des", "08.30–11.30", "Kolam Renang, Kisaran (Khusus Akhwat) — cek H-2; anak SD ditemani Musyrifah & kakak SMA. (Bpk. Guntur)"]
        ]
    },
    {
        wave: 3,
        stay: "7 anak",
        events: [
            ["Minggu, 3 Jan", "06.30–10.00", "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie. (Bpk. Guntur + Musyrifah)"],
            ["Selasa, 5 Jan", "08.30–11.30", "Kolam Renang, Kisaran (Khusus Akhwat) — cek H-2 tgl merah Isra Mikraj; jika tutup aktifkan Plan B. (Bpk. Guntur)"],
            ["Kamis, 7 Jan", "09.00–12.00", "Perpustakaan Kisaran — Akhir Shift 2 + WA H-1 sore. (Bpk. Guntur)"]
        ]
    }
];

const KIT_ITEMS = [
    ["first-aid", "P3K"],
    ["raincoat", "Mantel plastik / terpal hujan"],
    ["helmet", "Helm SNI"],
    ["water", "Air minum & bekal dari dapur"],
    ["hijab", "Pengecekan gamis dan khimar aman"],
    ["attendance", "Daftar hadir anak dan pendamping"],
    ["contact", "Kontak pengasuh shift, Musyrifah, dan wali"],
    ["money", "Uang operasional sesuai RAB"],
    ["pool", "Konfirmasi H-2 Kolam Renang/Akhwat (bila ada)"],
    ["vehicle", "Cek Betor, motor, ban, dan BBM"]
];

const INITIAL_DATA = {
    checklist: {},
    kontrol: {},
    surat: {},
    override: {},
    laporan_shift: {},
    budget: { poolRate: 15000, bigTripMode: "auto" }
};

let websiteSettings = {};
let operationData = structuredCloneSafe(INITIAL_DATA);
let staffUser = null;
let staffProfile = null;
let unsubscribeOperations = null;
let unsubscribeWebsite = null;
let authRevision = 0;
let toastTimer;
let scheduleController = null;
let activeLaporanShiftKey = getTodayShiftInfo().shiftKey;

const element = (id) => document.getElementById(id);
const waveGrid = element("wave-grid");
const loginDialog = element("login-dialog");
const loginForm = element("login-form");
const loginMessage = element("login-message");
const panels = ["outing", "laporan", "kontrol", "rab", "surat"].map((name) => element(`panel-${name}`));

/**
 * Clone plain Firestore-compatible state without sharing nested mutable maps.
 * @param {object} value
 * @returns {object}
 */
function structuredCloneSafe(value) {
    return JSON.parse(JSON.stringify(value));
}

/**
 * Escape dynamic values before placing them in UI templates.
 * @param {*} value
 * @returns {string}
 */
function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

/**
 * Render the immutable public schedule using the approved wave assignments.
 */
function renderWaves(filter = "all") {
    waveGrid.replaceChildren();
    const visibleWaves = WAVES.filter((wave) => filter === "all" || String(wave.id) === filter);
    visibleWaves.forEach((wave) => {
        const holidayChildren = CHILDREN.filter((child) => wave.holiday.includes(child.id));
        const stayChildren = CHILDREN.filter((child) => !wave.holiday.includes(child.id));
        const card = document.createElement("article");
        card.className = "wave-card";
        card.innerHTML = `
            <header class="wave-top">
                <div class="wave-number">Gelombang ${wave.id}<span>${wave.outingCount} anak tetap di asrama</span></div>
                <p class="wave-dates">${escapeHtml(wave.dates)}</p>
            </header>
            <div class="wave-body">
                <div class="wave-meta">
                    <div><small>Mulai libur (tanpa jemput)</small><b>${escapeHtml(wave.startLabel)} WIB</b></div>
                    <div><small>Batas kembali</small><b>Jumat · 16.00 WIB</b></div>
                </div>
                <div class="child-group">
                    <h4>Libur <small>${holidayChildren.length} anak</small></h4>
                    <div class="child-chips">${holidayChildren.map((child) => `<span class="child-chip">${escapeHtml(child.name)} · ${child.grade}</span>`).join("")}</div>
                </div>
                <div class="child-group">
                    <h4 class="stay-title">Stay di asrama <small>${stayChildren.length} anak</small></h4>
                    <div class="child-chips">${stayChildren.map((child) => `<span class="child-chip">${escapeHtml(child.name)} · ${child.grade}</span>`).join("")}</div>
                </div>
                <p class="wave-reminder">Pengingat WA H-1 · Kamis, ${formatDateLong(wave.reminder)} pukul 16.00 WIB · Pengasuh: ${escapeHtml(wave.pengasuh)}</p>
            </div>`;
        waveGrid.appendChild(card);
    });
}

/**
 * Format a date-only value without shifting its calendar day.
 * @param {string} value
 * @returns {string}
 */
function formatDateLong(value) {
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime())
        ? value
        : new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

/**
 * Keep public contact details in sync with the public website settings document.
 */
function watchWebsiteSettings() {
    unsubscribeWebsite = onSnapshot(WEBSITE_REF, (snapshot) => {
        websiteSettings = snapshot.exists() ? snapshot.data() : {};
        document.querySelectorAll("[data-site]").forEach((node) => {
            const value = websiteSettings[node.dataset.site];
            node.textContent = typeof value === "string" && value.trim()
                ? value.trim()
                : node.dataset.site === "nama_yayasan"
                    ? "Yayasan Markaz Yatim Duafa Qurani"
                    : "Belum tersedia";
        });
        if (staffUser) renderInternalPanels();
    }, (error) => {
        console.error("Gagal memuat pengaturan website untuk halaman Libur Asrama:", error);
        showToast("Identitas yayasan gagal dimuat. Silakan muat ulang halaman.", "error");
    });
}

/**
 * Set active navigation and keep inaccessible panels out of the visitor view.
 * @param {string} tab
 */
function selectTab(tab) {
    const isInternal = ["outing", "laporan", "kontrol", "rab", "surat"].includes(tab);
    if (isInternal && !staffUser) {
        openLoginDialog();
        return;
    }
    document.querySelectorAll(".tab-button").forEach((button) => {
        const active = button.dataset.tab === tab;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.hidden = panel.id !== `panel-${tab}`;
    });
    if (isInternal) renderInternalPanels();
}

/**
 * Show the staff sign-in dialog without changing the currently visible public tab.
 */
function openLoginDialog() {
    if (!loginDialog.open) loginDialog.showModal();
    loginMessage.hidden = true;
    loginMessage.textContent = "";
    element("login-email").focus();
}

/**
 * Verify that the authenticated account exists in pegawai/{uid} and isn't an anak account.
 * @param {import("firebase/auth").User} user
 * @returns {Promise<object>}
 */
async function verifyEmployee(user) {
    const snapshot = await getDoc(doc(db, "pegawai", user.uid));
    if (!snapshot.exists()) throw new Error("Akun ini belum terdaftar sebagai pegawai.");
    const profile = snapshot.data();
    const roles = Array.isArray(profile.roles) ? profile.roles : [profile.role].filter(Boolean);
    if (String(profile.jenis_akun || "").toLowerCase() === "anak" || roles.includes("Anak Asuh")) {
        throw new Error("Akun Anak Asuh tidak memiliki akses ke halaman internal ini.");
    }
    return profile;
}

/**
 * Start or stop the private Firestore listener only after the employee profile is verified.
 * @param {import("firebase/auth").User|null} user
 */
async function handleAuthChange(user) {
    const revision = ++authRevision;
    if (unsubscribeOperations) {
        unsubscribeOperations();
        unsubscribeOperations = null;
    }
    staffUser = null;
    staffProfile = null;
    operationData = structuredCloneSafe(INITIAL_DATA);
    updateSessionBadge();
    renderLockedPanels();
    if (scheduleController) scheduleController.update({ includeInternal: false });
    if (!user) return;

    try {
        const profile = await verifyEmployee(user);
        if (revision !== authRevision) return;
        staffUser = user;
        staffProfile = profile;
        updateSessionBadge();
        if (scheduleController) scheduleController.update({ includeInternal: true });
        if (loginDialog.open) loginDialog.close();
        await ensureOperationsDocument();
        if (revision !== authRevision) return;
        unsubscribeOperations = onSnapshot(DATA_REF, (snapshot) => {
            operationData = snapshot.exists()
                ? { ...structuredCloneSafe(INITIAL_DATA), ...snapshot.data() }
                : structuredCloneSafe(INITIAL_DATA);
            renderInternalPanels();
        }, (error) => {
            console.error("Gagal menyinkronkan data operasional libur asrama:", error);
            showToast("Data internal gagal disinkronkan. Periksa koneksi dan aturan akses.", "error");
        });
        renderInternalPanels();
    } catch (error) {
        console.error("Verifikasi akses pegawai Libur Asrama gagal:", error);
        if (revision === authRevision) {
            if (loginDialog.open) {
                loginMessage.textContent = error.message || "Akun pegawai tidak dapat diverifikasi.";
                loginMessage.hidden = false;
            } else {
                showToast(error.message || "Akun pegawai tidak dapat diverifikasi.", "error");
            }
            try {
                await signOut(auth);
            } catch (signOutError) {
                console.error("Gagal mengakhiri sesi akun yang tidak terverifikasi:", signOutError);
            }
        }
    }
}

/**
 * Initialize the shared document once; all operational writes are restricted by Firestore rules.
 */
async function ensureOperationsDocument() {
    const snapshot = await getDoc(DATA_REF);
    if (!snapshot.exists()) {
        await setDoc(DATA_REF, {
            ...INITIAL_DATA,
            createdAt: new Date().toISOString(),
            createdBy: auth.currentUser.uid,
            schema: DATA_YEAR
        });
    }
}

/**
 * Reflect verified staff mode in the header and expose internal tab controls.
 */
function updateSessionBadge() {
    const badge = element("session-badge");
    const label = element("session-label");
    const button = element("auth-button");
    const staffMode = Boolean(staffUser && staffProfile);
    badge.dataset.mode = staffMode ? "staff" : "public";
    label.textContent = staffMode
        ? `Mode Pengasuh Aktif · ${staffProfile.nama || "Pegawai"}`
        : "Pengunjung Umum";
    button.textContent = staffMode ? "Logout" : "Login Pegawai";
    document.querySelectorAll(".tab-button.is-locked").forEach((tab) => {
        const label = tab.textContent.replace("🔒", "").trim();
        tab.setAttribute("aria-label", staffMode ? label : `${label}, khusus pegawai`);
        const lock = tab.querySelector("b");
        if (lock) lock.hidden = staffMode;
        tab.classList.toggle("is-locked", !staffMode);
    });
}

/**
 * Render only a locked prompt for visitors; private records are not read or displayed.
 */
function renderLockedPanels() {
    panels.forEach((panel) => {
        panel.innerHTML = `
            <div class="lock-callout">
                <span class="lock-symbol" aria-hidden="true">🔒</span>
                <strong>Khusus Pengasuh / Pegawai</strong>
                <p>Konten ini memuat data operasional dan pribadi. Login menggunakan akun pegawai terverifikasi untuk melanjutkan.</p>
                <button class="button button-gold" type="button" data-open-login>Login Akun Pegawai</button>
            </div>`;
    });
}

/**
 * Render internal modules from the approved immutable plan and current Firestore state.
 */
function renderInternalPanels() {
    if (!staffUser) {
        renderLockedPanels();
        return;
    }
    element("panel-outing").innerHTML = renderOutingPanel();
    element("panel-laporan").innerHTML = renderLaporanShiftPanelHtml("dark", operationData.laporan_shift || {}, activeLaporanShiftKey);
    element("panel-kontrol").innerHTML = renderControlPanel();
    element("panel-rab").innerHTML = renderBudgetPanel();
    element("panel-surat").innerHTML = renderLetterPanel();
}

/**
 * Build outings, transport, weather checks, contingency, routine, and duty rotation.
 * @returns {string}
 */
function renderOutingPanel() {
    const schedules = OUTING_WAVES.map((group) => `
        <article class="glass-card">
            <h3>Gelombang ${group.wave} · ${group.stay} stay</h3>
            <div class="table-wrap"><table class="data-table">
                <thead><tr><th>Hari / tanggal</th><th>Waktu</th><th>Kegiatan &amp; lokasi</th></tr></thead>
                <tbody>${group.events.map(([date, time, activity]) => `<tr><td>${escapeHtml(date)}</td><td>${escapeHtml(time)}</td><td>${escapeHtml(activity)}</td></tr>`).join("")}</tbody>
            </table></div>
            <p class="table-note">Bekal makan dan air minum dari dapur asrama · Rp0. Petugas lain tetap berjaga; asrama tidak pernah kosong.</p>
        </article>`).join("");

    return `
        <header class="panel-title"><div><p class="eyebrow">AKTIVITAS ANAK YANG STAY · DATA OPERASIONAL INTERNAL</p><h2>Outing, SOP (PIC &amp; Langkah), rundown &amp; plan B</h2><p>Armada milik panti: Betor dan sepeda motor; biaya armada hanya BBM dan parkir.</p></div></header>
        <div class="panel-grid">
            ${renderOutingSopBlocksHtml("dark")}
            ${schedules}
            <article class="glass-card span-all">
                <h3>Rihlah Besar · Minggu, 10 Januari 2027 · 08.00–14.00 WIB (Masuk Sekolah: Sabtu, 9 Jan)</h3>
                <div class="table-wrap"><table class="data-table"><thead><tr><th>Waktu</th><th>Rangkaian kegiatan</th><th>Catatan</th></tr></thead>
                    <tbody>
                        <tr><td>08.00</td><td>Persiapan, pengecekan rombongan dan keberangkatan</td><td>Seluruh 11 anak · Pengasuh Shift 3 (Ustadz Zaidun) + Musyrifah.</td></tr>
                        <tr><td>Lokasi pasar / swalayan Kisaran</td><td>Edukasi Muamalah — Belanja Cerdas dalam 3 tim campur SD–SMA</td><td>Modal Rp25.000 per anak (durasi maks. 60 menit).</td></tr>
                        <tr><td>Kembali ke asrama</td><td>Lomba Masak Besar &amp; Walimah Syukur</td><td>Paket B terkunci; konsumsi disiapkan di asrama.</td></tr>
                        <tr><td>14.00</td><td>Penutupan kegiatan dan kembali ke asrama</td><td>Penjagaan asrama tetap berjalan selama kegiatan luar.</td></tr>
                    </tbody>
                </table></div>
            </article>
            <article class="glass-card">
                <h3>Rundown di lokasi</h3>
                <ol>
                    <li>Pengasuh memeriksa kehadiran, kondisi anak, perlengkapan, dan pembagian pendamping sebelum berangkat.</li>
                    <li>Di pasar/swalayan, tiga tim campur SD–SMA berlatih menyusun kebutuhan dan mencatat penggunaan modal Rp25.000 per anak.</li>
                    <li>Pengasuh memeriksa belanja dan memastikan rombongan lengkap sebelum kembali ke asrama.</li>
                    <li>Di asrama, kegiatan dilanjutkan dengan lomba masak besar dan Walimah Syukur; area serta asrama tetap dalam pengawasan.</li>
                </ol>
                <p class="table-note">Urutan kegiatan terikat pada Paket B; jam detail per lokasi mengikuti keputusan pengasuh di hari pelaksanaan.</p>
            </article>
            <article class="glass-card">
                <h3>Protokol cuaca &amp; armada</h3>
                <ul>
                    <li>Cek cuaca H-1 pukul 20.00 WIB dan Hari-H pukul 06.00 WIB.</li>
                    <li>Anak SD wajib berada di bak Betor bersama pendamping.</li>
                    <li>Rapikan gamis dan khimar agar tidak tersangkut rantai atau roda; gunakan helm SNI.</li>
                    <li>Dilarang bonceng tiga. Siapkan terpal hujan dan periksa kendaraan, ban, serta BBM.</li>
                    <li>Jika kondisi perjalanan tidak aman, pengasuh mengaktifkan Plan B dan memberi kabar kepada wali.</li>
                </ul>
            </article>
            ${renderPlanBVisualHtml("dark")}
            <article class="glass-card">
                <h3>Panduan perjalanan Kisaran</h3>
                <ul>
                    <li>Periksa kondisi kendaraan, helm, muatan, dan rute yang dipilih sebelum berangkat.</li>
                    <li>Jaga jarak, patuhi rambu dan batas kecepatan, serta hindari titik padat bila pengasuh menilai tidak aman.</li>
                    <li>Berhenti hanya di lokasi aman; rombongan tetap bersama pendamping dan tidak terpisah.</li>
                    <li>Perjalanan kembali dihentikan bila cuaca atau kondisi anak membahayakan.</li>
                </ul>
                <p class="table-note">Tidak menetapkan nama jalan atau rute khusus yang belum diverifikasi.</p>
            </article>
            <article class="glass-card">
                <h3>Ritme harian asrama · Senin, Rabu, Jumat</h3>
                <div class="table-wrap"><table class="data-table"><thead><tr><th>Hari</th><th>Ritme kegiatan</th></tr></thead><tbody>
                    <tr><td>Senin</td><td>Shalat tepat waktu, dzikir pagi-petang, muroja'ah Al-Qur'an, kegiatan belajar, dan tugas harian sesuai jadwal pengasuh.</td></tr>
                    <tr><td>Rabu</td><td>Shalat tepat waktu, dzikir pagi-petang, muroja'ah Al-Qur'an, kegiatan belajar, dan tugas harian sesuai jadwal pengasuh.</td></tr>
                    <tr><td>Jumat</td><td>Shalat tepat waktu, dzikir pagi-petang, muroja'ah Al-Qur'an, kegiatan belajar, serta persiapan kebutuhan kegiatan berikutnya sesuai arahan pengasuh.</td></tr>
                </tbody></table></div>
                <p class="table-note">Jam harian rinci mengikuti jadwal resmi yang berlaku di asrama.</p>
            </article>
            <article class="glass-card span-all">
                <h3>Piket bergilir 3 gelombang</h3>
                <div class="table-wrap"><table class="data-table"><thead><tr><th>Gelombang</th><th>Kelompok stay</th><th>Rotasi piket</th><th>Pengawasan</th></tr></thead>
                    <tbody>${WAVES.map((wave) => {
        const stayNames = CHILDREN.filter((child) => !wave.holiday.includes(child.id)).map((child) => child.name).join(", ");
        return `<tr><td>Gelombang ${wave.id}</td><td>${escapeHtml(stayNames)}</td><td>Dapur &amp; bekal · kerapian perlengkapan · kebersihan ruang (bergiliran)</td><td>Petugas/musyrifah tetap berjaga di asrama</td></tr>`;
    }).join("")}</tbody></table></div>
                <p class="table-note">Pembagian nama penanggung jawab piket ditetapkan pengasuh; nama kelompok stay mengikuti jadwal resmi.</p>
            </article>
        </div>`;
}

/**
 * Derive a child's scheduled return deadline from their fixed wave assignment.
 * @param {object} child
 * @returns {string}
 */
function deadlineFor(child) {
    const wave = WAVES.find((entry) => entry.id === child.wave);
    return `${wave.returnDate}T16:00`;
}

/**
 * Calculate lateness in whole days, counting any fraction of a day as one day.
 * @param {string} returnAt
 * @param {string} deadline
 * @returns {number}
 */
function lateDays(returnAt, deadline) {
    if (!returnAt || returnAt <= deadline) return 0;
    const difference = new Date(returnAt).getTime() - new Date(deadline).getTime();
    return Math.max(1, Math.ceil(difference / 86400000));
}

/**
 * Resolve the live collective Rihlah status from attendance and verified-uzur records.
 * @returns {{status:string, detail:string, kind:string}}
 */
function rihlahDecision() {
    const records = CHILDREN.map((child) => ({
        child,
        record: operationData.kontrol?.[child.id] || {},
        late: lateDays(operationData.kontrol?.[child.id]?.waktuKembali || "", deadlineFor(child))
    }));
    const unexcusedLate = records.find(({ record, late }) => late > 0 && record.statusUzur === "tidak");
    if (unexcusedLate) {
        return {
            status: "DIBATALKAN",
            detail: `${unexcusedLate.child.name} terlambat tanpa uzur syar'i terverifikasi.`,
            kind: "cancelled"
        };
    }
    const incomplete = records.some(({ record, late }) => !record.waktuKembali || late > 0 && record.statusUzur !== "terverifikasi");
    if (incomplete) {
        return {
            status: "MENUNGGU KELENGKAPAN",
            detail: "Lengkapi waktu kembali dan verifikasi uzur syar'i bila ada keterlambatan.",
            kind: "pending"
        };
    }
    const allOnTime = records.every(({ late }) => late === 0);
    return allOnTime
        ? { status: "DILAKSANAKAN", detail: "Seluruh 11 anak telah kembali tepat waktu.", kind: "ready" }
        : { status: "DILAKSANAKAN", detail: "Keterlambatan tercatat dengan uzur syar'i terverifikasi.", kind: "ready" };
}

/**
 * Render all 11 private attendance records and the derived collective decision.
 * @returns {string}
 */
function renderControlPanel() {
    const decision = rihlahDecision();
    const rows = CHILDREN.map((child) => {
        const record = operationData.kontrol?.[child.id] || {};
        const deadline = deadlineFor(child);
        const late = lateDays(record.waktuKembali || "", deadline);
        const status = !record.waktuKembali ? "Belum" : late > 0 ? "Terlambat" : "Tepat";
        const sanction = late > 0 && record.statusUzur === "tidak" ? late * 2 : 0;
        return `<tr>
            <td><b>${escapeHtml(child.name)}</b><br><span class="table-note">${child.grade} · Gel. ${child.wave}</span></td>
            <td><input data-control="${child.id}" data-key="wali" value="${escapeHtml(record.wali || "")}" maxlength="100" placeholder="Nama wali / mahram" aria-label="Wali ${escapeHtml(child.name)}"></td>
            <td><input data-control="${child.id}" data-key="waktuJemput" type="datetime-local" value="${escapeHtml(record.waktuJemput || "")}" aria-label="Waktu mulai libur ${escapeHtml(child.name)}"></td>
            <td><input data-control="${child.id}" data-key="waktuKembali" type="datetime-local" value="${escapeHtml(record.waktuKembali || "")}" aria-label="Waktu kembali ${escapeHtml(child.name)}"></td>
            <td><span class="status-pill ${status === "Terlambat" ? "danger" : status === "Belum" ? "warning" : ""}">${status}</span></td>
            <td>${late ? `${late} hari · sanksi ${sanction || "menunggu verifikasi uzur"}×` : "—"}</td>
            <td><select data-control="${child.id}" data-key="statusUzur" aria-label="Verifikasi uzur syari ${escapeHtml(child.name)}">
                <option value="belum" ${(!record.statusUzur || record.statusUzur === "belum") ? "selected" : ""}>Belum diverifikasi</option>
                <option value="terverifikasi" ${record.statusUzur === "terverifikasi" ? "selected" : ""}>Uzur syar'i terverifikasi</option>
                <option value="tidak" ${record.statusUzur === "tidak" ? "selected" : ""}>Tanpa uzur syar'i</option>
            </select></td>
            <td><input data-control="${child.id}" data-key="catatanUzur" value="${escapeHtml(record.catatanUzur || "")}" maxlength="300" placeholder="Catatan uzur" aria-label="Catatan uzur ${escapeHtml(child.name)}"></td>
        </tr>`;
    }).join("");
    const decisionLabel = decision.kind === "cancelled" ? "danger" : decision.kind === "pending" ? "warning" : "";
    return `
        <header class="panel-title"><div><p class="eyebrow">KONTROL PULANG · KHUSUS PEGAWAI TERDAFTAR</p><h2>Kontrol 11 anak</h2><p>Status tersimpan dan tersinkron realtime antar perangkat.</p></div></header>
        <div class="glass-card">
            <h3>Keputusan Rihlah Besar · Minggu, 10 Januari 2027</h3>
            <div class="decision-banner ${decision.kind === "cancelled" ? "cancelled" : ""}">
                <span class="status-pill ${decisionLabel}">${escapeHtml(decision.status)}</span>
                <div><strong>Syarat kolektif 11 anak</strong><p>${escapeHtml(decision.detail)}</p></div>
            </div>
            <p class="table-note">Sanksi individu: potong jatah libur semester berikutnya 2× jumlah hari keterlambatan tanpa uzur syar'i, serta tunda izin keluar akhir pekan 1 bulan. Data uzur tetap menunggu verifikasi pegawai.</p>
        </div>
        <article class="glass-card spaced-card">
            <h3>Catatan pulang &amp; kembali wali / mahram (tanpa layanan jemput)</h3>
            <div class="table-wrap"><table class="data-table">
                <thead><tr><th>Anak / jadwal</th><th>Wali / mahram</th><th>Waktu mulai libur</th><th>Waktu kembali</th><th>Status</th><th>Terlambat / sanksi</th><th>Uzur syar'i</th><th>Catatan</th></tr></thead>
                <tbody>${rows}</tbody>
            </table></div>
            <p class="table-note">Batas kembali Jumat pukul 16.00 WIB sesuai gelombang anak. Setiap perubahan otomatis disimpan ke Firestore.</p>
        </article>`;
}

/**
 * Return the event-level budget totals using the approved base costs and selected pool tariff.
 * @returns {{waves:number[], outing:number, big:number, total:number, pool:number}}
 */
function calculateBudget() {
    const rate = operationData.budget?.poolRate === 10000 ? 10000 : 15000;
    const poolByWave = [9, 10, 9].map((participants) => participants * rate + 50000);
    const waveTotals = [0, 1, 2].map((index) => 30000 + 50000 + poolByWave[index] + 30000);
    const outing = waveTotals.reduce((sum, amount) => sum + amount, 0);
    const baseBigTrip = 370000;
    const mode = operationData.budget?.bigTripMode || "auto";
    const decision = rihlahDecision();
    const bigTripRuns = mode === "force" || mode === "auto" && decision.status !== "DIBATALKAN";
    const big = bigTripRuns ? baseBigTrip : 0;
    return { waves: waveTotals, outing, big, total: outing + big, pool: poolByWave.reduce((sum, amount) => sum + amount, 0) };
}

/**
 * Render itemized RAB, the simulation controls, and the staff-only equipment checklist.
 * @returns {string}
 */
function renderBudgetPanel() {
    const budget = calculateBudget();
    const decision = rihlahDecision();
    const poolRate = operationData.budget?.poolRate === 10000 ? 10000 : 15000;
    const tripMode = operationData.budget?.bigTripMode || "auto";
    return `
        <header class="panel-title"><div><p class="eyebrow">ANGGARAN FINAL · BEKAL ASRAMA RP0</p><h2>RAB interaktif &amp; ceklis</h2><p>Armada Betor dan motor milik panti; perhitungan BBM, parkir, dan kebutuhan kegiatan sesuai rincian final.</p></div></header>
        <div class="panel-grid">
            <article class="glass-card span-all">
                <h3>RAB per rihlah · tiga sesi per gelombang</h3>
                <div class="table-wrap"><table class="data-table"><thead><tr><th>Jenis rihlah</th><th>Komponen per sesi</th><th>Jumlah</th><th>Total 3 gelombang</th></tr></thead><tbody>
                    <tr><td>Minggu · Taman / Masjid</td><td>BBM Rp25.000 + parkir Rp5.000</td><td>Rp30.000 × 3</td><td>Rp90.000</td></tr>
                    <tr><td>Literasi · Perpustakaan Kisaran</td><td>BBM Rp25.000 + parkir Rp5.000 + buku resensi / ATK / surat Rp20.000</td><td>Rp50.000 × 3</td><td>Rp150.000</td></tr>
                    <tr><td>Kolam Renang, Kisaran (Akhwat)</td><td>Biaya masuk per anak + BBM / parkir Rp35.000 + loker / pelampung Rp15.000</td><td>Rp${formatNumber(poolRate)} / orang</td><td>Rp${formatNumber(budget.pool)}</td></tr>
                    <tr><td>Cadangan tiap gelombang</td><td>P3K, mantel plastik &amp; tambal ban</td><td>Rp30.000 × 3</td><td>Rp90.000</td></tr>
                </tbody></table></div>
                <div class="stat-grid">
                    <div class="stat-tile"><small>Gelombang 1 · 9 orang</small><strong>Rp${formatNumber(budget.waves[0])}</strong></div>
                    <div class="stat-tile"><small>Gelombang 2 · 10 orang</small><strong>Rp${formatNumber(budget.waves[1])}</strong></div>
                    <div class="stat-tile"><small>Gelombang 3 · 9 orang</small><strong>Rp${formatNumber(budget.waves[2])}</strong></div>
                    <div class="stat-tile"><small>Subtotal 9 sesi</small><strong>Rp${formatNumber(budget.outing)}</strong></div>
                    <div class="stat-tile"><small>Rihlah Besar · Paket B</small><strong>Rp${formatNumber(budget.big)}</strong></div>
                    <div class="stat-tile"><small>Total keseluruhan</small><strong>Rp${formatNumber(budget.total)}</strong></div>
                </div>
            </article>
            <article class="glass-card">
                <h3>Kontrol simulasi</h3>
                <label class="field-label" for="pool-rate">Tarif kolam muslimah
                    <select id="pool-rate" data-budget="poolRate">
                        <option value="15000" ${poolRate === 15000 ? "selected" : ""}>Rp15.000 / orang · tarif final</option>
                        <option value="10000" ${poolRate === 10000 ? "selected" : ""}>Rp10.000 / orang · simulasi</option>
                    </select>
                </label>
                <label class="field-label field-spaced" for="big-trip-mode">Status Rihlah Besar
                    <select id="big-trip-mode" data-budget="bigTripMode">
                        <option value="auto" ${tripMode === "auto" ? "selected" : ""}>Otomatis dari kontrol anak</option>
                        <option value="force" ${tripMode === "force" ? "selected" : ""}>Simulasi: dilaksanakan</option>
                        <option value="cancel" ${tripMode === "cancel" ? "selected" : ""}>Simulasi: dibatalkan</option>
                    </select>
                </label>
                <p class="table-note">Simulasi tidak mengubah data jadwal final. Anggaran Rihlah Besar terkunci pada Paket B; subtotal Rp370.000.</p>
                <div class="decision-banner decision-spaced ${budget.big ? "" : "cancelled"}">
                    <span class="status-pill ${budget.big ? "" : "danger"}">${tripMode === "auto" ? escapeHtml(decision.status) : tripMode === "force" ? "SIMULASI JALAN" : "SIMULASI BATAL"}</span>
                    <div><strong>${budget.big ? "Rihlah Besar masuk anggaran" : "Rihlah Besar tidak dihitung"}</strong><p>Total RAB saat ini Rp${formatNumber(budget.total)}.</p></div>
                </div>
            </article>
            <article class="glass-card">
                <h3>Rihlah Besar · rincian Paket B</h3>
                <div class="table-wrap"><table class="data-table"><thead><tr><th>Komponen</th><th>Nilai final</th></tr></thead><tbody>
                    <tr><td>Belanja Cerdas · 11 anak × Rp25.000</td><td>Rp275.000</td></tr>
                    <tr><td>Buah, minuman segar &amp; perlengkapan walimah</td><td>Rp55.000</td></tr>
                    <tr><td>BBM Betor &amp; motor + parkir dalam kota</td><td>Rp40.000</td></tr>
                    <tr><td><b>Subtotal Paket B</b></td><td><b>Rp370.000</b></td></tr>
                </tbody></table></div>
            </article>
            <article class="glass-card span-all">
                <h3>Ceklis perlengkapan H-1 · tersimpan realtime</h3>
                <div class="checklist">${KIT_ITEMS.map(([id, label]) => `
                    <label class="check-row"><input type="checkbox" data-checklist="${id}" ${operationData.checklist?.[id] ? "checked" : ""}><span>${escapeHtml(label)}</span></label>
                `).join("")}</div>
                <p class="table-note">Ceklist dipakai sebagai pengingat operasional; verifikasi akhir tetap dilakukan pengasuh.</p>
            </article>
        </div>`;
}

/**
 * Format Indonesian integer amounts without currency decoration.
 * @param {number} amount
 * @returns {string}
 */
function formatNumber(amount) {
    return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount);
}

/**
 * Return the contact information currently in effect, with saved overrides taking precedence.
 * @returns {object}
 */
function currentContacts() {
    return {
        nama_yayasan: operationData.override?.nama_yayasan || websiteSettings.nama_yayasan || "",
        alamat: operationData.override?.alamat || websiteSettings.alamat || "",
        telepon: operationData.override?.telepon || websiteSettings.telepon || "",
        wa_pengasuh: operationData.override?.wa_pengasuh || websiteSettings.telepon || "",
        nama_pengasuh: operationData.override?.nama_pengasuh || "Bpk. Sulistiawan / Bpk. Guntur / Ust. Zaidun",
        nama_ketua: operationData.override?.nama_ketua || "",
        nama_bendahara: operationData.override?.nama_bendahara || ""
    };
}

/**
 * Render the editable contact overrides and personalized leave-letter form.
 * @returns {string}
 */
function renderLetterPanel() {
    const contacts = currentContacts();
    const savedLetters = operationData.surat || {};
    const childrenOptions = CHILDREN.map((child) => `<option value="${child.id}">${escapeHtml(child.name)} · ${child.grade} · Gel. ${child.wave}</option>`).join("");
    return `
        <header class="panel-title"><div><p class="eyebrow">DOKUMEN SERAH-TERIMA · KONTAK H-1</p><h2>Surat izin &amp; kartu wali</h2><p>Isi data wali, simpan, lalu cetak dua bagian pada satu lembar A4.</p></div></header>
        <div class="panel-grid">
            <article class="glass-card span-all">
                <h3>Formulir izin pulang</h3>
                <form id="leave-form">
                    <div class="form-grid">
                        <label class="field-label" for="leave-child">Nama anak
                            <select id="leave-child" name="anak" required><option value="">Pilih anak</option>${childrenOptions}</select>
                        </label>
                        <label class="field-label" for="leave-wave">Gelombang &amp; jenjang
                            <input id="leave-wave" readonly placeholder="Terisi otomatis">
                        </label>
                        <label class="field-label" for="leave-guardian">Nama wali / mahram
                            <input id="leave-guardian" name="wali" maxlength="100" required>
                        </label>
                        <label class="field-label" for="leave-relation">Hubungan &amp; status mahram
                            <input id="leave-relation" name="hubungan" maxlength="100" placeholder="Orang tua / wali resmi / mahram" required>
                        </label>
                        <label class="field-label" for="leave-phone">Nomor WhatsApp wali
                            <input id="leave-phone" name="telepon_wali" type="tel" inputmode="tel" maxlength="24" placeholder="Contoh: 08xxxxxxxxxx" required>
                        </label>
                        <label class="field-label" for="leave-destination">Alamat tujuan selama libur
                            <input id="leave-destination" name="alamat_tujuan" maxlength="250" required>
                        </label>
                        <label class="field-label full" for="leave-notes">Catatan izin <span class="field-hint">Opsional</span>
                            <textarea id="leave-notes" name="catatan" rows="2" maxlength="500"></textarea>
                        </label>
                    </div>
                    <div class="form-actions">
                        <button class="button button-gold" type="submit">Simpan data izin</button>
                        <button class="button button-quiet" id="print-letter" type="button">Cetak Surat &amp; Kartu A4</button>
                        <button class="button button-quiet" id="send-reminder" type="button">Kirim Pengingat WA H-1</button>
                    </div>
                    <p class="table-note">Batas kembali: Jumat pukul 16.00 WIB. Pengingat dikirim H-1 (Kamis) pukul 16.00 WIB sesuai gelombang.</p>
                </form>
            </article>
            <article class="glass-card span-all">
                <h3>Pengaturan kontak override halaman ini</h3>
                <p>Default dimuat dari Pengaturan Website. Nilai override hanya berlaku untuk Libur Asrama.</p>
                <form id="override-form">
                    <div class="form-grid">
                        <label class="field-label">Nama yayasan<input name="nama_yayasan" value="${escapeHtml(contacts.nama_yayasan)}" maxlength="150"></label>
                        <label class="field-label">Nomor telepon / WhatsApp yayasan<input name="telepon" value="${escapeHtml(contacts.telepon)}" maxlength="40"></label>
                        <label class="field-label full">Alamat lengkap<input name="alamat" value="${escapeHtml(contacts.alamat)}" maxlength="250"></label>
                        <label class="field-label">WhatsApp khusus pengasuh<input name="wa_pengasuh" value="${escapeHtml(contacts.wa_pengasuh)}" maxlength="40"></label>
                        <label class="field-label">Tim pengasuh (loop 10 hari)<input name="nama_pengasuh" value="${escapeHtml(contacts.nama_pengasuh)}" maxlength="120"></label>
                        <label class="field-label">Nama Kepala RAY / Ketua<input name="nama_ketua" value="${escapeHtml(contacts.nama_ketua)}" maxlength="120"></label>
                        <label class="field-label">Nama Bendahara<input name="nama_bendahara" value="${escapeHtml(contacts.nama_bendahara)}" maxlength="120"></label>
                    </div>
                    <div class="form-actions"><button class="button button-gold" type="submit">Simpan override kontak</button><button class="button button-quiet" id="reset-override" type="button">Gunakan default website</button></div>
                </form>
            </article>
        </div>`;
}

/**
 * Save one field using a Firestore field path so simultaneous staff edits stay scoped.
 * @param {string} path
 * @param {*} value
 */
async function saveField(path, value) {
    if (!staffUser) throw new Error("Sesi pegawai telah berakhir. Silakan masuk kembali.");
    await updateDoc(DATA_REF, { [path]: value, updatedAt: new Date().toISOString(), updatedBy: staffUser.uid });
}

/**
 * Save a control row field and refresh calculations after Firestore confirms the write.
 * @param {HTMLInputElement|HTMLSelectElement} field
 */
async function saveControlField(field) {
    const childId = field.dataset.control;
    const key = field.dataset.key;
    if (!childId || !key || !staffUser) return;
    try {
        const updates = {
            [`kontrol.${childId}.${key}`]: field.value.trim(),
            updatedAt: new Date().toISOString(),
            updatedBy: staffUser.uid
        };
        if (key === "waktuKembali") {
            const child = CHILDREN.find((entry) => entry.id === childId);
            const days = child ? lateDays(field.value, deadlineFor(child)) : 0;
            updates[`kontrol.${childId}.status`] = !field.value ? "Belum" : days ? "Terlambat" : "Tepat";
            updates[`kontrol.${childId}.hariTerlambat`] = days;
        }
        await updateDoc(DATA_REF, updates);
        showToast("Data kontrol tersimpan.");
    } catch (error) {
        console.error("Gagal menyimpan kontrol kepulangan anak:", error);
        showToast("Perubahan kontrol gagal disimpan.", "error");
    }
}

/**
 * Load the saved letter entry for a selected child into the form.
 * @param {string} childId
 */
function populateLeaveForm(childId) {
    const child = CHILDREN.find((entry) => entry.id === childId);
    const form = element("leave-form");
    if (!child || !form) return;
    const wave = WAVES.find((entry) => entry.id === child.wave);
    element("leave-wave").value = `${child.grade} · Gelombang ${child.wave} · ${wave.dates} · Kembali ${formatDateLong(wave.returnDate)} maksimal 16.00 WIB`;
    const data = operationData.surat?.[child.id] || {};
    ["wali", "hubungan", "telepon_wali", "alamat_tujuan", "catatan"].forEach((key) => {
        const field = form.elements.namedItem(key);
        if (field && data[key] !== undefined) field.value = data[key];
    });
}

/**
 * Collect sanitized form values for Firestore and print output.
 * @returns {{child:object,data:object}}
 */
function getLeaveEntry() {
    const form = element("leave-form");
    const child = CHILDREN.find((entry) => entry.id === form.elements.namedItem("anak").value);
    if (!child) throw new Error("Pilih nama anak terlebih dahulu.");
    const data = {};
    ["wali", "hubungan", "telepon_wali", "alamat_tujuan", "catatan"].forEach((key) => {
        data[key] = String(form.elements.namedItem(key).value || "").trim();
    });
    return { child, data };
}

/**
 * Build a normalized Indonesian WhatsApp deep link with the scheduled H-1 reminder.
 * @param {string} number
 * @param {string} message
 * @returns {string}
 */
function whatsappUrl(number, message) {
    let normalized = String(number || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
    if (normalized.startsWith("0")) normalized = `62${normalized.slice(1)}`;
    if (normalized.startsWith("8")) normalized = `62${normalized}`;
    if (!/^62\d{8,15}$/.test(normalized)) throw new Error("Nomor WhatsApp belum valid. Gunakan format nomor Indonesia, misalnya 08xxxxxxxxxx.");
    return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Create the two A4 sections from the current leave record and effective contact settings.
 * @param {object} child
 * @param {object} data
 */
function preparePrintSheet(child, data) {
    const contacts = currentContacts();
    const wave = WAVES.find((entry) => entry.id === child.wave);
    const returnDate = `${formatDateLong(wave.returnDate)} · maksimal 16.00 WIB`;
    const safeText = (value) => escapeHtml(value || "—");
    const section = (copyTitle, guardianCopy) => `
        <section class="print-section ${guardianCopy ? "card-copy" : ""}">
            <div class="print-brand"><strong>${safeText(contacts.nama_yayasan)}</strong><span>Rumah Anak Yatim Putri Abu Darda · ${safeText(contacts.alamat)}</span><span>${safeText(contacts.telepon)}</span></div>
            <h1>${guardianCopy ? "KARTU PEGANGAN WALI" : "SURAT IZIN PULANG"}</h1>
            <h2>${copyTitle} · Libur Asrama Putri 2026/2027</h2>
            <div class="print-data">
                <p><b>Nama anak:</b> ${safeText(child.name)}</p><p><b>Jenjang / gelombang:</b> ${child.grade} · Gelombang ${child.wave}</p>
                <p><b>Nama wali / mahram:</b> ${safeText(data.wali)}</p><p><b>Hubungan / status mahram:</b> ${safeText(data.hubungan)}</p>
                <p><b>Nomor WhatsApp wali:</b> ${safeText(data.telepon_wali)}</p><p><b>Alamat tujuan libur:</b> ${safeText(data.alamat_tujuan)}</p>
                <p><b>Jadwal libur:</b> ${safeText(wave.dates)}</p><p><b>Batas kembali:</b> ${returnDate}</p>
            </div>
            <div class="print-rule">
                <b>Amanah wali:</b> pengantaran kembali menjadi tanggung jawab wali. Jaga shalat lima waktu, dzikir pagi-petang, muroja'ah harian, hijab syar'i, dan adab sesuai tata tertib asrama.
                ${data.catatan ? `<p><b>Catatan:</b> ${safeText(data.catatan)}</p>` : ""}
            </div>
            <p class="print-small">Mulai libur Sabtu pukul 08.00 WIB (tidak ada layanan penjemputan dari panti). Kembali ke asrama Jumat maksimal pukul 16.00 WIB.</p>
            <div class="print-signatures">
                <span>Wali / mahram<i></i>(________________________)</span>
                <span>Pengasuh Shift<i></i>(________________________)</span>
            </div>
        </section>`;
    element("print-sheet").innerHTML = `
        ${section("BAGIAN 1 · ARSIP PANTI", false)}
        <div class="print-cut"><span>✂ POTONG DI SINI</span></div>
        ${section("BAGIAN 2 · DIBAWA WALI", true)}`;
}

/**
 * Display a brief accessible status message without hiding the actionable page.
 * @param {string} message
 * @param {"success"|"error"} [kind]
 */
function showToast(message, kind = "success") {
    const toast = element("toast");
    toast.textContent = message;
    toast.dataset.kind = kind;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3600);
}

/**
 * Update the visible next H-1 reminder and countdown in WIB.
 */
function updateCountdown() {
    const now = Date.now();
    const reminders = WAVES.map((wave) => ({
        wave,
        at: new Date(`${wave.reminder}T16:00:00+07:00`).getTime()
    })).filter((reminder) => reminder.at >= now);
    const next = reminders[0];
    if (!next) {
        element("next-reminder-title").textContent = "Seluruh pengingat H-1 selesai";
        element("next-reminder-copy").textContent = "Masuk sekolah Sabtu, 9 Januari 2027 · Rihlah Besar Minggu, 10 Januari 2027.";
        element("next-reminder-countdown").textContent = "";
        return;
    }
    const dateLabel = formatDateLong(next.wave.reminder);
    element("next-reminder-title").textContent = `Pengingat Gelombang ${next.wave.id}`;
    element("next-reminder-copy").textContent = `Kamis, ${dateLabel} · pukul 16.00 WIB`;
    const distance = Math.max(0, next.at - now);
    const days = Math.floor(distance / 86400000);
    const hours = Math.floor(distance % 86400000 / 3600000);
    const minutes = Math.floor(distance % 3600000 / 60000);
    element("next-reminder-countdown").textContent = distance < 60000
        ? "Waktunya mengingatkan wali"
        : `${days} hari · ${hours} jam · ${minutes} menit lagi`;
}

/**
 * Apply the SOP text filter without hiding the public content from the initial page.
 * @param {string} value
 */
function filterSop(value = "") {
    const list = element("sop-list");
    if (!list) return;
    const { html, visibleCount } = renderFormalSopHtml("dark", value);
    list.innerHTML = html;
    element("sop-empty").hidden = visibleCount > 0;
}

/**
 * Register navigation, auth, form, and realtime operational interactions.
 */
function bindEvents() {
    document.querySelectorAll(".tab-button").forEach((button) => {
        button.tabIndex = button.dataset.tab === "jadwal" ? 0 : -1;
        button.addEventListener("click", () => selectTab(button.dataset.tab));
    });
    document.querySelector(".tabs").addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        const buttons = [...document.querySelectorAll(".tab-button")];
        const current = buttons.indexOf(document.activeElement);
        const nextIndex = (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[nextIndex].focus();
        event.preventDefault();
    });
    element("wave-filter").addEventListener("change", (event) => {
        renderWaves(event.target.value);
        if (scheduleController) scheduleController.update({ waveFilter: event.target.value });
    });
    element("sop-search").addEventListener("input", (event) => filterSop(event.target.value));
    element("auth-button").addEventListener("click", async () => {
        if (!staffUser) {
            openLoginDialog();
            return;
        }
        try {
            await signOut(auth);
            showToast("Anda telah keluar dari mode pegawai.");
        } catch (error) {
            console.error("Gagal keluar dari akun pegawai:", error);
            showToast("Logout gagal. Silakan coba kembali.", "error");
        }
    });
    element("login-close").addEventListener("click", () => loginDialog.close());
    loginDialog.addEventListener("click", (event) => {
        if (event.target === loginDialog) loginDialog.close();
    });
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = element("login-submit");
        const email = element("login-email").value.trim();
        const password = element("login-password").value;
        button.disabled = true;
        button.textContent = "Memverifikasi...";
        loginMessage.hidden = true;
        try {
            await signInWithEmailAndPassword(auth, email, password);
        } catch (error) {
            console.error("Login pegawai Libur Asrama gagal:", error);
            loginMessage.textContent = error.code === "auth/invalid-credential"
                ? "Email atau password tidak sesuai."
                : error.code === "auth/too-many-requests"
                    ? "Terlalu banyak percobaan. Coba kembali beberapa saat lagi."
                    : "Login gagal. Periksa koneksi dan data akun pegawai.";
            loginMessage.hidden = false;
        } finally {
            button.disabled = false;
            button.textContent = "Verifikasi & Masuk";
        }
    });

    document.addEventListener("click", async (event) => {
        const loginButton = event.target.closest("[data-open-login]");
        if (loginButton) {
            openLoginDialog();
            return;
        }
        if (event.target.closest("[data-print-sop]")) {
            printOfficialSop(currentContacts());
            return;
        }
        const toggleDetailsBtn = event.target.closest("[data-toggle-all-details]");
        if (toggleDetailsBtn) {
            handleToggleAllDetails(toggleDetailsBtn, document);
            return;
        }
        const lapStepBtn = event.target.closest("[data-lap-step]");
        if (lapStepBtn) {
            const nextShift = getShiftByBlock(Number(lapStepBtn.dataset.lapStep));
            activeLaporanShiftKey = nextShift.shiftKey;
            renderInternalPanels();
            return;
        }
        const lapPrintBtn = event.target.closest("[data-lap-print]");
        if (lapPrintBtn) {
            printLaporanShiftA4(lapPrintBtn.dataset.lapPrint, activeLaporanShiftKey, operationData.laporan_shift || {}, currentContacts());
            return;
        }
        if (event.target.id === "print-letter") {
            try {
                const { child, data } = getLeaveEntry();
                if (!data.wali || !data.hubungan || !data.telepon_wali || !data.alamat_tujuan) {
                    throw new Error("Lengkapi data wali, status mahram, nomor WhatsApp, dan alamat tujuan sebelum mencetak.");
                }
                preparePrintSheet(child, data);
                document.body.classList.add("printing-letter");
                window.print();
                return;
            } catch (error) {
                showToast(error.message, "error");
                return;
            }
        }
        if (event.target.id === "send-reminder") {
            try {
                const { child, data } = getLeaveEntry();
                const wave = WAVES.find((entry) => entry.id === child.wave);
                const contact = currentContacts();
                const recipient = data.telepon_wali || contact.wa_pengasuh;
                const message = `Assalamu'alaikum warahmatullahi wabarakatuh. Pengingat H-1 Libur Asrama Putri: ${child.name} (${child.grade}), Gelombang ${child.wave}. Jadwal kembali ke asrama Jumat, ${formatDateLong(wave.returnDate)}, paling lambat pukul 16.00 WIB oleh wali/mahram (tidak ada layanan penjemputan dari panti). Mohon konfirmasi dengan membalas pesan ini. Jazakumullahu khairan.`;
                window.open(whatsappUrl(recipient, message), "_blank", "noopener,noreferrer");
            } catch (error) {
                showToast(error.message, "error");
            }
        }
        if (event.target.id === "reset-override") {
            const form = element("override-form");
            form.reset();
            ["nama_yayasan", "alamat", "telepon", "wa_pengasuh", "nama_pengasuh", "nama_ketua", "nama_bendahara"].forEach((key) => {
                operationData.override[key] = "";
            });
            try {
                await saveField("override", operationData.override);
                renderInternalPanels();
                showToast("Kontak kembali menggunakan default Pengaturan Website.");
            } catch (error) {
                console.error("Gagal menghapus override kontak:", error);
                showToast("Override kontak gagal direset.", "error");
            }
        }
    });

    document.addEventListener("change", async (event) => {
        const field = event.target;
        if (field.matches("[data-lap-select-shift]")) {
            activeLaporanShiftKey = field.value;
            renderInternalPanels();
            return;
        }
        if (field.matches("[data-lap-day]")) {
            const dKey = field.dataset.lapDay;
            const fKey = field.dataset.lapField;
            const val = field.type === "checkbox" ? field.checked : field.value.trim();
            try {
                await setDoc(DATA_REF, {
                    laporan_shift: {
                        [activeLaporanShiftKey]: {
                            harian: { [dKey]: { [fKey]: val } }
                        }
                    },
                    updatedAt: new Date().toISOString(),
                    updatedBy: staffUser?.uid || ""
                }, { merge: true });
                showToast("Laporan harian tersimpan realtime.");
            } catch (error) {
                console.error("Gagal menyimpan laporan harian pengasuh:", error);
                showToast("Laporan harian gagal disimpan.", "error");
            }
            return;
        }
        if (field.matches("[data-control]")) {
            await saveControlField(field);
            return;
        }
        if (field.matches("[data-checklist]")) {
            try {
                await saveField(`checklist.${field.dataset.checklist}`, field.checked);
                showToast("Ceklis tersimpan.");
            } catch (error) {
                console.error("Gagal menyimpan ceklis perlengkapan:", error);
                field.checked = !field.checked;
                showToast("Ceklis gagal disimpan.", "error");
            }
            return;
        }
        if (field.matches("[data-budget]")) {
            const value = field.dataset.budget === "poolRate" ? Number(field.value) : field.value;
            try {
                await saveField(`budget.${field.dataset.budget}`, value);
                showToast("Simulasi RAB tersimpan.");
            } catch (error) {
                console.error("Gagal menyimpan simulasi RAB:", error);
                showToast("Perubahan simulasi gagal disimpan.", "error");
            }
        }
    });
    document.addEventListener("change", (event) => {
        if (event.target.id === "leave-child") populateLeaveForm(event.target.value);
    });
    document.addEventListener("submit", async (event) => {
        if (event.target.matches("[data-lap-handover-form]")) {
            event.preventDefault();
            const form = event.target;
            const payload = {};
            const fd = new FormData(form);
            for (const [k, v] of fd.entries()) payload[k] = String(v).trim();
            form.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
                payload[cb.name] = cb.checked;
            });
            try {
                await setDoc(DATA_REF, {
                    laporan_shift: {
                        [activeLaporanShiftKey]: {
                            serah_terima: {
                                ...payload,
                                updatedAt: new Date().toISOString(),
                                updatedBy: staffUser?.uid || ""
                            }
                        }
                    },
                    updatedAt: new Date().toISOString(),
                    updatedBy: staffUser?.uid || ""
                }, { merge: true });
                showToast("Laporan akhir & serah terima shift tersimpan realtime.");
            } catch (error) {
                console.error("Gagal menyimpan laporan serah terima:", error);
                showToast("Laporan serah terima gagal disimpan.", "error");
            }
            return;
        }
        if (event.target.id === "leave-form") {
            event.preventDefault();
            try {
                const { child, data } = getLeaveEntry();
                if (!data.wali || !data.hubungan || !data.telepon_wali || !data.alamat_tujuan) {
                    throw new Error("Lengkapi data wali, status mahram, nomor WhatsApp, dan alamat tujuan.");
                }
                await saveField(`surat.${child.id}`, { ...data, updatedAt: new Date().toISOString(), updatedBy: staffUser.uid });
                showToast("Data surat izin tersimpan dan tersinkron.");
            } catch (error) {
                console.error("Gagal menyimpan surat izin:", error);
                showToast(error.message || "Surat izin gagal disimpan.", "error");
            }
        }
        if (event.target.id === "override-form") {
            event.preventDefault();
            const formData = new FormData(event.target);
            const override = Object.fromEntries([...formData.entries()].map(([key, value]) => [key, String(value).trim()]));
            try {
                await saveField("override", override);
                showToast("Override kontak tersimpan untuk halaman Libur Asrama.");
            } catch (error) {
                console.error("Gagal menyimpan override kontak:", error);
                showToast("Override kontak gagal disimpan.", "error");
            }
        }
    });
}

/**
 * Restore the screen after browser print preview closes.
 */
window.addEventListener("afterprint", () => document.body.classList.remove("printing-letter"));

/**
 * Update the live active shift seal on the Hero card based on the continuous 10-day loop.
 */
function updateHeroShiftSeal() {
    const shift = getTodayShiftInfo();
    const cap = element("hero-shift-caption");
    const nm = element("hero-shift-name");
    const meta = element("hero-shift-meta");
    const hrs = element("hero-shift-hours");
    if (cap) cap.textContent = `SHIFT AKTIF (${shift.code} · PUTARAN ${shift.cycle} · HARI ${shift.dayInShift}/10)`;
    if (nm) nm.textContent = shift.name;
    if (meta) meta.textContent = `Loop 10 Hari: Sulistiawan → Guntur → Ust. Zaidun`;
    if (hrs) hrs.textContent = shift.dutyHoursLabel;
}

/**
 * Initialize the public schedule and Firebase listeners.
 */
function initialize() {
    updateHeroShiftSeal();
    renderWaves();
    const dutiesMount = element("general-duties-mount");
    if (dutiesMount) dutiesMount.innerHTML = renderGeneralDutiesHtml("dark");
    filterSop("");
    const mount = element("notion-schedule-mount");
    if (mount) {
        scheduleController = createNotionScheduleController(mount, {
            initialView: "calendar",
            theme: "dark",
            includeInternal: false,
            waveFilter: element("wave-filter")?.value || "all",
            onViewChange: (view) => {
                if (waveGrid) waveGrid.hidden = view !== "cards";
            },
            onNotify: (msg) => showToast(msg)
        });
    }
    renderLockedPanels();
    bindEvents();
    watchWebsiteSettings();
    updateCountdown();
    window.setInterval(updateCountdown, 60000);
    onAuthStateChanged(auth, handleAuthChange, (error) => {
        console.error("Gagal memantau sesi Firebase Auth pada Libur Asrama:", error);
        showToast("Status sesi tidak dapat diperiksa. Muat ulang halaman untuk mencoba kembali.", "error");
    });
}

initialize();
