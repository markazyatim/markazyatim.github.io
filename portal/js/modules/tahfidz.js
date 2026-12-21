// portal/js/modules/tahfidz.js

import { db, auth } from '../config/firebase.js';
import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading } from '../utils/ui.js?v=20261221-5';
import { pasangEksporSaja } from '../utils/data-transfer.js?v=20261221-5';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261221-5';

let unsubscribeTahfidzChildren;
let unsubscribeTahfidzSetoran;

export async function initTahfidz() {
    console.log("Modul Tahfidz Dimuat");
    unsubscribeTahfidzChildren?.();
    unsubscribeTahfidzSetoran?.();

    const viewTahfidz = document.getElementById("view-tahfidz");
    if (!auth.currentUser) return;

    let childPickerContext = null;
    try {
        childPickerContext = await loadChildPickerContext();
    } catch (error) {
        console.error("Gagal memuat penugasan pegawai untuk daftar santri tahfidz:", error);
        tampilkanNotifikasi("Gagal memuat profil penugasan untuk daftar santri.", "error");
    }
    const emp = childPickerContext?.employee || {};
    const isSuperAdmin = emp.role === "Super Admin" || emp.roles?.includes("Super Admin");

    if (!document.getElementById("container-tahfidz")) {
        viewTahfidz.innerHTML = `
            <div class="page-head">
                <div>
                    <p class="page-eyebrow">PROGRAM AL-QUR'AN</p>
                    <h2>Jurnal Tahfidz</h2>
                    <p class="page-sub">Catat setoran Ziyadah dan Muroja'ah santri lengkap dengan penilaian kelancaran dan catatan tajwid.</p>
                </div>
            </div>

            <div id="container-tahfidz" class="card accent-top-emerald">
                <div class="card-head-inline">
                    <div>
                        <h3>Catat Setoran Hafalan</h3>
                        <p class="section-sub">Pilih santri binaan lalu masukkan surah, ayat, dan evaluasi.</p>
                    </div>
                    <span class="kpi-icon-badge is-emerald"><i class="fas fa-book-quran"></i></span>
                </div>
                <form id="form-tambah-setoran" class="mt-14">
                    <div class="form-grid-2">
                        <fieldset id="input-nama-santri" class="form-group child-radio-picker"></fieldset>
                        <div class="form-stack">
                            <div class="form-grid-2">
                                <div class="form-group">
                                    <label for="input-jenis-setoran">Jenis Setoran</label>
                                    <select id="input-jenis-setoran" required>
                                        <option value="Ziyadah">Ziyadah (Hafalan Baru)</option>
                                        <option value="Muroja'ah">Muroja'ah (Mengulang)</option>
                                    </select>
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
                            <div class="form-group">
                                <label for="input-surah">Nama Surah &amp; Ayat</label>
                                <input type="text" id="input-surah" placeholder="Misal: Al-Mulk ayat 1-10" required>
                            </div>
                            <div class="form-group">
                                <label for="input-catatan">Catatan Guru (Tajwid/Makhroj)</label>
                                <textarea id="input-catatan" rows="2" placeholder="Misal: Perbaiki makhroj huruf Dho..."></textarea>
                            </div>
                            <button type="submit" id="btn-simpan-setoran" class="btn-primary"><i class="fas fa-save"></i> Simpan Setoran</button>
                        </div>
                    </div>
                </form>
            </div>

            <div class="section-toolbar mt-24">
                <div>
                    <h3>Riwayat Setoran Tahfidz</h3>
                    <p class="section-sub">Pantau perkembangan setoran dan ekspor rekap ke Excel atau JSON.</p>
                </div>
            </div>
            <div class="card" id="tahfidz-table-card">
                <div class="table-filter-bar">
                    <input type="search" id="tahfidz-filter-search" placeholder="Cari nama santri, surah, atau catatan..." aria-label="Cari setoran tahfidz">
                    <select id="tahfidz-filter-jenis" aria-label="Filter jenis setoran">
                        <option value="">Semua Jenis</option>
                        <option value="Ziyadah">Ziyadah</option>
                        <option value="Muroja'ah">Muroja'ah</option>
                    </select>
                    <select id="tahfidz-filter-nilai" aria-label="Filter nilai kelancaran">
                        <option value="">Semua Nilai</option>
                        <option value="Mumtaz">Mumtaz</option>
                        <option value="Jayyid Jiddan">Jayyid Jiddan</option>
                        <option value="Jayyid">Jayyid</option>
                        <option value="Maqbul">Maqbul</option>
                    </select>
                    <span id="tahfidz-filter-count" class="table-filter-count"></span>
                </div>
                <div class="table-scroll">
                    <table class="table">
                        <thead><tr><th>Nama &amp; Tanggal</th><th>Surah</th><th>Nilai</th><th>Catatan</th>${isSuperAdmin ? "<th>Aksi</th>" : ""}</tr></thead>
                        <tbody id="tabel-setoran"></tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // 1. ISI PILIHAN RADIO NAMA SANTRI
    const dropdownSantri = document.getElementById("input-nama-santri");
    if (!childPickerContext) {
        dropdownSantri.innerHTML = `<legend>Nama santri</legend><p class="child-radio-empty">Gagal memuat penugasan. Muat ulang halaman atau hubungi Super Admin.</p>`;
    }

    unsubscribeTahfidzChildren = onSnapshot(collection(db, "anak"), (snapshot) => {
        if (!childPickerContext) return;
        const children = snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }));
        renderChildRadioPicker(dropdownSantri, children, childPickerContext, {
            groupName: "tahfidz-anak-radio",
            legend: "Nama santri aktif",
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
        setTombolLoading("btn-simpan-setoran", true, '<i class="fas fa-save"></i> Simpan Setoran');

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
            setTombolLoading("btn-simpan-setoran", false, '<i class="fas fa-save"></i> Simpan Setoran');
        }
    };

    // 3. TAMPILKAN TABEL SETORAN (Urut Terbaru + Filter + Ekspor + Hapus Super Admin)
    const tabelSetoran = document.getElementById("tabel-setoran");
    const searchInput = document.getElementById("tahfidz-filter-search");
    const jenisFilter = document.getElementById("tahfidz-filter-jenis");
    const nilaiFilter = document.getElementById("tahfidz-filter-nilai");
    const countLabel = document.getElementById("tahfidz-filter-count");
    let allSetoran = [];

    pasangEksporSaja({
        root: document.getElementById("tahfidz-table-card") || tabelSetoran.closest(".card"),
        beforeSelector: ".table-filter-bar",
        getRecords: async () => allSetoran,
        fields: ["tanggal", "nama_santri", "jenis", "surah", "nilai", "catatan"],
        fieldLabels: {
            tanggal: "Tanggal",
            nama_santri: "Nama Santri",
            jenis: "Jenis Setoran",
            surah: "Surah & Ayat",
            nilai: "Nilai",
            catatan: "Catatan Guru"
        },
        fileName: "riwayat-setoran-tahfidz",
        label: "Riwayat Setoran Tahfidz"
    });

    const renderSetoranTable = () => {
        const keyword = (searchInput?.value || "").trim().toLowerCase();
        const jenisVal = jenisFilter?.value || "";
        const nilaiVal = nilaiFilter?.value || "";
        const filtered = allSetoran.filter((data) => {
            if (jenisVal && data.jenis !== jenisVal) return false;
            if (nilaiVal && data.nilai !== nilaiVal) return false;
            if (keyword) {
                const hay = `${data.nama_santri || ""} ${data.surah || ""} ${data.catatan || ""} ${data.nilai || ""}`.toLowerCase();
                if (!hay.includes(keyword)) return false;
            }
            return true;
        });
        if (countLabel) {
            countLabel.textContent = allSetoran.length
                ? `Menampilkan ${filtered.length} dari ${allSetoran.length} setoran`
                : "";
        }
        const colspan = isSuperAdmin ? 5 : 4;
        if (!filtered.length) {
            tabelSetoran.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted">${allSetoran.length ? "Tidak ada setoran yang cocok dengan filter." : "Belum ada data"}</td></tr>`;
            return;
        }
        const rows = filtered.map((data) => {
            const dt = new Date(data.tanggal);
            const tgl = Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString("id-ID");
            const badgeClass = data.nilai === "Maqbul"
                ? "ui-badge-rose"
                : data.nilai === "Jayyid"
                    ? "ui-badge-sky"
                    : "ui-badge-emerald";
            return `
                <tr>
                    <td><strong>${escapeHtml(data.nama_santri || "-")}</strong><br><small class="cell-meta">${escapeHtml(data.jenis || "-")} · ${escapeHtml(tgl)}</small></td>
                    <td>${escapeHtml(data.surah || "-")}</td>
                    <td><span class="ui-badge ${badgeClass}">${escapeHtml(data.nilai || "-")}</span></td>
                    <td><small>${escapeHtml(data.catatan || "-")}</small></td>
                    ${isSuperAdmin ? `<td><button type="button" class="btn-icon text-danger" data-delete-setoran="${escapeHtml(data.id)}" title="Hapus setoran"><i class="fas fa-trash"></i></button></td>` : ""}
                </tr>
            `;
        });
        tabelSetoran.innerHTML = rows.join("");

        if (isSuperAdmin) {
            tabelSetoran.querySelectorAll("[data-delete-setoran]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus riwayat setoran tahfidz ini?")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "tahfidz", btn.dataset.deleteSetoran));
                        tampilkanNotifikasi("Riwayat setoran dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus riwayat setoran.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    searchInput?.addEventListener("input", renderSetoranTable);
    jenisFilter?.addEventListener("change", renderSetoranTable);
    nilaiFilter?.addEventListener("change", renderSetoranTable);

    const qSetoran = query(collection(db, "tahfidz"), orderBy("tanggal", "desc"));
    unsubscribeTahfidzSetoran = onSnapshot(qSetoran, (snapshot) => {
        allSetoran = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        renderSetoranTable();
    }, (error) => {
        console.error(error);
        tabelSetoran.innerHTML = `<tr><td colspan="${isSuperAdmin ? 5 : 4}" class="text-center text-danger">Gagal memuat riwayat setoran.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat riwayat setoran tahfidz.", "error");
    });
}
