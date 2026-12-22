// portal/js/modules/asrama.js

import { auth, db } from '../config/firebase.js';
import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, updateDoc } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, tampilkanNotifikasi, setTombolLoading, wireSubTabs } from '../utils/ui.js?v=20261221-5';
import { pasangImporEkspor } from '../utils/data-transfer.js?v=20261221-5';
import { getSelectedChildRadio, loadChildPickerContext, renderChildRadioPicker } from '../utils/child-picker.js?v=20261221-5';
import { mountMasterAsramaPanel } from '../utils/asrama-manager.js?v=20261222-2';
import { isAsramaAktif } from '../utils/master-data.mjs?v=20261222-2';

let unsubscribeAsramaChildren;
let unsubscribeAsramaJurnal;
let unsubscribeHarapan;
let unsubscribeCurhat;
let cleanupMasterAsrama;
let activeAsramaTab = "jurnal";

export async function initAsrama() {
    console.log("Modul Asrama Dimuat");
    unsubscribeAsramaChildren?.();
    unsubscribeAsramaJurnal?.();
    unsubscribeHarapan?.();
    unsubscribeCurhat?.();
    cleanupMasterAsrama?.();

    const viewAsrama = document.getElementById("view-asrama");
    let childPickerContext = null;
    try {
        childPickerContext = await loadChildPickerContext();
    } catch (error) {
        console.error("Gagal memuat penugasan pegawai untuk daftar anak:", error);
        tampilkanNotifikasi("Gagal memuat profil penugasan untuk daftar anak.", "error");
    }
    const employee = childPickerContext?.employee || {};
    const empRoles = Array.isArray(employee.roles) ? employee.roles : [employee.role].filter(Boolean);
    const isSuperAdmin = empRoles.includes("Super Admin");
    const canViewRequests = isSuperAdmin || empRoles.includes("Pengasuh");

    if (!document.getElementById("asrama-subtabs")) {
        viewAsrama.innerHTML = `
            <div class="page-head">
                <div>
                    <p class="page-eyebrow">MUTABA'AH &amp; PENGASUHAN</p>
                    <h2>Pantauan Asrama</h2>
                    <p class="page-sub">Daftarkan master data asrama, catat jurnal adab &amp; kesehatan, serta tindak lanjuti pesan anak asuh.</p>
                </div>
            </div>

            <div id="asrama-subtabs" class="subtabs" role="tablist">
                <button type="button" class="subtab-btn is-active" data-subtab-target="jurnal" role="tab"><i class="fas fa-book-medical"></i> Jurnal Asrama</button>
                ${canViewRequests ? `<button type="button" class="subtab-btn" data-subtab-target="aspirasi" role="tab"><i class="fas fa-envelope-open-text"></i> Aspirasi Santri <span id="asrama-aspirasi-tab-badge" class="subtab-badge hidden">0</span></button>` : ""}
                <button type="button" class="subtab-btn" data-subtab-target="master-asrama" role="tab"><i class="fas fa-building"></i> Master Asrama <span id="asrama-master-tab-badge" class="subtab-badge hidden">0</span></button>
            </div>

            <div id="asrama-panel-jurnal" data-subtab-panel="jurnal">
                <div class="module-split-top">
                    <div id="container-asrama" class="card accent-top-emerald">
                        <div class="card-head-inline">
                            <div>
                                <h3>Form Jurnal Adab &amp; Kesehatan</h3>
                                <p class="section-sub">Rekam kebaikan, pelanggaran, atau laporan kesehatan santri.</p>
                            </div>
                            <span class="kpi-icon-badge is-emerald"><i class="fas fa-book-medical"></i></span>
                        </div>
                        <form id="form-jurnal-adab" class="mt-14">
                            <div class="form-grid-2">
                                <fieldset id="input-nama-santri-asrama" class="form-group child-radio-picker"></fieldset>
                                <div class="form-stack">
                                    <div class="form-group">
                                        <label for="input-jenis-adab">Jenis Catatan</label>
                                        <select id="input-jenis-adab" required>
                                            <option value="Kebaikan">Kebaikan / Prestasi (Poin +)</option>
                                            <option value="Pelanggaran">Pelanggaran Adab (Poin -)</option>
                                            <option value="Kesehatan">Kesehatan (Sakit/Obat)</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label for="input-deskripsi-adab">Deskripsi Kejadian</label>
                                        <textarea id="input-deskripsi-adab" rows="3" placeholder="Misal: Membantu teman piket kamar pagi hari" required></textarea>
                                    </div>
                                    <button type="submit" id="btn-simpan-adab" class="btn-primary"><i class="fas fa-check"></i> Catat di Jurnal Anak</button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>

                <div class="section-toolbar mt-24">
                    <div>
                        <h3>Buku Penghubung Asrama</h3>
                        <p class="section-sub">Seluruh catatan mutaba'ah adab dan kesehatan tersimpan secara real-time.</p>
                    </div>
                </div>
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
                    <div class="table-scroll">
                        <table class="table">
                            <thead><tr><th>Nama &amp; Tanggal</th><th>Jenis</th><th>Deskripsi</th>${isSuperAdmin ? "<th>Aksi</th>" : ""}</tr></thead>
                            <tbody id="tabel-jurnal"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            ${canViewRequests ? `
            <div id="asrama-panel-aspirasi" data-subtab-panel="aspirasi" class="hidden">
                <section class="card" id="panel-aspirasi-anak">
                    <div class="card-head-inline">
                        <div>
                            <p class="page-eyebrow">ASPIRASI SANTRI</p>
                            <h3>Kotak Harapan &amp; Ruang Cerita</h3>
                        </div>
                        <span id="asrama-requests-count" class="ui-badge ui-badge-amber">0 aktif</span>
                    </div>
                    <div class="table-filter-bar mt-12">
                        <input type="search" id="aspirasi-filter-search" placeholder="Cari nama santri, isi pesan, atau barang harapan..." aria-label="Cari aspirasi anak">
                        <select id="aspirasi-filter-jenis" aria-label="Filter sumber aspirasi">
                            <option value="">Semua Sumber</option>
                            <option value="kotak_harapan">Kotak Harapan</option>
                            <option value="ruang_curhat">Ruang Cerita</option>
                        </select>
                        <select id="aspirasi-filter-status" aria-label="Filter status tindak lanjut">
                            <option value="">Semua Status</option>
                            <option value="open">Belum Ditindaklanjuti</option>
                            <option value="Selesai">Sudah Ditindaklanjuti</option>
                        </select>
                    </div>
                    <div id="daftar-aspirasi-anak" class="asrama-requests-grid">
                        <p class="text-muted">Memuat Kotak Harapan &amp; Ruang Cerita...</p>
                    </div>
                </section>
            </div>
            ` : ""}

            <div id="asrama-panel-master" data-subtab-panel="master-asrama" class="hidden"></div>
        `;
    }

    const safeDefaultTab = activeAsramaTab === "aspirasi" && !canViewRequests ? "jurnal" : activeAsramaTab;
    const activateAsramaTab = wireSubTabs(viewAsrama, { defaultTab: safeDefaultTab });
    if (!viewAsrama.dataset.subtabsWired) {
        viewAsrama.dataset.subtabsWired = "1";
        viewAsrama.querySelectorAll("[data-subtab-target]").forEach((btn) => {
            btn.addEventListener("click", () => { activeAsramaTab = btn.dataset.subtabTarget; });
        });
    }

    // Izinkan navigasi langsung dari dasbor / halaman lain ke sub-tab Master Asrama
    if (window.sessionStorage.getItem("portal_open_asrama_master") === "1") {
        window.sessionStorage.removeItem("portal_open_asrama_master");
        activeAsramaTab = "master-asrama";
        activateAsramaTab("master-asrama");
    }

    // Pasang panel Master Data Asrama
    const masterContainer = document.getElementById("asrama-panel-master");
    cleanupMasterAsrama = mountMasterAsramaPanel(masterContainer, {
        instanceId: "asrama-view",
        isSuperAdmin,
        onDormsUpdate: (dorms) => {
            const activeCount = dorms.filter(isAsramaAktif).length;
            const badge = document.getElementById("asrama-master-tab-badge");
            if (badge) {
                badge.textContent = String(activeCount);
                badge.classList.toggle("hidden", activeCount === 0);
            }
        }
    });

    pasangImporEkspor({
        root: document.getElementById("tabel-jurnal").closest(".card"),
        beforeSelector: ".table-filter-bar",
        collectionName: "jurnal_asrama",
        fields: ["anak_uid", "nama_santri", "jenis", "deskripsi", "tanggal"],
        required: ["nama_santri", "jenis", "deskripsi", "tanggal"],
        fileName: "jurnal-asrama",
        label: "Jurnal Asrama"
    });

    // 1. ISI PILIHAN RADIO NAMA SANTRI
    const dropdownSantri = document.getElementById("input-nama-santri-asrama");
    if (!childPickerContext) {
        dropdownSantri.innerHTML = `<legend>Nama anak</legend><p class="child-radio-empty">Gagal memuat penugasan. Muat ulang halaman atau hubungi Super Admin.</p>`;
    }
    unsubscribeAsramaChildren = onSnapshot(collection(db, "anak"), (snapshot) => {
        if (!childPickerContext) return;
        const children = snapshot.docs.map((childDoc) => ({ id: childDoc.id, data: childDoc.data() }));
        renderChildRadioPicker(dropdownSantri, children, childPickerContext, {
            groupName: "asrama-anak-radio",
            legend: "Nama santri aktif"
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
        setTombolLoading("btn-simpan-adab", true, '<i class="fas fa-check"></i> Catat di Jurnal Anak');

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
            setTombolLoading("btn-simpan-adab", false, '<i class="fas fa-check"></i> Catat di Jurnal Anak');
        }
    };

    // 3. KOTAK HARAPAN & RUANG CERITA (Pengasuh & Super Admin)
    if (canViewRequests) {
        const listContainer = document.getElementById("daftar-aspirasi-anak");
        const badgeCount = document.getElementById("asrama-requests-count");
        const tabBadge = document.getElementById("asrama-aspirasi-tab-badge");
        const searchAsp = document.getElementById("aspirasi-filter-search");
        const sourceAsp = document.getElementById("aspirasi-filter-jenis");
        const statusAsp = document.getElementById("aspirasi-filter-status");
        let harapanItems = [];
        let curhatItems = [];

        const renderAspirasi = () => {
            if (!listContainer) return;
            const merged = [...harapanItems, ...curhatItems].sort((a, b) => {
                const aDone = a.status === "Selesai" ? 1 : 0;
                const bDone = b.status === "Selesai" ? 1 : 0;
                if (aDone !== bDone) return aDone - bDone;
                return String(b.tanggal || "").localeCompare(String(a.tanggal || ""));
            });
            const openCount = merged.filter((item) => item.status !== "Selesai").length;
            if (badgeCount) badgeCount.textContent = `${openCount} belum ditindaklanjuti`;
            if (tabBadge) {
                tabBadge.textContent = String(openCount);
                tabBadge.classList.toggle("hidden", openCount === 0);
            }

            const kw = (searchAsp?.value || "").trim().toLowerCase();
            const src = sourceAsp?.value || "";
            const st = statusAsp?.value || "";
            const filtered = merged.filter((item) => {
                if (src && item._collection !== src) return false;
                if (st === "open" && item.status === "Selesai") return false;
                if (st === "Selesai" && item.status !== "Selesai") return false;
                if (kw) {
                    const hay = `${item.nama || ""} ${item.barang || ""} ${item.pesan || ""}`.toLowerCase();
                    if (!hay.includes(kw)) return false;
                }
                return true;
            });

            if (!filtered.length) {
                listContainer.innerHTML = `<p class="text-muted">${merged.length ? "Tidak ada aspirasi yang cocok dengan filter." : "Belum ada Kotak Harapan atau Ruang Cerita."}</p>`;
                return;
            }
            listContainer.innerHTML = filtered.map((item) => {
                const isHope = item._collection === "kotak_harapan";
                const isDone = item.status === "Selesai";
                const dt = new Date(item.tanggal || "");
                const tgl = Number.isNaN(dt.getTime()) ? (item.tanggal || "-") : dt.toLocaleDateString("id-ID");
                return `
                    <article class="asrama-request-card${isDone ? " is-done" : ""}">
                        <div class="asrama-request-copy">
                            <span class="asrama-request-badge ${isDone ? "is-done" : isHope ? "is-hope" : "is-story"}">
                                ${isDone ? "Sudah Ditindaklanjuti" : isHope ? "Kotak Harapan" : "Ruang Cerita"}
                            </span>
                            <strong>${escapeHtml(item.nama || "Anak")}</strong>
                            <p>${escapeHtml(isHope ? item.barang : item.pesan)}</p>
                            <small>${escapeHtml(tgl)}</small>
                        </div>
                        ${!isDone ? `<button type="button" class="btn-secondary btn-sm" data-aspirasi-done="${escapeHtml(item.id)}" data-aspirasi-col="${escapeHtml(item._collection)}"><i class="fas fa-check"></i> Tandai Selesai</button>` : ""}
                    </article>
                `;
            }).join("");

            listContainer.querySelectorAll("[data-aspirasi-done]").forEach((btn) => {
                btn.onclick = async () => {
                    btn.disabled = true;
                    try {
                        await updateDoc(doc(db, btn.dataset.aspirasiCol, btn.dataset.aspirasiDone), {
                            status: "Selesai",
                            updated_by: auth.currentUser.uid
                        });
                        tampilkanNotifikasi("Aspirasi ditandai sudah ditindaklanjuti.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal memperbarui status aspirasi.", "error");
                        btn.disabled = false;
                    }
                };
            });
        };

        searchAsp?.addEventListener("input", renderAspirasi);
        sourceAsp?.addEventListener("change", renderAspirasi);
        statusAsp?.addEventListener("change", renderAspirasi);

        unsubscribeHarapan = onSnapshot(collection(db, "kotak_harapan"), (snap) => {
            harapanItems = snap.docs.map((d) => ({ id: d.id, _collection: "kotak_harapan", ...d.data() }));
            renderAspirasi();
        }, (error) => {
            console.error("Gagal memuat kotak harapan:", error);
            if (listContainer) listContainer.innerHTML = `<p class="text-danger">Gagal memuat Kotak Harapan.</p>`;
        });

        unsubscribeCurhat = onSnapshot(collection(db, "ruang_curhat"), (snap) => {
            curhatItems = snap.docs.map((d) => ({ id: d.id, _collection: "ruang_curhat", ...d.data() }));
            renderAspirasi();
        }, (error) => {
            console.error("Gagal memuat ruang cerita:", error);
        });
    }

    // 4. TAMPILKAN TABEL JURNAL + FILTER CEPAT + HAPUS SUPER ADMIN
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
        const colspan = isSuperAdmin ? 4 : 3;
        if (!filtered.length) {
            tabelJurnal.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted">${allJurnalRecords.length ? "Tidak ada catatan yang cocok dengan filter." : "Belum ada data"}</td></tr>`;
            return;
        }
        const rows = filtered.map((data) => {
            const dt = new Date(data.tanggal);
            const tgl = Number.isNaN(dt.getTime()) ? "-" : dt.toLocaleDateString("id-ID");
            let badge = "";
            if (data.jenis === "Kebaikan") badge = `<span class="ui-badge ui-badge-emerald"><i class="fas fa-plus"></i> Kebaikan</span>`;
            else if (data.jenis === "Pelanggaran") badge = `<span class="ui-badge ui-badge-rose"><i class="fas fa-minus"></i> Pelanggaran</span>`;
            else if (data.jenis === "Kesehatan") badge = `<span class="ui-badge ui-badge-amber"><i class="fas fa-notes-medical"></i> Medis</span>`;
            else badge = `<span class="ui-badge ui-badge-slate">${escapeHtml(data.jenis || "-")}</span>`;

            return `
                <tr>
                    <td><strong>${escapeHtml(data.nama_santri || "-")}</strong><br><small class="cell-meta">${escapeHtml(tgl)}</small></td>
                    <td>${badge}</td>
                    <td>${escapeHtml(data.deskripsi || "-")}</td>
                    ${isSuperAdmin ? `<td><button type="button" class="btn-icon text-danger" data-delete-jurnal="${escapeHtml(data.id)}" title="Hapus catatan"><i class="fas fa-trash"></i></button></td>` : ""}
                </tr>
            `;
        });
        tabelJurnal.innerHTML = rows.join("");

        if (isSuperAdmin) {
            tabelJurnal.querySelectorAll("[data-delete-jurnal]").forEach((btn) => {
                btn.onclick = async () => {
                    if (!confirm("Hapus catatan jurnal asrama ini secara permanen?")) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "jurnal_asrama", btn.dataset.deleteJurnal));
                        tampilkanNotifikasi("Catatan jurnal dihapus.", "success");
                    } catch (error) {
                        console.error(error);
                        tampilkanNotifikasi("Gagal menghapus catatan jurnal.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    searchInput?.addEventListener("input", renderJurnalTable);
    jenisFilter?.addEventListener("change", renderJurnalTable);

    const qJurnal = query(collection(db, "jurnal_asrama"), orderBy("tanggal", "desc"));
    unsubscribeAsramaJurnal = onSnapshot(qJurnal, (snapshot) => {
        allJurnalRecords = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        renderJurnalTable();
    }, (error) => {
        console.error(error);
        tabelJurnal.innerHTML = `<tr><td colspan="${isSuperAdmin ? 4 : 3}" class="text-center text-danger">Gagal memuat jurnal asrama.</td></tr>`;
        tampilkanNotifikasi("Gagal memuat jurnal asrama.", "error");
    });
}
