import { auth, db } from '../config/firebase.js';
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    limit,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { tampilkanNotifikasi, wireSubTabs } from "../utils/ui.js?v=20261221-5";
import { pasangImporEkspor } from "../utils/data-transfer.js?v=20261221-5";
import { isChildActive } from "../utils/child-scope.mjs?v=20261221-5";
import { getTodayShiftInfo, formatShortId } from "../../../js-public/libur-laporan.js?v=20261221-1";
import { getSelectableAsrama, findUnregisteredChildDorms } from "../utils/master-data.mjs?v=20261222-2";

const WIDGETS = [
    { id: "executive", icon: "fa-chart-pie", title: "Statistik Eksekutif", description: "Total anak asuh aktif, pegawai aktif, dan asrama binaan.", pages: ["anak", "sdm"] },
    { id: "shift-pengasuh", icon: "fa-calendar-check", title: "Shift Pengasuh Hari Ini", description: "Pengasuh aktif (Loop 10 Hari), jam hadir, dan jadwal serah terima.", pages: ["kegiatan"] },
    { id: "finance-trend", icon: "fa-chart-line", title: "Grafik Tren Keuangan", description: "Pemasukan kas/donasi dan pengeluaran operasional bulan ini.", pages: ["keuangan"] },
    { id: "reports", icon: "fa-file-lines", title: "Ringkasan Laporan Konsolidasi", description: "Status laporan evaluasi bulanan setiap asrama.", pages: ["asrama"] },
    { id: "cash-balance", icon: "fa-wallet", title: "Dompet Saldo Berjalan", description: "Saldo kas dan rincian Zakat, Wakaf, serta Infaq Operasional.", pages: ["keuangan"] },
    { id: "pending-donations", icon: "fa-hand-holding-heart", title: "Verifikasi Donasi Tertunda", description: "Bukti transfer dari website yang menunggu verifikasi.", pages: ["keuangan"] },
    { id: "low-balance", icon: "fa-triangle-exclamation", title: "Peringatan Saldo Menipis", description: "Peringatan dana dapur atau listrik di bawah batas aman.", pages: ["keuangan"] },
    { id: "attendance", icon: "fa-user-check", title: "Monitor Presensi Harian", description: "Persentase dan daftar kehadiran pegawai operasional hari ini.", pages: ["presensi"] },
    { id: "gate-pass", icon: "fa-door-open", title: "Radar Gate Pass", description: "Anak yang masih berstatus Di Luar.", pages: ["mikro"] },
    { id: "repair-queue", icon: "fa-screwdriver-wrench", title: "Antrean Tiket Perbaikan", description: "Laporan fasilitas rusak yang belum selesai (urut prioritas Darurat).", pages: ["mikro"] },
    { id: "urgent-requests", icon: "fa-heart-circle-exclamation", title: "Panggilan Darurat & Harapan", description: "Permintaan Ruang Cerita dan Kotak Harapan.", pages: ["asrama"] },
    { id: "conduct", icon: "fa-award", title: "Rapor Perilaku Mingguan", description: "Ringkasan catatan kebaikan dan pelanggaran.", pages: ["asrama"] },
    { id: "medication-duty", icon: "fa-notes-medical", title: "Jadwal Piket & Medis", description: "Catatan kesehatan dan pengingat piket hari ini.", pages: ["asrama"] },
    { id: "halaqah-target", icon: "fa-book-quran", title: "Target Setoran Halaqoh", description: "Santri aktif yang sudah menyetor hafalan hari ini.", pages: ["tahfidz", "anak"] },
    { id: "maqbul-radar", icon: "fa-bullseye", title: "Radar Santri Tertinggal", description: "Santri dengan nilai Maqbul berulang untuk evaluasi.", pages: ["tahfidz"] },
    { id: "tasmi", icon: "fa-star", title: "Peta Prestasi Tasmi'", description: "Setoran Tasmi' atau ujian kenaikan juz terbaru.", pages: ["tahfidz"] },
    { id: "fundraising", icon: "fa-bullseye", title: "Target Donasi Bulanan", description: "Kemajuan donasi/pemasukan bulan ini dibanding target.", pages: ["keuangan"] },
    { id: "donor-followup", icon: "fa-user-clock", title: "Radar Donatur Pasif", description: "Donatur yang tidak tercatat berdonasi lebih dari 3 bulan.", pages: ["keuangan"] },
    { id: "zakat-anniversary", icon: "fa-calendar-check", title: "Kalender Haul Zakat", description: "Pengingat tahunan bagi donatur Zakat Maal.", pages: ["keuangan"] },
    { id: "daily-menu", icon: "fa-utensils", title: "Menu Hari Ini", description: "Menu masak dan jumlah porsi yang dibutuhkan.", pages: ["anak", "asrama"] },
    { id: "allergies", icon: "fa-kit-medical", title: "Peringatan Alergi", description: "Anak aktif yang catatan medisnya menyebut alergi.", pages: ["anak", "asrama"] },
    { id: "food-stock", icon: "fa-boxes-stacked", title: "Status Stok Pangan", description: "Peringatan stok beras, gas, dan minyak.", pages: ["mikro"] },
    { id: "asset-maintenance", icon: "fa-wrench", title: "Perawatan Aset Rutin", description: "Pengingat servis aset berkala.", pages: ["mikro"] },
    { id: "visitors", icon: "fa-id-badge", title: "Monitor Tamu Aktif", description: "Tamu atau wali santri yang masih berada di area yayasan.", pages: ["mikro"] },
    { id: "courier-log", icon: "fa-box", title: "Log Paket Kurir", description: "Paket dan dokumen yang dititipkan di pos.", pages: ["mikro"] },
    { id: "memorization-tree", icon: "fa-seedling", title: "Pohon Hafalanku", description: "Visualisasi pertumbuhan setoran hafalan (khusus Anak Asuh).", pages: ["portal-anak"] },
    { id: "savings", icon: "fa-piggy-bank", title: "Progress Tabungan Anak", description: "Saldo tabungan riil anak & target barang impian.", pages: ["keuangan"] }
];
const SUPER_ADMIN_DEFAULT_HIDDEN = new Set(["memorization-tree"]);

const DEFAULT_ROLES = [
    "Super Admin", "Tata Usaha", "Bendahara", "Pengasuh",
    "Musyrif", "Security", "Anak Asuh", "Ketua Yayasan"
];
const DEFAULT_ROLE_PAGES = {
    "Super Admin": ["dashboard", "sdm", "anak", "keuangan", "tahfidz", "asrama", "inventaris", "presensi", "email", "profil-pegawai", "mikro", "portal-anak", "kegiatan", "pengaturan", "konten-publik"],
    "Tata Usaha": ["dashboard", "sdm", "anak", "keuangan", "inventaris", "presensi", "email", "profil-pegawai", "mikro", "kegiatan"],
    "Bendahara": ["dashboard", "keuangan", "presensi", "email", "profil-pegawai", "kegiatan"],
    "Pengasuh": ["dashboard", "anak", "asrama", "inventaris", "presensi", "email", "profil-pegawai", "mikro", "kegiatan"],
    "Musyrif": ["dashboard", "tahfidz", "presensi", "email", "profil-pegawai", "kegiatan"],
    "Security": ["dashboard", "presensi", "email", "profil-pegawai", "mikro", "kegiatan"],
    "Anak Asuh": ["dashboard", "portal-anak", "email", "profil-pegawai"],
    "Ketua Yayasan": ["dashboard", "kegiatan"]
};
const DASHBOARD_DATA_FORMS = [
    { type: "monthly_report", widget: "reports", page: "asrama", label: "Laporan asrama", fields: [
        { key: "name", label: "Nama asrama", type: "text", required: true },
        { key: "date", label: "Bulan laporan", type: "month", required: true },
        { key: "details", label: "Ringkasan evaluasi", type: "textarea", required: true }
    ] },
    { type: "medication", widget: "medication-duty", page: "asrama", label: "Jadwal obat", fields: [
        { key: "name", label: "Nama anak", type: "text", required: true },
        { key: "title", label: "Nama obat", type: "text", required: true },
        { key: "date", label: "Waktu minum berikutnya", type: "datetime-local", required: true },
        { key: "details", label: "Dosis / catatan", type: "text", required: true }
    ] },
    { type: "duty", widget: "medication-duty", page: "asrama", label: "Jadwal piket", fields: [
        { key: "name", label: "Nama petugas", type: "text", required: true },
        { key: "title", label: "Tugas piket", type: "text", required: true },
        { key: "date", label: "Waktu piket", type: "datetime-local", required: true },
        { key: "details", label: "Lokasi / catatan", type: "text", required: true }
    ] },
    { type: "daily_menu", widget: "daily-menu", page: "asrama", label: "Menu harian", fields: [
        { key: "date", label: "Tanggal", type: "date", required: true },
        { key: "title", label: "Menu masakan", type: "text", required: true },
        { key: "amount", label: "Jumlah porsi", type: "number", min: 1, required: true }
    ] },
    { type: "food_stock", widget: "food-stock", page: "mikro", label: "Stok pangan", fields: [
        { key: "name", label: "Nama bahan", type: "text", required: true },
        { key: "amount", label: "Jumlah stok", type: "number", min: 0, required: true },
        { key: "threshold", label: "Batas minimum", type: "number", min: 0, required: true },
        { key: "category", label: "Satuan (kg, liter, tabung, dll.)", type: "text", required: true }
    ] },
    { type: "asset_maintenance", widget: "asset-maintenance", page: "mikro", label: "Perawatan aset", fields: [
        { key: "name", label: "Nama aset", type: "text", required: true },
        { key: "title", label: "Jenis perawatan", type: "text", required: true },
        { key: "date", label: "Jadwal berikutnya", type: "date", required: true },
        { key: "details", label: "Catatan", type: "text", required: false }
    ] },
    { type: "visitor", widget: "visitors", page: "mikro", label: "Tamu masuk", fields: [
        { key: "name", label: "Nama tamu", type: "text", required: true },
        { key: "title", label: "Bertemu dengan", type: "text", required: true },
        { key: "details", label: "Keperluan / identitas", type: "text", required: true }
    ] },
    { type: "courier", widget: "courier-log", page: "mikro", label: "Paket kurir", fields: [
        { key: "name", label: "Penerima paket", type: "text", required: true },
        { key: "title", label: "Isi / nama paket", type: "text", required: true },
        { key: "details", label: "Nama kurir / catatan", type: "text", required: true }
    ] },
    { type: "savings", widget: "savings", page: "keuangan", label: "Target tabungan anak", fields: [
        { key: "name", label: "Nama anak", type: "text", required: true },
        { key: "title", label: "Barang impian", type: "text", required: true },
        { key: "amount", label: "Target tabungan (Rp)", type: "number", min: 1, required: true },
        { key: "threshold", label: "Saldo awal manual (Rp, opsional jika pakai Transaksi Tabungan)", type: "number", min: 0, required: false }
    ] },
    { type: "zakat_haul", widget: "zakat-anniversary", page: "keuangan", label: "Jadwal haul zakat", fields: [
        { key: "name", label: "Nama donatur", type: "text", required: true },
        { key: "date", label: "Tanggal pengingat berikutnya", type: "date", required: true },
        { key: "details", label: "Nomor kontak / catatan", type: "text", required: false }
    ] },
    { type: "tasmi_target", widget: "tasmi", page: "tahfidz", label: "Target Tasmi'", fields: [
        { key: "name", label: "Nama santri", type: "text", required: true },
        { key: "title", label: "Target juz / surah", type: "text", required: true },
        { key: "date", label: "Perkiraan tanggal ujian", type: "date", required: true },
        { key: "details", label: "Catatan kesiapan", type: "text", required: false }
    ] }
];
const PAGE_LABELS = {
    anak: "Buku Induk Anak",
    sdm: "Data Pegawai",
    keuangan: "Keuangan",
    pengaturan: "Pengaturan",
    presensi: "Presensi",
    mikro: "Operasional",
    asrama: "Asrama",
    tahfidz: "Tahfidz",
    inventaris: "Inventaris Asrama",
    kegiatan: "Kegiatan & Asrama Putri",
    "portal-anak": "Portal Anak"
};
function getTodayYmd() {
    return new Date().toLocaleDateString("sv-SE");
}

function getCurrentMonthYmd() {
    return getTodayYmd().slice(0, 7);
}

function getWeekStartDate() {
    const start = new Date();
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return start;
}

function normalizeTextKey(value) {
    return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
}

function uniqueDormitories(children) {
    const dormMap = new Map();
    children.forEach((child) => {
        const clean = String(child.asrama || "").trim().replace(/\s+/g, " ");
        const key = normalizeTextKey(clean);
        if (key && !dormMap.has(key)) dormMap.set(key, clean);
    });
    return dormMap;
}

function filterOperationalEmployees(employees) {
    return employees.filter((emp) => {
        const roles = employeeRoles(emp);
        return emp.jenis_akun !== "anak"
            && emp.jenis_akun !== "impor"
            && !roles.includes("Anak Asuh")
            && !roles.includes("Super Admin");
    });
}

let dashboardRefreshInFlight = false;
let activeDashboardTab = "dash-overview";

function canAccessPage(page) {
    const link = document.querySelector(`.nav-link[href="#${page}"]`);
    return Boolean(link) && link.parentElement.style.display !== "none";
}

function roleCanUseWidget(role, widget, configuredRoles) {
    const roles = Array.isArray(role) ? role : [role];
    return roles.some((assignedRole) => {
        if (assignedRole === "Super Admin") return true;
        if (widget.id === "urgent-requests" && assignedRole !== "Pengasuh") return false;
        if (widget.id === "memorization-tree" && assignedRole !== "Anak Asuh") return false;
        const rolePages = Object.hasOwn(configuredRoles, assignedRole)
            ? configuredRoles[assignedRole]
            : DEFAULT_ROLE_PAGES[assignedRole] || [];
        return widget.pages.every((page) => Array.isArray(rolePages) && rolePages.includes(page));
    });
}

function employeeRoles(employee) {
    return Array.isArray(employee.roles) ? employee.roles : [employee.role].filter(Boolean);
}

function employeeIsSuperAdmin(employee) {
    return employeeRoles(employee).includes("Super Admin");
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function money(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

function dateOf(value) {
    const date = value && typeof value.toDate === "function"
        ? value.toDate()
        : new Date(value || "");
    return Number.isNaN(date.getTime()) ? null : date;
}

function rowList(items, emptyMessage = "Belum ada data.") {
    if (!items.length) return `<p class="dashboard-muted">${escapeHtml(emptyMessage)}</p>`;
    return `<ul class="dashboard-list">${items.map((item) =>
        `<li><strong>${escapeHtml(item.title)}</strong>${item.detail ? `<small>${escapeHtml(item.detail)}</small>` : ""}${item.action || ""}</li>`
    ).join("")}</ul>`;
}

function metric(value, label) {
    return `<div class="dashboard-metric"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`;
}

function unavailable(message) {
    return `<p class="dashboard-muted dashboard-not-configured">${escapeHtml(message)}</p>`;
}

function statusButton(record, nextStatus, label, collectionName = "dashboard_data") {
    return `<button type="button" class="dashboard-status-button" data-dashboard-collection="${escapeHtml(collectionName)}" data-dashboard-id="${escapeHtml(record.id)}" data-dashboard-status="${escapeHtml(nextStatus)}">${escapeHtml(label)}</button>`;
}

function typedRecords(data, type) {
    return data.dashboardData?.[type] || [];
}

function dateForRecord(record) {
    return dateOf(record.tanggal || record.date || record.waktu_keluar || record.created_at || record.uploaded_at);
}

function latest(records, count = 5) {
    return [...records].sort((a, b) =>
        (dateForRecord(b)?.getTime() || 0) - (dateForRecord(a)?.getTime() || 0)
    ).slice(0, count);
}

function financeTrend(cash, donations, todayYmd, monthYmd) {
    const daysInMonth = new Date(Number(todayYmd.slice(0, 4)), Number(todayYmd.slice(5, 7)), 0).getDate();
    const incoming = Array(daysInMonth).fill(0);
    const outgoing = Array(daysInMonth).fill(0);
    const linkedDonationIds = new Set();
    cash.filter((item) => String(item.tanggal || "").slice(0, 7) === monthYmd).forEach((item) => {
        const day = Number(String(item.tanggal).slice(8, 10)) - 1;
        if (day < 0 || day >= daysInMonth) return;
        const nominal = Number(item.nominal) || 0;
        if (item.jenis === "Keluar") outgoing[day] += nominal;
        else if (item.jenis === "Masuk") {
            incoming[day] += nominal;
            if (item.donasi_id) linkedDonationIds.add(item.donasi_id);
        }
    });
    donations.filter((item) =>
        item.status === "Disetujui"
        && !linkedDonationIds.has(item.id)
        && String(item.tanggal || "").slice(0, 7) === monthYmd
    ).forEach((item) => {
        const day = Number(String(item.tanggal).slice(8, 10)) - 1;
        if (day >= 0 && day < daysInMonth) incoming[day] += Number(item.nominal) || 0;
    });
    const max = Math.max(...incoming, ...outgoing, 1);
    const pt = (val, index) => `${((index / Math.max(1, daysInMonth - 1)) * 300).toFixed(1)},${(78 - (val / max) * 66).toFixed(1)}`;
    const inPoints = incoming.map(pt).join(" ");
    const outPoints = outgoing.map(pt).join(" ");
    const inAreaPoints = `0,78 ${inPoints} 300,78`;
    const totalIn = incoming.reduce((sum, value) => sum + value, 0);
    const totalOut = outgoing.reduce((sum, value) => sum + value, 0);
    return `<svg class="dashboard-line-chart" viewBox="0 0 300 88" role="img" aria-label="Grafik pemasukan dan pengeluaran harian bulan ini">
        <defs>
            <linearGradient id="dashInArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#0f766e" stop-opacity="0.24"></stop>
                <stop offset="100%" stop-color="#0f766e" stop-opacity="0.0"></stop>
            </linearGradient>
        </defs>
        <line x1="0" y1="12" x2="300" y2="12"></line>
        <line x1="0" y1="45" x2="300" y2="45"></line>
        <line x1="0" y1="78" x2="300" y2="78"></line>
        <polygon points="${inAreaPoints}" fill="url(#dashInArea)"></polygon>
        <polyline class="dashboard-line-in" points="${inPoints}"></polyline>
        <polyline class="dashboard-line-out" points="${outPoints}"></polyline>
    </svg>
    <div class="dashboard-chart-legend"><span><i class="dashboard-line-in-key"></i>Pemasukan ${money(totalIn)}</span><span><i class="dashboard-line-out-key"></i>Pengeluaran ${money(totalOut)}</span></div>
    <small class="dashboard-muted">Grafik per hari (Kas Masuk + Donasi Disetujui) · ${new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</small>`;
}

function computeMonthlyFinanceTotals(cash, donations, monthYmd) {
    const linkedDonationIds = new Set();
    let totalIn = 0;
    let totalOut = 0;
    cash.filter((item) => String(item.tanggal || "").slice(0, 7) === monthYmd).forEach((item) => {
        const nominal = Number(item.nominal) || 0;
        if (item.jenis === "Keluar") totalOut += nominal;
        else if (item.jenis === "Masuk") {
            totalIn += nominal;
            if (item.donasi_id) linkedDonationIds.add(item.donasi_id);
        }
    });
    donations.filter((item) =>
        item.status === "Disetujui"
        && !linkedDonationIds.has(item.id)
        && String(item.tanggal || "").slice(0, 7) === monthYmd
    ).forEach((item) => {
        totalIn += Number(item.nominal) || 0;
    });
    return { totalIn, totalOut };
}

function buildWidget(widget, data, user) {
    const TODAY = getTodayYmd();
    const MONTH = getCurrentMonthYmd();
    const WEEK_START = getWeekStartDate();
    const children = (data.children || []).filter(isChildActive);
    const employees = filterOperationalEmployees(data.employees || []);
    const cash = data.cash || [];
    const donations = data.donations || [];
    const attendance = data.attendance || [];
    const passes = data.passes || [];
    const repairs = data.repairs || [];
    const journals = data.journals || [];
    const tahfidz = data.tahfidz || [];
    const requests = data.requests || [];
    const savingsTx = data.savingsTransactions || [];
    const currentMonthCash = cash.filter((item) => String(item.tanggal || "").slice(0, 7) === MONTH);
    const currentMonthDonations = donations.filter((item) => String(item.tanggal || "").slice(0, 7) === MONTH);

    switch (widget.id) {
        case "executive": {
            const childCount = children.length;
            const employeeCount = employees.length;
            const activeRegistered = getSelectableAsrama(data.dorms || []);
            const legacyUnregistered = findUnregisteredChildDorms(children, data.dorms || []);
            const dormCount = data.errors?.dorms
                ? uniqueDormitories(children).size
                : activeRegistered.length;
            const dormLabel = data.errors?.dorms ? "Asrama terdata" : "Asrama terdaftar";
            const dormNote = !data.errors?.dorms && activeRegistered.length === 0 && legacyUnregistered.length > 0
                ? `<p class="dashboard-muted dashboard-not-configured">Belum ada asrama di Master Data. Ditemukan ${legacyUnregistered.length} nama asrama lama di Buku Induk.</p>`
                : "";
            const dormLink = (employeeIsSuperAdmin(user) || canAccessPage("asrama") || canAccessPage("anak"))
                ? `<a class="dashboard-shift-link" href="${canAccessPage("asrama") || employeeIsSuperAdmin(user) ? "#asrama" : "#anak"}" data-open-asrama-master="1"><i class="fas fa-building"></i> Kelola Master Asrama</a>`
                : "";
            return `${metric(childCount, "Anak asuh aktif")}${metric(employeeCount, "Pegawai aktif")}${metric(dormCount, dormLabel)}${dormNote}${dormLink}`;
        }
        case "shift-pengasuh": {
            const shift = getTodayShiftInfo();
            return `
                ${metric(shift.name, `${shift.code} · Hari ke-${shift.dayInShift}/10`)}
                <ul class="dashboard-list">
                    <li><strong>Jam Hadir Hari Ini</strong><small>${escapeHtml(shift.dutyHoursLabel)}</small></li>
                    <li><strong>Periode Shift</strong><small>${escapeHtml(formatShortId(shift.startYmd))} – ${escapeHtml(formatShortId(shift.endYmd))}</small></li>
                    <li><strong>Serah Terima Berikutnya</strong><small>${escapeHtml(shift.nextPengasuh)} (mulai ${escapeHtml(formatShortId(shift.nextStartYmd))})</small></li>
                </ul>
                <a class="dashboard-shift-link" href="#kegiatan"><i class="fas fa-arrow-right"></i> Buka Jadwal &amp; Laporan Shift</a>
            `;
        }
        case "finance-trend": {
            return financeTrend(currentMonthCash, currentMonthDonations, TODAY, MONTH);
        }
        case "reports":
        {
            const activeRegistered = getSelectableAsrama(data.dorms || []);
            const dormMap = activeRegistered.length
                ? new Map(activeRegistered.map((d) => [normalizeTextKey(d.nama), d.nama]))
                : uniqueDormitories(children);
            const reports = typedRecords(data, "monthly_report").filter((item) => item.date === MONTH);
            const submittedKeys = new Set(reports.map((item) => normalizeTextKey(item.name)));
            const missing = [...dormMap.entries()].filter(([key]) => !submittedKeys.has(key)).map(([, label]) => label);
            return `${metric(`${submittedKeys.size}/${dormMap.size}`, "Laporan asrama bulan ini")}${rowList([
                ...reports.map((item) => ({ title: item.name, detail: "Sudah mengirim laporan" })),
                ...missing.map((name) => ({ title: name, detail: "Belum mengirim laporan" }))
            ], "Belum ada asrama terdaftar. Daftarkan dulu di Master Asrama.")}`;
        }
        case "cash-balance": {
            const balance = cash.reduce((sum, item) => sum + (item.jenis === "Masuk" ? 1 : -1) * (Number(item.nominal) || 0), 0);
            const categories = ["Zakat", "Wakaf", "Infaq Operasional"].map((category) => {
                const amount = cash.filter((item) => item.kategori === category)
                    .reduce((sum, item) => sum + (item.jenis === "Masuk" ? 1 : -1) * (Number(item.nominal) || 0), 0);
                return metric(money(amount), category);
            }).join("");
            return `${metric(money(balance), "Saldo seluruh kas")}${categories}${unavailable("Transaksi lama tanpa kategori tidak masuk ke rincian peruntukan.")}`;
        }
        case "pending-donations": {
            const pending = donations.filter((item) => item.status === "Menunggu Verifikasi");
            return `${metric(pending.length, "Donasi menunggu")}${rowList(latest(pending, 3).map((item) => ({
                title: item.nama_donatur || "Donatur",
                detail: `${money(item.nominal)} · ${item.peruntukan || "Tanpa peruntukan"}`
            })))}`;
        }
        case "low-balance":
        {
            const targets = data.dashboardSettings.targets || {};
            const checks = [
                ["Dapur", Number(targets.kitchenMin) || 0],
                ["Listrik", Number(targets.electricityMin) || 0]
            ];
            const warnings = checks.flatMap(([category, threshold]) => {
                if (!threshold) return [{ title: `${category}: batas aman belum diatur`, detail: "" }];
                const balance = cash.filter((item) => item.kategori === category)
                    .reduce((sum, item) => sum + (item.jenis === "Masuk" ? 1 : -1) * (Number(item.nominal) || 0), 0);
                return balance < threshold
                    ? [{ title: `${category}: saldo menipis`, detail: `${money(balance)} · batas aman ${money(threshold)}` }]
                    : [];
            });
            return rowList(warnings, "Saldo dapur dan listrik berada di atas batas aman.");
        }
        case "attendance": {
            const todayRecords = attendance.filter((item) => item.tanggal === TODAY);
            if (!employeeIsSuperAdmin(user)) {
                return `${metric(todayRecords.length ? "Hadir" : "Belum", "Presensi Anda hari ini")}${todayRecords[0]?.waktu ? `<p class="dashboard-muted">Waktu presensi: ${escapeHtml(todayRecords[0].waktu)}</p>` : ""}`;
            }
            const opIds = new Set(employees.map((item) => item.id));
            const present = new Set(todayRecords.map((item) => item.pegawai_uid).filter((uid) => opIds.has(uid)));
            const percent = employees.length ? Math.round(present.size / employees.length * 100) : 0;
            const absent = employees.filter((item) => !present.has(item.id)).slice(0, 5);
            return `${metric(`${percent}%`, `${present.size} dari ${employees.length} pegawai hadir`)}${rowList(absent.map((item) => ({ title: item.nama || item.email || "Pegawai", detail: "Belum presensi hari ini" })), "Semua pegawai sudah presensi.")}`;
        }
        case "gate-pass": {
            const outside = passes.filter((item) => item.status === "Di Luar");
            const curfew = data.dashboardSettings.targets?.curfewTime || "22:00";
            const [curfewHour, curfewMinute] = curfew.split(":").map(Number);
            const currentTime = new Date();
            const curfewPassed = currentTime.getHours() * 60 + currentTime.getMinutes() >= curfewHour * 60 + curfewMinute;
            return `${metric(outside.length, curfewPassed ? "Belum kembali setelah jam malam" : "Anak masih Di Luar")}${rowList(latest(outside, 5).map((item) => ({
                title: item.nama || "Anak",
                detail: `${curfewPassed ? "PERIKSA · " : ""}${item.tujuan || "Tujuan tidak dicatat"}${dateForRecord(item) ? ` · keluar ${dateForRecord(item).toLocaleString("id-ID")}` : ""}`,
                action: statusButton(item, "Sudah Kembali", "Tandai kembali", "izin_keluar")
            })), "Tidak ada izin aktif.")}<p class="dashboard-muted">Batas jam malam disetel pukul ${escapeHtml(curfew)}.</p>`;
        }
        case "repair-queue": {
            const openRepairs = repairs.filter((item) => item.status !== "Selesai");
            const priorityRank = (urgensi) => {
                const idx = ["Darurat", "Tinggi", "Normal"].indexOf(urgensi || "Normal");
                return idx === -1 ? 2 : idx;
            };
            const orderedRepairs = [...openRepairs].sort((a, b) => {
                const diff = priorityRank(a.urgensi) - priorityRank(b.urgensi);
                if (diff !== 0) return diff;
                return (dateForRecord(b)?.getTime() || 0) - (dateForRecord(a)?.getTime() || 0);
            });
            return `${metric(openRepairs.length, "Tiket belum selesai")}${rowList(orderedRepairs.slice(0, 5).map((item) => ({
                title: item.lokasi || "Lokasi tidak dicatat",
                detail: `${item.urgensi || "Normal"} · ${item.detail || "Rincian tidak dicatat"}`,
                action: statusButton(item, "Selesai", "Tandai selesai", "tiket_perbaikan")
            })), "Tidak ada tiket terbuka.")}`;
        }
        case "urgent-requests":
        {
            const openRequests = requests.filter((item) => item.status !== "Selesai");
            return `${metric(openRequests.length, "Permintaan belum ditindaklanjuti")}${rowList(latest(openRequests, 5).map((item) => ({
                title: `${item.nama || "Anak"} · ${item.pesan ? "Ruang Cerita" : "Kotak Harapan"}`,
                detail: item.pesan || item.barang || "",
                action: statusButton(item, "Selesai", "Tandai ditindaklanjuti", item._collection)
            })), "Belum ada permintaan.")}`;
        }
        case "conduct": {
            const weekRecords = journals.filter((item) => {
                const date = dateForRecord(item);
                return date && date >= WEEK_START;
            });
            const grouped = new Map();
            weekRecords.forEach((item) => {
                const entry = grouped.get(item.nama_santri) || { good: 0, violations: 0 };
                if (item.jenis === "Kebaikan") entry.good++;
                if (item.jenis === "Pelanggaran") entry.violations++;
                grouped.set(item.nama_santri, entry);
            });
            const top = [...grouped.entries()].sort((a, b) => b[1].good - a[1].good).slice(0, 3)
                .map(([name, counts]) => ({ title: name || "Anak", detail: `${counts.good} kebaikan · ${counts.violations} pelanggaran` }));
            const violations = [...grouped.entries()].sort((a, b) => b[1].violations - a[1].violations).slice(0, 3)
                .map(([name, counts]) => ({ title: name || "Anak", detail: `${counts.violations} pelanggaran · ${counts.good} kebaikan` }));
            return `<strong>Prestasi adab</strong>${rowList(top, "Belum ada catatan kebaikan minggu ini.")}<strong>Pelanggaran terbanyak</strong>${rowList(violations, "Belum ada catatan pelanggaran minggu ini.")}${unavailable("Poin angka belum tersedia; urutan dihitung dari jumlah catatan.")}`;
        }
        case "medication-duty": {
            const health = journals.filter((item) => item.jenis === "Kesehatan");
            const medicine = typedRecords(data, "medication");
            const duty = typedRecords(data, "duty");
            return `${rowList([
                ...latest(medicine, 4).map((item) => ({
                    title: `${item.name} · ${item.title}`,
                    detail: `${item.details || ""}${item.date ? ` · ${new Date(item.date).toLocaleString("id-ID")}` : ""}`
                })),
                ...latest(duty, 4).map((item) => ({
                    title: `Piket: ${item.name} · ${item.title}`,
                    detail: `${item.details || ""}${item.date ? ` · ${new Date(item.date).toLocaleString("id-ID")}` : ""}`
                })),
                ...latest(health, 2).map((item) => ({
                title: item.nama_santri || "Anak",
                detail: item.deskripsi || "Catatan kesehatan"
                }))
            ], "Belum ada jadwal obat, piket, atau catatan kesehatan.")}`;
        }
        case "halaqah-target": {
            const submitted = new Set(tahfidz.filter((item) => String(item.tanggal || "").slice(0, 10) === TODAY).map((item) => item.nama_santri));
            const target = Number(data.dashboardSettings.targets?.dailySetoran) || data.childCount || children.length;
            return `${metric(target ? `${Math.min(100, Math.round(submitted.size / target * 100))}%` : "0%", `${submitted.size} dari ${target} target setoran`)}<progress max="100" value="${target ? Math.min(100, submitted.size / target * 100) : 0}"></progress>`;
        }
        case "maqbul-radar": {
            const sorted = [...tahfidz].sort((a, b) =>
                (dateOf(b.tanggal)?.getTime() || 0) - (dateOf(a.tanggal)?.getTime() || 0));
            const byChild = new Map();
            sorted.forEach((item) => {
                if (!item.nama_santri || byChild.has(item.nama_santri)) return;
                byChild.set(item.nama_santri, sorted.filter((record) => record.nama_santri === item.nama_santri).slice(0, 4));
            });
            const repeated = [...byChild.entries()].filter(([, records]) =>
                records.length >= 4 && records.every((record) => record.nilai === "Maqbul"))
                .map(([name]) => ({ title: name, detail: "4 setoran terakhir bernilai Maqbul" }));
            return rowList(repeated, "Belum ada santri dengan 4 nilai Maqbul berturut-turut.");
        }
        case "tasmi": {
            const targets = typedRecords(data, "tasmi_target").filter((item) => item.status !== "Selesai").map((item) => ({
                title: `${item.name} · ${item.title}`,
                detail: `Target ${item.date || "belum dijadwalkan"} · ${item.details || "Target Tasmi'"}`,
                action: statusButton(item, "Selesai", "Tandai tercapai")
            }));
            const entries = latest(tahfidz.filter((item) =>
                /tasmi|ujian|kenaikan juz/i.test(`${item.jenis || ""} ${item.catatan || ""}`)), 5);
            return rowList([...targets, ...entries.map((item) => ({
                title: item.nama_santri || "Santri",
                detail: `${item.jenis || "Setoran"} · ${item.surah || ""} · ${item.nilai || ""}`
            }))], "Belum ada target atau setoran bertanda Tasmi'/ujian.");
        }
        case "fundraising": {
            const target = Number(data.dashboardSettings?.targets?.donationTarget) || 0;
            const { totalIn: total } = computeMonthlyFinanceTotals(currentMonthCash, currentMonthDonations, MONTH);
            return target
                ? `${metric(`${Math.min(100, Math.round(total / target * 100))}%`, `${money(total)} dari ${money(target)}`)}<progress max="100" value="${Math.min(100, total / target * 100)}"></progress><small class="dashboard-muted">Total kas masuk + donasi disetujui bulan ini.</small>`
                : `${metric(money(total), "Pemasukan & donasi bulan ini")}${unavailable("Target bulanan belum diatur oleh Super Admin.")}`;
        }
        case "donor-followup": {
            const latestByDonor = new Map();
            donations.filter((item) => item.status === "Disetujui").forEach((item) => {
                const name = item.nama_donatur?.trim();
                const date = dateForRecord(item);
                if (!name || !date) return;
                const previous = latestByDonor.get(name);
                if (!previous || previous.date < date) latestByDonor.set(name, { date, phone: item.no_wa });
            });
            const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
            const inactive = [...latestByDonor.entries()].filter(([, value]) => value.date.getTime() < cutoff)
                .map(([name, value]) => ({ title: name, detail: `Donasi terakhir ${value.date.toLocaleDateString("id-ID")}${value.phone ? ` · ${value.phone}` : ""}` }));
            return rowList(inactive.slice(0, 5), "Tidak ada donatur yang tercatat pasif lebih dari 3 bulan.") + unavailable("Hanya donasi website yang tercatat di sistem yang dapat dihitung.");
        }
        case "zakat-anniversary":
            return rowList(latest(typedRecords(data, "zakat_haul"), 5).map((item) => ({
                title: item.name,
                detail: `${item.date || "Tanggal belum diatur"}${item.details ? ` · ${item.details}` : ""}`
            })), "Belum ada jadwal haul zakat.");
        case "daily-menu":
            return rowList(typedRecords(data, "daily_menu").filter((item) => item.date === TODAY).map((item) => ({
                title: item.title,
                detail: `${Number(item.amount) || 0} porsi`
            })), "Menu hari ini belum dicatat.");
        case "allergies": {
            const allergies = children.filter((item) => /alergi/i.test(item.riwayat_medis || ""));
            return rowList(allergies.map((item) => ({
                title: item.nama || "Anak",
                detail: item.riwayat_medis
            })), "Tidak ada catatan alergi pada riwayat medis anak.");
        }
        case "food-stock":
        {
            const stockByItem = new Map();
            [...typedRecords(data, "food_stock")].sort((a, b) =>
                (dateOf(a.created_at)?.getTime() || 0) - (dateOf(b.created_at)?.getTime() || 0)
            ).forEach((item) => stockByItem.set(item.name.toLowerCase(), item));
            const stock = [...stockByItem.values()];
            const low = stock.filter((item) => Number(item.amount) <= Number(item.threshold));
            return `${metric(low.length, "Bahan mencapai batas minimum")}${rowList(low.map((item) => ({
                title: item.name,
                detail: `${item.amount} ${item.category || ""} · minimum ${item.threshold}`
            })), stock.length ? "Semua stok berada di atas batas minimum." : "Belum ada data stok.")}`;
        }
        case "asset-maintenance":
            return rowList(latest(typedRecords(data, "asset_maintenance").filter((item) => item.status !== "Selesai"), 5).map((item) => ({
                title: `${item.name} · ${item.title}`,
                detail: `${item.date || "Belum dijadwalkan"} · ${item.details || "Perawatan rutin"}`,
                action: statusButton(item, "Selesai", "Tandai selesai")
            })), "Belum ada jadwal perawatan aset.");
        case "visitors":
        {
            const visitors = typedRecords(data, "visitor").filter((item) => item.status === "active");
            return `${metric(visitors.length, "Tamu aktif")}${rowList(latest(visitors, 5).map((item) => ({
                title: item.name,
                detail: `Bertemu ${item.title} · ${item.details || ""}`,
                action: statusButton(item, "returned", "Tandai keluar")
            })), "Tidak ada tamu aktif.")}`;
        }
        case "courier-log":
        {
            const parcels = typedRecords(data, "courier").filter((item) => item.status === "waiting");
            return `${metric(parcels.length, "Paket menunggu diambil")}${rowList(latest(parcels, 5).map((item) => ({
                title: `${item.title} · ${item.name}`,
                detail: item.details || "Kurir",
                action: statusButton(item, "received", "Tandai diambil")
            })), "Tidak ada paket yang menunggu.")}`;
        }
        case "memorization-tree": {
            const ownRecords = tahfidz.filter((item) => item.nama_santri === user.nama);
            const weekCount = ownRecords.filter((item) => {
                const date = dateForRecord(item);
                return date && date >= WEEK_START;
            }).length;
            return `${metric(weekCount, "Setoran minggu ini")}<div class="dashboard-tree" aria-label="${weekCount} daun pada pohon hafalan">${Array.from({ length: Math.min(20, weekCount) }, () => '<i class="fas fa-leaf"></i>').join("") || '<span>Setoran baru akan menumbuhkan daun pertama.</span>'}</div>`;
        }
        case "savings":
        {
            const realBalanceByName = new Map();
            savingsTx.forEach((tx) => {
                const key = normalizeTextKey(tx.nama_anak);
                if (!key) return;
                const entry = realBalanceByName.get(key) || { name: tx.nama_anak, balance: 0 };
                entry.balance += tx.jenis === "masuk" ? (Number(tx.nominal) || 0) : -(Number(tx.nominal) || 0);
                realBalanceByName.set(key, entry);
            });
            const goals = new Map();
            [...typedRecords(data, "savings")].sort((a, b) =>
                (dateOf(a.created_at)?.getTime() || 0) - (dateOf(b.created_at)?.getTime() || 0)
            ).forEach((item) => goals.set(`${normalizeTextKey(item.name)}|${item.title}`, item));
            const rows = [...goals.values()].map((item) => {
                const target = Number(item.amount) || 0;
                const liveEntry = realBalanceByName.get(normalizeTextKey(item.name));
                const saved = liveEntry ? liveEntry.balance : (Number(item.threshold) || 0);
                const percent = target ? Math.min(100, Math.max(0, Math.round(saved / target * 100))) : 0;
                return {
                    title: `${item.name} · ${item.title} (${percent}%)`,
                    detail: `${money(saved)} dari ${money(target)}${liveEntry ? " (tersinkron kas tabungan)" : ""}`
                };
            });
            if (!rows.length && realBalanceByName.size) {
                const liveRows = [...realBalanceByName.values()]
                    .sort((a, b) => b.balance - a.balance)
                    .slice(0, 6)
                    .map((entry) => ({
                        title: entry.name,
                        detail: `Saldo riil: ${money(entry.balance)}`
                    }));
                const totalAll = [...realBalanceByName.values()].reduce((s, e) => s + e.balance, 0);
                return `${metric(money(totalAll), "Total tabungan anak")}${rowList(liveRows)}`;
            }
            return rowList(rows, "Belum ada target atau transaksi tabungan anak.");
        }
        default:
            return unavailable("Widget belum tersedia.");
    }
}

async function loadCollection(collectionName, canRead, user, ownAttendance = false) {
    if (!canRead) return [];
    const reference = collection(db, collectionName);
    const source = ownAttendance
        ? query(reference, where("pegawai_uid", "==", user.uid))
        : reference;
    const snapshot = await getDocs(source);
    return snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadDashboardData(type, user, ownOnly = false) {
    const constraints = [where("type", "==", type)];
    if (ownOnly) constraints.push(where("name", "==", user.nama || ""));
    constraints.push(limit(300));
    const snapshot = await getDocs(query(collection(db, "dashboard_data"), ...constraints));
    return snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

function renderSettingsPanel(root, roles, selectedRole, selectedWidgets, configuredRoles, widgetSettings) {
    const panel = document.createElement("section");
    panel.className = "card dashboard-settings";
    panel.innerHTML = `
        <div class="dashboard-settings-heading">
            <div><p class="dashboard-eyebrow">PENGATURAN SUPER ADMIN</p><h3>Widget per jabatan</h3>
                <p class="dashboard-muted">Centang widget yang ingin ditampilkan untuk setiap jabatan. Akses data tetap mengikuti hak akses menu.</p></div>
            <i class="fas fa-sliders"></i>
        </div>
        <label class="dashboard-role-picker">Jabatan
            <select id="dashboard-role-picker"></select>
        </label>
        <div class="dashboard-target-grid">
            <label>Target donasi bulanan (Rp)<input id="dashboard-target-donation" type="number" min="0"></label>
            <label>Batas aman dana dapur (Rp)<input id="dashboard-target-kitchen" type="number" min="0"></label>
            <label>Batas aman dana listrik (Rp)<input id="dashboard-target-electricity" type="number" min="0"></label>
            <label>Target setoran harian<input id="dashboard-target-halaqah" type="number" min="0"></label>
            <label>Batas jam malam<input id="dashboard-target-curfew" type="time"></label>
        </div>
        <div id="dashboard-widget-options" class="dashboard-widget-options"></div>
        <button id="dashboard-save-widgets" class="btn-primary" type="button">Simpan Tampilan</button>
    `;
    root.appendChild(panel);
    const select = panel.querySelector("#dashboard-role-picker");
    const targets = widgetSettings.targets || {};
    panel.querySelector("#dashboard-target-donation").value = targets.donationTarget || "";
    panel.querySelector("#dashboard-target-kitchen").value = targets.kitchenMin || "";
    panel.querySelector("#dashboard-target-electricity").value = targets.electricityMin || "";
    panel.querySelector("#dashboard-target-halaqah").value = targets.dailySetoran || "";
    panel.querySelector("#dashboard-target-curfew").value = targets.curfewTime || "22:00";
    roles.forEach((role) => {
        const option = document.createElement("option");
        option.value = role;
        option.textContent = role;
        option.selected = role === selectedRole;
        select.appendChild(option);
    });

    let activeSelection = { ...selectedWidgets };
    const options = panel.querySelector("#dashboard-widget-options");
    const renderOptions = (role) => {
        options.replaceChildren();
        WIDGETS.forEach((widget) => {
            const label = document.createElement("label");
            const canUseWidget = roleCanUseWidget(role, widget, configuredRoles);
            label.className = `dashboard-widget-option${canUseWidget ? "" : " is-access-limited"}`;
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.value = widget.id;
            checkbox.checked = (activeSelection[role] || []).includes(widget.id);
            checkbox.disabled = !canUseWidget;
            checkbox.addEventListener("change", () => {
                const selected = new Set(activeSelection[role] || []);
                checkbox.checked ? selected.add(widget.id) : selected.delete(widget.id);
                activeSelection[role] = [...selected];
            });
            const text = document.createElement("span");
            text.innerHTML = `<strong>${escapeHtml(widget.title)}</strong><small>${escapeHtml(widget.description)}</small>${canUseWidget ? "" : '<small>Perlu hak akses ke menu terkait.</small>'}`;
            label.append(checkbox, text);
            options.appendChild(label);
        });
    };
    select.addEventListener("change", () => renderOptions(select.value));
    renderOptions(selectedRole);
    panel.querySelector("#dashboard-save-widgets").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const chosen = [...options.querySelectorAll("input:checked")].map((checkbox) => checkbox.value);
            activeSelection[select.value] = chosen;
            const targetValues = {
                donationTarget: Number(panel.querySelector("#dashboard-target-donation").value) || 0,
                kitchenMin: Number(panel.querySelector("#dashboard-target-kitchen").value) || 0,
                electricityMin: Number(panel.querySelector("#dashboard-target-electricity").value) || 0,
                dailySetoran: Number(panel.querySelector("#dashboard-target-halaqah").value) || 0,
                curfewTime: panel.querySelector("#dashboard-target-curfew").value || "22:00"
            };
            await setDoc(doc(db, "pengaturan", "dashboard_widgets"), {
                roles: activeSelection,
                targets: targetValues,
                updated_by: auth.currentUser.uid,
                updated_at: serverTimestamp()
            }, { merge: true });
            tampilkanNotifikasi("Pengaturan widget dasbor berhasil disimpan.", "success");
            await initDashboard();
        } catch (error) {
            console.error("Gagal menyimpan pengaturan widget dasbor:", error);
            tampilkanNotifikasi("Gagal menyimpan pengaturan widget. Periksa izin Firestore.", "error");
        } finally {
            button.disabled = false;
        }
    });
}

function renderDataEntryPanel(root, forms, employee, dashboardDataMap = {}, masterDorms = [], children = []) {
    if (!forms.length) return;
    const isSuperAdmin = employeeIsSuperAdmin(employee);
    const panel = document.createElement("section");
    panel.className = "card dashboard-data-entry";
    const dormSuggestions = getSelectableAsrama(masterDorms);
    const fallbackDorms = dormSuggestions.length ? dormSuggestions.map((d) => d.nama) : [...uniqueDormitories(children).values()];
    panel.innerHTML = `
        <div class="dashboard-settings-heading">
            <div><p class="dashboard-eyebrow">DATA WIDGET</p><h3>Catat &amp; kelola data operasional</h3>
                <p class="dashboard-muted">Data yang disimpan akan dipakai untuk memperbarui widget sesuai hak akses jabatan.</p></div>
            <i class="fas fa-clipboard-list"></i>
        </div>
        <label class="dashboard-role-picker">Jenis data
            <select id="dashboard-data-type"></select>
        </label>
        <form id="dashboard-data-form" class="dashboard-data-form"></form>
        <datalist id="dash-master-asrama-options">${fallbackDorms.map((n) => `<option value="${escapeHtml(n)}"></option>`).join("")}</datalist>
        <button id="dashboard-save-data" class="btn-primary" type="submit" form="dashboard-data-form">Simpan Data</button>
        <div id="dashboard-records-list" class="dashboard-records-list"></div>
    `;
    root.appendChild(panel);
    const select = panel.querySelector("#dashboard-data-type");
    const form = panel.querySelector("#dashboard-data-form");
    const recordsContainer = panel.querySelector("#dashboard-records-list");
    forms.forEach((definition) => {
        const option = document.createElement("option");
        option.value = definition.type;
        option.textContent = definition.label;
        select.appendChild(option);
    });
    pasangImporEkspor({
        root: panel,
        collectionName: "dashboard_data",
        fields: ["type", "name", "title", "category", "date", "amount", "threshold", "details", "status"],
        required: ["type", "status"],
        numberFields: ["amount", "threshold"],
        dateFields: ["date"],
        serverTimestampFields: ["created_at"],
        omitEmptyOptionalFields: true,
        fileName: "data-widget-dasbor",
        label: "Data widget dasbor",
        queryBuilder: () => {
            const constraints = [where("type", "==", select.value)];
            if (select.value === "savings" && employee?.nama && !isSuperAdmin && !canAccessPage("keuangan")) {
                constraints.push(where("name", "==", employee.nama));
            }
            return query(collection(db, "dashboard_data"), ...constraints);
        },
        validateRecord: (record, index) => {
            if (record.type !== select.value) {
                throw new Error(`Jenis data pada baris ${index + 1} berbeda dengan pilihan formulir.`);
            }
            if (record.type === "savings" && !isSuperAdmin && !canAccessPage("keuangan") && record.name !== employee?.nama) {
                throw new Error(`Data tabungan baris ${index + 1} hanya dapat diimpor untuk nama Anda sendiri.`);
            }
        }
    });

    const renderExistingRecords = () => {
        const currentType = select.value;
        const definition = forms.find((item) => item.type === currentType);
        const list = latest(dashboardDataMap[currentType] || [], 12);
        if (!list.length) {
            recordsContainer.innerHTML = `<h4>Data tersimpan (${escapeHtml(definition?.label || currentType)})</h4><p class="dashboard-muted">Belum ada catatan untuk jenis data ini.</p>`;
            return;
        }
        recordsContainer.innerHTML = `
            <h4>Data tersimpan (${escapeHtml(definition?.label || currentType)} · ${list.length} terbaru)</h4>
            ${list.map((item) => {
                const heading = [item.name, item.title].filter(Boolean).join(" · ") || definition?.label || "Catatan";
                const meta = [
                    item.date,
                    item.amount !== undefined ? `${item.amount}${item.category ? ` ${item.category}` : ""}` : "",
                    item.status ? `Status: ${item.status}` : "",
                    item.details
                ].filter(Boolean).join(" · ");
                return `
                    <div class="dashboard-record-row">
                        <div>
                            <strong>${escapeHtml(heading)}</strong>
                            ${meta ? `<small>${escapeHtml(meta)}</small>` : ""}
                        </div>
                        ${isSuperAdmin ? `<button type="button" class="btn-icon text-danger" data-delete-dash-record="${escapeHtml(item.id)}" title="Hapus data"><i class="fas fa-trash"></i></button>` : ""}
                    </div>
                `;
            }).join("")}
        `;
        recordsContainer.querySelectorAll("[data-delete-dash-record]").forEach((btn) => {
            btn.addEventListener("click", async () => {
                if (!confirm("Hapus catatan operasional ini?")) return;
                btn.disabled = true;
                try {
                    await deleteDoc(doc(db, "dashboard_data", btn.dataset.deleteDashRecord));
                    tampilkanNotifikasi("Catatan operasional dihapus.", "success");
                    await initDashboard();
                } catch (error) {
                    console.error("Gagal menghapus catatan operasional:", error);
                    tampilkanNotifikasi("Gagal menghapus data. Periksa hak akses Firestore.", "error");
                    btn.disabled = false;
                }
            });
        });
    };

    const renderFields = () => {
        const definition = forms.find((item) => item.type === select.value);
        form.replaceChildren();
        definition.fields.forEach((field) => {
            const wrapper = document.createElement("label");
            wrapper.className = "dashboard-data-field";
            wrapper.textContent = field.label;
            const input = field.type === "textarea"
                ? document.createElement("textarea")
                : document.createElement("input");
            input.name = field.key;
            if (field.type !== "textarea") input.type = field.type;
            if (definition.type === "monthly_report" && field.key === "name") {
                input.setAttribute("list", "dash-master-asrama-options");
            }
            input.required = Boolean(field.required);
            if (field.min !== undefined) input.min = String(field.min);
            wrapper.appendChild(input);
            form.appendChild(wrapper);
        });
        renderExistingRecords();
    };
    select.addEventListener("change", renderFields);
    renderFields();
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = panel.querySelector("#dashboard-save-data");
        button.disabled = true;
        try {
            const definition = forms.find((item) => item.type === select.value);
            const record = {
                type: definition.type,
                created_by: auth.currentUser.uid,
                created_at: serverTimestamp(),
                status: {
                    monthly_report: "submitted",
                    medication: "scheduled",
                    duty: "scheduled",
                    daily_menu: "planned",
                    food_stock: "stocked",
                    asset_maintenance: "scheduled",
                    visitor: "active",
                    courier: "waiting",
                    savings: "active",
                    zakat_haul: "scheduled",
                    tasmi_target: "planned"
                }[definition.type]
            };
            definition.fields.forEach((field) => {
                const input = form.elements.namedItem(field.key);
                if (field.type === "number") {
                    record[field.key] = input.value === "" ? 0 : Number(input.value);
                } else {
                    record[field.key] = input.value.trim();
                }
            });
            await addDoc(collection(db, "dashboard_data"), record);
            tampilkanNotifikasi("Data widget berhasil disimpan.", "success");
            form.reset();
            await initDashboard();
        } catch (error) {
            console.error("Gagal menyimpan data widget:", error);
            tampilkanNotifikasi("Gagal menyimpan data widget. Periksa Rules Firestore dan hak akses Anda.", "error");
        } finally {
            button.disabled = false;
        }
    });
}

export async function initDashboard() {
    const dashboardView = document.getElementById("view-dashboard");
    const user = auth.currentUser;
    if (!dashboardView || !user || dashboardRefreshInFlight) return;
    dashboardRefreshInFlight = true;
    dashboardView.innerHTML = `
        <div class="dashboard-heading">
            <div><p class="dashboard-eyebrow">RINGKASAN YAYASAN</p><h2>Dasbor Utama</h2>
                <p class="dashboard-muted">Pantauan operasional sesuai jabatan dan hak akses Anda.</p></div>
            <div class="dashboard-header-actions">
                <span class="dashboard-today">${new Date().toLocaleDateString("id-ID", { dateStyle: "full" })}</span>
                <button type="button" id="dashboard-refresh-btn" class="dashboard-refresh-btn"><i class="fas fa-rotate-right"></i> Segarkan</button>
            </div>
        </div>
        <div id="dashboard-subtabs" class="subtabs hidden" role="tablist">
            <button type="button" class="subtab-btn is-active" data-subtab-target="dash-overview" role="tab"><i class="fas fa-grip"></i> Ringkasan</button>
            <button type="button" class="subtab-btn hidden" id="dash-tab-btn-data" data-subtab-target="dash-data" role="tab"><i class="fas fa-clipboard-list"></i> Data Operasional</button>
            <button type="button" class="subtab-btn hidden" id="dash-tab-btn-settings" data-subtab-target="dash-settings" role="tab"><i class="fas fa-sliders"></i> Atur Widget</button>
        </div>
        <div data-subtab-panel="dash-overview">
            <div id="dashboard-grid" class="dashboard-grid"><div class="card dashboard-empty">Memuat widget...</div></div>
        </div>
        <div data-subtab-panel="dash-data" id="dashboard-data-slot" class="hidden"></div>
        <div data-subtab-panel="dash-settings" id="dashboard-settings-slot" class="hidden"></div>
    `;
    dashboardView.querySelector("#dashboard-refresh-btn")?.addEventListener("click", () => {
        initDashboard();
    });
    const grid = dashboardView.querySelector("#dashboard-grid");
    const dataSlot = dashboardView.querySelector("#dashboard-data-slot");
    const settingsSlot = dashboardView.querySelector("#dashboard-settings-slot");
    const subtabsBar = dashboardView.querySelector("#dashboard-subtabs");

    try {
        const [employeeSnapshot, widgetSettingsSnapshot, accessSettingsSnapshot] = await Promise.all([
            getDoc(doc(db, "pegawai", user.uid)),
            getDoc(doc(db, "pengaturan", "dashboard_widgets")),
            getDoc(doc(db, "pengaturan", "otoritas"))
        ]);
        if (!employeeSnapshot.exists()) throw new Error("Profil pegawai tidak ditemukan.");
        const employee = { id: user.uid, ...employeeSnapshot.data() };
        const assignedRoles = employeeRoles(employee);
        const isSuperAdmin = employeeIsSuperAdmin(employee);
        const configuredRoles = accessSettingsSnapshot.exists()
            ? accessSettingsSnapshot.data().roles || {}
            : {};
        const roleNames = [...new Set([...DEFAULT_ROLES, ...Object.keys(configuredRoles)])];
        const storedRoles = widgetSettingsSnapshot.exists()
            ? widgetSettingsSnapshot.data().roles || {}
            : {};
        const widgetSettings = widgetSettingsSnapshot.exists() ? widgetSettingsSnapshot.data() : {};

        const allowedWidgets = WIDGETS.filter((widget) =>
            isSuperAdmin || roleCanUseWidget(assignedRoles, widget, configuredRoles)
                && widget.pages.every(canAccessPage));
        const superAdminWidgetList = Array.isArray(storedRoles["Super Admin"])
            ? storedRoles["Super Admin"]
            : WIDGETS.filter((w) => !SUPER_ADMIN_DEFAULT_HIDDEN.has(w.id)).map((w) => w.id);
        const visibleWidgets = allowedWidgets.filter((widget) => isSuperAdmin
            ? superAdminWidgetList.includes(widget.id)
            : assignedRoles.some((role) => roleCanUseWidget(role, widget, configuredRoles)
                && (Array.isArray(storedRoles[role])
                    ? storedRoles[role].includes(widget.id)
                    : widget.pages.every(canAccessPage))));

        if (isSuperAdmin) {
            const selectedByRole = { ...storedRoles };
            roleNames.forEach((role) => {
                if (!Array.isArray(selectedByRole[role])) {
                    selectedByRole[role] = role === "Super Admin"
                        ? [...superAdminWidgetList]
                        : WIDGETS.filter((widget) =>
                            roleCanUseWidget(role, widget, configuredRoles)
                        ).map((widget) => widget.id);
                }
            });
            renderSettingsPanel(settingsSlot, roleNames, employee.role, selectedByRole, configuredRoles, widgetSettings);
            dashboardView.querySelector("#dash-tab-btn-settings")?.classList.remove("hidden");
            subtabsBar?.classList.remove("hidden");
        }

        if (!visibleWidgets.length) {
            grid.innerHTML = `<div class="card dashboard-empty">Belum ada widget yang diaktifkan untuk jabatan Anda. ${isSuperAdmin ? "Buka tab Atur Widget untuk menampilkan widget." : "Hubungi Super Admin."}</div>`;
            wireSubTabs(dashboardView, { defaultTab: activeDashboardTab });
            dashboardView.querySelectorAll("[data-subtab-target]").forEach((btn) => {
                btn.addEventListener("click", () => { activeDashboardTab = btn.dataset.subtabTarget; });
            });
            return;
        }

        const pages = new Set(visibleWidgets.flatMap((widget) => widget.pages));
        const can = (page) => isSuperAdmin || (pages.has(page) && canAccessPage(page));
        const data = {
            dashboardSettings: widgetSettings,
            dashboardData: {},
            children: [],
            dorms: [],
            employees: [],
            cash: [],
            donations: [],
            attendance: [],
            passes: [],
            repairs: [],
            journals: [],
            tahfidz: [],
            requests: [],
            savingsTransactions: []
        };
        const jobs = [];
        const load = (key, collectionName, allowed, ownAttendance = false) => {
            if (!allowed) return;
            jobs.push(loadCollection(collectionName, true, user, ownAttendance)
                .then((records) => { data[key] = records; })
                .catch((error) => { data.errors = { ...data.errors, [key]: error }; }));
        };
        load("children", "anak", can("anak") || can("asrama") || can("tahfidz"));
        load("dorms", "asrama", can("anak") || can("asrama") || can("sdm") || isSuperAdmin);
        load("employees", "pegawai", can("sdm") || isSuperAdmin);
        load("cash", "arus_kas", can("keuangan"));
        load("donations", "donasi_masuk", can("keuangan"));
        load("attendance", "presensi_pegawai", can("presensi"), !isSuperAdmin);
        load("passes", "izin_keluar", can("mikro"));
        load("repairs", "tiket_perbaikan", can("mikro"));
        load("journals", "jurnal_asrama", can("asrama"));
        load("tahfidz", "tahfidz", can("tahfidz"));
        if (visibleWidgets.some((widget) => widget.id === "savings") && can("keuangan")) {
            load("savingsTransactions", "tabungan_transaksi", true);
        }
        if (assignedRoles.includes("Anak Asuh") && visibleWidgets.some((widget) => widget.id === "memorization-tree")) {
            jobs.push(getDocs(query(
                collection(db, "tahfidz"),
                where("nama_santri", "==", employee.nama || ""),
                limit(300)
            )).then((snapshot) => {
                data.tahfidz = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
            }).catch((error) => { data.errors = { ...data.errors, tahfidz: error }; }));
        }
        if (can("asrama")) {
            jobs.push(Promise.all([
                loadCollection("ruang_curhat", true, user),
                loadCollection("kotak_harapan", true, user)
            ]).then(([stories, hopes]) => {
                data.requests = [
                    ...stories.map((item) => ({ ...item, _collection: "ruang_curhat" })),
                    ...hopes.map((item) => ({ ...item, _collection: "kotak_harapan" }))
                ];
            })
                .catch((error) => { data.errors = { ...data.errors, requests: error }; }));
        }
        const enabledForms = DASHBOARD_DATA_FORMS.filter((definition) =>
            visibleWidgets.some((widget) => widget.id === definition.widget)
            && (isSuperAdmin || canAccessPage(definition.page)));
        const enabledTypes = [...new Set(enabledForms.map((definition) => definition.type))];
        enabledTypes.forEach((type) => {
            const ownOnly = type === "savings" && !isSuperAdmin && !canAccessPage("keuangan");
            jobs.push(loadDashboardData(type, employee, ownOnly)
                .then((records) => { data.dashboardData[type] = records; })
                .catch((error) => { data.errors = { ...data.errors, [`dashboard_data:${type}`]: error }; }));
        });
        await Promise.all(jobs);

        grid.replaceChildren();
        const pageSources = {
            anak: ["children"],
            sdm: ["employees"],
            keuangan: ["cash", "donations"],
            presensi: ["attendance"],
            mikro: ["passes", "repairs"],
            asrama: ["journals", "requests"],
            tahfidz: ["tahfidz"],
            "portal-anak": ["tahfidz"]
        };
        const featuredIds = new Set(["executive", "finance-trend", "shift-pengasuh"]);
        const wideIds = new Set(["finance-trend", "executive", "cash-balance", "conduct", "savings"]);
        const toneMap = {
            executive: "is-emerald",
            "shift-pengasuh": "is-gold",
            "finance-trend": "is-emerald",
            "cash-balance": "is-gold",
            "pending-donations": "is-amber",
            "low-balance": "is-rose",
            attendance: "is-sky",
            "gate-pass": "is-amber",
            "repair-queue": "is-rose",
            "urgent-requests": "is-rose",
            conduct: "is-emerald",
            "medication-duty": "is-sky",
            "halaqah-target": "is-emerald",
            "maqbul-radar": "is-rose",
            tasmi: "is-gold",
            fundraising: "is-gold",
            "donor-followup": "is-amber",
            "zakat-anniversary": "is-gold",
            "daily-menu": "is-amber",
            allergies: "is-rose",
            "food-stock": "is-amber",
            "asset-maintenance": "is-sky",
            visitors: "is-sky",
            "courier-log": "is-slate",
            "memorization-tree": "is-emerald",
            savings: "is-gold",
            reports: "is-sky"
        };
        visibleWidgets.forEach((widget) => {
            const card = document.createElement("article");
            const extraClasses = [
                "card",
                "dashboard-widget",
                `widget-${widget.id}`,
                featuredIds.has(widget.id) ? "is-featured" : "",
                wideIds.has(widget.id) ? "is-wide" : ""
            ].filter(Boolean).join(" ");
            card.className = extraClasses;
            const failedSource = widget.pages.find((page) =>
                (pageSources[page] || []).some((source) => data.errors?.[source]));
            const failedForm = enabledForms.find((definition) =>
                definition.widget === widget.id && data.errors?.[`dashboard_data:${definition.type}`]);
            const content = failedSource
                ? unavailable(`Gagal memuat data. Pastikan hak akses ${PAGE_LABELS[failedSource]} sudah diterapkan.`)
                : failedForm
                    ? unavailable("Gagal memuat data widget. Periksa Rules Firestore untuk dashboard_data.")
                    : buildWidget(widget, data, employee);
            const tone = toneMap[widget.id] || "is-emerald";
            card.innerHTML = `<div class="dashboard-widget-heading"><div><h3>${escapeHtml(widget.title)}</h3><p>${escapeHtml(widget.description)}</p></div><span class="widget-icon-pill ${tone}"><i class="fas ${escapeHtml(widget.icon || "fa-chart-simple")}"></i></span></div><div class="dashboard-widget-content">${content}</div>`;
            card.querySelectorAll("[data-open-asrama-master]").forEach((link) => {
                link.addEventListener("click", () => {
                    window.sessionStorage.setItem("portal_open_asrama_master", "1");
                });
            });
            card.querySelectorAll("[data-dashboard-id]").forEach((button) => {
                button.addEventListener("click", async () => {
                    button.disabled = true;
                    try {
                        await updateDoc(doc(db, button.dataset.dashboardCollection, button.dataset.dashboardId), {
                            status: button.dataset.dashboardStatus,
                            updated_by: user.uid
                        });
                        tampilkanNotifikasi("Status berhasil diperbarui.", "success");
                        await initDashboard();
                    } catch (error) {
                        console.error("Gagal memperbarui status data dasbor:", error);
                        tampilkanNotifikasi("Gagal memperbarui status. Periksa izin Firestore.", "error");
                        button.disabled = false;
                    }
                });
            });
            grid.appendChild(card);
        });
        renderDataEntryPanel(dataSlot, enabledForms, employee, data.dashboardData, data.dorms, data.children);
        if (enabledForms.length) {
            dashboardView.querySelector("#dash-tab-btn-data")?.classList.remove("hidden");
            subtabsBar?.classList.remove("hidden");
        }
        const safeTab = (activeDashboardTab === "dash-data" && !enabledForms.length)
            || (activeDashboardTab === "dash-settings" && !isSuperAdmin)
            ? "dash-overview"
            : activeDashboardTab;
        wireSubTabs(dashboardView, { defaultTab: safeTab });
        dashboardView.querySelectorAll("[data-subtab-target]").forEach((btn) => {
            btn.addEventListener("click", () => { activeDashboardTab = btn.dataset.subtabTarget; });
        });
    } catch (error) {
        console.error("Gagal memuat dasbor:", error);
        grid.innerHTML = `<div class="card dashboard-empty">Dasbor gagal dimuat. Periksa koneksi dan izin akses Firebase.</div>`;
        tampilkanNotifikasi("Gagal memuat dasbor pegawai.", "error");
    } finally {
        dashboardRefreshInFlight = false;
    }
}
