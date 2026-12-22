import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
    EMPLOYEE_BIODATA_FIELDS,
    EMPLOYEE_DETAIL_ORDER,
    EMPLOYEE_FIELD_LABELS,
    EMPLOYEE_TRANSFER_FIELDS,
    buildLocalAvatarDataUri,
    normalizeEmployeeBiodataValues,
    renderBiodataFieldHtml
} from "../portal/js/utils/employee-schema.mjs";

const rulesText = fs.readFileSync("firestore.rules", "utf8");

test("every employee biodata field appears in detail order, labels, and transfer fields", () => {
    EMPLOYEE_BIODATA_FIELDS.forEach((field) => {
        assert.ok(EMPLOYEE_DETAIL_ORDER.includes(field.key), `detail missing ${field.key}`);
        assert.ok(EMPLOYEE_TRANSFER_FIELDS.includes(field.key), `transfer missing ${field.key}`);
        assert.ok(EMPLOYEE_FIELD_LABELS[field.key], `label missing ${field.key}`);
    });
});

test("every writable employee field is allowed in firestore.rules pegawai create and update", () => {
    const createBlock = rulesText.match(/match \/pegawai\/\{uid\}[\s\S]*?allow create: if isSuperAdmin\(\)[\s\S]*?hasOnly\(\[([\s\S]*?)\]\)/);
    const updateBlock = rulesText.match(/match \/pegawai\/\{uid\}[\s\S]*?allow update: if isSuperAdmin\(\)[\s\S]*?affectedKeys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/);
    assert.ok(createBlock && updateBlock, "pegawai rules blocks must exist");
    const parseKeys = (raw) => new Set([...raw.matchAll(/'([^']+)'/g)].map((m) => m[1]));
    const createKeys = parseKeys(createBlock[1]);
    const updateKeys = parseKeys(updateBlock[1]);

    EMPLOYEE_BIODATA_FIELDS.forEach(({ key }) => {
        assert.ok(createKeys.has(key), `create missing ${key}`);
        assert.ok(updateKeys.has(key), `update missing ${key}`);
    });
});

test("renderBiodataFieldHtml preserves legacy select values and escapes HTML", () => {
    const genderField = EMPLOYEE_BIODATA_FIELDS.find((f) => f.key === "jenis_kelamin");
    const html = renderBiodataFieldHtml(genderField, 'Lainnya"<x>', { idPrefix: "test" });
    assert.ok(html.includes('nilai tersimpan'));
    assert.ok(!html.includes('"<x>'));
    assert.ok(html.includes('&quot;&lt;x&gt;'));
});

test("normalizeEmployeeBiodataValues trims all 9 biodata fields", () => {
    const normalized = normalizeEmployeeBiodataValues({
        nama: "  Budi Santoso  ",
        no_wa: " 08123 ",
        tempat_lahir: " Kisaran ",
        tanggal_lahir: "1995-05-01"
    });
    assert.equal(Object.keys(normalized).length, EMPLOYEE_BIODATA_FIELDS.length);
    assert.equal(normalized.nama, "Budi Santoso");
    assert.equal(normalized.no_wa, "08123");
    assert.equal(normalized.tempat_lahir, "Kisaran");
    assert.equal(normalized.nik, "");
});

test("buildLocalAvatarDataUri returns self-contained SVG data URI with initials", () => {
    const uri = buildLocalAvatarDataUri("Ahmad Fauzi");
    assert.ok(uri.startsWith("data:image/svg+xml;charset=UTF-8,"));
    assert.ok(decodeURIComponent(uri).includes(">AF<"));
});

test("first-login mandatory password change is allowed for all employees in firestore.rules and wired in SDM/login", () => {
    const pegawaiSection = rulesText.match(/match \/pegawai\/\{uid\}([\s\S]*?)match \/anak\/\{id\}/)?.[1] || "";
    assert.ok(pegawaiSection.includes("'must_change_password'"), "pegawai rules must mention must_change_password");
    assert.ok(
        !pegawaiSection.includes("employeeHasRole(uid, 'Anak Asuh')\n              && resource.data.get('must_change_password', false) == true"),
        "self-clear of must_change_password must not be restricted to Anak Asuh only"
    );
    assert.ok(
        /resource\.data\.get\('must_change_password',\s*false\)\s*==\s*true\s*&&\s*request\.resource\.data\.must_change_password\s*==\s*false/.test(pegawaiSection),
        "owner must be allowed to change must_change_password from true to false"
    );

    const superAdminUpdateBlock = pegawaiSection.match(/allow update: if isSuperAdmin\(\)[\s\S]*?affectedKeys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/);
    assert.ok(superAdminUpdateBlock?.[1]?.includes("'must_change_password'"), "Super Admin update must allow must_change_password");

    const sdmText = fs.readFileSync("portal/js/modules/sdm.js", "utf8");
    assert.ok(sdmText.includes("must_change_password: true"), "new employees created in SDM must have must_change_password: true");

    const loginText = fs.readFileSync("portal/js/auth/login.js", "utf8");
    assert.ok(loginText.includes("export async function gantiPasswordWajib"), "login.js must export gantiPasswordWajib");
    assert.ok(loginText.includes("must_change_password: false"), "gantiPasswordWajib must clear must_change_password");

    const appText = fs.readFileSync("portal/js/app.js", "utf8");
    assert.ok(appText.includes("layar-ganti-password") && appText.includes("showForcePasswordScreen"), "app.js must gate login with mandatory password screen");
});
