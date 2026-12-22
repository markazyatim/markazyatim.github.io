export const ACTIVE_DONOR_DAYS = 90;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function normalizeText(value) {
    return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
}

function normalizePhone(value) {
    let digits = String(value || "").replace(/\D/g, "");
    if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
    return digits;
}

function dateFromRecord(value) {
    if (value && typeof value.toDate === "function") return value.toDate();
    const date = new Date(value || "");
    return Number.isNaN(date.getTime()) ? null : date;
}

function isChildActive(child) {
    const status = normalizeText(child?.status);
    if (!status) return true;
    return !/\b(alumni|tidak aktif|nonaktif|keluar)\b/i.test(status);
}

function isDormActive(dorm) {
    const status = normalizeText(dorm?.status || "Aktif");
    return status !== "nonaktif" && status !== "tidak aktif";
}

export function calculatePublicStatistics(children, donations, now = new Date(), masterDorms = null) {
    const activeChildren = children.filter(isChildActive);
    let asramaBinaan = 0;

    if (Array.isArray(masterDorms) && masterDorms.length > 0) {
        const activeRegistered = new Set();
        masterDorms.forEach((dorm) => {
            if (!isDormActive(dorm)) return;
            const key = normalizeText(dorm?.nama);
            if (key) activeRegistered.add(key);
        });
        asramaBinaan = activeRegistered.size;
    } else {
        const dormitories = new Set();
        activeChildren.forEach((child) => {
            const dormitory = normalizeText(child.asrama);
            if (dormitory) dormitories.add(dormitory);
        });
        asramaBinaan = dormitories.size;
    }

    const cutoff = now.getTime() - ACTIVE_DONOR_DAYS * DAY_IN_MS;
    const activeDonors = new Set();
    donations.forEach((donation) => {
        if (donation.status !== "Disetujui") return;
        const date = dateFromRecord(donation.tanggal || donation.created_at);
        if (!date || date.getTime() < cutoff || date.getTime() > now.getTime()) return;

        const identity = normalizePhone(donation.no_wa)
            || normalizeText(donation.nama_donatur);
        if (identity) activeDonors.add(identity);
    });

    return {
        anakAsuh: activeChildren.length,
        asramaBinaan,
        donaturAktif: activeDonors.size,
        donaturAktifPeriodeHari: ACTIVE_DONOR_DAYS
    };
}
