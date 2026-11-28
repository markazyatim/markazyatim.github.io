// portal/js/modules/asrama.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { pasangImporEkspor } from '../utils/data-transfer.js';

export function initAsrama() {
    console.log("Modul Asrama Dimuat");

    const viewAsrama = document.getElementById("view-asrama");
    if (!document.getElementById("container-asrama")) {
        viewAsrama.innerHTML = `
            <h2>Mutaba'ah & Jurnal Asrama</h2>
            
            <div id="container-asrama" class="card mt-20" style="border-top: 4px solid var(--primary);">
                <h3>Form Jurnal Pelanggaran/Kebaikan (Adab)</h3>
                <form id="form-jurnal-adab" style="margin-top: 15px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                        <div class="form-group">
                            <label>Nama Santri</label>
                            <select id="input-nama-santri-asrama" required>
                                <option value="">-- Pilih Anak --</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Jenis Catatan</label>
                            <select id="input-jenis-adab" required>
                                <option value="Kebaikan">Kebaikan / Prestasi (Poin +)</option>
                                <option value="Pelanggaran">Pelanggaran Adab (Poin -)</option>
                                <option value="Kesehatan">Kesehatan (Sakit/Obat)</option>
                            </select>
                        </div>
                    </div>
                    <div class="form-group" style="margin-top:15px;">
                        <label>Deskripsi Kejadian</label>
                        <input type="text" id="input-deskripsi-adab" placeholder="Misal: Membantu teman piket kamar" required>
                    </div>
                    <button type="submit" id="btn-simpan-adab" class="btn-primary mt-20">Catat di Jurnal Anak</button>
                </form>
            </div>

            <h3 style="margin-top: 30px; margin-bottom: 15px;">Buku Penghubung Asrama</h3>
            <div class="card">
                <table class="table">
                    <thead><tr><th>Nama & Tanggal</th><th>Jenis</th><th>Deskripsi</th></tr></thead>
                    <tbody id="tabel-jurnal"></tbody>
                </table>
            </div>
        `;
    }
    pasangImporEkspor({
        root: viewAsrama,
        collectionName: "jurnal_asrama",
        fields: ["nama_santri", "jenis", "deskripsi", "tanggal"],
        required: ["nama_santri", "jenis", "deskripsi", "tanggal"],
        fileName: "jurnal-asrama"
    });

    // 1. ISI DROPDOWN NAMA SANTRI
    const dropdownSantri = document.getElementById("input-nama-santri-asrama");
    onSnapshot(collection(db, "anak"), (snapshot) => {
        dropdownSantri.innerHTML = `<option value="">-- Pilih Anak --</option>`;
        if (snapshot.empty) {
            dropdownSantri.insertAdjacentHTML("beforeend", `<option value="" disabled>Belum ada data</option>`);
            return;
        }
        snapshot.forEach(doc => {
            const opt = document.createElement("option");
            opt.value = doc.data().nama;
            opt.textContent = doc.data().nama;
            dropdownSantri.appendChild(opt);
        });
    }, (error) => {
        console.error(error);
        dropdownSantri.innerHTML = `<option value="">Gagal memuat daftar anak</option>`;
        tampilkanNotifikasi("Gagal memuat data anak untuk jurnal asrama.", "error");
    });

    // 2. SIMPAN JURNAL ADAB
    const formAdab = document.getElementById("form-jurnal-adab");
    formAdab.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-adab", true, "Menyimpan...");

        try {
            await addDoc(collection(db, "jurnal_asrama"), {
                nama_santri: document.getElementById("input-nama-santri-asrama").value,
                jenis: document.getElementById("input-jenis-adab").value,
                deskripsi: document.getElementById("input-deskripsi-adab").value,
                created_by: auth.currentUser.uid,
                tanggal: new Date().toISOString()
            });
            tampilkanNotifikasi("Catatan berhasil dimasukkan ke buku induk!", "success");
            formAdab.reset();
        } catch (error) {
            tampilkanNotifikasi("Gagal mencatat jurnal.", "error");
        } finally {
            setTombolLoading("btn-simpan-adab", false, "Catat di Jurnal Anak");
        }
    };

    // 3. TAMPILKAN TABEL JURNAL
    const tabelJurnal = document.getElementById("tabel-jurnal");
    const qJurnal = query(collection(db, "jurnal_asrama"), orderBy("tanggal", "desc"));
    
    onSnapshot(qJurnal, (snapshot) => {
        tabelJurnal.innerHTML = "";
        if (snapshot.empty) {
            tabelJurnal.innerHTML = `<tr><td colspan="3" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const tgl = new Date(data.tanggal).toLocaleDateString("id-ID");
            
            let badge = "";
            if(data.jenis === "Kebaikan") badge = `<span style="color:green; font-weight:bold;">[+] Prestasi</span>`;
            else if(data.jenis === "Pelanggaran") badge = `<span style="color:red; font-weight:bold;">[-] Pelanggaran</span>`;
            else badge = `<span style="color:orange; font-weight:bold;">[!] Medis</span>`;

            tabelJurnal.innerHTML += `
                <tr>
                    <td><strong>${escapeHtml(data.nama_santri)}</strong><br><small style="color:gray">${tgl}</small></td>
                    <td>${badge}</td>
                    <td>${escapeHtml(data.deskripsi)}</td>
                </tr>
            `;
        });
    }, (error) => {
        console.error(error);
        tabelJurnal.innerHTML = `<tr><td colspan="3" class="text-center text-danger">Gagal memuat jurnal asrama.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat jurnal asrama.", "error");
    });
}