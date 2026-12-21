// portal/js/modules/asrama.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261221-4';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261129-1';

let unsubscribeAsramaChildren;
let unsubscribeAsramaJurnal;

export async function initAsrama() {
    console.log("Modul Asrama Dimuat");
    unsubscribeAsramaChildren?.();
    unsubscribeAsramaJurnal?.();

    const viewAsrama = document.getElementById("view-asrama");
    if (!document.getElementById("container-asrama")) {
        viewAsrama.innerHTML = `
            <h2>Mutaba'ah & Jurnal Asrama</h2>
            
            <div id="container-asrama" class="card mt-20" style="border-top: 4px solid var(--primary);">
                <h3>Form Jurnal Pelanggaran/Kebaikan (Adab)</h3>
                <form id="form-jurnal-adab" style="margin-top: 15px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                        <fieldset id="input-nama-santri-asrama" class="form-group child-radio-picker"></fieldset>
                        <div class="form-group">
                            <label for="input-jenis-adab">Jenis Catatan</label>
                            <select id="input-jenis-adab" required>
                                <option value="Kebaikan">Kebaikan / Prestasi (Poin +)</option>
                                <option value="Pelanggaran">Pelanggaran Adab (Poin -)</option>
                                <option value="Kesehatan">Kesehatan (Sakit/Obat)</option>
                            </select>
                        </div>
                    </div>
                    <div class="form-group" style="margin-top:15px;">
                        <label for="input-deskripsi-adab">Deskripsi Kejadian</label>
                        <input type="text" id="input-deskripsi-adab" placeholder="Misal: Membantu teman piket kamar" required>
                    </div>
                    <button type="submit" id="btn-simpan-adab" class="btn-primary mt-20">Catat di Jurnal Anak</button>
                </form>
            </div>

            <h3 style="margin-top: 30px; margin-bottom: 15px;">Buku Penghubung Asrama</h3>
            <div class="card">
                <div class="table-filter-bar">
                    <input type="search" id="asrama-filter-search" placeholder="Cari nama santri atau deskripsi kejadian..." aria-label="Cari jurnal asrama">
                    <select id="asrama-filter-jenis" aria-label="Filter jenis catatan">
                        <option value="">Semua Jenis</option>
                        <option value="Kebaikan">Kebaikan / Prestasi</option>
                        <option value="Pelanggaran">Pelanggaran Adab</option>
                        <option value="Kesehatan">Kesehatan / Medis</option>
                    </select>
                    <span id="asrama-filter-count" class="table-filter-count"></span>
                </div>
                <table class="table">
                    <thead><tr><th>Nama & Tanggal</th><th>Jenis</th><th>Deskripsi</th></tr></thead>
                    <tbody id="tabel-jurnal"></tbody>
                </table>
            </div>
        `;
    }
    pasangImporEkspor({
        root: document.getElementById("tabel-jurnal").closest(".card"),
        beforeSelector: ".table",
        collectionName: "jurnal_asrama",
        fields: ["anak_uid", "nama_santri", "jenis", "deskripsi", "tanggal"],
        required: ["nama_santri", "jenis", "deskripsi", "tanggal"],
        fileName: "jurnal-asrama"
    });

    // 1. ISI PILIHAN RADIO NAMA SANTRI
    const dropdownSantri = document.getElementById("input-nama-santri-asrama");
    let childPickerContext = null;
    try {
        childPickerContext = await loadChildPickerContext();
    } catch (error) {
        console.error("Gagal memuat penugasan pegawai untuk daftar anak:", error);
        dropdownSantri.innerHTML = `<legend>Nama anak</legend><p class="child-radio-empty">Gagal memuat penugasan. Muat ulang halaman atau hubungi Super Admin.</p>`;
        tampilkanNotifikasi("Gagal memuat profil penugasan untuk daftar anak.", "error");
    }
    unsubscribeAsramaChildren = onSnapshot(collection(db, "anak"), (snapshot) => {
        if (!childPickerContext) return;
        const children = snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }));
        renderChildRadioPicker(dropdownSantri, children, childPickerContext, {
            groupName: "asrama-anak-radio",
            legend: "Nama santri"
        });
    }, (error) => {
        console.error(error);
        dropdownSantri.innerHTML = `<legend>Nama anak</legend><p class="child-radio-empty">Gagal memuat daftar anak.</p>`;
        tampilkanNotifikasi("Gagal memuat data anak untuk jurnal asrama.", "error");
    });

    // 2. SIMPAN JURNAL ADAB
    const formAdab = document.getElementById("form-jurnal-adab");
    formAdab.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-adab", true, "Catat di Jurnal Anak");

        try {
            const userUid = auth.currentUser?.uid;
            if (!userUid) throw new Error("Sesi login berakhir. Silakan masuk kembali.");
            const selectedChild = getSelectedChildRadio(dropdownSantri);
            if (!selectedChild) throw new Error("Pilih nama santri terlebih dahulu.");
            const deskripsi = document.getElementById("input-deskripsi-adab").value.trim();
            if (!deskripsi) throw new Error("Deskripsi kejadian wajib diisi.");
            await addDoc(collection(db, "jurnal_asrama"), {
                anak_uid: selectedChild.childId,
                nama_santri: selectedChild.name,
                jenis: document.getElementById("input-jenis-adab").value,
                deskripsi,
                created_by: userUid,
                tanggal: new Date().toISOString()
            });
            tampilkanNotifikasi("Catatan berhasil dimasukkan ke jurnal asrama!", "success");
            formAdab.reset();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mencatat jurnal.", "error");
        } finally {
            setTombolLoading("btn-simpan-adab", false, "Catat di Jurnal Anak");
        }
    };

    // 3. TAMPILKAN TABEL JURNAL + FILTER CEPAT
    const tabelJurnal = document.getElementById("tabel-jurnal");
    const searchInput = document.getElementById("asrama-filter-search");
    const jenisFilter = document.getElementById("asrama-filter-jenis");
    const countLabel = document.getElementById("asrama-filter-count");
    let allJurnalRecords = [];

    const renderJurnalTable = () => {
        const keyword = (searchInput?.value || "").trim().toLowerCase();
        const jenisVal = jenisFilter?.value || "";
        const filtered = allJurnalRecords.filter((data) => {
            if (jenisVal && data.jenis !== jenisVal) return false;
            if (keyword) {
                const hay = `${data.nama_santri || ""} ${data.jenis || ""} ${data.deskripsi || ""}`.toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });
        if (countLabel) {
            countLabel.textContent = allJurnalRecords.length
                ? `Menampilkan ${filtered.length} dari ${allJurnalRecords.length} catatan`
                : "";
        }
        if (!filtered.length) {
            tabelJurnal.innerHTML = `<tr><td colspan="3" class="text-center text-muted">${allJurnalRecords.length ? "Tidak ada catatan yang cocok dengan filter." : "Belum ada data"}</td></tr>`;
            return;
        }
        const rows = filtered.map((data) => {
            const dt = new Date(data.tanggal);
            const tgl = Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString("id-ID");
            let badge = "";
            if (data.jenis === "Kebaikan") badge = `<span style="color:green; font-weight:bold;">[+] Prestasi</span>`;
            else if (data.jenis === "Pelanggaran") badge = `<span style="color:red; font-weight:bold;">[-] Pelanggaran</span>`;
            else if (data.jenis === "Kesehatan") badge = `<span style="color:orange; font-weight:bold;">[!] Medis</span>`;
            else badge = `<span style="font-weight:bold;">${escapeHtml(data.jenis || "-")}</span>`;

            return `
                <tr>
                    <td><strong>${escapeHtml(data.nama_santri || "-")}</strong><br><small style="color:gray">${escapeHtml(tgl)}</small></td>
                    <td>${badge}</td>
                    <td>${escapeHtml(data.deskripsi || "-")}</td>
                </tr>
            `;
        });
        tabelJurnal.innerHTML = rows.join("");
    };

    searchInput?.addEventListener("input", renderJurnalTable);
    jenisFilter?.addEventListener("change", renderJurnalTable);

    const qJurnal = query(collection(db, "jurnal_asrama"), orderBy("tanggal", "desc"));
    unsubscribeAsramaJurnal = onSnapshot(qJurnal, (snapshot) => {
        allJurnalRecords = snapshot.docs.map((docSnap) => docSnap.data());
        renderJurnalTable();
    }, (error) => {
        console.error(error);
        tabelJurnal.innerHTML = `<tr><td colspan="3" class="text-center text-danger">Gagal memuat jurnal asrama.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat jurnal asrama.", "error");
    });
}