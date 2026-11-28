import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { auth, db } from "../config/firebase.js";
import { tampilkanNotifikasi } from "./ui.js";

export function pasangImporEkspor({
    root,
    collectionName,
    fields,
    required,
    fileName,
    ownerField,
    fieldLabels = {},
    numberFields = [],
    dateFields = [],
    serverTimestampFields = [],
    queryBuilder,
    validateRecord
}) {
    if (!root || root.querySelector(`[data-transfer="${collectionName}"]`)) return;

    const toolbar = document.createElement("div");
    toolbar.dataset.transfer = collectionName;
    toolbar.className = "data-transfer-toolbar";
    toolbar.innerHTML = `
        <button type="button" class="btn-primary" data-export-json>Ekspor JSON</button>
        <button type="button" class="btn-primary" data-export-xlsx>Ekspor Excel</button>
        <label class="btn-primary data-import-label" for="import-${collectionName}">Impor JSON / Excel</label>
        <input id="import-${collectionName}" type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import hidden>
    `;
    root.insertBefore(toolbar, root.children[1] || null);

    const importInput = toolbar.querySelector("[data-import]");
    const allowedFields = new Set(fields);

    async function readRecords() {
        if (ownerField && !auth.currentUser) throw new Error("Sesi login tidak ditemukan.");
        const recordsQuery = queryBuilder
            ? queryBuilder()
            : ownerField
            ? query(collection(db, collectionName), where(ownerField, "==", auth.currentUser.uid))
            : collection(db, collectionName);
        const snapshot = await getDocs(recordsQuery);
        return snapshot.docs.map((document) => ({
            id: document.id,
            ...document.data()
        }));
    }

    function downloadFile(content, type, extension) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${fileName}.${extension}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    toolbar.querySelector("[data-export-json]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const records = await readRecords();
            const exportRecords = records.map((record) => Object.fromEntries(
                fields.map((field) => [fieldLabels[field] || field, record[field] ?? ""])
            ));
            downloadFile(JSON.stringify(exportRecords, null, 2), "application/json", "json");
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
        button.disabled = true;
        try {
            if (!window.XLSX) throw new Error("Pustaka Excel gagal dimuat. Muat ulang halaman lalu coba kembali.");
            const records = await readRecords();
            const exportRecords = records.map((record) => Object.fromEntries(
                fields.map((field) => [fieldLabels[field] || field, record[field] ?? ""])
            ));
            const sheet = window.XLSX.utils.json_to_sheet(exportRecords);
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

    importInput.addEventListener("change", async () => {
        const file = importInput.files[0];
        importInput.value = "";
        if (!file) return;

        let imported = 0;
        try {
            if (ownerField && !auth.currentUser) throw new Error("Sesi login tidak ditemukan.");
            if (file.size > 5 * 1024 * 1024) {
                throw new Error("Ukuran file maksimal 5 MB.");
            }
            let records;
            if (/\.json$/i.test(file.name)) {
                const parsed = JSON.parse(await file.text());
                records = Array.isArray(parsed) ? parsed : parsed.data;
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
                fields.flatMap((field) => [
                    [field.toLowerCase(), field],
                    [(fieldLabels[field] || field).toLowerCase(), field]
                ])
            );
            const sanitizedRecords = records.map((record, index) => {
                if (!record || typeof record !== "object" || Array.isArray(record)) {
                    throw new Error(`Baris ${index + 1} bukan objek data yang valid.`);
                }
                const normalizedRecord = Object.fromEntries(Object.entries(record).map(([key, value]) => [
                    normalizedFields.get(key.trim().toLowerCase()) || key,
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
                sanitized.created_by = auth.currentUser.uid;
                sanitized.created_at = serverTimestampFields.includes("created_at")
                    ? serverTimestamp()
                    : new Date();
                if (ownerField) sanitized[ownerField] = auth.currentUser.uid;
                for (const field of numberFields) {
                    if (sanitized[field] !== undefined && sanitized[field] !== "") {
                        if (!Number.isFinite(Number(sanitized[field]))) {
                            throw new Error(`${fieldLabels[field] || field} pada baris ${index + 1} harus berupa angka.`);
                        }
                        sanitized[field] = Number(sanitized[field]);
                    }
                }
                for (const field of dateFields) {
                    const value = sanitized[field];
                    if (value instanceof Date && Number.isFinite(value.getTime())) {
                        sanitized[field] = value.toISOString().slice(0, 10);
                    }
                }
                const missingFields = required.filter(
                    (key) => sanitized[key] === undefined || sanitized[key] === null || sanitized[key] === ""
                );
                if (missingFields.length) {
                    throw new Error(`Kolom wajib kosong pada baris ${index + 1}: ${missingFields.join(", ")}.`);
                }
                validateRecord?.(sanitized, index);
                return sanitized;
            });

            for (const record of sanitizedRecords) {
                await addDoc(collection(db, collectionName), record);
                imported += 1;
            }
            tampilkanNotifikasi(`${imported} data berhasil diimpor.`, "success");
        } catch (error) {
            console.error(error);
            const progress = imported ? `${imported} data sempat diimpor. ` : "";
            tampilkanNotifikasi(`${progress}${error.message || "Gagal mengimpor data."}`, "error");
        }
    });
}

export function pasangImporEksporDokumen({
    root,
    documentPath,
    fields,
    fileName,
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
    root.insertBefore(toolbar, root.children[1] || null);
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
    const exportRecord = (record) => Object.fromEntries(fields.map((field) => [field, record[field] ?? ""]));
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
