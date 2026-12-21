import { auth, db } from '../config/firebase.js';
import {
    collection,
    doc,
    onSnapshot,
    orderBy,
    query,
    writeBatch
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js';
import { pasangEksporSaja } from '../utils/data-transfer.js?v=20261221-4';

const INVENTORY_COLLECTION = "inventaris";
const PUBLIC_INVENTORY_COLLECTION = "inventaris_publik";
let unsubscribeInventorySnapshot;

export async function initInventaris() {
    unsubscribeInventorySnapshot?.();
    const view = document.getElementById("view-inventaris");
    if (!document.getElementById("form-inventaris")) {
        view.innerHTML = `
            <h2>Inventaris Asrama</h2>
            <p class="text-muted inventory-intro">Catatan internal hanya tersedia di portal. Papan 3D publik menampilkan nama barang, jumlah, lokasi, dan kondisi.</p>
            <div class="card mt-20">
                <h3>Tambah atau Perbarui Barang</h3>
                <form id="form-inventaris" class="inventory-form-grid mt-20">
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
                        <input id="inventaris-lokasi" type="text" maxlength="100" required>
                    </div>
                    <div class="form-group">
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
                    <div class="inventory-form-actions">
                        <button id="btn-simpan-inventaris" type="submit" class="btn-primary">Simpan Inventaris</button>
                        <button id="btn-reset-inventaris" type="button" class="inventory-secondary-button">Bersihkan Form</button>
                    </div>
                </form>
            </div>
            <div class="card mt-20" id="inventaris-list-card">
                <h3>Daftar Barang</h3>
                <div class="table-filter-bar mt-20">
                    <input type="search" id="inventaris-filter-search" placeholder="Cari nama barang, kategori, lokasi, atau catatan..." aria-label="Cari inventaris">
                    <select id="inventaris-filter-kondisi" aria-label="Filter kondisi barang">
                        <option value="">Semua Kondisi</option>
                        <option value="Baik">Baik</option>
                        <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                        <option value="Rusak">Rusak</option>
                    </select>
                    <span id="inventaris-filter-count" class="table-filter-count"></span>
                </div>
                <table class="table">
                    <thead>
                        <tr><th>Nama</th><th>Kategori</th><th>Jumlah</th><th>Lokasi</th><th>Kondisi</th><th>Catatan internal</th><th>Aksi</th></tr>
                    </thead>
                    <tbody id="tabel-inventaris"><tr><td colspan="7" class="text-center text-muted">Memuat data inventaris...</td></tr></tbody>
                </table>
            </div>
        `;
    }

    const form = document.getElementById("form-inventaris");
    const tableBody = document.getElementById("tabel-inventaris");
    const records = new Map();
    let allItems = [];
    const resetButton = document.getElementById("btn-reset-inventaris");
    const submitButton = document.getElementById("btn-simpan-inventaris");
    const searchInput = document.getElementById("inventaris-filter-search");
    const kondisiFilter = document.getElementById("inventaris-filter-kondisi");
    const countLabel = document.getElementById("inventaris-filter-count");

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

    function resetForm() {
        form.reset();
        document.getElementById("inventaris-id").value = "";
        submitButton.textContent = "Simpan Inventaris";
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
            const statusClass = data.kondisi === "Baik"
                ? "inventory-status-good"
                : data.kondisi === "Rusak"
                    ? "inventory-status-broken"
                    : "inventory-status-repair";
            return `
                <tr>
                    <td><strong>${escapeHtml(data.nama_barang)}</strong></td>
                    <td>${escapeHtml(data.kategori)}</td>
                    <td>${escapeHtml(data.jumlah)}</td>
                    <td>${escapeHtml(data.lokasi)}</td>
                    <td><span class="inventory-status ${statusClass}">${escapeHtml(data.kondisi)}</span></td>
                    <td>${escapeHtml(data.catatan || "—")}</td>
                    <td class="inventory-actions">
                        <button type="button" class="inventory-action-button" data-action="edit" data-id="${escapeHtml(id)}">Ubah</button>
                        <button type="button" class="inventory-action-button inventory-delete-button" data-action="delete" data-id="${escapeHtml(id)}">Hapus</button>
                    </td>
                </tr>`;
        }).join("");
    }

    searchInput?.addEventListener("input", renderRows);
    kondisiFilter?.addEventListener("change", renderRows);

    resetButton.onclick = resetForm;
    form.onsubmit = async (event) => {
        event.preventDefault();
        setTombolLoading("btn-simpan-inventaris", true, "Simpan Inventaris");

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
            resetForm();
            tampilkanNotifikasi(id ? "Inventaris berhasil diperbarui." : "Inventaris berhasil ditambahkan.", "success");
        } catch (error) {
            console.error("Gagal menyimpan inventaris:", error);
            tampilkanNotifikasi(error.message || "Gagal menyimpan inventaris. Periksa koneksi dan hak akses Firebase.", "error");
        } finally {
            setTombolLoading("btn-simpan-inventaris", false, "Simpan Inventaris");
            if (document.getElementById("inventaris-id").value) {
                submitButton.textContent = "Perbarui Inventaris";
            }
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
            submitButton.textContent = "Perbarui Inventaris";
            form.scrollIntoView({ behavior: "smooth", block: "nearest" });
            document.getElementById("inventaris-nama").focus();
            return;
        }

        if (button.dataset.action === "delete" && confirm(`Hapus inventaris "${record.data.nama_barang}"?`)) {
            button.disabled = true;
            try {
                const batch = writeBatch(db);
                batch.delete(doc(db, INVENTORY_COLLECTION, id));
                batch.delete(doc(db, PUBLIC_INVENTORY_COLLECTION, id));
                await batch.commit();
                if (document.getElementById("inventaris-id").value === id) resetForm();
                tampilkanNotifikasi("Inventaris berhasil dihapus.", "success");
            } catch (error) {
                console.error("Gagal menghapus inventaris:", error);
                tampilkanNotifikasi("Gagal menghapus inventaris. Periksa koneksi dan hak akses Firebase.", "error");
                button.disabled = false;
            }
        }
    };

    unsubscribeInventorySnapshot = onSnapshot(query(collection(db, INVENTORY_COLLECTION), orderBy("nama_barang")), (snapshot) => {
        records.clear();
        allItems = snapshot.docs.map((documentSnapshot) => {
            const item = { id: documentSnapshot.id, data: documentSnapshot.data() };
            records.set(item.id, item);
            return item;
        });
        renderRows();
    }, (error) => {
        console.error("Gagal memuat inventaris:", error);
        tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">Gagal memuat data inventaris.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat inventaris. Periksa aturan akses Firebase.", "error");
    });
}
