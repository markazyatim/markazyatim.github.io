// portal/js/utils/ui.js

/**
 * Fungsi untuk memunculkan notifikasi pop-up (Alert) di layar
 * @param {string} pesan - Teks yang ingin ditampilkan
 * @param {string} tipe - 'success' (hijau) atau 'error' (merah)
 */
export function tampilkanNotifikasi(pesan, tipe = 'success') {
    // Buat elemen div baru
    const alertBox = document.createElement("div");
    
    // Styling dasar menggunakan DOM
    alertBox.style.position = "fixed";
    alertBox.style.top = "20px";
    alertBox.style.right = "20px";
    alertBox.style.padding = "15px 25px";
    alertBox.style.borderRadius = "5px";
    alertBox.style.color = "#fff";
    alertBox.style.fontWeight = "bold";
    alertBox.style.zIndex = "9999";
    alertBox.style.boxShadow = "0 4px 6px rgba(0,0,0,0.1)";
    alertBox.style.transition = "opacity 0.3s ease-in-out";

    // Tentukan warna berdasarkan tipe
    if (tipe === 'success') {
        alertBox.style.backgroundColor = "#059669"; // Hijau
    } else {
        alertBox.style.backgroundColor = "#ef4444"; // Merah
    }

    alertBox.textContent = pesan;
    document.body.appendChild(alertBox);

    // Hilangkan otomatis setelah 3 detik
    setTimeout(() => {
        alertBox.style.opacity = "0";
        setTimeout(() => alertBox.remove(), 300);
    }, 3000);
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
 * Fungsi untuk mematikan/menyalakan tombol agar tidak diklik dua kali (Spam)
 * @param {string} buttonId - ID dari tombol
 * @param {boolean} isLoading - true (tombol mati & tulisan Loading), false (tombol normal)
 * @param {string} textAsli - Teks asli tombol (misal: "Masuk Aplikasi")
 */
export function setTombolLoading(buttonId, isLoading, textAsli = "Simpan") {
    const btn = document.getElementById(buttonId);
    if (!btn) return;

    if (isLoading) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memproses...';
        btn.style.opacity = "0.7";
    } else {
        btn.disabled = false;
        btn.innerHTML = textAsli;
        btn.style.opacity = "1";
    }
}