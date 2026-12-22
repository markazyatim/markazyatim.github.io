// portal/js/utils/employee-schema.mjs
// Sumber tunggal (single source of truth) untuk skema biodata & tampilan Data Pegawai.
// Dipakai bersama oleh modul SDM (Tambah, Edit, Detail, Impor/Ekspor) dan Profil Saya.

export const EMPLOYEE_FIELD_LABELS = {
    nama: "Nama Lengkap",
    email: "Email Login",
    no_wa: "No. WhatsApp",
    role: "Jabatan Utama",
    roles: "Jabatan Aktif",
    asrama: "Asrama Pengasuh",
    nik: "NIK",
    tempat_lahir: "Tempat Lahir",
    tanggal_lahir: "Tanggal Lahir",
    jenis_kelamin: "Jenis Kelamin",
    pendidikan: "Pendidikan Terakhir",
    alamat: "Alamat Lengkap",
    kontak_darurat: "Kontak Darurat",
    jenis_akun: "Jenis Akun",
    created_at: "Tanggal Dibuat"
};

/**
 * 9 field biodata pribadi pegawai yang seragam di:
 * - Form Tambah Pegawai (sdm.js)
 * - Form Edit Pegawai (sdm.js)
 * - Form Profil Saya (profil-pegawai.js)
 * - Tampilan Detail & Impor/Ekspor
 * - firestore.rules (/pegawai/{uid})
 */
export const EMPLOYEE_BIODATA_FIELDS = [
    { key: "nama", label: "Nama Lengkap", type: "text", required: true, minLength: 2, placeholder: "Nama sesuai KTP" },
    { key: "no_wa", label: "Nomor WhatsApp", type: "tel", required: true, placeholder: "Contoh: 081234567890" },
    { key: "nik", label: "NIK", type: "text", required: false, inputMode: "numeric", placeholder: "16 digit NIK" },
    { key: "tempat_lahir", label: "Tempat Lahir", type: "text", required: false, placeholder: "Contoh: Kisaran" },
    { key: "tanggal_lahir", label: "Tanggal Lahir", type: "date", required: false },
    { key: "jenis_kelamin", label: "Jenis Kelamin", type: "select", required: false, options: ["Laki-laki", "Perempuan"] },
    { key: "pendidikan", label: "Pendidikan Terakhir", type: "text", required: false, placeholder: "Contoh: S1 Pendidikan" },
    { key: "kontak_darurat", label: "Kontak Darurat", type: "text", required: false, placeholder: "Nama & nomor darurat" },
    { key: "alamat", label: "Alamat Lengkap", type: "textarea", required: false, placeholder: "Alamat domisili saat ini", fullWidth: true }
];

export const EMPLOYEE_DETAIL_ORDER = [
    "nama",
    "email",
    "roles",
    "asrama",
    "no_wa",
    "nik",
    "tempat_lahir",
    "tanggal_lahir",
    "jenis_kelamin",
    "pendidikan",
    "kontak_darurat",
    "alamat",
    "jenis_akun"
];

export const EMPLOYEE_TRANSFER_FIELDS = [
    "nama",
    "email",
    "no_wa",
    "role",
    "roles",
    "asrama",
    "nik",
    "tempat_lahir",
    "tanggal_lahir",
    "jenis_kelamin",
    "alamat",
    "pendidikan",
    "kontak_darurat",
    "jenis_akun"
];

export function employeeLabelFor(field) {
    return EMPLOYEE_FIELD_LABELS[field]
        || String(field || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function normalizeEmployeeBiodataValues(rawValues = {}) {
    const out = {};
    EMPLOYEE_BIODATA_FIELDS.forEach((field) => {
        out[field.key] = String(rawValues[field.key] ?? "").trim();
    });
    return out;
}

export function escapeSchemaHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

export function renderBiodataFieldHtml(field, rawValue = "", { idPrefix = "emp", nameAttr = field.key, requiredOverride } = {}) {
    const value = String(rawValue ?? "");
    const inputId = `${idPrefix}-${field.key}`;
    const isRequired = requiredOverride !== undefined ? requiredOverride : Boolean(field.required);
    const reqAttr = isRequired ? " required" : "";
    const minAttr = field.minLength ? ` minlength="${field.minLength}"` : "";
    const modeAttr = field.inputMode ? ` inputmode="${field.inputMode}"` : "";
    const phAttr = field.placeholder ? ` placeholder="${escapeSchemaHtml(field.placeholder)}"` : "";
    const fullClass = field.fullWidth ? " form-field-full" : "";
    const requiredMark = isRequired ? ' <span class="req-mark" aria-hidden="true">*</span>' : "";

    let control = "";
    if (field.type === "textarea") {
        control = `<textarea id="${inputId}" name="${escapeSchemaHtml(nameAttr)}" rows="3"${phAttr}${reqAttr}>${escapeSchemaHtml(value)}</textarea>`;
    } else if (field.type === "select") {
        const preset = field.options || [];
        const hasLegacy = value && !preset.includes(value);
        const optionsHtml = [
            `<option value=""${value === "" ? " selected" : ""}>Belum dipilih</option>`,
            ...preset.map((opt) => `<option value="${escapeSchemaHtml(opt)}"${value === opt ? " selected" : ""}>${escapeSchemaHtml(opt)}</option>`),
            hasLegacy ? `<option value="${escapeSchemaHtml(value)}" selected>${escapeSchemaHtml(value)} (nilai tersimpan)</option>` : ""
        ].join("");
        control = `<select id="${inputId}" name="${escapeSchemaHtml(nameAttr)}"${reqAttr}>${optionsHtml}</select>`;
    } else {
        control = `<input id="${inputId}" name="${escapeSchemaHtml(nameAttr)}" type="${field.type}" value="${escapeSchemaHtml(value)}"${minAttr}${modeAttr}${phAttr}${reqAttr}>`;
    }

    return `<div class="form-group${fullClass}"><label for="${inputId}">${escapeSchemaHtml(field.label)}${requiredMark}</label>${control}</div>`;
}

export function buildLocalAvatarDataUri(name, size = 160) {
    const initials = String(name || "MY")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("") || "MY";
    const safeInitials = initials.replace(/[<>&"']/g, "");
    const fontSize = Math.round(size * 0.36);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b7a57"/><stop offset="100%" stop-color="#0f3d2e"/></linearGradient></defs><rect width="${size}" height="${size}" rx="${size / 2}" fill="url(#g)"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#f7e3a1" font-family="Plus Jakarta Sans,sans-serif" font-size="${fontSize}" font-weight="700">${safeInitials}</text></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
