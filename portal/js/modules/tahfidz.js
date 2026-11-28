// portal/js/modules/tahfidz.js

import { db, auth } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, where, getDoc, doc, orderBy } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';

export async function initTahfidz() {
    console.log("Modul Tahfidz Dimuat");

    const viewTahfidz = document.getElementById("view-tahfidz");
    
    // Asumsi: Kita harus tahu Musyrif ini mengajar halaqoh apa.
    // Kita ambil data role-nya dari Firestore berdasarkan UID login saat ini.
    const userUID = auth.currentUser.uid;
    const userRef = doc(db, "pegawai", userUID);
    const userSnap = await getDoc(userRef);
    
    let namaHalaqohAjar = "Semua Halaqoh (Admin)";
    // Pada skenario riil, tabel pegawai harusnya punya field 'mengajar_halaqoh'
    // Untuk demo ini, kita izinkan Musyrif memilih nama anak dari tabel 'anak'

    if (!document.getElementById("container-tahfidz")) {
        viewTahfidz.innerHTML = `
            <h2>Jurnal Setoran Tahfidz</h2>
            <p class="text-muted" style="margin-bottom: 20px;">Catat progres hafalan santri di sini.</p>
            
            <div id="container-tahfidz" class="card">
                <form id="form-tambah-setoran">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                        
                        <div class="form-group">
                            <label>Nama Santri</label>
                            <select id="input-nama-santri" required>
                                <option value="">-- Pilih Anak Asuh --</option>
                                <!-- Opsi anak akan diisi oleh Firebase -->
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label>Jenis Setoran</label>
                            <select id="input-jenis-setoran" required>
                                <option value="Ziyadah">Ziyadah (Hafalan Baru)</option>
                                <option value="Muroja'ah">Muroja'ah (Mengulang)</option>
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label>Nama Surah & Ayat</label>
                            <input type="text" id="input-surah" placeholder="Misal: Al-Mulk ayat 1-10" required>
                        </div>
                        
                        <div class="form-group">
                            <label>Nilai Kelancaran</label>
                            <select id="input-nilai" required>
                                <option value="Mumtaz">Mumtaz (Sangat Baik)</option>
                                <option value="Jayyid Jiddan">Jayyid Jiddan (Baik Sekali)</option>
                                <option value="Jayyid">Jayyid (Baik)</option>
                                <option value="Maqbul">Maqbul (Cukup/Banyak Salah)</option>
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-group" style="margin-top: 15px;">
                        <label>Catatan Guru (Perbaikan Tajwid/Makhroj)</label>
                        <textarea id="input-catatan" rows="2" placeholder="Misal: Perbaiki huruf Dho..."></textarea>
                    </div>

                    <div style="text-align: right; margin-top: 15px;">
                        <button type="submit" id="btn-simpan-setoran" class="btn-primary w-100" style="background: var(--primary-dark);">Simpan Setoran</button>
                    </div>
                </form>
            </div>
            
            <h3 style="margin-top: 30px; margin-bottom: 15px;">Riwayat Setoran Hari Ini</h3>
            <div class="card">
                <table class="table">
                    <thead><tr><th>Nama</th><th>Surah</th><th>Nilai</th><th>Catatan</th></tr></thead>
                    <tbody id="tabel-setoran"></tbody>
                </table>
            </div>
        `;
    }
    // 1. ISI DROPDOWN NAMA SANTRI (Tarik dari Firestore 'anak')
    const dropdownSantri = document.getElementById("input-nama-santri");
    onSnapshot(collection(db, "anak"), (snapshot) => {
        dropdownSantri.innerHTML = `<option value="">-- Pilih Anak Asuh --</option>`;
        if (snapshot.empty) {
            dropdownSantri.insertAdjacentHTML("beforeend", `<option value="" disabled>Belum ada data</option>`);
            return;
        }
        snapshot.forEach(doc => {
            const opt = document.createElement("option");
            opt.value = doc.data().nama; // Simpan nama anak sebagai value
            opt.textContent = `${doc.data().nama} (${doc.data().asrama || "Asrama belum diatur"})`;
            dropdownSantri.appendChild(opt);
        });
    }, (error) => {
        console.error(error);
        dropdownSantri.innerHTML = `<option value="">Gagal memuat daftar anak</option>`;
        tampilkanNotifikasi("Gagal memuat data anak untuk setoran tahfidz.", "error");
    });

    // 2. SIMPAN SETORAN KE FIREBASE
    const formSetoran = document.getElementById("form-tambah-setoran");
    formSetoran.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-setoran", true, "Menyimpan...");

        try {
            await addDoc(collection(db, "tahfidz"), {
                nama_santri: document.getElementById("input-nama-santri").value,
                jenis: document.getElementById("input-jenis-setoran").value,
                surah: document.getElementById("input-surah").value,
                nilai: document.getElementById("input-nilai").value,
                catatan: document.getElementById("input-catatan").value,
                tanggal: new Date().toISOString(),
                musyrif_uid: userUID,
                created_by: userUID
            });
            tampilkanNotifikasi("Setoran berhasil dicatat!", "success");
            formSetoran.reset();
        } catch (error) {
            tampilkanNotifikasi("Gagal mencatat setoran.", "error");
        } finally {
            setTombolLoading("btn-simpan-setoran", false, "Simpan Setoran");
        }
    };

    // 3. TAMPILKAN TABEL SETORAN (Urut Terbaru)
    const tabelSetoran = document.getElementById("tabel-setoran");
    const qSetoran = query(collection(db, "tahfidz"), orderBy("tanggal", "desc"));
    
    onSnapshot(qSetoran, (snapshot) => {
        tabelSetoran.innerHTML = "";
        if (snapshot.empty) {
            tabelSetoran.innerHTML = `<tr><td colspan="4" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            let warnaNilai = "green";
            if(data.nilai === "Maqbul") warnaNilai = "red";
            
            tabelSetoran.innerHTML += `
                <tr>
                    <td><strong>${escapeHtml(data.nama_santri)}</strong><br><small style="color:gray">${escapeHtml(data.jenis)}</small></td>
                    <td>${escapeHtml(data.surah)}</td>
                    <td style="color:${warnaNilai}; font-weight:bold;">${escapeHtml(data.nilai)}</td>
                    <td><small>${escapeHtml(data.catatan)}</small></td>
                </tr>
            `;
        });
    }, (error) => {
        console.error(error);
        tabelSetoran.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Gagal memuat riwayat setoran.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat riwayat setoran tahfidz.", "error");
    });
}