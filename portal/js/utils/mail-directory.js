import { db } from "../config/firebase.js";
import { doc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

const DEFAULT_EMAIL_ROLES = [
    "Super Admin", "Tata Usaha", "Bendahara", "Pengasuh", "Musyrif", "Security", "Anak Asuh"
];

export function roleCanUseInternalMail(role, configuredRoles = {}) {
    const roles = Array.isArray(role) ? role : [role];
    return roles.some((item) => {
        if (item === "Super Admin") return true;
        if (Object.hasOwn(configuredRoles, item)) {
            return Array.isArray(configuredRoles[item]) && configuredRoles[item].includes("email");
        }
        return DEFAULT_EMAIL_ROLES.includes(item);
    });
}

export async function syncEmployeeMailDirectory(uid, data) {
    if (!uid || !data?.nama || !data?.email || !data?.role) return;
    await setDoc(doc(db, "pegawai_email", uid), {
        nama: data.nama,
        email: data.email,
        role: data.role,
        roles: Array.isArray(data.roles) ? data.roles : [data.role],
        updated_at: serverTimestamp()
    });
}
