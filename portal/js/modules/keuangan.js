// portal/js/modules/keuangan.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, deleteDoc, onSnapshot, query, orderBy, updateDoc, doc, serverTimestamp, limit } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading, setupSlideDrawer, wireSubTabs } from '../utils/ui.js?v=20261221-5';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261221-5';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261221-5';
import { filterChildrenForEmployee, isChildScopeRestricted } from '../utils/child-scope.mjs?v=20261221-5';
import { updatePublicStatisticsFromDonations } from '../utils/public-statistics.js?v=20261222-2';

let unsubscribeKas;
let unsubscribeDonasi;
let unsubscribeTabungan;
let unsubscribeTabunganKontak;
let unsubscribeTabunganAnak;
let activeKeuanganTab = "kas";

export async function initKeuangan() {
    console.log("Modul Keuangan Dimuat");
    unsubscribeKas?.();
    unsubscribeDonasi?.();
    unsubscribeTabungan?.();
    unsubscribeTabunganKontak?.();
    unsubscribeTabunganAnak?.();

    const viewKeuangan = document.getElementById("view-keuangan");
    let childPickerContext = null;
    let childAssignmentLoadError = "";
    try {
        childPickerContext = await loadChildPickerContext();
    } catch (error) {
        console.error("Gagal memuat profil penugasan untuk daftar akun anak:", error);
        childAssignmentLoadError = "Gagal memuat profil penugasan. Muat ulang halaman atau hubungi Super Admin.";
        tampilkanNotifikasi("Gagal memuat profil penugasan untuk daftar anak.", "error");
    }
    const isSuperAdmin = Boolean(
        childPickerContext?.employee?.role === "Super Admin"
        || childPickerContext?.employee?.roles?.includes("Super Admin")
    );

    // 1. INJEKSI UI KEUANGAN KE HTML (KPI + SUB-TABS + SLIDE-OVER DRAWER)
    if (!document.getElementById("container-keuangan")) {
        const uiHTML = `
            <div id="container-keuangan">
                <div class="finance-summary-grid" id="ringkasan-kas">
                    <div class="finance-summary-card is-in"><div class="kpi-card-top"><small>Total Pemasukan</small><span class="kpi-icon-badge is-emerald"><i class="fas fa-arrow-trend-up"></i></span></div><strong id="kas-total-masuk">Rp0</strong></div>
                    <div class="finance-summary-card is-out"><div class="kpi-card-top"><small>Total Pengeluaran</small><span class="kpi-icon-badge is-rose"><i class="fas fa-arrow-trend-down"></i></span></div><strong id="kas-total-keluar">Rp0</strong></div>
                    <div class="finance-summary-card is-balance" id="kas-saldo-card"><div class="kpi-card-top"><small>Saldo Kas Berjalan</small><span class="kpi-icon-badge is-gold"><i class="fas fa-wallet"></i></span></div><strong id="kas-total-saldo">Rp0</strong></div>
                </div>

                <div id="keuangan-subtabs" class="subtabs" role="tablist">
                    <button type="button" class="subtab-btn is-active" data-subtab-target="kas" role="tab"><i class="fas fa-wallet"></i> Arus Kas</button>
                    <button type="button" class="subtab-btn" data-subtab-target="donasi" role="tab"><i class="fas fa-hand-holding-heart"></i> Donasi Publik <span id="donasi-pending-badge" class="subtab-badge hidden">0</span></button>
                    <button type="button" class="subtab-btn" data-subtab-target="tabungan" role="tab"><i class="fas fa-piggy-bank"></i> Tabungan Anak</button>
                </div>

                <div id="keuangan-panel-kas" data-subtab-panel="kas">
                    <div class="section-toolbar">
                        <div>
                            <h3>Arus Kas Operasional</h3>
                            <p class="section-sub">Catat pemasukan infaq, zakat, wakaf, dan pengeluaran harian yayasan.</p>
                        </div>
                        <button id="btn-tambah-kas" class="btn-primary"><i class="fas fa-plus"></i> Input Kas Baru</button>
                    </div>

                    <div class="card" id="kas-table-card">
                        <div class="table-filter-bar">
                            <input type="search" id="kas-filter-search" placeholder="Cari keterangan atau kategori kas..." aria-label="Cari arus kas">
                            <select id="kas-filter-jenis" aria-label="Filter jenis kas">
                                <option value="">Semua Jenis</option>
                                <option value="Masuk">Pemasukan</option>
                                <option value="Keluar">Pengeluaran</option>
                            </select>
                            <select id="kas-filter-kategori" aria-label="Filter kategori saldo">
                                <option value="">Semua Kategori</option>
                                <option value="Umum">Umum</option>
                                <option value="Zakat">Zakat</option>
                                <option value="Wakaf">Wakaf</option>
                                <option value="Infaq Operasional">Infaq Operasional</option>
                                <option value="Dapur">Dana Dapur</option>
                                <option value="Listrik">Dana Listrik</option>
                            </select>
                            <span id="kas-filter-count" class="table-filter-count"></span>
                        </div>
                        <div class="table-scroll">
                            <table class="table">
                                <thead>
                                    <tr>
                                        <th>Tanggal</th>
                                        <th>Jenis</th>
                                        <th>Keterangan</th>
                                        <th style="text-align: right;">Nominal (Rp)</th>
                                        ${isSuperAdmin ? "<th>Aksi</th>" : ""}
                                    </tr>
                                </thead>
                                <tbody id="tabel-kas">
                                    <tr><td colspan="${isSuperAdmin ? 5 : 4}" class="text-center text-muted">Memuat data kas...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div id="keuangan-panel-donasi" data-subtab-panel="donasi" class="hidden">
                    <section class="card finance-donations" id="donasi-table-card">
                        <div class="card-head-inline">
                            <div>
                                <p class="page-eyebrow">TRANSFER MASUK</p>
                                <h3>Verifikasi Donasi Publik</h3>
                            </div>
                            <label class="finance-auto-cash">
                                <input type="checkbox" id="donasi-auto-kas" checked>
                                <span>Catat otomatis ke Arus Kas saat disetujui</span>
                            </label>
                        </div>
                        <div class="table-scroll mt-14">
                            <table class="table">
                                <thead><tr><th>Donatur</th><th>Nominal &amp; Peruntukan</th><th>Bukti</th><th>Status</th><th>Aksi</th></tr></thead>
                                <tbody id="tabel-donasi"><tr><td colspan="5" class="text-center text-muted">Memuat konfirmasi donasi...</td></tr></tbody>
                            </table>
                        </div>
                    </section>
                </div>

                <div id="keuangan-panel-tabungan" data-subtab-panel="tabungan" class="hidden">
                    <section class="card finance-donations" id="tabungan-card">
                        <div class="card-head-inline">
                            <div>
                                <p class="page-eyebrow">TABUNGAN SANTRI</p>
                                <h3>Transaksi &amp; Rekap Tabungan Anak</h3>
                            </div>
                        </div>
                        <form id="form-tabungan-anak" class="child-record-grid mt-12">
                            <fieldset id="tabungan-anak-select" class="form-group child-radio-picker"></fieldset>
                            <div class="form-group"><label for="tabungan-jenis">Jenis transaksi</label><select id="tabungan-jenis" required><option value="masuk">Setoran</option><option value="keluar">Penarikan</option></select></div>
                            <div class="form-group"><label for="tabungan-nominal">Nominal (Rp)</label><input id="tabungan-nominal" type="number" min="1" max="100000000" required></div>
                            <div class="form-group"><label for="tabungan-keterangan">Keterangan</label><input id="tabungan-keterangan" maxlength="300" required></div>
                            <button id="btn-simpan-tabungan" type="submit" class="btn-primary">Simpan Transaksi</button>
                        </form>
                        <div id="tabungan-saldo-ringkasan" class="savings-chip-grid"></div>
                        <div class="table-filter-bar">
                            <input type="search" id="tabungan-filter-search" placeholder="Cari nama anak atau keterangan tabungan..." aria-label="Cari transaksi tabungan">
                            <select id="tabungan-filter-jenis" aria-label="Filter jenis tabungan">
                                <option value="">Semua Jenis</option>
                                <option value="masuk">Setoran</option>
                                <option value="keluar">Penarikan</option>
                            </select>
                            <span id="tabungan-filter-count" class="table-filter-count"></span>
                        </div>
                        <div class="table-scroll">
                            <table class="table">
                                <thead><tr><th>Tanggal</th><th>Nama Anak</th><th>Jenis</th><th>Keterangan</th><th style="text-align:right;">Nominal</th>${isSuperAdmin ? "<th>Aksi</th>" : ""}</tr></thead>
                                <tbody id="tabel-tabungan"><tr><td colspan="${isSuperAdmin ? 6 : 5}" class="text-center text-muted">Memuat riwayat tabungan...</td></tr></tbody>
                            </table>
                        </div>
                    </section>
                </div>

                <div id="form-kas-container" class="hidden" role="dialog" aria-modal="true" aria-labelledby="form-kas-heading">
                    <div class="drawer-header">
                        <h3 id="form-kas-heading">Catat Transaksi Kas</h3>
                        <button type="button" id="btn-close-kas-drawer" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                    </div>
                    <div class="drawer-body">
                        <form id="form-tambah-kas">
                            <input type="hidden" id="edit-kas-id" value="">
                            <div class="form-group">
                                <label for="input-jenis-kas">Jenis Kas</label>
                                <select id="input-jenis-kas" required>
                                    <option value="Masuk">Pemasukan (Infaq/Usaha)</option>
                                    <option value="Keluar">Pengeluaran (Beli Barang/Gaji)</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="input-nominal-kas">Nominal (Rp)</label>
                                <input type="number" id="input-nominal-kas" min="1000" required>
                            </div>
                            <div class="form-group">
                                <label for="input-ket-kas">Keterangan</label>
                                <input type="text" id="input-ket-kas" placeholder="Misal: Beli beras 50kg" required>
                            </div>
                            <div class="form-group">
                                <label for="input-kategori-kas">Kategori saldo</label>
                                <select id="input-kategori-kas">
                                    <option value="Umum">Umum / belum dikategorikan</option>
                                    <option value="Zakat">Zakat</option>
                                    <option value="Wakaf">Wakaf</option>
                                    <option value="Infaq Operasional">Infaq Operasional</option>
                                    <option value="Dapur">Dana Dapur</option>
                                    <option value="Listrik">Dana Listrik</option>
                                </select>
                            </div>
                        </form>
                    </div>
                    <div class="drawer-footer">
                        <button type="button" id="btn-batal-kas" class="btn-secondary">Batal</button>
                        <button type="submit" form="form-tambah-kas" id="btn-simpan-kas" class="btn-primary">Simpan Kas</button>
                    </div>
                </div>
            </div>
        `;
        
        viewKeuangan.innerHTML = `<div class="page-head"><div><p class="page-eyebrow">FINANSIAL &amp; DONASI</p><h2>Keuangan &amp; Donasi</h2><p class="page-sub">Kelola arus kas operasional, verifikasi transfer donatur publik, dan saldo tabungan anak asuh.</p></div></div>` + uiHTML;
    }
    const containerKeuangan = document.getElementById("container-keuangan");
    if (!containerKeuangan.dataset.subtabsWired) {
        containerKeuangan.dataset.subtabsWired = "1";
        wireSubTabs(containerKeuangan, { defaultTab: activeKeuanganTab });
        containerKeuangan.querySelectorAll("[data-subtab-target]").forEach((btn) => {
            btn.addEventListener("click", () => { activeKeuanganTab = btn.dataset.subtabTarget; });
        });
    }
    pasangImporEkspor({
        root: document.getElementById("kas-table-card"),
        beforeSelector: ".table-filter-bar",
        collectionName: "arus_kas",
        fields: ["jenis", "nominal", "keterangan", "kategori", "tanggal"],
        required: ["jenis", "nominal", "keterangan", "tanggal"],
        numberFields: ["nominal"],
        dateFields: ["tanggal"],
        fileName: "arus-kas",
        label: "Arus kas operasional"
    });
    pasangImporEkspor({
        root: document.getElementById("donasi-table-card"),
        beforeSelector: ".table-scroll",
        collectionName: "donasi_masuk",
        fields: ["nama_donatur", "no_wa", "nominal", "peruntukan", "url_bukti", "status", "tanggal"],
        required: ["nama_donatur", "nominal", "peruntukan", "status", "tanggal"],
        numberFields: ["nominal"],
        dateFields: ["tanggal"],
        fileName: "konfirmasi-donasi",
        label: "Konfirmasi donasi"
    });
    pasangImporEkspor({
        root: document.getElementById("tabungan-card"),
        beforeSelector: "#form-tabungan-anak",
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
    const formKasHeading = document.getElementById("form-kas-heading");
    const editKasIdInput = document.getElementById("edit-kas-id");
    const formKas = document.getElementById("form-tambah-kas");
    const btnBatal = document.getElementById("btn-batal-kas");
    const btnCloseKasDrawer = document.getElementById("btn-close-kas-drawer");
    const btnSimpanKas = document.getElementById("btn-simpan-kas");
    const tabelKas = document.getElementById("tabel-kas");
    const savingForm = document.getElementById("form-tabungan-anak");
    const savingChildSelect = document.getElementById("tabungan-anak-select");
    let childContacts = [];
    let assignedChildren = [];
    let childContactLoadError = "";

    const resetKasFormMode = () => {
        formKas.reset();
        if (editKasIdInput) editKasIdInput.value = "";
        if (formKasHeading) formKasHeading.textContent = "Catat Transaksi Kas";
        if (btnSimpanKas) btnSimpanKas.textContent = "Simpan Kas";
    };
    const kasDrawer = setupSlideDrawer(formContainer, { onClose: resetKasFormMode });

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

    unsubscribeTabunganKontak = onSnapshot(query(collection(db, "anak_kontak"), orderBy("nama"), limit(500)), (snapshot) => {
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
        unsubscribeTabunganAnak = onSnapshot(collection(db, "anak"), (snapshot) => {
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
    savingForm.onsubmit = async (event) => {
        event.preventDefault();
        const selected = getSelectedChildRadio(savingChildSelect);
        if (!selected?.value || !selected.childId) {
            tampilkanNotifikasi("Pilih akun anak yang aktif.", "error");
            return;
        }
        setTombolLoading("btn-simpan-tabungan", true, "Simpan Transaksi");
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
    };

    btnTambah.onclick = () => {
        resetKasFormMode();
        kasDrawer.open();
        setTimeout(() => document.getElementById("input-nominal-kas")?.focus(), 120);
    };
    btnBatal.onclick = () => {
        kasDrawer.close();
        resetKasFormMode();
    };
    if (btnCloseKasDrawer) {
        btnCloseKasDrawer.onclick = () => {
            kasDrawer.close();
            resetKasFormMode();
        };
    }

    formKas.onsubmit = async (e) => {
        e.preventDefault();
        const editingKasId = (editKasIdInput?.value || "").trim();
        const btnLabel = editingKasId ? "Simpan Perubahan" : "Simpan Kas";
        setTombolLoading("btn-simpan-kas", true, btnLabel);

        try {
            const payload = {
                jenis: document.getElementById("input-jenis-kas").value,
                nominal: Number(document.getElementById("input-nominal-kas").value),
                keterangan: document.getElementById("input-ket-kas").value.trim(),
                kategori: document.getElementById("input-kategori-kas").value
            };
            if (!payload.keterangan) throw new Error("Keterangan kas wajib diisi.");
            if (editingKasId) {
                await updateDoc(doc(db, "arus_kas", editingKasId), {
                    ...payload,
                    updated_by: auth.currentUser.uid,
                    updated_at: new Date().toISOString()
                });
                tampilkanNotifikasi("Data kas berhasil diperbarui!", "success");
            } else {
                await addDoc(collection(db, "arus_kas"), {
                    ...payload,
                    created_by: auth.currentUser.uid,
                    tanggal: new Date().toISOString()
                });
                tampilkanNotifikasi("Data kas berhasil dicatat!", "success");
            }

            kasDrawer.close();
            resetKasFormMode();
        } catch (error) {
            console.error(error);
            tampilkanNotifikasi(error.message || "Gagal mencatat kas.", "error");
        } finally {
            setTombolLoading("btn-simpan-kas", false, editKasIdInput?.value ? "Simpan Perubahan" : "Simpan Kas");
        }
    };

    // 3. TAMPILKAN DATA KAS REALTIME (Diurutkan dari yang terbaru + Filter Cepat)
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

    let allCashRecords = [];
    const linkedDonationIds = new Set();
    const kasSearch = document.getElementById("kas-filter-search");
    const kasJenis = document.getElementById("kas-filter-jenis");
    const kasKategori = document.getElementById("kas-filter-kategori");
    const kasCount = document.getElementById("kas-filter-count");

    const renderCashTable = () => {
        const keyword = (kasSearch?.value || "").trim().toLowerCase();
        const jenisVal = kasJenis?.value || "";
        const kategoriVal = kasKategori?.value || "";
        const filtered = allCashRecords.filter((data) => {
            if (jenisVal && data.jenis !== jenisVal) return false;
            if (kategoriVal && (data.kategori || "Umum") !== kategoriVal) return false;
            if (keyword) {
                const hay = `${data.keterangan || ""} ${data.kategori || ""} ${data.jenis || ""}`.toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });
        if (kasCount) {
            kasCount.textContent = allCashRecords.length
                ? `Menampilkan ${filtered.length} dari ${allCashRecords.length} transaksi`
                : "";
        }
        tabelKas.innerHTML = "";
        const kasColspan = isSuperAdmin ? 5 : 4;
        if (!filtered.length) {
            tabelKas.innerHTML = `<tr><td colspan="${kasColspan}" class="text-center text-muted">${allCashRecords.length ? "Tidak ada transaksi yang cocok dengan filter." : "Belum ada data"}</td></tr>`;
            return;
        }
        const fragment = document.createDocumentFragment();
        filtered.forEach((data) => {
            const date = new Date(data.tanggal);
            const tgl = Number.isNaN(date.getTime()) ? "Tanggal tidak valid" : date.toLocaleDateString("id-ID");
            const nominalNum = Number(data.nominal) || 0;
            const nominalRp = fmtIdr(nominalNum);
            const badgeClass = data.jenis === "Masuk" ? "ui-badge-emerald" : "ui-badge-rose";
            const simbol = data.jenis === "Masuk" ? "+" : "-";

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td class="cell-num">${tgl}</td>
                <td><span class="ui-badge ${badgeClass}">${escapeHtml(data.jenis)}</span></td>
                <td>${escapeHtml(data.keterangan)}${data.kategori ? `<br><small class="cell-meta">${escapeHtml(data.kategori)}</small>` : ""}</td>
                <td class="cell-num" style="text-align: right; font-weight: 700;">${simbol} ${nominalRp}</td>
                ${isSuperAdmin ? `<td><div class="action-btn-group">
                    <button type="button" class="btn-secondary btn-sm" data-kas-edit="${escapeHtml(data.id)}" title="Edit kas">Edit</button>
                    <button type="button" class="btn-icon text-danger" data-kas-delete="${escapeHtml(data.id)}" title="Hapus kas"><i class="fas fa-trash"></i></button>
                </div></td>` : ""}
            `;
            fragment.appendChild(tr);
        });
        tabelKas.appendChild(fragment);

        if (isSuperAdmin) {
            tabelKas.querySelectorAll("[data-kas-edit]").forEach((btn) => {
                btn.onclick = () => {
                    const rec = allCashRecords.find((item) => item.id === btn.dataset.kasEdit);
                    if (!rec) return;
                    editKasIdInput.value = rec.id;
                    document.getElementById("input-jenis-kas").value = rec.jenis || "Masuk";
                    document.getElementById("input-nominal-kas").value = Number(rec.nominal) || 1000;
                    document.getElementById("input-ket-kas").value = rec.keterangan || "";
                    document.getElementById("input-kategori-kas").value = rec.kategori || "Umum";
                    if (formKasHeading) formKasHeading.textContent = "Edit Transaksi Kas";
                    if (btnSimpanKas) btnSimpanKas.textContent = "Simpan Perubahan";
                    kasDrawer.open();
                    setTimeout(() => document.getElementById("input-nominal-kas")?.focus(), 120);
                };
            });
            tabelKas.querySelectorAll("[data-kas-delete]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus transaksi kas ini secara permanen?")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "arus_kas", btn.dataset.kasDelete));
                        if (editKasIdInput?.value === btn.dataset.kasDelete) {
                            kasDrawer.close();
                            resetKasFormMode();
                        }
                        tampilkanNotifikasi("Transaksi kas dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus transaksi kas.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    [kasSearch, kasJenis, kasKategori].forEach((el) => el?.addEventListener("input", renderCashTable));
    [kasJenis, kasKategori].forEach((el) => el?.addEventListener("change", renderCashTable));

    const qKas = query(collection(db, "arus_kas"), orderBy("tanggal", "desc"));
    unsubscribeKas = onSnapshot(qKas, (snapshot) => {
        allCashRecords = [];
        linkedDonationIds.clear();
        let totalMasuk = 0;
        let totalKeluar = 0;

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            allCashRecords.push({ id: docSnap.id, ...data });
            if (data.donasi_id) linkedDonationIds.add(data.donasi_id);
            const nominalNum = Number(data.nominal) || 0;
            if (data.jenis === "Masuk") totalMasuk += nominalNum;
            else totalKeluar += nominalNum;
        });
        updateKasSummary(totalMasuk, totalKeluar);
        renderCashTable();
    }, (error) => {
        console.error(error);
        tabelKas.innerHTML = `<tr><td colspan="${isSuperAdmin ? 5 : 4}" class="text-center text-danger">Gagal memuat data kas.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat data kas. Periksa koneksi dan izin akses.", "error");
    });

    // 4. REKAP SALDO & RIWAYAT TABUNGAN ANAK
    let allTabunganRecords = [];
    const tabunganSummary = document.getElementById("tabungan-saldo-ringkasan");
    const tabunganTable = document.getElementById("tabel-tabungan");
    const tabunganSearch = document.getElementById("tabungan-filter-search");
    const tabunganJenis = document.getElementById("tabungan-filter-jenis");
    const tabunganCount = document.getElementById("tabungan-filter-count");

    const renderTabunganSection = () => {
        if (!tabunganTable) return;
        const saldoMap = new Map();
        allTabunganRecords.forEach((rec) => {
            const key = rec.anak_uid || rec.nama_anak || "anon";
            const entry = saldoMap.get(key) || { nama: rec.nama_anak || "Anak", saldo: 0 };
            const nominal = Number(rec.nominal) || 0;
            entry.saldo += rec.jenis === "masuk" ? nominal : -nominal;
            saldoMap.set(key, entry);
        });
        if (tabunganSummary) {
            const balances = [...saldoMap.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id"));
            tabunganSummary.innerHTML = balances.length
                ? balances.map((b) => `
                    <div class="savings-chip-card${b.saldo < 0 ? " is-neg" : ""}">
                        <small>${escapeHtml(b.nama)}</small>
                        <strong>${fmtIdr(b.saldo)}</strong>
                    </div>
                `).join("")
                : `<p class="text-muted" style="grid-column:1/-1;font-size:13px;">Belum ada saldo tabungan tercatat.</p>`;
        }

        const keyword = (tabunganSearch?.value || "").trim().toLowerCase();
        const jenisVal = tabunganJenis?.value || "";
        const filtered = allTabunganRecords.filter((rec) => {
            if (jenisVal && rec.jenis !== jenisVal) return false;
            if (keyword) {
                const hay = `${rec.nama_anak || ""} ${rec.keterangan || ""} ${rec.jenis || ""}`.toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });
        if (tabunganCount) {
            tabunganCount.textContent = allTabunganRecords.length
                ? `Menampilkan ${filtered.length} dari ${allTabunganRecords.length} transaksi`
                : "";
        }
        const colspan = isSuperAdmin ? 6 : 5;
        if (!filtered.length) {
            tabunganTable.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted">${allTabunganRecords.length ? "Tidak ada transaksi yang cocok." : "Belum ada transaksi tabungan."}</td></tr>`;
            return;
        }
        tabunganTable.innerHTML = filtered.map((rec) => {
            const dt = rec.created_at?.toDate ? rec.created_at.toDate() : new Date(rec.created_at || "");
            const tgl = Number.isNaN(dt.getTime()) ? "Baru saja" : dt.toLocaleDateString("id-ID");
            const isSetor = rec.jenis === "masuk";
            const badge = isSetor
                ? `<span class="ui-badge ui-badge-emerald">Setoran</span>`
                : `<span class="ui-badge ui-badge-rose">Penarikan</span>`;
            return `
                <tr>
                    <td class="cell-num">${escapeHtml(tgl)}</td>
                    <td><strong>${escapeHtml(rec.nama_anak || "-")}</strong></td>
                    <td>${badge}</td>
                    <td>${escapeHtml(rec.keterangan || "-")}</td>
                    <td class="cell-num" style="text-align:right;font-weight:700;">${isSetor ? "+" : "-"} ${fmtIdr(rec.nominal)}</td>
                    ${isSuperAdmin ? `<td><button type="button" class="btn-icon text-danger" data-tabungan-delete="${escapeHtml(rec.id)}" title="Hapus transaksi tabungan"><i class="fas fa-trash"></i></button></td>` : ""}
                </tr>
            `;
        }).join("");

        if (isSuperAdmin) {
            tabunganTable.querySelectorAll("[data-tabungan-delete]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus transaksi tabungan ini? Saldo tabungan anak akan ikut berubah.")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "tabungan_transaksi", btn.dataset.tabunganDelete));
                        tampilkanNotifikasi("Transaksi tabungan dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus transaksi tabungan.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    tabunganSearch?.addEventListener("input", renderTabunganSection);
    tabunganJenis?.addEventListener("change", renderTabunganSection);

    unsubscribeTabungan = onSnapshot(collection(db, "tabungan_transaksi"), (snapshot) => {
        allTabunganRecords = snapshot.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.created_at?.seconds || Number.MAX_SAFE_INTEGER) - (a.created_at?.seconds || Number.MAX_SAFE_INTEGER));
        renderTabunganSection();
    }, (error) => {
        console.error("Gagal memuat riwayat tabungan anak:", error);
        if (tabunganTable) {
            tabunganTable.innerHTML = `<tr><td colspan="${isSuperAdmin ? 6 : 5}" class="text-center text-danger">Gagal memuat riwayat tabungan.</td></tr>`;
        }
    });

    const mapDonationCategory = (peruntukan) => {
        const text = String(peruntukan || "").toLowerCase();
        if (text.includes("zakat")) return "Zakat";
        if (text.includes("wakaf")) return "Wakaf";
        if (text.includes("dapur") || text.includes("pangan") || text.includes("makan")) return "Dapur";
        if (text.includes("listrik")) return "Listrik";
        return "Infaq Operasional";
    };

    unsubscribeDonasi = onSnapshot(query(collection(db, "donasi_masuk"), orderBy("tanggal", "desc")), { includeMetadataChanges: true }, (snapshot) => {
        updatePublicStatisticsFromDonations(snapshot).catch((error) => {
            console.error("Gagal memperbarui statistik publik dari donasi:", error);
            tampilkanNotifikasi("Statistik donatur publik gagal diperbarui.", "error");
        });
        const donationTable = document.getElementById("tabel-donasi");
        const pendingBadge = document.getElementById("donasi-pending-badge");
        const pendingCount = snapshot.docs.filter((d) => (d.data().status || "Menunggu Verifikasi") === "Menunggu Verifikasi").length;
        if (pendingBadge) {
            pendingBadge.textContent = String(pendingCount);
            pendingBadge.classList.toggle("hidden", pendingCount === 0);
        }
        donationTable.innerHTML = "";
        if (snapshot.empty) {
            donationTable.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Belum ada data</td></tr>`;
            return;
        }
        const donationById = new Map();
        snapshot.forEach((donation) => {
            const data = donation.data();
            donationById.set(donation.id, data);
            const row = document.createElement("tr");
            const nominal = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(data.nominal) || 0);
            const statusText = data.status || "Menunggu Verifikasi";
            const statusClass = statusText === "Disetujui"
                ? "ui-badge-emerald"
                : statusText === "Ditolak"
                    ? "ui-badge-rose"
                    : "ui-badge-amber";
            row.innerHTML = `
                <td><strong>${escapeHtml(data.nama_donatur || "Hamba Allah")}</strong><br><small class="cell-meta">${escapeHtml(data.no_wa || "")}</small></td>
                <td class="cell-num"><strong>${nominal}</strong><br><small class="cell-meta">${escapeHtml(data.peruntukan || "-")}</small></td>
                <td>${/^https:\/\//i.test(String(data.url_bukti || "")) ? `<a class="btn-secondary btn-sm" href="${escapeHtml(data.url_bukti)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-image"></i> Lihat bukti</a>` : "<span class='cell-meta'>Tidak ada</span>"}</td>
                <td><span class="ui-badge ${statusClass}">${escapeHtml(statusText)}</span></td>
                <td>${statusText === "Menunggu Verifikasi"
                    ? `<div class="action-btn-group"><button type="button" class="btn-primary btn-sm btn-status-donasi" data-id="${donation.id}" data-status="Disetujui">Setujui</button><button type="button" class="btn-secondary btn-sm text-danger btn-status-donasi" data-id="${donation.id}" data-status="Ditolak">Tolak</button></div>`
                    : "<span class='cell-meta'>—</span>"}</td>
            `;
            donationTable.appendChild(row);
        });
        donationTable.querySelectorAll(".btn-status-donasi").forEach((button) => {
            button.addEventListener("click", async () => {
                const nextStatus = button.dataset.status;
                const autoKas = Boolean(document.getElementById("donasi-auto-kas")?.checked);
                const confirmText = nextStatus === "Disetujui" && autoKas
                    ? "Setujui donasi ini dan catat otomatis sebagai Pemasukan di Arus Kas?"
                    : `Ubah status konfirmasi menjadi ${nextStatus}?`;
                if (!confirm(confirmText)) return;
                button.disabled = true;
                try {
                    const donationId = button.dataset.id;
                    const donationData = donationById.get(donationId);
                    await updateDoc(doc(db, "donasi_masuk", donationId), {
                        status: nextStatus,
                        diverifikasi_pada: new Date().toISOString(),
                        updated_by: auth.currentUser.uid
                    });
                    if (nextStatus === "Disetujui" && autoKas && donationData && !linkedDonationIds.has(donationId)) {
                        const nominalNum = Number(donationData.nominal) || 0;
                        if (nominalNum > 0) {
                            await addDoc(collection(db, "arus_kas"), {
                                jenis: "Masuk",
                                nominal: nominalNum,
                                keterangan: `Donasi publik: ${donationData.nama_donatur || "Hamba Allah"}${donationData.peruntukan ? ` (${donationData.peruntukan})` : ""}`,
                                kategori: mapDonationCategory(donationData.peruntukan),
                                donasi_id: donationId,
                                created_by: auth.currentUser.uid,
                                tanggal: new Date().toISOString()
                            });
                        }
                    }
                    tampilkanNotifikasi(
                        nextStatus === "Disetujui" && autoKas
                            ? "Donasi disetujui dan otomatis dicatat ke Arus Kas."
                            : "Status donasi berhasil diperbarui.",
                        "success"
                    );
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