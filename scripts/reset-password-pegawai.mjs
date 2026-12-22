#!/usr/bin/env node
// scripts/reset-password-pegawai.mjs
// Skrip lokal Admin SDK untuk mereset password akun Firebase Auth pegawai
// ke password default yang ditentukan Super Admin (proyek: newmarkaz).
//
// Prasyarat (sekali saja):
//   1. npm install firebase-admin
//   2. Simpan file Service Account JSON proyek `newmarkaz` sebagai `serviceAccountKey.json`
//      (sudah masuk .gitignore agar tidak pernah ter-commit ke Git).
//
// Contoh pemakaian:
//   node scripts/reset-password-pegawai.mjs --email pegawai@yayasan.com
//   node scripts/reset-password-pegawai.mjs --email pegawai@yayasan.com --password "PasswordBaru123"
//   node scripts/reset-password-pegawai.mjs --uid <UID_PEGAWAI> --key ./path/to/key.json

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const EXPECTED_PROJECT_ID = "newmarkaz";

function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (token.startsWith("--")) {
            const key = token.slice(2);
            const next = argv[i + 1];
            if (!next || next.startsWith("--")) {
                args[key] = true;
            } else {
                args[key] = next;
                i += 1;
            }
        }
    }
    return args;
}

function askQuestion(promptText) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    return new Promise((resolve) => rl.question(promptText, (answer) => {
        rl.close();
        resolve(answer);
    }));
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const email = typeof args.email === "string" ? args.email.trim() : "";
    const uid = typeof args.uid === "string" ? args.uid.trim() : "";
    let newPassword = typeof args.password === "string" ? args.password : "";
    const keyPath = typeof args.key === "string"
        ? args.key
        : (process.env.GOOGLE_APPLICATION_CREDENTIALS || path.resolve(process.cwd(), "serviceAccountKey.json"));

    if (!email && !uid) {
        console.error("Gunakan --email <email@domain> atau --uid <UID_PEGAWAI>.");
        process.exit(1);
    }

    if (!fs.existsSync(keyPath)) {
        console.error(`File Service Account tidak ditemukan: ${keyPath}`);
        console.error("Unduh dari Firebase Console -> Project Settings -> Service Accounts -> Generate new private key.");
        process.exit(1);
    }

    const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    if (serviceAccount.project_id !== EXPECTED_PROJECT_ID && !args.force) {
        console.error(`Dibatalkan: project_id pada kunci (${serviceAccount.project_id}) bukan "${EXPECTED_PROJECT_ID}".`);
        console.error("Tambahkan --force hanya jika Anda benar-benar yakin.");
        process.exit(1);
    }

    if (!newPassword) {
        newPassword = (await askQuestion("Masukkan password baru / default (min. 6 karakter): ")).trim();
    }
    if (newPassword.length < 6) {
        console.error("Password minimal 6 karakter.");
        process.exit(1);
    }

    let admin;
    try {
        const mod = await import("firebase-admin");
        admin = mod.default || mod;
    } catch {
        console.error("Paket 'firebase-admin' belum terpasang. Jalankan: npm install firebase-admin");
        process.exit(1);
    }

    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });

    const authAdmin = admin.auth();
    const userRecord = uid
        ? await authAdmin.getUser(uid)
        : await authAdmin.getUserByEmail(email);

    await authAdmin.updateUser(userRecord.uid, { password: newPassword });
    console.log(`Berhasil! Password untuk ${userRecord.email || userRecord.uid} (UID: ${userRecord.uid}) telah diperbarui.`);

    if (!args["no-force-change"]) {
        try {
            const employeeRef = admin.firestore().collection("pegawai").doc(userRecord.uid);
            const employeeSnap = await employeeRef.get();
            if (employeeSnap.exists) {
                await employeeRef.update({ must_change_password: true });
                console.log("Status must_change_password diset ke true: pegawai wajib mengganti password saat login berikutnya.");
            } else {
                console.log("Catatan: dokumen pegawai belum ditemukan di Firestore, sehingga status must_change_password tidak diubah.");
            }
        } catch (fsError) {
            console.error("Peringatan: password Auth berhasil diperbarui, tetapi status must_change_password di Firestore gagal diperbarui:", fsError?.message || fsError);
        }
    } else {
        console.log("Opsi --no-force-change aktif: pegawai tidak dipaksa mengganti password.");
    }
    console.log("Sampaikan password baru secara pribadi dan minta pegawai segera menggantinya.");
    process.exit(0);
}

main().catch((error) => {
    console.error("Gagal mereset password:", error?.message || error);
    process.exit(1);
});
