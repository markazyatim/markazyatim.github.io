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

async function loadSection(name, load, fallback) {
    try {
        return { value: await load(), failed: false };
    } catch (error) {
        console.error(`Gagal memuat bagian ${name} pada beranda:`, error);
        return { value: fallback, failed: true };
    }
}

async function loadHomepageData() {
    const [website, profile, publicStats, legalitas, board, unitUsaha, program, reports] = await Promise.all([
        loadSection("pengaturan website", async () => {
            const snapshot = await getDoc(doc(db, "pengaturan", "website"));
            return snapshot.exists() ? snapshot.data() : {};
        }, {}),
        loadSection("statistik publik", async () => {
            const snapshot = await getDoc(doc(db, "statistik_publik", "website"));
            return snapshot.exists() ? snapshot.data() : null;
        }, null),
        loadSection("profil yayasan", async () => {
            const snapshot = await getDoc(doc(db, "pengaturan", "profil"));
            return snapshot.exists() ? snapshot.data() : {};
        }, {}),
        loadSection("legalitas", async () => {
            const snapshot = await getDocs(query(collection(db, "legalitas_yayasan"), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("pengurus", async () => {
            const snapshot = await getDocs(query(collection(db, "pengurus_yayasan"), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("unit usaha", async () => {
            const snapshot = await getDocs(query(collection(db, "unit_usaha"), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("program", async () => {
            const snapshot = await getDocs(query(collection(db, "program"), where("dipublikasikan", "==", true), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, []),
        loadSection("laporan transparansi", async () => {
            const snapshot = await getDocs(query(collection(db, "laporan_transparansi"), limit(100)));
            return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
        }, [])
    ]);

    const legacyBusiness = website.value.unit_usaha_nama && !website.value.multi_content_migrated
        ? [{
            nama: website.value.unit_usaha_nama,
            deskripsi: website.value.unit_usaha_deskripsi,
            url: website.value.unit_usaha_url,
            telepon: website.value.unit_usaha_telepon
        }]
        : [];
    const businessRecords = unitUsaha.failed ? [] : [...unitUsaha.value];
    if (!unitUsaha.failed && legacyBusiness.length
        && !businessRecords.some((item) => item.nama === legacyBusiness[0].nama)) {
        businessRecords.push(...legacyBusiness);
    }

    return {
        website: website.value,
        publicStats: publicStats.value,
        profile: profile.value,
        legalitas: legalitas.value,
        pengurus: board.value,
        unitUsaha: businessRecords,
        program: program.value,
        reports: reports.value,
        loadErrors: {
            website: website.failed,
            publicStats: publicStats.failed,
            profile: profile.failed,
            legalitas: legalitas.failed,
            pengurus: board.failed,
            unitUsaha: unitUsaha.failed,
            program: program.failed,
            reports: reports.failed
        }
    };
}

window.homepageDataReady = loadHomepageData();
