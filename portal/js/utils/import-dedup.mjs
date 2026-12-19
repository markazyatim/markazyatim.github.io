const DEFAULT_IGNORED_FIELDS = ["id", "created_at", "updated_at", "created_by", "updated_by"];

function normalizeValue(value, field, options) {
    if (options.booleanFields.has(field)) {
        if (value === undefined || value === null || value === "") return false;
        if (typeof value === "boolean") return value;
        const normalized = String(value).trim().toLowerCase();
        return normalized === "true" || normalized === "1";
    }

    if (value === undefined || value === null || value === "") return "";

    if (options.arrayFields.has(field)) {
        const values = Array.isArray(value) ? value : String(value).split(/[;,|]/);
        return values.map((item) => String(item).trim()).filter(Boolean);
    }

    if (options.numberFields.has(field)) {
        const number = Number(value);
        return Number.isFinite(number) ? number : String(value).trim();
    }

    if (options.dateFields.has(field)) {
        const date = value instanceof Date
            ? value
            : typeof value.toDate === "function"
                ? value.toDate()
                : Number.isFinite(value.seconds)
                    ? new Date(value.seconds * 1000)
                    : null;
        if (date && Number.isFinite(date.getTime())) return date.toISOString().slice(0, 10);
        return String(value).trim().slice(0, 10);
    }

    if (Array.isArray(value)) {
        return value.map((item) => normalizeValue(item, field, options));
    }

    if (typeof value === "object") {
        return Object.fromEntries(
            Object.keys(value).sort().map((key) => [key, normalizeValue(value[key], key, options)])
        );
    }

    return typeof value === "string" ? value.trim() : value;
}

export function removeExactDuplicateRecords(existingRecords, incomingRecords, {
    fields,
    ignoredFields = [],
    arrayFields = [],
    booleanFields = [],
    numberFields = [],
    dateFields = []
}) {
    const ignored = new Set([...DEFAULT_IGNORED_FIELDS, ...ignoredFields]);
    const comparableFields = fields.filter((field) => !ignored.has(field));
    const options = {
        arrayFields: new Set(arrayFields),
        booleanFields: new Set(booleanFields),
        numberFields: new Set(numberFields),
        dateFields: new Set(dateFields)
    };
    const fingerprint = (record) => JSON.stringify(
        comparableFields.map((field) => [field, normalizeValue(record[field], field, options)])
    );
    const knownRecords = new Set(existingRecords.map(fingerprint));
    const uniqueRecords = [];
    let duplicateCount = 0;

    incomingRecords.forEach((record) => {
        const key = fingerprint(record);
        if (knownRecords.has(key)) {
            duplicateCount += 1;
            return;
        }
        knownRecords.add(key);
        uniqueRecords.push(record);
    });

    return { uniqueRecords, duplicateCount };
}
