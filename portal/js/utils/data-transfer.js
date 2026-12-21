import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { auth, db } from "../config/firebase.js";
import { tampilkanNotifikasi } from "./ui.js";
import { removeExactDuplicateRecords } from "./import-dedup.mjs?v=20261128-1";

function formatImportDate(value, field, rowIndex) {
    let date;
    if (value instanceof Date) {
        date = value;
    } else if (value && typeof value === "object" && Number.isFinite(value.seconds)) {
        date = new Date(value.seconds * 1000);
    } else if (typeof value === "number" && Number.isFinite(value)) {
        date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    } else if (typeof value === "string") {
        const dateText = value.trim().slice(0, 10);
        const parsed = new Date(`${dateText}T00:00:00.000Z`);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateText) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateText) {
            return dateText;
        }
    }

    if (!date || !Number.isFinite(date.getTime())) {
        throw new Error(`${field} pada baris ${rowIndex + 1} harus berupa tanggal yang valid.`);
    }
    const dateText = [
        date.getUTCFullYear(),
        String(date.getUTCMonth() + 1).padStart(2, "0"),
        String(date.getUTCDate()).padStart(2, "0")
    ].join("-");
    return dateText;
}

function formatExportValue(value, spreadsheet = false) {
    if (value === undefined || value === null) return "";
    if (value instanceof Date) return value.toISOString();
    if (value && typeof value.toDate === "function") return value.toDate().toISOString();
    if (Array.isArray(value)) {
        return spreadsheet ? value.join(", ") : value;
    }
    if (typeof value === "object") return JSON.stringify(value);
    return value;
}

function normalizeImportHeader(value) {
    return String(value).normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

const transferGroups = new WeakMap();
let transferGroupCounter = 0;

async function readCollectionRecords(config) {
    if (!auth.currentUser) throw new Error("Sesi login tidak ditemukan.");
    const recordsQuery = config.queryBuilder
        ? config.queryBuilder()
        : config.ownerField
            ? query(collection(db, config.collectionName), where(config.ownerField, "==", auth.currentUser.uid))
            : collection(db, config.collectionName);
    const snapshot = await getDocs(recordsQuery);
    return snapshot.docs.map((document) => ({
        id: document.id,
        ...document.data()
    }));
}

function downloadCollectionFile(fileName, content, type, extension) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mountCollectionToolbar(root, beforeSelector) {
    const groupId = `data-transfer-${++transferGroupCounter}`;
    const toolbar = document.createElement("div");
    toolbar.dataset.transferGroup = root.id || groupId;
    toolbar.className = "data-transfer-toolbar";
    toolbar.innerHTML = `
        <label class="data-transfer-select-label">
            <span>Pilih data</span>
            <select data-transfer-collection></select>
        </label>
        <div class="data-transfer-actions">
            <button type="button" class="btn-secondary btn-sm" data-export-json><i class="fas fa-file-code"></i> Ekspor JSON</button>
            <button type="button" class="btn-secondary btn-sm" data-export-xlsx><i class="fas fa-file-excel"></i> Ekspor Excel</button>
            <label class="btn-secondary btn-sm data-import-label" for="${groupId}-file"><i class="fas fa-file-arrow-up"></i> Impor JSON / Excel</label>
        </div>
        <input id="${groupId}-file" type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import hidden>
    `;

    const select = toolbar.querySelector("[data-transfer-collection]");
    const importInput = toolbar.querySelector("[data-import]");
    const title = document.createElement("strong");
    title.className = "data-transfer-title";
    title.textContent = "Impor / ekspor";
    toolbar.prepend(title);

    const state = {
        toolbar,
        select,
        importInput,
        title,
        configs: new Map()
    };
    const getActiveConfig = () => state.configs.get(select.value);
    const updateTitle = () => {
        const config = getActiveConfig();
        title.textContent = config ? `Impor / ekspor — ${config.label || config.fileName}` : "Impor / ekspor";
    };
    const insertBefore = beforeSelector ? root.querySelector(beforeSelector) : root.children[1] || null;
    const parent = insertBefore?.parentElement || root;
    parent.insertBefore(toolbar, insertBefore);

    select.addEventListener("change", updateTitle);
    toolbar.querySelector("[data-export-json]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const config = getActiveConfig();
        if (!config) return;
        button.disabled = true;
        try {
            const records = await readCollectionRecords(config);
            const exportRecords = records.map((record) => Object.fromEntries(
                config.fields.map((field) => [
                    config.fieldLabels?.[field] || field,
                    formatExportValue(record[field])
                ])
            ));
            downloadCollectionFile(config.fileName, JSON.stringify(exportRecords, null, 2), "application/json", "json");
            tampilkanNotifikasi(`${records.length} data berhasil diekspor.`, "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal mengekspor data. Periksa koneksi dan hak akses.", "error");
        } finally {
            button.disabled = false;
        }
    });

    toolbar.querySelector("[data-export-xlsx]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        const config = getActiveConfig();
        if (!config) return;
        button.disabled = true;
        try {
            if (!window.XLSX) throw new Error("Pustaka Excel gagal dimuat. Muat ulang halaman lalu coba kembali.");
            const records = await readCollectionRecords(config);
            const exportRecords = records.map((record) => Object.fromEntries(
                config.fields.map((field) => [
                    config.fieldLabels?.[field] || field,
                    formatExportValue(record[field], true)
                ])
            ));
            const sheet = window.XLSX.utils.json_to_sheet(exportRecords);
            const workbook = window.XLSX.utils.book_new();
            window.XLSX.utils.book_append_sheet(workbook, sheet, "Data");
            window.XLSX.writeFile(workbook, `${config.fileName}.xlsx`);
            tampilkanNotifikasi(`${records.length} data berhasil diekspor ke Excel.`, "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mengekspor Excel.", "error");
        } finally {
            button.disabled = false;
        }
    });

    importInput.addEventListener("change", async () => {
        const config = getActiveConfig();
        const file = importInput.files[0];
        importInput.value = "";
        if (config && file) await importCollectionFile(config, file);
    });

    return state;
}

async function importCollectionFile(config, file) {
    let imported = 0;
    let skippedDuplicates = 0;
    try {
        if (!auth.currentUser) throw new Error("Sesi login tidak ditemukan.");
        if (file.size > 5 * 1024 * 1024) {
            throw new Error("Ukuran file maksimal 5 MB.");
        }

        let records;
        if (/\.json$/i.test(file.name)) {
            const parsed = JSON.parse(await file.text());
            records = Array.isArray(parsed)
                ? parsed
                : parsed && Array.isArray(parsed.data)
                    ? parsed.data
                    : null;
        } else if (/\.xlsx$/i.test(file.name)) {
            if (!window.XLSX) throw new Error("Pustaka Excel gagal dimuat. Muat ulang halaman lalu coba kembali.");
            const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            if (!firstSheet) throw new Error("File Excel tidak memiliki lembar kerja.");
            records = window.XLSX.utils.sheet_to_json(firstSheet, { defval: "", raw: true });
        } else {
            throw new Error("Format file tidak didukung. Gunakan .xlsx atau .json.");
        }
        if (!Array.isArray(records) || records.length === 0 || records.length > 500) {
            throw new Error("File harus berisi 1–500 baris data dengan baris pertama sebagai nama kolom.");
        }

        const normalizedFields = new Map(
            config.fields.flatMap((field) => [
                [normalizeImportHeader(field), field],
                [normalizeImportHeader(config.fieldLabels?.[field] || field), field]
            ])
        );
        const allowedFields = new Set(config.fields);
        const sanitizedRecords = records.map((record, index) => {
            if (!record || typeof record !== "object" || Array.isArray(record)) {
                throw new Error(`Baris ${index + 1} bukan objek data yang valid.`);
            }
            const normalizedRecord = Object.fromEntries(Object.entries(record).map(([key, value]) => [
                normalizedFields.get(normalizeImportHeader(key)) || key,
                value
            ]));
            const unexpectedFields = Object.keys(normalizedRecord).filter(
                (key) => key !== "id" && !allowedFields.has(key)
            );
            if (unexpectedFields.length) {
                throw new Error(`Kolom Excel/JSON tidak dikenal pada baris ${index + 1}: ${unexpectedFields.join(", ")}.`);
            }
            const sanitized = Object.fromEntries(
                Object.entries(normalizedRecord).filter(([key]) => allowedFields.has(key))
            );
            Object.entries(sanitized).forEach(([key, value]) => {
                if (typeof value === "string") sanitized[key] = value.trim();
            });
            sanitized.created_by = auth.currentUser.uid;
            sanitized.created_at = config.serverTimestampFields?.includes("created_at")
                ? serverTimestamp()
                : new Date();
            if (config.defaultFields && typeof config.defaultFields === "object") {
                Object.entries(config.defaultFields).forEach(([key, val]) => {
                    if (sanitized[key] === undefined || sanitized[key] === "") {
                        sanitized[key] = val;
                    }
                });
            }
            if (config.ownerField) sanitized[config.ownerField] = auth.currentUser.uid;
            for (const field of config.numberFields || []) {
                if (typeof sanitized[field] === "string" && !sanitized[field].trim()) {
                    sanitized[field] = "";
                } else if (sanitized[field] !== undefined && sanitized[field] !== "") {
                    if (!Number.isFinite(Number(sanitized[field]))) {
                        throw new Error(`${config.fieldLabels?.[field] || field} pada baris ${index + 1} harus berupa angka.`);
                    }
                    sanitized[field] = Number(sanitized[field]);
                }
            }
            for (const field of config.booleanFields || []) {
                if (sanitized[field] !== undefined && sanitized[field] !== "") {
                    if (typeof sanitized[field] === "string") {
                        const value = sanitized[field].trim().toLowerCase();
                        if (!["true", "false", "1", "0"].includes(value)) {
                            throw new Error(`${config.fieldLabels?.[field] || field} pada baris ${index + 1} harus bernilai true/false atau 1/0.`);
                        }
                        sanitized[field] = value === "true" || value === "1";
                    } else if (typeof sanitized[field] !== "boolean") {
                        throw new Error(`${config.fieldLabels?.[field] || field} pada baris ${index + 1} harus bernilai true/false.`);
                    }
                }
            }
            for (const field of config.dateFields || []) {
                const value = sanitized[field];
                if (typeof value === "string" && !value.trim()) {
                    sanitized[field] = "";
                } else if (value !== undefined && value !== "") {
                    sanitized[field] = formatImportDate(value, field, index);
                }
            }
            for (const field of config.arrayFields || []) {
                if (sanitized[field] !== undefined && sanitized[field] !== "") {
                    const values = Array.isArray(sanitized[field])
                        ? sanitized[field]
                        : String(sanitized[field]).split(/[;,|]/);
                    sanitized[field] = values.map((value) => String(value).trim()).filter(Boolean);
                }
            }
            const missingFields = (config.required || []).filter(
                (key) => sanitized[key] === undefined || sanitized[key] === null || sanitized[key] === ""
            );
            if (missingFields.length) {
                throw new Error(`Kolom wajib kosong pada baris ${index + 1}: ${missingFields.join(", ")}.`);
            }
            if (config.omitEmptyOptionalFields) {
                const requiredSet = new Set(config.required || []);
                Object.keys(sanitized).forEach((key) => {
                    if (!requiredSet.has(key) && sanitized[key] === "") {
                        delete sanitized[key];
                    }
                });
            }
            config.validateRecord?.(sanitized, index);
            return sanitized;
        });

        const { uniqueRecords, duplicateCount } = removeExactDuplicateRecords(
            await readCollectionRecords(config),
            sanitizedRecords,
            {
                fields: config.fields,
                arrayFields: config.arrayFields,
                booleanFields: config.booleanFields,
                numberFields: config.numberFields,
                dateFields: config.dateFields
            }
        );
        skippedDuplicates = duplicateCount;

        for (const record of uniqueRecords) {
            await addDoc(collection(db, config.collectionName), record);
            imported += 1;
        }
        if (skippedDuplicates) {
            const message = imported
                ? `${imported} data baru berhasil diimpor; ${skippedDuplicates} data duplikat dilewati.`
                : `${skippedDuplicates} data sudah ada; tidak ada data baru yang diimpor.`;
            tampilkanNotifikasi(message, "success");
        } else {
            tampilkanNotifikasi(`${imported} data berhasil diimpor.`, "success");
        }
    } catch (error) {
        console.error(error);
        const progress = imported
            ? `${imported} data sempat diimpor${skippedDuplicates ? `; ${skippedDuplicates} duplikat dilewati` : ""}. `
            : "";
        tampilkanNotifikasi(`${progress}${error.message || "Gagal mengimpor data."}`, "error");
    }
}

export function pasangImporEkspor(config) {
    const { root, collectionName, label = config.fileName } = config;
    if (!root) return;

    let group = transferGroups.get(root);
    if (!group) {
        group = mountCollectionToolbar(root, config.beforeSelector);
        transferGroups.set(root, group);
    }
    if (group.configs.has(collectionName)) return;

    group.configs.set(collectionName, { ...config, label });
    const option = document.createElement("option");
    option.value = collectionName;
    option.textContent = label;
    group.select.appendChild(option);
    if (group.select.options.length === 1) {
        group.select.value = collectionName;
        group.title.textContent = `Impor / ekspor — ${label}`;
    }
}

export function pasangImporEksporDokumen({
    root,
    documentPath,
    fields,
    fileName,
    label = fileName,
    beforeSelector,
    numberFields = [],
    booleanFields = [],
    onImported
}) {
    const key = documentPath.join("/");
    if (!root || root.querySelector(`[data-document-transfer="${key}"]`)) return;
    const toolbar = document.createElement("div");
    toolbar.dataset.documentTransfer = key;
    toolbar.className = "data-transfer-toolbar";
    toolbar.innerHTML = `
        <button type="button" class="btn-primary" data-export-json>Ekspor JSON</button>
        <button type="button" class="btn-primary" data-export-xlsx>Ekspor Excel</button>
        <label class="btn-primary data-import-label" for="import-doc-${fileName}">Impor JSON / Excel</label>
        <input id="import-doc-${fileName}" type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import hidden>
    `;
    const toolbarTitle = document.createElement("strong");
    toolbarTitle.className = "data-transfer-title";
    toolbarTitle.textContent = `Impor / ekspor — ${label}`;
    toolbar.prepend(toolbarTitle);
    root.insertBefore(toolbar, beforeSelector ? root.querySelector(beforeSelector) : root.children[1] || null);
    const reference = doc(db, ...documentPath);
    const importInput = toolbar.querySelector("[data-import]");
    const downloadFile = (content, type, extension) => {
        const url = URL.createObjectURL(new Blob([content], { type }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `${fileName}.${extension}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const exportRecord = (record) => Object.fromEntries(
        fields.map((field) => [field, formatExportValue(record[field])])
    );
    toolbar.querySelector("[data-export-json]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const snapshot = await getDoc(reference);
            downloadFile(JSON.stringify(snapshot.exists() ? exportRecord(snapshot.data()) : {}, null, 2), "application/json", "json");
            tampilkanNotifikasi(snapshot.exists() ? "Pengaturan berhasil diekspor." : "Dokumen belum ada; file kosong diekspor.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal mengekspor pengaturan.", "error");
        } finally {
            button.disabled = false;
        }
    });
    toolbar.querySelector("[data-export-xlsx]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            if (!window.XLSX) throw new Error("Pustaka Excel gagal dimuat.");
            const snapshot = await getDoc(reference);
            const sheet = window.XLSX.utils.json_to_sheet([snapshot.exists() ? exportRecord(snapshot.data()) : {}]);
            const workbook = window.XLSX.utils.book_new();
            window.XLSX.utils.book_append_sheet(workbook, sheet, "Pengaturan");
            window.XLSX.writeFile(workbook, `${fileName}.xlsx`);
            tampilkanNotifikasi("Pengaturan berhasil diekspor ke Excel.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mengekspor Excel.", "error");
        } finally {
            button.disabled = false;
        }
    });
    importInput.addEventListener("change", async () => {
        const file = importInput.files[0];
        importInput.value = "";
        if (!file) return;
        try {
            if (!auth.currentUser) throw new Error("Sesi login tidak ditemukan.");
            if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran file maksimal 5 MB.");
            let record;
            if (/\.json$/i.test(file.name)) {
                const parsed = JSON.parse(await file.text());
                record = Array.isArray(parsed) ? parsed[0] : parsed;
            } else if (/\.xlsx$/i.test(file.name)) {
                if (!window.XLSX) throw new Error("Pustaka Excel gagal dimuat.");
                const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
                const sheet = workbook.Sheets[workbook.SheetNames[0]];
                record = sheet ? window.XLSX.utils.sheet_to_json(sheet, { defval: "", raw: true })[0] : null;
            } else {
                throw new Error("Format file tidak didukung. Gunakan .xlsx atau .json.");
            }
            if (!record || typeof record !== "object" || Array.isArray(record)) {
                throw new Error("File harus berisi satu baris/objek pengaturan.");
            }
            const unexpected = Object.keys(record).filter((field) => !fields.includes(field));
            if (unexpected.length) throw new Error(`Kolom tidak dikenal: ${unexpected.join(", ")}.`);
            const sanitized = Object.fromEntries(Object.entries(record).filter(([field]) => fields.includes(field)));
            numberFields.forEach((field) => {
                if (sanitized[field] !== undefined && sanitized[field] !== "") {
                    if (!Number.isFinite(Number(sanitized[field]))) throw new Error(`${field} harus berupa angka.`);
                    sanitized[field] = Number(sanitized[field]);
                }
            });
            booleanFields.forEach((field) => {
                if (sanitized[field] !== undefined && sanitized[field] !== "") {
                    if (typeof sanitized[field] === "string") {
                        const value = sanitized[field].trim().toLowerCase();
                        if (!["true", "false", "1", "0"].includes(value)) {
                            throw new Error(`${field} harus bernilai true/false atau 1/0.`);
                        }
                        sanitized[field] = value === "true" || value === "1";
                    } else if (typeof sanitized[field] !== "boolean") {
                        throw new Error(`${field} harus bernilai true/false.`);
                    }
                }
            });
            await setDoc(reference, {
                ...sanitized,
                updated_at: new Date().toISOString(),
                updated_by: auth.currentUser.uid
            }, { merge: true });
            onImported?.(sanitized);
            tampilkanNotifikasi("Pengaturan berhasil diimpor.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mengimpor pengaturan.", "error");
        }
    });
}


export function pasangEksporSaja({
    root,
    beforeSelector,
    getRecords,
    fields,
    fieldLabels,
    fileName,
    label = fileName
}) {
    if (!root || root.querySelector(`[data-export-only="${fileName}"]`)) return;
    const toolbar = document.createElement("div");
    toolbar.dataset.exportOnly = fileName;
    toolbar.className = "data-transfer-toolbar";
    toolbar.innerHTML = `
        <strong class="data-transfer-title">Ekspor — ${label}</strong>
        <div class="data-transfer-actions">
            <button type="button" class="btn-secondary btn-sm" data-export-json><i class="fas fa-file-code"></i> Ekspor JSON</button>
            <button type="button" class="btn-secondary btn-sm" data-export-xlsx><i class="fas fa-file-excel"></i> Ekspor Excel</button>
        </div>
    `;
    const insertBefore = beforeSelector ? root.querySelector(beforeSelector) : root.children[1] || null;
    const parent = insertBefore?.parentElement || root;
    parent.insertBefore(toolbar, insertBefore);

    const buildRows = (records, spreadsheet) => records.map((record) => Object.fromEntries(
        fields.map((field) => [
            fieldLabels?.[field] || field,
            formatExportValue(record[field], spreadsheet)
        ])
    ));

    toolbar.querySelector("[data-export-json]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const records = await getRecords();
            downloadCollectionFile(fileName, JSON.stringify(buildRows(records, false), null, 2), "application/json", "json");
            tampilkanNotifikasi(`${records.length} data berhasil diekspor.`, "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mengekspor data.", "error");
        } finally {
            button.disabled = false;
        }
    });

    toolbar.querySelector("[data-export-xlsx]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            if (!window.XLSX) throw new Error("Pustaka Excel gagal dimuat. Muat ulang halaman lalu coba kembali.");
            const records = await getRecords();
            const sheet = window.XLSX.utils.json_to_sheet(buildRows(records, true));
            const workbook = window.XLSX.utils.book_new();
            window.XLSX.utils.book_append_sheet(workbook, sheet, "Data");
            window.XLSX.writeFile(workbook, `${fileName}.xlsx`);
            tampilkanNotifikasi(`${records.length} data berhasil diekspor ke Excel.`, "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mengekspor Excel.", "error");
        } finally {
            button.disabled = false;
        }
    });
}
