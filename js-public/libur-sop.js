// js-public/libur-sop.js
// SOP & Tata Tertib Lengkap Khusus Kegiatan Outing Class Syar'i + Visual Plan B
// Format: Ringkasan Visual Bergambar (Ilustrasi SVG) + Teks Lengkap Tetap Tersedia
// Untuk: Anak-Anak Asuh Peserta Outing, Pengasuh Shift (Loop 10 Hari), dan Musyrifah
// Digunakan bersama oleh libur-asrama.html dan portal/#kegiatan.

export const SOP_DOC_META = {
    nomor: "SOP-OUTING/RAY-PUTRI/01/XII/2026",
    judul: "SOP & Tata Tertib Lengkap Kegiatan Outing Class",
    unit: "Rumah Anak Yatim Putri Abu Darda",
    periode: "19 Desember 2026 – 10 Januari 2027 (9 Sesi Mingguan + Rihlah Besar 10 Jan)",
    manhaj: "Manhaj Salaf · Ahlus Sunnah wal Jama'ah",
    tujuan: "Menjadi pedoman operasional baku terkait adab syar'i, keselamatan perjalanan, pembagian peran, dan alur kerja lapangan bagi anak-anak asuh, pengasuh shift (Bpk. Sulistiawan, Bpk. Guntur, Ustadz Zaidun), serta musyrifah yang mengikuti dan mendukung kegiatan Outing Class.",
    ruangLingkup: "Berlaku wajib bagi seluruh anak asuh putri peserta Outing Class (7–8 anak stay per gelombang & 11 anak pada Rihlah Besar 10 Jan), pengasuh yang bertugas sesuai rotasi 10 hari (Bpk. Sulistiawan, Bpk. Guntur, Ustadz Zaidun), serta musyrifah (pendamping outing maupun musyrifah jaga asrama)."
};

const ILLUSTRATIONS = {
    anak: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="22" fill="url(#g-anak-bg)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
        <circle cx="34" cy="34" r="11" fill="#F3D27A"/>
        <path d="M21 56C21 47.7 26.8 43 34 43C41.2 43 47 47.7 47 56V69H21V56Z" fill="#10B981"/>
        <path d="M23 36C23 26.8 27.9 21 34 21C40.1 21 45 26.8 45 36L48 53H20L23 36Z" fill="#0B5D4A"/>
        <circle cx="34" cy="33" r="6.5" fill="#FDE6C4"/>
        <circle cx="62" cy="37" r="9.5" fill="#F3D27A"/>
        <path d="M51 57C51 49.8 55.9 45.5 62 45.5C68.1 45.5 73 49.8 73 57V69H51V57Z" fill="#14B8A6"/>
        <path d="M53 39C53 31 57 26 62 26C67 26 71 31 71 39L73.5 54H50.5L53 39Z" fill="#0F766E"/>
        <circle cx="62" cy="36.5" r="5.5" fill="#FDE6C4"/>
        <rect x="20" y="72" width="56" height="8" rx="4" fill="#D4AF37" fill-opacity="0.28"/>
        <path d="M29 76H67" stroke="#F3D27A" stroke-width="2.5" stroke-linecap="round"/>
        <defs><linearGradient id="g-anak-bg" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#0C3B30"/><stop offset="1" stop-color="#06201A"/></linearGradient></defs>
    </svg>`,
    pengasuh: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="22" fill="url(#g-peng-bg)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
        <path d="M48 16L74 26V47C74 63.5 62.6 74.7 48 80C33.4 74.7 22 63.5 22 47V26L48 16Z" fill="#0F4C3E" stroke="#F3D27A" stroke-width="2.5"/>
        <path d="M36 48L44.5 56.5L61 39" stroke="#F3D27A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="71" cy="24" r="9" fill="#10B981" stroke="#06201A" stroke-width="2.5"/>
        <path d="M68 24H74M71 21V27" stroke="#FFF" stroke-width="2" stroke-linecap="round"/>
        <defs><linearGradient id="g-peng-bg" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#0E4438"/><stop offset="1" stop-color="#07221B"/></linearGradient></defs>
    </svg>`,
    musyrifah: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="22" fill="url(#g-mus-bg)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
        <rect x="22" y="20" width="44" height="58" rx="10" fill="#F8FAFC" stroke="#D4AF37" stroke-width="2.5"/>
        <rect x="33" y="14" width="22" height="11" rx="5" fill="#D4AF37"/>
        <path d="M31 37L34.5 40.5L40 34" stroke="#059669" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M44 37H58" stroke="#0F4C3E" stroke-width="3" stroke-linecap="round"/>
        <path d="M31 49L34.5 52.5L40 46" stroke="#059669" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M44 49H58" stroke="#0F4C3E" stroke-width="3" stroke-linecap="round"/>
        <path d="M31 61L34.5 64.5L40 58" stroke="#059669" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M44 61H55" stroke="#0F4C3E" stroke-width="3" stroke-linecap="round"/>
        <rect x="56" y="54" width="24" height="22" rx="6" fill="#EF4444" stroke="#FFF" stroke-width="2"/>
        <path d="M68 60V70M63 65H73" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>
        <defs><linearGradient id="g-mus-bg" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#11463A"/><stop offset="1" stop-color="#06211B"/></linearGradient></defs>
    </svg>`,
    cuacaBekal: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="22" fill="url(#g-cb-bg)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
        <circle cx="34" cy="31" r="10" fill="#FBBF24"/>
        <path d="M33 48H66C71.5 48 76 43.8 76 38.5C76 33.6 72.1 29.6 67.2 29.1C65.4 23.2 60 19 53.5 19C46.3 19 40.3 24.4 39.4 31.4C34.6 32.1 31 36.1 31 41C31 44.9 32 48 33 48Z" fill="#E0F2FE"/>
        <path d="M44 53L41 59M54 53L51 59M64 53L61 59" stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round"/>
        <rect x="20" y="64" width="34" height="17" rx="6" fill="#10B981" stroke="#F3D27A" stroke-width="2"/>
        <path d="M20 71H54" stroke="#F3D27A" stroke-width="2"/>
        <rect x="61" y="59" width="14" height="22" rx="5" fill="#38BDF8" stroke="#E0F2FE" stroke-width="2"/>
        <rect x="64.5" y="55" width="7" height="4" rx="2" fill="#F3D27A"/>
        <defs><linearGradient id="g-cb-bg" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#0B3B3A"/><stop offset="1" stop-color="#061F1C"/></linearGradient></defs>
    </svg>`,
    darurat: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="22" fill="url(#g-dar-bg)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
        <path d="M48 18L76 68H20L48 18Z" fill="#F59E0B" fill-opacity="0.22" stroke="#FBBF24" stroke-width="3" stroke-linejoin="round"/>
        <path d="M48 34V50" stroke="#FEF08A" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="48" cy="59" r="3" fill="#FEF08A"/>
        <rect x="54" y="56" width="24" height="22" rx="6" fill="#10B981" stroke="#F3D27A" stroke-width="2"/>
        <path d="M60 67L65 72L73 62" stroke="#FFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <defs><linearGradient id="g-dar-bg" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#27321E"/><stop offset="1" stop-color="#0B221B"/></linearGradient></defs>
    </svg>`,
    planHujan: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="20" fill="url(#g-ph)" stroke="rgba(56,189,248,0.45)" stroke-width="2"/>
        <path d="M24 44H62C67.5 44 72 39.8 72 34.5C72 29.6 68.1 25.6 63.2 25.1C61.4 19.2 56 15 49.5 15C42.3 15 36.3 20.4 35.4 27.4C30.6 28.1 27 32.1 27 37C27 40.9 25 44 24 44Z" fill="#BAE6FD"/>
        <path d="M47 38L41 51H48L44 62L57 46H49L53 38H47Z" fill="#FACC15"/>
        <path d="M30 49L27 56M64 49L61 56" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>
        <path d="M22 77L48 63L74 77" stroke="#F3D27A" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="33" y="73" width="30" height="9" rx="3" fill="#10B981"/>
        <defs><linearGradient id="g-ph" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#0B3345"/><stop offset="1" stop-color="#071F24"/></linearGradient></defs>
    </svg>`,
    planTutup: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="20" fill="url(#g-pt)" stroke="rgba(244,63,94,0.45)" stroke-width="2"/>
        <rect x="20" y="28" width="56" height="44" rx="10" fill="#1E293B" stroke="#F3D27A" stroke-width="2.5"/>
        <path d="M36 28V22C36 16.5 41.4 13 48 13C54.6 13 60 16.5 60 22V28" stroke="#F3D27A" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="48" cy="48" r="12" fill="#F43F5E" fill-opacity="0.24" stroke="#FB7185" stroke-width="2.5"/>
        <path d="M43 43L53 53M53 43L43 53" stroke="#FECDD3" stroke-width="3" stroke-linecap="round"/>
        <rect x="29" y="65" width="38" height="14" rx="7" fill="#10B981"/>
        <path d="M37 72H59" stroke="#FFF" stroke-width="2.5" stroke-linecap="round"/>
        <defs><linearGradient id="g-pt" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#361926"/><stop offset="1" stop-color="#09211C"/></linearGradient></defs>
    </svg>`,
    planRamai: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="20" fill="url(#g-pr)" stroke="rgba(245,158,11,0.45)" stroke-width="2"/>
        <path d="M22 44H31L44 33V61L31 50H22V44Z" fill="#FBBF24"/>
        <path d="M51 39C54 42 54 52 51 55" stroke="#FDE68A" stroke-width="3" stroke-linecap="round"/>
        <path d="M20 26L56 62" stroke="#FB7185" stroke-width="4" stroke-linecap="round"/>
        <path d="M62 66V50C62 43 68 38 72 34C76 38 82 43 82 50V66H62Z" fill="#10B981" stroke="#F3D27A" stroke-width="2"/>
        <rect x="57" y="66" width="29" height="9" rx="3" fill="#047857"/>
        <defs><linearGradient id="g-pr" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#2E2914"/><stop offset="1" stop-color="#07211A"/></linearGradient></defs>
    </svg>`,
    planArmada: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="20" fill="url(#g-pa)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
        <circle cx="31" cy="64" r="12" fill="#0F172A" stroke="#F3D27A" stroke-width="3"/>
        <circle cx="31" cy="64" r="4" fill="#F3D27A"/>
        <circle cx="67" cy="64" r="12" fill="#0F172A" stroke="#F3D27A" stroke-width="3"/>
        <circle cx="67" cy="64" r="4" fill="#F3D27A"/>
        <path d="M24 52H56L64 40H74V54H60" stroke="#10B981" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M25 32L35 42M35 32L25 42" stroke="#FB7185" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M48 24H72M65 18L72 24L65 30" stroke="#34D399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <defs><linearGradient id="g-pa" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#1E2F2C"/><stop offset="1" stop-color="#081E1A"/></linearGradient></defs>
    </svg>`,
    planSakit: `<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="4" y="4" width="88" height="88" rx="20" fill="url(#g-ps)" stroke="rgba(16,185,129,0.45)" stroke-width="2"/>
        <rect x="19" y="34" width="58" height="42" rx="12" fill="#F8FAFC" stroke="#10B981" stroke-width="2.5"/>
        <path d="M38 34V27C38 24.2 40.2 22 43 22H53C55.8 22 58 24.2 58 27V34" stroke="#F3D27A" stroke-width="3"/>
        <path d="M48 44V66M37 55H59" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
        <circle cx="74" cy="24" r="8" fill="#10B981"/>
        <path d="M70.5 24L73 26.5L77.5 21.5" stroke="#FFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <defs><linearGradient id="g-ps" x1="4" y1="4" x2="92" y2="92" gradientUnits="userSpaceOnUse"><stop stop-color="#0E3B32"/><stop offset="1" stop-color="#07211B"/></linearGradient></defs>
    </svg>`
};

export const SOP_QUICK_SUMMARY = [
    {
        icon: "anak",
        badge: "Untuk Anak-Anak",
        title: "Rapi, Aman & Tetap dalam Barisan",
        bullets: [
            "Hijab syar'i longgar, ujung gamis/khimar diikat aman dari rantai/roda.",
            "Anak SD wajib di bak Betor; pembonceng motor pakai helm SNI & dilarang bonceng 3.",
            "Bawa tumbler, dilarang bawa HP, tidak boleh pisah dari barisan / ke toilet sendiri."
        ]
    },
    {
        icon: "pengasuh",
        badge: "Untuk Pengasuh Shift",
        title: "Cek Cuaca, Armada & Koordinasi Aman",
        bullets: [
            "Berlaku untuk pengasuh bertugas (Bpk. Sulistiawan, Bpk. Guntur, Ustadz Zaidun — loop 10 hari).",
            "Konfirmasi lokasi H-2, inspeksi Betor/motor H-1, cek cuaca H-1 (20.00) & Hari-H (06.00).",
            "Berwenang penuh menunda, mengaktifkan Plan B, atau evakuasi bila tidak aman."
        ]
    },
    {
        icon: "musyrifah",
        badge: "Untuk Musyrifah",
        title: "Headcount 4 Titik, Privasi Akhwat & P3K",
        bullets: [
            "Hitung anak 4 kali wajib, jaga barisan belakang & verifikasi 100% privasi Kolam Renang/Akhwat.",
            "Bawa tas P3K/kontak darurat, kawal anak ke toilet/wudhu berkelompok, pandu resensi & belanja.",
            "Musyrifah jaga asrama wajib siaga penuh di asrama agar asrama tidak pernah kosong."
        ]
    }
];

export const SOP_CHAPTERS = [
    {
        id: "bab-1",
        bab: "BAB I",
        illustration: "anak",
        title: "SOP & Tata Tertib Anak-Anak Peserta Outing Class",
        subtitle: "Persiapan, busana syar'i, keselamatan di Betor/motor, adab di lokasi, dan peran kakak SMA.",
        quickPoints: [
            "Siap 15 menit sebelum berangkat · hijab syar'i · bawa tumbler · dilarang bawa HP",
            "Ikat ujung gamis/khimar · SD di bak Betor · motor wajib helm SNI (no bonceng 3)",
            "Tetap dalam barisan · jauhi musik & ikhtilat · kakak SMA dampingi adik SD/SMP"
        ],
        pasal: [
            {
                num: "Pasal 1",
                code: "01",
                title: "Persiapan Pribadi, Busana Syar'i & Barang Bawaan Anak",
                summary: "Siap 15 menit sebelum berangkat, berbusana syar'i rapi, bawa tumbler & perlengkapan sesi (baju renang muslimah/pelampung SD/alat tulis), serta dilarang membawa HP atau uang pribadi di luar ketentuan.",
                keywords: "anak persiapan busana hijab gamis syari pakaian renang tumbler mukena hp barang bawaan",
                points: [
                    "Seluruh anak peserta outing wajib sudah mandi, melaksanakan ibadah pagi tepat waktu, dan berkumpul di titik kumpul asrama minimal 15 menit sebelum jadwal berangkat.",
                    "Anak wajib mengenakan pakaian muslimah syar'i yang longgar, menutup aurat sempurna, rapi, dan menggunakan alas kaki yang nyaman serta aman untuk berjalan.",
                    "Untuk agenda Olahraga Sunnah (Kolam Renang, Kisaran — khusus akhwat), anak wajib membawa baju renang muslimah longgar, handuk, baju ganti lengkap, kantong baju basah, serta pelampung lengan khusus bagi anak SD.",
                    "Setiap anak wajib membawa botol minum (tumbler) pribadi, mukena/perlengkapan shalat bila dijadwalkan, dan buku catatan/alat tulis pada agenda literasi.",
                    "Anak dilarang membawa handphone (HP), perhiasan mencolok, uang tunai pribadi di luar ketentuan Belanja Cerdas, atau barang tidak relevan selama kegiatan outing."
                ]
            },
            {
                num: "Pasal 2",
                code: "02",
                title: "Tata Tertib Perjalanan & Keselamatan di Armada (Betor & Sepeda Motor)",
                summary: "Ikat ujung gamis/khimar agar aman dari roda, anak SD duduk di bak Betor bersama pendamping, pembonceng motor wajib helm SNI tanpa bonceng tiga, dan baca doa safar bersama.",
                keywords: "anak perjalanan armada betor becak motor helm sni gamis khimar rantai roda bonceng doa safar",
                points: [
                    "Sebelum kendaraan bergerak, seluruh anak wajib merapikan dan mengikat/menyelipkan ujung gamis serta khimar agar tidak menjuntai atau tersangkut rantai maupun jari-jari roda.",
                    "Anak jenjang SD (Nanay & Suci) wajib duduk di dalam bak Becak Motor (Betor) bersama Musyrifah atau kakak SMA pendamping.",
                    "Anak yang berboncengan sepeda motor wajib memakai helm SNI terkunci rapat, duduk tenang menghadap depan/samping aman sesuai arahan, dan dilarang keras bonceng tiga.",
                    "Selama di dalam Betor, anak dilarang berdiri, duduk di tepi dinding bak, menjulurkan tangan/kepala keluar, atau bercanda berlebihan yang mengganggu keseimbangan kendaraan.",
                    "Seluruh peserta membaca doa keluar rumah dan doa naik kendaraan bersama sebelum keberangkatan."
                ]
            },
            {
                num: "Pasal 3",
                code: "03",
                title: "Adab Syar'i, Kebersamaan & Target Edukatif di Lokasi Outing",
                summary: "Wajib tetap di barisan (dilarang ke toilet sendiri), jaga pandangan & suara, jauhi musik/ikhtilat, tuntaskan target tiap sesi (muroja'ah, 5 poin resensi, renang, belanja cerdas), dan jaga kebersihan.",
                keywords: "anak adab syari barisan rombongan ikhtilat musik masjid perpus museum kolam belanja cerdas kebersihan",
                points: [
                    "Setibanya di lokasi, anak wajib tetap berada dalam barisan dan kelompok pendamping; dilarang keras memisahkan diri, berpindah area, atau menuju toilet sendirian tanpa izin dan pendampingan Pengasuh/Musyrifah.",
                    "Anak wajib menjaga adab islami di ruang publik: menundukkan pandangan, merendahkan suara, tidak tertawa terbahak-bahak, menjauhi ikhtilat (campur baur lawan jenis), serta menjauhi area bermusik keras.",
                    "Anak wajib mengikuti dan menyelesaikan target kegiatan tiap sesi: Dzikir Pagi, Shalat Dhuha & Halaqah Muroja'ah di Masjid Agung; membaca 1 buku bermanfaat (45 menit) dan menulis 5 poin resensi di Perpustakaan Kisaran; olahraga sunnah tertib di Kolam Renang/Akhwat; serta praktik Belanja Cerdas & Lomba Masak pada Rihlah Besar (Minggu, 10 Jan).",
                    "Anak wajib menjaga kebersihan lokasi (membuang sampah pada kantong sampah rombongan), menjaga fasilitas umum, serta merawat barang inventaris panti."
                ]
            },
            {
                num: "Pasal 4",
                code: "04",
                title: "Peran Kakak SMA Pendamping & Tata Tertib Kepulangan",
                summary: "Kakak SMA membantu mendampingi adik SD/SMP; sebelum pulang wajib headcount & cek barang/sampah; tiba di asrama segera bersih-bersih dan shalat Dzuhur.",
                keywords: "kakak sma pendamping adik sd smp headcount pulang bekal tumbler bersih",
                points: [
                    "Kakak SMA yang sedang giliran stay (Vina, Vani, Intan, Fia, Dira) wajib menjadi teladan adab dan membantu Pengasuh/Musyrifah mendampingi adik SD dan SMP selama di bak Betor maupun di lokasi.",
                    "Sebelum beranjak pulang, seluruh anak wajib mengikuti pengecekan jumlah peserta (headcount) dan memastikan tidak ada barang pribadi maupun sampah yang tertinggal.",
                    "Setibanya kembali di asrama, anak segera merapikan sandal/perlengkapan, mencuci tumbler dan kotak bekal sesuai piket, mandi/bersih-bersih, lalu menunaikan shalat Dzuhur tepat waktu."
                ]
            }
        ]
    },
    {
        id: "bab-2",
        bab: "BAB II",
        illustration: "pengasuh",
        title: "SOP & Tanggung Jawab Pengasuh Shift dalam Outing Class",
        subtitle: "Berlaku untuk pengasuh yang sedang bertugas sesuai rotasi 10 hari (Bpk. Sulistiawan, Bpk. Guntur, Ustadz Zaidun).",
        quickPoints: [
            "Konfirmasi lokasi H-2, inspeksi armada H-1, cek cuaca 2× (20.00 & 06.00), rute & kas RAB",
            "Koordinasi langsung dengan Musyrifah untuk pendampingan akhwat, kesehatan & privasi kolam",
            "Berwenang penuh menunda, mengaktifkan Plan B, atau evakuasi bila kondisi tidak aman"
        ],
        pasal: [
            {
                num: "Pasal 5",
                code: "05",
                title: "SOP Persiapan, Keamanan Armada & Cuaca (Pengasuh Shift Bertugas)",
                summary: "Konfirmasi lokasi H-2, cek Betor/motor & BBM H-1, lakukan Cek Cuaca 2 Tahap (20.00 & 06.00), amankan rute/parkir Kisaran, dan kelola kas RAB.",
                keywords: "pengasuh shift sulistiawan guntur zaidun keamanan armada betor motor bbm cuaca rab parkir rute",
                points: [
                    "Melakukan konfirmasi H-2 operasional lokasi tujuan (jam buka Perpustakaan Kisaran serta jaminan slot tertutup khusus wanita di Kolam Renang, Kisaran, terutama pada 24 Des, 31 Des, dan 5 Jan).",
                    "Melakukan inspeksi kelayakan armada milik panti (Betor & sepeda motor) pada H-1 sore: mengisi BBM penuh, memeriksa tekanan ban, rem, lampu, rantai, ketersediaan helm SNI, terpal penutup hujan Betor, dan mantel plastik.",
                    "Melaksanakan Cek Cuaca 2 Tahap (H-1 pukul 20.00 WIB dan Hari-H pukul 06.00 WIB untuk jendela Kisaran 09.00–13.00 WIB) lalu memutuskan status BERANGKAT atau PLAN B bersama Musyrifah.",
                    "Mengatur keamanan rute perjalanan Kisaran (menghindari titik musik CFD dan titik macet), pengamanan area parkir, pengelolaan uang kas operasional sesuai RAB, serta memimpin evakuasi darurat bila terjadi kendala."
                ]
            },
            {
                num: "Pasal 6",
                code: "06",
                title: "Koordinasi Pengasuh Shift dengan Musyrifah & Briefing Keberangkatan",
                summary: "Pimpin briefing & doa keberangkatan, pastikan serah-terima asrama ke Musyrifah Jaga, dan pastikan Musyrifah memeriksa kesehatan anak, kerapian hijab, serta privasi 100% kolam akhwat.",
                keywords: "pengasuh koordinasi musyrifah briefing kesehatan hijab kolam akhwat privasi",
                points: [
                    "Memimpin briefing singkat keselamatan dan doa keluar rumah/naik kendaraan sebelum rombongan meninggalkan asrama.",
                    "Berkoordinasi dengan Musyrifah pendamping untuk pengecekan kesehatan fisik anak, kerapian hijab/gamis sebelum naik armada, serta penempatan anak SD di bak Betor.",
                    "Pada agenda Kolam Renang, Kisaran, memastikan Musyrifah telah memverifikasi area kolam 100% tertutup dan bebas dari laki-laki non-mahram sebelum anak diizinkan turun; bila tidak memenuhi syarat syar'i, wajib segera membatalkan sesi renang.",
                    "Melakukan koordinasi lintas shift pada pergantian 10 harian (Bpk. Sulistiawan → Bpk. Guntur → Ustadz Zaidun) terkait konfirmasi H-2 outing berikutnya dan sisa kas RAB."
                ]
            },
            {
                num: "Pasal 7",
                code: "07",
                title: "Wewenang Keputusan Lapangan, Laporan Harian & Evaluasi",
                summary: "Pengasuh berwenang penuh menunda/mengaktifkan Plan B demi keselamatan & syar'i, lalu mencatat hasil outing serta kas RAB di Tabel Laporan Harian Pengasuh.",
                keywords: "pengasuh keputusan pembatalan tunda evaluasi rab laporan harian kepala ray",
                points: [
                    "Pengasuh yang bertugas memiliki wewenang penuh untuk menunda keberangkatan, mengubah urutan kegiatan, mengaktifkan Plan B, atau memulangkan rombongan lebih awal apabila cuaca, lalu lintas, kesehatan anak, atau kondisi syar'i lokasi tidak aman.",
                    "Setelah tiba kembali di asrama, Pengasuh melakukan evaluasi singkat bersama Musyrifah, mencatat pelaksanaan kegiatan & kendala di Tabel Laporan Harian Pengasuh, serta melaporkan ke Kepala RAY bila ada kendala penting."
                ]
            }
        ]
    },
    {
        id: "bab-3",
        bab: "BAB III",
        illustration: "musyrifah",
        title: "SOP & Tanggung Jawab Musyrifah",
        subtitle: "Tugas Musyrifah pendamping di lapangan serta koordinasi serah-terima dengan Musyrifah jaga asrama.",
        quickPoints: [
            "Absensi & headcount di 4 titik wajib + pengawal barisan belakang (sweeper)",
            "Kawal anak ke toilet/wudhu berkelompok + bawa tas P3K, kontak & kantong sampah",
            "Musyrifah Jaga Asrama wajib siaga penuh di asrama (prinsip asrama anti-kosong)"
        ],
        pasal: [
            {
                num: "Pasal 8",
                code: "08",
                title: "SOP Musyrifah Pendamping Outing Class",
                summary: "Lakukan headcount di 4 titik wajib, jaga barisan belakang, dampingi anak ke toilet/wudhu berkelompok, bawa tas P3K & kantong sampah, dan dokumentasi arsip internal secara syar'i.",
                keywords: "musyrifah pendamping absensi headcount barisan toilet p3k dokumentasi syari",
                points: [
                    "Melakukan absensi tertulis dan hitung ulang jumlah peserta (headcount) secara berkala pada 4 titik wajib: sebelum berangkat dari asrama, saat tiba di lokasi, setiap perpindahan area, dan sesaat sebelum naik kendaraan pulang.",
                    "Mengawal sisi belakang dan samping barisan (sweeper) agar tidak ada anak yang tertinggal, berpisah dari kelompok, atau tertinggal di kendaraan.",
                    "Mendampingi anak secara berkelompok saat menuju toilet, tempat wudhu, atau ruang ganti agar keamanan dan adab akhwat selalu terjaga.",
                    "Membawa dan mengelola tas operasional lapangan: kotak P3K, daftar kontak darurat, tisu basah/kering, hand sanitizer, serta kantong plastik sampah dan kantong baju basah.",
                    "Membantu dokumentasi kegiatan untuk arsip internal panti secara syar'i dan terbatas (tidak mengunggah foto/video santri secara bebas ke media sosial pribadi)."
                ]
            },
            {
                num: "Pasal 9",
                code: "09",
                title: "Tugas Spesifik Musyrifah per Jenis Lokasi Outing",
                summary: "Pandu jalan sehat & sarapan (Minggu), bimbing 5 poin resensi (Perpustakaan), verifikasi privasi & awasi tepi kolam (Renang), serta kawal tim Belanja Cerdas & dapur (Rihlah Besar).",
                keywords: "musyrifah masjid taman perpustakaan resensi kolam renang belanja cerdas masak",
                points: [
                    "Outing Minggu (Taman Hutan Kota & Masjid Agung): memandu kecepatan jalan sehat agar anak SD tidak tertinggal, mengoordinasikan pembagian sarapan bekal dapur, dan mendampingi setoran/muroja'ah per kelompok kecil.",
                    "Outing Literasi (Perpustakaan Kisaran): memastikan anak tenang di ruang baca, membantu pemilihan buku yang bermanfaat, mendampingi penulisan 5 poin resensi, serta memandu giliran presentasi lisan.",
                    "Outing Renang (Kolam Renang, Kisaran — Khusus Akhwat): memverifikasi area kolam 100% tertutup bebas laki-laki non-mahram sebelum anak turun, mengawasi aktif dari tepi kolam (khususnya anak SD), serta mengawal proses bilas/ganti pakaian agar tertib sebelum Dzuhur.",
                    "Rihlah Besar (Minggu, 10 Jan — Belanja Cerdas & Lomba Masak): mendampingi tim campuran SD–SMA di pasar/swalayan agar sesuai anggaran Rp25.000/anak dan durasi maksimal 60 menit, lalu membantu pengawasan keselamatan dapur saat lomba masak."
                ]
            },
            {
                num: "Pasal 10",
                code: "10",
                title: "Koordinasi dengan Musyrifah / Petugas Jaga Asrama",
                summary: "Asrama dilarang kosong selama 3–4 jam outing; serahkan daftar rombongan, anak yang istirahat, rute & jam pulang ke Musyrifah jaga sebelum berangkat.",
                keywords: "musyrifah jaga asrama tidak kosong serah terima anak sakit istirahat",
                points: [
                    "Prinsip utama operasional: asrama tidak pernah dibiarkan kosong selama kegiatan outing (3–4 jam). Musyrifah/petugas jaga asrama wajib sudah siap bertugas sebelum rombongan berangkat.",
                    "Sebelum berangkat, Pengasuh dan Musyrifah pendamping menyerahkan daftar anak yang ikut, anak yang tinggal karena kurang fit (jika ada), rute tujuan, serta perkiraan jam pulang kepada Musyrifah jaga asrama.",
                    "Musyrifah jaga asrama bertanggung jawab menjaga keamanan gerbang/bangunan, mendampingi anak yang beristirahat di asrama (makan dan obat), serta menerima laporan telepon darurat apabila rombongan membutuhkan bantuan."
                ]
            }
        ]
    },
    {
        id: "bab-4",
        bab: "BAB IV",
        illustration: "cuacaBekal",
        title: "Standar Cuaca, Armada Terbuka & Konsumsi Outing",
        subtitle: "Antisipasi hujan pada armada terbuka (Betor/motor), bekal dapur asrama Rp0, dan disiplin kebersihan.",
        quickPoints: [
            "Cek cuaca 2× (H-1 20.00 & Hari-H 06.00) · jangan paksa jalan saat hujan/petir",
            "Hujan di jalan → menepi di masjid/teras aman & pasang terpal Betor",
            "Bekal & galon air dari dapur asrama (Rp0) · tidak jajan sembarangan · bawa pulang sampah"
        ],
        pasal: [
            {
                num: "Pasal 11",
                code: "11",
                title: "Protokol Cek Cuaca 2 Tahap & Antisipasi Hujan di Jalan",
                summary: "Pantau cuaca Kisaran 09.00–13.00 WIB dua kali (20.00 & 06.00); bila hujan/petir jangan paksa berangkat, dan bila hujan di jalan segera menepi & pasang terpal Betor.",
                keywords: "cuaca hujan petir angin cek h-1 20.00 06.00 terpal mantel betor",
                points: [
                    "Cek Cuaca Tahap 1 dilakukan H-1 pukul 20.00 WIB dan Cek Cuaca Tahap 2 dilakukan Hari-H pukul 06.00 WIB dengan memantau prakiraan cuaca Kisaran pukul 09.00–13.00 WIB.",
                    "Karena menggunakan armada terbuka (Betor & sepeda motor), keberangkatan dilarang dipaksakan apabila hujan sudah turun sejak pagi, mendung pekat disertai petir, atau angin kencang.",
                    "Apabila hujan turun mendadak di tengah perjalanan, rombongan wajib segera menepi di masjid atau teras aman, memasang terpal penutup Betor serta jas hujan, dan menunggu hingga aman untuk melanjutkan atau kembali ke asrama."
                ]
            },
            {
                num: "Pasal 12",
                code: "12",
                title: "Standar Konsumsi Dapur Asrama (Rp0) & Pengelolaan Sampah",
                summary: "Makan & minum dibawa dari dapur asrama (Rp0), tidak jajan sembarangan di luar RAB, dan seluruh sampah dikumpulkan ke kantong sampah rombongan.",
                keywords: "konsumsi bekal dapur asrama galon air minum jajan sampah kebersihan",
                points: [
                    "Seluruh sarapan, makan siang, dan air minum (tumbler anak + galon/termos cadangan di Betor) disiapkan dari dapur asrama (biaya konsumsi luar Rp0).",
                    "Peserta tidak jajan sembarangan di luar rencana agar kebersihan makanan terjaga dan anggaran tetap sesuai RAB.",
                    "Setiap selesai makan atau beraktivitas, Musyrifah dan anak-anak mengumpulkan seluruh sampah ke kantong sampah rombongan sehingga lokasi ditinggalkan bersih."
                ]
            }
        ]
    },
    {
        id: "bab-5",
        bab: "BAB V",
        illustration: "darurat",
        title: "Prosedur Kondisi Darurat, Plan B & Penegakan Disiplin",
        subtitle: "Penanganan cepat kendala lapangan (sakit, mogok, lokasi tidak syar'i) serta teguran disiplin yang edukatif.",
        quickPoints: [
            "Anak sakit/mabuk → P3K di tempat teduh & koordinasi pemulangan aman",
            "Armada mogok >20 menit → evakuasi bertahap ke asrama (prioritas anak SD)",
            "Teguran disiplin tenang & edukatif, tidak mempermalukan anak di depan umum"
        ],
        pasal: [
            {
                num: "Pasal 13",
                code: "13",
                title: "Penanganan Kondisi Darurat & Aktivasi Plan B",
                summary: "Sakit/mabuk ditangani P3K & dievakuasi; armada mogok >20 menit evakuasi bertahap (SD dulu); lokasi tutup/hujan/tidak syar'i langsung alihkan ke Plan B di asrama.",
                keywords: "darurat sakit mabuk p3k mogok ban bocor evakuasi plan b tutup ramai",
                points: [
                    "Anak Kurang Fit/Mabuk di Lokasi: Musyrifah segera membawa anak ke tempat teduh/aman, memberikan pertolongan pertama dari kotak P3K, dan berkoordinasi dengan Pengasuh untuk pemulangan lebih awal ke asrama atau fasilitas kesehatan terdekat bila diperlukan.",
                    "Kendala Armada (Mogok / Ban Bocor): kendaraan menepi di tempat aman; bila perbaikan memakan waktu lebih dari 20 menit, kendaraan lain segera mengevakuasi anak ke asrama secara bertahap dengan prioritas anak SD lebih dahulu.",
                    "Lokasi Tutup / Tidak Khusus Wanita / Terlalu Ramai Musik: Pengasuh langsung mengaktifkan Matriks Plan B di asrama (Pagi Qur'ani & Kuis Sirah, Mini Perpustakaan & Kisah Shahabiyah, atau Kelas Tata Boga/Keterampilan Putri)."
                ]
            },
            {
                num: "Pasal 14",
                code: "14",
                title: "Penegakan Disiplin Peserta Outing Class",
                summary: "Tegur langsung dengan tenang & edukatif tanpa mempermalukan di depan umum; pelanggaran berulang dicatat di buku pembinaan hingga penundaan sesi outing berikutnya.",
                keywords: "disiplin teguran pelanggaran adab barisan pembinaan evaluasi",
                points: [
                    "Apabila anak melanggar barisan, adab syar'i, atau keselamatan selama outing, Pengasuh atau Musyrifah memberikan teguran langsung secara tenang, tegas, dan edukatif tanpa mempermalukan anak di depan umum.",
                    "Pelanggaran berulang dicatat dalam buku pembinaan asrama untuk ditindaklanjuti setelah kembali ke asrama, termasuk penundaan keikutsertaan pada sesi outing berikutnya bila membahayakan keselamatan diri atau rombongan."
                ]
            }
        ]
    }
];

export const PLAN_B_SCENARIOS = [
    {
        id: "hujan",
        illustration: "planHujan",
        tone: "sky",
        kendala: "Hujan Deras / Petir / Angin Kencang",
        dampak: "Semua Outing (Armada Betor & Motor Terbuka)",
        ringkas: "Jangan paksakan berangkat! Pindahkan agenda ke dalam asrama (Pagi Qur'ani, Mini Perpus, atau Tata Boga). Bila hujan di jalan, menepi di masjid & pasang terpal Betor.",
        chips: ["Tunda Berangkat", "Pasang Terpal Betor", "Pindah Indoor Asrama"],
        detail: [
            "Outing Minggu → dialihkan menjadi Pagi Qur'ani, Halaqah Muroja'ah & Kuis Sirah di aula/ruang belajar asrama.",
            "Outing Renang → tunda/geser ke hari cerah pada gelombang yang sama atau ganti menjadi Kelas Tata Boga / Keterampilan Putri di asrama.",
            "Outing Literasi (Perpustakaan Kisaran) → ganti menjadi Mini Perpustakaan Asrama, membaca buku bergantian, merangkum 5 poin & kisah Shahabiyah.",
            "Rihlah Besar (Minggu, 10 Jan) → Pengasuh membeli bahan pokok saat hujan reda, lalu Lomba Masak Besar & Walimah Syukur tetap berjalan meriah di asrama."
        ]
    },
    {
        id: "tutup",
        illustration: "planTutup",
        tone: "rose",
        kendala: "Lokasi Tutup / Kolam Tidak Khusus Wanita",
        dampak: "Kamis 24 Des, Kamis 31 Des & Selasa 5 Jan",
        ringkas: "Wajib konfirmasi H-2. Bila kolam tidak 100% tertutup khusus wanita pada tanggal merah/cuti bersama, WAJIB batal renang dan ganti aktivitas di asrama.",
        chips: ["Konfirmasi H-2", "Batal Jika Non-Mahram", "Ganti Keterampilan Putri"],
        detail: [
            "Jika Kolam Renang tidak memberlakukan slot 100% khusus wanita pada hari libur/cuti bersama → WAJIB batalkan sesi renang tanpa kompromi, ganti dengan olahraga tertutup di halaman asrama (tanpa musik) + kelas keterampilan putri.",
            "Jika Perpustakaan Kisaran tutup mendadak → alihkan ke kunjungan vokasi muslimah terkonfirmasi atau praktik belanja hemat & memasak sederhana di asrama."
        ]
    },
    {
        id: "ramai",
        illustration: "planRamai",
        tone: "amber",
        kendala: "Terlalu Ramai / Musik Keras / Ikhtilat",
        dampak: "Area CFD, Kolam Renang, Pasar / Swalayan",
        ringkas: "Jauhi titik musik CFD & kerumunan. Fokus ibadah di ruang akhwat Masjid Agung; saat Belanja Cerdas datang pagi pukul 08.30 maksimal 60 menit.",
        chips: ["Jauhi Musik CFD", "Ruang Akhwat Masjid", "Belanja ≤ 60 Menit"],
        detail: [
            "Outing Minggu → hindari titik panggung/musik CFD Alun-Alun; langsung fokus berkegiatan di area tenang dan ruang akhwat Masjid Agung H. Achmad Bakrie.",
            "Kolam Renang → apabila kondisi lapangan tidak steril dari laki-laki non-mahram, langsung batalkan kegiatan dan kembali ke asrama.",
            "Pasar / Swalayan (Minggu, 10 Jan) → berangkat pagi tiba pukul 08.30 WIB sebelum padat, batasi durasi belanja maksimal 60 menit dalam pengawasan penuh Pengasuh & Musyrifah."
        ]
    },
    {
        id: "armada",
        illustration: "planArmada",
        tone: "gold",
        kendala: "Kendala Armada (Mogok / Ban Bocor)",
        dampak: "Semua Agenda Outing (Betor & Sepeda Motor Panti)",
        ringkas: "Segera menepi di masjid/teras aman. Jika perbaikan >20 menit, kendaraan lain evakuasi anak ke asrama bertahap — anak SD didahulukan.",
        chips: ["Menepi Aman", "Batas >20 Menit", "Prioritas Anak SD"],
        detail: [
            "Hentikan perjalanan dan menepi di masjid, rumah warga aman, atau teras teduh; Musyrifah tetap mendampingi anak di tempat aman.",
            "Bapak Pengasuh memeriksa/menangani tambal ban atau perbaikan ringan menggunakan dana cadangan RAB.",
            "Jika perbaikan diperkirakan memakan waktu lebih dari 20 menit, armada lain segera mengevakuasi anak kembali ke asrama secara bertahap (prioritas anak SD Nanay/Suci lebih dahulu) lalu lanjutkan kegiatan Plan B di asrama."
        ]
    },
    {
        id: "sakit",
        illustration: "planSakit",
        tone: "emerald",
        kendala: "Anak Kurang Fit / Petugas Jaga Berhalangan",
        dampak: "Semua Agenda Outing & Penjagaan Asrama",
        ringkas: "Anak kurang fit istirahat di asrama bersama Musyrifah jaga. Prinsip wajib: asrama anti-kosong — bila penjaga berhalangan, bagi 2 kloter singkat atau geser ke asrama.",
        chips: ["Istirahat + P3K", "Asrama Anti-Kosong", "Opsi 2 Kloter"],
        detail: [
            "Anak kurang fit sejak pagi → tidak dipaksakan ikut; istirahat di asrama ditemani Musyrifah/petugas jaga atau kakak SMA secara bergantian dengan pemantauan makan & obat.",
            "Anak mendadak sakit/mabuk di lokasi → Musyrifah berikan P3K di tempat teduh, lalu Pengasuh mengatur pemulangan lebih awal ke asrama atau klinik terdekat.",
            "Jika Petugas/Musyrifah Jaga Asrama berhalangan mendadak → salah satu pengasuh wajib tetap tinggal menjaga asrama, atau kegiatan dibagi menjadi 2 kloter singkat/dialihkan sepenuhnya di asrama."
        ]
    }
];

export const OUTING_SOP_DEFINITION = {
    nomor: "SOP-OUTING/RAY-PUTRI/01/XII/2026",
    ringkas: "Outing Class Syar'i adalah kegiatan edukasi, olahraga sunnah, dan tadabbur di luar asrama bagi anak asuh putri yang sedang giliran stay (3× per gelombang = 9 sesi mingguan) serta seluruh 11 anak pada Rihlah Besar (Minggu, 10 Januari 2027), dilaksanakan oleh Anak-Anak Asuh, Pengasuh Shift (Bpk. Sulistiawan / Bpk. Guntur / Ustadz Zaidun — rotasi 10 hari), dan Musyrifah sesuai Manhaj Salaf dengan armada milik panti (Betor & sepeda motor), bekal dapur asrama (Rp0), dan prinsip asrama tidak pernah kosong.",
    shortRingkas: "9 sesi outing mingguan + 1 Rihlah Besar (Minggu, 10 Jan) bermanhaj Salaf — dipandu Pengasuh Shift (loop 10 hari) & Musyrifah, pakai Betor/motor panti, bekal dapur Rp0, dan asrama tidak pernah kosong."
};

export const OUTING_SOP_PIC = [
    {
        role: "Pengasuh Shift Bertugas",
        jabatan: "Bpk. Sulistiawan (S1) · Bpk. Guntur (S2) · Ustadz Zaidun (S3) — Loop 10 Hari",
        shortTugas: "Cek cuaca 2×, inspeksi Betor/motor & BBM, konfirmasi lokasi H-2, rute/parkir Kisaran, kas RAB, evakuasi & laporan harian.",
        tanggungJawab: [
            "Melakukan Cek Cuaca 2 Tahap (H-1 20.00 WIB & Hari-H 06.00 WIB) dan menetapkan keputusan berangkat atau Plan B bersama Musyrifah.",
            "Memeriksa kelayakan armada panti (Betor & motor: BBM, ban, rem, lampu, rantai, helm SNI, terpal hujan).",
            "Mengurus konfirmasi H-2 lokasi tujuan (Perpustakaan Kisaran & Kolam Renang/Akhwat), pengamanan rute/parkir Kisaran, kas RAB, komando evakuasi, serta mengisi Tabel Laporan Harian."
        ]
    },
    {
        role: "Musyrifah Pendamping Outing",
        jabatan: "PIC Akhwat, Privasi Kolam, Absensi, Barisan & P3K",
        shortTugas: "Cek hijab & anak SD, verifikasi 100% privasi kolam akhwat, headcount 4 titik wajib, kawal toilet berkelompok & tas P3K.",
        tanggungJawab: [
            "Memeriksa kesehatan anak & kerapian gamis/khimar sebelum naik armada serta mendampingi langsung anak SD di bak Betor.",
            "Memverifikasi 100% privasi ruang/Kolam Renang khusus akhwat bebas laki-laki non-mahram sebelum anak turun; segera lapor Pengasuh untuk batal bila tidak syar'i.",
            "Melakukan absensi & hitung ulang (headcount) di 4 titik wajib: berangkat, tiba di lokasi, pindah area, dan sebelum pulang.",
            "Mengawal barisan belakang (sweeper), mendampingi ke toilet/wudhu berkelompok, membawa tas P3K/kantong sampah, serta memandu muroja'ah, resensi 5 poin, dan belanja cerdas."
        ]
    },
    {
        role: "Musyrifah / Petugas Jaga Asrama",
        jabatan: "PIC Penjagaan Tetap Asrama (Anti-Kosong)",
        shortTugas: "Siaga penuh 3–4 jam di asrama, jaga gerbang/telepon darurat, dan dampingi anak yang kurang fit.",
        tanggungJawab: [
            "Tetap berjaga penuh di asrama selama 3–4 jam kegiatan outing sehingga asrama tidak pernah kosong.",
            "Menerima serah-terima daftar rombongan, menjaga gerbang/keamanan bangunan, dan siaga menerima panggilan darurat.",
            "Mendampingi anak yang kurang fit dan beristirahat di asrama (makan, obat, dan pemantauan kondisi)."
        ]
    },
    {
        role: "Anak-Anak Asuh Peserta Outing",
        jabatan: "7–8 Anak Stay / 11 Anak Rihlah Besar (Kakak SMA Membantu Adik SD/SMP)",
        shortTugas: "Hijab syar'i aman dari roda, SD di Betor, helm SNI di motor, tetap di barisan, tanpa HP, tuntaskan target sesi.",
        tanggungJawab: [
            "Mematuhi busana syar'i, mengikat ujung gamis/khimar di kendaraan, memakai helm SNI di motor, dan duduk tertib di bak Betor (wajib bagi anak SD).",
            "Tetap dalam barisan/kelompok, menjaga adab islami & kebersihan lokasi, serta tidak membawa HP.",
            "Kakak SMA membantu mendampingi adik SD/SMP; seluruh peserta menuntaskan target muroja'ah, resensi 5 poin, renang muslimah, atau belanja cerdas."
        ]
    }
];

export const OUTING_SOP_STEPS = [
    {
        tahap: "Tahap 1",
        waktu: "H-2 s.d. H-1",
        judul: "Persiapan, Lokasi & Cek Cuaca 1",
        ringkas: "Konfirmasi lokasi H-2 → cek Betor/motor, BBM, helm, terpal & P3K H-1 sore → Cek Cuaca 20.00 & pastikan Musyrifah Jaga Asrama siap.",
        steps: [
            "H-2 (Pengasuh Shift): Konfirmasi jam operasional Perpustakaan Kisaran atau jaminan slot tertutup khusus wanita di Kolam Renang, Kisaran (terutama 24 Des, 31 Des, dan 5 Jan).",
            "H-1 Sore (Pengasuh & Musyrifah): Cek armada Betor & motor (BBM penuh, ban, rem, lampu, rantai), siapkan helm SNI, terpal Betor, jas hujan, kotak P3K, kantong sampah, daftar absensi, dan uang operasional sesuai RAB.",
            "H-1 Malam 20.00 WIB (Pengasuh, Musyrifah & Anak): Lakukan Cek Cuaca Tahap 1, pastikan Musyrifah Jaga Asrama siap bertugas besok, koordinasikan piket bekal dapur asrama (Rp0), dan ingatkan anak menyiapkan pakaian syar'i, tumbler, serta perlengkapan khusus."
        ]
    },
    {
        tahap: "Tahap 2",
        waktu: "Hari-H · 06.00 – Berangkat",
        judul: "Cek Cuaca 2, Briefing & Serah-Terima",
        ringkas: "Cek Cuaca 06.00 (Berangkat/Plan B) → absensi & muat bekal → ikat gamis/khimar, SD di Betor, helm SNI → serah-terima asrama & doa safar.",
        steps: [
            "Pukul 06.00 WIB (Pengasuh Shift): Lakukan Cek Cuaca Tahap 2 (prakiraan Kisaran 09.00–13.00 WIB) untuk keputusan final BERANGKAT atau AKTIFKAN PLAN B.",
            "Persiapan & Absensi (Musyrifah & Pengasuh): Panggil absensi, cek kesehatan anak (anak kurang fit istirahat di asrama bersama Musyrifah Jaga), muat bekal dapur & galon/tumbler air minum ke Betor.",
            "Cek Keselamatan (Pengasuh, Musyrifah & Anak): Pastikan ujung gamis & khimar anak terikat rapi aman dari rantai/roda; dudukkan anak SD di bak Betor bersama Musyrifah/kakak SMA; pembonceng motor wajib helm SNI dan dilarang bonceng tiga.",
            "Serah-Terima & Berangkat: Serahkan daftar peserta, rute, dan estimasi jam pulang ke Musyrifah Jaga Asrama, baca doa keluar rumah & doa naik kendaraan, lalu berangkat beriringan."
        ]
    },
    {
        tahap: "Tahap 3",
        waktu: "Saat di Lokasi",
        judul: "Pelaksanaan Agenda Syar'i",
        ringkas: "Headcount tiba → jalankan target (Masjid Agung / Perpustakaan 5 resensi / Kolam 100% akhwat / Belanja Cerdas 60 mnt) dalam kawalan Pengasuh & Musyrifah.",
        steps: [
            "Tiba di Lokasi: Musyrifah langsung melakukan headcount kedatangan dan menyusun barisan kelompok sebelum masuk area kegiatan.",
            "Outing Minggu (06.30–10.00): Parkir dekat Masjid Agung/Taman Hutan Kota (jauhi musik CFD), jalan sehat terkawal Musyrifah, sarapan bekal dapur, lalu Dzikir Pagi, Dhuha & Halaqah Muroja'ah di ruang akhwat Masjid Agung.",
            "Outing Literasi (09.00–12.00 — Selasa Gel. 1 & 2, Kamis Gel. 3): Registrasi di Perpustakaan Kisaran; anak membaca 1 buku bermanfaat 45 menit, menulis 5 poin resensi dengan bimbingan Musyrifah, dan presentasi singkat.",
            "Outing Renang (08.30–11.30 — Kamis Gel. 1 & 2, Selasa Gel. 3): Musyrifah memastikan area Kolam Renang 100% tertutup khusus wanita sebelum anak turun; anak memakai baju renang muslimah & pelampung SD; Musyrifah mengawasi aktif dari tepi kolam serta mengawal bilas/ganti pakaian.",
            "Rihlah Besar Paket B (Minggu, 10 Jan · 08.00–14.00): Tiba di pasar/swalayan pukul 08.30 (maks. 60 menit), 3 tim campur SD–SMA didampingi Pengasuh (Ustadz Zaidun) & Musyrifah praktik Belanja Cerdas (Rp25.000/anak), verifikasi belanja, lalu kembali ke asrama untuk Lomba Masak Besar & Walimah Syukur."
        ]
    },
    {
        tahap: "Tahap 4",
        waktu: "Pulang & Evaluasi",
        judul: "Headcount Pulang & Laporan Harian",
        ringkas: "Headcount & kumpulkan sampah → pulang sebelum Dzuhur (menepi jika hujan) → serah-terima asrama, shalat Dzuhur & isi Tabel Laporan Harian.",
        steps: [
            "Sebelum Pulang (Musyrifah & Anak): Lakukan headcount lengkap, cek kelengkapan tumbler/bekal/P3K, kumpulkan semua sampah ke kantong rombongan, dan pastikan kerapian gamis/helm sebelum kendaraan jalan.",
            "Perjalanan Pulang (Pengasuh Shift): Pulang beriringan sebelum Dzuhur (atau pukul 14.00 WIB saat Rihlah Besar). Bila hujan turun di jalan, segera menepi di masjid/teras aman dan pasang terpal Betor.",
            "Tiba di Asrama (Semua): Serah-terima kembali dengan Musyrifah Jaga Asrama; anak merapikan perlengkapan & bersiap shalat Dzuhur; Pengasuh & Musyrifah mencatat evaluasi adab/keselamatan, kas RAB, dan mengisi Tabel Laporan Harian."
        ]
    },
    {
        tahap: "Tahap 5",
        waktu: "Kondisi Darurat",
        judul: "Evakuasi & Aktivasi Plan B",
        ringkas: "Sakit → P3K & evakuasi · Mogok >20 mnt → evakuasi SD dulu · Hujan/tutup/tidak syar'i → langsung alihkan ke Plan B asrama.",
        steps: [
            "Anak Sakit/Mabuk: Musyrifah segera membawa anak ke tempat aman, memberikan P3K, dan berkoordinasi dengan Pengasuh untuk pemulangan/penanganan medis.",
            "Armada Mogok/Ban Bocor (>20 menit): Menepi di tempat aman; Pengasuh & Musyrifah mengevakuasi anak secara bertahap ke asrama dengan prioritas anak SD lebih dahulu.",
            "Hujan/Lokasi Tutup/Tidak Syar'i: Pengasuh mengaktifkan Plan B di asrama (Pagi Qur'ani & Kuis Sirah, Mini Perpustakaan & Kisah Shahabiyah, atau Kelas Tata Boga/Keterampilan Putri) bersama Musyrifah."
        ]
    }
];

function esc(value = "") {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);
}

/**
 * Render illustrated + concise SOP Outing Class HTML while preserving full formal text in expandable blocks.
 * @param {"dark"|"light"} theme
 * @param {string} [query]
 * @returns {{html: string, visibleCount: number}}
 */
export function renderFormalSopHtml(theme = "dark", query = "") {
    const q = String(query || "").trim().toLocaleLowerCase("id");
    const themeCls = theme === "light" ? "is-light" : "is-dark";
    let visibleCount = 0;

    const quickCardsHtml = !q ? `
        <div class="sop-quick-grid ${themeCls}">
            ${SOP_QUICK_SUMMARY.map((card) => `
                <article class="sop-quick-card">
                    <div class="sop-quick-media">${ILLUSTRATIONS[card.icon] || ""}</div>
                    <div class="sop-quick-copy">
                        <span class="sop-bab-badge">${esc(card.badge)}</span>
                        <h4>${esc(card.title)}</h4>
                        <ul>${card.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
                    </div>
                </article>
            `).join("")}
        </div>
    ` : "";

    const chaptersHtml = SOP_CHAPTERS.map((chap, chapIdx) => {
        const matchedPasal = chap.pasal.filter((p) => {
            if (!q) return true;
            const hay = `${chap.bab} ${chap.title} ${p.num} ${p.title} ${p.summary} ${p.keywords} ${p.points.join(" ")}`.toLocaleLowerCase("id");
            return hay.includes(q);
        });
        if (!matchedPasal.length) return "";
        visibleCount += matchedPasal.length;

        return `
            <section class="sop-chapter ${themeCls}">
                <header class="sop-chapter-head has-art">
                    <div class="sop-chapter-art">${ILLUSTRATIONS[chap.illustration] || ""}</div>
                    <div class="sop-chapter-body">
                        <div class="sop-chapter-title-row">
                            <span class="sop-bab-badge">${esc(chap.bab)}</span>
                            <h3>${esc(chap.title)}</h3>
                        </div>
                        <p>${esc(chap.subtitle)}</p>
                        <div class="sop-quick-chips">
                            ${chap.quickPoints.map((pt) => `<span class="sop-quick-chip">✓ ${esc(pt)}</span>`).join("")}
                        </div>
                    </div>
                </header>
                <div class="sop-pasal-list">
                    ${matchedPasal.map((p, idx) => `
                        <article class="sop-pasal-card ${themeCls}">
                            <div class="sop-pasal-summary-box">
                                <span class="${theme === "light" ? "kegiatan-sop-num" : "sop-code"}">${esc(p.code)}</span>
                                <div>
                                    <h4>${esc(p.num)} — ${esc(p.title)}</h4>
                                    <p class="sop-pasal-short"><strong>Intinya:</strong> ${esc(p.summary)}</p>
                                </div>
                            </div>
                            <details class="sop-full-toggle" data-sop-expandable ${(chapIdx === 0 && idx === 0) || q ? "open" : ""}>
                                <summary><span>📖 Baca teks selengkapnya (${p.points.length} butir resmi)</span></summary>
                                <ol class="sop-points">
                                    ${p.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}
                                </ol>
                            </details>
                        </article>
                    `).join("")}
                </div>
            </section>
        `;
    }).join("");

    const metaHtml = `
        <article class="sop-doc-header ${themeCls}">
            <div class="sop-doc-top">
                <div>
                    <span class="sop-doc-no">No. Dokumen: ${esc(SOP_DOC_META.nomor)}</span>
                    <h3>${esc(SOP_DOC_META.judul)}</h3>
                    <p>${esc(SOP_DOC_META.unit)} · Ringkasan Bergambar + Teks Lengkap (Anak-Anak, Pengasuh &amp; Musyrifah)</p>
                </div>
                <div class="sop-doc-actions">
                    <button type="button" class="${theme === "light" ? "btn-secondary" : "button button-quiet"}" data-toggle-all-details="sop">
                        📖 Buka Semua Teks Lengkap
                    </button>
                    <button type="button" class="${theme === "light" ? "btn-primary" : "button button-gold"}" data-print-sop>
                        🖨️ Cetak / PDF SOP
                    </button>
                </div>
            </div>
            <details class="sop-meta-details">
                <summary>ℹ️ Lihat identitas dokumen, tujuan &amp; ruang lingkup lengkap</summary>
                <div class="sop-doc-meta-grid">
                    <div><small>Masa Berlaku</small><b>${esc(SOP_DOC_META.periode)}</b></div>
                    <div><small>Tujuan</small><p>${esc(SOP_DOC_META.tujuan)}</p></div>
                    <div><small>Ruang Lingkup</small><p>${esc(SOP_DOC_META.ruangLingkup)}</p></div>
                </div>
            </details>
        </article>
    `;

    return {
        html: `${metaHtml}${quickCardsHtml}${chaptersHtml}`,
        visibleCount
    };
}

/**
 * Render illustrated + concise Plan B cards while keeping full complete instructions expandable.
 * @param {"dark"|"light"} theme
 * @returns {string}
 */
export function renderPlanBVisualHtml(theme = "dark") {
    const themeCls = theme === "light" ? "is-light" : "is-dark";
    const cardClass = theme === "light" ? "card kegiatan-card mt-20" : "glass-card span-all";

    return `
        <article class="${cardClass} planb-visual-wrap ${themeCls}">
            <div class="planb-head">
                <div>
                    <span class="sop-doc-no">ANTISIPASI CEPAT LAPANGAN · 5 SKENARIO KENDALA</span>
                    <h3>Panduan Visual Plan B (Pengganti Syar'i Saat Kendala)</h3>
                    <p class="${theme === "light" ? "text-muted" : "table-note"}" style="margin-top:4px;">Lihat langkah cepat bergambar dalam sekejap, atau buka teks lengkap untuk rincian tiap sesi.</p>
                </div>
                <button type="button" class="${theme === "light" ? "btn-secondary" : "button button-quiet"}" data-toggle-all-details="planb">
                    📖 Buka Semua Teks Plan B
                </button>
            </div>

            <div class="planb-grid">
                ${PLAN_B_SCENARIOS.map((item, idx) => `
                    <section class="planb-card tone-${item.tone} ${themeCls}">
                        <div class="planb-card-top">
                            <div class="planb-art">${ILLUSTRATIONS[item.illustration] || ""}</div>
                            <div class="planb-title-copy">
                                <span class="planb-num">Skenario 0${idx + 1} · ${esc(item.dampak)}</span>
                                <h4>${esc(item.kendala)}</h4>
                                <p class="planb-short"><strong>Aksi Cepat:</strong> ${esc(item.ringkas)}</p>
                            </div>
                        </div>
                        <div class="planb-chips">
                            ${item.chips.map((ch) => `<span class="planb-chip">${esc(ch)}</span>`).join("")}
                        </div>
                        <details class="sop-full-toggle" data-planb-expandable ${idx === 0 ? "open" : ""}>
                            <summary><span>📖 Lihat teks selengkapnya (${item.detail.length} rincian tindakan)</span></summary>
                            <ul class="planb-full-list">
                                ${item.detail.map((line) => `<li>${esc(line)}</li>`).join("")}
                            </ul>
                        </details>
                    </section>
                `).join("")}
            </div>
        </article>
    `;
}

/**
 * Render Outing Class PIC + Step-by-Step SOP HTML (visual concise + expandable full details).
 * @param {"dark"|"light"} theme
 * @returns {string}
 */
export function renderOutingSopBlocksHtml(theme = "dark") {
    const themeCls = theme === "light" ? "is-light" : "is-dark";
    const cardClass = theme === "light" ? "card kegiatan-card mt-20" : "glass-card span-all";

    return `
        <article class="${cardClass} outing-sop-block ${themeCls}">
            <div class="outing-sop-head" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:10px;">
                <div>
                    <span class="sop-doc-no">${esc(OUTING_SOP_DEFINITION.nomor)} · ANAK-ANAK, PENGASUH &amp; MUSYRIFAH</span>
                    <h3>Definisi &amp; Pembagian Peran (PIC) Outing Class</h3>
                </div>
                <div class="sop-doc-actions">
                    <button type="button" class="${theme === "light" ? "btn-secondary" : "button button-quiet"}" data-toggle-all-details="outing">
                        📖 Buka Semua Detail
                    </button>
                    <button type="button" class="${theme === "light" ? "btn-primary" : "button button-gold"}" data-print-sop>
                        🖨️ Cetak SOP Lengkap (PDF)
                    </button>
                </div>
            </div>
            <div class="outing-def-box">
                <strong>Ringkasnya:</strong> ${esc(OUTING_SOP_DEFINITION.shortRingkas)}
                <details class="sop-inline-more" data-outing-expandable>
                    <summary>Baca definisi operasional selengkapnya</summary>
                    <p style="margin-top:6px;">${esc(OUTING_SOP_DEFINITION.ringkas)}</p>
                </details>
            </div>

            <div class="outing-pic-grid">
                ${OUTING_SOP_PIC.map((pic) => `
                    <section class="outing-pic-card ${themeCls}">
                        <div class="outing-pic-head">
                            <strong>${esc(pic.role)}</strong>
                            <small>${esc(pic.jabatan)}</small>
                        </div>
                        <p class="outing-pic-short">${esc(pic.shortTugas)}</p>
                        <details class="sop-full-toggle" data-outing-expandable>
                            <summary><span>📖 Rincian lengkap (${pic.tanggungJawab.length} tugas)</span></summary>
                            <ul class="outing-pic-list">
                                ${pic.tanggungJawab.map((item) => `<li>${esc(item)}</li>`).join("")}
                            </ul>
                        </details>
                    </section>
                `).join("")}
            </div>
        </article>

        <article class="${cardClass} outing-sop-block ${themeCls}">
            <div class="outing-sop-head">
                <div>
                    <span class="sop-doc-no">PROSEDUR OPERASIONAL BAKU · 5 TAHAP STEP-BY-STEP</span>
                    <h3>Alur Langkah demi Langkah Pelaksanaan Outing Class</h3>
                    <p class="${theme === "light" ? "text-muted" : "table-note"}" style="margin-top:4px;">Pahami alur singkat tiap tahap langsung di kartu, atau klik untuk membaca teks lengkapnya.</p>
                </div>
            </div>
            <div class="outing-steps-grid">
                ${OUTING_SOP_STEPS.map((stage, idx) => `
                    <section class="outing-step-card">
                        <div class="outing-step-top">
                            <span class="outing-step-badge">${esc(stage.tahap)}</span>
                            <small>${esc(stage.waktu)}</small>
                        </div>
                        <h4>${esc(stage.judul)}</h4>
                        <p class="outing-step-short">${esc(stage.ringkas)}</p>
                        <details class="sop-full-toggle" data-outing-expandable ${idx === 0 ? "open" : ""}>
                            <summary><span>📖 Lihat teks selengkapnya (${stage.steps.length} langkah)</span></summary>
                            <ol>
                                ${stage.steps.map((st) => `<li>${esc(st)}</li>`).join("")}
                            </ol>
                        </details>
                    </section>
                `).join("")}
            </div>
        </article>
    `;
}

/**
 * Toggle all expandable full-text blocks inside a section ("sop" | "planb" | "outing").
 * @param {HTMLElement} button
 * @param {ParentNode} root
 */
export function handleToggleAllDetails(button, root = document) {
    const scope = button.dataset.toggleAllDetails;
    if (!scope) return;
    const selector = scope === "sop"
        ? "[data-sop-expandable]"
        : scope === "planb"
            ? "[data-planb-expandable]"
            : "[data-outing-expandable]";
    const items = [...root.querySelectorAll(selector)];
    if (!items.length) return;
    const shouldOpen = items.some((el) => !el.open);
    items.forEach((el) => { el.open = shouldOpen; });
    button.textContent = shouldOpen
        ? (scope === "planb" ? "➖ Ringkas Semua Plan B" : "➖ Ringkas Semua Teks")
        : (scope === "planb" ? "📖 Buka Semua Teks Plan B" : "📖 Buka Semua Teks Lengkap");
}

/**
 * Build printable A4 official Outing Class SOP document HTML (Bab/Pasal + PIC + Step-by-Step + Plan B).
 * @param {object} contacts
 * @returns {string}
 */
export function buildPrintableSopHtml(contacts = {}) {
    const namaYayasan = contacts.nama_yayasan || "Yayasan Markaz Yatim Duafa Qurani";
    const alamat = contacts.alamat || "Kisaran, Kab. Asahan, Sumatera Utara";
    const telepon = contacts.telepon || "";
    const pengasuh = contacts.nama_pengasuh || "Bpk. Sulistiawan / Bpk. Guntur / Ust. Zaidun";
    const ketua = contacts.nama_ketua || "(__________________________)";

    return `
        <div class="sop-print-doc">
            <header class="sop-print-kop">
                <strong>${esc(namaYayasan)}</strong>
                <span>${esc(SOP_DOC_META.unit)} · ${esc(alamat)}${telepon ? ` · ${esc(telepon)}` : ""}</span>
            </header>
            <h1>${esc(SOP_DOC_META.judul).toUpperCase()}</h1>
            <p class="sop-print-sub">Nomor: ${esc(SOP_DOC_META.nomor)} · Periode: ${esc(SOP_DOC_META.periode)}</p>
            <div class="sop-print-meta">
                <p><b>Definisi:</b> ${esc(OUTING_SOP_DEFINITION.ringkas)}</p>
                <p><b>Tujuan:</b> ${esc(SOP_DOC_META.tujuan)}</p>
                <p><b>Ruang Lingkup:</b> ${esc(SOP_DOC_META.ruangLingkup)}</p>
            </div>

            <section class="sop-print-bab">
                <h2>PEMBAGIAN PERAN (PIC) OUTING CLASS</h2>
                <table class="sop-print-table">
                    <thead><tr><th>Peran / PIC</th><th>Posisi</th><th>Tugas &amp; Tanggung Jawab</th></tr></thead>
                    <tbody>
                        ${OUTING_SOP_PIC.map((pic) => `
                            <tr>
                                <td><b>${esc(pic.role)}</b></td>
                                <td>${esc(pic.jabatan)}</td>
                                <td><ul>${pic.tanggungJawab.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </section>

            <section class="sop-print-bab">
                <h2>PROSEDUR LANGKAH DEMI LANGKAH (STEP-BY-STEP)</h2>
                ${OUTING_SOP_STEPS.map((st) => `
                    <div class="sop-print-pasal">
                        <strong>${esc(st.tahap)} (${esc(st.waktu)}) — ${esc(st.judul)}</strong>
                        <ol>${st.steps.map((item) => `<li>${esc(item)}</li>`).join("")}</ol>
                    </div>
                `).join("")}
            </section>

            ${SOP_CHAPTERS.map((chap) => `
                <section class="sop-print-bab">
                    <h2>${esc(chap.bab)} — ${esc(chap.title)}</h2>
                    ${chap.pasal.map((p) => `
                        <div class="sop-print-pasal">
                            <strong>${esc(p.num)}: ${esc(p.title)}</strong>
                            <ol>${p.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ol>
                        </div>
                    `).join("")}
                </section>
            `).join("")}

            <section class="sop-print-bab">
                <h2>MATRIKS PLAN B (PENGGANTI SYAR'I SAAT KENDALA)</h2>
                <table class="sop-print-table">
                    <thead><tr><th>Kendala</th><th>Terdampak</th><th>Tindakan Lengkap</th></tr></thead>
                    <tbody>
                        ${PLAN_B_SCENARIOS.map((sc) => `
                            <tr>
                                <td><b>${esc(sc.kendala)}</b></td>
                                <td>${esc(sc.dampak)}</td>
                                <td><ul>${sc.detail.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </section>

            <footer class="sop-print-sign">
                <div><span>Mengetahui,<br>Kepala RAY Putri Abu Darda</span><i></i><b>${esc(ketua)}</b></div>
                <div><span>Perwakilan<br>Musyrifah</span><i></i><b>(__________________________)</b></div>
                <div><span>Kisaran, Desember 2026<br>Tim Pengasuh Shift (Loop 10 Hari)</span><i></i><b>${esc(pengasuh)}</b></div>
            </footer>
        </div>
    `;
}

/**
 * Open a dedicated print dialog for the official Outing Class SOP document.
 * @param {object} contacts
 */
export function printOfficialSop(contacts = {}) {
    const win = window.open("", "_blank", "width=920,height=1020");
    if (!win) {
        window.print();
        return;
    }
    const body = buildPrintableSopHtml(contacts);
    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>${esc(SOP_DOC_META.judul)} — ${esc(SOP_DOC_META.unit)}</title>
<style>
  @page { size: A4 portrait; margin: 13mm 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 9.5pt; line-height: 1.42; margin: 0; }
  .sop-print-kop { text-align: center; border-bottom: 2px solid #0b3b30; padding-bottom: 7px; margin-bottom: 10px; }
  .sop-print-kop strong { display: block; font-size: 12.5pt; color: #0b3b30; text-transform: uppercase; }
  .sop-print-kop span { display: block; font-size: 8.5pt; color: #374151; margin-top: 2px; }
  h1 { text-align: center; font-size: 12.5pt; margin: 5px 0 2px; letter-spacing: .04em; }
  .sop-print-sub { text-align: center; font-size: 8.8pt; color: #4b5563; margin: 0 0 10px; }
  .sop-print-meta { border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px 10px; border-radius: 6px; margin-bottom: 11px; }
  .sop-print-meta p { margin: 3px 0; font-size: 9pt; }
  .sop-print-bab { margin-bottom: 10px; }
  .sop-print-bab h2 { font-size: 10pt; background: #ecfdf5; border-left: 4px solid #047857; padding: 4px 8px; margin: 0 0 6px; color: #064e3b; break-after: avoid; }
  .sop-print-pasal { margin: 0 0 7px 4px; break-inside: avoid; }
  .sop-print-pasal strong { display: block; font-size: 9.3pt; margin-bottom: 2px; }
  .sop-print-pasal ol { margin: 2px 0 0; padding-left: 18px; }
  .sop-print-pasal li { margin: 2px 0; }
  .sop-print-table { width: 100%; border-collapse: collapse; font-size: 8.7pt; margin-bottom: 8px; }
  .sop-print-table th, .sop-print-table td { border: 1px solid #cbd5e1; padding: 5px 7px; vertical-align: top; text-align: left; }
  .sop-print-table th { background: #f1f5f9; color: #0f172a; }
  .sop-print-table ul { margin: 0; padding-left: 15px; }
  .sop-print-table li { margin: 1.5px 0; }
  .sop-print-sign { display: flex; justify-content: space-between; gap: 14px; margin-top: 20px; text-align: center; break-inside: avoid; font-size: 9pt; }
  .sop-print-sign div { width: 32%; }
  .sop-print-sign i { display: block; height: 46px; }
</style>
</head>
<body>${body}</body>
</html>`);
    win.document.close();
    win.focus();
    win.setTimeout(() => { win.print(); }, 250);
}
