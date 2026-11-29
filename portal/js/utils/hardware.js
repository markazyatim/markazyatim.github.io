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
