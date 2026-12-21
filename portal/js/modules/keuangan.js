// portal/js/modules/keuangan.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, onSnapshot, query, orderBy, updateDoc, doc, serverTimestamp, limit } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261128-1';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261129-1';
import { filterChildrenForEmployee, isChildScopeRestricted } from '../utils/child-scope.mjs?v=20261129-1';
import { updatePublicStatisticsFromDonations } from '../utils/public-statistics.js?v=20261129-1';

export async function initKeuangan() {
    console.log("Modul Keuangan Dimuat");

    const viewKeuangan = document.getElementById("view-keuangan");

    // 1. INJEKSI UI KEUANGAN KE HTML
    if (!document.getElementById("container-keuangan")) {
        const uiHTML = `
            <div id="container-keuangan">
                <div class="flex-between" style="margin-bottom: 20px;">
                    <h3>Arus Kas Operasional</h3>
                    <button id="btn-tambah-kas" class="btn-primary"><i class="fas fa-plus"></i> Input Kas Baru</button>
                </div>
                
                <div class="finance-summary-grid" id="ringkasan-kas">
                    <div class="finance-summary-card is-in"><small>Total Pemasukan</small><strong id="kas-total-masuk">Rp0</strong></div>
                    <div class="finance-summary-card is-out"><small>Total Pengeluaran</small><strong id="kas-total-keluar">Rp0</strong></div>
                    <div class="finance-summary-card" id="kas-saldo-card"><small>Saldo Kas Berjalan</small><strong id="kas-total-saldo">Rp0</strong></div>
                </div>

                <div id="form-kas-container" class="card hidden" style="margin-bottom: 20px; border-left: 4px solid var(--secondary);">
                    <form id="form-tambah-kas">
                        <div class="finance-form-grid">
                            <div class="form-group">
                                <label>Jenis Kas</label>
                                <select id="input-jenis-kas" required>
                                    <option value="Masuk">Pemasukan (Infaq/Usaha)</option>
                                    <option value="Keluar">Pengeluaran (Beli Barang/Gaji)</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Nominal (Rp)</label>
                                <input type="number" id="input-nominal-kas" min="1000" required>
                            </div>
                            <div class="form-group">
                                <label>Keterangan</label>
                                <input type="text" id="input-ket-kas" placeholder="Misal: Beli beras 50kg" required>
                            </div>
                            <div class="form-group">
                                <label>Kategori saldo</label>
                                <select id="input-kategori-kas">
                                    <option value="Umum">Umum / belum dikategorikan</option>
                                    <option value="Zakat">Zakat</option>
                                    <option value="Wakaf">Wakaf</option>
                                    <option value="Infaq Operasional">Infaq Operasional</option>
                                    <option value="Dapur">Dana Dapur</option>
                                    <option value="Listrik">Dana Listrik</option>
                                </select>
                            </div>
                        </div>
                        <div style="text-align: right; margin-top: 15px;">
                            <button type="button" id="btn-batal-kas" class="btn-icon text-muted" style="margin-right: 15px;">Batal</button>
                            <button type="submit" id="btn-simpan-kas" class="btn-primary">Simpan Kas</button>
                        </div>
                    </form>
                </div>

                <div class="card">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Tanggal</th>
                                <th>Jenis</th>
                                <th>Keterangan</th>
                                <th style="text-align: right;">Nominal (Rp)</th>
                            </tr>
                        </thead>
                        <tbody id="tabel-kas">
                            <tr><td colspan="4" class="text-center text-muted">Memuat data kas...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        
        // Hapus teks default bawaan HTML, lalu masukkan UI baru
        viewKeuangan.innerHTML = `<h2>Keuangan & Arus Kas</h2>` + uiHTML;
    }
    const containerKeuangan = document.getElementById("container-keuangan");
    if (!document.getElementById("tabel-donasi")) {
        containerKeuangan.insertAdjacentHTML("beforeend", `
            <section class="card finance-donations">
                <h3>Verifikasi Donasi Publik</h3>
                <div class="table-scroll">
                    <table class="table">
                        <thead><tr><th>Donatur</th><th>Nominal & Peruntukan</th><th>Bukti</th><th>Status</th><th>Aksi</th></tr></thead>
                        <tbody id="tabel-donasi"><tr><td colspan="5" class="text-center text-muted">Memuat konfirmasi donasi...</td></tr></tbody>
                    </table>
                </div>
            </section>
        `);
    }
    if (!document.getElementById("form-tabungan-anak")) {
        containerKeuangan.insertAdjacentHTML("beforeend", `
            <section class="card finance-donations">
                <h3>Transaksi tabungan anak</h3>
                <form id="form-tabungan-anak" class="child-record-grid">
                    <fieldset id="tabungan-anak-select" class="form-group child-radio-picker"></fieldset>
                    <div class="form-group"><label for="tabungan-jenis">Jenis transaksi</label><select id="tabungan-jenis" required><option value="masuk">Setoran</option><option value="keluar">Penarikan</option></select></div>
                    <div class="form-group"><label for="tabungan-nominal">Nominal (Rp)</label><input id="tabungan-nominal" type="number" min="1" max="100000000" required></div>
                    <div class="form-group"><label for="tabungan-keterangan">Keterangan</label><input id="tabungan-keterangan" maxlength="300" required></div>
                    <button id="btn-simpan-tabungan" type="submit" class="btn-primary">Simpan Transaksi</button>
                </form>
            </section>
        `);
    }
    pasangImporEkspor({
        root: viewKeuangan,
        beforeSelector: "#container-keuangan",
        collectionName: "arus_kas",
        fields: ["jenis", "nominal", "keterangan", "kategori", "tanggal"],
        required: ["jenis", "nominal", "keterangan", "tanggal"],
        numberFields: ["nominal"],
        dateFields: ["tanggal"],
        fileName: "arus-kas",
        label: "Arus kas operasional"
    });
    pasangImporEkspor({
        root: viewKeuangan,
        collectionName: "donasi_masuk",
        fields: ["nama_donatur", "no_wa", "nominal", "peruntukan", "url_bukti", "status", "tanggal"],
        required: ["nama_donatur", "nominal", "peruntukan", "status", "tanggal"],
        numberFields: ["nominal"],
        dateFields: ["tanggal"],
        fileName: "konfirmasi-donasi",
        label: "Konfirmasi donasi"
    });
    pasangImporEkspor({
        root: viewKeuangan,
        collectionName: "tabungan_transaksi",
        fields: ["anak_uid", "akun_uid", "nama_anak", "jenis", "nominal", "keterangan"],
        required: ["anak_uid", "akun_uid", "nama_anak", "jenis", "nominal", "keterangan"],
        numberFields: ["nominal"],
        serverTimestampFields: ["created_at"],
        fileName: "transaksi-tabungan-anak",
        label: "Transaksi tabungan anak"
    });

    // 2. LOGIKA FORM KAS
    const btnTambah = document.getElementById("btn-tambah-kas");
    const formContainer = document.getElementById("form-kas-container");
    const formKas = document.getElementById("form-tambah-kas");
    const btnBatal = document.getElementById("btn-batal-kas");
    const tabelKas = document.getElementById("tabel-kas");
    const savingForm = document.getElementById("form-tabungan-anak");
    const savingChildSelect = document.getElementById("tabungan-anak-select");
    let childPickerContext = null;
    let childContacts = [];
    let assignedChildren = [];
    let childAssignmentLoadError = "";
    let childContactLoadError = "";
    try {
        childPickerContext = await loadChildPickerContext();
    } catch (error) {
        console.error("Gagal memuat profil penugasan untuk daftar akun anak:", error);
        childAssignmentLoadError = "Gagal memuat profil penugasan. Muat ulang halaman atau hubungi Super Admin.";
        tampilkanNotifikasi("Gagal memuat profil penugasan untuk daftar anak.", "error");
    }

    const renderSavingChildPicker = () => {
        if (!childPickerContext) {
            savingChildSelect.innerHTML = `<legend>Nama anak</legend><p class="child-radio-empty">${childAssignmentLoadError}</p>`;
            return;
        }
        const childById = new Map(assignedChildren.map((child) => [child.id, child]));
        const pickerRecords = childContacts.flatMap((contact) => {
            const data = contact.data();
            if (!data.anak_uid) return [];
            const linkedChild = childById.get(data.anak_uid);
            if (isChildScopeRestricted(childPickerContext) && !linkedChild) return [];
            return [{
                id: data.anak_uid || contact.id,
                data: {
                    ...(linkedChild?.data || {}),
                    nama: data.nama || linkedChild?.data.nama || "Anak",
                    accountUid: contact.id
                }
            }];
        });
        renderChildRadioPicker(savingChildSelect, pickerRecords, childPickerContext, {
            groupName: "tabungan-anak-radio",
            legend: "Nama anak",
            valueForChild: (child) => child.data.accountUid,
            childIdForChild: (child) => child.id,
            emptyMessage: childAssignmentLoadError || childContactLoadError || undefined
        });
    };

    onSnapshot(query(collection(db, "anak_kontak"), orderBy("nama"), limit(500)), (snapshot) => {
        childContacts = snapshot.docs;
        childContactLoadError = "";
        renderSavingChildPicker();
    }, (error) => {
        console.error("Gagal memuat daftar akun anak untuk transaksi tabungan:", error);
        childContacts = [];
        childContactLoadError = "Gagal memuat daftar akun anak.";
        renderSavingChildPicker();
        tampilkanNotifikasi("Gagal memuat daftar akun anak untuk transaksi tabungan.", "error");
    });
    if (childPickerContext && isChildScopeRestricted(childPickerContext)) {
        onSnapshot(collection(db, "anak"), (snapshot) => {
            assignedChildren = filterChildrenForEmployee(
                snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() })),
                childPickerContext
            );
            childAssignmentLoadError = "";
            renderSavingChildPicker();
        }, (error) => {
            console.error("Gagal memuat data penugasan anak untuk transaksi tabungan:", error);
            assignedChildren = [];
            childAssignmentLoadError = "Gagal memuat data penugasan anak.";
            renderSavingChildPicker();
            tampilkanNotifikasi("Gagal memuat data penugasan anak untuk transaksi tabungan.", "error");
        });
    }
    savingForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const selected = getSelectedChildRadio(savingChildSelect);
        if (!selected?.value || !selected.childId) {
            tampilkanNotifikasi("Pilih akun anak yang aktif.", "error");
            return;
        }
        setTombolLoading("btn-simpan-tabungan", true, "Menyimpan...");
        try {
            await addDoc(collection(db, "tabungan_transaksi"), {
                anak_uid: selected.childId,
                akun_uid: selected.value,
                nama_anak: selected.name,
                jenis: document.getElementById("tabungan-jenis").value,
                nominal: Number(document.getElementById("tabungan-nominal").value),
                keterangan: document.getElementById("tabungan-keterangan").value.trim(),
                created_by: auth.currentUser.uid,
                created_at: serverTimestamp()
            });
            savingForm.reset();
            tampilkanNotifikasi("Transaksi tabungan berhasil dicatat.", "success");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mencatat transaksi tabungan.", "error");
        } finally {
            setTombolLoading("btn-simpan-tabungan", false, "Simpan Transaksi");
        }
    });

    btnTambah.onclick = () => formContainer.classList.remove("hidden");
    btnBatal.onclick = () => {
        formContainer.classList.add("hidden");
        formKas.reset();
    };

    formKas.onsubmit = async (e) => {
        e.preventDefault();
        setTombolLoading("btn-simpan-kas", true, "Menyimpan...");

        try {
            await addDoc(collection(db, "arus_kas"), {
                jenis: document.getElementById("input-jenis-kas").value,
                nominal: Number(document.getElementById("input-nominal-kas").value),
                keterangan: document.getElementById("input-ket-kas").value.trim(),
                kategori: document.getElementById("input-kategori-kas").value,
                created_by: auth.currentUser.uid,
                tanggal: new Date().toISOString()
            });

            tampilkanNotifikasi("Data kas berhasil dicatat!", "success");
            formKas.reset();
            formContainer.classList.add("hidden");
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi("Gagal mencatat kas.", "error");
        } finally {
            setTombolLoading("btn-simpan-kas", false, "Simpan Kas");
        }
    };

    // 3. TAMPILKAN DATA KAS REALTIME (Diurutkan dari yang terbaru)
    const fmtIdr = (val) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(val) || 0);
    const updateKasSummary = (masuk, keluar) => {
        const saldo = masuk - keluar;
        const elMasuk = document.getElementById("kas-total-masuk");
        const elKeluar = document.getElementById("kas-total-keluar");
        const elSaldo = document.getElementById("kas-total-saldo");
        const saldoCard = document.getElementById("kas-saldo-card");
        if (elMasuk) elMasuk.textContent = fmtIdr(masuk);
        if (elKeluar) elKeluar.textContent = fmtIdr(keluar);
        if (elSaldo) elSaldo.textContent = fmtIdr(saldo);
        if (saldoCard) saldoCard.classList.toggle("is-neg", saldo < 0);
    };

    const qKas = query(collection(db, "arus_kas"), orderBy("tanggal", "desc"));
    onSnapshot(qKas, (snapshot) => {
        tabelKas.innerHTML = "";
        
        if (snapshot.empty) {
            updateKasSummary(0, 0);
            tabelKas.innerHTML = `<tr><td colspan="4" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }

        let totalMasuk = 0;
        let totalKeluar = 0;

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const date = new Date(data.tanggal);
            const tgl = Number.isNaN(date.getTime()) ? "Tanggal tidak valid" : date.toLocaleDateString("id-ID");
            const nominalNum = Number(data.nominal) || 0;
            
            // Format Rupiah
            const nominalRp = fmtIdr(nominalNum);
            
            let badgeWarna = data.jenis === "Masuk" ? "background: #d1fae5; color: #065f46;" : "background: #fee2e2; color: #991b1b;";
            let simbol = data.jenis === "Masuk" ? "+" : "-";

            if (data.jenis === "Masuk") totalMasuk += nominalNum;
            else totalKeluar += nominalNum;

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${tgl}</td>
                <td><span style="${badgeWarna} padding: 3px 8px; border-radius: 12px; font-size: 12px; font-weight: bold;">${escapeHtml(data.jenis)}</span></td>
                <td>${escapeHtml(data.keterangan)}${data.kategori ? `<br><small>${escapeHtml(data.kategori)}</small>` : ""}</td>
                <td style="text-align: right; font-weight: bold;">${simbol} ${nominalRp}</td>
            `;
            tabelKas.appendChild(tr);
        });
        updateKasSummary(totalMasuk, totalKeluar);
    }, (error) => {
        console.error(error);
        tabelKas.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Gagal memuat data kas.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data kas. Periksa koneksi dan izin akses.", "error");
    });

    onSnapshot(query(collection(db, "donasi_masuk"), orderBy("tanggal", "desc")), { includeMetadataChanges: true }, (snapshot) => {
        updatePublicStatisticsFromDonations(snapshot).catch((error) => {
            console.error("Gagal memperbarui statistik publik dari donasi:", error);
            tampilkanNotifikasi("Statistik donatur publik gagal diperbarui.", "error");
        });
        const donationTable = document.getElementById("tabel-donasi");
        donationTable.innerHTML = "";
        if (snapshot.empty) {
            donationTable.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }
        snapshot.forEach((donation) => {
            const data = donation.data();
            const row = document.createElement("tr");
            const nominal = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(data.nominal) || 0);
            row.innerHTML = `
                <td><strong>${escapeHtml(data.nama_donatur || "Hamba Allah")}</strong><br><small>${escapeHtml(data.no_wa || "")}</small></td>
                <td>${nominal}<br><small>${escapeHtml(data.peruntukan || "-")}</small></td>
                <td>${/^https:\/\//i.test(String(data.url_bukti || "")) ? `<a href="${escapeHtml(data.url_bukti)}" target="_blank" rel="noopener noreferrer">Lihat bukti</a>` : "Tidak ada"}</td>
                <td>${escapeHtml(data.status || "Menunggu Verifikasi")}</td>
                <td>${data.status === "Menunggu Verifikasi"
                    ? `<button type="button" class="btn-primary btn-status-donasi" data-id="${donation.id}" data-status="Disetujui">Setujui</button> <button type="button" class="btn-primary btn-status-donasi" data-id="${donation.id}" data-status="Ditolak" style="background:var(--danger)">Tolak</button>`
                    : "-"}</td>
            `;
            donationTable.appendChild(row);
        });
        donationTable.querySelectorAll(".btn-status-donasi").forEach((button) => {
            button.addEventListener("click", async () => {
                if (!confirm(`Ubah status konfirmasi menjadi ${button.dataset.status}?`)) return;
                button.disabled = true;
                try {
                    await updateDoc(doc(db, "donasi_masuk", button.dataset.id), {
                        status: button.dataset.status,
                        diverifikasi_pada: new Date().toISOString(),
                        updated_by: auth.currentUser.uid
                    });
                    tampilkanNotifikasi("Status donasi berhasil diperbarui.", "success");
                } catch (error) {
                    console.error(error);
                    tampilkanNotifikasi("Gagal memperbarui status donasi.", "error");
                    button.disabled = false;
                }
            });
        });
    }, (error) => {
        console.error(error);
        tampilkanNotifikasi("Gagal memuat konfirmasi donasi.", "error");
    });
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