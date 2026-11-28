import { db } from "../portal/js/config/firebase.js";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    query,
    where
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";

async function loadHomepageData() {
    const [websiteSnapshot, profileSnapshot, legalitasSnapshot, boardSnapshot, programSnapshot, reportSnapshot] = await Promise.all([
        getDoc(doc(db, "pengaturan", "website")),
        getDoc(doc(db, "pengaturan", "profil")),
        getDocs(query(collection(db, "legalitas_yayasan"), limit(100))),
        getDocs(query(collection(db, "pengurus_yayasan"), limit(100))),
        getDocs(query(collection(db, "program"), where("dipublikasikan", "==", true), limit(100))),
        getDocs(query(collection(db, "laporan_transparansi"), limit(100)))
    ]);

    return {
        website: websiteSnapshot.exists() ? websiteSnapshot.data() : {},
        profile: profileSnapshot.exists() ? profileSnapshot.data() : {},
        legalitas: legalitasSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })),
        pengurus: boardSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })),
        program: programSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })),
        reports: reportSnapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
    };
}

window.homepageDataReady = loadHomepageData();
