// portal/js/modules/mikro.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy, updateDoc, doc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';

let unsubscribeIzinSnapshot;
let unsubscribeTiketSnapshot;

export function initMikro() {
    console.log("Modul Mikro Dimuat");
    unsubscribeIzinSnapshot?.();
    unsubscribeTiketSnapshot?.();

    const viewMikro = document.getElementById("view-mikro");
    if (!document.getElementById("form-izin")) {
        viewMikro.innerHTML = `
            <h2>Operasional Harian Asrama</h2>
            <div class="mikro-grid mt-20">
                
                <!-- KOLOM 1: GATE PASS (IZIN KELUAR) -->
                <div class="card">
                    <h3>Buku Izin Keluar / Pulang</h3>
                    <form id="form-izin" style="margin-top: 15px; margin-bottom: 20px;">
                        <div class="form-group">
                            <label for="izin-nama">Nama Anak</label>
                            <input type="text" id="izin-nama" placeholder="Nama Anak" maxlength="100" required>
                        </div>
                        <div class="form-group">
                            <label for="izin-tujuan">Tujuan Keluar</label>
                            <input type="text" id="izin-tujuan" placeholder="Misal: Pulang Kampung / Klinik" maxlength="200" required>
                        </div>
                        <button type="submit" id="btn-izin" class="btn-primary w-100">Catat Izin Keluar</button>
                    </form>
                    <div class="table-scroll">
                        <table class="table">
                            <thead><tr><th>Nama &amp; Waktu</th><th>Tujuan</th><th>Status</th></tr></thead>
                            <tbody id="tabel-izin"></tbody>
                        </table>
                    </div>
                </div>

                <!-- KOLOM 2: TIKET KERUSAKAN (MAINTENANCE) -->
                <div class="card">
                    <h3>Tiket Perbaikan Fasilitas</h3>
                    <form id="form-rusak" style="margin-top: 15px; margin-bottom: 20px;">
                        <div class="form-group">
                            <label for="rusak-lokasi">Lokasi</label>
                            <input type="text" id="rusak-lokasi" placeholder="Misal: Kamar Mandi Asrama A" maxlength="120" required>
                        </div>
                        <div class="form-group">
                            <label for="rusak-detail">Detail Kerusakan</label>
                            <input type="text" id="rusak-detail" placeholder="Misal: Keran Air Patah" maxlength="300" required>
                        </div>
                        <div class="form-group">
                            <label for="rusak-urgensi">Tingkat urgensi</label>
                            <select id="rusak-urgensi">
                                <option value="Normal">Normal</option>
                                <option value="Tinggi">Tinggi</option>
                                <option value="Darurat">Darurat</option>
                            </select>
                        </div>
                        <button type="submit" id="btn-rusak" class="btn-primary w-100" style="background: var(--secondary);">Lapor Kerusakan</button>
                    </form>
                    <div class="table-scroll">
                        <table class="table">
                            <thead><tr><th>Lokasi &amp; Masalah</th><th>Status</th></tr></thead>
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
        setTombolLoading("btn-izin", true, "Catat Izin Keluar");
        try {
            const uid = auth.currentUser?.uid;
            if (!uid) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            const nama = document.getElementById("izin-nama").value.trim();
            const tujuan = document.getElementById("izin-tujuan").value.trim();
            if (!nama || !tujuan) throw new Error("Nama anak dan tujuan keluar wajib diisi.");
            await addDoc(collection(db, "izin_keluar"), {
                nama,
                tujuan,
                waktu_keluar: new Date().toISOString(),
                status: "Di Luar",
                created_by: uid
            });
            formIzin.reset();
            tampilkanNotifikasi("Izin keluar berhasil dicatat!", "success");
        } catch (err) {
            console.error(err);
            tampilkanNotifikasi(err.message || "Gagal mencatat izin.", "error");
        } finally {
            setTombolLoading("btn-izin", false, "Catat Izin Keluar");
        }
    };

    // TAMPILKAN TABEL IZIN
    unsubscribeIzinSnapshot = onSnapshot(query(collection(db, "izin_keluar"), orderBy("waktu_keluar", "desc")), (snapshot) => {
        const tabel = document.getElementById("tabel-izin");
        if (snapshot.empty) {
            tabel.innerHTML = `<tr><td colspan="3" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }
        const rows = [];
        snapshot.forEach((d) => {
            const data = d.data();
            const dt = new Date(data.waktu_keluar);
            const waktu = Number.isNaN(dt.getTime())
                ? "-"
                : dt.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
            const tombolKembali = data.status === "Di Luar"
                ? `<button type="button" class="btn-kembali" data-id="${escapeHtml(d.id)}" style="background:#059669;color:white;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;">Tandai Kembali</button>`
                : `<span style="color:gray;">Sudah Kembali</span>`;

            rows.push(`<tr>
                <td><strong>${escapeHtml(data.nama || "-")}</strong><br><small class="text-muted">${escapeHtml(waktu)}</small></td>
                <td>${escapeHtml(data.tujuan || "-")}</td>
                <td>${tombolKembali}</td>
            </tr>`);
        });
        tabel.innerHTML = rows.join("");

        // Logika tombol "Tandai Kembali" (dibatasi ke viewMikro)
        viewMikro.querySelectorAll(".btn-kembali").forEach((btn) => {
            btn.onclick = async (e) => {
                const button = e.currentTarget;
                const uid = auth.currentUser?.uid;
                if (!uid) {
                    tampilkanNotifikasi("Sesi login berakhir. Silakan masuk kembali.", "error");
                    return;
                }
                button.disabled = true;
                try {
                    await updateDoc(doc(db, "izin_keluar", button.dataset.id), {
                        status: "Sudah Kembali",
                        updated_by: uid
                    });
                    tampilkanNotifikasi("Status anak diperbarui menjadi Sudah Kembali.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui status izin.", "error");
                    button.disabled = false;
                }
            };
        });
    }, (error) => {
        console.error(error);
        document.getElementById("tabel-izin").innerHTML = `<tr><td colspan="3" class="text-center text-danger">Gagal memuat data izin.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data izin keluar.", "error");
    });

    // 2. LOGIKA KERUSAKAN FASILITAS
    const formRusak = document.getElementById("form-rusak");
    formRusak.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-rusak", true, "Lapor Kerusakan");
        try {
            const uid = auth.currentUser?.uid;
            if (!uid) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            const lokasi = document.getElementById("rusak-lokasi").value.trim();
            const detail = document.getElementById("rusak-detail").value.trim();
            if (!lokasi || !detail) throw new Error("Lokasi dan detail kerusakan wajib diisi.");
            await addDoc(collection(db, "tiket_perbaikan"), {
                lokasi,
                detail,
                urgensi: document.getElementById("rusak-urgensi").value,
                status: "Belum Diperbaiki",
                tanggal: new Date().toISOString(),
                created_by: uid
            });
            formRusak.reset();
            tampilkanNotifikasi("Laporan kerusakan terkirim!", "success");
        } catch (err) {
            console.error(err);
            tampilkanNotifikasi(err.message || "Gagal mengirim laporan kerusakan.", "error");
        } finally {
            setTombolLoading("btn-rusak", false, "Lapor Kerusakan");
        }
    };

    unsubscribeTiketSnapshot = onSnapshot(collection(db, "tiket_perbaikan"), (snapshot) => {
        const tabel = document.getElementById("tabel-rusak");
        if (snapshot.empty) {
            tabel.innerHTML = `<tr><td colspan="2" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }
        const items = snapshot.docs
            .map((d) => ({ id: d.id, data: d.data() }))
            .sort((a, b) => {
                const aOpen = a.data.status === "Belum Diperbaiki" ? 0 : 1;
                const bOpen = b.data.status === "Belum Diperbaiki" ? 0 : 1;
                if (aOpen !== bOpen) return aOpen - bOpen;
                return String(b.data.tanggal || "").localeCompare(String(a.data.tanggal || ""));
            });

        tabel.innerHTML = items.map(({ id, data }) => {
            const tombolBeres = data.status === "Belum Diperbaiki"
                ? `<button type="button" class="btn-beres" data-id="${escapeHtml(id)}" style="background:#f59e0b;color:white;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;">Tandai Selesai</button>`
                : `<span style="color:#059669;font-weight:600;"><i class="fas fa-check"></i> Selesai</span>`;
            return `<tr>
                <td><strong>${escapeHtml(data.lokasi || "-")}</strong><br><small>${escapeHtml(data.detail || "-")} · ${escapeHtml(data.urgensi || "Normal")}</small></td>
                <td>${tombolBeres}</td>
            </tr>`;
        }).join("");

        viewMikro.querySelectorAll(".btn-beres").forEach((btn) => {
            btn.onclick = async (e) => {
                const button = e.currentTarget;
                const uid = auth.currentUser?.uid;
                if (!uid) {
                    tampilkanNotifikasi("Sesi login berakhir. Silakan masuk kembali.", "error");
                    return;
                }
                button.disabled = true;
                try {
                    await updateDoc(doc(db, "tiket_perbaikan", button.dataset.id), {
                        status: "Selesai",
                        updated_by: uid
                    });
                    tampilkanNotifikasi("Tiket perbaikan ditandai selesai.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui status tiket.", "error");
                    button.disabled = false;
                }
            };
        });
    }, (error) => {
        console.error(error);
        document.getElementById("tabel-rusak").innerHTML = `<tr><td colspan="2" class="text-center text-danger">Gagal memuat tiket perbaikan.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat tiket perbaikan.", "error");
    });
}