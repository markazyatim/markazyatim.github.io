import test from "node:test";
import assert from "node:assert/strict";
import { calculatePublicStatistics } from "../portal/js/utils/public-statistics-logic.mjs";

test("counts all child records and distinct non-empty dormitory names", () => {
    assert.deepEqual(calculatePublicStatistics([
        { asrama: "Putra" },
        { asrama: " putra " },
        { asrama: "Putri" },
        { asrama: "" },
        { asrama: "Asrama Lama", status: "Alumni / Tidak Aktif" }
    ], [], new Date("2026-11-29T00:00:00.000Z")), {
        anakAsuh: 4,
        asramaBinaan: 2,
        donaturAktif: 0,
        donaturAktifPeriodeHari: 90
    });
});

test("prefers active registered master dorms over legacy child dorm text", () => {
    assert.deepEqual(calculatePublicStatistics(
        [
            { asrama: "Asrama Lama" },
            { asrama: "Asrama Lama", status: "Alumni / Tidak Aktif" }
        ],
        [],
        new Date("2026-11-29T00:00:00.000Z"),
        [
            { nama: "Asrama Putra A", status: "Aktif" },
            { nama: " asrama putra a ", status: "Aktif" },
            { nama: "Asrama Putri B", status: "Aktif" },
            { nama: "Asrama Renovasi", status: "Nonaktif" }
        ]
    ), {
        anakAsuh: 1,
        asramaBinaan: 2,
        donaturAktif: 0,
        donaturAktifPeriodeHari: 90
    });
});

test("counts unique approved donors within 90 days using WhatsApp or name", () => {
    assert.deepEqual(calculatePublicStatistics([], [
        { nama_donatur: "A", no_wa: "0812-3456", status: "Disetujui", tanggal: "2026-11-28" },
        { nama_donatur: "Someone Else", no_wa: "+62 812-3456", status: "Disetujui", tanggal: "2026-11-20" },
        { nama_donatur: "B", no_wa: "", status: "Disetujui", tanggal: "2026-08-31" },
        { nama_donatur: "C", no_wa: "", status: "Menunggu Verifikasi", tanggal: "2026-11-28" },
        { nama_donatur: "D", no_wa: "", status: "Disetujui", tanggal: "2026-08-30" },
        { nama_donatur: "", no_wa: "", status: "Disetujui", tanggal: "2026-11-28" }
    ], new Date("2026-11-29T00:00:00.000Z")), {
        anakAsuh: 0,
        asramaBinaan: 0,
        donaturAktif: 2,
        donaturAktifPeriodeHari: 90
    });
});
