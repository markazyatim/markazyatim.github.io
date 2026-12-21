// portal/js/modules/mikro.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, deleteDoc, getDoc, onSnapshot, query, orderBy, updateDoc, doc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js?v=20261221-5';

let unsubscribeIzinSnapshot;
let unsubscribeTiketSnapshot;

export async function initMikro() {
    console.log("Modul Mikro Dimuat");
    unsubscribeIzinSnapshot?.();
    unsubscribeTiketSnapshot?.();

    const viewMikro = document.getElementById("view-mikro");
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    let isSuperAdmin = false;
    try {
        const snap = await getDoc(doc(db, "pegawai", uid));
        if (snap.exists()) {
            const d = snap.data();
            isSuperAdmin = d.role === "Super Admin" || d.roles?.includes("Super Admin");
        }
    } catch (e) {
        console.error("Gagal membaca role untuk modul Operasional:", e);
    }

    if (!document.getElementById("form-izin")) {
        viewMikro.innerHTML = `
            <div class="page-head">
                <div>
                    <p class="page-eyebrow">KEAMANAN &amp; FASILITAS</p>
                    <h2>Operasional Harian</h2>
                    <p class="page-sub">Pantau izin keluar/pulang santri (Gate Pass) serta tiket perbaikan fasilitas asrama.</p>
                </div>
            </div>
            <div class="mikro-grid">
                
                <!-- KOLOM 1: GATE PASS (IZIN KELUAR) -->
                <div class="card accent-top-emerald">
                    <div class="card-head-inline">
                        <div>
                            <h3>Buku Izin Keluar / Pulang</h3>
                            <p class="section-sub">Catat jam keluar dan konfirmasi saat kembali.</p>
                        </div>
                        <span class="kpi-icon-badge is-emerald"><i class="fas fa-door-open"></i></span>
                    </div>
                    <form id="form-izin" class="mt-14">
                        <div class="form-group">
                            <label for="izin-nama">Nama Anak</label>
                            <input type="text" id="izin-nama" placeholder="Nama Anak" maxlength="100" required>
                        </div>
                        <div class="form-group">
                            <label for="izin-tujuan">Tujuan Keluar</label>
                            <input type="text" id="izin-tujuan" placeholder="Misal: Pulang Kampung / Klinik" maxlength="200" required>
                        </div>
                        <button type="submit" id="btn-izin" class="btn-primary w-100"><i class="fas fa-plus"></i> Catat Izin Keluar</button>
                    </form>
                    <div class="table-filter-bar mt-20">
                        <input type="search" id="izin-filter-search" placeholder="Cari nama atau tujuan..." aria-label="Cari izin keluar">
                        <select id="izin-filter-status" aria-label="Filter status izin">
                            <option value="">Semua</option>
                            <option value="Di Luar">Di Luar</option>
                            <option value="Sudah Kembali">Sudah Kembali</option>
                        </select>
                    </div>
                    <div class="table-scroll">
                        <table class="table">
                            <thead><tr><th>Nama &amp; Waktu</th><th>Tujuan</th><th>Status</th>${isSuperAdmin ? "<th>Aksi</th>" : ""}</tr></thead>
                            <tbody id="tabel-izin"></tbody>
                        </table>
                    </div>
                </div>

                <!-- KOLOM 2: TIKET KERUSAKAN (MAINTENANCE) -->
                <div class="card accent-top-gold">
                    <div class="card-head-inline">
                        <div>
                            <h3>Tiket Perbaikan Fasilitas</h3>
                            <p class="section-sub">Prioritaskan laporan Darurat dan Tinggi.</p>
                        </div>
                        <span class="kpi-icon-badge is-gold"><i class="fas fa-screwdriver-wrench"></i></span>
                    </div>
                    <form id="form-rusak" class="mt-14">
                        <div class="form-group">
                            <label for="rusak-lokasi">Lokasi</label>
                            <input type="text" id="rusak-lokasi" placeholder="Misal: Kamar Mandi Asrama A" maxlength="120" required>
                        </div>
                        <div class="form-grid-2">
                            <div class="form-group">
                                <label for="rusak-detail">Detail Kerusakan</label>
                                <input type="text" id="rusak-detail" placeholder="Misal: Keran Air Patah" maxlength="300" required>
                            </div>
                            <div class="form-group">
                                <label for="rusak-urgensi">Tingkat Urgensi</label>
                                <select id="rusak-urgensi">
                                    <option value="Normal">Normal</option>
                                    <option value="Tinggi">Tinggi</option>
                                    <option value="Darurat">Darurat</option>
                                </select>
                            </div>
                        </div>
                        <button type="submit" id="btn-rusak" class="btn-gold w-100"><i class="fas fa-wrench"></i> Lapor Kerusakan</button>
                    </form>
                    <div class="table-filter-bar mt-20">
                        <input type="search" id="rusak-filter-search" placeholder="Cari lokasi atau masalah..." aria-label="Cari tiket perbaikan">
                        <select id="rusak-filter-status" aria-label="Filter status tiket">
                            <option value="">Semua</option>
                            <option value="Belum Diperbaiki">Belum Diperbaiki</option>
                            <option value="Selesai">Selesai</option>
                        </select>
                    </div>
                    <div class="table-scroll">
                        <table class="table">
                            <thead><tr><th>Lokasi &amp; Masalah</th><th>Status</th>${isSuperAdmin ? "<th>Aksi</th>" : ""}</tr></thead>
                            <tbody id="tabel-rusak"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    // 1. LOGIKA IZIN KELUAR (GATE PASS)
    const formIzin = document.getElementById("form-izin");
    formIzin.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-izin", true, '<i class="fas fa-plus"></i> Catat Izin Keluar');
        try {
            const currentUid = auth.currentUser?.uid;
            if (!currentUid) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            const nama = document.getElementById("izin-nama").value.trim();
            const tujuan = document.getElementById("izin-tujuan").value.trim();
            if (!nama || !tujuan) throw new Error("Nama anak dan tujuan keluar wajib diisi.");
            await addDoc(collection(db, "izin_keluar"), {
                nama,
                tujuan,
                waktu_keluar: new Date().toISOString(),
                status: "Di Luar",
                created_by: currentUid
            });
            formIzin.reset();
            tampilkanNotifikasi("Izin keluar berhasil dicatat!", "success");
        } catch (err) {
            console.error(err);
            tampilkanNotifikasi(err.message || "Gagal mencatat izin.", "error");
        } finally {
            setTombolLoading("btn-izin", false, '<i class="fas fa-plus"></i> Catat Izin Keluar');
        }
    };

    const izinSearch = document.getElementById("izin-filter-search");
    const izinStatusFilter = document.getElementById("izin-filter-status");
    let allIzin = [];

    const renderIzinTable = () => {
        const tabel = document.getElementById("tabel-izin");
        if (!tabel) return;
        const kw = (izinSearch?.value || "").trim().toLowerCase();
        const st = izinStatusFilter?.value || "";
        const filtered = allIzin.filter((data) => {
            if (st && data.status !== st) return false;
            if (kw && !`${data.nama || ""} ${data.tujuan || ""}`.toLowerCase().includes(kw)) return false;
            return true;
        });
        const colspan = isSuperAdmin ? 4 : 3;
        if (!filtered.length) {
            tabel.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted">${allIzin.length ? "Tidak ada data yang cocok." : "Belum ada data"}</td></tr>`;
            return;
        }
        tabel.innerHTML = filtered.map((data) => {
            const dt = new Date(data.waktu_keluar);
            const waktu = Number.isNaN(dt.getTime())
                ? "-"
                : dt.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
            const statusHtml = data.status === "Di Luar"
                ? `<button type="button" class="btn-primary btn-sm btn-kembali" data-id="${escapeHtml(data.id)}">Tandai Kembali</button>`
                : `<span class="ui-badge ui-badge-emerald"><i class="fas fa-check"></i> Sudah Kembali</span>`;
            return `<tr>
                <td><strong>${escapeHtml(data.nama || "-")}</strong><br><small class="cell-meta">${escapeHtml(waktu)}</small></td>
                <td>${escapeHtml(data.tujuan || "-")}</td>
                <td>${statusHtml}</td>
                ${isSuperAdmin ? `<td><button type="button" class="btn-icon text-danger" data-delete-izin="${escapeHtml(data.id)}" title="Hapus izin"><i class="fas fa-trash"></i></button></td>` : ""}
            </tr>`;
        }).join("");

        tabel.querySelectorAll(".btn-kembali").forEach((btn) => {
            btn.onclick = async () => {
                const currentUid = auth.currentUser?.uid;
                if (!currentUid) return;
                btn.disabled = true;
                try {
                    await updateDoc(doc(db, "izin_keluar", btn.dataset.id), {
                        status: "Sudah Kembali",
                        updated_by: currentUid
                    });
                    tampilkanNotifikasi("Status anak diperbarui menjadi Sudah Kembali.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui status izin.", "error");
                    btn.disabled = false;
                }
            };
        });
        if (isSuperAdmin) {
            tabel.querySelectorAll("[data-delete-izin]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus catatan izin keluar ini?")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "izin_keluar", btn.dataset.deleteIzin));
                        tampilkanNotifikasi("Catatan izin dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus catatan izin.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    izinSearch?.addEventListener("input", renderIzinTable);
    izinStatusFilter?.addEventListener("change", renderIzinTable);

    unsubscribeIzinSnapshot = onSnapshot(query(collection(db, "izin_keluar"), orderBy("waktu_keluar", "desc")), (snapshot) => {
        allIzin = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderIzinTable();
    }, (error) => {
        console.error(error);
        document.getElementById("tabel-izin").innerHTML = `<tr><td colspan="${isSuperAdmin ? 4 : 3}" class="text-center text-danger">Gagal memuat data izin.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data izin keluar.", "error");
    });

    // 2. LOGIKA KERUSAKAN FASILITAS
    const formRusak = document.getElementById("form-rusak");
    formRusak.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-rusak", true, '<i class="fas fa-wrench"></i> Lapor Kerusakan');
        try {
            const currentUid = auth.currentUser?.uid;
            if (!currentUid) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            const lokasi = document.getElementById("rusak-lokasi").value.trim();
            const detail = document.getElementById("rusak-detail").value.trim();
            if (!lokasi || !detail) throw new Error("Lokasi dan detail kerusakan wajib diisi.");
            await addDoc(collection(db, "tiket_perbaikan"), {
                lokasi,
                detail,
                urgensi: document.getElementById("rusak-urgensi").value,
                status: "Belum Diperbaiki",
                tanggal: new Date().toISOString(),
                created_by: currentUid
            });
            formRusak.reset();
            tampilkanNotifikasi("Laporan kerusakan terkirim!", "success");
        } catch (err) {
            console.error(err);
            tampilkanNotifikasi(err.message || "Gagal mengirim laporan kerusakan.", "error");
        } finally {
            setTombolLoading("btn-rusak", false, '<i class="fas fa-wrench"></i> Lapor Kerusakan');
        }
    };

    const rusakSearch = document.getElementById("rusak-filter-search");
    const rusakStatusFilter = document.getElementById("rusak-filter-status");
    let allTiket = [];

    const renderTiketTable = () => {
        const tabel = document.getElementById("tabel-rusak");
        if (!tabel) return;
        const kw = (rusakSearch?.value || "").trim().toLowerCase();
        const st = rusakStatusFilter?.value || "";
        const rank = (u) => {
            const i = ["Darurat", "Tinggi", "Normal"].indexOf(u || "Normal");
            return i === -1 ? 2 : i;
        };
        const filtered = allTiket
            .filter((data) => {
                if (st && data.status !== st) return false;
                if (kw && !`${data.lokasi || ""} ${data.detail || ""} ${data.urgensi || ""}`.toLowerCase().includes(kw)) return false;
                return true;
            })
            .sort((a, b) => {
                const aOpen = a.status === "Belum Diperbaiki" ? 0 : 1;
                const bOpen = b.status === "Belum Diperbaiki" ? 0 : 1;
                if (aOpen !== bOpen) return aOpen - bOpen;
                const diff = rank(a.urgensi) - rank(b.urgensi);
                if (diff !== 0) return diff;
                return String(b.tanggal || "").localeCompare(String(a.tanggal || ""));
            });
        const colspan = isSuperAdmin ? 3 : 2;
        if (!filtered.length) {
            tabel.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted">${allTiket.length ? "Tidak ada tiket yang cocok." : "Belum ada data"}</td></tr>`;
            return;
        }
        tabel.innerHTML = filtered.map((data) => {
            const urgClass = data.urgensi === "Darurat"
                ? "ui-badge-rose"
                : data.urgensi === "Tinggi"
                    ? "ui-badge-amber"
                    : "ui-badge-slate";
            const statusHtml = data.status === "Belum Diperbaiki"
                ? `<button type="button" class="btn-gold btn-sm btn-beres" data-id="${escapeHtml(data.id)}">Tandai Selesai</button>`
                : `<span class="ui-badge ui-badge-emerald"><i class="fas fa-check"></i> Selesai</span>`;
            return `<tr>
                <td><strong>${escapeHtml(data.lokasi || "-")}</strong> <span class="ui-badge ${urgClass}">${escapeHtml(data.urgensi || "Normal")}</span><br><small class="cell-meta">${escapeHtml(data.detail || "-")}</small></td>
                <td>${statusHtml}</td>
                ${isSuperAdmin ? `<td><button type="button" class="btn-icon text-danger" data-delete-tiket="${escapeHtml(data.id)}" title="Hapus tiket"><i class="fas fa-trash"></i></button></td>` : ""}
            </tr>`;
        }).join("");

        tabel.querySelectorAll(".btn-beres").forEach((btn) => {
            btn.onclick = async () => {
                const currentUid = auth.currentUser?.uid;
                if (!currentUid) return;
                btn.disabled = true;
                try {
                    await updateDoc(doc(db, "tiket_perbaikan", btn.dataset.id), {
                        status: "Selesai",
                        updated_by: currentUid
                    });
                    tampilkanNotifikasi("Tiket perbaikan ditandai selesai.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui status tiket.", "error");
                    btn.disabled = false;
                }
            };
        });
        if (isSuperAdmin) {
            tabel.querySelectorAll("[data-delete-tiket]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus tiket perbaikan ini?")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "tiket_perbaikan", btn.dataset.deleteTiket));
                        tampilkanNotifikasi("Tiket perbaikan dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus tiket.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    rusakSearch?.addEventListener("input", renderTiketTable);
    rusakStatusFilter?.addEventListener("change", renderTiketTable);

    unsubscribeTiketSnapshot = onSnapshot(collection(db, "tiket_perbaikan"), (snapshot) => {
        allTiket = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderTiketTable();
    }, (error) => {
        console.error(error);
        document.getElementById("tabel-rusak").innerHTML = `<tr><td colspan="${isSuperAdmin ? 3 : 2}" class="text-center text-danger">Gagal memuat tiket perbaikan.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat tiket perbaikan.", "error");
    });
}
