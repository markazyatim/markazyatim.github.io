// portal/js/utils/asrama-manager.js
// Panel Master Data Asrama yang dapat dipasang ulang di Buku Induk Anak (#anak)
// maupun Pantauan Asrama (#asrama) menggunakan satu Slide-Over Drawer bersama.

import { auth, db } from "../config/firebase.js";
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    onSnapshot,
    updateDoc,
    writeBatch
} from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { escapeHtml, setTombolLoading, setupSlideDrawer, tampilkanNotifikasi } from "./ui.js?v=20261221-5";
import { isChildActive } from "./child-scope.mjs?v=20261221-5";
import {
    ASRAMA_CATEGORIES,
    ASRAMA_STATUSES,
    findUnregisteredChildDorms,
    isAsramaAktif,
    normalizeMasterKey,
    sortAsramaList
} from "./master-data.mjs?v=20261222-2";

let sharedDrawer = null;
let sharedState = {
    editingId: null,
    getAllDorms: () => []
};

function ensureSharedAsramaDrawer() {
    let el = document.getElementById("drawer-master-asrama");
    if (!el) {
        document.body.insertAdjacentHTML("beforeend", `
            <div id="drawer-master-asrama" class="hidden" role="dialog" aria-modal="true" aria-labelledby="drawer-asrama-title">
                <div class="drawer-header">
                    <h3 id="drawer-asrama-title">Daftarkan Asrama Baru</h3>
                    <button type="button" id="btn-close-asrama-drawer" class="btn-icon" aria-label="Tutup panel"><i class="fas fa-xmark"></i></button>
                </div>
                <div class="drawer-body">
                    <form id="form-master-asrama">
                        <input type="hidden" id="master-asrama-id" value="">
                        <div class="form-group">
                            <label for="master-asrama-nama">Nama Asrama <span class="req-mark" aria-hidden="true">*</span></label>
                            <input type="text" id="master-asrama-nama" minlength="2" maxlength="100" placeholder="Misal: Asrama Putra A / Asrama Putri Khadijah" required>
                            <small>Nama ini akan muncul sebagai pilihan dropdown di Data Anak dan Data Pegawai (Pengasuh).</small>
                        </div>
                        <div class="form-grid-2">
                            <div class="form-group">
                                <label for="master-asrama-kategori">Kategori <span class="req-mark" aria-hidden="true">*</span></label>
                                <select id="master-asrama-kategori" required>
                                    ${ASRAMA_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="master-asrama-status">Status <span class="req-mark" aria-hidden="true">*</span></label>
                                <select id="master-asrama-status" required>
                                    ${ASRAMA_STATUSES.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("")}
                                </select>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="master-asrama-kapasitas">Kapasitas Santri</label>
                            <input type="number" id="master-asrama-kapasitas" min="0" max="500" step="1" placeholder="Misal: 20">
                            <small>Opsional. Isi 0 jika kapasitas belum ditentukan.</small>
                        </div>
                        <div class="form-group">
                            <label for="master-asrama-lokasi">Lokasi / Gedung / Blok</label>
                            <input type="text" id="master-asrama-lokasi" maxlength="200" placeholder="Misal: Komplek Timur, Lantai 2">
                        </div>
                        <div class="form-group">
                            <label for="master-asrama-keterangan">Keterangan Tambahan</label>
                            <textarea id="master-asrama-keterangan" rows="2" maxlength="500" placeholder="Catatan fasilitas atau peruntukan asrama"></textarea>
                        </div>
                    </form>
                </div>
                <div class="drawer-footer">
                    <button type="button" id="btn-batal-master-asrama" class="btn-secondary">Batal</button>
                    <button type="submit" form="form-master-asrama" id="btn-simpan-master-asrama" class="btn-primary">Simpan Asrama</button>
                </div>
            </div>
        `);
        el = document.getElementById("drawer-master-asrama");
    }

    const resetDrawer = () => {
        const form = document.getElementById("form-master-asrama");
        form?.reset();
        const idInput = document.getElementById("master-asrama-id");
        if (idInput) idInput.value = "";
        const title = document.getElementById("drawer-asrama-title");
        if (title) title.textContent = "Daftarkan Asrama Baru";
        const btn = document.getElementById("btn-simpan-master-asrama");
        if (btn) btn.textContent = "Simpan Asrama";
        sharedState.editingId = null;
    };

    if (!sharedDrawer) {
        sharedDrawer = setupSlideDrawer(el, { onClose: resetDrawer });
        document.getElementById("btn-close-asrama-drawer")?.addEventListener("click", () => {
            sharedDrawer.close();
            resetDrawer();
        });
        document.getElementById("btn-batal-master-asrama")?.addEventListener("click", () => {
            sharedDrawer.close();
            resetDrawer();
        });
        document.getElementById("form-master-asrama")?.addEventListener("submit", async (event) => {
            event.preventDefault();
            const uid = auth.currentUser?.uid;
            if (!uid) {
                tampilkanNotifikasi("Sesi login berakhir. Silakan masuk kembali.", "error");
                return;
            }
            const editingId = document.getElementById("master-asrama-id").value.trim();
            const nama = document.getElementById("master-asrama-nama").value.trim().replace(/\s+/g, " ");
            const kategori = document.getElementById("master-asrama-kategori").value;
            const status = document.getElementById("master-asrama-status").value;
            const kapasitasRaw = document.getElementById("master-asrama-kapasitas").value.trim();
            const kapasitas = kapasitasRaw === "" ? 0 : Math.max(0, Math.min(500, Math.round(Number(kapasitasRaw) || 0)));
            const lokasi = document.getElementById("master-asrama-lokasi").value.trim();
            const keterangan = document.getElementById("master-asrama-keterangan").value.trim();

            if (nama.length < 2) {
                tampilkanNotifikasi("Nama asrama minimal 2 karakter.", "error");
                return;
            }
            const normName = normalizeMasterKey(nama);
            const allDorms = sharedState.getAllDorms() || [];
            const duplicate = allDorms.find((d) => d.id !== editingId && normalizeMasterKey(d.nama) === normName);
            if (duplicate) {
                tampilkanNotifikasi(`Asrama "${duplicate.nama}" sudah terdaftar.`, "error");
                return;
            }

            const btnLabel = editingId ? "Simpan Perubahan" : "Simpan Asrama";
            setTombolLoading("btn-simpan-master-asrama", true, btnLabel);
            try {
                const now = new Date().toISOString();
                if (editingId) {
                    const prev = allDorms.find((d) => d.id === editingId);
                    await updateDoc(doc(db, "asrama", editingId), {
                        nama,
                        kategori,
                        status,
                        kapasitas,
                        lokasi,
                        keterangan,
                        updated_at: now,
                        updated_by: uid
                    });
                    if (prev && normalizeMasterKey(prev.nama) !== normName) {
                        tampilkanNotifikasi("Asrama diperbarui. Pastikan data anak / pengasuh lama disesuaikan bila namanya berubah.", "success");
                    } else {
                        tampilkanNotifikasi("Data asrama berhasil diperbarui.", "success");
                    }
                } else {
                    await addDoc(collection(db, "asrama"), {
                        nama,
                        kategori,
                        status,
                        kapasitas,
                        lokasi,
                        keterangan,
                        created_at: now,
                        updated_at: now,
                        created_by: uid,
                        updated_by: uid
                    });
                    tampilkanNotifikasi(`Asrama "${nama}" berhasil didaftarkan.`, "success");
                }
                sharedDrawer.close();
                resetDrawer();
            } catch (error) {
                console.error("Gagal menyimpan master asrama:", error);
                tampilkanNotifikasi(error.message || "Gagal menyimpan data asrama. Periksa izin Firestore.", "error");
            } finally {
                setTombolLoading("btn-simpan-master-asrama", false, document.getElementById("master-asrama-id").value ? "Simpan Perubahan" : "Simpan Asrama");
            }
        });
    }

    return {
        openCreate(getAllDorms) {
            sharedState.getAllDorms = getAllDorms;
            resetDrawer();
            sharedDrawer.open();
            setTimeout(() => document.getElementById("master-asrama-nama")?.focus(), 120);
        },
        openEdit(dorm, getAllDorms) {
            sharedState.getAllDorms = getAllDorms;
            resetDrawer();
            sharedState.editingId = dorm.id;
            document.getElementById("master-asrama-id").value = dorm.id;
            document.getElementById("master-asrama-nama").value = dorm.nama || "";
            document.getElementById("master-asrama-kategori").value = ASRAMA_CATEGORIES.includes(dorm.kategori) ? dorm.kategori : "Campuran / Umum";
            document.getElementById("master-asrama-status").value = isAsramaAktif(dorm) ? "Aktif" : "Nonaktif";
            document.getElementById("master-asrama-kapasitas").value = Number(dorm.kapasitas) || 0;
            document.getElementById("master-asrama-lokasi").value = dorm.lokasi || "";
            document.getElementById("master-asrama-keterangan").value = dorm.keterangan || "";
            document.getElementById("drawer-asrama-title").textContent = `Edit Asrama — ${dorm.nama || ""}`;
            document.getElementById("btn-simpan-master-asrama").textContent = "Simpan Perubahan";
            sharedDrawer.open();
            setTimeout(() => document.getElementById("master-asrama-nama")?.focus(), 120);
        }
    };
}

/**
 * Merender & menghubungkan panel Master Data Asrama di dalam container yang diberikan.
 * Mengembalikan fungsi cleanup untuk menghentikan seluruh listener Firestore.
 */
export function mountMasterAsramaPanel(containerEl, {
    instanceId = "default",
    isSuperAdmin = false,
    onDormsUpdate
} = {}) {
    if (!containerEl) return () => {};

    const drawer = ensureSharedAsramaDrawer();
    const pfx = `m-asrama-${instanceId}`;

    containerEl.innerHTML = `
        <div class="finance-summary-grid" id="${pfx}-kpi">
            <div class="finance-summary-card is-balance">
                <div class="kpi-card-top"><small>Total Asrama Terdaftar</small><span class="kpi-icon-badge is-emerald"><i class="fas fa-building"></i></span></div>
                <strong id="${pfx}-kpi-total">0</strong>
            </div>
            <div class="finance-summary-card is-in">
                <div class="kpi-card-top"><small>Asrama Aktif</small><span class="kpi-icon-badge is-sky"><i class="fas fa-circle-check"></i></span></div>
                <strong id="${pfx}-kpi-aktif">0</strong>
            </div>
            <div class="finance-summary-card is-balance">
                <div class="kpi-card-top"><small>Total Kapasitas</small><span class="kpi-icon-badge is-gold"><i class="fas fa-bed"></i></span></div>
                <strong id="${pfx}-kpi-kapasitas">0</strong>
            </div>
        </div>

        <div class="section-toolbar">
            <div>
                <h3>Master Data Asrama</h3>
                <p class="section-sub">Daftarkan asrama di sini terlebih dahulu agar bisa dipilih pada Buku Induk Anak dan penugasan Pengasuh.</p>
            </div>
            <button type="button" id="${pfx}-btn-add" class="btn-primary"><i class="fas fa-plus"></i> Daftarkan Asrama</button>
        </div>

        <div id="${pfx}-migrate-bar" class="sdm-notice-box is-warn hidden" style="margin-bottom:14px;justify-content:space-between;align-items:center;flex-wrap:wrap;">
            <div style="display:flex;gap:10px;align-items:flex-start;">
                <i class="fas fa-lightbulb"></i>
                <div>
                    <strong id="${pfx}-migrate-title">Ditemukan nama asrama lama di data anak</strong>
                    <p id="${pfx}-migrate-desc">Daftarkan otomatis agar seluruh data anak lama langsung tersinkron dengan Master Asrama.</p>
                </div>
            </div>
            <button type="button" id="${pfx}-btn-migrate" class="btn-gold btn-sm"><i class="fas fa-wand-magic-sparkles"></i> Daftarkan Otomatis</button>
        </div>

        <div class="card">
            <div class="table-filter-bar">
                <input type="search" id="${pfx}-search" placeholder="Cari nama asrama, lokasi, atau keterangan..." aria-label="Cari master asrama">
                <select id="${pfx}-filter-kategori" aria-label="Filter kategori asrama">
                    <option value="">Semua Kategori</option>
                    ${ASRAMA_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
                </select>
                <select id="${pfx}-filter-status" aria-label="Filter status asrama">
                    <option value="">Semua Status</option>
                    ${ASRAMA_STATUSES.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("")}
                </select>
                <span id="${pfx}-count" class="table-filter-count"></span>
            </div>
            <div class="table-scroll">
                <table class="table">
                    <thead>
                        <tr>
                            <th>Nama Asrama</th>
                            <th>Kategori</th>
                            <th>Santri Aktif / Kapasitas</th>
                            <th>Lokasi</th>
                            <th>Status</th>
                            <th>Aksi</th>
                        </tr>
                    </thead>
                    <tbody id="${pfx}-tbody">
                        <tr><td colspan="6" class="text-center text-muted">Memuat master data asrama...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;

    let allDorms = [];
    let allChildren = [];

    const searchEl = document.getElementById(`${pfx}-search`);
    const katEl = document.getElementById(`${pfx}-filter-kategori`);
    const stEl = document.getElementById(`${pfx}-filter-status`);
    const countEl = document.getElementById(`${pfx}-count`);
    const tbody = document.getElementById(`${pfx}-tbody`);
    const migrateBar = document.getElementById(`${pfx}-migrate-bar`);
    const migrateBtn = document.getElementById(`${pfx}-btn-migrate`);

    const countActiveChildrenByDorm = (dorm) => {
        const key = normalizeMasterKey(dorm.nama);
        return allChildren.filter((c) =>
            isChildActive(c)
            && ((c.asrama_id && c.asrama_id === dorm.id) || normalizeMasterKey(c.asrama) === key)
        ).length;
    };

    const render = () => {
        const activeCount = allDorms.filter(isAsramaAktif).length;
        const totalCap = allDorms.filter(isAsramaAktif).reduce((s, d) => s + (Number(d.kapasitas) || 0), 0);
        const kpiTotal = document.getElementById(`${pfx}-kpi-total`);
        const kpiAktif = document.getElementById(`${pfx}-kpi-aktif`);
        const kpiKap = document.getElementById(`${pfx}-kpi-kapasitas`);
        if (kpiTotal) kpiTotal.textContent = String(allDorms.length);
        if (kpiAktif) kpiAktif.textContent = String(activeCount);
        if (kpiKap) kpiKap.textContent = totalCap ? `${totalCap} santri` : "0";

        const missingLegacy = findUnregisteredChildDorms(allChildren, allDorms);
        if (migrateBar) {
            migrateBar.classList.toggle("hidden", missingLegacy.length === 0);
            if (missingLegacy.length) {
                const titleEl = document.getElementById(`${pfx}-migrate-title`);
                const descEl = document.getElementById(`${pfx}-migrate-desc`);
                if (titleEl) titleEl.textContent = `${missingLegacy.length} nama asrama lama belum terdaftar`;
                if (descEl) descEl.textContent = `Ditemukan di Buku Induk Anak: ${missingLegacy.slice(0, 6).join(", ")}${missingLegacy.length > 6 ? "..." : ""}.`;
            }
        }

        const kw = (searchEl?.value || "").trim().toLowerCase();
        const katVal = katEl?.value || "";
        const stVal = stEl?.value || "";
        const filtered = sortAsramaList(allDorms).filter((d) => {
            if (katVal && d.kategori !== katVal) return false;
            if (stVal === "Aktif" && !isAsramaAktif(d)) return false;
            if (stVal === "Nonaktif" && isAsramaAktif(d)) return false;
            if (kw && !`${d.nama || ""} ${d.lokasi || ""} ${d.keterangan || ""}`.toLowerCase().includes(kw)) return false;
            return true;
        });

        if (countEl) {
            countEl.textContent = allDorms.length
                ? `Menampilkan ${filtered.length} dari ${allDorms.length} asrama`
                : "";
        }

        if (!tbody) return;
        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">${allDorms.length ? "Tidak ada asrama yang cocok dengan filter." : "Belum ada asrama terdaftar. Klik Daftarkan Asrama untuk memulai."}</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map((dorm) => {
            const occupied = countActiveChildrenByDorm(dorm);
            const cap = Number(dorm.kapasitas) || 0;
            const active = isAsramaAktif(dorm);
            const katBadge = dorm.kategori === "Putri"
                ? "ui-badge-rose"
                : dorm.kategori === "Putra"
                    ? "ui-badge-sky"
                    : "ui-badge-slate";
            return `
                <tr>
                    <td><strong>${escapeHtml(dorm.nama)}</strong>${dorm.keterangan ? `<br><small class="cell-meta">${escapeHtml(dorm.keterangan)}</small>` : ""}</td>
                    <td><span class="ui-badge ${katBadge}">${escapeHtml(dorm.kategori || "Campuran / Umum")}</span></td>
                    <td class="cell-num"><strong>${occupied}</strong>${cap > 0 ? ` / ${cap}` : " santri"}</td>
                    <td>${escapeHtml(dorm.lokasi || "—")}</td>
                    <td><span class="ui-badge ${active ? "ui-badge-emerald" : "ui-badge-slate"}">${active ? "Aktif" : "Nonaktif"}</span></td>
                    <td>
                        <div class="action-btn-group">
                            <button type="button" class="btn-secondary btn-sm" data-asrama-edit="${escapeHtml(dorm.id)}"><i class="fas fa-pen"></i> Edit</button>
                            ${isSuperAdmin ? `<button type="button" class="btn-icon text-danger" data-asrama-delete="${escapeHtml(dorm.id)}" title="Hapus asrama"><i class="fas fa-trash"></i></button>` : ""}
                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        tbody.querySelectorAll("[data-asrama-edit]").forEach((btn) => {
            btn.onclick = () => {
                const dorm = allDorms.find((d) => d.id === btn.dataset.asramaEdit);
                if (dorm) drawer.openEdit(dorm, () => allDorms);
            };
        });
        if (isSuperAdmin) {
            tbody.querySelectorAll("[data-asrama-delete]").forEach((btn) => {
                btn.onclick = async () => {
                    const dorm = allDorms.find((d) => d.id === btn.dataset.asramaDelete);
                    if (!dorm) return;
                    const occupied = countActiveChildrenByDorm(dorm);
                    if (occupied > 0) {
                        tampilkanNotifikasi(`Tidak dapat menghapus "${dorm.nama}" karena masih dihuni ${occupied} anak aktif. Pindahkan anak atau ubah status asrama menjadi Nonaktif.`, "error");
                        return;
                    }
                    if (!confirm(`Hapus asrama "${dorm.nama}" dari Master Data?`)) return;
                    btn.disabled = true;
                    try {
                        await deleteDoc(doc(db, "asrama", dorm.id));
                        tampilkanNotifikasi(`Asrama "${dorm.nama}" dihapus.`, "success");
                    } catch (error) {
                        console.error("Gagal menghapus asrama:", error);
                        tampilkanNotifikasi("Gagal menghapus asrama.", "error");
                        btn.disabled = false;
                    }
                };
            });
        }
    };

    document.getElementById(`${pfx}-btn-add`)?.addEventListener("click", () => {
        drawer.openCreate(() => allDorms);
    });
    migrateBtn?.addEventListener("click", async () => {
        const missing = findUnregisteredChildDorms(allChildren, allDorms);
        if (!missing.length || !auth.currentUser) return;
        if (!confirm(`Daftarkan otomatis ${missing.length} asrama berikut ke Master Data?\n\n${missing.join(", ")}`)) return;
        migrateBtn.disabled = true;
        try {
            const batch = writeBatch(db);
            const now = new Date().toISOString();
            missing.forEach((nama) => {
                const guessedKat = /putri|akhwat|banat|khadijah|aisyah|fatimah/i.test(nama)
                    ? "Putri"
                    : /putra|ikhwan|banin|ali|umar|utsman|abu/i.test(nama)
                        ? "Putra"
                        : "Campuran / Umum";
                batch.set(doc(collection(db, "asrama")), {
                    nama,
                    kategori: guessedKat,
                    kapasitas: 0,
                    lokasi: "",
                    keterangan: "Didaftarkan otomatis dari data anak lama",
                    status: "Aktif",
                    created_at: now,
                    updated_at: now,
                    created_by: auth.currentUser.uid,
                    updated_by: auth.currentUser.uid
                });
            });
            await batch.commit();
            tampilkanNotifikasi(`${missing.length} asrama berhasil didaftarkan ke Master Data.`, "success");
        } catch (error) {
            console.error("Gagal migrasi asrama lama:", error);
            tampilkanNotifikasi("Gagal mendaftarkan asrama otomatis. Periksa izin Firestore.", "error");
        } finally {
            migrateBtn.disabled = false;
        }
    });

    searchEl?.addEventListener("input", render);
    katEl?.addEventListener("change", render);
    stEl?.addEventListener("change", render);

    const unsubDorms = onSnapshot(collection(db, "asrama"), (snapshot) => {
        allDorms = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        onDormsUpdate?.(allDorms, snapshot);
        render();
    }, (error) => {
        console.error("Gagal memuat master asrama:", error);
        if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">Gagal memuat master asrama. Pastikan firestore.rules sudah di-deploy.</td></tr>`;
    });

    const unsubChildren = onSnapshot(collection(db, "anak"), (snapshot) => {
        allChildren = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        render();
    }, (error) => {
        console.error("Gagal memuat jumlah santri per asrama:", error);
    });

    return () => {
        unsubDorms?.();
        unsubChildren?.();
    };
}
