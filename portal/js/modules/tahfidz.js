// portal/js/modules/tahfidz.js

import { db, auth } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261129-1';

export async function initTahfidz() {
    console.log("Modul Tahfidz Dimuat");

    const viewTahfidz = document.getElementById("view-tahfidz");
    
    // Asumsi: Kita harus tahu Musyrif ini mengajar halaqoh apa.
    // Kita ambil data role-nya dari Firestore berdasarkan UID login saat ini.
    const childPickerContext = await loadChildPickerContext();
    const userUID = auth.currentUser.uid;

    if (!document.getElementById("container-tahfidz")) {
        viewTahfidz.innerHTML = `
            <h2>Jurnal Setoran Tahfidz</h2>
            <p class="text-muted" style="margin-bottom: 20px;">Catat progres hafalan santri di sini.</p>
            
            <div id="container-tahfidz" class="card">
                <form id="form-tambah-setoran">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                        
                        <div class="form-group">
                            <fieldset id="input-nama-santri" class="form-group child-radio-picker"></fieldset>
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
    // 1. ISI PILIHAN RADIO NAMA SANTRI
    const dropdownSantri = document.getElementById("input-nama-santri");
    onSnapshot(collection(db, "anak"), (snapshot) => {
        const children = snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }));
        renderChildRadioPicker(dropdownSantri, children, childPickerContext, {
            groupName: "tahfidz-anak-radio",
            legend: "Nama santri",
            labelForChild: (child) => `${child.data.nama || "Anak"} · ${child.data.asrama || "Asrama belum diatur"}`
        });
    }, (error) => {
        console.error(error);
        dropdownSantri.innerHTML = `<legend>Nama anak</legend><p class="child-radio-empty">Gagal memuat daftar anak.</p>`;
        tampilkanNotifikasi("Gagal memuat data anak untuk setoran tahfidz.", "error");
    });

    // 2. SIMPAN SETORAN KE FIREBASE
    const formSetoran = document.getElementById("form-tambah-setoran");
    formSetoran.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-setoran", true, "Menyimpan...");

        try {
            const selectedChild = getSelectedChildRadio(dropdownSantri);
            if (!selectedChild) throw new Error("Pilih nama santri terlebih dahulu.");
            await addDoc(collection(db, "tahfidz"), {
                anak_uid: selectedChild.childId,
                nama_santri: selectedChild.name,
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