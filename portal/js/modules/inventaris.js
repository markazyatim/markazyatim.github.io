import { auth, db } from '../config/firebase.js';
import {
    collection,
    doc,
    onSnapshot,
    orderBy,
    query,
    writeBatch
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading, setupSlideDrawer } from '../utils/ui.js?v=20261221-5';
import { pasangEksporSaja } from '../utils/data-transfer.js?v=20261221-5';
import { getSelectableAsrama } from '../utils/master-data.mjs?v=20261222-2';

const INVENTORY_COLLECTION = "inventaris";
const PUBLIC_INVENTORY_COLLECTION = "inventaris_publik";
let unsubscribeInventorySnapshot;
let unsubscribeInventoryDormSnapshot;

export async function initInventaris() {
    unsubscribeInventorySnapshot?.();
    unsubscribeInventoryDormSnapshot?.();
    const view = document.getElementById("view-inventaris");
    if (!document.getElementById("inventaris-list-card")) {
        view.innerHTML = `
            <div class="page-head">
                <div>
                    <p class="page-eyebrow">SARANA &amp; PRASARANA</p>
                    <h2>Inventaris Asrama</h2>
                    <p class="page-sub">Catatan internal hanya tersedia di portal. Papan 3D publik menampilkan nama barang, jumlah, lokasi, dan kondisi.</p>
                </div>
                <button id="btn-tambah-inventaris" type="button" class="btn-primary"><i class="fas fa-plus"></i> Tambah Barang</button>
            </div>

            <div class="finance-summary-grid" id="ringkasan-inventaris">
                <div class="finance-summary-card is-balance">
                    <div class="kpi-card-top"><small>Jenis Barang</small><span class="kpi-icon-badge is-emerald"><i class="fas fa-boxes-stacked"></i></span></div>
                    <strong id="inv-kpi-jenis">0</strong>
                </div>
                <div class="finance-summary-card is-in">
                    <div class="kpi-card-top"><small>Total Unit Tersedia</small><span class="kpi-icon-badge is-sky"><i class="fas fa-cubes"></i></span></div>
                    <strong id="inv-kpi-unit">0</strong>
                </div>
                <div class="finance-summary-card is-out">
                    <div class="kpi-card-top"><small>Perlu Perbaikan / Rusak</small><span class="kpi-icon-badge is-rose"><i class="fas fa-triangle-exclamation"></i></span></div>
                    <strong id="inv-kpi-rusak">0</strong>
                </div>
            </div>

            <div class="card" id="inventaris-list-card">
                <div class="table-filter-bar">
                    <input type="search" id="inventaris-filter-search" placeholder="Cari nama barang, kategori, lokasi, atau catatan..." aria-label="Cari inventaris">
                    <select id="inventaris-filter-kondisi" aria-label="Filter kondisi barang">
                        <option value="">Semua Kondisi</option>
                        <option value="Baik">Baik</option>
                        <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                        <option value="Rusak">Rusak</option>
                    </select>
                    <span id="inventaris-filter-count" class="table-filter-count"></span>
                </div>
                <div class="table-scroll">
                    <table class="table">
                        <thead>
                            <tr><th>Nama</th><th>Kategori</th><th>Jumlah</th><th>Lokasi</th><th>Kondisi</th><th>Catatan internal</th><th>Aksi</th></tr>
                        </thead>
                        <tbody id="tabel-inventaris"><tr><td colspan="7" class="text-center text-muted">Memuat data inventaris...</td></tr></tbody>
                    </table>
                </div>
            </div>

            <div id="drawer-inventaris" class="hidden" role="dialog" aria-modal="true" aria-labelledby="inventaris-drawer-title">
                <div class="drawer-header">
                    <h3 id="inventaris-drawer-title">Tambah Barang Inventaris</h3>
                    <button id="btn-close-inventaris-drawer" type="button" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body">
                    <form id="form-inventaris" class="inventory-form-grid">
                        <input id="inventaris-id" type="hidden">
                        <div class="form-group">
                            <label for="inventaris-nama">Nama barang</label>
                            <input id="inventaris-nama" type="text" maxlength="100" required>
                        </div>
                        <div class="form-group">
                            <label for="inventaris-kategori">Kategori</label>
                            <input id="inventaris-kategori" type="text" maxlength="60" placeholder="Contoh: Perabot, elektronik" required>
                        </div>
                        <div class="form-group">
                            <label for="inventaris-jumlah">Jumlah</label>
                            <input id="inventaris-jumlah" type="number" min="1" max="10000" step="1" required>
                        </div>
                        <div class="form-group">
                            <label for="inventaris-lokasi">Lokasi / asrama</label>
                            <input id="inventaris-lokasi" type="text" list="inventaris-asrama-options" maxlength="100" placeholder="Pilih asrama atau ketik lokasi" required>
                            <datalist id="inventaris-asrama-options"></datalist>
                        </div>
                        <div class="form-group inventory-note-field">
                            <label for="inventaris-kondisi">Kondisi</label>
                            <select id="inventaris-kondisi" required>
                                <option value="Baik">Baik</option>
                                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                                <option value="Rusak">Rusak</option>
                            </select>
                        </div>
                        <div class="form-group inventory-note-field">
                            <label for="inventaris-catatan">Catatan internal</label>
                            <textarea id="inventaris-catatan" rows="3" maxlength="1000" placeholder="Catatan perawatan atau informasi internal"></textarea>
                        </div>
                    </form>
                </div>
                <div class="drawer-footer">
                    <button id="btn-reset-inventaris" type="button" class="btn-secondary">Batal</button>
                    <button id="btn-simpan-inventaris" type="submit" form="form-inventaris" class="btn-primary">Simpan Inventaris</button>
                </div>
            </div>
        `;
    }

    const drawerEl = document.getElementById("drawer-inventaris");
    const drawerTitle = document.getElementById("inventaris-drawer-title");
    const form = document.getElementById("form-inventaris");
    const tableBody = document.getElementById("tabel-inventaris");
    const records = new Map();
    let allItems = [];
    const btnTambah = document.getElementById("btn-tambah-inventaris");
    const btnCloseDrawer = document.getElementById("btn-close-inventaris-drawer");
    const resetButton = document.getElementById("btn-reset-inventaris");
    const submitButton = document.getElementById("btn-simpan-inventaris");
    const searchInput = document.getElementById("inventaris-filter-search");
    const kondisiFilter = document.getElementById("inventaris-filter-kondisi");
    const countLabel = document.getElementById("inventaris-filter-count");

    function resetForm() {
        form.reset();
        document.getElementById("inventaris-id").value = "";
        if (drawerTitle) drawerTitle.textContent = "Tambah Barang Inventaris";
        submitButton.textContent = "Simpan Inventaris";
    }

    const inventoryDrawer = setupSlideDrawer(drawerEl, { onClose: resetForm });

    pasangEksporSaja({
        root: document.getElementById("inventaris-list-card") || tableBody.closest(".card"),
        beforeSelector: ".table-filter-bar",
        getRecords: async () => allItems.map(({ data }) => data),
        fields: ["nama_barang", "kategori", "jumlah", "lokasi", "kondisi", "catatan"],
        fieldLabels: {
            nama_barang: "Nama Barang",
            kategori: "Kategori",
            jumlah: "Jumlah",
            lokasi: "Lokasi / Asrama",
            kondisi: "Kondisi",
            catatan: "Catatan Internal"
        },
        fileName: "inventaris-asrama",
        label: "Inventaris Asrama"
    });

    function updateSummary() {
        const totalJenis = allItems.length;
        const totalUnit = allItems.reduce((sum, { data }) => sum + (Number(data.jumlah) || 0), 0);
        const needAttention = allItems.filter(({ data }) => data.kondisi !== "Baik").length;
        const elJenis = document.getElementById("inv-kpi-jenis");
        const elUnit = document.getElementById("inv-kpi-unit");
        const elRusak = document.getElementById("inv-kpi-rusak");
        if (elJenis) elJenis.textContent = String(totalJenis);
        if (elUnit) elUnit.textContent = String(totalUnit);
        if (elRusak) elRusak.textContent = String(needAttention);
    }

    function renderRows() {
        const keyword = (searchInput?.value || "").trim().toLowerCase();
        const kondisiVal = kondisiFilter?.value || "";
        const items = allItems.filter(({ data }) => {
            if (kondisiVal && data.kondisi !== kondisiVal) return false;
            if (keyword) {
                const hay = `${data.nama_barang || ""} ${data.kategori || ""} ${data.lokasi || ""} ${data.catatan || ""}`.toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });

        if (countLabel) {
            countLabel.textContent = allItems.length
                ? `Menampilkan ${items.length} dari ${allItems.length} barang`
                : "";
        }

        if (items.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">${allItems.length ? "Tidak ada barang yang cocok dengan filter." : "Belum ada data inventaris."}</td></tr>`;
            return;
        }

        tableBody.innerHTML = items.map(({ id, data }) => {
            const badgeClass = data.kondisi === "Baik"
                ? "ui-badge-emerald"
                : data.kondisi === "Rusak"
                    ? "ui-badge-rose"
                    : "ui-badge-amber";
            return `
                <tr>
                    <td><strong>${escapeHtml(data.nama_barang)}</strong></td>
                    <td>${escapeHtml(data.kategori)}</td>
                    <td class="cell-num">${escapeHtml(data.jumlah)}</td>
                    <td>${escapeHtml(data.lokasi)}</td>
                    <td><span class="ui-badge ${badgeClass}">${escapeHtml(data.kondisi)}</span></td>
                    <td>${escapeHtml(data.catatan || "—")}</td>
                    <td>
                        <div class="action-btn-group">
                            <button type="button" class="btn-secondary btn-sm" data-action="edit" data-id="${escapeHtml(id)}"><i class="fas fa-pen"></i> Ubah</button>
                            <button type="button" class="btn-icon text-danger" data-action="delete" data-id="${escapeHtml(id)}" title="Hapus barang"><i class="fas fa-trash"></i></button>
                        </div>
                    </td>
                </tr>`;
        }).join("");
    }

    searchInput?.addEventListener("input", renderRows);
    kondisiFilter?.addEventListener("change", renderRows);

    if (btnTambah) {
        btnTambah.onclick = () => {
            resetForm();
            inventoryDrawer.open();
            setTimeout(() => document.getElementById("inventaris-nama")?.focus(), 120);
        };
    }
    if (btnCloseDrawer) {
        btnCloseDrawer.onclick = () => {
            inventoryDrawer.close();
            resetForm();
        };
    }
    resetButton.onclick = () => {
        inventoryDrawer.close();
        resetForm();
    };

    form.onsubmit = async (event) => {
        event.preventDefault();
        const isEditing = Boolean(document.getElementById("inventaris-id").value);
        setTombolLoading("btn-simpan-inventaris", true, isEditing ? "Perbarui Inventaris" : "Simpan Inventaris");

        try {
            const userId = auth.currentUser?.uid;
            if (!userId) throw new Error("Sesi login berakhir. Silakan masuk kembali.");

            const id = document.getElementById("inventaris-id").value;
            const previous = id ? records.get(id)?.data : null;
            if (id && !previous) throw new Error("Data yang akan diubah sudah tidak tersedia. Muat ulang halaman.");

            const namaBarang = document.getElementById("inventaris-nama").value.trim();
            const kategori = document.getElementById("inventaris-kategori").value.trim();
            const jumlah = Number(document.getElementById("inventaris-jumlah").value);
            const lokasi = document.getElementById("inventaris-lokasi").value.trim();
            if (!namaBarang || !kategori || !lokasi) {
                throw new Error("Nama barang, kategori, dan lokasi wajib diisi.");
            }
            if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 10000) {
                throw new Error("Jumlah barang harus bilangan bulat antara 1 hingga 10.000.");
            }

            const now = new Date().toISOString();
            const inventoryRef = id
                ? doc(db, INVENTORY_COLLECTION, id)
                : doc(collection(db, INVENTORY_COLLECTION));
            const inventoryData = {
                nama_barang: namaBarang,
                kategori,
                jumlah,
                lokasi,
                kondisi: document.getElementById("inventaris-kondisi").value,
                catatan: document.getElementById("inventaris-catatan").value.trim(),
                created_at: previous?.created_at || now,
                updated_at: now,
                created_by: previous?.created_by || userId,
                updated_by: userId
            };
            const publicData = {
                nama_barang: inventoryData.nama_barang,
                jumlah: inventoryData.jumlah,
                lokasi: inventoryData.lokasi,
                kondisi: inventoryData.kondisi
            };

            const batch = writeBatch(db);
            batch.set(inventoryRef, inventoryData);
            batch.set(doc(db, PUBLIC_INVENTORY_COLLECTION, inventoryRef.id), publicData);
            await batch.commit();
            inventoryDrawer.close();
            resetForm();
            tampilkanNotifikasi(id ? "Inventaris berhasil diperbarui." : "Inventaris berhasil ditambahkan.", "success");
        } catch (error) {
            console.error("Gagal menyimpan inventaris:", error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan inventaris. Periksa koneksi dan hak akses Firebase.", "error");
        } finally {
            const stillEditing = Boolean(document.getElementById("inventaris-id").value);
            setTombolLoading("btn-simpan-inventaris", false, stillEditing ? "Perbarui Inventaris" : "Simpan Inventaris");
        }
    };

    tableBody.onclick = async (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const id = button.dataset.id;
        const record = records.get(id);
        if (!record) {
            tampilkanNotifikasi("Data inventaris sudah berubah. Muat ulang daftar lalu coba lagi.", "error");
            return;
        }

        if (button.dataset.action === "edit") {
            document.getElementById("inventaris-id").value = id;
            document.getElementById("inventaris-nama").value = record.data.nama_barang || "";
            document.getElementById("inventaris-kategori").value = record.data.kategori || "";
            document.getElementById("inventaris-jumlah").value = record.data.jumlah || 1;
            document.getElementById("inventaris-lokasi").value = record.data.lokasi || "";
            document.getElementById("inventaris-kondisi").value = record.data.kondisi || "Baik";
            document.getElementById("inventaris-catatan").value = record.data.catatan || "";
            if (drawerTitle) drawerTitle.textContent = `Ubah Barang — ${record.data.nama_barang || ""}`;
            submitButton.textContent = "Perbarui Inventaris";
            inventoryDrawer.open();
            setTimeout(() => document.getElementById("inventaris-nama")?.focus(), 120);
            return;
        }

        if (button.dataset.action === "delete" && confirm(`Hapus inventaris "${record.data.nama_barang}"?`)) {
            button.disabled = true;
            try {
                const batch = writeBatch(db);
                batch.delete(doc(db, INVENTORY_COLLECTION, id));
                batch.delete(doc(db, PUBLIC_INVENTORY_COLLECTION, id));
                await batch.commit();
                if (document.getElementById("inventaris-id").value === id) {
                    inventoryDrawer.close();
                    resetForm();
                }
                tampilkanNotifikasi("Inventaris berhasil dihapus.", "success");
            } catch (error) {
                console.error("Gagal menghapus inventaris:", error);
                tampilkanNotifikasi("Gagal menghapus inventaris. Periksa koneksi dan hak akses Firebase.", "error");
                button.disabled = false;
            }
        }
    };

    unsubscribeInventoryDormSnapshot = onSnapshot(collection(db, "asrama"), (snapshot) => {
        const dl = document.getElementById("inventaris-asrama-options");
        if (!dl) return;
        const activeDorms = getSelectableAsrama(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        dl.innerHTML = activeDorms.map((d) => `<option value="${escapeHtml(d.nama)}"></option>`).join("");
    }, (error) => {
        console.error("Gagal memuat daftar saran asrama untuk inventaris:", error);
    });

    unsubscribeInventorySnapshot = onSnapshot(query(collection(db, INVENTORY_COLLECTION), orderBy("nama_barang")), (snapshot) => {
        records.clear();
        allItems = snapshot.docs.map((documentSnapshot) => {
            const item = { id: documentSnapshot.id, data: documentSnapshot.data() };
            records.set(item.id, item);
            return item;
        });
        updateSummary();
        renderRows();
    }, (error) => {
        console.error("Gagal memuat inventaris:", error);
        tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Gagal memuat data inventaris.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat inventaris. Periksa aturan akses Firebase.", "error");
    });
}
