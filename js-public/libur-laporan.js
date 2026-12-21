// js-public/libur-laporan.js
// Single Source of Truth untuk:
// 1. Rotasi Loop 10 Harian Pengasuh (Bpk. Sulistiawan -> Bpk. Guntur -> Ustadz Zaidun -> berulang terus)
// 2. Jam Kehadiran Pengasuh (Jumat & Minggu wajib 08.00-17.00 WIB; hari lain fleksibel cek pagi & malam)
// 3. 10 Blok Warna Tugas & Tanggung Jawab Umum Pengasuh (berlaku umum masa sekolah & libur)
// 4. Formulir Interaktif Laporan Harian (10 Hari) & Laporan Akhir Serah Terima (tersinkron Firebase + Cetak A4)

export const LOOP_ANCHOR_YMD = "2026-12-19";

export const SHIFT_ROTATION = [
    {
        idx: 0,
        code: "S1",
        key: "s1",
        name: "Bpk. Sulistiawan",
        shortName: "S1: Sulistiawan",
        tone: "shift1",
        badge: "SHIFT 1 · 10 HARI"
    },
    {
        idx: 1,
        code: "S2",
        key: "s2",
        name: "Bpk. Guntur",
        shortName: "S2: Pak Guntur",
        tone: "shift2",
        badge: "SHIFT 2 · 10 HARI"
    },
    {
        idx: 2,
        code: "S3",
        key: "s3",
        name: "Ustadz Zaidun",
        shortName: "S3: Ust. Zaidun",
        tone: "shift3",
        badge: "SHIFT 3 · 10 HARI"
    }
];

export const GENERAL_DUTIES = [
    {
        num: "01",
        badge: "01 · TUGAS UTAMA",
        title: "Pantau Aktivitas Anak",
        tone: "emerald",
        desc: "Awasi kegiatan anak setiap hari (ibadah, belajar, tahfidz, piket, dan kegiatan luar) agar tetap tertib dan sesuai adab syar'i."
    },
    {
        num: "02",
        badge: "02 · WAJIB HADIR",
        title: "Wajib di Asrama: Jumat & Minggu (08.00–17.00)",
        tone: "gold",
        desc: "Jumat & Minggu WAJIB di asrama pukul 08.00–17.00 WIB untuk pemantauan langsung dan penerimaan tamu/donatur. Hari lainnya fleksibel, cukup wajib mengecek asrama pagi dan malam saja."
    },
    {
        num: "03",
        badge: "03 · TUGAS UTAMA",
        title: "Pastikan Kebutuhan Anak Terpenuhi",
        tone: "sky",
        desc: "Cek kecukupan makan, air minum, perlengkapan mandi, kebutuhan sekolah, dan keperluan harian anak. Segera lapor bila ada yang habis."
    },
    {
        num: "04",
        badge: "04 · TUGAS UTAMA",
        title: "Isi Waktu Kosong dengan Hal Positif",
        tone: "teal",
        desc: "Jika ada waktu luang di luar sekolah dan tahfidz, arahkan ke kegiatan bermanfaat (baca buku, keterampilan putri, bersih kamar/taman, atau tausiah)."
    },
    {
        num: "05",
        badge: "05 · TUGAS UTAMA",
        title: "Jalankan Program Kepala RAY",
        tone: "violet",
        desc: "Laksanakan seluruh kegiatan, jadwal gelombang, outing, dan arahan yang sudah diatur oleh Kepala RAY secara tertib dan tepat waktu."
    },
    {
        num: "06",
        badge: "06 · KOORDINASI",
        title: "Kerja Sama Musyrifah (Bersih & Sehat)",
        tone: "mint",
        desc: "Koordinasi rutin dengan Musyrifah untuk menjaga kebersihan asrama, memantau kesehatan anak, dan mendampingi kegiatan khusus akhwat."
    },
    {
        num: "07",
        badge: "07 · KEAMANAN",
        title: "Jaga Keamanan Anak di Asrama",
        tone: "shift2",
        desc: "Pastikan lingkungan asrama aman (gerbang terkunci sesuai jam, tamu laki-laki di ruang depan, listrik/gas aman, dan anak tidak keluar tanpa izin)."
    },
    {
        num: "08",
        badge: "08 · FASILITAS",
        title: "Lapor Fasilitas Rusak atau Kurang",
        tone: "rose",
        desc: "Periksa kondisi bangunan, lampu, air, kamar mandi, dan kendaraan panti. Segera catat dan laporkan ke Kepala RAY jika ada yang rusak atau kurang."
    },
    {
        num: "09",
        badge: "09 · LAPORAN HARIAN",
        title: "Isi Tabel Laporan Harian",
        tone: "sapphire",
        desc: "Setiap malam selama 10 hari shift, isi 1 baris di Tabel Laporan Harian Pengasuh agar perkembangan asrama tercatat rapi."
    },
    {
        num: "10",
        badge: "10 · SERAH TERIMA",
        title: "Laporan Akhir ke Shift Berikutnya",
        tone: "shift3",
        desc: "Di hari terakhir shift (hari ke-10), isi Laporan Serah Terima berisi kondisi anak, kebutuhan, fasilitas, kunci, dan pesan penting untuk pengasuh berikutnya."
    }
];

const DAY_NAMES_FULL = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAY_NAMES_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function esc(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);
}

export function parseYmdLocal(ymd) {
    const [y, m, d] = String(ymd).split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
}

export function toYmdLocal(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function addDaysYmd(ymd, days) {
    const dt = parseYmdLocal(ymd);
    dt.setDate(dt.getDate() + days);
    return toYmdLocal(dt);
}

export function diffDaysYmd(a, b) {
    return Math.round((parseYmdLocal(b).getTime() - parseYmdLocal(a).getTime()) / 86400000);
}

export function getTodayWibYmd() {
    try {
        const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Jakarta",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(new Date());
        const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
        return `${map.year}-${map.month}-${map.day}`;
    } catch {
        return toYmdLocal(new Date());
    }
}

export function formatShortId(ymd) {
    const dt = parseYmdLocal(ymd);
    return `${dt.getDate()} ${MONTH_SHORT[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatDayShortId(ymd) {
    const dt = parseYmdLocal(ymd);
    return `${DAY_NAMES_SHORT[dt.getDay()]}, ${dt.getDate()} ${MONTH_SHORT[dt.getMonth()]}`;
}

/**
 * Compute continuous 10-day shift loop for any YYYY-MM-DD date >= 2026-12-19.
 * @param {string} ymd
 * @returns {object|null}
 */
export function getShiftOnYmd(ymd) {
    const delta = diffDaysYmd(LOOP_ANCHOR_YMD, ymd);
    if (delta < 0) return null;
    const blockNum = Math.floor(delta / 10);
    const cycle = Math.floor(blockNum / 3) + 1;
    const rot = SHIFT_ROTATION[blockNum % 3];
    const nextRot = SHIFT_ROTATION[(blockNum + 1) % 3];
    const dayInShift = (delta % 10) + 1;
    const startYmd = addDaysYmd(LOOP_ANCHOR_YMD, blockNum * 10);
    const endYmd = addDaysYmd(startYmd, 9);
    const dt = parseYmdLocal(ymd);
    const dow = dt.getDay(); // 0=Min, 5=Jum
    const isWajibDay = dow === 5 || dow === 0;
    return {
        ...rot,
        blockNum,
        cycle,
        dayInShift,
        startYmd,
        endYmd,
        nextStartYmd: addDaysYmd(endYmd, 1),
        nextEndYmd: addDaysYmd(endYmd, 10),
        nextPengasuh: nextRot.name,
        shiftKey: `${startYmd}_${rot.key}`,
        dayName: DAY_NAMES_FULL[dow],
        isWajibDay,
        dutyHoursLabel: isWajibDay ? "★ Wajib di Asrama (08.00–17.00 WIB)" : "Fleksibel · Wajib Cek Pagi & Malam"
    };
}

/**
 * Return today's active shift info in WIB (falls back to Shift 1 if date is before anchor).
 * @returns {object}
 */
export function getTodayShiftInfo() {
    const today = getTodayWibYmd();
    return getShiftOnYmd(today) || getShiftOnYmd(LOOP_ANCHOR_YMD);
}

/**
 * Build a shift descriptor by block index (0 = 19-28 Des 2026, 1 = 29 Des-7 Jan, 2 = 8-17 Jan, 3 = 18-27 Jan, ...).
 * @param {number} blockNum
 * @returns {object}
 */
export function getShiftByBlock(blockNum) {
    const safeBlock = Math.max(0, Number(blockNum) || 0);
    const startYmd = addDaysYmd(LOOP_ANCHOR_YMD, safeBlock * 10);
    return getShiftOnYmd(startYmd);
}

/**
 * Return list of selectable 10-day shift windows (Putaran 1, Putaran 2, and current active window if beyond).
 * @returns {Array<object>}
 */
export function listShiftWindows() {
    const active = getTodayShiftInfo();
    const maxBlock = Math.max(5, active.blockNum + 2);
    const minBlock = Math.max(0, maxBlock - 8);
    const list = [];
    for (let b = minBlock; b <= maxBlock; b += 1) {
        list.push(getShiftByBlock(b));
    }
    return list;
}

/**
 * Resolve shift descriptor from a shiftKey like "2026-12-19_s1".
 * @param {string} shiftKey
 * @returns {object}
 */
export function resolveShiftFromKey(shiftKey) {
    if (typeof shiftKey === "string" && /^\d{4}-\d{2}-\d{2}_s[123]$/.test(shiftKey)) {
        const startYmd = shiftKey.slice(0, 10);
        const found = getShiftOnYmd(startYmd);
        if (found) return found;
    }
    return getTodayShiftInfo();
}

/**
 * Render the 3-card Loop Pengasuh strip + 10 color-coded General Duties blocks.
 * Works seamlessly in both dark (libur-asrama) and light (portal admin) themes.
 * @param {"dark"|"light"} theme
 * @returns {string}
 */
export function renderGeneralDutiesHtml(theme = "dark") {
    const themeCls = theme === "light" ? "is-light" : "is-dark";
    const todayShift = getTodayShiftInfo();
    const s0 = getShiftByBlock(0);
    const s1 = getShiftByBlock(1);
    const s2 = getShiftByBlock(2);
    const p2s0 = getShiftByBlock(3);
    const p2s1 = getShiftByBlock(4);
    const p2s2 = getShiftByBlock(5);
    const pairs = [
        { cur: s0, next: p2s0 },
        { cur: s1, next: p2s1 },
        { cur: s2, next: p2s2 }
    ];

    return `
        <section class="duty-section ${themeCls}">
            <div class="duty-banner">
                <div>
                    <span class="sop-doc-no">BERLAKU UMUM (MASA SEKOLAH &amp; LIBUR) · LOOP 10 HARI</span>
                    <h3>Rotasi Pengasuh &amp; 10 Tugas Umum Pengasuh Asrama Putri</h3>
                    <p>Panduan ringkas berbentuk blok warna agar mudah dibaca siapa saja. Catatan: <strong>Tidak ada layanan penjemputan anak ke rumah wali.</strong></p>
                </div>
                <div class="duty-live-pill ns-tone-${todayShift.tone}">
                    <small>Bertugas Hari Ini (${esc(formatShortId(getTodayWibYmd()))})</small>
                    <strong>${esc(todayShift.name)} · Hari ke-${todayShift.dayInShift}/10</strong>
                    <span>${esc(todayShift.dutyHoursLabel)}</span>
                </div>
            </div>

            <div class="duty-loop-grid">
                ${pairs.map(({ cur, next }) => `
                    <article class="duty-loop-card tone-${cur.tone} ${todayShift.code === cur.code ? "is-current" : ""}">
                        <span class="duty-loop-badge">${esc(cur.badge)}${todayShift.code === cur.code ? " · AKTIF" : ""}</span>
                        <h4>${esc(cur.name)}</h4>
                        <p>Putaran 1: <b>${esc(formatShortId(cur.startYmd))} – ${esc(formatShortId(cur.endYmd))}</b></p>
                        <p>Putaran 2: <b>${esc(formatShortId(next.startYmd))} – ${esc(formatShortId(next.endYmd))}</b></p>
                        <small>↻ Berulang terus setiap 30 hari</small>
                    </article>
                `).join("")}
            </div>

            <div class="duty-loop-strip">
                <b>↻ Pola Loop Terus-Menerus:</b> Bpk. Sulistiawan (10 hari) → Bpk. Guntur (10 hari) → Ustadz Zaidun (10 hari) → ulangi lagi &nbsp;|&nbsp;
                <b>★ Jumat &amp; Minggu:</b> Wajib di asrama 08.00–17.00 WIB &nbsp;|&nbsp;
                <b>Hari Lain:</b> Fleksibel (wajib cek pagi &amp; malam).
            </div>

            <div class="duty-cards-grid">
                ${GENERAL_DUTIES.map((item) => `
                    <article class="duty-card tone-${item.tone}">
                        <span class="duty-card-badge">${esc(item.badge)}</span>
                        <h4>${esc(item.title)}</h4>
                        <p>${esc(item.desc)}</p>
                    </article>
                `).join("")}
            </div>

            <div class="duty-prinsip-box">
                <strong>PRINSIP SEDERHANA PENGASUH:</strong>
                <span>1) Anak terpantau &amp; aman · 2) Jumat &amp; Minggu wajib 08.00–17.00 (hari lain fleksibel, cek pagi &amp; malam) · 3) Kebutuhan cukup &amp; waktu kosong produktif · 4) Kompak dengan Musyrifah · 5) Semua tercatat rapi di Laporan Harian &amp; Serah Terima.</span>
            </div>
        </section>
    `;
}

/**
 * Render the interactive Firebase-backed Laporan Harian (10 Hari) + Laporan Akhir Serah Terima panel.
 * @param {"dark"|"light"} theme
 * @param {object} laporanAllMap  operationData.laporan_shift || {}
 * @param {string} selectedShiftKey
 * @returns {string}
 */
export function renderLaporanShiftPanelHtml(theme = "dark", laporanAllMap = {}, selectedShiftKey = "") {
    const themeCls = theme === "light" ? "is-light" : "is-dark";
    const shift = resolveShiftFromKey(selectedShiftKey);
    const windows = listShiftWindows();
    const record = laporanAllMap?.[shift.shiftKey] || {};
    const harian = record.harian || {};
    const ho = record.serah_terima || {};

    const days = Array.from({ length: 10 }, (_, i) => {
        const ymd = addDaysYmd(shift.startYmd, i);
        const dt = parseYmdLocal(ymd);
        const dow = dt.getDay();
        const isWajib = dow === 5 || dow === 0;
        const dKey = `d${i + 1}`;
        const row = harian[dKey] || {};
        return { index: i + 1, dKey, ymd, label: formatDayShortId(ymd), isWajib, row };
    });

    const filledCount = days.filter((d) =>
        d.row.cekPagi
        || d.row.cekMalam
        || d.row.cekWajib
        || String(d.row.stay ?? "").trim() !== ""
        || String(d.row.libur ?? "").trim() !== ""
        || d.row.kesehatanStatus === "sakit"
        || Boolean(d.row.kesehatanCatatan)
        || d.row.kebutuhanStatus === "kurang"
        || Boolean(d.row.kebutuhanCatatan)
        || d.row.keamananStatus === "catatan"
        || Boolean(d.row.keamananCatatan)
        || Boolean(d.row.kegiatan)
        || Boolean(d.row.fasilitas)
        || Boolean(d.row.paraf)
    ).length;

    const cardCls = theme === "light" ? "card kegiatan-card" : "glass-card span-all";
    const tableCls = theme === "light" ? "table" : "data-table";
    const wrapCls = theme === "light" ? "kegiatan-table-wrap" : "table-wrap";
    const inpCls = theme === "light" ? "kegiatan-input lap-inp" : "lap-inp";
    const btnPrimary = theme === "light" ? "btn-primary" : "button button-gold";
    const btnSoft = theme === "light" ? "btn-secondary" : "button button-quiet";

    return `
        <div class="lap-workspace ${themeCls}" data-lap-shift-key="${esc(shift.shiftKey)}">
            <article class="${cardCls} lap-header-card">
                <div class="lap-top-row">
                    <div>
                        <span class="sop-doc-no">LAPORAN PENGASUH · TERSINKRON REALTIME FIREBASE</span>
                        <h3>Tabel Laporan Harian (10 Hari) &amp; Serah Terima Shift</h3>
                        <p class="${theme === "light" ? "text-muted" : "table-note"}" style="margin-top:4px;">
                            Jumat &amp; Minggu wajib di asrama pukul <strong>08.00–17.00 WIB (★)</strong> · Hari lain fleksibel, wajib cek <strong>Pagi &amp; Malam</strong>.
                        </p>
                    </div>
                    <div class="lap-shift-nav">
                        <button type="button" class="${btnSoft}" data-lap-step="${Math.max(0, shift.blockNum - 1)}" ${shift.blockNum <= 0 ? "disabled" : ""}>‹ Shift Sebelumnya</button>
                        <select class="${inpCls} lap-shift-select" data-lap-select-shift aria-label="Pilih periode shift 10 hari">
                            ${windows.map((w) => `
                                <option value="${esc(w.shiftKey)}" ${w.shiftKey === shift.shiftKey ? "selected" : ""}>
                                    P${w.cycle} · ${esc(w.code)} ${esc(w.name)} (${esc(formatDayShortId(w.startYmd))} – ${esc(formatDayShortId(w.endYmd))})
                                </option>
                            `).join("")}
                        </select>
                        <button type="button" class="${btnSoft}" data-lap-step="${shift.blockNum + 1}">Shift Berikutnya ›</button>
                    </div>
                </div>

                <div class="lap-shift-summary">
                    <div class="lap-sum-chip tone-${shift.tone}">
                        <small>Pengasuh Shift Aktif</small>
                        <strong>${esc(shift.name)} (${esc(shift.code)} · Putaran ${shift.cycle})</strong>
                    </div>
                    <div class="lap-sum-chip">
                        <small>Periode 10 Hari</small>
                        <strong>${esc(formatShortId(shift.startYmd))} – ${esc(formatShortId(shift.endYmd))}</strong>
                    </div>
                    <div class="lap-sum-chip">
                        <small>Pengasuh Penerima Berikutnya</small>
                        <strong>${esc(shift.nextPengasuh)} (mulai ${esc(formatShortId(shift.nextStartYmd))})</strong>
                    </div>
                    <div class="lap-sum-chip">
                        <small>Progres Laporan Harian</small>
                        <strong>${filledCount} / 10 Hari Terisi</strong>
                    </div>
                </div>

                <div class="lap-print-bar">
                    <button type="button" class="${btnPrimary}" data-lap-print="harian">🖨️ Cetak Laporan Harian (A4 Landscape)</button>
                    <button type="button" class="${btnSoft}" data-lap-print="serah_terima">🖨️ Cetak Berita Acara Serah Terima (A4)</button>
                </div>
            </article>

            <article class="${cardCls} mt-20">
                <div class="lap-subhead">
                    <h4>1. Tabel Laporan Harian Pengasuh (10 Hari)</h4>
                    <small>Perubahan otomatis tersimpan ke Firebase saat diklik / selesai mengetik.</small>
                </div>
                <div class="${wrapCls}">
                    <table class="${tableCls} lap-table">
                        <thead>
                            <tr>
                                <th>Hari</th>
                                <th>Tanggal &amp; Jam Hadir</th>
                                <th>Anak (Stay / Libur)</th>
                                <th>Kesehatan Anak</th>
                                <th>Kebutuhan &amp; Dapur</th>
                                <th>Kebersihan &amp; Keamanan</th>
                                <th>Kegiatan Positif / Program Kepala RAY</th>
                                <th>Fasilitas Rusak / Kurang &amp; Catatan</th>
                                <th>Paraf</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${days.map((d) => `
                                <tr class="${d.isWajib ? "lap-row-wajib" : ""}">
                                    <td class="lap-col-day"><strong>${d.index}</strong></td>
                                    <td class="lap-col-date">
                                        <b>${esc(d.label)}</b>
                                        ${d.isWajib ? `<span class="lap-wajib-tag">★ Wajib 08–17</span>` : `<span class="lap-flex-tag">Fleksibel</span>`}
                                        <div class="lap-checks">
                                            ${d.isWajib ? `
                                                <label><input type="checkbox" data-lap-day="${d.dKey}" data-lap-field="cekWajib" ${d.row.cekWajib ? "checked" : ""}> 08–17 ★</label>
                                            ` : `
                                                <label><input type="checkbox" data-lap-day="${d.dKey}" data-lap-field="cekPagi" ${d.row.cekPagi ? "checked" : ""}> Pagi</label>
                                                <label><input type="checkbox" data-lap-day="${d.dKey}" data-lap-field="cekMalam" ${d.row.cekMalam ? "checked" : ""}> Mlm</label>
                                            `}
                                        </div>
                                    </td>
                                    <td class="lap-col-num">
                                        <div class="lap-num-pair">
                                            <label><span>Stay</span><input type="number" min="0" max="11" class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="stay" value="${esc(d.row.stay ?? "")}" placeholder="7-11"></label>
                                            <label><span>Libur</span><input type="number" min="0" max="11" class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="libur" value="${esc(d.row.libur ?? "")}" placeholder="0-4"></label>
                                        </div>
                                    </td>
                                    <td>
                                        <select class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="kesehatanStatus">
                                            <option value="sehat" ${(!d.row.kesehatanStatus || d.row.kesehatanStatus === "sehat") ? "selected" : ""}>✓ Sehat semua</option>
                                            <option value="sakit" ${d.row.kesehatanStatus === "sakit" ? "selected" : ""}>⚠ Ada yang sakit</option>
                                        </select>
                                        <input type="text" class="${inpCls} lap-sub-inp" data-lap-day="${d.dKey}" data-lap-field="kesehatanCatatan" value="${esc(d.row.kesehatanCatatan || "")}" placeholder="Nama anak / obat..." maxlength="140">
                                    </td>
                                    <td>
                                        <select class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="kebutuhanStatus">
                                            <option value="cukup" ${(!d.row.kebutuhanStatus || d.row.kebutuhanStatus === "cukup") ? "selected" : ""}>✓ Cukup</option>
                                            <option value="kurang" ${d.row.kebutuhanStatus === "kurang" ? "selected" : ""}>⚠ Kurang / habis</option>
                                        </select>
                                        <input type="text" class="${inpCls} lap-sub-inp" data-lap-day="${d.dKey}" data-lap-field="kebutuhanCatatan" value="${esc(d.row.kebutuhanCatatan || "")}" placeholder="Beras, galon, dll..." maxlength="140">
                                    </td>
                                    <td>
                                        <select class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="keamananStatus">
                                            <option value="aman" ${(!d.row.keamananStatus || d.row.keamananStatus === "aman") ? "selected" : ""}>✓ Bersih &amp; Aman</option>
                                            <option value="catatan" ${d.row.keamananStatus === "catatan" ? "selected" : ""}>⚠ Ada catatan</option>
                                        </select>
                                        <input type="text" class="${inpCls} lap-sub-inp" data-lap-day="${d.dKey}" data-lap-field="keamananCatatan" value="${esc(d.row.keamananCatatan || "")}" placeholder="Info Musyrifah..." maxlength="140">
                                    </td>
                                    <td>
                                        <textarea rows="2" class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="kegiatan" placeholder="Outing / tausiah / baca buku / kegiatan positif..." maxlength="240">${esc(d.row.kegiatan || "")}</textarea>
                                    </td>
                                    <td>
                                        <textarea rows="2" class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="fasilitas" placeholder="Lampu, air, kunci, Betor, atau catatan lain..." maxlength="240">${esc(d.row.fasilitas || "")}</textarea>
                                    </td>
                                    <td>
                                        <input type="text" class="${inpCls}" data-lap-day="${d.dKey}" data-lap-field="paraf" value="${esc(d.row.paraf || "")}" placeholder="Inisial" maxlength="30">
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            </article>

            <article class="${cardCls} mt-20">
                <div class="lap-subhead">
                    <h4>2. Laporan Akhir &amp; Serah Terima ke Pengasuh Berikutnya (${esc(shift.nextPengasuh)})</h4>
                    <small>Diisi pada hari ke-10 (${esc(formatShortId(shift.endYmd))}) sebelum berganti shift.</small>
                </div>
                <form class="lap-handover-form" data-lap-handover-form>
                    <div class="lap-ho-grid">
                        <div class="lap-ho-box tone-emerald">
                            <h5>A. Kondisi 11 Anak &amp; Kehadiran Pengasuh</h5>
                            <label class="lap-field">Tanggal &amp; Jam Serah Terima
                                <input type="datetime-local" name="waktuSerahTerima" class="${inpCls}" value="${esc(ho.waktuSerahTerima || "")}">
                            </label>
                            <div class="lap-ho-checks">
                                <label><input type="checkbox" name="wajibJumMinOk" ${ho.wajibJumMinOk ? "checked" : ""}> Wajib Jumat &amp; Minggu (08.00–17.00) terpenuhi</label>
                                <label><input type="checkbox" name="cekPagiMalamOk" ${ho.cekPagiMalamOk ? "checked" : ""}> Cek pagi &amp; malam hari lainnya rutin</label>
                            </div>
                            <div class="lap-two-inputs">
                                <label class="lap-field">Anak di Asrama Sekarang
                                    <input type="number" min="0" max="11" name="anakDiAsrama" class="${inpCls}" value="${esc(ho.anakDiAsrama ?? "")}" placeholder="Mis. 11">
                                </label>
                                <label class="lap-field">Sedang Libur / Izin
                                    <input type="number" min="0" max="11" name="anakLibur" class="${inpCls}" value="${esc(ho.anakLibur ?? "")}" placeholder="Mis. 0">
                                </label>
                            </div>
                            <label class="lap-field">Anak Sakit / Minum Obat Rutin (jika ada)
                                <input type="text" name="anakSakit" class="${inpCls}" value="${esc(ho.anakSakit || "")}" placeholder="Kosongkan jika semua sehat" maxlength="200">
                            </label>
                            <label class="lap-field">Catatan Perilaku / Adab / Kegiatan Selama 10 Hari
                                <textarea rows="2" name="catatanAnak" class="${inpCls}" placeholder="Ringkasan perkembangan anak..." maxlength="400">${esc(ho.catatanAnak || "")}</textarea>
                            </label>
                        </div>

                        <div class="lap-ho-box tone-sky">
                            <h5>B. Kebutuhan Anak, Stok Dapur &amp; Info Musyrifah</h5>
                            <div class="lap-two-inputs">
                                <label class="lap-field">Bahan Makanan &amp; Lauk
                                    <select name="stokMakanan" class="${inpCls}">
                                        <option value="cukup" ${(!ho.stokMakanan || ho.stokMakanan === "cukup") ? "selected" : ""}>Cukup</option>
                                        <option value="beli" ${ho.stokMakanan === "beli" ? "selected" : ""}>Perlu beli</option>
                                    </select>
                                </label>
                                <label class="lap-field">Galon Air Minum
                                    <select name="stokGalon" class="${inpCls}">
                                        <option value="cukup" ${(!ho.stokGalon || ho.stokGalon === "cukup") ? "selected" : ""}>Cukup</option>
                                        <option value="habis" ${ho.stokGalon === "habis" ? "selected" : ""}>Habis / isi ulang</option>
                                    </select>
                                </label>
                            </div>
                            <div class="lap-two-inputs">
                                <label class="lap-field">Token Listrik &amp; Kebutuhan Harian
                                    <select name="stokListrik" class="${inpCls}">
                                        <option value="aman" ${(!ho.stokListrik || ho.stokListrik === "aman") ? "selected" : ""}>Aman</option>
                                        <option value="isi" ${ho.stokListrik === "isi" ? "selected" : ""}>Perlu diisi</option>
                                    </select>
                                </label>
                                <label class="lap-field">Kebersihan &amp; Keamanan Asrama
                                    <select name="statusAsrama" class="${inpCls}">
                                        <option value="baik" ${(!ho.statusAsrama || ho.statusAsrama === "baik") ? "selected" : ""}>Bersih &amp; Aman</option>
                                        <option value="benahi" ${ho.statusAsrama === "benahi" ? "selected" : ""}>Perlu dibenahi</option>
                                    </select>
                                </label>
                            </div>
                            <label class="lap-field">Daftar Kebutuhan yang Perlu Segera Dibeli
                                <input type="text" name="daftarBelanja" class="${inpCls}" value="${esc(ho.daftarBelanja || "")}" placeholder="Contoh: beras, sabun mandi, galon..." maxlength="240">
                            </label>
                            <label class="lap-field">Pesan Khusus dari Musyrifah
                                <textarea rows="2" name="pesanMusyrifah" class="${inpCls}" placeholder="Masukan kebersihan/kesehatan dari Musyrifah..." maxlength="350">${esc(ho.pesanMusyrifah || "")}</textarea>
                            </label>
                        </div>

                        <div class="lap-ho-box tone-rose">
                            <h5>C. Laporan Fasilitas Rusak atau Kurang (Lapor Kepala RAY)</h5>
                            ${[1, 2, 3].map((n) => `
                                <div class="lap-fac-row">
                                    <input type="text" name="fasNama${n}" class="${inpCls}" value="${esc(ho[`fasNama${n}`] || "")}" placeholder="${n}. Nama fasilitas / ruangan" maxlength="120">
                                    <input type="text" name="fasKondisi${n}" class="${inpCls}" value="${esc(ho[`fasKondisi${n}`] || "")}" placeholder="Kondisi rusak / kurang" maxlength="160">
                                    <select name="fasLapor${n}" class="${inpCls}">
                                        <option value="" ${!ho[`fasLapor${n}`] ? "selected" : ""}>Status lapor...</option>
                                        <option value="sudah" ${ho[`fasLapor${n}`] === "sudah" ? "selected" : ""}>Sudah lapor Kepala RAY</option>
                                        <option value="belum" ${ho[`fasLapor${n}`] === "belum" ? "selected" : ""}>Belum dilapor</option>
                                    </select>
                                </div>
                            `).join("")}
                        </div>

                        <div class="lap-ho-box tone-gold">
                            <h5>D. Barang Serah Terima, Sisa Kas &amp; Agenda Berikutnya</h5>
                            <div class="lap-ho-checks">
                                <label><input type="checkbox" name="itemKunciAsrama" ${ho.itemKunciAsrama ? "checked" : ""}> Kunci gerbang / ruangan asrama</label>
                                <label><input type="checkbox" name="itemKunciArmada" ${ho.itemKunciArmada ? "checked" : ""}> Kunci kendaraan panti (Betor &amp; motor)</label>
                                <label><input type="checkbox" name="itemP3k" ${ho.itemP3k ? "checked" : ""}> Kotak P3K &amp; perlengkapan darurat</label>
                                <label><input type="checkbox" name="itemLaporanHarian" ${ho.itemLaporanHarian ? "checked" : ""}> Tabel Laporan Harian 10 hari lengkap</label>
                            </div>
                            <label class="lap-field">Sisa Kas Operasional (+ Nota)
                                <input type="text" name="sisaKas" class="${inpCls}" value="${esc(ho.sisaKas || "")}" placeholder="Contoh: Rp125.000 + 3 lembar nota" maxlength="120">
                            </label>
                            <label class="lap-field">Agenda Terdekat / Pesan Kepala RAY untuk ${esc(shift.nextPengasuh)}
                                <textarea rows="2" name="pesanAgenda" class="${inpCls}" placeholder="Jadwal outing, tamu/donatur, atau arahan Kepala RAY..." maxlength="400">${esc(ho.pesanAgenda || "")}</textarea>
                            </label>
                        </div>
                    </div>

                    <div class="lap-ho-actions">
                        <button type="submit" class="${btnPrimary}">💾 Simpan Laporan Serah Terima</button>
                        <button type="button" class="${btnSoft}" data-lap-print="serah_terima">🖨️ Cetak Berita Acara Serah Terima (A4)</button>
                    </div>
                </form>
            </article>
        </div>
    `;
}

/**
 * Print A4 Landscape 10-Day Daily Report or A4 Portrait Handover Report using live saved Firebase data.
 * @param {"harian"|"serah_terima"} mode
 * @param {string} shiftKey
 * @param {object} laporanAllMap
 * @param {object} contacts
 */
export function printLaporanShiftA4(mode, shiftKey, laporanAllMap = {}, contacts = {}) {
    const shift = resolveShiftFromKey(shiftKey);
    const rec = laporanAllMap?.[shift.shiftKey] || {};
    const harian = rec.harian || {};
    const ho = rec.serah_terima || {};
    const namaYayasan = contacts.nama_yayasan || "Yayasan Markaz Yatim Duafa Qurani";
    const alamat = contacts.alamat || "Kisaran, Kab. Asahan, Sumatera Utara";

    const win = window.open("", "_blank", "width=1020,height=820");
    if (!win) {
        window.print();
        return;
    }

    if (mode === "harian") {
        const rowsHtml = Array.from({ length: 10 }, (_, i) => {
            const ymd = addDaysYmd(shift.startYmd, i);
            const dt = parseYmdLocal(ymd);
            const isWajib = dt.getDay() === 5 || dt.getDay() === 0;
            const d = harian[`d${i + 1}`] || {};
            const hadirTxt = isWajib
                ? `${d.cekWajib ? "☑" : "☐"} Wajib 08–17 ★`
                : `${d.cekPagi ? "☑" : "☐"} Pagi &nbsp; ${d.cekMalam ? "☑" : "☐"} Mlm`;
            const sehatTxt = d.kesehatanStatus === "sakit"
                ? `Sakit: ${esc(d.kesehatanCatatan || "-")}`
                : `Sehat${d.kesehatanCatatan ? ` (${esc(d.kesehatanCatatan)})` : ""}`;
            const kebTxt = d.kebutuhanStatus === "kurang"
                ? `Kurang: ${esc(d.kebutuhanCatatan || "-")}`
                : `Cukup${d.kebutuhanCatatan ? ` (${esc(d.kebutuhanCatatan)})` : ""}`;
            const amanTxt = d.keamananStatus === "catatan"
                ? `Catatan: ${esc(d.keamananCatatan || "-")}`
                : `Bersih & Aman${d.keamananCatatan ? ` (${esc(d.keamananCatatan)})` : ""}`;
            return `
                <tr class="${isWajib ? "wajib" : ""}">
                    <td style="text-align:center;"><b>${i + 1}</b></td>
                    <td><b>${esc(formatDayShortId(ymd))}</b><br><small>${hadirTxt}</small></td>
                    <td style="text-align:center;">Stay: ${esc(d.stay ?? "__")}<br>Libur: ${esc(d.libur ?? "__")}</td>
                    <td>${sehatTxt}</td>
                    <td>${kebTxt}</td>
                    <td>${amanTxt}</td>
                    <td>${esc(d.kegiatan || "")}</td>
                    <td>${esc(d.fasilitas || "")}</td>
                    <td style="text-align:center;">${esc(d.paraf || "")}</td>
                </tr>
            `;
        }).join("");

        win.document.write(`<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8"><title>Laporan Harian Pengasuh — ${esc(shift.name)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm 11mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 8.6pt; margin: 0; }
  .kop { text-align: center; border-bottom: 2px solid #0b3b30; padding-bottom: 6px; margin-bottom: 8px; }
  .kop strong { display: block; font-size: 12pt; color: #0b3b30; text-transform: uppercase; }
  .kop span { font-size: 8.2pt; color: #475569; }
  h1 { text-align: center; font-size: 11.5pt; margin: 4px 0 6px; }
  .meta { display: flex; justify-content: space-between; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 6px 10px; border-radius: 5px; margin-bottom: 8px; font-size: 8.4pt; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #94a3b8; padding: 5px 6px; vertical-align: top; }
  th { background: #0b3b30; color: #fff; font-size: 7.8pt; text-align: center; }
  tr.wajib td { background: #fefce8; }
  .foot { margin-top: 8px; font-size: 7.8pt; color: #475569; }
</style></head><body>
  <div class="kop"><strong>${esc(namaYayasan)}</strong><span>Rumah Anak Yatim Putri Abu Darda · ${esc(alamat)}</span></div>
  <h1>TABEL LAPORAN HARIAN PENGASUH (SHIFT 10 HARI)</h1>
  <div class="meta">
    <span><b>Pengasuh:</b> ${esc(shift.name)} (${esc(shift.code)} · Putaran ${shift.cycle})</span>
    <span><b>Periode:</b> ${esc(formatShortId(shift.startYmd))} s.d. ${esc(formatShortId(shift.endYmd))}</span>
    <span><b>Aturan Hadir:</b> Jum &amp; Min Wajib 08.00–17.00 · Hari Lain Cek Pagi &amp; Malam</span>
  </div>
  <table>
    <thead><tr><th>Hari</th><th>Tanggal &amp; Jam Hadir</th><th>Anak (11)</th><th>Kesehatan</th><th>Kebutuhan &amp; Dapur</th><th>Kebersihan &amp; Keamanan</th><th>Kegiatan Positif / Program Kepala RAY</th><th>Fasilitas Rusak/Kurang &amp; Catatan</th><th>Paraf</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <p class="foot">Dicetak dari Sistem Operasional Asrama Putri Abu Darda · Lampirkan bersama Berita Acara Serah Terima pada hari ke-10.</p>
</body></html>`);
    } else {
        const facRows = [1, 2, 3].map((n) => `
            <tr>
                <td style="text-align:center;">${n}</td>
                <td>${esc(ho[`fasNama${n}`] || "")}</td>
                <td>${esc(ho[`fasKondisi${n}`] || "")}</td>
                <td style="text-align:center;">${ho[`fasLapor${n}`] === "sudah" ? "☑ Sudah" : ho[`fasLapor${n}`] === "belum" ? "☐ Belum" : "☐ Sudah  ☐ Belum"}</td>
            </tr>
        `).join("");

        win.document.write(`<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8"><title>Berita Acara Serah Terima Shift — ${esc(shift.name)}</title>
<style>
  @page { size: A4 portrait; margin: 13mm 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 9.2pt; line-height: 1.45; margin: 0; }
  .kop { text-align: center; border-bottom: 2px solid #0b3b30; padding-bottom: 6px; margin-bottom: 10px; }
  .kop strong { display: block; font-size: 12.5pt; color: #0b3b30; text-transform: uppercase; }
  .kop span { font-size: 8.5pt; color: #475569; }
  h1 { text-align: center; font-size: 12pt; margin: 6px 0 10px; }
  h2 { font-size: 9.8pt; background: #ecfdf5; border-left: 4px solid #0b3b30; padding: 4px 8px; margin: 11px 0 6px; color: #0b3b30; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; text-align: left; }
  th { background: #f1f5f9; }
  .sign { display: flex; justify-content: space-between; margin-top: 24px; text-align: center; }
  .sign div { width: 31%; }
  .sign i { display: block; height: 48px; }
</style></head><body>
  <div class="kop"><strong>${esc(namaYayasan)}</strong><span>Rumah Anak Yatim Putri Abu Darda · ${esc(alamat)}</span></div>
  <h1>LAPORAN AKHIR &amp; SERAH TERIMA SHIFT PENGASUH</h1>
  <table>
    <tr>
      <td style="width:50%;"><b>Pengasuh Menyerahkan (Selesai):</b><br>${esc(shift.name)} (${esc(formatShortId(shift.startYmd))} – ${esc(formatShortId(shift.endYmd))})</td>
      <td style="width:50%;"><b>Pengasuh Menerima (Berikutnya):</b><br>${esc(shift.nextPengasuh)} (${esc(formatShortId(shift.nextStartYmd))} – ${esc(formatShortId(shift.nextEndYmd))})</td>
    </tr>
    <tr>
      <td><b>Waktu Serah Terima:</b> ${esc(ho.waktuSerahTerima ? ho.waktuSerahTerima.replace("T", " ") + " WIB" : "_____________________")}</td>
      <td><b>Kehadiran Pengasuh:</b> ${ho.wajibJumMinOk ? "☑" : "☐"} Jum/Min 08–17 &nbsp; ${ho.cekPagiMalamOk ? "☑" : "☐"} Cek Pagi/Malam</td>
    </tr>
  </table>

  <h2>A. Kondisi 11 Anak, Kebutuhan &amp; Koordinasi Musyrifah</h2>
  <table>
    <tr><th style="width:30%;">Kondisi 11 Anak</th><td>Di asrama: <b>${esc(ho.anakDiAsrama ?? "___")}</b> anak · Libur/izin: <b>${esc(ho.anakLibur ?? "___")}</b> anak<br>Sakit/obat rutin: ${esc(ho.anakSakit || "Semua sehat")}<br>Catatan perilaku/kegiatan: ${esc(ho.catatanAnak || "-")}</td></tr>
    <tr><th>Kebutuhan &amp; Stok Dapur</th><td>Makanan/lauk: <b>${ho.stokMakanan === "beli" ? "Perlu beli" : "Cukup"}</b> · Galon air: <b>${ho.stokGalon === "habis" ? "Habis" : "Cukup"}</b> · Listrik/harian: <b>${ho.stokListrik === "isi" ? "Perlu diisi" : "Aman"}</b><br>Daftar belanja mendesak: ${esc(ho.daftarBelanja || "-")}</td></tr>
    <tr><th>Kebersihan, Keamanan &amp; Musyrifah</th><td>Status asrama: <b>${ho.statusAsrama === "benahi" ? "Perlu dibenahi" : "Bersih & Aman"}</b><br>Pesan khusus Musyrifah: ${esc(ho.pesanMusyrifah || "-")}</td></tr>
  </table>

  <h2>B. Laporan Fasilitas Rusak atau Kurang (Lapor Kepala RAY)</h2>
  <table>
    <thead><tr><th style="width:7%;text-align:center;">No</th><th style="width:30%;">Nama Fasilitas / Ruangan</th><th style="width:43%;">Kondisi Rusak / Kurang</th><th style="width:20%;text-align:center;">Status Lapor</th></tr></thead>
    <tbody>${facRows}</tbody>
  </table>

  <h2>C. Barang Serah Terima, Sisa Kas &amp; Agenda Berikutnya</h2>
  <table>
    <tr>
      <td style="width:50%;">
        ${ho.itemKunciAsrama ? "☑" : "☐"} Kunci gerbang / ruangan asrama<br>
        ${ho.itemKunciArmada ? "☑" : "☐"} Kunci kendaraan panti (Betor &amp; motor)<br>
        ${ho.itemP3k ? "☑" : "☐"} Kotak P3K &amp; perlengkapan darurat<br>
        ${ho.itemLaporanHarian ? "☑" : "☐"} Tabel Laporan Harian (10 hari terisi)<br>
        <b>Sisa Kas (+ Nota):</b> ${esc(ho.sisaKas || "Rp _________________")}
      </td>
      <td style="width:50%;"><b>Agenda Terdekat / Pesan Kepala RAY:</b><br>${esc(ho.pesanAgenda || "-")}</td>
    </tr>
  </table>

  <div class="sign">
    <div>Yang Menyerahkan,<br>Pengasuh Sebelumnya<i></i><b>${esc(shift.name)}</b></div>
    <div>Yang Menerima,<br>Pengasuh Berikutnya<i></i><b>${esc(shift.nextPengasuh)}</b></div>
    <div>Mengetahui,<br>Kepala RAY Putri Abu Darda<i></i><b>(______________________)</b></div>
  </div>
</body></html>`);
    }

    win.document.close();
    win.focus();
    win.setTimeout(() => { win.print(); }, 250);
}
