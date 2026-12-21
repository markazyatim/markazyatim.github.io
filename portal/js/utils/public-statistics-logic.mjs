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

export function calculatePublicStatistics(children, donations, now = new Date()) {
    const activeChildren = children.filter(isChildActive);
    const dormitories = new Set();
    activeChildren.forEach((child) => {
        const dormitory = normalizeText(child.asrama);
        if (dormitory) dormitories.add(dormitory);
    });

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
        asramaBinaan: dormitories.size,
        donaturAktif: activeDonors.size,
        donaturAktifPeriodeHari: ACTIVE_DONOR_DAYS
    };
}
