// portal/js/modules/tahfidz.js

import { db, auth } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261129-1';

let unsubscribeTahfidzChildren;
let unsubscribeTahfidzSetoran;

export async function initTahfidz() {
    console.log("Modul Tahfidz Dimuat");
    unsubscribeTahfidzChildren?.();
    unsubscribeTahfidzSetoran?.();

    const viewTahfidz = document.getElementById("view-tahfidz");
    if (!auth.currentUser) return;

    if (!document.getElementById("container-tahfidz")) {
        viewTahfidz.innerHTML = `
            <h2>Jurnal Setoran Tahfidz</h2>
            <p class="text-muted" style="margin-bottom: 20px;">Catat progres hafalan santri di sini.</p>
            
            <div id="container-tahfidz" class="card">
                <form id="form-tambah-setoran">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                        <fieldset id="input-nama-santri" class="form-group child-radio-picker"></fieldset>
                        
                        <div class="form-group">
                            <label for="input-jenis-setoran">Jenis Setoran</label>
                            <select id="input-jenis-setoran" required>
                                <option value="Ziyadah">Ziyadah (Hafalan Baru)</option>
                                <option value="Muroja'ah">Muroja'ah (Mengulang)</option>
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label for="input-surah">Nama Surah & Ayat</label>
                            <input type="text" id="input-surah" placeholder="Misal: Al-Mulk ayat 1-10" required>
                        </div>
                        
                        <div class="form-group">
                            <label for="input-nilai">Nilai Kelancaran</label>
                            <select id="input-nilai" required>
                                <option value="Mumtaz">Mumtaz (Sangat Baik)</option>
                                <option value="Jayyid Jiddan">Jayyid Jiddan (Baik Sekali)</option>
                                <option value="Jayyid">Jayyid (Baik)</option>
                                <option value="Maqbul">Maqbul (Cukup/Banyak Salah)</option>
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-group" style="margin-top: 15px;">
                        <label for="input-catatan">Catatan Guru (Perbaikan Tajwid/Makhroj)</label>
                        <textarea id="input-catatan" rows="2" placeholder="Misal: Perbaiki huruf Dho..."></textarea>
                    </div>

                    <div style="text-align: right; margin-top: 15px;">
                        <button type="submit" id="btn-simpan-setoran" class="btn-primary w-100" style="background: var(--primary-dark);">Simpan Setoran</button>
                    </div>
                </form>
            </div>
            
            <h3 style="margin-top: 30px; margin-bottom: 15px;">Riwayat Setoran Tahfidz</h3>
            <div class="card">
                <table class="table">
                    <thead><tr><th>Nama & Tanggal</th><th>Surah</th><th>Nilai</th><th>Catatan</th></tr></thead>
                    <tbody id="tabel-setoran"></tbody>
                </table>
            </div>
        `;
    }

    // 1. ISI PILIHAN RADIO NAMA SANTRI
    const dropdownSantri = document.getElementById("input-nama-santri");
    let childPickerContext = null;
    try {
        childPickerContext = await loadChildPickerContext();
    } catch (error) {
        console.error("Gagal memuat penugasan pegawai untuk daftar santri tahfidz:", error);
        dropdownSantri.innerHTML = `<legend>Nama santri</legend><p class="child-radio-empty">Gagal memuat penugasan. Muat ulang halaman atau hubungi Super Admin.</p>`;
        tampilkanNotifikasi("Gagal memuat profil penugasan untuk daftar santri.", "error");
    }

    unsubscribeTahfidzChildren = onSnapshot(collection(db, "anak"), (snapshot) => {
        if (!childPickerContext) return;
        const children = snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }));
        renderChildRadioPicker(dropdownSantri, children, childPickerContext, {
            groupName: "tahfidz-anak-radio",
            legend: "Nama santri",
            labelForChild: (child) => `${child.data.nama || "Anak"} · ${child.data.asrama || "Asrama belum diatur"}`
        });
    }, (error) => {
        console.error(error);
        dropdownSantri.innerHTML = `<legend>Nama santri</legend><p class="child-radio-empty">Gagal memuat daftar anak.</p>`;
        tampilkanNotifikasi("Gagal memuat data anak untuk setoran tahfidz.", "error");
    });

    // 2. SIMPAN SETORAN KE FIREBASE
    const formSetoran = document.getElementById("form-tambah-setoran");
    formSetoran.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-setoran", true, "Simpan Setoran");

        try {
            const userUID = auth.currentUser?.uid;
            if (!userUID) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            const selectedChild = getSelectedChildRadio(dropdownSantri);
            if (!selectedChild) throw new Error("Pilih nama santri terlebih dahulu.");
            const surah = document.getElementById("input-surah").value.trim();
            if (!surah) throw new Error("Nama surah dan ayat wajib diisi.");
            await addDoc(collection(db, "tahfidz"), {
                anak_uid: selectedChild.childId,
                nama_santri: selectedChild.name,
                jenis: document.getElementById("input-jenis-setoran").value,
                surah,
                nilai: document.getElementById("input-nilai").value,
                catatan: document.getElementById("input-catatan").value.trim(),
                tanggal: new Date().toISOString(),
                musyrif_uid: userUID,
                created_by: userUID
            });
            tampilkanNotifikasi("Setoran berhasil dicatat!", "success");
            formSetoran.reset();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mencatat setoran.", "error");
        } finally {
            setTombolLoading("btn-simpan-setoran", false, "Simpan Setoran");
        }
    };

    // 3. TAMPILKAN TABEL SETORAN (Urut Terbaru)
    const tabelSetoran = document.getElementById("tabel-setoran");
    const qSetoran = query(collection(db, "tahfidz"), orderBy("tanggal", "desc"));
    
    unsubscribeTahfidzSetoran = onSnapshot(qSetoran, (snapshot) => {
        if (snapshot.empty) {
            tabelSetoran.innerHTML = `<tr><td colspan="4" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }

        const rows = [];
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const dt = new Date(data.tanggal);
            const tgl = Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString("id-ID");
            const warnaNilai = data.nilai === "Maqbul" ? "red" : "green";
            
            rows.push(`
                <tr>
                    <td><strong>${escapeHtml(data.nama_santri || "-")}</strong><br><small style="color:gray">${escapeHtml(data.jenis || "-")} · ${escapeHtml(tgl)}</small></td>
                    <td>${escapeHtml(data.surah || "-")}</td>
                    <td style="color:${warnaNilai}; font-weight:bold;">${escapeHtml(data.nilai || "-")}</td>
                    <td><small>${escapeHtml(data.catatan || "-")}</small></td>
                </tr>
            `);
        });
        tabelSetoran.innerHTML = rows.join("");
    }, (error) => {
        console.error(error);
        tabelSetoran.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Gagal memuat riwayat setoran.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat riwayat setoran tahfidz.", "error");
    });
}