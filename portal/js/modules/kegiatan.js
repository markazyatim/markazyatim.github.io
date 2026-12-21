// portal/js/modules/kegiatan.js
import { auth, db } from "../config/firebase.js";
import { doc, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { tampilkanNotifikasi } from "../utils/ui.js";
import { createNotionScheduleController } from "../../../js-public/libur-calendar.js?v=20261221-1";
import { renderFormalSopHtml, renderOutingSopBlocksHtml, renderPlanBVisualHtml, handleToggleAllDetails, printOfficialSop } from "../../../js-public/libur-sop.js?v=20261221-1";
import { getTodayShiftInfo, getShiftByBlock, renderGeneralDutiesHtml, renderLaporanShiftPanelHtml, printLaporanShiftA4 } from "../../../js-public/libur-laporan.js?v=20261221-1";

const LIBUR_DOC = doc(db, "libur_asrama", "2026_2027_putri");
const WEBSITE_DOC = doc(db, "pengaturan", "website");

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
        startLabel: "Sabtu, 19 Des · 08.00 WIB",
        returnDate: "2026-12-25",
        reminder: "Kamis, 24 Des 2026 · 16.00 WIB",
        pengasuh: "Bpk. Sulistiawan",
        holiday: ["nanay", "rani", "vina", "vani"],
        stayCount: 7,
        participants: 9,
        outings: [
            ["Minggu, 20 Des (06.30–10.00)", "Taman Hutan Kota & Masjid Agung (Bpk. Sulistiawan + Musyrifah). Jauhi musik CFD, sarapan bekal dapur, Dzikir Pagi, Dhuha & Muroja'ah."],
            ["Selasa, 22 Des (09.00–12.00) [Tukar Hari]", "Perpustakaan Kisaran — Baca 1 buku & 5 poin resensi. (Bpk. Sulistiawan + Musyrifah)"],
            ["Kamis, 24 Des (08.30–11.30) [Cuti Bersama]", "Kolam Renang, Kisaran (Khusus Akhwat) — tertutup khusus wanita, cek H-2. (Bpk. Sulistiawan)"]
        ],
        piket: { dapur: "Intan & Fia (SMA)", asrama: "Dira (SMA), Aisyah (SMP)", halaman: "Icha, Halimah (SMP), Suci (SD)", sd: "Dira / Intan & Musyrifah mendampingi Suci di Betor" }
    },
    {
        id: 2,
        dates: "Sabtu, 26 Des 2026 – Jumat, 1 Jan 2027",
        startLabel: "Sabtu, 26 Des · 08.00 WIB",
        returnDate: "2027-01-01",
        reminder: "Kamis, 31 Des 2026 · 16.00 WIB",
        pengasuh: "Bpk. Sulistiawan (26–28) → Bpk. Guntur (29–1)",
        holiday: ["icha", "aisyah", "intan"],
        stayCount: 8,
        participants: 10,
        outings: [
            ["Minggu, 27 Des (06.30–10.00)", "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie. (Bpk. Sulistiawan + Musyrifah)"],
            ["Selasa, 29 Des (09.00–12.00) [Tukar Hari]", "Perpustakaan Kisaran — Awal Shift 2, baca & 5 poin resensi. (Bpk. Guntur + Musyrifah)"],
            ["Kamis, 31 Des (08.30–11.30)", "Kolam Renang, Kisaran (Khusus Akhwat) — cek H-2; SD ditemani Musyrifah & kakak SMA. (Bpk. Guntur)"]
        ],
        piket: { dapur: "Vina & Fia (SMA)", asrama: "Vani (SMA), Rani (SMP), Suci (SD)", halaman: "Dira (SMA), Halimah (SMP), Nanay (SD)", sd: "Vani & Musyrifah mendampingi Nanay; Dira mendampingi Suci" }
    },
    {
        id: 3,
        dates: "Sabtu, 2 Jan – Jumat, 8 Jan 2027",
        startLabel: "Sabtu, 2 Jan · 08.00 WIB",
        returnDate: "2027-01-08",
        reminder: "Kamis, 7 Jan 2027 · 16.00 WIB",
        pengasuh: "Bpk. Guntur (2–7) → Ustadz Zaidun (8 Jan)",
        holiday: ["suci", "halimah", "fia", "dira"],
        stayCount: 7,
        participants: 9,
        outings: [
            ["Minggu, 3 Jan (06.30–10.00)", "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie. (Bpk. Guntur + Musyrifah)"],
            ["Selasa, 5 Jan (08.30–11.30) [Isra Mikraj]", "Kolam Renang, Kisaran (Khusus Akhwat) — cek H-2 tgl merah; jika ditiadakan aktifkan Plan B. (Bpk. Guntur)"],
            ["Kamis, 7 Jan (09.00–12.00)", "Perpustakaan Kisaran — Akhir Shift 2 + WA H-1 sore. (Bpk. Guntur + Musyrifah)"]
        ],
        piket: { dapur: "Vina & Intan (SMA)", asrama: "Vani (SMA), Icha (SMP)", halaman: "Rani, Aisyah (SMP), Nanay (SD)", sd: "Vani / Intan & Musyrifah mendampingi Nanay di Betor" }
    }
];

const KIT_ITEMS = [
    ["first-aid", "P3K (plester, antiseptik, minyak kayu putih, parasetamol, obat mabuk)"],
    ["raincoat", "Mantel plastik / jas hujan & terpal penutup bak Becak Motor"],
    ["helmet", "Helm SNI untuk pengendara & pembonceng motor (dilarang bonceng tiga)"],
    ["water", "Air minum (tumbler + galon/termos di Betor) & kotak bekal dari dapur asrama"],
    ["hijab", "Pengecekan gamis & khimar rapi/terikat agar aman dari rantai & jari-jari roda"],
    ["attendance", "Daftar hadir anak stay, pendamping & konfirmasi Musyrifah jaga asrama"],
    ["contact", "Kontak aktif pengasuh shift, Musyrifah jaga & daftar nomor wali"],
    ["money", "Uang operasional pecahan kecil sesuai RAB (BBM, parkir, tiket kolam)"],
    ["pool", "Konfirmasi H-2 slot Kolam Renang/Akhwat, baju renang longgar & pelampung SD"],
    ["vehicle", "Cek BBM penuh, tekanan ban, rem, lampu & rantai Betor serta Motor panti H-1"]
];

const INITIAL_DATA = {
    checklist: {},
    kontrol: {},
    surat: {},
    override: {},
    laporan_shift: {},
    budget: { poolRate: 15000, bigTripMode: "auto" }
};

let state = structuredClone(INITIAL_DATA);
let websiteSettings = {};
let initialized = false;
let activeTab = "jadwal";
let scheduleView = "calendar";
let waveFilter = "all";
let sopQuery = "";
let selectedChildId = CHILDREN[0].id;
let activeLaporanShiftKey = getTodayShiftInfo().shiftKey;

function esc(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);
}

function fmtRp(amount) {
    return "Rp" + Number(amount || 0).toLocaleString("id-ID");
}

function formatDateLong(dateStr) {
    const dt = new Date(`${dateStr}T12:00:00`);
    return Number.isNaN(dt.getTime())
        ? dateStr
        : new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(dt);
}

function deadlineFor(child) {
    const wave = WAVES.find((w) => w.id === child.wave);
    return `${wave.returnDate}T16:00`;
}

function lateDays(returnAt, deadline) {
    if (!returnAt || returnAt <= deadline) return 0;
    const diff = new Date(returnAt).getTime() - new Date(deadline).getTime();
    return Math.max(1, Math.ceil(diff / 86400000));
}

function rihlahDecision() {
    const records = CHILDREN.map((child) => ({
        child,
        record: state.kontrol?.[child.id] || {},
        late: lateDays(state.kontrol?.[child.id]?.waktuKembali || "", deadlineFor(child))
    }));
    const unexcusedLate = records.find(({ record, late }) => late > 0 && record.statusUzur === "tidak");
    if (unexcusedLate) {
        return {
            status: "DIBATALKAN",
            detail: `${unexcusedLate.child.name} terlambat tanpa uzur syar'i terverifikasi.`,
            kind: "cancelled"
        };
    }
    const incomplete = records.some(({ record, late }) => !record.waktuKembali || (late > 0 && record.statusUzur !== "terverifikasi"));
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

function calculateBudget() {
    const rate = Number(state.budget?.poolRate) === 10000 ? 10000 : 15000;
    const poolByWave = [9, 10, 9].map((participants) => participants * rate + 50000);
    const waveTotals = poolByWave.map((pool) => 30000 + 50000 + pool + 30000);
    const outing = waveTotals.reduce((sum, n) => sum + n, 0);
    const mode = state.budget?.bigTripMode || "auto";
    const decision = rihlahDecision();
    const bigRuns = mode === "force" || (mode === "auto" && decision.status !== "DIBATALKAN");
    const big = bigRuns ? 370000 : 0;
    return {
        rate,
        mode,
        poolByWave,
        poolTotal: poolByWave.reduce((s, n) => s + n, 0),
        waveTotals,
        outing,
        big,
        bigRuns,
        total: outing + big
    };
}

function currentContacts() {
    const ov = state.override || {};
    return {
        nama_yayasan: ov.nama_yayasan || websiteSettings.nama_yayasan || "Yayasan Markaz Yatim Duafa Qurani",
        alamat: ov.alamat || websiteSettings.alamat || "Kisaran, Kab. Asahan, Sumatera Utara",
        telepon: ov.telepon || websiteSettings.telepon || "-",
        wa_pengasuh: ov.wa_pengasuh || websiteSettings.telepon || "",
        nama_pengasuh: ov.nama_pengasuh || "Bpk. Sulistiawan / Bpk. Guntur / Ust. Zaidun",
        nama_ketua: ov.nama_ketua || "",
        nama_bendahara: ov.nama_bendahara || ""
    };
}

function whatsappUrl(phone, text) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
    const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
    return `${base}?text=${encodeURIComponent(text)}`;
}

async function persistNested(patch) {
    await setDoc(LIBUR_DOC, patch, { merge: true });
}

function renderJadwalSop() {
    const visibleWaves = WAVES.filter((w) => waveFilter === "all" || String(w.id) === waveFilter);
    const formalSop = renderFormalSopHtml("light", sopQuery);

    return `
        <div class="card kegiatan-card">
            <div class="kegiatan-card-head">
                <div>
                    <h3>Jadwal Tetap 3 Gelombang &amp; Rotasi Pengasuh (Loop 10 Hari)</h3>
                    <p class="text-muted">Tanpa tukar jadwal · Tidak ada layanan jemput · Kembali Jumat maks. 16.00 WIB · Masuk sekolah <strong>Sabtu, 9 Jan 2027</strong>.</p>
                </div>
                <select id="kegiatan-wave-filter" class="kegiatan-input" aria-label="Filter gelombang">
                    <option value="all" ${waveFilter === "all" ? "selected" : ""}>Semua Gelombang</option>
                    <option value="1" ${waveFilter === "1" ? "selected" : ""}>Gelombang 1</option>
                    <option value="2" ${waveFilter === "2" ? "selected" : ""}>Gelombang 2</option>
                    <option value="3" ${waveFilter === "3" ? "selected" : ""}>Gelombang 3</option>
                </select>
            </div>
            <div id="portal-notion-schedule" style="margin-top:14px;"></div>
            <div class="kegiatan-wave-grid" id="portal-wave-grid" ${scheduleView !== "cards" ? "hidden" : ""}>
                ${visibleWaves.map((wave) => {
                    const holiday = CHILDREN.filter((c) => wave.holiday.includes(c.id));
                    const stay = CHILDREN.filter((c) => !wave.holiday.includes(c.id));
                    return `
                        <article class="kegiatan-wave-box">
                            <div class="kegiatan-wave-top">
                                <span class="kegiatan-badge-gold">Gelombang ${wave.id}</span>
                                <small>${wave.stayCount} anak stay</small>
                            </div>
                            <p class="kegiatan-wave-date">${esc(wave.dates)}</p>
                            <p class="kegiatan-wave-meta">Mulai libur: ${esc(wave.startLabel)} · Kembali maks. Jumat 16.00 WIB (tanpa jemput)</p>
                            <div class="kegiatan-chip-group">
                                <small><strong>Libur (${holiday.length} anak):</strong></small>
                                <div class="kegiatan-chips">${holiday.map((c) => `<span class="kegiatan-chip is-libur">${esc(c.name)} · ${c.grade}</span>`).join("")}</div>
                            </div>
                            <div class="kegiatan-chip-group">
                                <small><strong>Stay di Asrama (${stay.length} anak):</strong></small>
                                <div class="kegiatan-chips">${stay.map((c) => `<span class="kegiatan-chip is-stay">${esc(c.name)} · ${c.grade}</span>`).join("")}</div>
                            </div>
                            <p class="kegiatan-reminder-line"><i class="fas fa-bell"></i> WA H-1: ${esc(wave.reminder)} · Pengasuh: ${esc(wave.pengasuh)}</p>
                        </article>
                    `;
                }).join("")}
            </div>
            <div class="kegiatan-highlight-box">
                <strong>Masuk Sekolah &amp; Rihlah Besar (9–10 Januari 2027):</strong>
                <strong>Sabtu, 9 Jan 2027</strong> masuk sekolah semester baru (seluruh 11 anak kembali maks. Jumat, 8 Jan 16.00 WIB).
                <strong>Minggu, 10 Jan 2027</strong> <em>Rihlah Besar — Belanja Cerdas &amp; Masak Besar / Walimah Syukur</em> di asrama (Pengasuh Shift 3: Ustadz Zaidun).
            </div>
        </div>

        <div class="mt-20">
            ${renderGeneralDutiesHtml("light")}
        </div>

        <div class="card kegiatan-card mt-20">
            <div class="kegiatan-card-head">
                <div>
                    <h3>SOP &amp; Tata Tertib Lengkap Outing Class</h3>
                    <p class="text-muted">Dokumen resmi 5 Bab · 14 Pasal khusus untuk Anak-Anak peserta outing, Pengasuh Shift (Loop 10 Hari), dan Musyrifah.</p>
                </div>
                <input type="search" id="kegiatan-sop-search" class="kegiatan-input" value="${esc(sopQuery)}" placeholder="Cari bab/pasal (anak, pengasuh, musyrifah, armada, darurat...)" aria-label="Cari ketentuan SOP Outing Class">
            </div>
            <div class="kegiatan-sop-list">
                ${formalSop.visibleCount > 0 ? formalSop.html : `<p class="text-muted">Tidak ada pasal SOP yang cocok dengan pencarian.</p>`}
            </div>
        </div>
    `;
}

function renderOutingPlanB() {
    return `
        ${renderOutingSopBlocksHtml("light")}

        <div class="card kegiatan-card mt-20">
            <h3>Jadwal Outing Class Syar'i (3× Seminggu · Tanpa Pos Damkar)</h3>
            <p class="text-muted">Armada Becak Motor &amp; Motor milik panti · Bekal sarapan/makan &amp; minum dibawa dari dapur asrama (Rp0) · Petugas/musyrifah lain tetap berjaga di asrama.</p>
            <div class="kegiatan-table-wrap mt-20">
                <table class="table">
                    <thead>
                        <tr><th>Gelombang (Stay)</th><th>Outing 1 — Minggu</th><th>Outing 2 — Selasa</th><th>Outing 3 — Kamis</th></tr>
                    </thead>
                    <tbody>
                        ${WAVES.map((w) => `
                            <tr>
                                <td><strong>Gelombang ${w.id}</strong><br><small class="text-muted">${w.stayCount} anak + pengasuh + musyrifah</small></td>
                                ${w.outings.map(([waktu, agenda]) => `<td><strong>${esc(waktu)}</strong><br><small>${esc(agenda)}</small></td>`).join("")}
                            </tr>
                        `).join("")}
                        <tr class="kegiatan-row-accent">
                            <td><strong>Minggu, 10 Jan 2027</strong><br><small>Semua 11 Anak · Ust. Zaidun</small></td>
                            <td colspan="3"><strong>RIHLAH BESAR TERKUNCI (PAKET B — 08.00–14.00 WIB · Masuk Sekolah: Sabtu, 9 Jan):</strong> Edukasi Muamalah <em>Belanja Cerdas</em> di Pasar/Swalayan Kisaran (3 tim campur SD–SMA, modal Rp25.000/anak) dilanjutkan <em>Lomba Masak Besar &amp; Walimah Syukur</em> di asrama.</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <div class="kegiatan-two-col mt-20">
            <div class="card kegiatan-card">
                <h3>Protokol Cuaca, Lalu Lintas &amp; Armada Betor/Motor</h3>
                <ul class="kegiatan-list">
                    <li><strong>2× Cek Cuaca Wajib:</strong> H-1 pukul 20.00 WIB (siapkan terpal/mantel) dan Hari-H pukul 06.00 WIB (keputusan final berangkat atau Plan B).</li>
                    <li><strong>Armada Terbuka:</strong> Jika hujan turun sejak pagi atau petir/angin kencang, jangan paksakan berangkat. Bila hujan di tengah jalan, menepi di masjid/teras aman &amp; pasang terpal Betor.</li>
                    <li><strong>Keselamatan Akhwat:</strong> Anak SD (Nanay &amp; Suci) wajib duduk di bak Betor bersama Musyrifah/kakak SMA. Ikat/rapikan ujung gamis &amp; khimar agar tidak tersangkut rantai/roda. Motor wajib helm SNI, pengendara dewasa, dilarang bonceng tiga.</li>
                    <li><strong>Lalu Lintas Kisaran:</strong> Minggu pagi hindari titik musik CFD Alun-Alun (langsung akses parkir Masjid Agung/Taman Hutan Kota). Libur Nataru berangkat 15 menit lebih awal &amp; pakai jalur dalam kota.</li>
                </ul>
            </div>
            <div class="card kegiatan-card">
                <h3>Pembagian Piket Harian &amp; Hari Jeda (Senin, Rabu, Jumat)</h3>
                <p class="text-muted">Hari jeda: 04.30–06.00 Subuh &amp; Muroja'ah · 06.00–07.30 Piket &amp; Sarapan · 07.30–09.30 Dhuha &amp; Setoran · 09.30–11.30 Tata Boga/Menjahit/Bersih Besar · 11.30–14.30 Dzuhur &amp; Qailulah · 14.30–16.30 Ashar &amp; Kajian Adab/Fiqih Wanita · 18.00–20.30 Maghrib–Isya &amp; Cek Cuaca.</p>
                <div class="kegiatan-table-wrap" style="margin-top:12px;">
                    <table class="table">
                        <thead><tr><th>Gel.</th><th>Dapur &amp; Bekal</th><th>Asrama &amp; Ibadah</th><th>Halaman &amp; Cuci</th><th>Pendamping SD (Betor)</th></tr></thead>
                        <tbody>
                            ${WAVES.map((w) => `
                                <tr>
                                    <td><strong>Gel. ${w.id}</strong></td>
                                    <td>${esc(w.piket.dapur)}</td>
                                    <td>${esc(w.piket.asrama)}</td>
                                    <td>${esc(w.piket.halaman)}</td>
                                    <td>${esc(w.piket.sd)}</td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        ${renderPlanBVisualHtml("light")}
    `;
}

function renderKontrol() {
    const decision = rihlahDecision();
    return `
        <div class="card kegiatan-card">
            <div class="kegiatan-decision-bar is-${decision.kind}">
                <div>
                    <span class="kegiatan-pill is-${decision.kind}">${esc(decision.status)}</span>
                    <strong style="margin-left:8px;">Keputusan Kolektif Rihlah Besar (Minggu, 10 Januari 2027)</strong>
                    <p style="margin-top:4px;">${esc(decision.detail)}</p>
                </div>
                <small>Sanksi individu tanpa uzur syar'i: potong libur 2× hari terlambat + tunda izin keluar 1 bulan. (Tidak ada layanan jemput.)</small>
            </div>
            <div class="kegiatan-table-wrap mt-20">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Anak (Jenjang · Gel.)</th>
                            <th>Wali / Mahram</th>
                            <th>Waktu Mulai Libur</th>
                            <th>Waktu Kembali</th>
                            <th>Status</th>
                            <th>Telat / Sanksi</th>
                            <th>Verifikasi Uzur</th>
                            <th>Catatan</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${CHILDREN.map((child) => {
                            const rec = state.kontrol?.[child.id] || {};
                            const late = lateDays(rec.waktuKembali || "", deadlineFor(child));
                            const status = !rec.waktuKembali ? "Belum" : late > 0 ? "Terlambat" : "Tepat";
                            const sanksi = late > 0 && rec.statusUzur === "tidak" ? late * 2 : 0;
                            const pillClass = status === "Terlambat" ? "is-cancelled" : status === "Belum" ? "is-pending" : "is-ready";
                            return `
                                <tr>
                                    <td><strong>${esc(child.name)}</strong><br><small class="text-muted">${child.grade} · Gel. ${child.wave}</small></td>
                                    <td><input class="kegiatan-input" data-k-control="${child.id}" data-key="wali" value="${esc(rec.wali || "")}" placeholder="Nama wali/mahram" maxlength="100"></td>
                                    <td><input class="kegiatan-input" type="datetime-local" data-k-control="${child.id}" data-key="waktuJemput" value="${esc(rec.waktuJemput || "")}"></td>
                                    <td><input class="kegiatan-input" type="datetime-local" data-k-control="${child.id}" data-key="waktuKembali" value="${esc(rec.waktuKembali || "")}"></td>
                                    <td><span class="kegiatan-pill ${pillClass}">${status}</span></td>
                                    <td>${late ? `<strong>${late} hr</strong><br><small>${sanksi ? `Potong ${sanksi} hr` : "Cek uzur"}</small>` : "—"}</td>
                                    <td>
                                        <select class="kegiatan-input" data-k-control="${child.id}" data-key="statusUzur">
                                            <option value="belum" ${!rec.statusUzur || rec.statusUzur === "belum" ? "selected" : ""}>Belum diverifikasi</option>
                                            <option value="terverifikasi" ${rec.statusUzur === "terverifikasi" ? "selected" : ""}>Uzur terverifikasi</option>
                                            <option value="tidak" ${rec.statusUzur === "tidak" ? "selected" : ""}>Tanpa uzur syar'i</option>
                                        </select>
                                    </td>
                                    <td><input class="kegiatan-input" data-k-control="${child.id}" data-key="catatanUzur" value="${esc(rec.catatanUzur || "")}" placeholder="Catatan..." maxlength="300"></td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>
            <p class="text-muted" style="margin-top:10px;font-size:12px;">Setiap perubahan otomatis tersimpan dan tersinkron realtime ke Firestore bersama halaman <code>libur-asrama.html</code>.</p>
        </div>
    `;
}

function renderRabCeklis() {
    const rab = calculateBudget();
    const checkedCount = KIT_ITEMS.filter(([id]) => Boolean(state.checklist?.[id])).length;
    return `
        <div class="card kegiatan-card">
            <div class="kegiatan-card-head">
                <div>
                    <h3>RAB Final (Armada Betor &amp; Motor Panti · Bekal Dapur Rp0)</h3>
                    <p class="text-muted">Rincian Per Rihlah, Per Gelombang, Rihlah Besar Terkunci Paket B, dan Total Keseluruhan.</p>
                </div>
                <div class="kegiatan-inline-controls">
                    <label>Tarif Kolam
                        <select id="kegiatan-pool-rate" class="kegiatan-input">
                            <option value="15000" ${rab.rate === 15000 ? "selected" : ""}>Rp15.000 / org (Final)</option>
                            <option value="10000" ${rab.rate === 10000 ? "selected" : ""}>Rp10.000 / org (Simulasi)</option>
                        </select>
                    </label>
                    <label>Status Rihlah Besar
                        <select id="kegiatan-big-mode" class="kegiatan-input">
                            <option value="auto" ${rab.mode === "auto" ? "selected" : ""}>Otomatis dari Kontrol Anak</option>
                            <option value="force" ${rab.mode === "force" ? "selected" : ""}>Simulasi: Dilaksanakan</option>
                            <option value="cancel" ${rab.mode === "cancel" ? "selected" : ""}>Simulasi: Dibatalkan</option>
                        </select>
                    </label>
                </div>
            </div>

            <div class="kegiatan-table-wrap mt-20">
                <table class="table">
                    <thead><tr><th>Jenis Rihlah / Pos Biaya</th><th>Rincian Per Sesi</th><th>Gel. 1 &amp; 3 (9 org)</th><th>Gel. 2 (10 org)</th><th>Total 3× Sesi</th></tr></thead>
                    <tbody>
                        <tr><td>1. Minggu Pagi (Taman Hutan Kota &amp; Masjid Agung)</td><td>Bekal Rp0 · Tiket Rp0 · BBM Betor/Motor Rp25.000 + parkir Rp5.000</td><td>Rp30.000</td><td>Rp30.000</td><td><strong>Rp90.000</strong></td></tr>
                        <tr><td>2. Literasi (Perpustakaan Kisaran)</td><td>Bekal Rp0 · Tiket Rp0 · BBM/parkir Rp30.000 + buku resensi/ATK Rp20.000</td><td>Rp50.000</td><td>Rp50.000</td><td><strong>Rp150.000</strong></td></tr>
                        <tr><td>3. Kolam Renang, Kisaran (Akhwat)</td><td>Bekal Rp0 · Tiket ${fmtRp(rab.rate)}/org + BBM/parkir Rp35.000 + loker/pelampung Rp15.000</td><td>${fmtRp(rab.poolByWave[0])}</td><td>${fmtRp(rab.poolByWave[1])}</td><td><strong>${fmtRp(rab.poolTotal)}</strong></td></tr>
                        <tr><td>4. Cadangan P3K, Mantel Plastik &amp; Tambal Ban</td><td>Dana darurat perjalanan &amp; P3K per gelombang</td><td>Rp30.000</td><td>Rp30.000</td><td><strong>Rp90.000</strong></td></tr>
                        <tr class="kegiatan-row-accent"><td colspan="2"><strong>SUBTOTAL RIHLAH MINGGUAN (3 GELOMBANG — 9 SESI)</strong></td><td><strong>${fmtRp(rab.waveTotals[0])}</strong></td><td><strong>${fmtRp(rab.waveTotals[1])}</strong></td><td><strong>${fmtRp(rab.outing)}</strong></td></tr>
                        <tr><td colspan="2"><strong>RIHLAH BESAR TERKUNCI — PAKET B (Minggu, 10 Jan 2027)</strong><br><small class="text-muted">Belanja Cerdas 11 anak × Rp25.000 (Rp275.000) + Buah/Walimah (Rp55.000) + BBM/parkir (Rp40.000)</small></td><td colspan="2">${rab.bigRuns ? '<span class="kegiatan-pill is-ready">Masuk Anggaran</span>' : '<span class="kegiatan-pill is-cancelled">Tidak Dicairkan</span>'}</td><td><strong>${fmtRp(rab.big)}</strong></td></tr>
                        <tr class="kegiatan-row-total"><td colspan="4"><strong>TOTAL KESELURUHAN ANGGARAN LIBURAN</strong></td><td><strong>${fmtRp(rab.total)}</strong></td></tr>
                    </tbody>
                </table>
            </div>
        </div>

        <div class="card kegiatan-card mt-20">
            <div class="kegiatan-card-head">
                <div>
                    <h3>Ceklis Perlengkapan H-1 (Tersimpan Realtime)</h3>
                    <p class="text-muted">Selesai: <strong>${checkedCount} / ${KIT_ITEMS.length}</strong> item siap sebelum keberangkatan.</p>
                </div>
            </div>
            <div class="kegiatan-checklist">
                ${KIT_ITEMS.map(([id, label]) => `
                    <label class="kegiatan-check-item">
                        <input type="checkbox" data-k-check="${id}" ${state.checklist?.[id] ? "checked" : ""}>
                        <span>${esc(label)}</span>
                    </label>
                `).join("")}
            </div>
        </div>
    `;
}

function renderSuratKontak() {
    const child = CHILDREN.find((c) => c.id === selectedChildId) || CHILDREN[0];
    const wave = WAVES.find((w) => w.id === child.wave);
    const saved = state.surat?.[child.id] || {};
    const kontak = currentContacts();
    const waMessage = `Assalamu'alaikum warahmatullahi wabarakatuh. Pengingat H-1 Libur Asrama Putri Abu Darda untuk ananda ${child.name} (${child.grade}, Gelombang ${child.wave}). Batas antar kembali ke asrama hari Jumat, ${formatDateLong(wave.returnDate)}, maksimal pukul 16.00 WIB oleh wali/mahram sah (tidak ada layanan penjemputan dari panti). Mohon balas pesan ini sebagai konfirmasi. Jazakumullahu khairan.`;

    return `
        <div class="kegiatan-two-col">
            <form id="kegiatan-surat-form" class="card kegiatan-card kegiatan-form">
                <h3>Data Surat Izin &amp; Pengingat WA H-1</h3>
                <p class="text-muted">Pilih anak untuk menyimpan data wali, mengirim WA H-1, atau mencetak formulir sobekan A4 (Arsip Panti &amp; Kartu Pegangan Wali).</p>
                <div class="form-group">
                    <label for="k-surat-child">Pilih Anak Putri</label>
                    <select id="k-surat-child" class="kegiatan-input">
                        ${CHILDREN.map((c) => `<option value="${c.id}" ${c.id === child.id ? "selected" : ""}>${esc(c.name)} (${c.grade} · Gel. ${c.wave})</option>`).join("")}
                    </select>
                </div>
                <div class="kegiatan-highlight-box" style="margin-top:0;">
                    <strong>Gelombang ${child.wave}:</strong> ${esc(wave.dates)}<br>
                    <small>Batas kembali: <strong>Jumat, ${esc(formatDateLong(wave.returnDate))} maks. 16.00 WIB</strong></small>
                </div>
                <div class="form-group">
                    <label for="k-surat-wali">Nama Wali / Mahram</label>
                    <input id="k-surat-wali" name="wali" class="kegiatan-input" value="${esc(saved.wali || "")}" placeholder="Nama lengkap wali/mahram" required>
                </div>
                <div class="form-group">
                    <label for="k-surat-hubungan">Status Mahram</label>
                    <input id="k-surat-hubungan" name="hubungan" class="kegiatan-input" value="${esc(saved.hubungan || "")}" placeholder="Ayah / Ibu / Kakak Kandung / Paman" required>
                </div>
                <div class="form-group">
                    <label for="k-surat-wa">No. WhatsApp Wali</label>
                    <input id="k-surat-wa" name="telepon_wali" class="kegiatan-input" value="${esc(saved.telepon_wali || "")}" placeholder="08xx-xxxx-xxxx" required>
                </div>
                <div class="form-group">
                    <label for="k-surat-alamat">Alamat Tujuan Libur</label>
                    <input id="k-surat-alamat" name="alamat_tujuan" class="kegiatan-input" value="${esc(saved.alamat_tujuan || "")}" placeholder="Alamat lengkap tujuan libur" required>
                </div>
                <div class="kegiatan-btn-row">
                    <button type="submit" class="btn-primary"><i class="fas fa-save"></i> Simpan Data Wali</button>
                    <a class="btn-secondary" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;" target="_blank" rel="noopener" href="${whatsappUrl(saved.telepon_wali || kontak.wa_pengasuh, waMessage)}">
                        <i class="fab fa-whatsapp"></i> Kirim WA H-1
                    </a>
                    <a class="btn-secondary" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;" target="_blank" rel="noopener" href="../libur-asrama.html#surat">
                        <i class="fas fa-print"></i> Cetak Sobekan A4
                    </a>
                </div>
            </form>

            <form id="kegiatan-override-form" class="card kegiatan-card kegiatan-form">
                <h3>Pengaturan Kontak Override (Khusus Libur Asrama)</h3>
                <p class="text-muted">Otomatis mengambil default dari Firestore <code>pengaturan/website</code> (${esc(websiteSettings.telepon || "belum diisi")}). Kosongkan jika ingin kembali ke default.</p>
                <div class="form-group">
                    <label>Nama Yayasan Override</label>
                    <input name="nama_yayasan" class="kegiatan-input" value="${esc(state.override?.nama_yayasan || "")}" placeholder="${esc(websiteSettings.nama_yayasan || "Yayasan Markaz Yatim Duafa Qurani")}">
                </div>
                <div class="form-group">
                    <label>Alamat Kisaran Override</label>
                    <input name="alamat" class="kegiatan-input" value="${esc(state.override?.alamat || "")}" placeholder="${esc(websiteSettings.alamat || "Alamat lengkap Kisaran")}">
                </div>
                <div class="form-group">
                    <label>Telepon / WA Pengasuh Override</label>
                    <input name="wa_pengasuh" class="kegiatan-input" value="${esc(state.override?.wa_pengasuh || "")}" placeholder="${esc(websiteSettings.telepon || "08xx-xxxx-xxxx")}">
                </div>
                <div class="form-group">
                    <label>Tim Pengasuh Shift (Loop 10 Hari)</label>
                    <input name="nama_pengasuh" class="kegiatan-input" value="${esc(state.override?.nama_pengasuh || "Bpk. Sulistiawan / Bpk. Guntur / Ust. Zaidun")}">
                </div>
                <div class="kegiatan-two-col" style="gap:10px;">
                    <div class="form-group">
                        <label>Nama Kepala RAY / Ketua</label>
                        <input name="nama_ketua" class="kegiatan-input" value="${esc(state.override?.nama_ketua || "")}" placeholder="Opsional untuk kop/TTD">
                    </div>
                    <div class="form-group">
                        <label>Nama Bendahara</label>
                        <input name="nama_bendahara" class="kegiatan-input" value="${esc(state.override?.nama_bendahara || "")}" placeholder="Opsional untuk RAB">
                    </div>
                </div>
                <div class="kegiatan-btn-row">
                    <button type="submit" class="btn-primary"><i class="fas fa-check"></i> Simpan Override</button>
                    <button type="button" id="kegiatan-reset-override" class="btn-secondary">Reset ke Default Website</button>
                </div>
            </form>
        </div>
    `;
}

function renderLaporanTab() {
    return renderLaporanShiftPanelHtml("light", state.laporan_shift || {}, activeLaporanShiftKey);
}

function captureFocusState(container) {
    const scrollEl = document.querySelector(".content-body");
    const active = document.activeElement;
    const focusInfo = { scrollTop: scrollEl ? scrollEl.scrollTop : 0, selector: null, selStart: null, selEnd: null };
    if (active && container.contains(active)) {
        if (active.id) {
            focusInfo.selector = `#${CSS.escape(active.id)}`;
        } else if (active.dataset?.lapDay && active.dataset?.lapField) {
            focusInfo.selector = `[data-lap-day="${CSS.escape(active.dataset.lapDay)}"][data-lap-field="${CSS.escape(active.dataset.lapField)}"]`;
        } else if (active.dataset?.kControl && active.dataset?.key) {
            focusInfo.selector = `[data-k-control="${CSS.escape(active.dataset.kControl)}"][data-key="${CSS.escape(active.dataset.key)}"]`;
        } else if (active.name && active.closest("[data-lap-handover-form]")) {
            focusInfo.selector = `[data-lap-handover-form] [name="${CSS.escape(active.name)}"]`;
        }
        try {
            if (typeof active.selectionStart === "number") {
                focusInfo.selStart = active.selectionStart;
                focusInfo.selEnd = active.selectionEnd;
            }
        } catch {
            // Ignore input types without selectionStart
        }
    }
    return focusInfo;
}

function restoreFocusState(container, focusInfo) {
    if (!focusInfo) return;
    if (focusInfo.selector) {
        const target = container.querySelector(focusInfo.selector);
        if (target && typeof target.focus === "function") {
            target.focus({ preventScroll: true });
            try {
                if (focusInfo.selStart !== null && typeof target.setSelectionRange === "function") {
                    target.setSelectionRange(focusInfo.selStart, focusInfo.selEnd ?? focusInfo.selStart);
                }
            } catch {
                // Ignore unsupported inputs
            }
        }
    }
    const scrollEl = document.querySelector(".content-body");
    if (scrollEl && Number.isFinite(focusInfo.scrollTop)) {
        scrollEl.scrollTop = focusInfo.scrollTop;
    }
}

function render(container) {
    const focusInfo = captureFocusState(container);
    const decision = rihlahDecision();
    const rab = calculateBudget();
    const todayShift = getTodayShiftInfo();

    container.innerHTML = `
        <div class="kegiatan-shell">
            <section class="kegiatan-hero">
                <div>
                    <span class="kegiatan-eyebrow">RUMAH ANAK YATIM PUTRI ABU DARDA · LOOP PENGASUH 10 HARI</span>
                    <h2>Kegiatan, Shift Pengasuh &amp; Libur Asrama Putri</h2>
                    <p>Bertugas Hari Ini: <strong>${esc(todayShift.name)} (${esc(todayShift.code)} · Hari ${todayShift.dayInShift}/10)</strong> · ${esc(todayShift.dutyHoursLabel)} · Masuk Sekolah: <strong>Sabtu, 9 Jan 2027</strong>.</p>
                </div>
                <div class="kegiatan-hero-actions">
                    <a href="../libur-asrama.html" target="_blank" rel="noopener" class="kegiatan-gold-btn">
                        <i class="fas fa-up-right-from-square"></i> Buka Halaman Publik &amp; Cetak A4
                    </a>
                </div>
            </section>

            <section class="kegiatan-kpi-grid">
                <div class="kegiatan-kpi-card">
                    <small>Shift Pengasuh Aktif (Loop 10 Hari)</small>
                    <strong>${esc(todayShift.name)}</strong>
                    <span>${esc(todayShift.dutyHoursLabel)}</span>
                </div>
                <div class="kegiatan-kpi-card">
                    <small>Status Rihlah Besar (Minggu, 10 Jan)</small>
                    <strong class="kegiatan-kpi-status is-${decision.kind}">${esc(decision.status)}</strong>
                    <span>Masuk Sekolah: Sabtu, 9 Jan 2027</span>
                </div>
                <div class="kegiatan-kpi-card">
                    <small>RAB Mingguan (9 Sesi)</small>
                    <strong>${fmtRp(rab.outing)}</strong>
                    <span>Bekal rumah Rp0 · Betor/Motor panti</span>
                </div>
                <div class="kegiatan-kpi-card">
                    <small>Total RAB Aktif</small>
                    <strong>${fmtRp(rab.total)}</strong>
                    <span>Rihlah Besar: ${fmtRp(rab.big)}</span>
                </div>
            </section>

            <nav class="kegiatan-tabs" role="tablist" aria-label="Menu Modul Kegiatan">
                ${[
                    ["jadwal", "fa-calendar-days", "Jadwal, Tugas & SOP"],
                    ["outing", "fa-compass", "Outing, Plan B & Piket"],
                    ["laporan", "fa-file-signature", "Laporan & Serah Terima"],
                    ["kontrol", "fa-clipboard-check", "Kontrol 11 Anak"],
                    ["rab", "fa-wallet", "RAB & Ceklis"],
                    ["surat", "fa-envelope-open-text", "Surat, WA & Kontak"]
                ].map(([id, icon, label]) => `
                    <button type="button" class="kegiatan-tab-btn ${activeTab === id ? "is-active" : ""}" data-k-tab="${id}">
                        <i class="fas ${icon}"></i> ${label}
                    </button>
                `).join("")}
            </nav>

            <div class="kegiatan-body">
                ${activeTab === "jadwal" ? renderJadwalSop() : ""}
                ${activeTab === "outing" ? renderOutingPlanB() : ""}
                ${activeTab === "laporan" ? renderLaporanTab() : ""}
                ${activeTab === "kontrol" ? renderKontrol() : ""}
                ${activeTab === "rab" ? renderRabCeklis() : ""}
                ${activeTab === "surat" ? renderSuratKontak() : ""}
            </div>
        </div>
    `;

    bindEvents(container);
    restoreFocusState(container, focusInfo);
}

function bindEvents(container) {
    container.querySelectorAll("[data-k-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
            activeTab = btn.dataset.kTab;
            render(container);
        });
    });

    const waveSel = container.querySelector("#kegiatan-wave-filter");
    const portalMount = container.querySelector("#portal-notion-schedule");
    const portalWaveGrid = container.querySelector("#portal-wave-grid");
    let portalScheduleCtrl = null;

    if (portalMount) {
        portalScheduleCtrl = createNotionScheduleController(portalMount, {
            initialView: scheduleView,
            theme: "light",
            includeInternal: true,
            waveFilter,
            onViewChange: (view) => {
                scheduleView = view;
                if (portalWaveGrid) portalWaveGrid.hidden = view !== "cards";
            },
            onNotify: (msg) => tampilkanNotifikasi(msg, "success")
        });
    }

    if (waveSel) {
        waveSel.addEventListener("change", () => {
            waveFilter = waveSel.value;
            if (portalScheduleCtrl) portalScheduleCtrl.update({ waveFilter });
            render(container);
        });
    }

    const sopInput = container.querySelector("#kegiatan-sop-search");
    if (sopInput) {
        sopInput.addEventListener("input", () => {
            sopQuery = sopInput.value;
            render(container);
            const refreshed = container.querySelector("#kegiatan-sop-search");
            if (refreshed) {
                refreshed.focus();
                refreshed.setSelectionRange(sopQuery.length, sopQuery.length);
            }
        });
    }

    container.querySelectorAll("[data-print-sop]").forEach((btn) => {
        btn.addEventListener("click", () => {
            printOfficialSop(currentContacts());
        });
    });

    container.querySelectorAll("[data-toggle-all-details]").forEach((btn) => {
        btn.addEventListener("click", () => {
            handleToggleAllDetails(btn, container);
        });
    });

    container.querySelectorAll("[data-lap-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const nextShift = getShiftByBlock(Number(btn.dataset.lapStep));
            activeLaporanShiftKey = nextShift.shiftKey;
            render(container);
        });
    });

    const lapSel = container.querySelector("[data-lap-select-shift]");
    if (lapSel) {
        lapSel.addEventListener("change", () => {
            activeLaporanShiftKey = lapSel.value;
            render(container);
        });
    }

    container.querySelectorAll("[data-lap-print]").forEach((btn) => {
        btn.addEventListener("click", () => {
            printLaporanShiftA4(btn.dataset.lapPrint, activeLaporanShiftKey, state.laporan_shift || {}, currentContacts());
        });
    });

    container.querySelectorAll("[data-lap-day]").forEach((el) => {
        el.addEventListener("change", async () => {
            const dKey = el.dataset.lapDay;
            const fKey = el.dataset.lapField;
            const val = el.type === "checkbox" ? el.checked : el.value.trim();
            try {
                await persistNested({
                    laporan_shift: {
                        [activeLaporanShiftKey]: {
                            harian: { [dKey]: { [fKey]: val } }
                        }
                    },
                    updatedAt: new Date().toISOString(),
                    updatedBy: auth.currentUser?.uid || ""
                });
                tampilkanNotifikasi("Laporan harian pengasuh tersimpan realtime.", "success");
            } catch (error) {
                console.error("Gagal menyimpan laporan harian pengasuh:", error);
                tampilkanNotifikasi("Gagal menyimpan laporan harian.", "error");
            }
        });
    });

    const handoverForm = container.querySelector("[data-lap-handover-form]");
    if (handoverForm) {
        handoverForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const payload = {};
            const fd = new FormData(handoverForm);
            for (const [k, v] of fd.entries()) payload[k] = String(v).trim();
            handoverForm.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
                payload[cb.name] = cb.checked;
            });
            try {
                await persistNested({
                    laporan_shift: {
                        [activeLaporanShiftKey]: {
                            serah_terima: {
                                ...payload,
                                updatedAt: new Date().toISOString(),
                                updatedBy: auth.currentUser?.uid || ""
                            }
                        }
                    },
                    updatedAt: new Date().toISOString(),
                    updatedBy: auth.currentUser?.uid || ""
                });
                tampilkanNotifikasi("Laporan akhir & serah terima shift tersimpan realtime.", "success");
            } catch (error) {
                console.error("Gagal menyimpan laporan serah terima:", error);
                tampilkanNotifikasi("Gagal menyimpan laporan serah terima.", "error");
            }
        });
    }

    container.querySelectorAll("[data-k-control]").forEach((el) => {
        el.addEventListener("change", async () => {
            const childId = el.dataset.kControl;
            const key = el.dataset.key;
            const value = el.value.trim();
            try {
                await persistNested({ kontrol: { [childId]: { [key]: value } } });
                tampilkanNotifikasi("Data kontrol anak tersimpan realtime.", "success");
            } catch (error) {
                console.error("Gagal menyimpan kontrol anak:", error);
                tampilkanNotifikasi("Gagal menyimpan data kontrol. Pastikan Firestore Rules sudah di-deploy.", "error");
            }
        });
    });

    const poolSel = container.querySelector("#kegiatan-pool-rate");
    if (poolSel) {
        poolSel.addEventListener("change", async () => {
            try {
                await persistNested({ budget: { poolRate: Number(poolSel.value) } });
                tampilkanNotifikasi("Tarif kolam diperbarui.", "success");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal menyimpan tarif kolam.", "error");
            }
        });
    }

    const modeSel = container.querySelector("#kegiatan-big-mode");
    if (modeSel) {
        modeSel.addEventListener("change", async () => {
            try {
                await persistNested({ budget: { bigTripMode: modeSel.value } });
                tampilkanNotifikasi("Mode Rihlah Besar diperbarui.", "success");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal menyimpan mode Rihlah Besar.", "error");
            }
        });
    }

    container.querySelectorAll("[data-k-check]").forEach((cb) => {
        cb.addEventListener("change", async () => {
            const itemId = cb.dataset.kCheck;
            try {
                await persistNested({ checklist: { [itemId]: cb.checked } });
                tampilkanNotifikasi("Ceklis perlengkapan tersimpan.", "success");
            } catch (error) {
                console.error(error);
                cb.checked = !cb.checked;
                tampilkanNotifikasi("Gagal menyimpan ceklis perlengkapan.", "error");
            }
        });
    });

    const childSel = container.querySelector("#k-surat-child");
    if (childSel) {
        childSel.addEventListener("change", () => {
            selectedChildId = childSel.value;
            render(container);
        });
    }

    const suratForm = container.querySelector("#kegiatan-surat-form");
    if (suratForm) {
        suratForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(suratForm);
            const payload = {
                wali: String(fd.get("wali") || "").trim(),
                hubungan: String(fd.get("hubungan") || "").trim(),
                telepon_wali: String(fd.get("telepon_wali") || "").trim(),
                alamat_tujuan: String(fd.get("alamat_tujuan") || "").trim(),
                updatedAt: new Date().toISOString(),
                updatedBy: auth.currentUser?.uid || ""
            };
            try {
                await persistNested({ surat: { [selectedChildId]: payload } });
                tampilkanNotifikasi("Data surat izin wali tersimpan.", "success");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal menyimpan data surat izin.", "error");
            }
        });
    }

    const overrideForm = container.querySelector("#kegiatan-override-form");
    if (overrideForm) {
        overrideForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(overrideForm);
            const override = {
                ...state.override,
                nama_yayasan: String(fd.get("nama_yayasan") || "").trim(),
                alamat: String(fd.get("alamat") || "").trim(),
                telepon: String(fd.get("wa_pengasuh") || "").trim(),
                wa_pengasuh: String(fd.get("wa_pengasuh") || "").trim(),
                nama_pengasuh: String(fd.get("nama_pengasuh") || "").trim(),
                nama_ketua: String(fd.get("nama_ketua") || "").trim(),
                nama_bendahara: String(fd.get("nama_bendahara") || "").trim()
            };
            try {
                await persistNested({ override });
                tampilkanNotifikasi("Kontak override tersimpan.", "success");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal menyimpan kontak override.", "error");
            }
        });
    }

    const resetBtn = container.querySelector("#kegiatan-reset-override");
    if (resetBtn) {
        resetBtn.addEventListener("click", async () => {
            try {
                await persistNested({
                    override: {
                        nama_yayasan: "",
                        alamat: "",
                        telepon: "",
                        wa_pengasuh: "",
                        nama_pengasuh: "Bpk. Sulistiawan / Bpk. Guntur / Ust. Zaidun",
                        nama_ketua: "",
                        nama_bendahara: ""
                    }
                });
                tampilkanNotifikasi("Kontak dikembalikan ke default pengaturan website.", "success");
            } catch (error) {
                console.error(error);
                tampilkanNotifikasi("Gagal mereset kontak override.", "error");
            }
        });
    }
}

export async function initKegiatan() {
    const container = document.getElementById("view-kegiatan");
    if (!container) return;

    render(container);

    if (initialized) return;
    initialized = true;

    onSnapshot(WEBSITE_DOC, (snap) => {
        websiteSettings = snap.exists() ? snap.data() : {};
        render(container);
    }, (error) => {
        console.error("Gagal memuat pengaturan/website pada modul Kegiatan:", error);
    });

    onSnapshot(LIBUR_DOC, (snap) => {
        if (snap.exists()) {
            const data = snap.data();
            state = {
                checklist: { ...(data.checklist || {}) },
                kontrol: { ...(data.kontrol || {}) },
                surat: { ...(data.surat || {}) },
                override: { ...(data.override || {}) },
                laporan_shift: { ...(data.laporan_shift || {}) },
                budget: { ...INITIAL_DATA.budget, ...(data.budget || {}) }
            };
        }
        render(container);
    }, (error) => {
        console.error("Gagal memantau libur_asrama/2026_2027_putri pada modul Kegiatan:", error);
    });
}
