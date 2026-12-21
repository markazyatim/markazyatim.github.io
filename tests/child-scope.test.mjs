import test from "node:test";
import assert from "node:assert/strict";
import { filterChildrenForEmployee } from "../portal/js/utils/child-scope.mjs";

const children = [
    { id: "child-1", data: { nama: "Alya", musyrif: "Ustadz Ahmad", asrama: "Putri" } },
    { id: "child-2", data: { nama: "Bilal", musyrif_uid: "musyrif-1", asrama: "Putra" } },
    { id: "child-3", data: { nama: "Citra", musyrif: "Ustadz Lain", asrama: "Putri" } },
    { id: "child-4", data: { nama: "Dani", musyrif: "Ustadz Lain", asrama: "Putra" } }
];

test("Musyrif only sees children assigned by UID or matching legacy name", () => {
    const visible = filterChildrenForEmployee(children, {
        uid: "musyrif-1",
        employee: { nama: "Ustadz Ahmad", roles: ["Musyrif"] }
    });
    assert.deepEqual(visible.map(({ id }) => id), ["child-1", "child-2"]);
});

test("Pengasuh only sees children in the assigned dormitory", () => {
    const visible = filterChildrenForEmployee(children, {
        uid: "pengasuh-1",
        employee: { asrama: "Putri", roles: ["Pengasuh"] }
    });
    assert.deepEqual(visible.map(({ id }) => id), ["child-1", "child-3"]);
});

test("combined Musyrif and Pengasuh assignments are combined without exposing other children", () => {
    const visible = filterChildrenForEmployee(children, {
        uid: "musyrif-1",
        employee: { nama: "Ustadz Ahmad", asrama: "Putri", roles: ["Musyrif", "Pengasuh"] }
    });
    assert.deepEqual(visible.map(({ id }) => id), ["child-1", "child-2", "child-3"]);
});

test("missing Pengasuh assignment returns no children, while unrestricted roles keep the full list", () => {
    assert.deepEqual(filterChildrenForEmployee(children, {
        uid: "pengasuh-1",
        employee: { roles: ["Pengasuh"] }
    }), []);
    assert.deepEqual(filterChildrenForEmployee(children, {
        uid: "admin-1",
        employee: { roles: ["Super Admin"] }
    }), children);
});

test("excludes Alumni / Tidak Aktif children by default unless includeInactive is true", () => {
    const withInactive = [
        ...children,
        { id: "child-5", data: { nama: "Eka", asrama: "Putri", status: "Alumni / Tidak Aktif" } }
    ];
    assert.deepEqual(filterChildrenForEmployee(withInactive, {
        uid: "admin-1",
        employee: { roles: ["Super Admin"] }
    }).map(({ id }) => id), ["child-1", "child-2", "child-3", "child-4"]);
    assert.deepEqual(filterChildrenForEmployee(withInactive, {
        uid: "admin-1",
        employee: { roles: ["Super Admin"] }
    }, { includeInactive: true }).map(({ id }) => id), ["child-1", "child-2", "child-3", "child-4", "child-5"]);
});
