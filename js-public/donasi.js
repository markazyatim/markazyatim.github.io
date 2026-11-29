// js-public/donasi.js

// Import Firebase dan Cloudinary dari folder portal
import { db } from '../portal/js/config/firebase.js';
import { addDoc, collection } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { uploadImageToCloudinary } from '../portal/js/config/cloud.js';

document.addEventListener("DOMContentLoaded", () => {
    const formKonfirmasi = document.getElementById("formKonfirmasi");
    if(!formKonfirmasi) return;

    const btnSubmit = formKonfirmasi.querySelector("button");

    document.querySelectorAll("[data-nominal]").forEach((button) => {
        button.addEventListener("click", () => {
            document.getElementById("nominal-donasi").value = button.dataset.nominal;
        });
    });

    const dateInput = document.getElementById("tanggal-donasi");
    const setTanggalHariIni = () => {
        const now = new Date();
        dateInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    };
    setTanggalHariIni();

    formKonfirmasi.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!formKonfirmasi.reportValidity()) return;

        const nama = document.getElementById("nama-donatur").value.trim();
        const wa = document.getElementById("wa-donatur").value.trim();
        const nominal = Number(document.getElementById("nominal-donasi").value);
        const tanggal = dateInput.value;
        const peruntukan = document.getElementById("peruntukan-donasi").value;
        const fileInput = document.getElementById("bukti-donasi").files[0];
        if (nama.length < 2 || nama.length > 120) {
            alert("Nama donatur harus berisi 2–120 karakter.");
            return;
        }
        if (!wa || wa.length > 30) {
            alert("Nomor WhatsApp wajib diisi dan maksimal 30 karakter.");
            return;
        }
        if (!Number.isSafeInteger(nominal) || nominal < 1000 || nominal > 100000000000) {
            alert("Nominal donasi harus berupa angka antara Rp1.000 dan Rp100.000.000.000.");
            return;
        }
        if (peruntukan.length > 500 || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
            alert("Peruntukan atau tanggal donasi tidak valid.");
            return;
        }
        if (!fileInput) {
            alert("Harap unggah bukti transfer.");
            return;
        }
        if (!["image/png", "image/jpeg"].includes(fileInput.type)) {
            alert("Bukti transfer harus berupa gambar PNG atau JPEG.");
            return;
        }
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Mengunggah Bukti & Mengirim Data...";

        try {
            // 1. Upload Gambar ke Cloudinary DULU
            const media = await uploadImageToCloudinary(fileInput, "bukti-donasi");

            // 2. Simpan URL Gambar dan Data ke Firebase
            await addDoc(collection(db, "donasi_masuk"), {
                nama_donatur: nama,
                no_wa: wa,
                nominal: parseInt(nominal),
                peruntukan: peruntukan,
                url_bukti: media.url,
                gambar_id: media.id,
                gambar_public_id: media.public_id,
                status: "Menunggu Verifikasi",
                tanggal
            });

            alert("Alhamdulillah, konfirmasi donasi berhasil dikirim. Jazakumullah Khairan!");
            formKonfirmasi.reset();
            setTanggalHariIni();
        } catch (error) {
            console.error(error);
            alert(error.message || "Terjadi kesalahan sistem. Gagal mengirim konfirmasi.");
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.textContent = "Kirim Konfirmasi";
        }
    });

    const typeInput = document.getElementById("jenis-zakat");
    const baseLabel = document.getElementById("label-dasar-zakat");
    typeInput.addEventListener("change", () => {
        baseLabel.textContent = typeInput.value === "maal"
            ? "Jumlah harta yang wajib dizakati (Rp)"
            : "Jumlah penghasilan yang akan dihitung (Rp)";
    });
    document.getElementById("hitung-zakat").addEventListener("click", () => {
        const amount = Number(document.getElementById("dasar-zakat").value);
        const output = document.getElementById("hasil-zakat");
        if (!Number.isFinite(amount) || amount <= 0) {
            output.textContent = "Masukkan jumlah lebih besar dari nol.";
            return;
        }
        const zakat = new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(amount * 0.025);
        output.textContent = `Estimasi zakat 2,5%: ${zakat}. Pastikan syarat nisab/haul terpenuhi.`;
    });
});