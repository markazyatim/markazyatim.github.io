import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
    extractMusyrifOptions,
    findUnregisteredChildDorms,
    getSelectableAsrama,
    isAsramaAktif,
    normalizeMasterKey
} from "../portal/js/utils/master-data.mjs";

const rulesText = fs.readFileSync("firestore.rules", "utf8");

test("normalizeMasterKey trims, collapses spaces, and lowercases", () => {
    assert.equal(normalizeMasterKey("  Asrama   Putri A "), "asrama putri a");
});

test("getSelectableAsrama returns only active deduplicated dorms sorted by name", () => {
    const result = getSelectableAsrama([
        { id: "d2", nama: "Asrama Putra B", kategori: "Putra", status: "Aktif", kapasitas: 20 },
        { id: "d1", nama: "Asrama Al-Fatih", kategori: "Putra", status: "Aktif", kapasitas: 15 },
        { id: "d3", nama: " asrama al-fatih ", kategori: "Putra", status: "Aktif", kapasitas: 10 },
        { id: "d4", nama: "Asrama Lama", kategori: "Putri", status: "Nonaktif", kapasitas: 12 }
    ]);
    assert.deepEqual(result.map((d) => d.id), ["d1", "d2"]);
    assert.equal(isAsramaAktif({ status: "Nonaktif" }), false);
    assert.equal(isAsramaAktif({ status: "Aktif" }), true);
});

test("findUnregisteredChildDorms finds legacy child dorm names missing from master list", () => {
    const missing = findUnregisteredChildDorms(
        [
            { asrama: "Putra A" },
            { asrama: " putra a " },
            { asrama: "Putri Khadijah" },
            { asrama: "Lama Banget" },
            { asrama: "" }
        ],
        [
            { nama: "Putra A", status: "Aktif" },
            { nama: "Putri Khadijah", status: "Nonaktif" }
        ]
    );
    assert.deepEqual(missing, ["Lama Banget"]);
});

test("extractMusyrifOptions returns only Musyrif employees, skips Anak Asuh, and merges directory", () => {
    const options = extractMusyrifOptions(
        [
            { id: "u1", nama: "Ustadz Budi", role: "Musyrif", roles: ["Musyrif", "Pengasuh"], asrama: "Putra A" },
            { id: "u2", nama: "Pak Security", role: "Security", roles: ["Security"] },
            { id: "u3", nama: "Santri", role: "Anak Asuh", roles: ["Anak Asuh"], jenis_akun: "anak" },
            { id: "u4", nama: "Ustadz Ahmad", role: "Musyrif", roles: ["Musyrif"], jenis_akun: "impor" }
        ],
        [
            { id: "u1", nama: "Ustadz Budi Lama", asrama: "Putra A" },
            { id: "u5", nama: "Ustadzah Aisyah", asrama: "Putri B" }
        ]
    );
    assert.deepEqual(options.map((m) => m.uid), ["u4", "u1", "u5"]);
    assert.equal(options[0].isImported, true);
    assert.equal(options[1].nama, "Ustadz Budi");
    assert.equal(options[2].nama, "Ustadzah Aisyah");
});

test("firestore.rules defines asrama and musyrif_direktori collections with guarded writes", () => {
    assert.ok(rulesText.includes("match /asrama/{id}"));
    assert.ok(rulesText.includes("function validAsrama(data)"));
    assert.ok(rulesText.includes("match /musyrif_direktori/{uid}"));
    assert.ok(rulesText.includes("employeeHasRole(uid, 'Musyrif')"));
});
