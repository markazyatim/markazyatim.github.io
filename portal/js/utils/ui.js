// portal/js/utils/ui.js

/**
 * Memunculkan notifikasi toast bertumpuk yang halus di pojok kanan atas
 * @param {string} pesan - Teks yang ingin ditampilkan
 * @param {string} tipe - 'success' (hijau) atau 'error' (merah)
 */
export function tampilkanNotifikasi(pesan, tipe = 'success') {
    let stack = document.getElementById("ui-toast-stack");
    if (!stack) {
        stack = document.createElement("div");
        stack.id = "ui-toast-stack";
        stack.className = "ui-toast-stack";
        stack.setAttribute("aria-live", "polite");
        document.body.appendChild(stack);
    }
    const toast = document.createElement("div");
    const isSuccess = tipe === 'success';
    toast.className = `ui-toast ${isSuccess ? "is-success" : "is-error"}`;
    const icon = document.createElement("i");
    icon.className = isSuccess ? "fas fa-circle-check" : "fas fa-circle-exclamation";
    const text = document.createElement("span");
    text.textContent = pesan;
    toast.append(icon, text);
    stack.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("is-show"));
    setTimeout(() => {
        toast.classList.remove("is-show");
        setTimeout(() => toast.remove(), 260);
    }, 3400);
}

export function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

/**
 * Mematikan/menyalakan tombol agar tidak diklik dua kali (spam)
 * @param {string} buttonId - ID tombol
 * @param {boolean} isLoading - true (loading), false (normal)
 * @param {string} textAsli - Label/HTML asli tombol
 */
export function setTombolLoading(buttonId, isLoading, textAsli = "Simpan") {
    const btn = document.getElementById(buttonId);
    if (!btn) return;

    if (isLoading) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memproses...';
        btn.style.opacity = "0.75";
    } else {
        btn.disabled = false;
        btn.innerHTML = textAsli;
        btn.style.opacity = "1";
    }
}

/**
 * Mengelola panel form Slide-Over Drawer (backdrop + Escape key + scroll lock)
 * agar halaman daftar tetap lapang dan fokus.
 */
export function setupSlideDrawer(panelEl, { onClose } = {}) {
    if (!panelEl) return { open: () => {}, close: () => {} };
    if (!panelEl.dataset.drawerWired) {
        panelEl.dataset.drawerWired = "1";
        let backdrop = document.getElementById("ui-drawer-backdrop");
        if (!backdrop) {
            backdrop = document.createElement("div");
            backdrop.id = "ui-drawer-backdrop";
            backdrop.className = "ui-drawer-backdrop";
            document.body.appendChild(backdrop);
        }
        panelEl.classList.add("ui-drawer-panel");
        document.body.appendChild(panelEl);

        backdrop.addEventListener("click", () => {
            const active = document.querySelector(".ui-drawer-panel.is-open");
            if (active && active === panelEl) {
                close();
                onClose?.();
            }
        });
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && panelEl.classList.contains("is-open")) {
                close();
                onClose?.();
            }
        });
    }

    function open() {
        document.querySelectorAll(".ui-drawer-panel.is-open").forEach((other) => {
            if (other !== panelEl) {
                other.classList.remove("is-open");
                other.classList.add("hidden");
            }
        });
        const backdrop = document.getElementById("ui-drawer-backdrop");
        panelEl.classList.remove("hidden");
        requestAnimationFrame(() => {
            backdrop?.classList.add("is-open");
            panelEl.classList.add("is-open");
        });
        document.body.classList.add("drawer-lock");
    }

    function close() {
        const backdrop = document.getElementById("ui-drawer-backdrop");
        panelEl.classList.remove("is-open");
        backdrop?.classList.remove("is-open");
        document.body.classList.remove("drawer-lock");
        setTimeout(() => {
            if (!panelEl.classList.contains("is-open")) {
                panelEl.classList.add("hidden");
            }
        }, 230);
    }

    return { open, close };
}

/**
 * Mengaktifkan grup Segmented Sub-Tabs di dalam sebuah halaman.
 */
export function wireSubTabs(rootEl, { defaultTab } = {}) {
    if (!rootEl) return () => {};
    const buttons = [...rootEl.querySelectorAll("[data-subtab-target]")];
    const panels = [...rootEl.querySelectorAll("[data-subtab-panel]")];
    if (!buttons.length || !panels.length) return () => {};

    const activate = (targetId) => {
        buttons.forEach((btn) => {
            const active = btn.dataset.subtabTarget === targetId;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", String(active));
        });
        panels.forEach((panel) => {
            const active = panel.dataset.subtabPanel === targetId;
            panel.classList.toggle("hidden", !active);
        });
    };

    buttons.forEach((btn) => {
        btn.addEventListener("click", () => activate(btn.dataset.subtabTarget));
    });

    const initial = defaultTab && panels.some((p) => p.dataset.subtabPanel === defaultTab)
        ? defaultTab
        : buttons[0].dataset.subtabTarget;
    activate(initial);
    return activate;
}
