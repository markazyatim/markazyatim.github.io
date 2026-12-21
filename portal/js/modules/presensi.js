import { auth, db } from "../config/firebase.js";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    onSnapshot,
    orderBy,
    query,
    where
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { uploadImageToCloudinary } from "../config/cloud.js";
import { ambilLokasiGPS } from "../utils/hardware.js";
import { setTombolLoading, tampilkanNotifikasi } from "../utils/ui.js?v=20261221-5";
import { pasangEksporSaja } from "../utils/data-transfer.js?v=20261221-5";

const KUNCI_KONFIGURASI = "presensi";
const KOLEKSI_PRESENSI = "presensi_pegawai";
let unsubscribePresensiList;
let unsubscribePresensiConfig;

function getTodayYmd() {
    return new Date().toLocaleDateString("sv-SE");
}

export async function initPresensi() {
    unsubscribePresensiList?.();
    unsubscribePresensiConfig?.();
    const view = document.getElementById("view-presensi");
    const user = auth.currentUser;
    if (!user) return;

    const pegawaiSnapshot = await getDoc(doc(db, "pegawai", user.uid));
    const pegawai = pegawaiSnapshot.exists() ? pegawaiSnapshot.data() : {};
    const role = pegawai.role || "";
    const isAdmin = pegawai.role === "Super Admin" || pegawai.roles?.includes("Super Admin");

    view.innerHTML = `
        <div class="presensi-heading">
            <div>
                <p class="presensi-eyebrow">KEHADIRAN PEGAWAI</p>
                <h2>Presensi Pegawai</h2>
                <p class="text-muted">Catat kehadiran dengan waktu dan verifikasi lokasi/kamera sesuai pengaturan yayasan.</p>
            </div>
            <div class="presensi-date"><i class="fas fa-calendar-day"></i> ${new Date().toLocaleDateString("id-ID", { dateStyle: "full" })}</div>
        </div>
        <div class="presensi-layout">
            <section class="card presensi-card">
                <div class="presensi-card-icon"><i class="fas fa-fingerprint"></i></div>
                <h3>Catat kehadiran</h3>
                <p id="presensi-status" class="text-muted">Memeriksa status presensi hari ini...</p>
                <div id="presensi-kamera-wrap" class="presensi-kamera hidden">
                    <video id="presensi-video" autoplay playsinline muted></video>
                    <canvas id="presensi-canvas" class="hidden"></canvas>
                    <p>Pastikan wajah terlihat jelas sebelum mengambil foto. Foto dikompres sebelum upload.</p>
                    <button id="btn-ambil-foto" type="button" class="btn-primary">Ambil Foto</button>
                </div>
                <div id="presensi-foto-status" class="presensi-foto-status hidden"></div>
                <button id="btn-presensi" type="button" class="btn-primary w-100" disabled>
                    <i class="fas fa-location-dot"></i> Memuat pengaturan...
                </button>
                <p class="presensi-privacy"><i class="fas fa-lock"></i> Kamera dan lokasi hanya digunakan saat Anda menekan tombol presensi.</p>
            </section>
            <section class="card presensi-rules-card">
                <div class="presensi-section-title" style="margin-bottom:0;">
                    <div><p class="presensi-eyebrow">KETENTUAN AKTIF</p><h3>Syarat Presensi Hari Ini</h3></div>
                    <i class="fas fa-shield-halved"></i>
                </div>
                <ul class="presensi-rule-list">
                    <li><span>Akun pegawai</span><strong>${escapeHtml(pegawai.nama || user.email || "Pegawai")}</strong></li>
                    <li><span>Verifikasi kamera</span><strong id="presensi-rule-kamera">Memuat...</strong></li>
                    <li><span>Batas lokasi GPS</span><strong id="presensi-rule-gps">Memuat...</strong></li>
                    <li><span>Mode rekap</span><strong>${isAdmin ? "Semua pegawai (Super Admin)" : "Riwayat pribadi"}</strong></li>
                </ul>
                <p class="text-muted" style="font-size:12px;">Pengaturan kamera dan radius lokasi dapat diubah oleh Super Admin pada menu <strong>Pengaturan</strong>.</p>
            </section>
        </div>
        <section class="card presensi-history" id="presensi-history-card">
            <div class="presensi-section-title">
                <div><p class="presensi-eyebrow">${isAdmin ? "REKAP PEGAWAI" : "RIWAYAT SAYA"}</p><h3>Riwayat presensi</h3></div>
                <span id="presensi-total" class="presensi-count">Memuat...</span>
            </div>
            <div class="table-filter-bar">
                ${isAdmin ? `<input type="search" id="presensi-filter-search" placeholder="Cari nama pegawai atau jabatan..." aria-label="Cari riwayat presensi">` : ""}
                <input type="date" id="presensi-filter-date" aria-label="Filter tanggal presensi">
                <button type="button" id="presensi-filter-clear" class="btn-secondary" style="min-height:38px;padding:6px 11px;">Reset Filter</button>
                <span id="presensi-filter-count" class="table-filter-count"></span>
            </div>
            <div class="table-scroll">
                <table class="table">
                    <thead><tr>${isAdmin ? "<th>Pegawai</th>" : ""}<th>Tanggal & Waktu</th><th>Status lokasi</th><th>Verifikasi foto</th></tr></thead>
                    <tbody id="tabel-presensi"><tr><td colspan="${isAdmin ? 4 : 3}" class="text-center text-muted">Memuat data...</td></tr></tbody>
                </table>
            </div>
        </section>
    `;

    const configRef = doc(db, "pengaturan", KUNCI_KONFIGURASI);
    let pengaturan = { kameraAktif: false, gpsAktif: false, latitude: null, longitude: null, radius: null };
    const renderActiveRules = () => {
        const kameraEl = document.getElementById("presensi-rule-kamera");
        const gpsEl = document.getElementById("presensi-rule-gps");
        if (kameraEl) kameraEl.textContent = pengaturan.kameraAktif ? "Wajib foto selfie" : "Tidak diwajibkan";
        if (gpsEl) {
            gpsEl.textContent = pengaturan.gpsAktif
                ? `Wajib dalam radius ${Number(pengaturan.radius) || "-"} m`
                : "Tidak dibatasi lokasi";
        }
    };
    unsubscribePresensiConfig = onSnapshot(configRef, (configSnapshot) => {
        pengaturan = configSnapshot.exists()
            ? { kameraAktif: false, gpsAktif: false, latitude: null, longitude: null, radius: null, ...configSnapshot.data() }
            : { kameraAktif: false, gpsAktif: false, latitude: null, longitude: null, radius: null };
        renderActiveRules();
    }, (error) => {
        console.error(error);
        renderActiveRules();
        tampilkanNotifikasi("Gagal memuat pengaturan presensi.", "error");
    });

    const btnPresensi = document.getElementById("btn-presensi");
    const status = document.getElementById("presensi-status");
    const kameraWrap = document.getElementById("presensi-kamera-wrap");
    const fotoStatus = document.getElementById("presensi-foto-status");
    let cameraStream = null;
    let fotoPresensi = null;
    let sudahPresensi = false;

    function updatePresensiButton() {
        btnPresensi.disabled = sudahPresensi;
        btnPresensi.style.opacity = "1";
        btnPresensi.innerHTML = sudahPresensi
            ? '<i class="fas fa-circle-check"></i> Presensi hari ini tercatat'
            : cameraStream
                ? '<i class="fas fa-camera"></i> Lanjutkan Presensi'
                : '<i class="fas fa-location-dot"></i> Presensi Sekarang';
    }

    let allAttendanceRecords = [];
    const searchInput = document.getElementById("presensi-filter-search");
    const dateFilter = document.getElementById("presensi-filter-date");
    const clearFilterBtn = document.getElementById("presensi-filter-clear");
    const filterCountLabel = document.getElementById("presensi-filter-count");

    pasangEksporSaja({
        root: document.getElementById("presensi-history-card"),
        beforeSelector: ".table-filter-bar",
        getRecords: async () => allAttendanceRecords,
        fields: isAdmin
            ? ["tanggal", "waktu", "nama_pegawai", "role", "status_lokasi", "jarak_meter", "url_foto"]
            : ["tanggal", "waktu", "status_lokasi", "jarak_meter", "url_foto"],
        fieldLabels: {
            tanggal: "Tanggal",
            waktu: "Waktu",
            nama_pegawai: "Nama Pegawai",
            role: "Jabatan",
            status_lokasi: "Status Lokasi",
            jarak_meter: "Jarak (meter)",
            url_foto: "URL Foto"
        },
        fileName: isAdmin ? "rekap-presensi-pegawai" : "riwayat-presensi-saya",
        label: isAdmin ? "Rekap Presensi Pegawai" : "Riwayat Presensi Saya"
    });

    const renderAttendanceTable = () => {
        const table = document.getElementById("tabel-presensi");
        if (!table) return;
        const keyword = (searchInput?.value || "").trim().toLowerCase();
        const dateVal = dateFilter?.value || "";
        const filtered = allAttendanceRecords.filter((data) => {
            if (dateVal && data.tanggal !== dateVal) return false;
            if (keyword) {
                const hay = `${data.nama_pegawai || ""} ${data.role || ""} ${data.status_lokasi || ""}`.toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });
        if (filterCountLabel) {
            filterCountLabel.textContent = allAttendanceRecords.length
                ? `Menampilkan ${filtered.length} dari ${allAttendanceRecords.length} catatan`
                : "";
        }
        if (!filtered.length) {
            table.innerHTML = `<tr><td colspan="${isAdmin ? 4 : 3}" class="text-center text-muted">${allAttendanceRecords.length ? "Tidak ada catatan yang cocok dengan filter." : "Belum ada data"}</td></tr>`;
            return;
        }
        table.innerHTML = "";
        const fragment = document.createDocumentFragment();
        filtered.forEach((data) => {
            const row = document.createElement("tr");
            const safePhotoUrl = /^https:\/\//i.test(String(data.url_foto || "")) ? data.url_foto : "";
            row.innerHTML = `
                ${isAdmin ? `<td><strong>${escapeHtml(data.nama_pegawai || "Pegawai")}</strong><br><small>${escapeHtml(data.role || "")}</small></td>` : ""}
                <td>${escapeHtml(data.tanggal || "-")} · ${escapeHtml(data.waktu || "-")}</td>
                <td>${escapeHtml(data.status_lokasi || "Lokasi tidak diwajibkan")}${Number.isFinite(data.jarak_meter) ? `<br><small>${Math.round(data.jarak_meter)} meter dari kantor</small>` : ""}</td>
                <td>${safePhotoUrl ? `<a href="${escapeHtml(safePhotoUrl)}" target="_blank" rel="noopener noreferrer">Lihat foto</a>` : "Tidak diwajibkan"}</td>
            `;
            fragment.appendChild(row);
        });
        table.appendChild(fragment);
    };

    searchInput?.addEventListener("input", renderAttendanceTable);
    dateFilter?.addEventListener("change", renderAttendanceTable);
    clearFilterBtn?.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        if (dateFilter) dateFilter.value = "";
        renderAttendanceTable();
    });

    const userAttendanceQuery = isAdmin
        ? query(collection(db, KOLEKSI_PRESENSI), orderBy("tanggal", "desc"))
        : query(collection(db, KOLEKSI_PRESENSI), where("pegawai_uid", "==", user.uid));
    unsubscribePresensiList = onSnapshot(userAttendanceQuery, (snapshot) => {
        document.getElementById("presensi-total").textContent = `${snapshot.size} catatan`;
        allAttendanceRecords = snapshot.docs
            .map((entry) => entry.data())
            .sort((firstData, secondData) =>
                `${secondData.tanggal || ""} ${secondData.waktu || ""}`.localeCompare(`${firstData.tanggal || ""} ${firstData.waktu || ""}`));
        const hariIni = getTodayYmd();
        const dailyRecord = allAttendanceRecords.find((d) =>
            d.tanggal === hariIni && d.pegawai_uid === user.uid);
        sudahPresensi = Boolean(dailyRecord);
        status.textContent = sudahPresensi
            ? `Presensi Anda hari ini tercatat pukul ${dailyRecord.waktu}.`
            : "Anda belum mencatat presensi hari ini.";
        updatePresensiButton();
        renderAttendanceTable();
    }, (error) => {
        console.error(error);
        tampilkanNotifikasi("Gagal memuat riwayat presensi. Periksa koneksi dan izin akses.", "error");
    });

    document.getElementById("btn-ambil-foto").addEventListener("click", () => {
        const video = document.getElementById("presensi-video");
        const canvas = document.getElementById("presensi-canvas");
        if (!cameraStream || !video.videoWidth) {
            tampilkanNotifikasi("Kamera belum siap. Coba aktifkan kembali.", "error");
            return;
        }
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0);
        canvas.toBlob((blob) => {
            if (!blob) {
                tampilkanNotifikasi("Gagal mengambil foto. Coba kembali.", "error");
                return;
            }
            fotoPresensi = new File([blob], `presensi-${getTodayYmd()}.jpg`, { type: "image/jpeg" });
            fotoStatus.textContent = "Foto siap digunakan untuk presensi.";
            fotoStatus.classList.remove("hidden");
        }, "image/jpeg", 0.85);
    });

    btnPresensi.addEventListener("click", async () => {
        btnPresensi.disabled = true;
        try {
            if (sudahPresensi) throw new Error("Presensi hari ini sudah tercatat.");
            let lokasi = null;
            let jarakMeter = null;
            if (pengaturan.gpsAktif) {
                if (!Number.isFinite(Number(pengaturan.latitude)) || !Number.isFinite(Number(pengaturan.longitude)) || !Number.isFinite(Number(pengaturan.radius)) || Number(pengaturan.radius) < 1) {
                    throw new Error("Lokasi kantor belum diatur. Hubungi Super Admin.");
                }
                lokasi = await ambilLokasiGPS();
                jarakMeter = hitungJarakMeter(lokasi.lat, lokasi.lng, Number(pengaturan.latitude), Number(pengaturan.longitude));
                if (jarakMeter > Number(pengaturan.radius)) {
                    throw new Error(`Anda berada ${Math.round(jarakMeter)} meter dari kantor; batas presensi ${pengaturan.radius} meter.`);
                }
            }

            let fotoUrl = "";
            let fotoMediaId = null;
            if (pengaturan.kameraAktif) {
                if (!cameraStream) {
                    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
                    document.getElementById("presensi-video").srcObject = cameraStream;
                    kameraWrap.classList.remove("hidden");
                    status.textContent = "Kamera aktif. Ambil foto terlebih dahulu, lalu tekan tombol presensi lagi.";
                    return;
                }
                if (!fotoPresensi) throw new Error("Ambil foto terlebih dahulu sebelum melakukan presensi.");
                const media = await uploadImageToCloudinary(fotoPresensi, "presensi");
                fotoUrl = media.url;
                fotoMediaId = media.id;
            }

            setTombolLoading("btn-presensi", true, "Presensi Sekarang");
            const now = new Date();
            await addDoc(collection(db, KOLEKSI_PRESENSI), {
                pegawai_uid: user.uid,
                nama_pegawai: pegawai.nama || user.displayName || user.email || "Pegawai",
                role,
                tanggal: now.toLocaleDateString("sv-SE"),
                waktu: now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
                latitude: lokasi?.lat ?? null,
                longitude: lokasi?.lng ?? null,
                jarak_meter: jarakMeter,
                url_foto: fotoUrl,
                foto_media_id: fotoMediaId,
                status_lokasi: lokasi ? "Dalam radius kantor" : "Lokasi tidak diwajibkan",
                created_at: now.toISOString()
            });
            tampilkanNotifikasi("Presensi berhasil dicatat.", "success");
            cleanupCamera();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(typeof error === "string" ? error : error.message || "Presensi gagal dicatat.", "error");
        } finally {
            updatePresensiButton();
        }
    });

    function cleanupCamera() {
        if (cameraStream) cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
        fotoPresensi = null;
        const video = document.getElementById("presensi-video");
        if (video) video.srcObject = null;
        kameraWrap.classList.add("hidden");
        fotoStatus.classList.add("hidden");
    }

    window.addEventListener("hashchange", () => {
        if (window.location.hash !== "#presensi") cleanupCamera();
    });
    window.addEventListener("beforeunload", () => {
        cleanupCamera();
        unsubscribePresensiList?.();
        unsubscribePresensiConfig?.();
    }, { once: true });

    updatePresensiButton();
}

function hitungJarakMeter(lat1, lon1, lat2, lon2) {
    const rad = (degrees) => degrees * Math.PI / 180;
    const deltaLat = rad(lat2 - lat1);
    const deltaLon = rad(lon2 - lon1);
    const a = Math.sin(deltaLat / 2) ** 2
        + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(deltaLon / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}
