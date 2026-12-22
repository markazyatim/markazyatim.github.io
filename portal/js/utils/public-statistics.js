import { auth, db } from "../config/firebase.js";
import {
    doc,
    getDoc,
    serverTimestamp,
    setDoc
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { calculatePublicStatistics } from "./public-statistics-logic.mjs?v=20261222-2";
import { tampilkanNotifikasi } from "./ui.js?v=20261221-5";

const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;
const STAT_FIELDS = ["anakAsuh", "asramaBinaan", "donaturAktif", "donaturAktifPeriodeHari"];

let currentUserId = null;
let profileCheck = null;
let children = null;
let donations = null;
let masterDorms = null;
let lastPublished = null;
let publishQueued = false;
let activePublish = null;
let expiryTimer = null;
let scheduledErrorReported = false;

function sameStatistics(first, second) {
    return STAT_FIELDS.every((field) => first?.[field] === second[field]);
}

async function userIsSuperAdmin(userId) {
    if (currentUserId !== userId) {
        currentUserId = userId;
        profileCheck = null;
        children = null;
        donations = null;
        masterDorms = null;
        lastPublished = null;
        publishQueued = false;
        activePublish = null;
        if (expiryTimer) window.clearInterval(expiryTimer);
        expiryTimer = null;
    }

    if (!profileCheck) {
        profileCheck = getDoc(doc(db, "pegawai", userId)).then((snapshot) => {
            if (!snapshot.exists()) return false;
            const profile = snapshot.data();
            return profile.role === "Super Admin"
                || profile.roles?.includes("Super Admin");
        });
    }
    return profileCheck;
}

async function publishStatistics() {
    const user = auth.currentUser;
    if (!user || user.uid !== currentUserId || children === null || donations === null) return;
    if (!await userIsSuperAdmin(user.uid)) return;

    const statistics = calculatePublicStatistics(children, donations, new Date(), masterDorms);
    if (sameStatistics(lastPublished, statistics)) return;

    await setDoc(doc(db, "statistik_publik", "website"), {
        ...statistics,
        updatedAt: serverTimestamp()
    });
    lastPublished = statistics;
    scheduledErrorReported = false;
}

function enqueuePublish() {
    if (activePublish) {
        publishQueued = true;
        return activePublish;
    }

    const currentPublish = publishStatistics();
    activePublish = currentPublish;
    return currentPublish.finally(() => {
        if (activePublish === currentPublish) activePublish = null;
        if (publishQueued) {
            publishQueued = false;
            enqueuePublish().catch((error) => {
                console.error("Pembaruan statistik publik yang tertunda gagal:", error);
                if (!scheduledErrorReported) {
                    scheduledErrorReported = true;
                    tampilkanNotifikasi("Statistik publik gagal diperbarui.", "error");
                }
            });
        }
    });
}

function requestPublish() {
    enqueuePublish().catch((error) => {
        console.error("Pembaruan berkala statistik publik gagal:", error);
        if (!scheduledErrorReported) {
            scheduledErrorReported = true;
            tampilkanNotifikasi("Statistik publik gagal diperbarui secara berkala.", "error");
        }
    });
}

async function updateSourceStatistics(source, snapshot) {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const user = auth.currentUser;
    if (!user || !await userIsSuperAdmin(user.uid) || auth.currentUser?.uid !== user.uid) return;

    const records = snapshot.docs.map((item) => item.data());
    if (source === "children") children = records;
    else if (source === "donations") donations = records;
    else if (source === "dorms") masterDorms = records;

    if (children !== null && donations !== null && !expiryTimer) {
        expiryTimer = window.setInterval(requestPublish, REFRESH_INTERVAL_MS);
    }
    await enqueuePublish();
}

export function updatePublicStatisticsFromChildren(snapshot) {
    return updateSourceStatistics("children", snapshot);
}

export function updatePublicStatisticsFromDonations(snapshot) {
    return updateSourceStatistics("donations", snapshot);
}

export function updatePublicStatisticsFromDorms(snapshot) {
    return updateSourceStatistics("dorms", snapshot);
}
