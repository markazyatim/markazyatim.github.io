import test from "node:test";
import assert from "node:assert/strict";
import { removeExactDuplicateRecords } from "../portal/js/utils/import-dedup.mjs";

test("skips existing and repeated rows, ignoring generated metadata", () => {
    const existing = [{
        nama: "Aisyah",
        roles: ["Bendahara", "Tata Usaha"],
        nominal: 50000,
        tanggal: "2026-01-10",
        created_at: new Date("2026-01-11")
    }];
    const incoming = [
        {
            nama: " Aisyah ",
            roles: "Bendahara, Tata Usaha",
            nominal: "50000",
            tanggal: new Date("2026-01-10"),
            created_at: new Date("2026-02-01")
        },
        {
            nama: "Aisyah",
            roles: ["Bendahara", "Tata Usaha"],
            nominal: 50000,
            tanggal: "2026-01-10"
        },
        {
            nama: "Aisyah",
            roles: ["Bendahara", "Tata Usaha"],
            nominal: 75000,
            tanggal: "2026-01-10"
        }
    ];

    const result = removeExactDuplicateRecords(existing, incoming, {
        fields: ["nama", "roles", "nominal", "tanggal", "created_at"],
        arrayFields: ["roles"],
        numberFields: ["nominal"],
        dateFields: ["tanggal"]
    });

    assert.equal(result.duplicateCount, 2);
    assert.equal(result.uniqueRecords.length, 1);
    assert.equal(result.uniqueRecords[0].nominal, 75000);
});

test("keeps records that differ in a business field", () => {
    const result = removeExactDuplicateRecords(
        [{ nama: "Rina", nominal: 10000 }],
        [{ nama: "Rina", nominal: 20000 }],
        { fields: ["nama", "nominal"], numberFields: ["nominal"] }
    );

    assert.equal(result.duplicateCount, 0);
    assert.equal(result.uniqueRecords.length, 1);
});

test("normalizes imported booleans and omitted false defaults", () => {
    const result = removeExactDuplicateRecords(
        [{ nama: "Program", dipublikasikan: false }],
        [{ nama: "Program" }, { nama: "Berita", dipublikasikan: "true" }],
        { fields: ["nama", "dipublikasikan"], booleanFields: ["dipublikasikan"] }
    );

    assert.equal(result.duplicateCount, 1);
    assert.deepEqual(result.uniqueRecords, [{ nama: "Berita", dipublikasikan: "true" }]);
});
