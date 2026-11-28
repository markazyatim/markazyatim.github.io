// portal/js/modules/mikro.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy, updateDoc, doc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';

export function initMikro() {
    console.log("Modul Mikro Dimuat");

    const viewMikro = document.getElementById("view-mikro");
    if (viewMikro.innerHTML === "") {
        viewMikro.innerHTML = `
            <h2>Operasional Harian Asrama</h2>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px;">
                
                <!-- KOLOM 1: GATE PASS (IZIN KELUAR) -->
                <div class="card">
                    <h3>Buku Izin Keluar / Pulang</h3>
                    <form id="form-izin" style="margin-top: 15px; margin-bottom: 20px;">
                        <div class="form-group"><input type="text" id="izin-nama" placeholder="Nama Anak" required></div>
                        <div class="form-group"><input type="text" id="izin-tujuan" placeholder="Tujuan (Misal: Pulang Kampung)" required></div>
                        <button type="submit" id="btn-izin" class="btn-primary w-100">Catat Izin Keluar</button>
                    </form>
                    <table class="table">
                        <thead><tr><th>Nama</th><th>Tujuan</th><th>Status</th></tr></thead>
                        <tbody id="tabel-izin"></tbody>
                    </table>
                </div>

                <!-- KOLOM 2: TIKET KERUSAKAN (MAINTENANCE) -->
                <div class="card">
                    <h3>Tiket Perbaikan Fasilitas</h3>
                    <form id="form-rusak" style="margin-top: 15px; margin-bottom: 20px;">
                        <div class="form-group"><input type="text" id="rusak-lokasi" placeholder="Lokasi (Misal: Kamar Mandi Asrama A)" required></div>
                        <div class="form-group"><input type="text" id="rusak-detail" placeholder="Detail (Misal: Keran Air Patah)" required></div>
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
                    <table class="table">
                        <thead><tr><th>Lokasi & Masalah</th><th>Status</th></tr></thead>
                        <tbody id="tabel-rusak"></tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // 1. LOGIKA IZIN KELUAR (GATE PASS)
    const formIzin = document.getElementById("form-izin");
    formIzin.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-izin", true, "Menyimpan...");
        try {
            await addDoc(collection(db, "izin_keluar"), {
                nama: document.getElementById("izin-nama").value,
                tujuan: document.getElementById("izin-tujuan").value,
                waktu_keluar: new Date().toISOString(),
                status: "Di Luar",
                created_by: auth.currentUser.uid
            });
            formIzin.reset();
            tampilkanNotifikasi("Izin dicatat!", "success");
        } catch (err) { tampilkanNotifikasi("Gagal mencatat izin.", "error"); }
        finally { setTombolLoading("btn-izin", false, "Catat Izin Keluar"); }
    };

    // TAMPILKAN TABEL IZIN
    onSnapshot(query(collection(db, "izin_keluar"), orderBy("waktu_keluar", "desc")), (snapshot) => {
        const tabel = document.getElementById("tabel-izin");
        tabel.innerHTML = "";
        if (snapshot.empty) {
            tabel.innerHTML = `<tr><td colspan="3" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }
        snapshot.forEach((d) => {
            const data = d.data();
            const tombolKembali = data.status === "Di Luar" ? 
                `<button class="btn-kembali" data-id="${d.id}" style="background:green;color:white;border:none;padding:3px 8px;border-radius:5px;cursor:pointer;">Tandai Kembali</button>` : 
                `<span style="color:gray;">Sudah Kembali</span>`;

            tabel.innerHTML += `<tr>
                <td><strong>${escapeHtml(data.nama)}</strong></td>
                <td>${escapeHtml(data.tujuan)}</td>
                <td>${tombolKembali}</td>
            </tr>`;
        });

        // Logika tombol "Tandai Kembali"
        document.querySelectorAll(".btn-kembali").forEach(btn => {
            btn.onclick = async (e) => {
                const button = e.currentTarget;
                button.disabled = true;
                try {
                    await updateDoc(doc(db, "izin_keluar", button.dataset.id), {
                        status: "Sudah Kembali",
                        updated_by: auth.currentUser.uid
                    });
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

    // 2. LOGIKA KERUSAKAN FASILITAS (Tugas Serupa)
    const formRusak = document.getElementById("form-rusak");
    formRusak.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-rusak", true, "Melapor...");
        try {
            await addDoc(collection(db, "tiket_perbaikan"), {
                lokasi: document.getElementById("rusak-lokasi").value,
                detail: document.getElementById("rusak-detail").value,
                urgensi: document.getElementById("rusak-urgensi").value,
                status: "Belum Diperbaiki",
                created_by: auth.currentUser.uid
            });
            formRusak.reset();
            tampilkanNotifikasi("Laporan kerusakan terkirim ke Tukang/Teknisi!", "success");
        } catch (err) {
            console.error(err);
            tampilkanNotifikasi("Gagal mengirim laporan kerusakan.", "error");
        } finally { setTombolLoading("btn-rusak", false, "Lapor Kerusakan"); }
    };

    onSnapshot(collection(db, "tiket_perbaikan"), (snapshot) => {
        const tabel = document.getElementById("tabel-rusak");
        tabel.innerHTML = "";
        if (snapshot.empty) {
            tabel.innerHTML = `<tr><td colspan="2" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }
        snapshot.forEach((d) => {
            const data = d.data();
            const tombolBeres = data.status === "Belum Diperbaiki" ? 
                `<button class="btn-beres" data-id="${d.id}" style="background:#f59e0b;color:white;border:none;padding:3px 8px;border-radius:5px;cursor:pointer;">Tandai Selesai</button>` : 
                `<span style="color:green;"><i class="fas fa-check"></i> Selesai</span>`;
                
            tabel.innerHTML += `<tr>
                <td><strong>${escapeHtml(data.lokasi)}</strong><br><small>${escapeHtml(data.detail)} · ${escapeHtml(data.urgensi || "Normal")}</small></td>
                <td>${tombolBeres}</td>
            </tr>`;
        });

        document.querySelectorAll(".btn-beres").forEach(btn => {
            btn.onclick = async (e) => {
                const button = e.currentTarget;
                button.disabled = true;
                try {
                    await updateDoc(doc(db, "tiket_perbaikan", button.dataset.id), {
                        status: "Selesai",
                        updated_by: auth.currentUser.uid
                    });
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