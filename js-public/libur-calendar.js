// js-public/libur-calendar.js
// Shared Notion-style Calendar, Timeline (Gantt), and Google Calendar Sync module
// Used by both libur-asrama.html (public + staff) and portal/#kegiatan (admin portal).

import { getShiftOnYmd } from "./libur-laporan.js?v=20261220-8";

const DAY_NAMES = ["Sen", "Sel", "Rab", "Kam", "Jum ★", "Sab", "Min ★"];
const MONTH_NAMES = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const TIMELINE_START = "2026-12-19";
const TIMELINE_END = "2027-01-11";

const KISARAN_COORDS = { lat: 2.9845, lon: 99.6158, name: "Kisaran, Asahan" };
const WEATHER_HOURS = new Set(["09:00", "10:00", "11:00", "12:00", "13:00"]);
const WEATHER_CACHE_KEY = "kisaran_weather_09_13_wib_v1";
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;

let weatherCacheMap = null;
let weatherFetchPromise = null;

function wmoToWeather(code) {
    const n = Number(code);
    if ([95, 96, 99].includes(n)) return { icon: "⛈️", label: "Badai Petir", severity: 8 };
    if ([65, 82].includes(n)) return { icon: "⛈️", label: "Hujan Lebat", severity: 7 };
    if ([61, 63, 80, 81].includes(n)) return { icon: "🌧️", label: "Hujan", severity: 6 };
    if ([51, 53, 55, 56, 57].includes(n)) return { icon: "🌦️", label: "Gerimis", severity: 5 };
    if ([45, 48].includes(n)) return { icon: "🌫️", label: "Berkabut", severity: 4 };
    if (n === 3) return { icon: "☁️", label: "Mendung", severity: 3 };
    if (n === 2) return { icon: "⛅", label: "Berawan", severity: 2 };
    if (n === 1) return { icon: "🌤️", label: "Cerah Berawan", severity: 1 };
    if (n === 0) return { icon: "☀️", label: "Cerah", severity: 0 };
    return { icon: "⛅", label: "Berawan", severity: 2 };
}

function summarizeHourlyWindow(hourly, source, shiftYears = 0) {
    const result = {};
    const times = hourly?.time || [];
    const codes = hourly?.weather_code || [];
    const temps = hourly?.temperature_2m || [];
    const probs = hourly?.precipitation_probability || [];
    const precips = hourly?.precipitation || [];

    const buckets = {};
    for (let i = 0; i < times.length; i += 1) {
        const stamp = String(times[i] || "");
        const [rawDate, rawTime] = stamp.split("T");
        if (!rawDate || !WEATHER_HOURS.has(rawTime)) continue;
        let targetDate = rawDate;
        if (shiftYears !== 0) {
            const [y, m, d] = rawDate.split("-").map(Number);
            targetDate = `${y + shiftYears}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        }
        if (!buckets[targetDate]) buckets[targetDate] = [];
        buckets[targetDate].push({
            code: codes[i],
            temp: temps[i],
            prob: probs[i],
            precip: precips[i]
        });
    }

    Object.entries(buckets).forEach(([ymd, entries]) => {
        if (!entries.length) return;
        let chosen = wmoToWeather(entries[0].code);
        let tempSum = 0;
        let tempCount = 0;
        let maxProb = null;
        let totalPrecip = 0;

        entries.forEach((entry) => {
            const info = wmoToWeather(entry.code);
            if (info.severity > chosen.severity) chosen = info;
            if (typeof entry.temp === "number" && Number.isFinite(entry.temp)) {
                tempSum += entry.temp;
                tempCount += 1;
            }
            if (typeof entry.prob === "number" && Number.isFinite(entry.prob)) {
                maxProb = maxProb === null ? entry.prob : Math.max(maxProb, entry.prob);
            }
            if (typeof entry.precip === "number" && Number.isFinite(entry.precip)) {
                totalPrecip += entry.precip;
            }
        });

        result[ymd] = {
            icon: chosen.icon,
            label: chosen.label,
            avgTemp: tempCount ? Math.round(tempSum / tempCount) : null,
            maxProb,
            totalPrecip: Math.round(totalPrecip * 10) / 10,
            source
        };
    });

    return result;
}

function readWeatherSessionCache() {
    try {
        if (typeof sessionStorage === "undefined") return null;
        const raw = sessionStorage.getItem(WEATHER_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || Date.now() - parsed.savedAt > WEATHER_CACHE_TTL_MS || !parsed.data) return null;
        return parsed.data;
    } catch {
        return null;
    }
}

function writeWeatherSessionCache(data) {
    try {
        if (typeof sessionStorage === "undefined") return;
        sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data }));
    } catch {
        // Ignore storage quota errors
    }
}

/**
 * Fetch 09:00–13:00 WIB weather icons for Kisaran, Asahan from Open-Meteo:
 * - Live forecast (+ recent 31 days & next 16 days)
 * - Real ERA5 historical same-date reference for calendar dates outside the 16-day forecast window
 * @returns {Promise<Record<string, object>>}
 */
export async function loadKisaranWeather() {
    if (weatherCacheMap) return weatherCacheMap;
    const cached = readWeatherSessionCache();
    if (cached && Object.keys(cached).length) {
        weatherCacheMap = cached;
        return weatherCacheMap;
    }
    if (weatherFetchPromise) return weatherFetchPromise;

    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${KISARAN_COORDS.lat}&longitude=${KISARAN_COORDS.lon}&hourly=weather_code,temperature_2m,precipitation_probability&timezone=Asia%2FJakarta&past_days=31&forecast_days=16`;
    const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${KISARAN_COORDS.lat}&longitude=${KISARAN_COORDS.lon}&start_date=2025-11-24&end_date=2026-02-07&hourly=weather_code,temperature_2m,precipitation&timezone=Asia%2FJakarta`;

    weatherFetchPromise = (async () => {
        const merged = {};
        if (typeof fetch !== "function") return merged;

        const [archiveRes, forecastRes] = await Promise.allSettled([
            fetch(archiveUrl).then((r) => (r.ok ? r.json() : null)),
            fetch(forecastUrl).then((r) => (r.ok ? r.json() : null))
        ]);

        if (archiveRes.status === "fulfilled" && archiveRes.value?.hourly) {
            Object.assign(merged, summarizeHourlyWindow(archiveRes.value.hourly, "archive", 1));
        }
        if (forecastRes.status === "fulfilled" && forecastRes.value?.hourly) {
            Object.assign(merged, summarizeHourlyWindow(forecastRes.value.hourly, "live", 0));
        }

        if (Object.keys(merged).length) {
            weatherCacheMap = merged;
            writeWeatherSessionCache(merged);
        }
        return merged;
    })().finally(() => {
        weatherFetchPromise = null;
    });

    return weatherFetchPromise;
}

function buildWeatherTooltip(ymd, info) {
    if (!info) return `Prakiraan cuaca ${KISARAN_COORDS.name} (09.00–13.00 WIB) sedang dimuat`;
    const parts = [`${KISARAN_COORDS.name} · ${formatShortDate(ymd)} (09.00–13.00 WIB): ${info.label}`];
    if (info.avgTemp !== null) parts.push(`${info.avgTemp}°C`);
    if (info.source === "live" && info.maxProb !== null) {
        parts.push(`peluang hujan ${info.maxProb}%`);
    } else if (info.source === "archive") {
        parts.push("referensi pola historis (di luar jendela prakiraan 16 hari)");
    }
    return parts.join(" · ");
}

function esc(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);
}

function parseYmd(ymd) {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
}

function toYmd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function addDays(ymd, days) {
    const dt = parseYmd(ymd);
    dt.setDate(dt.getDate() + days);
    return toYmd(dt);
}

function diffDays(startYmd, endYmd) {
    const a = parseYmd(startYmd).getTime();
    const b = parseYmd(endYmd).getTime();
    return Math.round((b - a) / 86400000);
}

function formatDateId(ymd) {
    const dt = parseYmd(ymd);
    return new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(dt);
}

function formatShortDate(ymd) {
    const dt = parseYmd(ymd);
    return `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()].slice(0, 3)}`;
}

/**
 * Build schedule events list. Internal outings are included only when authorized.
 * @param {boolean} includeInternal
 * @returns {Array<object>}
 */
export function buildScheduleEvents(includeInternal = false) {
    const baseLocation = "Rumah Anak Yatim Putri Abu Darda, Kisaran, Kab. Asahan";
    const events = [
        {
            id: "shift-1",
            title: "Shift 1 Pengasuh (10 Hari) — Bpk. Sulistiawan",
            shortTitle: "Shift 1: Bpk. Sulistiawan (19–28 Des)",
            wave: "all",
            category: "shift",
            categoryLabel: "Rotasi Pengasuh (Loop 10 Hari)",
            color: "shift1",
            startDate: "2026-12-19",
            endDate: "2026-12-28",
            startTime: "08:00",
            endTime: "17:00",
            allDay: true,
            location: baseLocation,
            participants: "Pengasuh Shift 1: Bpk. Sulistiawan (Putaran 1 · berulang lagi 18–27 Jan 2027)",
            description: "Rotasi 10 hari pertama (loop terus-menerus). Wajib berada di asrama hari Jumat & Minggu pukul 08.00–17.00 WIB (pemantauan langsung & penerimaan tamu/donatur); hari lain fleksibel, wajib cek asrama pagi dan malam."
        },
        {
            id: "shift-2",
            title: "Shift 2 Pengasuh (10 Hari) — Bpk. Guntur",
            shortTitle: "Shift 2: Bpk. Guntur (29 Des–7 Jan)",
            wave: "all",
            category: "shift",
            categoryLabel: "Rotasi Pengasuh (Loop 10 Hari)",
            color: "shift2",
            startDate: "2026-12-29",
            endDate: "2027-01-07",
            startTime: "08:00",
            endTime: "17:00",
            allDay: true,
            location: baseLocation,
            participants: "Pengasuh Shift 2: Bpk. Guntur (Putaran 1 · berulang lagi 28 Jan–6 Feb 2027)",
            description: "Rotasi 10 hari kedua (loop terus-menerus). Wajib berada di asrama hari Jumat & Minggu pukul 08.00–17.00 WIB; hari lain fleksibel, wajib cek pagi dan malam."
        },
        {
            id: "shift-3",
            title: "Shift 3 Pengasuh (10 Hari) — Ustadz Zaidun",
            shortTitle: "Shift 3: Ust. Zaidun (8–17 Jan)",
            wave: "all",
            category: "shift",
            categoryLabel: "Rotasi Pengasuh (Loop 10 Hari)",
            color: "shift3",
            startDate: "2027-01-08",
            endDate: "2027-01-17",
            startTime: "08:00",
            endTime: "17:00",
            allDay: true,
            location: baseLocation,
            participants: "Pengasuh Shift 3: Ustadz Zaidun (Putaran 1 · berulang lagi 7–16 Feb 2027)",
            description: "Rotasi 10 hari ketiga (loop terus-menerus). Menyambut kembali akhir Gelombang 3 (8 Jan), Masuk Sekolah (9 Jan), Rihlah Besar (10 Jan), serta pengasuhan reguler hingga 17 Jan. Wajib di asrama Jumat & Minggu 08.00–17.00 WIB; hari lain fleksibel cek pagi & malam."
        },
        {
            id: "gel-1",
            title: "Gelombang 1 — Libur (Nanay, Rani, Vina, Vani)",
            shortTitle: "Gel. 1 · Libur (4 anak)",
            wave: 1,
            category: "gelombang",
            categoryLabel: "Gelombang Libur",
            color: "emerald",
            startDate: "2026-12-19",
            endDate: "2026-12-25",
            startTime: "08:00",
            endTime: "16:00",
            allDay: true,
            location: baseLocation,
            participants: "Libur: Nanay (SD), Rani (SMP), Vina (SMA), Vani (SMA) · Stay: 7 anak",
            description: "Jadwal tetap Gelombang 1 (7 hari, tanpa tukar jadwal, tidak ada layanan jemput dari panti). Mulai libur Sabtu, 19 Des pukul 08.00 WIB dan batas kembali Jumat, 25 Des maksimal pukul 16.00 WIB (Pengasuh: Bpk. Sulistiawan). Anak di asrama: Suci, Icha, Aisyah, Halimah, Intan, Fia, Dira."
        },
        {
            id: "gel-2",
            title: "Gelombang 2 — Libur (Icha, Aisyah, Intan)",
            shortTitle: "Gel. 2 · Libur (3 anak)",
            wave: 2,
            category: "gelombang",
            categoryLabel: "Gelombang Libur",
            color: "teal",
            startDate: "2026-12-26",
            endDate: "2027-01-01",
            startTime: "08:00",
            endTime: "16:00",
            allDay: true,
            location: baseLocation,
            participants: "Libur: Icha (SMP), Aisyah (SMP), Intan (SMA) · Stay: 8 anak",
            description: "Jadwal tetap Gelombang 2 (7 hari, tanpa tukar jadwal, tidak ada layanan jemput). Mulai libur Sabtu, 26 Des pukul 08.00 WIB dan batas kembali Jumat, 1 Jan maksimal pukul 16.00 WIB (Pengasuh penerima: Bpk. Guntur). Anak di asrama: Nanay, Suci, Rani, Halimah, Vina, Vani, Fia, Dira."
        },
        {
            id: "gel-3",
            title: "Gelombang 3 — Libur (Suci, Halimah, Fia, Dira)",
            shortTitle: "Gel. 3 · Libur (4 anak)",
            wave: 3,
            category: "gelombang",
            categoryLabel: "Gelombang Libur",
            color: "sapphire",
            startDate: "2027-01-02",
            endDate: "2027-01-08",
            startTime: "08:00",
            endTime: "16:00",
            allDay: true,
            location: baseLocation,
            participants: "Libur: Suci (SD), Halimah (SMP), Fia (SMA), Dira (SMA) · Stay: 7 anak",
            description: "Jadwal tetap Gelombang 3 (7 hari, tanpa tukar jadwal, tidak ada layanan jemput). Mulai libur Sabtu, 2 Jan pukul 08.00 WIB dan batas kembali Jumat, 8 Jan maksimal pukul 16.00 WIB (Pengasuh penerima: Ustadz Zaidun). Anak di asrama: Nanay, Rani, Icha, Aisyah, Vina, Vani, Intan."
        },
        {
            id: "h1-gel-1",
            title: "Pengingat WA H-1 Kepulangan Gelombang 1",
            shortTitle: "WA H-1 Gel. 1",
            wave: 1,
            category: "pengingat",
            categoryLabel: "Pengingat H-1",
            color: "amber",
            startDate: "2026-12-24",
            endDate: "2026-12-24",
            startTime: "16:00",
            endTime: "17:00",
            allDay: false,
            location: "WhatsApp Pengasuh Shift 1 (Bpk. Sulistiawan)",
            participants: "Wali Nanay, Rani, Vina, Vani",
            description: "Pengasuh mengirim pengingat WhatsApp H-1 kepada wali Gelombang 1 untuk mengantar kembali anak paling lambat Jumat, 25 Desember 2026 pukul 16.00 WIB (tidak ada layanan jemput)."
        },
        {
            id: "h1-gel-2",
            title: "Pengingat WA H-1 Kepulangan Gelombang 2",
            shortTitle: "WA H-1 Gel. 2",
            wave: 2,
            category: "pengingat",
            categoryLabel: "Pengingat H-1",
            color: "amber",
            startDate: "2026-12-31",
            endDate: "2026-12-31",
            startTime: "16:00",
            endTime: "17:00",
            allDay: false,
            location: "WhatsApp Pengasuh Shift 2 (Bpk. Guntur)",
            participants: "Wali Icha, Aisyah, Intan",
            description: "Pengasuh mengirim pengingat WhatsApp H-1 kepada wali Gelombang 2 untuk mengantar kembali anak paling lambat Jumat, 1 Januari 2027 pukul 16.00 WIB."
        },
        {
            id: "h1-gel-3",
            title: "Pengingat WA H-1 Kepulangan Gelombang 3",
            shortTitle: "WA H-1 Gel. 3",
            wave: 3,
            category: "pengingat",
            categoryLabel: "Pengingat H-1",
            color: "amber",
            startDate: "2027-01-07",
            endDate: "2027-01-07",
            startTime: "16:00",
            endTime: "17:00",
            allDay: false,
            location: "WhatsApp Pengasuh Shift 2 (Bpk. Guntur)",
            participants: "Wali Suci, Halimah, Fia, Dira",
            description: "Pengasuh mengirim pengingat WhatsApp H-1 kepada wali Gelombang 3 untuk mengantar kembali anak paling lambat Jumat, 8 Januari 2027 pukul 16.00 WIB menjelang masuk sekolah Sabtu, 9 Januari 2027."
        },
        {
            id: "masuk-sekolah",
            title: "Hari Pertama Masuk Sekolah Semester Baru",
            shortTitle: "Masuk Sekolah (9 Jan)",
            wave: "all",
            category: "utama",
            categoryLabel: "Akademik",
            color: "rose",
            startDate: "2027-01-09",
            endDate: "2027-01-09",
            startTime: "07:00",
            endTime: "13:00",
            allDay: false,
            location: "Sekolah Masing-masing (SD, SMP, SMA)",
            participants: "Seluruh 11 Anak Putri · Pengasuh Shift 3 (Ustadz Zaidun)",
            description: "Seluruh 11 anak sudah kembali maksimal Jumat, 8 Januari 2027 pukul 16.00 WIB dan mulai masuk sekolah normal pada Sabtu, 9 Januari 2027."
        },
        {
            id: "rihlah-besar",
            title: "Rihlah Besar — Belanja Cerdas & Walimah Syukur (11 Anak)",
            shortTitle: "Rihlah Besar (10 Jan)",
            wave: "all",
            category: "utama",
            categoryLabel: "Agenda Kolektif",
            color: "gold",
            startDate: "2027-01-10",
            endDate: "2027-01-10",
            startTime: "08:00",
            endTime: "14:00",
            allDay: false,
            location: "Pasar/Swalayan Kisaran & Rumah Anak Yatim Putri Abu Darda",
            participants: "Seluruh 11 Anak Putri · Pengasuh Shift 3 (Ustadz Zaidun) + Musyrifah",
            description: "Paket B Terkunci pada hari Minggu (hari wajib pengasuh 08.00–17.00): Edukasi Muamalah Belanja Cerdas (3 tim campur SD–SMA, modal Rp25.000/anak) dilanjutkan Lomba Masak Besar & Walimah Syukur di asrama."
        }
    ];

    if (includeInternal) {
        const outings = [
            {
                id: "out-1-sun",
                title: "Outing Minggu (Gel. 1) — Taman Hutan Kota & Masjid Agung",
                shortTitle: "Outing: Taman & Masjid",
                wave: 1,
                category: "outing",
                categoryLabel: "Outing Mingguan",
                outingType: "minggu",
                color: "mint",
                startDate: "2026-12-20",
                endDate: "2026-12-20",
                startTime: "06:30",
                endTime: "10:00",
                allDay: false,
                location: "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie, Kisaran",
                participants: "7 anak stay + Bpk. Sulistiawan + Musyrifah (Armada Betor & Motor panti)",
                description: "Jalan sehat di sisi tenang Taman Hutan Kota (jauhi musik CFD), sarapan bekal dapur asrama (Rp0), Shalat Dhuha, Dzikir Pagi & Halaqah Muroja'ah di ruang akhwat Masjid Agung. Petugas lain tetap menjaga asrama."
            },
            {
                id: "out-1-tue",
                title: "Outing Literasi (Gel. 1 · Tukar Hari) — Perpustakaan Kisaran",
                shortTitle: "Outing: Perpustakaan",
                wave: 1,
                category: "outing",
                categoryLabel: "Outing Literasi",
                outingType: "literasi",
                color: "violet",
                startDate: "2026-12-22",
                endDate: "2026-12-22",
                startTime: "09:00",
                endTime: "12:00",
                allDay: false,
                location: "Perpustakaan Kisaran",
                participants: "7 anak stay + Bpk. Sulistiawan + Musyrifah (Armada Betor & Motor panti)",
                description: "Khusus Gelombang 1 ditukar ke Selasa agar buka normal hari kerja. Membaca 1 buku bermanfaat 45 menit, menulis 5 poin resensi, dan presentasi singkat."
            },
            {
                id: "out-1-thu",
                title: "Outing Renang (Gel. 1 · Cuti Bersama) — Kolam Renang, Kisaran",
                shortTitle: "Outing: Kolam Renang",
                wave: 1,
                category: "outing",
                categoryLabel: "Olahraga Sunnah",
                outingType: "renang",
                color: "sky",
                startDate: "2026-12-24",
                endDate: "2026-12-24",
                startTime: "08:30",
                endTime: "11:30",
                allDay: false,
                location: "Kolam Renang, Kisaran (Khusus Akhwat/Muslimah)",
                participants: "7 anak stay + Bpk. Sulistiawan + Musyrifah (Konfirmasi H-2 slot khusus wanita)",
                description: "Olahraga sunnah berenang di Kolam Renang/Akhwat (100% tertutup dari laki-laki non-mahram), baju renang muslimah longgar, pelampung SD, makan siang bekal asrama sebelum Dzuhur."
            },
            {
                id: "out-2-sun",
                title: "Outing Minggu (Gel. 2) — Taman Hutan Kota & Masjid Agung",
                shortTitle: "Outing: Taman & Masjid",
                wave: 2,
                category: "outing",
                categoryLabel: "Outing Mingguan",
                outingType: "minggu",
                color: "mint",
                startDate: "2026-12-27",
                endDate: "2026-12-27",
                startTime: "06:30",
                endTime: "10:00",
                allDay: false,
                location: "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie, Kisaran",
                participants: "8 anak stay + Bpk. Sulistiawan + Musyrifah (Armada Betor & Motor panti)",
                description: "Jalan sehat, sarapan bekal dapur asrama, Shalat Dhuha, Dzikir Pagi & Halaqah Muroja'ah di ruang akhwat Masjid Agung H. Achmad Bakrie."
            },
            {
                id: "out-2-tue",
                title: "Outing Literasi (Gel. 2 · Tukar Hari) — Perpustakaan Kisaran",
                shortTitle: "Outing: Perpustakaan",
                wave: 2,
                category: "outing",
                categoryLabel: "Outing Literasi",
                outingType: "literasi",
                color: "violet",
                startDate: "2026-12-29",
                endDate: "2026-12-29",
                startTime: "09:00",
                endTime: "12:00",
                allDay: false,
                location: "Perpustakaan Kisaran",
                participants: "8 anak stay + Bpk. Guntur (Awal Shift 2) + Musyrifah",
                description: "Ditukar ke Selasa agar kunjungan literasi berjalan di hari kerja normal. Membaca buku pilihan, menulis 5 poin resensi & presentasi lisan."
            },
            {
                id: "out-2-thu",
                title: "Outing Renang (Gel. 2) — Kolam Renang, Kisaran",
                shortTitle: "Outing: Kolam Renang",
                wave: 2,
                category: "outing",
                categoryLabel: "Olahraga Sunnah",
                outingType: "renang",
                color: "sky",
                startDate: "2026-12-31",
                endDate: "2026-12-31",
                startTime: "08:30",
                endTime: "11:30",
                allDay: false,
                location: "Kolam Renang, Kisaran (Khusus Akhwat/Muslimah)",
                participants: "8 anak stay + Bpk. Guntur + Musyrifah (Anak SD didampingi Musyrifah & kakak SMA)",
                description: "Olahraga sunnah berenang di Kolam Renang/Akhwat (100% tertutup khusus wanita, konfirmasi H-2) dengan bekal makan siang dari dapur asrama."
            },
            {
                id: "out-3-sun",
                title: "Outing Minggu (Gel. 3) — Taman Hutan Kota & Masjid Agung",
                shortTitle: "Outing: Taman & Masjid",
                wave: 3,
                category: "outing",
                categoryLabel: "Outing Mingguan",
                outingType: "minggu",
                color: "mint",
                startDate: "2027-01-03",
                endDate: "2027-01-03",
                startTime: "06:30",
                endTime: "10:00",
                allDay: false,
                location: "Taman Hutan Kota & Masjid Agung H. Achmad Bakrie, Kisaran",
                participants: "7 anak stay + Bpk. Guntur + Musyrifah",
                description: "Jalan sehat, sarapan bekal dapur asrama, Shalat Dhuha, Dzikir Pagi & Muroja'ah Al-Qur'an di Masjid Agung H. Achmad Bakrie."
            },
            {
                id: "out-3-tue",
                title: "Outing Renang (Gel. 3 · Isra Mikraj*) — Kolam Renang, Kisaran",
                shortTitle: "Outing: Kolam Renang*",
                wave: 3,
                category: "outing",
                categoryLabel: "Olahraga Sunnah",
                outingType: "renang",
                color: "sky",
                startDate: "2027-01-05",
                endDate: "2027-01-05",
                startTime: "08:30",
                endTime: "11:30",
                allDay: false,
                location: "Kolam Renang, Kisaran (Khusus Akhwat/Muslimah)",
                participants: "7 anak stay + Bpk. Guntur + Musyrifah (Cek H-2 tgl merah Isra Mikraj)",
                description: "Wajib konfirmasi H-2 apakah jam khusus wanita tetap berlaku di tanggal merah Isra Mikraj. Jika ditiadakan, aktifkan Plan B olahraga tertutup di halaman asrama."
            },
            {
                id: "out-3-thu",
                title: "Outing Literasi (Gel. 3) — Perpustakaan Kisaran",
                shortTitle: "Outing: Perpustakaan",
                wave: 3,
                category: "outing",
                categoryLabel: "Outing Literasi",
                outingType: "literasi",
                color: "violet",
                startDate: "2027-01-07",
                endDate: "2027-01-07",
                startTime: "09:00",
                endTime: "12:00",
                allDay: false,
                location: "Perpustakaan Kisaran",
                participants: "7 anak stay + Bpk. Guntur (Akhir Shift 2) + Musyrifah",
                description: "Membaca buku bermanfaat, membuat 5 poin resensi & berbagi hikmah bersama. Sore hari pengiriman WA H-1 Gel. 3 & serah terima shift ke Ustadz Zaidun."
            }
        ];
        events.push(...outings);
    }

    return events;
}

/**
 * Filter events by selected wave ("all", "1", "2", "3").
 */
function filterEventsByWave(events, waveFilter) {
    if (waveFilter === "all") return events;
    const waveNum = Number(waveFilter);
    return events.filter((ev) => ev.wave === "all" || ev.wave === waveNum);
}

/**
 * Build a Google Calendar "Add Event" deep link for one event in Asia/Jakarta timezone.
 * @param {object} ev
 * @returns {string}
 */
export function buildGoogleCalendarUrl(ev) {
    let datesParam = "";
    if (ev.allDay) {
        const startCompact = ev.startDate.replace(/-/g, "");
        const endExclusive = addDays(ev.endDate, 1).replace(/-/g, "");
        datesParam = `${startCompact}/${endExclusive}`;
    } else {
        const startCompact = `${ev.startDate.replace(/-/g, "")}T${ev.startTime.replace(":", "")}00`;
        const endCompact = `${ev.endDate.replace(/-/g, "")}T${ev.endTime.replace(":", "")}00`;
        datesParam = `${startCompact}/${endCompact}`;
    }
    const details = [
        ev.description,
        ev.participants ? `Peserta: ${ev.participants}` : "",
        "Rumah Anak Yatim Putri Abu Darda — Yayasan Markaz Yatim Duafa Qurani (Manhaj Salaf)"
    ].filter(Boolean).join("\n\n");

    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: ev.title,
        dates: datesParam,
        ctz: "Asia/Jakarta",
        details,
        location: ev.location || "Kisaran, Kab. Asahan, Sumatera Utara"
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(str = "") {
    return String(str)
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r?\n/g, "\\n");
}

/**
 * Generate a standards-compliant RFC 5545 .ics string ready to import into Google Calendar.
 * @param {Array<object>} events
 * @returns {string}
 */
export function buildIcsContent(events) {
    const dtstamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Yayasan Markaz Yatim Duafa Qurani//Libur Asrama Putri 2026-2027//ID",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Libur Asrama Putri Abu Darda 2026/2027",
        "X-WR-TIMEZONE:Asia/Jakarta",
        "BEGIN:VTIMEZONE",
        "TZID:Asia/Jakarta",
        "BEGIN:STANDARD",
        "DTSTART:19700101T000000",
        "TZOFFSETFROM:+0700",
        "TZOFFSETTO:+0700",
        "TZNAME:WIB",
        "END:STANDARD",
        "END:VTIMEZONE"
    ];

    events.forEach((ev) => {
        const desc = [ev.description, ev.participants ? `Peserta: ${ev.participants}` : ""].filter(Boolean).join("\n");
        lines.push("BEGIN:VEVENT");
        lines.push(`UID:${ev.id}@libur-asrama.markazyatim.my.id`);
        lines.push(`DTSTAMP:${dtstamp}`);
        if (ev.allDay) {
            lines.push(`DTSTART;VALUE=DATE:${ev.startDate.replace(/-/g, "")}`);
            lines.push(`DTEND;VALUE=DATE:${addDays(ev.endDate, 1).replace(/-/g, "")}`);
        } else {
            lines.push(`DTSTART;TZID=Asia/Jakarta:${ev.startDate.replace(/-/g, "")}T${ev.startTime.replace(":", "")}00`);
            lines.push(`DTEND;TZID=Asia/Jakarta:${ev.endDate.replace(/-/g, "")}T${ev.endTime.replace(":", "")}00`);
        }
        lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
        lines.push(`DESCRIPTION:${escapeIcsText(desc)}`);
        lines.push(`LOCATION:${escapeIcsText(ev.location || "Kisaran, Asahan")}`);
        lines.push("BEGIN:VALARM");
        lines.push("TRIGGER:-P1D");
        lines.push("ACTION:DISPLAY");
        lines.push(`DESCRIPTION:Pengingat H-1: ${escapeIcsText(ev.title)}`);
        lines.push("END:VALARM");
        lines.push("END:VEVENT");
    });

    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
}

export function downloadIcsFile(events, filename = "jadwal-libur-asrama-putri-2026-2027.ics") {
    const content = buildIcsContent(events);
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Mount interactive Notion-style Calendar + Timeline + Google Calendar Sync inside a container.
 * @param {HTMLElement} mountEl
 * @param {object} options
 */
export function createNotionScheduleController(mountEl, options = {}) {
    const state = {
        view: options.initialView || "calendar", // "calendar" | "timeline" | "cards"
        monthYear: "2026-12", // "2026-12" | "2027-01"
        waveFilter: options.waveFilter || "all",
        includeInternal: Boolean(options.includeInternal),
        selectedDate: "2026-12-19",
        selectedEventId: "gel-1",
        showSyncPanel: false,
        weatherMap: weatherCacheMap || {},
        weatherLoaded: Boolean(weatherCacheMap),
        theme: options.theme || "dark", // "dark" (libur-asrama) | "light" (portal admin)
        onViewChange: options.onViewChange || null,
        onWaveChange: options.onWaveChange || null,
        onNotify: options.onNotify || null
    };

    function renderWeatherIcon(ymd, extraClass = "") {
        const info = state.weatherMap?.[ymd];
        if (!info) return "";
        const tip = buildWeatherTooltip(ymd, info);
        return `<span class="ns-weather-icon ${info.source === "archive" ? "is-archive" : "is-live"} ${extraClass}" title="${esc(tip)}" aria-label="${esc(tip)}">${info.icon}</span>`;
    }

    function getEvents() {
        return filterEventsByWave(buildScheduleEvents(state.includeInternal), state.waveFilter);
    }

    function eventsOnDate(events, ymd) {
        return events.filter((ev) => ymd >= ev.startDate && ymd <= ev.endDate);
    }

    function renderEventDetail(events) {
        const ev = events.find((item) => item.id === state.selectedEventId) || events[0];
        if (!ev) return "";
        const dateRange = ev.startDate === ev.endDate
            ? `${formatDateId(ev.startDate)}${ev.allDay ? "" : ` · ${ev.startTime}–${ev.endTime} WIB`}`
            : `${formatDateId(ev.startDate)} s.d. ${formatDateId(ev.endDate)}`;
        const gcalUrl = buildGoogleCalendarUrl(ev);

        return `
            <article class="ns-detail-card" aria-live="polite">
                <div class="ns-detail-top">
                    <div>
                        <span class="ns-pill ns-tone-${ev.color}">${esc(ev.categoryLabel)}</span>
                        ${ev.wave !== "all" ? `<span class="ns-pill ns-tone-neutral">Gelombang ${ev.wave}</span>` : `<span class="ns-pill ns-tone-gold">Semua 11 Anak</span>`}
                        <h4>${esc(ev.title)}</h4>
                    </div>
                    <div class="ns-detail-actions">
                        <a class="ns-btn ns-btn-gcal" href="${gcalUrl}" target="_blank" rel="noopener noreferrer">
                            <span aria-hidden="true">📅</span> + Google Calendar
                        </a>
                        <button type="button" class="ns-btn ns-btn-soft" data-ns-download-one="${ev.id}">
                            ⬇ Unduh .ics
                        </button>
                    </div>
                </div>
                <div class="ns-detail-meta">
                    <div><small>Waktu</small><b>${esc(dateRange)}</b></div>
                    <div><small>Lokasi</small><b>${esc(ev.location)}</b></div>
                    <div><small>Peserta</small><b>${esc(ev.participants)}</b></div>
                </div>
                <p class="ns-detail-desc">${esc(ev.description)}</p>
            </article>
        `;
    }

    function renderSyncDrawer(events) {
        if (!state.showSyncPanel) return "";
        return `
            <div class="ns-sync-panel">
                <div class="ns-sync-head">
                    <div>
                        <strong>Sinkronisasi ke Google Calendar</strong>
                        <p>Masukkan seluruh ${events.length} agenda (WIB / Asia/Jakarta + pengingat H-1) sekaligus atau pilih satu per satu.</p>
                    </div>
                    <button type="button" class="ns-btn ns-btn-soft" data-ns-toggle-sync>Tutup ×</button>
                </div>
                <div class="ns-sync-actions">
                    <button type="button" class="ns-btn ns-btn-gold" data-ns-download-all>
                        ⬇ Unduh Semua Jadwal (.ics) — ${events.length} Agenda
                    </button>
                    <a class="ns-btn ns-btn-soft" href="https://calendar.google.com/calendar/u/0/r/settings/export" target="_blank" rel="noopener noreferrer">
                        ↗ Buka Halaman Impor Google Calendar
                    </a>
                </div>
                <p class="ns-sync-hint">
                    <b>Cara cepat di PC/HP:</b> Klik <b>Unduh Semua Jadwal (.ics)</b> → di HP cukup ketuk file hasil unduhan untuk langsung tersimpan ke Google Calendar; di PC klik <b>Buka Halaman Impor Google Calendar</b> lalu unggah file <code>.ics</code> tersebut. Atau klik tombol <b>+ Google Calendar</b> per agenda di bawah:
                </p>
                <div class="ns-quick-gcal-list">
                    ${events.map((ev) => `
                        <a class="ns-quick-gcal-item" href="${buildGoogleCalendarUrl(ev)}" target="_blank" rel="noopener noreferrer">
                            <span class="ns-dot ns-tone-${ev.color}"></span>
                            <span class="ns-quick-copy">
                                <b>${esc(ev.shortTitle)}</b>
                                <small>${esc(formatShortDate(ev.startDate))}${ev.endDate !== ev.startDate ? `–${esc(formatShortDate(ev.endDate))}` : ""}${ev.allDay ? "" : ` · ${ev.startTime}`}</small>
                            </span>
                            <span class="ns-quick-plus">+ GCal</span>
                        </a>
                    `).join("")}
                </div>
            </div>
        `;
    }

    function renderMonthCalendar(events) {
        const [year, month] = state.monthYear.split("-").map(Number);
        const firstDay = new Date(year, month - 1, 1);
        const lastDay = new Date(year, month, 0);
        const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
        const totalCells = Math.ceil((startOffset + lastDay.getDate()) / 7) * 7;
        const todayYmd = toYmd(new Date());
        const calEvents = events.filter((ev) => ev.category !== "shift");

        const cells = [];
        for (let i = 0; i < totalCells; i += 1) {
            const cellDate = new Date(year, month - 1, 1 - startOffset + i, 12, 0, 0);
            const ymd = toYmd(cellDate);
            const inMonth = cellDate.getMonth() === month - 1;
            const dayEvents = eventsOnDate(calEvents, ymd);
            const shiftInfo = inMonth ? getShiftOnYmd(ymd) : null;
            const inHolidayRange = ymd >= TIMELINE_START && ymd <= "2027-01-10";
            const isSelected = ymd === state.selectedDate;
            const isToday = ymd === todayYmd;
            const isWajibDay = Boolean(shiftInfo && shiftInfo.isWajibDay);

            const shiftBadge = shiftInfo
                ? `<span class="ns-shift-tag ns-tone-${shiftInfo.tone}" title="${esc(`${shiftInfo.name} (Putaran ${shiftInfo.cycle}, Hari ${shiftInfo.dayInShift}/10) · ${shiftInfo.dutyHoursLabel}`)}">${esc(shiftInfo.shortName)}${shiftInfo.cycle > 1 ? ` (P${shiftInfo.cycle})` : ""}</span>`
                : "";

            cells.push(`
                <div class="ns-cal-cell ${inMonth ? "" : "is-outside"} ${inHolidayRange ? "is-in-period" : ""} ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""} ${isWajibDay ? "is-wajib-day" : ""}" data-ns-date="${ymd}">
                    <div class="ns-cal-date-row">
                        <span class="ns-cal-num-wrap">
                            <span class="ns-cal-num">${cellDate.getDate()}</span>
                            ${isWajibDay ? `<span class="ns-wajib-tag" title="Wajib di asrama 08.00–17.00 WIB">★ 08–17</span>` : ""}
                        </span>
                        <span class="ns-cal-date-right">
                            ${isToday ? `<span class="ns-today-tag">Hari ini</span>` : ""}
                            ${renderWeatherIcon(ymd)}
                        </span>
                    </div>
                    ${shiftBadge}
                    <div class="ns-cal-events">
                        ${dayEvents.slice(0, 3).map((ev) => `
                            <button type="button" class="ns-cal-pill ns-tone-${ev.color} ${ev.id === state.selectedEventId ? "is-active" : ""}" data-ns-event="${ev.id}" title="${esc(ev.title)}">
                                <span>${esc(ev.shortTitle)}</span>
                            </button>
                        `).join("")}
                        ${dayEvents.length > 3 ? `<span class="ns-more-count">+${dayEvents.length - 3} lagi</span>` : ""}
                    </div>
                    <div class="ns-cal-dots" aria-hidden="true">
                        ${shiftInfo ? `<i class="ns-dot ns-tone-${shiftInfo.tone}"></i>` : ""}
                        ${dayEvents.slice(0, 3).map((ev) => `<i class="ns-dot ns-tone-${ev.color}"></i>`).join("")}
                    </div>
                </div>
            `);
        }

        const selectedDayEvents = eventsOnDate(calEvents, state.selectedDate);
        const selectedShift = getShiftOnYmd(state.selectedDate);
        const monthsOrder = ["2026-12", "2027-01", "2027-02"];
        const curIdx = monthsOrder.indexOf(state.monthYear);
        const prevMonth = curIdx > 0 ? monthsOrder[curIdx - 1] : null;
        const nextMonth = curIdx >= 0 && curIdx < monthsOrder.length - 1 ? monthsOrder[curIdx + 1] : null;

        return `
            <div class="ns-cal-toolbar">
                <div class="ns-month-nav">
                    <button type="button" class="ns-icon-btn" data-ns-month="${prevMonth || "2026-12"}" ${!prevMonth ? "disabled" : ""} aria-label="Bulan sebelumnya">‹</button>
                    <h3>${MONTH_NAMES[month - 1]} ${year}</h3>
                    <button type="button" class="ns-icon-btn" data-ns-month="${nextMonth || "2027-02"}" ${!nextMonth ? "disabled" : ""} aria-label="Bulan berikutnya">›</button>
                </div>
                <div class="ns-month-pills">
                    <span class="ns-weather-legend" title="Ikon prakiraan cuaca Kisaran, Asahan pada pukul 09.00–13.00 WIB (sumber: Open-Meteo)">🌤️ Kisaran 09–13 WIB</span>
                    <button type="button" class="ns-chip-btn ${state.monthYear === "2026-12" ? "is-active" : ""}" data-ns-month="2026-12">Des 2026</button>
                    <button type="button" class="ns-chip-btn ${state.monthYear === "2027-01" ? "is-active" : ""}" data-ns-month="2027-01">Jan 2027</button>
                    <button type="button" class="ns-chip-btn ${state.monthYear === "2027-02" ? "is-active" : ""}" data-ns-month="2027-02">Feb 2027</button>
                </div>
            </div>

            <div class="ns-shift-legend-bar">
                <span class="ns-shift-tag ns-tone-shift1">S1: Bpk. Sulistiawan</span>
                <span class="ns-shift-tag ns-tone-shift2">S2: Bpk. Guntur</span>
                <span class="ns-shift-tag ns-tone-shift3">S3: Ustadz Zaidun</span>
                <span class="ns-shift-legend-note">↻ Loop terus per 10 hari · <b>★ Jum &amp; Min: Wajib 08.00–17.00</b> · Hari lain: Cek Pagi &amp; Malam</span>
            </div>

            <div class="ns-cal-grid-wrap">
                <div class="ns-cal-weekdays">
                    ${DAY_NAMES.map((day, i) => `<div class="${i === 4 || i === 6 ? "is-wajib-head" : ""}">${day}</div>`).join("")}
                </div>
                <div class="ns-cal-grid">
                    ${cells.join("")}
                </div>
            </div>

            <div class="ns-day-agenda">
                <div class="ns-day-agenda-head">
                    <div>
                        <strong>Agenda ${esc(formatDateId(state.selectedDate))}</strong>
                        ${selectedShift ? `<div class="ns-day-shift-line"><span class="ns-shift-tag ns-tone-${selectedShift.tone}">${esc(selectedShift.name)} · Putaran ${selectedShift.cycle} (Hari ${selectedShift.dayInShift}/10)</span> <small>${esc(selectedShift.dutyHoursLabel)}</small></div>` : ""}
                    </div>
                    <small>${selectedDayEvents.length ? `${selectedDayEvents.length} agenda` : "Pengasuhan harian normal"}</small>
                </div>
                ${selectedDayEvents.length ? `
                    <div class="ns-day-agenda-list">
                        ${selectedDayEvents.map((ev) => `
                            <div class="ns-day-row ${ev.id === state.selectedEventId ? "is-active" : ""}">
                                <button type="button" class="ns-day-row-main" data-ns-event="${ev.id}">
                                    <span class="ns-dot ns-tone-${ev.color}"></span>
                                    <div>
                                        <b>${esc(ev.title)}</b>
                                        <small>${ev.allDay ? "Sepanjang hari (08.00–16.00 WIB)" : `${ev.startTime}–${ev.endTime} WIB`} · ${esc(ev.location)}</small>
                                    </div>
                                </button>
                                <a class="ns-btn ns-btn-mini" href="${buildGoogleCalendarUrl(ev)}" target="_blank" rel="noopener noreferrer">+ GCal</a>
                            </div>
                        `).join("")}
                    </div>
                ` : `<p class="ns-empty-day">Tidak ada agenda khusus liburan pada tanggal ini. Pengasuh tetap menjalankan pemantauan rutin sesuai jadwal shift 10 harian.</p>`}
            </div>

            ${renderEventDetail(events)}
        `;
    }

    function renderTimeline(events) {
        const totalDays = diffDays(TIMELINE_START, TIMELINE_END) + 1; // 24 days
        const days = Array.from({ length: totalDays }, (_, index) => {
            const ymd = addDays(TIMELINE_START, index);
            const dt = parseYmd(ymd);
            const dow = (dt.getDay() + 6) % 7;
            const isWajib = dow === 4 || dow === 6; // Fri or Sun
            return {
                ymd,
                dayNum: dt.getDate(),
                dayName: DAY_NAMES[dow].replace(" ★", ""),
                monthShort: MONTH_NAMES[dt.getMonth()].slice(0, 3),
                isWeekend: dow >= 5,
                isWajib,
                isToday: ymd === toYmd(new Date())
            };
        });

        const tracks = [
            { id: "t-shift", label: "Shift Pengasuh", sub: "Loop 10 hari (★ Jum/Min 08–17)", items: events.filter((e) => e.category === "shift") },
            { id: "t-gel1", label: "Gelombang 1", sub: "19–25 Des · 4 anak libur", items: events.filter((e) => e.id === "gel-1") },
            { id: "t-gel2", label: "Gelombang 2", sub: "26 Des–1 Jan · 3 anak libur", items: events.filter((e) => e.id === "gel-2") },
            { id: "t-gel3", label: "Gelombang 3", sub: "2–8 Jan · 4 anak libur", items: events.filter((e) => e.id === "gel-3") },
            { id: "t-h1", label: "Pengingat WA H-1", sub: "Kamis 16.00 WIB", items: events.filter((e) => e.category === "pengingat") }
        ];

        if (state.includeInternal) {
            tracks.push(
                { id: "t-out-sun", label: "Outing Minggu", sub: "06.30–10.00 · Taman & Masjid", items: events.filter((e) => e.outingType === "minggu") },
                { id: "t-out-lit", label: "Outing Literasi", sub: "09.00–12.00 · Perpustakaan", items: events.filter((e) => e.outingType === "literasi") },
                { id: "t-out-ren", label: "Outing Renang", sub: "08.30–11.30 · Kolam Renang", items: events.filter((e) => e.outingType === "renang") }
            );
        }

        tracks.push({
            id: "t-utama",
            label: "Sekolah & Rihlah",
            sub: "9 Jan Sekolah · 10 Jan Rihlah",
            items: events.filter((e) => e.category === "utama")
        });

        const visibleTracks = tracks.filter((tr) => tr.items.length > 0);

        return `
            <div class="ns-tl-hint">
                <span>Geser kanan/kiri untuk melihat seluruh rentang <b>19 Des 2026 – 11 Jan 2027</b>. Hari <b>★ (Jumat &amp; Minggu)</b> wajib pengasuh di asrama pukul 08.00–17.00 WIB. Shift 3 lanjut s.d. 17 Jan lalu <b>loop berulang</b>.</span>
            </div>
            <div class="ns-tl-scroll">
                <div class="ns-tl-board" style="--ns-days:${totalDays};">
                    <div class="ns-tl-head-row">
                        <div class="ns-tl-sticky-head">Jalur / Agenda</div>
                        <div class="ns-tl-days-head">
                            ${days.map((d) => `
                                <div class="ns-tl-day-col ${d.isWeekend ? "is-weekend" : ""} ${d.isWajib ? "is-wajib-col" : ""} ${d.isToday ? "is-today" : ""}" title="${d.isWajib ? "Wajib di asrama 08.00–17.00 WIB" : "Fleksibel: cek pagi & malam"}">
                                    <small>${d.dayName}${d.isWajib ? "★" : ""}</small>
                                    <b>${d.dayNum}</b>
                                    ${renderWeatherIcon(d.ymd, "ns-tl-weather")}
                                    <span>${d.dayNum === 19 || d.dayNum === 1 ? d.monthShort : ""}</span>
                                </div>
                            `).join("")}
                        </div>
                    </div>

                    ${visibleTracks.map((track) => `
                        <div class="ns-tl-row ${track.id === "t-shift" ? "is-shift-row" : ""}">
                            <div class="ns-tl-sticky-cell">
                                <strong>${esc(track.label)}</strong>
                                <small>${esc(track.sub)}</small>
                            </div>
                            <div class="ns-tl-lane">
                                <div class="ns-tl-grid-bg" aria-hidden="true">
                                    ${days.map((d) => `<span class="${d.isWeekend ? "is-weekend" : ""} ${d.isToday ? "is-today" : ""}"></span>`).join("")}
                                </div>
                                ${track.items.map((ev) => {
                                    const startIdx = Math.max(0, diffDays(TIMELINE_START, ev.startDate));
                                    const endIdx = Math.min(totalDays - 1, diffDays(TIMELINE_START, ev.endDate));
                                    const span = Math.max(1, endIdx - startIdx + 1);
                                    return `
                                        <button
                                            type="button"
                                            class="ns-tl-bar ns-tone-${ev.color} ${span === 1 ? "is-single" : ""} ${ev.id === state.selectedEventId ? "is-active" : ""}"
                                            style="grid-column: ${startIdx + 1} / span ${span};"
                                            data-ns-event="${ev.id}"
                                            title="${esc(ev.title)} (${esc(formatShortDate(ev.startDate))})"
                                        >
                                            <span>${esc(span === 1 ? (ev.category === "pengingat" ? "H-1" : ev.shortTitle.replace("Outing: ", "").replace(" (9 Jan)", "").replace(" (10 Jan)", "")) : ev.shortTitle)}</span>
                                        </button>
                                    `;
                                }).join("")}
                            </div>
                        </div>
                    `).join("")}
                </div>
            </div>

            ${renderEventDetail(events)}
        `;
    }

    function render() {
        const events = getEvents();
        if (!events.some((ev) => ev.id === state.selectedEventId) && events.length) {
            state.selectedEventId = events[0].id;
        }

        mountEl.className = `ns-workspace ns-theme-${state.theme}`;
        mountEl.innerHTML = `
            <div class="ns-topbar">
                <div class="ns-view-switch" role="tablist" aria-label="Pilih tampilan jadwal">
                    <button type="button" class="ns-view-tab ${state.view === "calendar" ? "is-active" : ""}" data-ns-view="calendar" role="tab" aria-selected="${state.view === "calendar"}">
                        <span aria-hidden="true">📅</span> Kalender
                    </button>
                    <button type="button" class="ns-view-tab ${state.view === "timeline" ? "is-active" : ""}" data-ns-view="timeline" role="tab" aria-selected="${state.view === "timeline"}">
                        <span aria-hidden="true">📊</span> Timeline
                    </button>
                    <button type="button" class="ns-view-tab ${state.view === "cards" ? "is-active" : ""}" data-ns-view="cards" role="tab" aria-selected="${state.view === "cards"}">
                        <span aria-hidden="true">🗂️</span> Kartu Gelombang
                    </button>
                </div>
                <div class="ns-topbar-right">
                    <span class="ns-scope-badge">
                        ${state.includeInternal ? "Mode Lengkap (Jadwal + Outing)" : "Mode Publik (Jadwal Gelombang)"}
                    </span>
                    <button type="button" class="ns-btn ns-btn-gold" data-ns-toggle-sync>
                        <span aria-hidden="true">📆</span> Sinkron Google Calendar
                    </button>
                </div>
            </div>

            ${renderSyncDrawer(events)}

            <div class="ns-stage">
                ${state.view === "calendar" ? renderMonthCalendar(events) : ""}
                ${state.view === "timeline" ? renderTimeline(events) : ""}
            </div>
        `;

        if (typeof state.onViewChange === "function") {
            state.onViewChange(state.view);
        }

        bindEvents(events);
    }

    function bindEvents(events) {
        mountEl.querySelectorAll("[data-ns-view]").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.view = btn.dataset.nsView;
                render();
            });
        });

        mountEl.querySelectorAll("[data-ns-month]").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.monthYear = btn.dataset.nsMonth;
                state.selectedDate = state.monthYear === "2026-12"
                    ? "2026-12-19"
                    : state.monthYear === "2027-01"
                        ? "2027-01-09"
                        : "2027-02-01";
                render();
            });
        });

        mountEl.querySelectorAll("[data-ns-date]").forEach((cell) => {
            cell.addEventListener("click", (event) => {
                if (event.target.closest("[data-ns-event]")) return;
                state.selectedDate = cell.dataset.nsDate;
                const dayEvs = eventsOnDate(events, state.selectedDate);
                if (dayEvs.length) state.selectedEventId = dayEvs[0].id;
                render();
            });
        });

        mountEl.querySelectorAll("[data-ns-event]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const ev = events.find((item) => item.id === btn.dataset.nsEvent);
                if (ev) {
                    state.selectedEventId = ev.id;
                    state.selectedDate = ev.startDate;
                }
                render();
            });
        });

        mountEl.querySelectorAll("[data-ns-toggle-sync]").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.showSyncPanel = !state.showSyncPanel;
                render();
            });
        });

        const downloadAll = mountEl.querySelector("[data-ns-download-all]");
        if (downloadAll) {
            downloadAll.addEventListener("click", () => {
                const name = state.includeInternal
                    ? "jadwal-lengkap-libur-outing-abu-darda-2026-2027.ics"
                    : "jadwal-libur-asrama-putri-abu-darda-2026-2027.ics";
                downloadIcsFile(events, name);
                if (typeof state.onNotify === "function") {
                    state.onNotify("File kalender .ics berhasil diunduh. Siap diimpor ke Google Calendar!");
                }
            });
        }

        mountEl.querySelectorAll("[data-ns-download-one]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const ev = events.find((item) => item.id === btn.dataset.nsDownloadOne);
                if (ev) {
                    downloadIcsFile([ev], `${ev.id}-abu-darda.ics`);
                    if (typeof state.onNotify === "function") {
                        state.onNotify(`File .ics untuk "${ev.shortTitle}" berhasil diunduh.`);
                    }
                }
            });
        });
    }

    render();

    if (!state.weatherLoaded) {
        loadKisaranWeather().then((map) => {
            state.weatherMap = map || {};
            state.weatherLoaded = true;
            if (mountEl.isConnected) render();
        }).catch((err) => {
            console.warn("Gagal memuat prakiraan cuaca Kisaran:", err);
        });
    }

    return {
        update(patch = {}) {
            Object.assign(state, patch);
            render();
        },
        getView() {
            return state.view;
        }
    };
}
