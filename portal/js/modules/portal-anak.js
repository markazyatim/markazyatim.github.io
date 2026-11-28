export function initPortalAnak() {
    const view = document.getElementById("view-portal-anak");
    view.innerHTML = `
        <section class="card child-portal-launch">
            <p class="settings-eyebrow">APLIKASI ANAK ASUH</p>
            <h2>Portal Anak</h2>
            <p class="text-muted">Portal tabungan, perkembangan, harapan, profil, dan pesan anak telah dipisahkan dari portal pegawai.</p>
            <a class="btn-primary" href="../portal-anak/" target="_blank" rel="noopener noreferrer">
                <i class="fas fa-arrow-up-right-from-square"></i> Buka Portal Anak
            </a>
        </section>
    `;
}
