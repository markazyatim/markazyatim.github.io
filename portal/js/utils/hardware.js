// portal/js/utils/hardware.js

/**
 * Fungsi untuk mengambil titik koordinat GPS Pegawai
 * @returns {Promise<Object>} Mengembalikan Latitude dan Longitude
 */
export function ambilLokasiGPS() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject("Browser HP Anda tidak mendukung fitur GPS.");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                });
            },
            (error) => {
                reject("Gagal mendapatkan lokasi. Pastikan GPS HP menyala dan izin lokasi diberikan.");
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

/**
 * (Kerangka) Fungsi untuk menyalakan Kamera Depan (Selfie)
 * Nantinya ini akan dihubungkan ke elemen <video> di HTML saat menu Absen dibuat
 */
export async function jalankanKamera(videoElementId) {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        const videoElement = document.getElementById(videoElementId);
        if(videoElement) {
            videoElement.srcObject = stream;
            videoElement.play();
        }
        return stream; // Dikembalikan agar bisa dimatikan nanti
    } catch (error) {
        throw new Error("Gagal mengakses kamera. Pastikan izin kamera diberikan.");
    }
}