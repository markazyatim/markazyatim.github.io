// portal/js/utils/master-data.mjs
// Utilitas murni (tanpa Firebase) untuk Master Data Asrama & Direktori Musyrif.

export const ASRAMA_CATEGORIES = ["Putra", "Putri", "Campuran / Umum"];
export const ASRAMA_STATUSES = ["Aktif", "Nonaktif"];

export function normalizeMasterKey(value) {
    return String(value || "")
        .normalize("NFKC")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("id-ID");
}

export function isAsramaAktif(dorm = {}) {
    const status = normalizeMasterKey(dorm?.status || "Aktif");
    return status !== "nonaktif" && status !== "tidak aktif";
}

export function sortAsramaList(dorms = []) {
    return [...dorms].sort((a, b) =>
        String(a?.nama || "").trim().localeCompare(String(b?.nama || "").trim(), "id", { sensitivity: "base" })
    );
}

export function getSelectableAsrama(dorms = [], { includeInactive = false } = {}) {
    const seen = new Set();
    const out = [];
    for (const dorm of sortAsramaList(dorms)) {
        const cleanName = String(dorm?.nama || "").trim().replace(/\s+/g, " ");
        const key = normalizeMasterKey(cleanName);
        if (!key || seen.has(key)) continue;
        if (!includeInactive && !isAsramaAktif(dorm)) continue;
        seen.add(key);
        out.push({
            id: dorm.id || "",
            nama: cleanName,
            kategori: dorm.kategori || "Campuran / Umum",
            kapasitas: Number.isFinite(Number(dorm.kapasitas)) ? Number(dorm.kapasitas) : 0,
            lokasi: dorm.lokasi || "",
            status: isAsramaAktif(dorm) ? "Aktif" : "Nonaktif"
        });
    }
    return out;
}

export function findUnregisteredChildDorms(children = [], masterDorms = []) {
    const registeredKeys = new Set(
        masterDorms.map((d) => normalizeMasterKey(d?.nama)).filter(Boolean)
    );
    const missing = new Map();
    for (const child of children) {
        const raw = String(child?.asrama || "").trim().replace(/\s+/g, " ");
        const key = normalizeMasterKey(raw);
        if (key && !registeredKeys.has(key) && !missing.has(key)) {
            missing.set(key, raw);
        }
    }
    return [...missing.values()].sort((a, b) => a.localeCompare(b, "id", { sensitivity: "base" }));
}

export function extractMusyrifOptions(pegawaiList = [], directoryList = []) {
    const byUid = new Map();

    // Sumber utama: dokumen pegawai (bila user punya akses SDM)
    for (const emp of pegawaiList) {
        if (!emp || emp.jenis_akun === "anak") continue;
        const roles = Array.isArray(emp.roles) ? emp.roles : [emp.role].filter(Boolean);
        if (!roles.includes("Musyrif")) continue;
        const nama = String(emp.nama || "").trim();
        const uid = String(emp.id || emp.uid || "").trim();
        if (!uid || !nama) continue;
        byUid.set(uid, {
            uid,
            nama,
            asrama: String(emp.asrama || "").trim(),
            isImported: emp.jenis_akun === "impor"
        });
    }

    // Sumber pelengkap / non-SDM (Pengasuh): musyrif_direktori
    for (const entry of directoryList) {
        const uid = String(entry?.id || entry?.uid || "").trim();
        const nama = String(entry?.nama || "").trim();
        if (!uid || !nama || byUid.has(uid)) continue;
        byUid.set(uid, {
            uid,
            nama,
            asrama: String(entry?.asrama || "").trim(),
            isImported: false
        });
    }

    return [...byUid.values()].sort((a, b) =>
        a.nama.localeCompare(b.nama, "id", { sensitivity: "base" })
    );
}
