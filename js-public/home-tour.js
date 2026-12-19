
    /* ============================================================
       1. DATA REPOSITORY FOR ALL 10 CHAPTERS
       ============================================================ */
    const CHAPTERS = [
      { id: 0, short: 'Depan', title: 'Halaman Depan Rumah' },
      { id: 1, short: 'Profil', title: 'Masuk Rumah & Papan Profil RAY' },
      { id: 2, short: 'Legalitas', title: 'Galeri Legalitas (Dinding Kiri)' },
      { id: 3, short: 'Kegiatan', title: 'Galeri Kegiatan (Dinding Kanan)' },
      { id: 4, short: 'Transparansi', title: 'Ringkasan Transparansi Yayasan' },
      { id: 5, short: 'Laporan', title: 'Laporan Transparansi' },
      { id: 6, short: 'Program', title: 'Program Yayasan' },
      { id: 7, short: 'Inventaris', title: 'Daftar Inventaris Asrama' },
      { id: 8, short: 'Unit Usaha', title: 'Informasi Unit Usaha' },
      { id: 9, short: 'Kontak', title: 'Samping Rumah: Kotak Surat 3D' }
    ];

    let LEGALITAS_DOCS = [];

    let KEGIATAN_ITEMS = [];

    let ALLOCATION_ITEMS = [];

    let PENYALURAN_LIST = [];

    let CAMPAIGN_STANDS = [];

    const DATA_UNAVAILABLE = 'Data belum tersedia';
    const HOME_COLORS = ['#16a34a', '#0284c7', '#eab308', '#7c3aed'];

    function cleanText(value, fallback = DATA_UNAVAILABLE) {
      if (typeof value === 'number' && Number.isFinite(value)) return String(value);
      return typeof value === 'string' && value.trim() ? value.trim() : fallback;
    }

    function escapeHTML(value) {
      return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]);
    }

    function formatIDR(value) {
      if (value === null || value === undefined || value === '') return DATA_UNAVAILABLE;
      const amount = Number(value);
      return Number.isFinite(amount)
        ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount)
        : DATA_UNAVAILABLE;
    }

    function validHttpsUrl(value) {
      try {
        const url = new URL(value);
        return url.protocol === 'https:' ? url.href : '';
      } catch {
        return '';
      }
    }

    function validImageUrl(value) {
      return typeof value === 'string'
        && /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(value)
        ? value
        : '';
    }

    function whatsappUrl(phone, message) {
      let digits = String(phone || '').replace(/\D/g, '');
      if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
      if (!digits || digits.length < 9) return '';
      return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    }

    function getBusinessEntries() {
      const entries = window.homepageContent?.unitUsaha;
      if (Array.isArray(entries) && entries.length) return entries;
      const website = window.homepageContent?.website || {};
      if (!cleanText(website.unit_usaha_nama, '')) return [];
      return [{
        nama: website.unit_usaha_nama,
        deskripsi: website.unit_usaha_deskripsi,
        url: website.unit_usaha_url,
        telepon: website.unit_usaha_telepon
      }];
    }

    function fillFour(items, placeholder) {
      const result = items.slice(0, 4);
      while (result.length < 4) result.push({ ...placeholder, id: `empty-${result.length}`, noData: true });
      return result;
    }

    function applyHomepageData(data) {
      const website = data.website || {};
      const profile = data.profile || {};
      const board = data.pengurus || [];
      const name = cleanText(website.nama_yayasan);
      const settings = { ...website, nama_yayasan: name };

      document.querySelectorAll('[data-home-setting]').forEach((element) => {
        element.textContent = cleanText(settings[element.dataset.homeSetting]);
      });
      document.title = `${name} - Tur Rumah 3D Interaktif`;
      const description = document.querySelector('meta[name="description"]');
      if (description) description.content = cleanText(website.deskripsi_beranda, `Jelajahi tur interaktif ${name}.`);

      LEGALITAS_DOCS = fillFour((data.legalitas || []).map((item, index) => ({
        id: item.id,
        title: cleanText(item.nama),
        badge: cleanText(item.nama),
        number: cleanText(item.keterangan),
        issuer: DATA_UNAVAILABLE,
        status: DATA_UNAVAILABLE,
        desc: '',
        imageUrl: validImageUrl(item.image_url),
        accent: HOME_COLORS[index % HOME_COLORS.length]
      })), {
        title: 'Data legalitas belum tersedia',
        badge: 'Belum tersedia',
        number: DATA_UNAVAILABLE,
        issuer: DATA_UNAVAILABLE,
        status: DATA_UNAVAILABLE,
        desc: '',
        accent: HOME_COLORS[0]
      });

      KEGIATAN_ITEMS = fillFour((data.program || []).map((item, index) => ({
        id: item.id,
        tag: cleanText(item.kategori, 'Program'),
        title: cleanText(item.nama),
        schedule: DATA_UNAVAILABLE,
        mentor: DATA_UNAVAILABLE,
        colors: [HOME_COLORS[index % HOME_COLORS.length], '#10b981', '#fde047'],
        desc: cleanText(item.deskripsi),
        imageUrl: validImageUrl(item.image_url)
      })), {
        tag: 'Program',
        title: 'Program belum tersedia',
        schedule: DATA_UNAVAILABLE,
        mentor: DATA_UNAVAILABLE,
        colors: [HOME_COLORS[0], '#10b981', '#fde047'],
        desc: DATA_UNAVAILABLE
      });

      const reports = data.reports || [];
      ALLOCATION_ITEMS = fillFour(reports.map((item, index) => ({
        id: item.id,
        title: cleanText(item.periode),
        percent: null,
        color: HOME_COLORS[index % HOME_COLORS.length],
        hex: Number.parseInt(HOME_COLORS[index % HOME_COLORS.length].slice(1), 16),
        desc: cleanText(item.keterangan),
        received: formatIDR(item.penerimaan),
        amount: formatIDR(item.penyaluran),
        items: []
      })), {
        title: 'Laporan transparansi belum tersedia',
        percent: null,
        color: HOME_COLORS[0],
        hex: Number.parseInt(HOME_COLORS[0].slice(1), 16),
        desc: DATA_UNAVAILABLE,
        received: DATA_UNAVAILABLE,
        amount: DATA_UNAVAILABLE,
        items: []
      });

      PENYALURAN_LIST = reports.slice(0, 4).map((item) => ({
        cat: 'laporan',
        badge: 'Laporan transparansi',
        title: cleanText(item.periode),
        date: cleanText(item.periode),
        recipients: '',
        amount: formatIDR(item.penyaluran),
        detail: cleanText(item.keterangan)
      }));

      CAMPAIGN_STANDS = fillFour((data.program || []).map((item, index) => ({
        id: item.id,
        title: cleanText(item.nama),
        subtitle: cleanText(item.deskripsi),
        pct: null,
        colorTop: HOME_COLORS[index % HOME_COLORS.length],
        colorAccent: ['#7ee82a', '#38bdf8', '#facc15', '#a78bfa'][index % HOME_COLORS.length]
      })), {
        title: 'Program belum tersedia',
        subtitle: DATA_UNAVAILABLE,
        pct: null,
        colorTop: HOME_COLORS[0],
        colorAccent: '#7ee82a'
      });

      window.homepageContent = {
        website: settings,
        publicStats: data.publicStats || {},
        profile,
        pengurus: board,
        unitUsaha: data.unitUsaha || [],
        programs: data.program || [],
        reports,
        loadErrors: data.loadErrors || {}
      };
    }

    /* ============================================================
       2. CRISP PROCEDURAL 2D CANVAS TEXTURE FACTORY (1024px)
       ============================================================ */
    let maxAniso = 4;

    function makeTexture(canvas) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.anisotropy = maxAniso;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function createSoftGlowTex() {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,250,200,0.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    }

    /**
     * Spanduk Teras Depan (Meniru gaya spanduk biru-kuning-putih pada foto asli)
     */
    function createFrontBannerTexture() {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 460;
      const ctx = c.getContext('2d');
      const { website = {} } = window.homepageContent || {};

      // White & warm yellow base
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 1024, 460);

      // Left royal-blue swoosh graphic (matching photo banner)
      const blueGrad = ctx.createLinearGradient(0, 0, 360, 460);
      blueGrad.addColorStop(0, '#1e3a8a');
      blueGrad.addColorStop(0.6, '#2563eb');
      blueGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = blueGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(340, 0);
      ctx.quadraticCurveTo(250, 230, 330, 460);
      ctx.lineTo(0, 460);
      ctx.closePath();
      ctx.fill();

      // Golden yellow wavy accent stripe
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(315, 0);
      ctx.lineTo(1024, 0);
      ctx.lineTo(1024, 155);
      ctx.quadraticCurveTo(660, 185, 295, 145);
      ctx.closePath();
      ctx.fill();

      // Bottom blue contact strip
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, 405, 1024, 55);

      // Foundation Logo Emblem on Left Blue Area
      ctx.save();
      ctx.translate(145, 175);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(44, -4);
      ctx.lineTo(32, -4);
      ctx.lineTo(32, 34);
      ctx.lineTo(-32, 34);
      ctx.lineTo(-32, -4);
      ctx.lineTo(-44, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, 4, 20, 30);
      ctx.restore();

      ctx.fillStyle = '#fef08a';
      ctx.font = '800 22px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cleanText(website.nama_yayasan).slice(0, 20).toUpperCase(), 145, 290);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px Plus Jakarta Sans, sans-serif';
      ctx.fillText('INFORMASI YAYASAN', 145, 320);

      // Main Title inside Yellow Header
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 40px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cleanText(website.tagline).toUpperCase(), 665, 68, 640);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = '800 31px Outfit, sans-serif';
      ctx.fillText(cleanText(website.nama_yayasan).toUpperCase(), 665, 118, 640);

      // Short Program List Box in White-Blue Center
      const progs = (window.homepageContent?.programs || []).slice(0, 4)
        .map((program) => cleanText(program.nama));
      if (!progs.length) progs.push(DATA_UNAVAILABLE);
      ctx.textAlign = 'left';
      progs.forEach((p, idx) => {
        const y = 212 + idx * 45;
        ctx.fillStyle = '#1e40af';
        ctx.beginPath();
        ctx.roundRect(355, y - 24, 620, 34, 8);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(377, y - 7, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 20px Plus Jakarta Sans, sans-serif';
        ctx.fillText(p, 396, y);
      });

      // Bottom Strip Address
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${cleanText(website.alamat)}  •  Klik Spanduk untuk Info`, 512, 440, 980);

      // Subtle border
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 1018, 454);

      return makeTexture(c);
    }

    /**
     * PVC ceiling panels with narrow, continuous seams.
     */
    function createCeilingPanelTexture() {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f5f5f4';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i <= 512; i += 48) {
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(i, 0, 2, 512);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(i + 2, 0, 2, 512);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 512; i += 256) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
      }
      const tex = makeTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(6, 2);
      return tex;
    }

    /**
     * Lantai keramik krem rapi (#DFC8A6)
     */
    function createTileTexture(baseHex = '#dfc8a6', lineHex = '#cbb18b', repX = 12, repY = 4) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = lineHex;
      ctx.lineWidth = 3;
      for (let i = 0; i <= 512; i += 128) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
      }
      const tex = makeTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repX, repY);
      return tex;
    }

    function createCloudCeramicTexture() {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');
      const tileSize = 128;

      for (let y = 0; y < 512; y += tileSize) {
        for (let x = 0; x < 512; x += tileSize) {
          ctx.fillStyle = '#d7eaf4';
          ctx.fillRect(x, y, tileSize, tileSize);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 2, y + 2, tileSize - 4, tileSize - 4);
          ctx.clip();

          const offset = ((x / tileSize + y / tileSize) % 2) * 9;
          const cloud = ctx.createRadialGradient(x + 58 + offset, y + 61, 8, x + 64, y + 64, 58);
          cloud.addColorStop(0, 'rgba(255,255,255,0.98)');
          cloud.addColorStop(0.55, 'rgba(190,222,239,0.94)');
          cloud.addColorStop(1, 'rgba(190,222,239,0)');
          ctx.fillStyle = cloud;
          ctx.fillRect(x, y, tileSize, tileSize);

          ctx.fillStyle = 'rgba(145, 198, 223, 0.76)';
          ctx.beginPath();
          ctx.arc(x + 42 + offset, y + 76, 15, 0, Math.PI * 2);
          ctx.arc(x + 61 + offset, y + 64, 21, 0, Math.PI * 2);
          ctx.arc(x + 83 + offset, y + 76, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.strokeStyle = '#a9c8d9';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
        }
      }

      const tex = makeTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(10, 10);
      return tex;
    }

    /**
     * Bab 02: Papan Profil 3D di Ruang Tamu (1024x768)
     */
    function paintProfileBoardCanvas(canvas) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const { website = {}, publicStats = {}, profile = {}, pengurus = [] } = window.homepageContent || {};
      const stats = [
        { num: cleanText(publicStats.anakAsuh, '-'), lbl: 'Anak Asuh', bg: '#dcfce7', tc: '#166534' },
        { num: cleanText(publicStats.asramaBinaan, '-'), lbl: 'Asrama Binaan', bg: '#fef9c3', tc: '#854d0e' },
        { num: cleanText(publicStats.donaturAktif, '-'), lbl: 'Donatur Aktif', bg: '#e0f2fe', tc: '#075985' }
      ];

      // Clean warm ivory board background
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(0, 0, w, h);

      // Top emerald-lime header bar
      const hg = ctx.createLinearGradient(0, 0, w, 0);
      hg.addColorStop(0, '#065f46');
      hg.addColorStop(0.7, '#15803d');
      hg.addColorStop(1, '#65a30d');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, w, 138);

      ctx.fillStyle = '#fef08a';
      ctx.font = '700 22px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PROFIL RESMI YAYASAN', 44, 48);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 38px Outfit, sans-serif';
      ctx.fillText(cleanText(website.nama_yayasan), 44, 102, 900);

      // Yellow accent strip
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 138, w, 10);

      // Summary paragraph
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 24px Plus Jakarta Sans, sans-serif';
      ctx.fillText(cleanText(profile.sejarah), 44, 200, 900);
      ctx.fillText(cleanText(profile.visi), 44, 236, 900);

      // Address & Leadership Cards
      ctx.fillStyle = '#f0fdf4';
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(44, 266, 936, 118, 16); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#166534';
      ctx.font = '800 22px Outfit, sans-serif';
      ctx.fillText('ALAMAT & PENGURUS INTI', 70, 302);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 21px Plus Jakarta Sans, sans-serif';
      ctx.fillText(cleanText(website.alamat), 70, 336, 890);
      ctx.fillStyle = '#0369a1';
      ctx.font = '700 21px Plus Jakarta Sans, sans-serif';
      ctx.fillText(pengurus.slice(0, 3).map((person) => cleanText(person.nama)).join(' • ') || DATA_UNAVAILABLE, 70, 368, 890);

      stats.forEach((s, i) => {
        const bx = 44 + i * 320;
        ctx.fillStyle = s.bg;
        ctx.beginPath(); ctx.roundRect(bx, 412, 296, 130, 18); ctx.fill();
        ctx.fillStyle = s.tc;
        ctx.textAlign = 'center';
        ctx.font = '800 48px Outfit, sans-serif';
        ctx.fillText(s.num, bx + 148, 476);
        ctx.font = '700 21px Plus Jakarta Sans, sans-serif';
        ctx.fillText(s.lbl, bx + 148, 518);
      });

      // Governance Pills
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '700 20px Plus Jakarta Sans, sans-serif';
      ctx.fillText(`Misi: ${cleanText(profile.misi)}`, 44, 594, 930);

      // Interactive CTA Footer
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(44, 622, 936, 56, 14); ctx.fill();
      ctx.fillStyle = '#bef264';
      ctx.textAlign = 'center';
      ctx.font = '800 23px Outfit, sans-serif';
      ctx.fillText('KLIK PAPAN PROFIL INI UNTUK STRUKTUR & DETAIL LENGKAP', w / 2, 658);
    }

    /**
     * Bab 03: Sertifikat Legalitas Resmi (1024x768)
     */
    function paintCertificateCanvas(canvas, doc) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;

      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#fffdf5');
      bg.addColorStop(1, '#f4ebd0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = w * 0.02;
      ctx.strokeRect(w * 0.04, h * 0.05, w * 0.92, h * 0.9);

      ctx.strokeStyle = doc.accent || '#d97706';
      ctx.lineWidth = w * 0.006;
      ctx.strokeRect(w * 0.068, h * 0.085, w * 0.864, h * 0.83);

      // Seal Emblem
      ctx.fillStyle = '#065f46';
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.2, h * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      ctx.font = `800 ${Math.round(h * 0.045)}px Outfit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('DATA', w / 2, h * 0.215);

      ctx.fillStyle = '#065f46';
      ctx.font = `700 ${Math.round(h * 0.036)}px Plus Jakarta Sans, sans-serif`;
      ctx.fillText('INFORMASI LEGALITAS', w / 2, h * 0.33);

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round(h * 0.06)}px Outfit, sans-serif`;
      ctx.fillText(doc.title.toUpperCase(), w / 2, h * 0.43);

      ctx.strokeStyle = doc.accent || '#d97706';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.48); ctx.lineTo(w * 0.8, h * 0.48); ctx.stroke();

      ctx.fillStyle = '#15803d';
      ctx.font = `800 ${Math.round(h * 0.042)}px Outfit, sans-serif`;
      ctx.fillText(cleanText(window.homepageContent?.website?.nama_yayasan).toUpperCase(), w / 2, h * 0.56);

      ctx.fillStyle = '#1e293b';
      ctx.font = `700 ${Math.round(h * 0.038)}px Plus Jakarta Sans, sans-serif`;
      ctx.fillText(`Nomor: ${doc.number}`, w / 2, h * 0.635);

      ctx.fillStyle = '#475569';
      ctx.font = `600 ${Math.round(h * 0.032)}px Plus Jakarta Sans, sans-serif`;
      ctx.fillText(doc.issuer, w / 2, h * 0.70);

      // Decorative seal, not a document verification mark.
      ctx.save();
      ctx.translate(w * 0.78, h * 0.8);
      ctx.fillStyle = '#eab308';
      ctx.beginPath(); ctx.arc(0, 0, h * 0.078, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(0, 0, h * 0.06, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#064e3b';
      ctx.font = `800 ${Math.round(h * 0.032)}px Outfit, sans-serif`;
      ctx.fillText('INFO', 0, h * 0.012);
      ctx.restore();

      // Signature bottom left
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(w * 0.16, h * 0.83); ctx.lineTo(w * 0.45, h * 0.83); ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.font = `700 ${Math.round(h * 0.028)}px Plus Jakarta Sans, sans-serif`;
      ctx.fillText('Informasi dari basis data yayasan', w * 0.305, h * 0.875);
    }

    /**
     * Bab 04: Bingkai Foto Kegiatan Santri (1024x768)
     */
    function paintActivityCanvas(canvas, item, idx) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const [c0, c1, c2] = item.colors;

      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, c0);
      g.addColorStop(0.65, c1);
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Warm daylight sun halo
      const halo = ctx.createRadialGradient(w * 0.5, h * 0.32, 12, w * 0.5, h * 0.32, w * 0.42);
      halo.addColorStop(0, 'rgba(255,255,220,0.45)');
      halo.addColorStop(1, 'rgba(255,255,220,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      if (idx === 0) {
        // Tahfidz: Open Mushaf & Halaqah Circle
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.52);
        ctx.quadraticCurveTo(w * 0.38, h * 0.44, w * 0.28, h * 0.50);
        ctx.lineTo(w * 0.31, h * 0.66);
        ctx.quadraticCurveTo(w * 0.42, h * 0.61, w * 0.5, h * 0.67);
        ctx.quadraticCurveTo(w * 0.58, h * 0.61, w * 0.69, h * 0.66);
        ctx.lineTo(w * 0.72, h * 0.50);
        ctx.quadraticCurveTo(w * 0.62, h * 0.44, w * 0.5, h * 0.52);
        ctx.fill();

        [-0.22, 0, 0.22].forEach((ox) => {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath(); ctx.arc(w * (0.5 + ox), h * 0.34, h * 0.058, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(w * (0.5 + ox) - h * 0.048, h * 0.26, h * 0.096, h * 0.036);
        });
      } else if (idx === 1) {
        // Pendidikan Formal: Classroom Board & Books
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(w * 0.16, h * 0.14, w * 0.68, h * 0.46);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 8;
        ctx.strokeRect(w * 0.16, h * 0.14, w * 0.68, h * 0.46);
        ctx.fillStyle = '#fef08a';
        ctx.font = `800 ${Math.round(h * 0.08)}px Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('A+  BELAJAR CERDAS', w * 0.5, h * 0.37);
        ctx.fillStyle = '#bae6fd';
        ctx.font = `700 ${Math.round(h * 0.045)}px Plus Jakarta Sans, sans-serif`;
        ctx.fillText('SD • SMP • SMA • BIMBEL SORE', w * 0.5, h * 0.48);
      } else if (idx === 2) {
        // Ekstrakurikuler & Olahraga
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(w * 0.78, h * 0.22, h * 0.09, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(0, h * 0.72);
        ctx.quadraticCurveTo(w * 0.35, h * 0.52, w * 0.65, h * 0.66);
        ctx.quadraticCurveTo(w * 0.85, h * 0.55, w, h * 0.64);
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();

        [0.32, 0.5, 0.68].forEach((px, k) => {
          ctx.fillStyle = k === 1 ? '#fef08a' : '#ffffff';
          ctx.beginPath(); ctx.arc(w * px, h * 0.42, h * 0.05, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = k === 1 ? '#fef08a' : '#ffffff';
          ctx.lineWidth = 9; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(w * px, h * 0.48); ctx.lineTo(w * px, h * 0.65);
          ctx.moveTo(w * px - 32, h * 0.45); ctx.lineTo(w * px, h * 0.54); ctx.lineTo(w * px + 32, h * 0.45);
          ctx.stroke();
        });
      } else {
        // Kemandirian Asrama: Warm Home Dining & Teamwork
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(w * 0.2, h * 0.48, w * 0.6, h * 0.14);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(w * 0.18, h * 0.46, w * 0.64, h * 0.04);
        [0.3, 0.5, 0.7].forEach((px) => {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(w * px, h * 0.36, h * 0.055, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#fef08a';
        ctx.font = `800 ${Math.round(h * 0.07)}px Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('MANDIRI & BERSAMA', w * 0.5, h * 0.24);
      }

      // Crisp Caption Bar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(0, h * 0.74, w, h * 0.26);
      ctx.fillStyle = c2;
      ctx.textAlign = 'left';
      ctx.font = `800 ${Math.round(h * 0.036)}px Plus Jakarta Sans, sans-serif`;
      ctx.fillText(item.tag.toUpperCase(), w * 0.055, h * 0.835);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(h * 0.054)}px Outfit, sans-serif`;
      ctx.fillText(item.title, w * 0.055, h * 0.925);
    }

    /**
     * Bab 05: Label Persentase 3D Menempel Di Atas Setiap Maket Diorama
     */
    function createDioramaLabelTexture(item) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(8, 8, 496, 240, 28); ctx.fill();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.fillStyle = item.color;
      ctx.font = '800 88px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.percent === null ? 'DATA' : `${item.percent}%`, 256, 118);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 32px Plus Jakarta Sans, sans-serif';
      ctx.fillText(item.title, 256, 174);

      ctx.fillStyle = '#bef264';
      ctx.font = '700 20px Plus Jakarta Sans, sans-serif';
      ctx.fillText('Klik untuk detail', 256, 218);

      return makeTexture(c);
    }

    /**
     * Bab 06: Papan Mading LED 3D Penyaluran Terbaru (1024x560)
     */
    function createLedBoardTexture() {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 560;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#0b1726';
      ctx.fillRect(0, 0, 1024, 560);

      // Glowing Top Bar
      const barG = ctx.createLinearGradient(0, 0, 1024, 0);
      barG.addColorStop(0, '#047857');
      barG.addColorStop(1, '#0284c7');
      ctx.fillStyle = barG;
      ctx.fillRect(0, 0, 1024, 92);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 34px Outfit, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('LAPORAN TRANSPARANSI', 36, 56);

      ctx.fillStyle = '#bef264';
      ctx.font = '700 21px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('KLIK LAYAR UNTUK DETAIL', 988, 54);

      // 4 Report Cards directly painted on the 3D LED Screen
      const cardColors = ['#10b981', '#38bdf8', '#facc15', '#a78bfa'];
      if (!PENYALURAN_LIST.length) {
        ctx.fillStyle = '#cbd5e1';
        ctx.textAlign = 'center';
        ctx.font = '700 28px Plus Jakarta Sans, sans-serif';
        ctx.fillText(DATA_UNAVAILABLE, 512, 320);
      }
      PENYALURAN_LIST.forEach((p, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 32 + col * 490;
        const y = 118 + row * 206;

        ctx.fillStyle = '#152538';
        ctx.beginPath(); ctx.roundRect(x, y, 470, 184, 18); ctx.fill();
        ctx.strokeStyle = cardColors[idx];
        ctx.lineWidth = 4;
        ctx.stroke();

        // Badge
        ctx.fillStyle = cardColors[idx];
        ctx.beginPath(); ctx.roundRect(x + 20, y + 18, 180, 32, 8); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.font = '800 17px Plus Jakarta Sans, sans-serif';
        ctx.fillText(p.badge.toUpperCase(), x + 110, y + 40);

        // Date
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        ctx.font = '600 18px Plus Jakarta Sans, sans-serif';
        ctx.fillText(p.date, x + 448, y + 40);

        // Title
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = '800 28px Outfit, sans-serif';
        ctx.fillText(p.title, x + 20, y + 92);

        // Recipients
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 19px Plus Jakarta Sans, sans-serif';
        ctx.fillText(p.detail, x + 20, y + 126, 430);

        // Amount & Verified
        ctx.fillStyle = '#fde047';
        ctx.font = '800 24px Outfit, sans-serif';
        ctx.fillText(p.amount, x + 20, y + 164);

        ctx.fillStyle = '#4ade80';
        ctx.textAlign = 'right';
        ctx.font = '700 18px Plus Jakarta Sans, sans-serif';
        ctx.fillText('Penyaluran', x + 448, y + 162);
      });

      return makeTexture(c);
    }

    /**
     * Bab 07: Stand Poster Kampanye 3D (640x1024)
     */
    function createCampaignPosterTexture(camp) {
      const c = document.createElement('canvas');
      c.width = 640; c.height = 1024;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 640, 1024);

      // Top colored header
      const hg = ctx.createLinearGradient(0, 0, 640, 380);
      hg.addColorStop(0, camp.colorTop);
      hg.addColorStop(1, '#0f172a');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, 640, 410);

      // Graphic emblem circle
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(320, 160, 96, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = camp.colorAccent;
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.fillStyle = camp.colorAccent;
      ctx.font = '800 72px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PROGRAM', 320, 184);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px Outfit, sans-serif';
      ctx.fillText(camp.title, 320, 320);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 25px Plus Jakarta Sans, sans-serif';
      ctx.fillText(camp.subtitle, 320, 368);

      // Program description; financial targets are not part of the public program schema.
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 24px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(camp.subtitle, 320, 520, 540);

      // Motivational Note
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'center';
      ctx.font = '600 24px Plus Jakarta Sans, sans-serif';
      ctx.fillText('Informasi program dari yayasan', 320, 650);

      // Big Bright CTA Button on Poster
      ctx.fillStyle = camp.colorAccent;
      ctx.beginPath(); ctx.roundRect(56, 806, 528, 108, 24); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 34px Outfit, sans-serif';
      ctx.fillText('KLIK UNTUK DONASI', 320, 872);

      // Border
      ctx.strokeStyle = camp.colorTop;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 630, 1014);

      return makeTexture(c);
    }

    /**
     * Bab 08: Papan Nama & Promo Laundry QU (1024x320)
     */
    function createLaundrySignTexture(isPromo = false) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 320;
      const ctx = c.getContext('2d');
      const { website = {} } = window.homepageContent || {};
      const business = getBusinessEntries()[0] || {};
      const businessName = cleanText(business.nama || website.unit_usaha_nama);
      const businessDescription = cleanText(business.deskripsi || website.unit_usaha_deskripsi);

      if (!isPromo) {
        const g = ctx.createLinearGradient(0, 0, 1024, 320);
        g.addColorStop(0, '#0369a1');
        g.addColorStop(0.6, '#0284c7');
        g.addColorStop(1, '#15803d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1024, 320);
        ctx.strokeStyle = '#7ee82a';
        ctx.lineWidth = 12;
        ctx.strokeRect(10, 10, 1004, 300);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 96px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(businessName.toUpperCase(), 512, 148, 900);

        ctx.fillStyle = '#fef08a';
        ctx.font = '800 34px Plus Jakarta Sans, sans-serif';
        ctx.fillText(businessDescription, 512, 222, 900);

        ctx.fillStyle = '#e0f2fe';
        ctx.font = '700 24px Plus Jakarta Sans, sans-serif';
        ctx.fillText('Klik untuk informasi unit usaha', 512, 275);
      } else {
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(0, 0, 1024, 320);
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 12;
        ctx.strokeRect(10, 10, 1004, 300);

        ctx.fillStyle = '#15803d';
        ctx.font = '800 48px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(businessDescription, 512, 118, 900);

        ctx.fillStyle = '#0f172a';
        ctx.font = '800 38px Plus Jakarta Sans, sans-serif';
        ctx.fillText(cleanText(business.url || website.unit_usaha_url), 512, 192, 900);

        ctx.fillStyle = '#0369a1';
        ctx.font = '800 30px Plus Jakarta Sans, sans-serif';
        ctx.fillText(cleanText(business.telepon || website.unit_usaha_telepon), 512, 262, 900);
      }
      return makeTexture(c);
    }

    /**
     * Bab 09: Plang Kayu/Dinding Kotak Surat (1024x440)
     */
    function createMailboxSignTexture() {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 440;
      const ctx = c.getContext('2d');
      const { website = {} } = window.homepageContent || {};

      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(0, 0, 1024, 440);
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 14;
      ctx.strokeRect(12, 12, 1000, 416);

      ctx.fillStyle = '#15803d';
      ctx.fillRect(12, 12, 1000, 118);

      ctx.fillStyle = '#fef08a';
      ctx.font = '800 44px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cleanText(website.nama_yayasan).toUpperCase(), 512, 86, 940);

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 44px Outfit, sans-serif';
      ctx.fillText('Kirim Pesan, Doa & Konsultasi', 512, 224);

      ctx.fillStyle = '#475569';
      ctx.font = '600 28px Plus Jakarta Sans, sans-serif';
      ctx.fillText(cleanText(website.alamat), 512, 282, 940);

      ctx.fillStyle = '#7ee82a';
      ctx.beginPath(); ctx.roundRect(172, 326, 680, 74, 20); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 32px Outfit, sans-serif';
      ctx.fillText('KLIK KOTAK SURAT UNTUK MENULIS', 512, 374);

      return makeTexture(c);
    }

    /* ============================================================
       3. THREE.JS WORLD STATE & INTERACTIVE REGISTRY
       ============================================================ */
    let scene, camera, renderer, clock;
    let raycaster = new THREE.Raycaster();
    let pointerNDC = new THREE.Vector2(-99, -99);
    let pointerClient = { x: 0, y: 0 };

    // Interactive 3D Registry (for Raycaster + Projected Hotspot Pins)
    const clickableMeshes = [];
    const hotspotDefs = []; // { id, chapter, label, worldPos: Vector3, onClick, el }
    let hoveredRecord = null;

    // Animated 3D References
    let leftDoorPivot, rightDoorPivot;
    let childGroup, childCharacter;
    let dormitoryCharacters = [];
    let laundryCharacters = [];
    let inventoryItems = [];
    let inventoryDataStatus = 'loading';
    let inventoryBoardCanvas, inventoryBoardTexture;
    let dioramaModels = [];
    let atriumLanterns = [];
    let washingDrums = [], soapBubbles = [];
    let cloudGroups = [];
    let mailboxLidPivot, mailboxFlagPivot, envelopeMesh, mailboxSparkles;

    let mailboxAnim = {
      state: 'idle', // 'idle' | 'flying' | 'closing' | 'done'
      timer: 0,
      velocities: []
    };

    // Camera Scroll State
    let activeChapter = 0;
    let targetScrollNorm = 0;
    let smoothScrollNorm = 0;
    let parallaxX = 0, parallaxY = 0;

    /**
     * Camera waypoints use Catmull-Rom interpolation for continuous movement.
     */
    const CAMERA_KEYFRAMES = [
      // Bab 01 (t=0): Full daylight front facade matching uploaded photo
      { t: 0.00, pos: [0.0, 2.25, 22.8], look: [0.0, 1.85, 7.2] },
      // Corridor waypoint: approaching porch & open double blue-yellow doors
      { t: 0.48, pos: [0.0, 1.85, 11.4], look: [0.0, 1.75, 4.5] },
      // Bab 02 (t=1): Inside foyer facing Papan Profil 3D + waving child
      { t: 1.00, pos: [-0.35, 1.82, 6.25], look: [0.55, 1.82, 2.65] },
      // Smooth turn corridor inside foyer avoiding display stand
      { t: 1.50, pos: [-2.4, 1.85, 3.4], look: [-6.5, 1.85, 1.8] },
      // Bab 03 (t=2): Left Interior Wall — 4 Bingkai Sertifikat Legalitas 3D
      { t: 2.00, pos: [-2.75, 1.88, 1.62], look: [-8.1, 1.88, 1.62] },
      // Smooth pan across hall toward right wall
      { t: 2.50, pos: [0.0, 1.9, 1.62], look: [4.5, 1.88, 1.62] },
      // Bab 04 (t=3): Right Interior Wall — 4 Bingkai Foto Kegiatan 3D
      { t: 3.00, pos: [2.75, 1.88, 1.62], look: [8.1, 1.88, 1.62] },
      // Bab 05 (t=4): Central Hall Meja Maket / Diorama 3D Alokasi Dana
      { t: 4.00, pos: [0.0, 2.68, 1.05], look: [0.0, 1.38, -2.5] },
      // Bab 06 (t=5): Left Rear Wall — Mading LED 3D Penyaluran Terbaru
      { t: 5.00, pos: [-2.85, 1.92, -5.5], look: [-8.1, 1.92, -5.5] },
      // Bab 07 (t=6): face the campaign posters directly.
      {
        t: 6.00,
        pos: [-3.8, 2.8, 4.8],
        look: [-4.2, 1.8, -6.5],
        mobilePos: [-3.8, 3.2, 6.0],
        mobileLook: [-4.2, 1.8, -6.5]
      },
      {
        t: 6.55,
        pos: [1.2, 2.8, 3.8],
        look: [3.6, 1.0, -2.35],
        mobilePos: [2.0, 3.1, 5.5],
        mobileLook: [4.8, 0.9, -2.35]
      },
      // Bab 08 (t=7): show the beds and children reading at their feet.
      {
        t: 7.00,
        pos: [4.1, 3.2, 6.5],
        look: [3.6, 1.2, -5.3],
        mobilePos: [4.1, 3.6, 6.5],
        mobileLook: [3.6, 1.2, -5.3]
      },
      // Leave the dormitory through the front entrance.
      {
        t: 7.42,
        pos: [0.0, 1.85, 6.2],
        look: [0.0, 1.75, 3.0],
        mobilePos: [0.0, 1.85, 6.2],
        mobileLook: [0.0, 1.75, 3.0]
      },
      {
        t: 7.62,
        pos: [0.0, 1.85, 11.4],
        look: [0.0, 1.75, 7.2],
        mobilePos: [0.0, 1.85, 11.4],
        mobileLook: [0.0, 1.75, 7.2]
      },
      // Round the front-left corner to reach the laundry on the house's left side.
      {
        t: 7.82,
        pos: [-11.0, 2.0, 11.8],
        look: [-13.3, 1.9, -5.0],
        mobilePos: [-12.0, 2.1, 12.5],
        mobileLook: [-13.3, 1.9, -5.0]
      },
      {
        t: 7.94,
        pos: [-19.0, 3.2, 9.0],
        look: [-13.3, 1.9, -5.0],
        mobilePos: [-24.0, 3.8, 16.0],
        mobileLook: [-13.3, 1.8, -5.0]
      },
      // Bab 09 (t=8): front view of the laundry on the left side of the house.
      {
        t: 8.00,
        pos: [-19.0, 3.2, 9.0],
        look: [-13.3, 1.9, -3.5],
        mobilePos: [-24.0, 3.8, 16.0],
        mobileLook: [-13.3, 1.9, -3.5]
      },
      // Continue along the front yard before approaching the mailbox.
      {
        t: 8.45,
        pos: [-15.0, 2.8, 10.0],
        look: [-13.3, 1.9, -3.5],
        mobilePos: [-21.0, 3.8, 15.0],
        mobileLook: [-13.3, 1.9, -3.5]
      },
      {
        t: 8.75,
        pos: [0.0, 3.2, 18.0],
        look: [0.0, 1.8, 7.2],
        mobilePos: [0.0, 4.0, 22.0],
        mobileLook: [0.0, 1.8, 7.2]
      },
      // Bab 10 (t=9): Side Yard — Interactive 3D Kotak Surat & Plang
      {
        t: 9.00,
        pos: [13.9, 1.82, 5.25],
        look: [10.7, 1.62, 2.15],
        mobilePos: [18.0, 1.82, 7.0],
        mobileLook: [10.7, 1.62, 2.15]
      }
    ];

    function sampleCamera(tVal) {
      const kf = CAMERA_KEYFRAMES;
      const clamped = Math.max(0, Math.min(9, tVal));
      let seg = 0;
      for (let i = 0; i < kf.length - 1; i++) {
        if (clamped >= kf[i].t && clamped <= kf[i + 1].t) {
          seg = i;
          break;
        }
      }
      const isMobile = window.innerWidth < 768;
      const keyframePose = (keyframe) => ({
        t: keyframe.t,
        pos: isMobile ? keyframe.mobilePos || keyframe.pos : keyframe.pos,
        look: isMobile ? keyframe.mobileLook || keyframe.look : keyframe.look
      });
      const p0 = keyframePose(kf[Math.max(0, seg - 1)]);
      const p1 = keyframePose(kf[seg]);
      const p2 = keyframePose(kf[Math.min(kf.length - 1, seg + 1)]);
      const p3 = keyframePose(kf[Math.min(kf.length - 1, seg + 2)]);
      const u = (clamped - p1.t) / Math.max(0.0001, p2.t - p1.t);

      function catmull(v0, v1, v2, v3, a, t0, t1, t2, t3) {
        const a2 = a * a, a3 = a2 * a;
        const span = t2 - t1;
        const secant = v2 - v1;
        const tangent1 = t1 > t0 ? ((v2 - v0) / (t2 - t0)) * span : secant;
        const tangent2 = t3 > t2 ? ((v3 - v1) / (t3 - t1)) * span : secant;
        return (2 * a3 - 3 * a2 + 1) * v1
          + (a3 - 2 * a2 + a) * tangent1
          + (-2 * a3 + 3 * a2) * v2
          + (a3 - a2) * tangent2;
      }
      return {
        pos: new THREE.Vector3(
          catmull(p0.pos[0], p1.pos[0], p2.pos[0], p3.pos[0], u, p0.t, p1.t, p2.t, p3.t),
          catmull(p0.pos[1], p1.pos[1], p2.pos[1], p3.pos[1], u, p0.t, p1.t, p2.t, p3.t),
          catmull(p0.pos[2], p1.pos[2], p2.pos[2], p3.pos[2], u, p0.t, p1.t, p2.t, p3.t)
        ),
        look: new THREE.Vector3(
          catmull(p0.look[0], p1.look[0], p2.look[0], p3.look[0], u, p0.t, p1.t, p2.t, p3.t),
          catmull(p0.look[1], p1.look[1], p2.look[1], p3.look[1], u, p0.t, p1.t, p2.t, p3.t),
          catmull(p0.look[2], p1.look[2], p2.look[2], p3.look[2], u, p0.t, p1.t, p2.t, p3.t)
        )
      };
    }

    /**
     * Registers a 3D Mesh for Raycaster Hover/Click + Optional Projected Hotspot Pin
     */
    function registerInteractive(mesh, opts) {
      const record = {
        mesh,
        title: opts.title,
        chapter: opts.chapter,
        onClick: opts.onClick,
        baseEmissive: mesh.material && mesh.material.emissive ? mesh.material.emissive.clone() : null,
        baseEmissiveIntensity: mesh.material && typeof mesh.material.emissiveIntensity === 'number' ? mesh.material.emissiveIntensity : 0
      };
      mesh.userData.interactiveRecord = record;
      clickableMeshes.push(mesh);

      if (opts.hotspotPos) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'hotspot-pin';
        el.style.display = 'none';
        el.innerHTML = `<span class="hotspot-dot"></span><span class="hotspot-label">${opts.pinLabel || opts.title}</span>`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          opts.onClick();
        });
        document.getElementById('hotspot-layer').appendChild(el);
        hotspotDefs.push({
          chapter: opts.chapter,
          worldPos: opts.hotspotPos,
          el
        });
      }
    }

    /* ============================================================
       4. BUILD BRIGHT DAYTIME TROPICAL WORLD & PHOTO-FAITHFUL HOUSE
       ============================================================ */
    function initThreeWorld() {
      const canvas = document.getElementById('scene-canvas');
      if (!canvas || typeof THREE === 'undefined') {
        showTourLoadMessage('Tur 3D tidak tersedia di perangkat ini.', 'error');
        return;
      }

      try {
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x9bd7f5);
        scene.fog = new THREE.Fog(0xbce3f7, 36, 98);

        clock = new THREE.Clock();

        const isMobile = window.innerWidth < 768;
        camera = new THREE.PerspectiveCamera(isMobile ? 58 : 46, window.innerWidth / window.innerHeight, 0.1, 160);
        const startPose = sampleCamera(0);
        camera.position.copy(startPose.pos);
        camera.lookAt(startPose.look);

        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

        // Bright Natural Daylight Lighting
        const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x86b86b, 0.92);
        scene.add(hemiLight);

        const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
        sunLight.position.set(18, 28, 24);
        scene.add(sunLight);

        const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.42);
        fillLight.position.set(-16, 14, -14);
        scene.add(fillLight);

        // Build Seamless World Zones
        buildSunnyYardAndSky();
        buildPhotoFaithfulHouse();
        buildChildCharacter();
        buildFoyerProfileBoard();
        buildLeftWallLegalitasFrames();
        buildRightWallKegiatanFrames();
        buildCentralDioramaTable();
        buildLedPenyaluranWall();
        buildRearAtriumCampaigns();
        buildBackyardLaundryQu();
        buildSideYardMailbox();

        setupInteractions();
        window.addEventListener('resize', onResize);

        animate();
        showTourLoadMessage('Tur 3D siap digunakan.', 'ready');
        const poster = document.getElementById('scene-poster');
        if (poster) {
          poster.alt = '';
          poster.setAttribute('aria-hidden', 'true');
        }
        document.documentElement.classList.add('webgl-ready');
      } catch (err) {
        console.error('Three.js init error:', err);
        showTourLoadMessage('Tur 3D tidak dapat dirender. Poster tetap ditampilkan.', 'error');
      }
    }

    function showTourLoadMessage(message, state) {
      const status = document.getElementById('loading-curtain');
      const text = document.getElementById('tour-status-text');
      if (status) status.dataset.state = state;
      if (text) text.textContent = message;
    }

    function scheduleThreeWorldInitialization() {
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        window.removeEventListener('scroll', start);
        window.removeEventListener('pointerdown', start);
        window.removeEventListener('keydown', start);
        const initialize = () => initThreeWorld();
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(initialize, { timeout: 1200 });
        } else {
          window.setTimeout(initialize, 50);
        }
      };

      if (window.scrollY > 0) {
        start();
        return;
      }

      window.addEventListener('scroll', start, { once: true, passive: true });
      window.addEventListener('pointerdown', start, { once: true, passive: true });
      window.addEventListener('keydown', start, { once: true });
      window.setTimeout(start, 1400);
    }

    function buildSunnyYardAndSky() {
      // Vibrant Tropical Grass Lawn
      const grass = new THREE.Mesh(
        new THREE.PlaneGeometry(160, 160),
        new THREE.MeshStandardMaterial({ color: 0x56a346, roughness: 0.95 })
      );
      grass.rotation.x = -Math.PI / 2;
      grass.position.y = 0;
      scene.add(grass);

      // Tidy Front Stone Pathway leading up to porch step
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.85 });
      for (let i = 0; i < 9; i++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 1.05), stoneMat);
        slab.position.set(0, 0.03, 11.4 + i * 1.25);
        scene.add(slab);
      }

      // Neat Garden Flower Border Stones along porch front sides
      const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.85 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
      [-6.5, -4.5, 4.8, 6.8].forEach((bx) => {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), hedgeMat);
        bush.scale.set(1.5, 0.7, 0.9);
        bush.position.set(bx, 0.25, 11.2);
        scene.add(bush);
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), flowerMat);
        fl.position.set(bx + 0.12, 0.5, 11.25);
        scene.add(fl);
      });

      // Soft Puffy White Daytime Clouds in Sky
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
      const cloudSpecs = [
        [-22, 18, -28, 1.5], [14, 21, -34, 1.8], [30, 17, -14, 1.3],
        [-28, 16, 8, 1.2], [24, 19, 16, 1.4], [-4, 22, -40, 1.7]
      ];
      cloudSpecs.forEach(([x, y, z, s]) => {
        const cg = new THREE.Group();
        [[0, 0, 0, 2.2], [-1.8, -0.3, 0.2, 1.5], [1.9, -0.25, -0.1, 1.65], [0.5, 0.6, 0, 1.4]].forEach(([px, py, pz, r]) => {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 12), cloudMat);
          puff.position.set(px * s, py * s, pz * s);
          cg.add(puff);
        });
        cg.position.set(x, y, z);
        cg.userData = { speed: 0.15 + Math.random() * 0.2 };
        scene.add(cg);
        cloudGroups.push(cg);
      });

      // Coconut / Palm Trees & Lush Tropical Trees in Background (Matching Photo Tropics)
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.92 });
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x2d7a36, roughness: 0.78 });
      const palmCoords = [
        [-13.5, 6.0, 1.15], [-22.0, -10.0, 1.3], [-12.0, -14.5, 1.2],
        [14.2, -13.5, 1.25], [16.5, -5.5, 1.15], [13.5, 10.5, 1.05], [-12.8, 13.5, 1.0]
      ];
      palmCoords.forEach(([px, pz, sc]) => {
        const palm = new THREE.Group();
        // Slightly curved coconut trunk segments
        for (let seg = 0; seg < 6; seg++) {
          const tSeg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.21 * sc, 1.25 * sc, 8), trunkMat);
          tSeg.position.set(seg * 0.08 * sc, (0.62 + seg * 1.18) * sc, 0);
          tSeg.rotation.z = -0.05;
          palm.add(tSeg);
        }
        // Crown of Palm Fronds
        const crownY = 7.2 * sc;
        const crownX = 0.45 * sc;
        for (let f = 0; f < 7; f++) {
          const ang = (f / 7) * Math.PI * 2;
          const frond = new THREE.Mesh(new THREE.BoxGeometry(2.6 * sc, 0.08 * sc, 0.55 * sc), frondMat);
          frond.position.set(crownX + Math.cos(ang) * 1.2 * sc, crownY - 0.15 * sc, Math.sin(ang) * 1.2 * sc);
          frond.rotation.y = -ang;
          frond.rotation.z = -0.35;
          palm.add(frond);
        }
        palm.position.set(px, 0, pz);
        scene.add(palm);
      });

      // Neighboring lush leafy trees on far left & right
      const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x3b8c3e, roughness: 0.85, flatShading: true });
      [[-18.5, -19.0, 1.1], [12.5, -16.5, 1.3], [-10.5, -18.0, 1.15]].forEach(([tx, tz, s]) => {
        const t = new THREE.Group();
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.3 * s, 2.4 * s, 7), trunkMat);
        tr.position.y = 1.2 * s;
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 * s, 0), treeCrownMat);
        cr.position.y = 3.2 * s;
        t.add(tr, cr);
        t.position.set(tx, 0, tz);
        scene.add(t);
      });
    }

    /**
     * PHOTO-FAITHFUL 1-STORY INDONESIAN MINIMALIST TROPICAL HOUSE
     * (NO domes, NO minarets, NO Islamic arches!)
     */
    function buildPhotoFaithfulHouse() {
      const house = new THREE.Group();

      // Exact Color Palette from Uploaded Photo
      const wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xf3ebc8, roughness: 0.85 });
      const interiorCreamMat = new THREE.MeshStandardMaterial({ color: 0xfaf6e8, roughness: 0.82 });
      const limeColMat = new THREE.MeshStandardMaterial({ color: 0x7ee82a, roughness: 0.45 });
      const yellowFrameMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
      const skyBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });
      const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x162436, metalness: 0.65, roughness: 0.15 });
      const ventDarkMat = new THREE.MeshStandardMaterial({ color: 0x272e3a, roughness: 0.9 });
      const fasciaGreyMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55 });
      const spandekRoofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.45, roughness: 0.48 });
      const ceilingSoffitMat = new THREE.MeshStandardMaterial({ map: createCeilingPanelTexture(), roughness: 0.78 });
      const porchTileMat = new THREE.MeshStandardMaterial({ map: createTileTexture('#dfc8a6', '#c9b08a', 14, 4), roughness: 0.45 });
      const interiorTileMat = new THREE.MeshStandardMaterial({
        map: createCloudCeramicTexture(),
        roughness: 0.2,
        metalness: 0.02
      });

      // 1. Porch Floor (Z = +7.0..+10.8, X = -8.8..+8.8, slightly elevated y = 0.24)
      const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.24, 3.8), porchTileMat);
      porchFloor.position.set(0, 0.12, 8.9);
      house.add(porchFloor);

      // Front central concrete entry step/ramp
      const frontStep = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.65), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 }));
      frontStep.position.set(0, 0.07, 11.05);
      house.add(frontStep);

      // Interior Floor (X = -8.5..+8.5, Z = -9.0..+7.0)
      const intFloor = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.24, 16.0), interiorTileMat);
      intFloor.position.set(0, 0.12, -1.0);
      house.add(intFloor);

      // 2. Main Exterior Front Wall (Z = +7.0, X = -8.5..+8.5, H = 3.85)
      // Built in segments leaving clean rectangular doorway cutout at X = -1.6..+1.6, Y = 0.24..2.58
      const fLeft = new THREE.Mesh(new THREE.BoxGeometry(6.9, 3.85, 0.26), wallCreamMat);
      fLeft.position.set(-5.05, 2.16, 7.0);
      house.add(fLeft);

      const fRight = new THREE.Mesh(new THREE.BoxGeometry(6.9, 3.85, 0.26), wallCreamMat);
      fRight.position.set(5.05, 2.16, 7.0);
      house.add(fRight);

      const fTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.52, 0.26), wallCreamMat);
      fTop.position.set(0, 3.33, 7.0);
      house.add(fTop);

      // Continuous outer frame for the double doors, with no center mullion.
      const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 0.30), yellowFrameMat);
      doorHeader.position.set(0, 2.55, 7.0);
      house.add(doorHeader);
      [-1.555, 1.555].forEach((x) => {
        const sideJamb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.34, 0.30), yellowFrameMat);
        sideJamb.position.set(x, 1.41, 7.0);
        house.add(sideJamb);
      });

      // 3. Two hinged leaves meet at the center and swing inward during Scroll 1.
      [-0.775, 0.775].forEach((dx, idx) => {
        const isLeftDoor = idx === 0;
        const direction = isLeftDoor ? 1 : -1;
        const pivot = new THREE.Group();
        pivot.position.set(dx * 2, 0.24, 7.0);

        const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.26, 0.08), skyBlueMat);
        leaf.position.set(-dx, 1.13, 0);
        pivot.add(leaf);

        // Recessed inner wood-blue panel & silver handle
        const innerP = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.75, 0.1), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
        innerP.position.set(-dx, 1.15, 0);
        pivot.add(innerP);

        const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), yellowFrameMat);
        handle.position.set(direction * 1.47, 1.05, 0.08);
        pivot.add(handle);

        house.add(pivot);
        if (isLeftDoor) leftDoorPivot = pivot;
        else rightDoorPivot = pivot;
      });

      // 4. Rectangular Windows (1 double on left, 2 double on right)
      // Yellow Inner Frame (#FACC15) + Sky Blue Outer Casement/Shutters (#38BDF8) + Dark Glass
      function createPhotoWindow(wx, hasOpenShutter = false) {
        const wg = new THREE.Group();
        wg.position.set(wx, 1.82, 7.14);

        // Outer Sky-Blue Frame
        const outerBlue = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.38, 0.08), skyBlueMat);
        wg.add(outerBlue);

        // Inner Bright Yellow Frame
        const innerYellow = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.24, 0.10), yellowFrameMat);
        wg.add(innerYellow);

        // Two Dark Glass Panes separated by vertical yellow mullion
        [-0.41, 0.41].forEach((gx) => {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.10, 0.12), darkGlassMat);
          pane.position.x = gx;
          wg.add(pane);
        });

        // Subtle open blue casement shutter on left window matching photo!
        if (hasOpenShutter) {
          const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.24, 0.05), skyBlueMat);
          shutterL.position.set(-0.98, 0, 0.18);
          shutterL.rotation.y = 0.65;
          wg.add(shutterL);
          const shutterR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.24, 0.05), skyBlueMat);
          shutterR.position.set(0.98, 0, 0.18);
          shutterR.rotation.y = -0.65;
          wg.add(shutterR);
        }
        house.add(wg);
      }

      createPhotoWindow(-5.25, true);  // 1 double window on left of doors
      createPhotoWindow(3.85, false);  // 1st double window on right
      createPhotoWindow(6.55, false);  // 2nd double window on right

      // 5. Vertical Dark Rectangular Ventilation Slots (Roster / Lubang Angin) neatly lined above doors & windows
      const ventGroups = [
        [-5.75, -5.25, -4.75],                       // Above left window
        [-1.3, -0.8, -0.3, 0.3, 0.8, 1.3],           // Above 2 center doors
        [3.35, 3.85, 4.35],                          // Above right window 1
        [6.05, 6.55, 7.05]                           // Above right window 2
      ];
      ventGroups.flat().forEach((vx) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.30, 0.30), ventDarkMat);
        vent.position.set(vx, 2.92, 7.02);
        house.add(vent);
      });

      // 6. Signature BRIGHT LIME GREEN Columns (#7EE82A)
      // 4 Front Porch Columns + Wall Pilasters matching uploaded photo
      const frontColX = [-8.35, -2.55, 2.55, 8.35];
      frontColX.forEach((cx) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.65, 0.36), limeColMat);
        col.position.set(cx, 2.06, 10.45);
        house.add(col);
      });
      // Wall-attached lime-green vertical pilasters (ends + flanking entrance)
      [-8.38, -2.55, 2.55, 8.38].forEach((cx) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.72, 0.28), limeColMat);
        pil.position.set(cx, 2.1, 7.12);
        house.add(pil);
      });

      // 7. HANGING RECTANGULAR BANNER between 2 Center Lime Columns (CLICKABLE 3D!)
      const bannerTex = createFrontBannerTexture();
      const bannerMesh = new THREE.Mesh(
        new THREE.BoxGeometry(4.75, 1.48, 0.05),
        new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.42 })
      );
      bannerMesh.position.set(0, 2.92, 10.45);
      house.add(bannerMesh);

      registerInteractive(bannerMesh, {
        title: 'Spanduk Rumah Anak Yatim & Duafa',
        pinLabel: 'Info Yayasan',
        chapter: 0,
        hotspotPos: new THREE.Vector3(0, 2.92, 10.65),
        onClick: () => openProfileModal()
      });

      // 8. Flat Slightly-Sloped Canopy Roof (Spandek/Galvalum) + Dark Grey Fascia (#4B5563) + White Paneled Soffit (#E5E7EB)
      const roofGroup = new THREE.Group();
      // Main sloped spandek roof sheet covering house + wide porch (Z = -9.6..+11.5)
      const roofTop = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.14, 21.2), spandekRoofMat);
      roofTop.position.set(0, 4.28, 0.95);
      roofTop.rotation.x = 0.032; // gentle forward slope
      roofGroup.add(roofTop);

      // Corrugated spandek ridge strips across front edge for crisp architectural realism
      for (let rx = -8.8; rx <= 8.8; rx += 0.8) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 21.1), fasciaGreyMat);
        rib.position.set(rx, 4.38, 0.95);
        rib.rotation.x = 0.032;
        roofGroup.add(rib);
      }

      // Dark Grey Front Fascia Board (Lisplang #4B5563)
      const frontFascia = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.28, 0.12), fasciaGreyMat);
      frontFascia.position.set(0, 3.92, 11.45);
      roofGroup.add(frontFascia);

      const leftFascia = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 21.2), fasciaGreyMat);
      leftFascia.position.set(-9.25, 4.2, 0.95);
      leftFascia.rotation.x = 0.032;
      roofGroup.add(leftFascia);

      const rightFascia = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 21.2), fasciaGreyMat);
      rightFascia.position.set(9.25, 4.2, 0.95);
      rightFascia.rotation.x = 0.032;
      roofGroup.add(rightFascia);

      // PVC ceiling panels continue across the porch soffit.
      const porchCeiling = new THREE.Mesh(new THREE.PlaneGeometry(18.2, 4.6), ceilingSoffitMat);
      porchCeiling.rotation.x = Math.PI / 2;
      porchCeiling.position.set(0, 3.82, 9.2);
      roofGroup.add(porchCeiling);

      // PVC ceiling panels cover the interior, including the dormitory area.
      const intCeilFront = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 10.5), ceilingSoffitMat);
      intCeilFront.rotation.x = Math.PI / 2;
      intCeilFront.position.set(0, 3.92, 1.8);
      roofGroup.add(intCeilFront);

      const intCeilRearL = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 5.6), ceilingSoffitMat);
      intCeilRearL.rotation.x = Math.PI / 2;
      intCeilRearL.position.set(-4.2, 3.92, -6.2);
      roofGroup.add(intCeilRearL);

      const intCeilRearR = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 5.6), ceilingSoffitMat);
      intCeilRearR.rotation.x = Math.PI / 2;
      intCeilRearR.position.set(4.2, 3.92, -6.2);
      roofGroup.add(intCeilRearR);

      house.add(roofGroup);

      // Three two-level bunks make the rear-right room read as a shared dormitory.
      const bunkFrameMat = new THREE.MeshStandardMaterial({ color: 0x5f4631, roughness: 0.62 });
      const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 });
      const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      const blanketMats = [
        new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.84 }),
        new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.84 }),
        new THREE.MeshStandardMaterial({ color: 0xfcd34d, roughness: 0.84 })
      ];
      const bedRailGeo = new THREE.BoxGeometry(0.08, 0.1, 2.0);
      const bedEndGeo = new THREE.BoxGeometry(1.2, 0.1, 0.08);

      [3.05, 4.85, 6.65].forEach((x, index) => {
        const bunk = new THREE.Group();
        bunk.position.set(x, 0.24, -4.35);

        [-0.56, 0.56].forEach((px) => {
          [-0.96, 0.96].forEach((pz) => {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.9, 0.1), bunkFrameMat);
            post.position.set(px, 1.45, pz);
            bunk.add(post);
          });
          [0.55, 1.95].forEach((y) => {
            const rail = new THREE.Mesh(bedRailGeo, bunkFrameMat);
            rail.position.set(px, y, 0);
            bunk.add(rail);
          });
        });

        [0.55, 1.95].forEach((y) => {
          [-0.96, 0.96].forEach((pz) => {
            const endRail = new THREE.Mesh(bedEndGeo, bunkFrameMat);
            endRail.position.set(0, y, pz);
            bunk.add(endRail);
          });

          const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 1.82), mattressMat);
          mattress.position.set(0, y + 0.1, 0);
          bunk.add(mattress);

          const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.035, 1.18), blanketMats[index]);
          blanket.position.set(0, y + 0.205, 0.28);
          bunk.add(blanket);

          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.11, 0.3), pillowMat);
          pillow.position.set(0, y + 0.22, -0.62);
          bunk.add(pillow);
        });

        [-0.56, 0.56].forEach((px) => {
          const guard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 1.68), bunkFrameMat);
          guard.position.set(px, 2.35, 0);
          bunk.add(guard);
        });

          [-0.12, 0.22].forEach((px) => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.72, 0.07), bunkFrameMat);
            rail.position.set(px, 1.06, 1.02);
            bunk.add(rail);
          });
        for (let step = 0; step < 4; step++) {
          const rung = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.06, 0.07), bunkFrameMat);
          rung.position.set(0.05, 0.48 + step * 0.4, 1.02);
          bunk.add(rung);
        }

        house.add(bunk);
      });

      if (typeof window.createKurta3WarnaCharacter !== 'function') {
        throw new Error('Model karakter 3D kurta tidak berhasil dimuat.');
      }

      const readingChildren = [
        { x: 3.55, z: -2.65, mat: 0x7dd3fc, kurta2: '#166534', kurta3: '#facc15' },
        { x: 5.15, z: -2.85, mat: 0x86efac, kurta2: '#1d4ed8', kurta3: '#f59e0b' },
        { x: 6.75, z: -2.65, mat: 0xfcd34d, kurta2: '#7c2d12', kurta3: '#facc15' }
      ];
      const prayerMatColors = readingChildren.map(({ mat }) => new THREE.MeshStandardMaterial({ color: mat, roughness: 0.92 }));
      const quranCoverMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.72 });
      const quranPageMat = new THREE.MeshStandardMaterial({ color: 0xfffdf2, roughness: 0.86 });
      const quranGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4a843, metalness: 0.25, roughness: 0.5 });
      dormitoryCharacters = [];

      readingChildren.forEach((childData) => {
        const character = window.createKurta3WarnaCharacter(THREE, {
          pattern: 'chestBlock',
          proportion: 'child',
          sleeveMode: 'long',
          wearSocks: false,
          necklessGap: 0.04,
          animation: 'sit',
          speed: 0.4,
          colors: {
            kurta1: '#f5f1e6',
            kurta2: childData.kurta2,
            kurta3: childData.kurta3,
            sirwal: '#1a1f29',
            shoes: '#1b1817',
            peci: '#12141a',
            socks: '#1f2633',
            skin: '#e4c1a8'
          }
        });
        character.setPlaying(false);
        character.group.position.set(childData.x, 0.24, childData.z);

        const prayerMat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.025, 0.94), prayerMatColors[dormitoryCharacters.length]);
        prayerMat.position.set(0, 0.016, 0.02);
        character.group.add(prayerMat);

        const quran = new THREE.Group();
        quran.position.set(0, 0.82, 0.23);
        quran.rotation.x = -0.12;
        [-1, 1].forEach((side) => {
          const cover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.29), quranCoverMat);
          cover.position.x = side * 0.11;
          cover.rotation.z = side * 0.05;
          quran.add(cover);

          const page = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.012, 0.27), quranPageMat);
          page.position.set(side * 0.11, 0.019, 0);
          page.rotation.z = side * 0.05;
          quran.add(page);
        });
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.035, 0.30), quranGoldMat);
        spine.position.y = 0.012;
        quran.add(spine);
        character.group.add(quran);

        character.update(0.016);
        house.add(character.group);
        dormitoryCharacters.push(character);
      });

      const inventoryBoard = new THREE.Group();
      inventoryBoard.position.set(4.85, 0.89, -3.55);
      inventoryBoard.scale.setScalar(0.55);
      const inventoryFrameMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.58 });
      const inventoryStandMat = new THREE.MeshStandardMaterial({ color: 0x684b31, roughness: 0.68 });
      const inventoryFrame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.34, 0.13), inventoryFrameMat);
      inventoryFrame.position.y = 1.48;
      inventoryBoard.add(inventoryFrame);

      inventoryBoardCanvas = document.createElement('canvas');
      inventoryBoardCanvas.width = 1024;
      inventoryBoardCanvas.height = 720;
      inventoryBoardTexture = new THREE.CanvasTexture(inventoryBoardCanvas);
      inventoryBoardTexture.encoding = THREE.sRGBEncoding;
      const inventoryScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.74, 1.18),
        new THREE.MeshStandardMaterial({ map: inventoryBoardTexture, roughness: 0.72 })
      );
      inventoryScreen.position.set(0, 1.48, 0.071);
      inventoryBoard.add(inventoryScreen);

      [-0.66, 0.66].forEach((x) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.48, 0.09), inventoryStandMat);
        post.position.set(x, 0.76, 0);
        inventoryBoard.add(post);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.38), inventoryStandMat);
        foot.position.set(x, 0.05, 0.06);
        inventoryBoard.add(foot);
      });
      house.add(inventoryBoard);
      drawInventoryBoard();
      startInventoryDataSubscription();
      house.updateMatrixWorld(true);
      const inventoryHotspot = inventoryBoard.localToWorld(new THREE.Vector3(0, 1.48, 0.08));
      registerInteractive(inventoryScreen, {
        title: 'Papan Kondisi Inventaris',
        pinLabel: 'Klik Papan Inventaris',
        chapter: 7,
        hotspotPos: inventoryHotspot,
        onClick: () => openInventoryModal()
      });

      // 9. PORCH FURNITURE MATCHING PHOTO:
      // Right Porch: 1 Red Rectangular Table + 4 Red Chairs + Low Cream Concrete Bench Wall
      const redTableMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
      const blackLegMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });
      const tableGroup = new THREE.Group();
      tableGroup.position.set(5.2, 0.24, 8.75);

      const tTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 0.92), redTableMat);
      tTop.position.y = 0.74;
      tableGroup.add(tTop);
      [[-0.68, -0.38], [0.68, -0.38], [-0.68, 0.38], [0.68, 0.38]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 8), blackLegMat);
        leg.position.set(lx, 0.37, lz);
        tableGroup.add(leg);
      });

      // 4 Red Chairs (2 left, 2 right)
      const chairCoords = [[-0.95, -0.22, Math.PI / 2], [-0.95, 0.22, Math.PI / 2], [0.95, -0.22, -Math.PI / 2], [0.95, 0.22, -Math.PI / 2]];
      chairCoords.forEach(([cx, cz, ry]) => {
        const ch = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), redTableMat);
        seat.position.y = 0.44;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.05), redTableMat);
        back.position.set(0, 0.68, -0.19);
        ch.add(seat, back);
        [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([clx, clz]) => {
          const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), blackLegMat);
          cl.position.set(clx, 0.22, clz);
          ch.add(cl);
        });
        ch.position.set(cx, 0, cz);
        ch.rotation.y = ry;
        tableGroup.add(ch);
      });
      house.add(tableGroup);

      // Low Cream Concrete Wall/Bench at Far Right Edge of Porch
      const rightBench = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.05, 3.6), new THREE.MeshStandardMaterial({ color: 0xe3d1ae, roughness: 0.85 }));
      rightBench.position.set(8.62, 0.76, 8.85);
      house.add(rightBench);

      // Left Porch: Neat Shoe Rack with Tidy Sandals/Shoes
      const rack = new THREE.Group();
      rack.position.set(-6.1, 0.24, 8.95);
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
      [0.18, 0.48].forEach((sy) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.36), rackMat);
        shelf.position.y = sy;
        rack.add(shelf);
      });
      [-0.54, 0.54].forEach((rx) => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.36), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 }));
        side.position.set(rx, 0.31, 0);
        rack.add(side);
      });
      // Tiny tidy shoes on shelf
      const shoeColors = [0x1e293b, 0x0284c7, 0x15803d, 0x7c2d12];
      [-0.36, -0.12, 0.12, 0.36].forEach((sx, k) => {
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), new THREE.MeshStandardMaterial({ color: shoeColors[k] }));
        shoe.position.set(sx, 0.53, 0);
        rack.add(shoe);
      });
      house.add(rack);

      // 10. SIDE & REAR WALLS OF HOUSE (Interior bright warm ivory, Exterior cream + lime accents)
      const leftExt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.0, 16.0), wallCreamMat);
      leftExt.position.set(-8.45, 2.2, -1.0);
      house.add(leftExt);
      const leftInt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.9, 15.8), interiorCreamMat);
      leftInt.position.set(-8.26, 2.18, -1.0);
      house.add(leftInt);

      const rightExt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.0, 16.0), wallCreamMat);
      rightExt.position.set(8.45, 2.2, -1.0);
      house.add(rightExt);
      const rightInt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.9, 15.8), interiorCreamMat);
      rightInt.position.set(8.26, 2.18, -1.0);
      house.add(rightInt);

      // Lime green exterior pilasters on right side wall (visible in Scene 8!)
      [2.2, -3.5, -8.8].forEach((pz) => {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.95, 0.28), limeColMat);
        sp.position.set(8.52, 2.18, pz);
        house.add(sp);
      });

      // Solid rear wall closes the former doorway behind the dormitory.
      const rearExt = new THREE.Mesh(new THREE.BoxGeometry(16.9, 4.0, 0.26), wallCreamMat);
      rearExt.position.set(0, 2.2, -9.0);
      house.add(rearExt);
      const rearInt = new THREE.Mesh(new THREE.BoxGeometry(16.7, 3.9, 0.12), interiorCreamMat);
      rearInt.position.set(0, 2.18, -8.8);
      house.add(rearInt);

      // Warm Bright Interior Ceiling Lights (No dark gloomy corners)
      [[0, 3.55, 4.5], [-4.5, 3.55, 1.6], [4.5, 3.55, 1.6], [0, 3.55, -2.5], [-4.5, 3.55, -5.5], [3.5, 3.6, -6.2]].forEach(([lx, ly, lz]) => {
        const pl = new THREE.PointLight(0xfffaf0, 0.72, 13);
        pl.position.set(lx, ly, lz);
        house.add(pl);
      });

      scene.add(house);
    }

    /**
     * Builds the foyer child using the shared three-color kurta character model.
     */
    function buildChildCharacter() {
      childCharacter = window.createKurta3WarnaCharacter(THREE, {
        pattern: 'chestBlock',
        proportion: 'child',
        sleeveMode: 'long',
        wearSocks: false,
        animation: 'wave',
        speed: 0.75,
        colors: {
          kurta1: '#f5f1e6',
          kurta2: '#166534',
          kurta3: '#facc15',
          sirwal: '#1a1f29',
          shoes: '#1b1817',
          peci: '#12141a',
          socks: '#1f2633',
          skin: '#e4c1a8'
        }
      });
      childGroup = childCharacter.group;
      childCharacter.setAnimation('wave');
      childCharacter.setPlaying(true);
      childGroup.position.set(0.55, 0.04, 14.5);
      childCharacter.update(0.016);
      scene.add(childGroup);
    }

    /**
     * Bab 02: Papan Profil 3D di Ruang Tamu (Click -> Modal Profil & Struktur)
     */
    function buildFoyerProfileBoard() {
      const stand = new THREE.Group();
      stand.position.set(0.7, 0.24, 2.55);

      // Sleek wood & emerald floor stand framing the high-res 3D profile board
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.14, 0.65), woodMat);
      base.position.y = 0.07;
      stand.add(base);

      [-1.42, 1.42].forEach((px) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.55, 0.12), woodMat);
        leg.position.set(px, 1.32, 0);
        stand.add(leg);
      });

      const c = document.createElement('canvas');
      c.width = 1024; c.height = 700;
      paintProfileBoardCanvas(c);
      const tex = makeTexture(c);

      const boardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.75, 1.88, 0.08),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
      );
      boardMesh.position.set(0, 1.62, 0);
      stand.add(boardMesh);

      registerInteractive(boardMesh, {
        title: 'Papan Profil Rumah Anak Yatim',
        pinLabel: 'Profil & Struktur RAY',
        chapter: 1,
        hotspotPos: new THREE.Vector3(0.7, 2.55, 2.65),
        onClick: () => openProfileModal()
      });

      scene.add(stand);
    }

    /**
     * Bab 03: 4 Bingkai Sertifikat Legalitas 3D di Dinding Kiri (X = -8.12)
     */
    function buildLeftWallLegalitasFrames() {
      const goldFrameMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.7, roughness: 0.28 });
      const lampMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
      const zCoords = [4.4, 2.55, 0.7, -1.15];

      LEGALITAS_DOCS.forEach((doc, idx) => {
        const c = document.createElement('canvas');
        c.width = 1024; c.height = 768;
        paintCertificateCanvas(c, doc);
        const tex = makeTexture(c);

        const fg = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.34, 1.66), goldFrameMat);
        fg.add(frame);

        const art = new THREE.Mesh(
          new THREE.PlaneGeometry(1.52, 1.18),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 })
        );
        art.rotation.y = Math.PI / 2;
        art.position.x = 0.05;
        fg.add(art);

        // Gallery Lamp Fixture Above Frame
        const lampBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.55), lampMat);
        lampBar.position.set(0.18, 0.82, 0);
        fg.add(lampBar);

        fg.position.set(-8.12, 1.92, zCoords[idx]);
        scene.add(fg);

        registerInteractive(art, {
          title: doc.title,
          pinLabel: doc.badge,
          chapter: 2,
          hotspotPos: new THREE.Vector3(-8.0, 2.62, zCoords[idx]),
          onClick: () => openLegalitasModal(idx)
        });
      });
    }

    /**
     * Bab 04: 4 Bingkai Foto Kegiatan 3D di Dinding Kanan (X = +8.12)
     */
    function buildRightWallKegiatanFrames() {
      const greenFrameMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
      const lampMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
      const zCoords = [4.4, 2.55, 0.7, -1.15];

      KEGIATAN_ITEMS.forEach((item, idx) => {
        const c = document.createElement('canvas');
        c.width = 1024; c.height = 768;
        paintActivityCanvas(c, item, idx);
        const tex = makeTexture(c);

        const fg = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.34, 1.66), greenFrameMat);
        fg.add(frame);

        const art = new THREE.Mesh(
          new THREE.PlaneGeometry(1.52, 1.18),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.32 })
        );
        art.rotation.y = -Math.PI / 2;
        art.position.x = -0.05;
        fg.add(art);

        const lampBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.55), lampMat);
        lampBar.position.set(-0.18, 0.82, 0);
        fg.add(lampBar);

        fg.position.set(8.12, 1.92, zCoords[idx]);
        scene.add(fg);

        registerInteractive(art, {
          title: item.title,
          pinLabel: item.tag,
          chapter: 3,
          hotspotPos: new THREE.Vector3(8.0, 2.62, zCoords[idx]),
          onClick: () => openKegiatanModal(idx)
        });
      });
    }

    /**
     * Bab 05: Meja Maket / Diorama 3D Sarana Prasarana + Label Persentase 3D Menempel
     */
    function buildCentralDioramaTable() {
      const table = new THREE.Group();
      table.position.set(0.0, 0.24, -2.5);

      const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
      const topMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.35 });

      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 2.3), topMat);
      tableTop.position.y = 0.85;
      table.add(tableTop);

      // Emerald Trim Rim around table
      const rim = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 2.4), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }));
      rim.position.y = 0.80;
      table.add(rim);

      [[-1.65, -0.95], [1.65, -0.95], [-1.65, 0.95], [1.65, 0.95]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.14), woodMat);
        leg.position.set(lx, 0.41, lz);
        table.add(leg);
      });

      // 4 Animated 3D Architectural Miniatures + Attached 3D Percentage Labels
      const slots = [
        [-1.32, 0.0], // Asrama & Pangan 40%
        [-0.44, 0.0], // Pendidikan & Tahfidz 30%
        [0.44, 0.0],  // Sarana Prasarana 20%
        [1.32, 0.0]   // Kesehatan & Operasional 10%
      ];

      ALLOCATION_ITEMS.forEach((al, idx) => {
        const holder = new THREE.Group();
        holder.position.set(slots[idx][0], 0.94, slots[idx][1]);

        // Pedestal disc
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.40, 0.08, 20),
          new THREE.MeshStandardMaterial({ color: al.hex, roughness: 0.4 })
        );
        disc.position.y = 0.04;
        holder.add(disc);

        // Rotating Architectural Miniature Group
        const mini = new THREE.Group();
        const bHeight = al.percent === null ? 0.42 : 0.28 + (al.percent / 40) * 0.56;
        const bodyMat = new THREE.MeshStandardMaterial({ color: al.hex, roughness: 0.35, metalness: 0.15 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 });

        const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, bHeight, 0.42), bodyMat);
        mainBlock.position.y = 0.08 + bHeight / 2;
        mini.add(mainBlock);

        // Distinct miniature roof/emblem per infrastructure type
        if (idx === 0) {
          // Mini Tropical Home Roof
          const r = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.54), new THREE.MeshStandardMaterial({ color: 0x4b5563 }));
          r.position.y = 0.1 + bHeight;
          mini.add(r);
        } else if (idx === 1) {
          // Mini Open Book / School Crown
          const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.3), roofMat);
          b1.position.set(-0.1, 0.12 + bHeight, 0); b1.rotation.z = 0.25;
          const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.3), roofMat);
          b2.position.set(0.1, 0.12 + bHeight, 0); b2.rotation.z = -0.25;
          mini.add(b1, b2);
        } else if (idx === 2) {
          // Mini Facility Tower & Solar Frame
          const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.25, 10), roofMat);
          t.position.y = 0.2 + bHeight;
          mini.add(t);
        } else {
          // Mini Health Plus Cross
          const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
          const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
          c1.position.y = 0.22 + bHeight; c2.position.y = 0.22 + bHeight;
          mini.add(c1, c2);
        }

        holder.add(mini);
        dioramaModels.push({ mini, baseY: 0, phase: idx * 1.4 });

        // Attached 3D information plaque floating directly above each model
        const lblTex = createDioramaLabelTexture(al);
        const plaque = new THREE.Mesh(
          new THREE.BoxGeometry(0.76, 0.38, 0.03),
          new THREE.MeshStandardMaterial({ map: lblTex, roughness: 0.3 })
        );
        plaque.position.set(0, 0.45 + bHeight + 0.26, 0);
        holder.add(plaque);

        table.add(holder);

        // Both miniature block & plaque are clickable
        const worldAnchor = new THREE.Vector3(slots[idx][0], 1.7 + bHeight, -2.5);
        registerInteractive(mainBlock, {
          title: al.title,
          pinLabel: al.title,
          chapter: 4,
          hotspotPos: worldAnchor,
          onClick: () => openAllocationModal(idx)
        });
        registerInteractive(plaque, {
          title: al.title,
          chapter: 4,
          onClick: () => openAllocationModal(idx)
        });
      });

      scene.add(table);
    }

    /**
     * Bab 06: Papan Mading LED 3D Penyaluran Terbaru (X = -8.1, Z = -5.5)
     */
    function buildLedPenyaluranWall() {
      const mading = new THREE.Group();
      mading.position.set(-8.1, 1.92, -5.5);

      const casing = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 2.38, 4.35),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 })
      );
      mading.add(casing);

      const ledTex = createLedBoardTexture();
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(4.15, 2.22),
        new THREE.MeshStandardMaterial({ map: ledTex, roughness: 0.22, emissive: 0xffffff, emissiveMap: ledTex, emissiveIntensity: 0.28 })
      );
      screen.rotation.y = Math.PI / 2;
      screen.position.x = 0.08;
      mading.add(screen);

      scene.add(mading);

      registerInteractive(screen, {
        title: 'Mading LED Penyaluran Terbaru',
        pinLabel: 'Filter Laporan Penyaluran',
        chapter: 5,
        hotspotPos: new THREE.Vector3(-7.95, 3.18, -5.5),
        onClick: () => openPenyaluranModal('semua')
      });
    }

    /**
     * Bab 07: Atrium Belakang — Lentera Cahaya Hangat & 4 Stand Poster Kampanye 3D
     */
    function buildRearAtriumCampaigns() {
      // Warm Glowing Hanging Lantern Orbs under Skylight
      const orbGeo = new THREE.SphereGeometry(0.16, 14, 14);
      const orbMatGold = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const orbMatLime = new THREE.MeshBasicMaterial({ color: 0xbef264 });
      for (let i = 0; i < 16; i++) {
        const orb = new THREE.Mesh(orbGeo, i % 2 === 0 ? orbMatGold : orbMatLime);
        const x = 1.6 + Math.random() * 5.2;
        const y = 2.7 + Math.random() * 0.8;
        const z = -4.5 - Math.random() * 3.6;
        orb.position.set(x, y, z);
        orb.userData = { baseY: y, phase: Math.random() * 6 };
        scene.add(orb);
        atriumLanterns.push(orb);
      }

      // Four freestanding campaign poster stands face the left-side viewing area.
      const standConfigs = [
        { x: -6.6, z: -7.1, ry: 0.25 },
        { x: -5.0, z: -7.35, ry: 0.45 },
        { x: -3.4, z: -6.95, ry: 0.72 },
        { x: -1.8, z: -5.95, ry: 1.02 }
      ];

      const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 });

      CAMPAIGN_STANDS.forEach((camp, idx) => {
        const st = new THREE.Group();
        const cfg = standConfigs[idx];
        st.position.set(cfg.x, 0.24, cfg.z);
        st.rotation.y = cfg.ry;

        // Weighted floor base & back pole
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.45), frameMat);
        base.position.y = 0.04;
        st.add(base);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.95, 8), frameMat);
        pole.position.set(0, 1.0, -0.08);
        st.add(pole);

        // Crisp 3D Poster Panel
        const posterTex = createCampaignPosterTexture(camp);
        const poster = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 1.88, 0.05),
          new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.32 })
        );
        poster.position.set(0, 1.12, 0);
        st.add(poster);

        scene.add(st);

        registerInteractive(poster, {
          title: `Donasi: ${camp.title}`,
          pinLabel: camp.title,
          chapter: 6,
          hotspotPos: new THREE.Vector3(cfg.x, 2.42, cfg.z),
          onClick: () => openDonationModal(camp.title)
        });
      });
    }

    /**
     * Bab 08: Paviliun Laundry QU di sisi kiri rumah, menghadap halaman depan.
     */
    function buildBackyardLaundryQu() {
      const pav = new THREE.Group();
      pav.position.set(-13.3, 0.0, -5.0);
      pav.rotation.y = 0;

      const wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xf3ebc8, roughness: 0.84 });
      const limeColMat = new THREE.MeshStandardMaterial({ color: 0x7ee82a, roughness: 0.45 });
      const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55 });
      const tileMat = new THREE.MeshStandardMaterial({ map: createTileTexture('#dfc8a6', '#cbb18b', 8, 5), roughness: 0.45 });

      // Pavilion Floor Deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 5.4), tileMat);
      deck.position.y = 0.12;
      pav.add(deck);

      // Cream Back Wall & Canopy Roof
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.6, 0.24), wallCreamMat);
      backWall.position.set(0, 2.0, -2.4);
      pav.add(backWall);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.18, 6.0), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.5 }));
      roof.position.set(0, 3.9, 0);
      pav.add(roof);

      const customerApron = new THREE.Mesh(
        new THREE.BoxGeometry(8.8, 0.14, 3.3),
        new THREE.MeshStandardMaterial({ map: createTileTexture('#f5f3ed', '#c5c2ba', 7, 3), roughness: 0.24 })
      );
      customerApron.position.set(0, 0.07, 4.0);
      pav.add(customerApron);

      const fascia = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.24, 0.12), fasciaMat);
      fascia.position.set(0, 3.76, 2.95);
      pav.add(fascia);

      // 4 Matching Lime Green Columns
      [[-4.0, 2.4], [4.0, 2.4], [-4.0, -2.4], [4.0, -2.4]].forEach(([px, pz]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.65, 0.32), limeColMat);
        col.position.set(px, 2.04, pz);
        pav.add(col);
      });

      // Five customers waiting in a spaced queue to make the unit feel active.
      const people = [
        { x: -3.05, z: 3.7, kurta2: '#2563eb', kurta3: '#7dd3fc', sirwal: '#334155', skin: '#d8a47f', scale: 0.96 },
        { x: -1.55, z: 4.25, kurta2: '#0f766e', kurta3: '#5eead4', sirwal: '#1f2937', skin: '#c98d68', scale: 1.02 },
        { x: 0.0, z: 3.75, kurta2: '#c2410c', kurta3: '#facc15', sirwal: '#374151', skin: '#e7b98e', scale: 0.94, basket: true },
        { x: 1.55, z: 4.25, kurta2: '#7c3aed', kurta3: '#c4b5fd', sirwal: '#44403c', skin: '#d5a17e', scale: 1.0 },
        { x: 3.05, z: 3.7, kurta2: '#15803d', kurta3: '#a3e635', sirwal: '#1e293b', skin: '#c68a67', scale: 0.98, basket: true }
      ];

      laundryCharacters = [];
      people.forEach((person) => {
        const customer = window.createKurta3WarnaCharacter(THREE, {
          pattern: 'chestBlock',
          proportion: 'adult',
          sleeveMode: 'long',
          wearSocks: true,
          animation: 'idle',
          colors: {
            kurta1: '#f5f1e6',
            kurta2: person.kurta2,
            kurta3: person.kurta3,
            sirwal: person.sirwal,
            shoes: '#1b1817',
            peci: '#12141a',
            socks: '#1f2633',
            skin: person.skin
          }
        });
        customer.setAnimation('idle');
        customer.setPlaying(false);

        if (person.basket) {
          const basket = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.24, 0.3),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 })
          );
          basket.position.set(0.3, 0.56, 0.1);
          customer.group.add(basket);
        }

        customer.group.position.set(person.x, 0.1, person.z);
        customer.group.rotation.y = Math.PI;
        customer.group.scale.setScalar(person.scale);
        customer.update(0.016);
        pav.add(customer.group);
        laundryCharacters.push(customer);
      });

      // Large Top Signboard: "LAUNDRY QU — Unit Usaha Markaz Yatim Duafa Qurani"
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 1.35, 0.12),
        new THREE.MeshStandardMaterial({ map: createLaundrySignTexture(false), roughness: 0.32 })
      );
      signMesh.position.set(0, 3.15, 2.55);
      pav.add(signMesh);

      registerInteractive(signMesh, {
        title: cleanText(getBusinessEntries()[0]?.nama, 'Informasi unit usaha'),
        pinLabel: 'Info unit usaha',
        chapter: 8,
        hotspotPos: pav.localToWorld(new THREE.Vector3(0, 3.45, 2.55)),
        onClick: () => openLaundryModal()
      });

      // Wall-mounted information board for unit-usaha details.
      const promoMesh = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 1.18, 0.08),
        new THREE.MeshStandardMaterial({ map: createLaundrySignTexture(true), roughness: 0.35 })
      );
      promoMesh.position.set(0.3, 2.75, -2.22);
      pav.add(promoMesh);

      registerInteractive(promoMesh, {
        title: cleanText(getBusinessEntries()[0]?.deskripsi, 'Informasi unit usaha'),
        chapter: 8,
        onClick: () => openLaundryModal()
      });

      // 2 Detailed 3D Front-Load Washing Machines with Spinning Drums
      const washerBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.6, roughness: 0.25 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42, metalness: 0.85, roughness: 0.1 });

      [-1.35, 0.85].forEach((wx, idx) => {
        const wGroup = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.72, 1.25), washerBodyMat);
        box.position.y = 0.86;
        wGroup.add(box);

        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.28, 0.06), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
        panel.position.set(0, 1.56, 0.62);
        wGroup.add(panel);

        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7ee82a }));
        led.position.set(0.52, 1.56, 0.66);
        wGroup.add(led);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 12, 24), rimMat);
        rim.position.set(0, 0.84, 0.64);
        wGroup.add(rim);

        // Spinning Drum with colorful clothes
        const drum = new THREE.Group();
        drum.position.set(0, 0.84, 0.56);
        const drumBack = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.6 }));
        drumBack.rotation.x = Math.PI / 2;
        drum.add(drumBack);

        [0x7ee82a, 0xfacc15, 0x38bdf8].forEach((col, k) => {
          const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.12), new THREE.MeshStandardMaterial({ color: col }));
          const a = (k / 3) * Math.PI * 2;
          cloth.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.04);
          drum.add(cloth);
        });
        drum.userData = { speed: 2.8 + idx * 0.6 };
        wGroup.add(drum);
        washingDrums.push(drum);

        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.41, 20), glassMat);
        glass.position.set(0, 0.84, 0.67);
        wGroup.add(glass);

        wGroup.position.set(wx, 0.24, -1.25);
        pav.add(wGroup);

        registerInteractive(box, {
          title: 'Unit usaha yayasan',
          chapter: 8,
          onClick: () => openLaundryModal()
        });
      });

      // Neat Shelf with Stacked Folded Clothes on Right Side
      const shelf = new THREE.Group();
      shelf.position.set(2.9, 0.24, -1.2);
      const rackWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 });
      const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.35, 0.7), rackWood);
      rackBase.position.y = 0.67;
      shelf.add(rackBase);
      [0xffffff, 0x38bdf8, 0xfef08a, 0x86efac].forEach((cHex, i) => {
        const pile = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.44), new THREE.MeshStandardMaterial({ color: cHex }));
        pile.position.set(i % 2 === 0 ? -0.28 : 0.28, 1.43 + Math.floor(i / 2) * 0.18, 0);
        shelf.add(pile);
      });
      pav.add(shelf);

      // Iridescent Floating 3D Soap Bubbles
      const bubbleGeo = new THREE.SphereGeometry(0.14, 14, 14);
      const bubbleMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.5,
        metalness: 0.8,
        roughness: 0.05
      });
      for (let i = 0; i < 20; i++) {
        const b = new THREE.Mesh(bubbleGeo, bubbleMat);
        const bx = (Math.random() - 0.5) * 5.4;
        const by = 0.8 + Math.random() * 2.8;
        const bz = (Math.random() - 0.5) * 3.2;
        b.position.set(bx, by, bz);
        b.scale.setScalar(0.55 + Math.random() * 0.9);
        b.userData = { baseX: bx, speed: 0.42 + Math.random() * 0.45, phase: Math.random() * 6 };
        pav.add(b);
        soapBubbles.push(b);
      }

      scene.add(pav);
    }

    /**
     * Bab 09: Samping Rumah — Kotak Surat 3D Interaktif & Plang Kayu/Dinding
     */
    function buildSideYardMailbox() {
      const zone = new THREE.Group();
      zone.position.set(10.8, 0, 2.2);

      // Matching Cream & Lime Garden Sign beside Mailbox
      const signGroup = new THREE.Group();
      signGroup.position.set(-1.35, 0, -0.45);
      signGroup.rotation.y = Math.PI * 0.28;

      const sPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.95, 0.12), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      sPost.position.y = 0.97;
      signGroup.add(sPost);

      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 0.82, 0.08),
        new THREE.MeshStandardMaterial({ map: createMailboxSignTexture(), roughness: 0.35 })
      );
      signBoard.position.y = 1.95;
      signGroup.add(signBoard);
      zone.add(signGroup);

      // CHARMING 3D STANDING MAILBOX (Emerald-Lime & Yellow Accents)
      const mbGroup = new THREE.Group();
      mbGroup.rotation.y = Math.PI * 0.28;

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.38, 0.2), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 }));
      post.position.y = 0.69;
      mbGroup.add(post);

      const boxMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.25 });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.5 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 1.04), boxMat);
      body.position.set(0, 1.59, 0);
      mbGroup.add(body);

      const topArch = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.04, 20, 1, false, 0, Math.PI), boxMat);
      topArch.rotation.z = Math.PI / 2;
      topArch.rotation.y = Math.PI / 2;
      topArch.position.set(0, 1.80, 0);
      mbGroup.add(topArch);

      const limeStripe = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.07, 1.06), new THREE.MeshStandardMaterial({ color: 0x7ee82a }));
      limeStripe.position.set(0, 1.42, 0);
      mbGroup.add(limeStripe);

      // Hinged Front Lid
      mailboxLidPivot = new THREE.Group();
      mailboxLidPivot.position.set(0, 1.41, 0.52);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.60, 0.06), trimMat);
      lid.position.set(0, 0.30, 0);
      mailboxLidPivot.add(lid);
      mbGroup.add(mailboxLidPivot);

      // Red Side Flag
      mailboxFlagPivot = new THREE.Group();
      mailboxFlagPivot.position.set(0.37, 1.66, 0.12);
      const fStick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.50, 0.05), trimMat);
      fStick.position.y = 0.23;
      const fHead = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.26), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      fHead.position.set(0, 0.44, 0.1);
      mailboxFlagPivot.add(fStick, fHead);
      mailboxFlagPivot.rotation.x = -Math.PI / 2;
      mbGroup.add(mailboxFlagPivot);

      // Floating 3D White-Gold Envelope
      envelopeMesh = new THREE.Group();
      const envBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.30, 0.04), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
      const envSeal = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      envSeal.position.set(0, 0, 0.03);
      envelopeMesh.add(envBody, envSeal);
      envelopeMesh.position.set(0, 1.72, 1.32);
      mbGroup.add(envelopeMesh);

      // Golden Star Sparkles Burst System
      const sCount = 50;
      const sGeo = new THREE.BufferGeometry();
      const sPos = new Float32Array(sCount * 3);
      mailboxAnim.velocities = [];
      for (let i = 0; i < sCount; i++) {
        sPos[i * 3] = 0; sPos[i * 3 + 1] = 1.7; sPos[i * 3 + 2] = 0.55;
        mailboxAnim.velocities.push({
          vx: (Math.random() - 0.5) * 3.6,
          vy: 1.2 + Math.random() * 3.2,
          vz: (Math.random() - 0.5) * 3.6
        });
      }
      sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      mailboxSparkles = new THREE.Points(sGeo, new THREE.PointsMaterial({
        size: 0.26,
        map: createSoftGlowTex(),
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        depthWrite: false
      }));
      mbGroup.add(mailboxSparkles);

      zone.add(mbGroup);
      scene.add(zone);

      // Both Mailbox & Signboard open the Mailbox Form Modal
      registerInteractive(body, {
        title: 'Kotak Surat Yayasan',
        pinLabel: 'Klik untuk Kirim Pesan',
        chapter: 9,
        hotspotPos: new THREE.Vector3(10.8, 2.38, 2.2),
        onClick: () => openMailboxModal()
      });
      registerInteractive(signBoard, {
        title: 'Plang Pesan & Konsultasi',
        chapter: 9,
        onClick: () => openMailboxModal()
      });
    }

    /* ============================================================
       5. RAYCASTER HOVER, CLICK & TOUCH HANDLING
       ============================================================ */
    function setupInteractions() {
      const canvas = document.getElementById('scene-canvas');
      const tooltip = document.getElementById('cursor-tooltip');
      const ctTitle = document.getElementById('ct-title');

      function updatePointer(clientX, clientY) {
        pointerClient.x = clientX;
        pointerClient.y = clientY;
        pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
        pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        parallaxX = pointerNDC.x;
        parallaxY = pointerNDC.y;
      }

      window.addEventListener('mousemove', (e) => {
        updatePointer(e.clientX, e.clientY);

        // If any modal is open, hide tooltip
        if (isAnyModalOpen()) {
          clearHover();
          return;
        }

        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);

        if (hits.length > 0 && hits[0].distance < 28) {
          const rec = hits[0].object.userData.interactiveRecord;
          if (rec) {
            if (hoveredRecord !== rec) {
              clearHover();
              hoveredRecord = rec;
              if (rec.mesh.material && rec.mesh.material.emissive) {
                rec.mesh.material.emissive.setHex(0x4ade80);
                rec.mesh.material.emissiveIntensity = 0.25;
              }
            }
            document.body.style.cursor = 'pointer';
            ctTitle.textContent = rec.title;
            tooltip.style.left = `${Math.min(window.innerWidth - 190, e.clientX)}px`;
            tooltip.style.top = `${Math.min(window.innerHeight - 64, e.clientY)}px`;
            tooltip.classList.add('visible');
            return;
          }
        }
        clearHover();
      });

      function clearHover() {
        if (hoveredRecord && hoveredRecord.mesh.material && hoveredRecord.mesh.material.emissive) {
          if (hoveredRecord.baseEmissive) hoveredRecord.mesh.material.emissive.copy(hoveredRecord.baseEmissive);
          hoveredRecord.mesh.material.emissiveIntensity = hoveredRecord.baseEmissiveIntensity;
        }
        hoveredRecord = null;
        document.body.style.cursor = 'default';
        tooltip.classList.remove('visible');
      }

      // Click / Tap on 3D Canvas
      let downX = 0, downY = 0;
      canvas.addEventListener('pointerdown', (e) => {
        downX = e.clientX;
        downY = e.clientY;
      });
      canvas.addEventListener('pointerup', (e) => {
        if (isAnyModalOpen()) return;
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist > 10) return; // ignore scroll drags

        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0 && hits[0].distance < 28) {
          const rec = hits[0].object.userData.interactiveRecord;
          if (rec && rec.onClick) {
            clearHover();
            rec.onClick();
          }
        }
      });
    }

    function isAnyModalOpen() {
      return (
        !document.getElementById('detail-modal').classList.contains('hidden') ||
        !document.getElementById('mailbox-modal').classList.contains('hidden')
      );
    }

    /* ============================================================
       6. CONTINUOUS ANIMATION LOOP + PROJECTED 3D HOTSPOTS
       ============================================================ */
    let curCamPos = new THREE.Vector3(0.0, 2.25, 22.8);
    let curCamLook = new THREE.Vector3(0.0, 1.85, 7.2);
    const projVec = new THREE.Vector3();

    function animate() {
      requestAnimationFrame(animate);
      if (!renderer || !scene || !camera) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      // Smooth damped scroll progress
      const damp = 1 - Math.exp(-7.2 * dt);
      smoothScrollNorm += (targetScrollNorm - smoothScrollNorm) * damp;
      const sceneT = smoothScrollNorm * 9.0;

      // Camera Choreography + Subtle Parallax
      const targetPose = sampleCamera(sceneT);
      const pAmt = window.innerWidth < 768 ? 0.06 : 0.25;
      targetPose.pos.x += parallaxX * pAmt;
      targetPose.pos.y += parallaxY * (pAmt * 0.55);

      curCamPos.lerp(targetPose.pos, damp);
      curCamLook.lerp(targetPose.look, damp);
      camera.position.copy(curCamPos);
      camera.lookAt(curCamLook);

      // 1. Drifting Clouds
      cloudGroups.forEach((cg) => {
        cg.position.x += dt * cg.userData.speed;
        if (cg.position.x > 46) cg.position.x = -46;
      });

      // 2. Scene 0 -> Scene 1: Both Blue-Yellow Doors Open & Child Walks Inside!
      if (leftDoorPivot && rightDoorPivot && childGroup) {
        const doorProg = THREE.MathUtils.clamp((sceneT - 0.06) / 0.42, 0, 1);
        const easedDoor = doorProg * doorProg * (3 - 2 * doorProg);
        leftDoorPivot.rotation.y = easedDoor * (Math.PI * 0.58);
        rightDoorPivot.rotation.y = -easedDoor * (Math.PI * 0.58);

        const walkProg = THREE.MathUtils.clamp((sceneT - 0.05) / 0.85, 0, 1);
        const isWalking = walkProg > 0.02 && walkProg < 0.96;

        childGroup.position.z = THREE.MathUtils.lerp(14.5, 3.65, walkProg);
        childGroup.position.x = THREE.MathUtils.lerp(0.55, -1.25, walkProg);
        const baseFloorY = childGroup.position.z < 10.9 ? 0.24 : 0.04;

        if (walkProg <= 0.02) {
          // Scene 0: Facing viewer cheerfully waving
          childGroup.rotation.y = THREE.MathUtils.lerp(childGroup.rotation.y, 0.08, 0.12);
          childGroup.position.y = baseFloorY;
          childCharacter.setAnimation('wave');
        } else if (isWalking) {
          // Walking into the house
          childGroup.rotation.y = THREE.MathUtils.lerp(childGroup.rotation.y, Math.PI, 0.16);
          childGroup.position.y = baseFloorY;
          childCharacter.setAnimation('walk');
        } else {
          // Inside foyer beside Papan Profil welcoming viewer
          childGroup.rotation.y = THREE.MathUtils.lerp(childGroup.rotation.y, 0.45, 0.1);
          childGroup.position.y = 0.24;
          childCharacter.setAnimation('wave');
        }
        childCharacter.update(dt);
      }

      dormitoryCharacters.forEach((character) => character.update(dt));
      laundryCharacters.forEach((character) => character.update(dt));

      // 3. Scene 4: Gently Rotating & Floating Diorama Miniatures
      dioramaModels.forEach((d) => {
        d.mini.rotation.y = elapsed * 0.55 + d.phase;
        d.mini.position.y = Math.sin(elapsed * 2.0 + d.phase) * 0.04;
      });

      // 4. Scene 6: Floating Atrium Lantern Orbs
      atriumLanterns.forEach((orb) => {
        orb.position.y = orb.userData.baseY + Math.sin(elapsed * 1.4 + orb.userData.phase) * 0.16;
      });

      // 5. Scene 8: Laundry QU Spinning Drums & Soap Bubbles
      washingDrums.forEach((dr) => { dr.rotation.z -= dt * dr.userData.speed; });
      soapBubbles.forEach((b) => {
        b.position.y += dt * b.userData.speed;
        b.position.x = b.userData.baseX + Math.sin(elapsed * 1.6 + b.userData.phase) * 0.25;
        if (b.position.y > 3.7) b.position.y = 0.7;
      });

      // 6. Scene 9: Interactive 3D Kotak Surat & Envelope Flight
      if (mailboxLidPivot && mailboxFlagPivot && envelopeMesh) {
        const atScene9 = sceneT > 8.55;
        if (mailboxAnim.state === 'idle') {
          const targetLid = atScene9 ? Math.PI * 0.56 : 0;
          const targetFlag = atScene9 ? 0 : -Math.PI / 2;
          mailboxLidPivot.rotation.x += (targetLid - mailboxLidPivot.rotation.x) * 0.08;
          mailboxFlagPivot.rotation.x += (targetFlag - mailboxFlagPivot.rotation.x) * 0.09;
          envelopeMesh.visible = true;
          envelopeMesh.scale.setScalar(1);
          envelopeMesh.position.set(0, 1.72 + Math.sin(elapsed * 2.8) * 0.08, 1.32);
          envelopeMesh.rotation.y = Math.sin(elapsed * 1.5) * 0.16;
          envelopeMesh.rotation.x = 0;
        } else if (mailboxAnim.state === 'flying') {
          mailboxAnim.timer += dt;
          const p = Math.min(mailboxAnim.timer / 0.85, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          envelopeMesh.position.set(0, 1.72 + Math.sin(p * Math.PI) * 0.24, THREE.MathUtils.lerp(1.32, 0.05, ease));
          envelopeMesh.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.4, ease);
          envelopeMesh.scale.setScalar(THREE.MathUtils.lerp(1, 0.6, ease));
          if (p >= 1) {
            envelopeMesh.visible = false;
            mailboxAnim.state = 'closing';
            mailboxAnim.timer = 0;
            const arr = mailboxSparkles.geometry.attributes.position.array;
            for (let i = 0; i < arr.length; i += 3) {
              arr[i] = 0; arr[i + 1] = 1.7; arr[i + 2] = 0.55;
            }
            mailboxSparkles.geometry.attributes.position.needsUpdate = true;
            mailboxSparkles.material.opacity = 1;
          }
        } else if (mailboxAnim.state === 'closing') {
          mailboxAnim.timer += dt;
          mailboxLidPivot.rotation.x += (0 - mailboxLidPivot.rotation.x) * 0.22;
          mailboxFlagPivot.rotation.x = Math.sin(mailboxAnim.timer * 18) * 0.35;

          const arr = mailboxSparkles.geometry.attributes.position.array;
          for (let i = 0; i < mailboxAnim.velocities.length; i++) {
            const v = mailboxAnim.velocities[i];
            arr[i * 3] += v.vx * dt;
            arr[i * 3 + 1] += (v.vy - mailboxAnim.timer * 3.8) * dt;
            arr[i * 3 + 2] += v.vz * dt;
          }
          mailboxSparkles.geometry.attributes.position.needsUpdate = true;
          mailboxSparkles.material.opacity = Math.max(0, 1 - mailboxAnim.timer / 1.7);

          if (mailboxAnim.timer >= 2.2) {
            mailboxAnim.state = 'done';
            mailboxFlagPivot.rotation.x = 0;
          }
        } else if (mailboxAnim.state === 'done') {
          mailboxLidPivot.rotation.x += (0 - mailboxLidPivot.rotation.x) * 0.15;
          mailboxFlagPivot.rotation.x = Math.sin(elapsed * 4) * 0.1;
        }
      }

      renderer.render(scene, camera);

      // 7. Project Tiny Pulsing Hotspot Pins to Exact 3D Object Positions (Only for Current Chapter)
      const modalOpen = isAnyModalOpen();
      const w = window.innerWidth;
      const h = window.innerHeight;
      hotspotDefs.forEach((hs) => {
        const show = !modalOpen && Math.abs(sceneT - hs.chapter) < 0.42;
        if (!show) {
          hs.el.style.display = 'none';
          return;
        }
        projVec.copy(hs.worldPos).project(camera);
        if (projVec.z > 1) {
          hs.el.style.display = 'none';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        if (sx < 16 || sx > w - 16 || sy < 56 || sy > h - 56) {
          hs.el.style.display = 'none';
          return;
        }
        hs.el.style.display = 'flex';
        hs.el.style.left = `${sx}px`;
        hs.el.style.top = `${sy}px`;
      });
    }

    function onResize() {
      if (!camera || !renderer) return;
      camera.fov = window.innerWidth < 768 ? 58 : 46;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    }

    /* ============================================================
       7. SCROLL CONTROLLER & MINIMAL HUD UPDATES
       ============================================================ */
    function handleScroll() {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetScrollNorm = Math.max(0, Math.min(1, window.scrollY / maxScroll));

      const fill = document.getElementById('rail-fill');
      if (fill) fill.style.height = `${(targetScrollNorm * 100).toFixed(1)}%`;

      const nearest = Math.round(targetScrollNorm * 9);
      if (nearest !== activeChapter) {
        updateChapterHUD(nearest);
      }
    }

    function updateChapterHUD(idx) {
      activeChapter = Math.max(0, Math.min(9, idx));

      document.getElementById('hud-bab-badge').textContent = `${String(activeChapter + 1).padStart(2, '0')}/10`;
      document.getElementById('hud-bab-title').textContent = CHAPTERS[activeChapter].title;

      // Show Hero Bottom Dock ONLY in Bab 01
      const dock = document.getElementById('hero-bottom-dock');
      if (dock) dock.classList.toggle('hidden-dock', activeChapter !== 0);

      // Show Libur Asrama Putri Summary Dock ONLY in Bab 04 (Kegiatan)
      const kegiatanDock = document.getElementById('kegiatan-libur-dock');
      if (kegiatanDock) kegiatanDock.classList.toggle('hidden-dock', activeChapter !== 3);

      // Update Nav Active Pills
      document.querySelectorAll('.nav-link-btn').forEach((b) => {
        b.classList.toggle('active', parseInt(b.getAttribute('data-nav'), 10) === activeChapter);
      });

      // Update Right Rail Dots
      document.querySelectorAll('.rail-dot').forEach((d) => {
        const i = parseInt(d.getAttribute('data-rail'), 10);
        if (i === activeChapter) {
          d.className = 'rail-dot w-3 h-3 rounded-full bg-yellow-300 scale-125 shadow-[0_0_10px_#facc15] transition-all cursor-pointer';
        } else if (i < activeChapter) {
          d.className = 'rail-dot w-2.5 h-2.5 rounded-full bg-lime-400 transition-all cursor-pointer';
        } else {
          d.className = 'rail-dot w-2.5 h-2.5 rounded-full bg-white/35 hover:bg-lime-300 transition-all cursor-pointer';
        }
      });

      document.getElementById('btn-prev').disabled = activeChapter === 0;
      document.getElementById('btn-next').disabled = activeChapter === 9;
    }

    function scrollToScene(idx) {
      const targetIdx = Math.max(0, Math.min(9, idx));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: (targetIdx / 9) * maxScroll, behavior: 'smooth' });
    }

    function stepScene(delta) {
      scrollToScene(activeChapter + delta);
    }

    /* ============================================================
       8. DETAIL MODALS (TRIGGERED DIRECTLY FROM 3D OBJECT CLICKS)
       ============================================================ */
    function showDetailModal(badge, title, bodyHTML, canvasPainter = null) {
      document.getElementById('dm-badge').textContent = badge;
      document.getElementById('dm-title').textContent = title;
      document.getElementById('dm-body').innerHTML = bodyHTML;

      const wrap = document.getElementById('dm-canvas-wrap');
      const cv = document.getElementById('dm-canvas');
      if (canvasPainter) {
        wrap.classList.remove('hidden');
        canvasPainter(cv);
      } else {
        wrap.classList.add('hidden');
      }

      const m = document.getElementById('detail-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeDetailModal() {
      const m = document.getElementById('detail-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function drawInventoryBoard() {
      if (!inventoryBoardCanvas || !inventoryBoardTexture) return;

      const ctx = inventoryBoardCanvas.getContext('2d');
      if (!ctx) {
        console.error('Browser tidak dapat menggambar papan inventaris 3D.');
        return;
      }

      ctx.clearRect(0, 0, inventoryBoardCanvas.width, inventoryBoardCanvas.height);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 1024, 720);
      ctx.fillStyle = '#166534';
      ctx.fillRect(0, 0, 1024, 130);
      ctx.strokeStyle = '#d4a843';
      ctx.lineWidth = 12;
      ctx.strokeRect(12, 12, 1000, 696);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.font = '800 48px Arial, sans-serif';
      ctx.fillText('INVENTARIS ASRAMA', 512, 82);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 32px Arial, sans-serif';
      ctx.fillText('Ringkasan kondisi barang', 56, 184);

      if (inventoryDataStatus === 'loading') {
        ctx.fillStyle = '#475569';
        ctx.font = '600 30px Arial, sans-serif';
        ctx.fillText('Memuat data inventaris...', 56, 260);
      } else if (inventoryDataStatus === 'error') {
        ctx.fillStyle = '#b91c1c';
        ctx.font = '600 28px Arial, sans-serif';
        ctx.fillText('Data tidak dapat dimuat. Coba kembali nanti.', 56, 260, 900);
      } else if (inventoryItems.length === 0) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 30px Arial, sans-serif';
        ctx.fillText('Belum ada data inventaris.', 56, 260);
      } else {
        const totals = { 'Baik': 0, 'Perlu Perbaikan': 0, 'Rusak': 0 };
        inventoryItems.forEach((item) => {
          if (Object.prototype.hasOwnProperty.call(totals, item.kondisi)) {
            totals[item.kondisi] += Number(item.jumlah) || 0;
          }
        });

        const statusRows = [
          { label: 'Baik', color: '#16a34a' },
          { label: 'Perlu Perbaikan', color: '#d97706' },
          { label: 'Rusak', color: '#dc2626' }
        ];
        statusRows.forEach((status, index) => {
          const x = 56 + index * 310;
          ctx.fillStyle = status.color;
          ctx.fillRect(x, 220, 280, 82);
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 22px Arial, sans-serif';
          ctx.fillText(status.label, x + 18, 250, 245);
          ctx.font = '800 30px Arial, sans-serif';
          ctx.fillText(String(totals[status.label]), x + 18, 284);
        });

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 28px Arial, sans-serif';
        ctx.fillText(`Daftar barang (${inventoryItems.length})`, 56, 366);
        ctx.font = '600 23px Arial, sans-serif';
        inventoryItems.slice(0, 4).forEach((item, index) => {
          const label = `${String(item.nama_barang || 'Barang').slice(0, 32)} · ${Number(item.jumlah) || 0} · ${item.kondisi || '—'}`;
          ctx.fillStyle = item.kondisi === 'Rusak' ? '#b91c1c' : item.kondisi === 'Perlu Perbaikan' ? '#92400e' : '#166534';
          ctx.fillText(label, 68, 420 + index * 54, 885);
        });
        if (inventoryItems.length > 4) {
          ctx.fillStyle = '#475569';
          ctx.font = '600 20px Arial, sans-serif';
          ctx.fillText(`+ ${inventoryItems.length - 4} barang lainnya`, 68, 648);
        }
      }

      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.font = '700 22px Arial, sans-serif';
      ctx.fillText('KLIK PAPAN UNTUK DETAIL', 512, 678);
      inventoryBoardTexture.needsUpdate = true;
    }

    function startInventoryDataSubscription() {
      import('./inventory-public.js')
        .then(({ subscribePublicInventory }) => {
          subscribePublicInventory((items) => {
            inventoryItems = items;
            inventoryDataStatus = 'ready';
            drawInventoryBoard();
          }, (error) => {
            console.error('Gagal memuat data publik inventaris:', error);
            inventoryDataStatus = 'error';
            drawInventoryBoard();
          });
        })
        .catch((error) => {
          console.error('Gagal memulai pemantauan inventaris publik:', error);
          inventoryDataStatus = 'error';
          drawInventoryBoard();
        });
    }

    function openInventoryModal() {
      let body;
      if (inventoryDataStatus === 'loading') {
        body = '<p>Data inventaris sedang dimuat. Silakan coba kembali sebentar lagi.</p>';
      } else if (inventoryDataStatus === 'error') {
        body = '<p class="text-red-700">Data inventaris belum dapat dimuat. Silakan coba kembali nanti.</p>';
      } else if (inventoryItems.length === 0) {
        body = '<p>Belum ada data inventaris yang ditampilkan.</p>';
      } else {
        const statusStyles = {
          'Baik': 'bg-emerald-100 text-emerald-800',
          'Perlu Perbaikan': 'bg-amber-100 text-amber-800',
          'Rusak': 'bg-red-100 text-red-800'
        };
        const rows = inventoryItems.map((item) => {
          return `
            <article class="rounded-2xl border border-slate-200 bg-white p-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 class="font-bold text-slate-900">${escapeHTML(cleanText(item.nama_barang))}</h4>
                  <p class="mt-1 text-slate-600">${escapeHTML(cleanText(item.lokasi))} · Jumlah ${escapeHTML(item.jumlah)}</p>
                </div>
                <span class="rounded-full px-3 py-1 text-xs font-bold ${statusStyles[item.kondisi] || 'bg-slate-100 text-slate-700'}">${escapeHTML(cleanText(item.kondisi))}</span>
              </div>
            </article>`;
        }).join('');
        body = `<div class="space-y-3">${rows}</div><p class="text-xs text-slate-500">Informasi ini hanya memuat kondisi inventaris yang dipublikasikan.</p>`;
      }
      showDetailModal('Inventaris Asrama', 'Kondisi Inventaris Terkini', body);
    }

    // Bab 01 & 02: Profil & Struktur Lengkap
    function openProfileModal() {
      const { website = {}, profile = {}, pengurus = [] } = window.homepageContent || {};
      const boardHTML = pengurus.length
        ? `<ul class="list-disc pl-5">${pengurus.map((person) => `<li>${escapeHTML(cleanText(person.nama))} — ${escapeHTML(cleanText(person.jabatan))}</li>`).join('')}</ul>`
        : `<p>${DATA_UNAVAILABLE}</p>`;
      const body = `
        <p class="text-slate-700">${escapeHTML(cleanText(profile.sejarah))}</p>
        <div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5 text-xs sm:text-sm">
          <div><span class="text-slate-500">Alamat:</span> <strong class="text-slate-900">${escapeHTML(cleanText(website.alamat))}</strong></div>
          <div><span class="text-slate-500">Visi:</span> <strong class="text-slate-900">${escapeHTML(cleanText(profile.visi))}</strong></div>
          <div><span class="text-slate-500">Misi:</span> <strong class="text-slate-900">${escapeHTML(cleanText(profile.misi))}</strong></div>
        </div>
        <div>
          <h4 class="font-display font-bold text-slate-900 mb-2">Pengurus Yayasan</h4>
          ${boardHTML}
        </div>
      `;
      showDetailModal('Profil Lembaga', cleanText(website.nama_yayasan), body, (cv) => {
        cv.width = 1024; cv.height = 700;
        paintProfileBoardCanvas(cv);
      });
    }

    // Bab 03: Lightbox Detail Legalitas
    function openLegalitasModal(idx) {
      const doc = LEGALITAS_DOCS[idx];
      if (!doc || doc.noData) {
        showDetailModal('Legalitas', 'Informasi legalitas', `<p>${DATA_UNAVAILABLE}</p>`);
        return;
      }
      const body = `
        ${doc.imageUrl ? `<img src="${escapeHTML(doc.imageUrl)}" alt="${escapeHTML(doc.title)}" class="w-full rounded-xl border border-slate-200" loading="lazy">` : ''}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-slate-100 p-4 text-xs sm:text-sm">
          <div><span class="text-slate-500 block">Dokumen</span><strong class="text-slate-900">${escapeHTML(doc.title)}</strong></div>
          <div><span class="text-slate-500 block">Nomor / Keterangan</span><strong class="text-slate-900">${escapeHTML(doc.number)}</strong></div>
        </div>
      `;
      showDetailModal(`Legalitas • ${doc.badge}`, doc.title, body, (cv) => {
        cv.width = 1024; cv.height = 768;
        paintCertificateCanvas(cv, doc);
      });
    }

    // Bab 04: Lightbox Detail Kegiatan & Jadwal
    function openKegiatanModal(idx) {
      const item = KEGIATAN_ITEMS[idx];
      const liburAsramaCard = `
        <div class="mt-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 p-4 text-white shadow-md">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-400/20 text-amber-200 border border-amber-300/40">Agenda Khusus Asrama Putri</span>
            <span class="text-[11px] font-semibold text-emerald-200">19 Des 2026 – 10 Jan 2027</span>
          </div>
          <h4 class="font-display font-bold text-base text-amber-200">Libur Asrama Putri Abu Darda</h4>
          <p class="text-xs text-slate-200 mt-1 leading-relaxed">Jadwal tetap 3 gelombang × 7 hari untuk 11 anak putri (2 SD, 4 SMP, 5 SMA), SOP &amp; Tata Tertib Manhaj Salaf, batas serah-terima Sabtu 08.00 – Jumat 16.00 WIB, serta Rihlah Besar (9 Jan 2027).</p>
          <a href="./libur-asrama.html" class="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-300 to-emerald-300 hover:brightness-105 shadow">
            <span>Buka Halaman Libur Asrama</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      `;
      if (!item || item.noData) {
        showDetailModal('Kegiatan & Program', 'Informasi Kegiatan Yayasan', `<p>${DATA_UNAVAILABLE}</p>${liburAsramaCard}`);
        return;
      }
      const body = `
        ${item.imageUrl ? `<img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.title)}" class="w-full rounded-xl border border-slate-200" loading="lazy">` : ''}
        <p>${escapeHTML(item.desc)}</p>
        ${liburAsramaCard}
      `;
      showDetailModal(`Program • ${item.tag}`, item.title, body, (cv) => {
        cv.width = 1024; cv.height = 768;
        paintActivityCanvas(cv, item, idx);
      });
    }

    // Bab 05: Modal Transparansi & Grafik Rincian Dana (SVG Donut + Interactive Switcher)
    function openAllocationModal(selectedIdx = 0) {
      const active = ALLOCATION_ITEMS[selectedIdx];
      if (!active || active.noData) {
        showDetailModal('Transparansi', 'Alokasi dana', `<p>${DATA_UNAVAILABLE}</p>`);
        return;
      }

      const body = `
        <div class="rounded-2xl bg-slate-50 p-4 border border-slate-200 space-y-3">
          <h4 class="font-display font-extrabold text-lg text-slate-900">${escapeHTML(active.title)}</h4>
          <p class="text-xs sm:text-sm text-slate-600">${escapeHTML(active.desc)}</p>
          <p><strong>Penerimaan:</strong> ${escapeHTML(active.received)}</p>
          <p><strong>Penyaluran:</strong> ${escapeHTML(active.amount)}</p>
        </div>
      `;
      showDetailModal('Transparansi', active.title, body);
    }

    // Bab 06: Modal Aktivitas Penyaluran dengan Filter Kategori
    function openPenyaluranModal(filter = 'semua') {
      const listHTML = PENYALURAN_LIST.map((p) => `
        <div class="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-100 text-emerald-800">${escapeHTML(p.badge)}</span>
            <span class="text-xs text-slate-500 font-medium">${escapeHTML(p.date)}</span>
          </div>
          <div class="flex items-baseline justify-between gap-2">
            <h4 class="font-display font-extrabold text-base text-slate-900">${escapeHTML(p.title)}</h4>
            <strong class="font-display text-sm text-emerald-700 shrink-0">${escapeHTML(p.amount)}</strong>
          </div>
          <p class="text-xs text-slate-600">${escapeHTML(p.detail)}</p>
        </div>
      `).join('');

      const body = `
        ${listHTML || `<p>${DATA_UNAVAILABLE}</p>`}
      `;
      showDetailModal('Laporan Transparansi', 'Ringkasan Penyaluran', body);
    }

    // Bab 08: Modal Detail Unit Usaha Laundry QU
    function openLaundryModal() {
      const businesses = getBusinessEntries();
      const body = businesses.length
        ? businesses.map((business) => {
          const businessName = cleanText(business.nama);
          const contactLink = whatsappUrl(business.telepon, `Assalamu'alaikum, saya ingin bertanya tentang ${businessName}.`);
          const businessUrl = validHttpsUrl(business.url);
          return `
            <article class="mb-5 rounded-xl border border-slate-200 p-4">
              <h4 class="font-display font-extrabold">${escapeHTML(businessName)}</h4>
              <p>${escapeHTML(cleanText(business.deskripsi))}</p>
              <p>Telepon / WhatsApp: ${escapeHTML(cleanText(business.telepon))}</p>
              ${businessUrl ? `<a href="${escapeHTML(businessUrl)}" target="_blank" rel="noopener noreferrer" class="text-sky-700 underline">Kunjungi situs unit usaha</a>` : ''}
              ${contactLink ? `<a href="${escapeHTML(contactLink)}" target="_blank" rel="noopener noreferrer" class="block mt-3 py-3 px-4 rounded-xl text-xs font-extrabold text-white bg-emerald-600 text-center shadow">Hubungi melalui WhatsApp</a>` : ''}
            </article>
          `;
        }).join('')
        : `<p>${escapeHTML(DATA_UNAVAILABLE)}</p>`;
      showDetailModal('Unit Usaha', 'Informasi unit usaha yayasan', body);
    }

    function openDonationModal() {
      window.location.href = 'donasi.html';
    }

    /* ============================================================
       10. MAILBOX MODAL & 3D ENVELOPE FLIGHT TRIGGER
       ============================================================ */
    function openMailboxModal() {
      // Reset idle state if user wants to send another letter
      if (mailboxAnim.state === 'done') {
        mailboxAnim.state = 'idle';
        mailboxAnim.timer = 0;
      }
      const m = document.getElementById('mailbox-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeMailboxModal() {
      const m = document.getElementById('mailbox-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    function initMailboxModal() {
      document.getElementById('mailbox-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('mb-name').value.trim();
        const contact = document.getElementById('mb-contact').value.trim();
        const topic = document.getElementById('mb-topic').value;
        const msg = document.getElementById('mb-msg').value.trim();

        const website = window.homepageContent?.website || {};
        const waUrl = whatsappUrl(
          website.telepon,
          `Assalamu'alaikum ${cleanText(website.nama_yayasan)}.\nNama: ${name}\nKontak: ${contact}\nKeperluan: ${topic}\nPesan: ${msg}`
        );
        if (!waUrl) {
          showToast('Kontak belum tersedia', 'Nomor WhatsApp yayasan belum diatur pada pengaturan website.');
          return;
        }

        closeMailboxModal();
        mailboxAnim.state = 'flying';
        mailboxAnim.timer = 0;

        setTimeout(() => {
          showToast(
            'Pesan siap diteruskan',
            `Terima kasih ${name}. Lanjutkan ke WhatsApp untuk mengirim pesan.`,
            waUrl
          );
          document.getElementById('mailbox-form').reset();
        }, 900);
      });
    }

    /* ============================================================
       11. TOASTS, RAIL BUILDER & BOOTSTRAP
       ============================================================ */
    function showToast(title, message, actionUrl = null) {
      const container = document.getElementById('toast-container');
      const el = document.createElement('div');
      el.className = 'pointer-events-auto hud-glass rounded-2xl p-3.5 text-white border border-lime-400/50 transition-all duration-300 translate-y-2 opacity-0';
      el.innerHTML = `
        <div class="flex items-start gap-2.5">
          <div class="w-7 h-7 rounded-lg bg-lime-400 text-slate-950 font-extrabold flex items-center justify-center shrink-0 text-sm">&#10003;</div>
          <div class="min-w-0">
            <h5 class="font-display font-bold text-xs sm:text-sm text-lime-300">${escapeHTML(title)}</h5>
            <p class="text-[11px] text-slate-200 mt-0.5">${escapeHTML(message)}</p>
            ${actionUrl ? `<a href="${escapeHTML(actionUrl)}" target="_blank" rel="noopener noreferrer" class="inline-block mt-2 px-3 py-1 rounded-lg text-[11px] font-bold bg-lime-400 text-slate-950 hover:bg-lime-300">Teruskan ke WhatsApp &rarr;</a>` : ''}
          </div>
        </div>
      `;
      container.appendChild(el);
      requestAnimationFrame(() => el.classList.remove('translate-y-2', 'opacity-0'));
      setTimeout(() => {
        el.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => el.remove(), 320);
      }, actionUrl ? 6500 : 4000);
    }

    function toggleMobileDrawer(forceState) {
      const d = document.getElementById('mobile-drawer');
      if (typeof forceState === 'boolean') d.classList.toggle('hidden', !forceState);
      else d.classList.toggle('hidden');
    }

    function buildRailDots() {
      const box = document.getElementById('rail-dots');
      CHAPTERS.forEach((ch) => {
        const item = document.createElement('div');
        item.className = 'rail-item relative flex items-center';
        item.innerHTML = `
          <span class="rail-tip absolute right-6 whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900/90 text-lime-200 border border-white/15 shadow-lg">${String(ch.id + 1).padStart(2, '0')}. ${ch.short}</span>
          <button data-rail="${ch.id}" onclick="scrollToScene(${ch.id})" aria-label="${ch.title}" class="rail-dot ${ch.id === 0 ? 'w-3 h-3 bg-yellow-300 scale-125 shadow-[0_0_10px_#facc15]' : 'w-2.5 h-2.5 bg-white/35 hover:bg-lime-300'} rounded-full transition-all cursor-pointer"></button>
        `;
        box.appendChild(item);
      });
    }

    async function initializeHomepage() {
      let dataLoadError = null;
      let partialDataError = false;
      try {
        if (!window.homepageDataReady) throw new Error('Homepage data loader did not initialize.');
        const data = await window.homepageDataReady || {};
        applyHomepageData(data);
        partialDataError = Object.values(data.loadErrors || {}).some(Boolean);
      } catch (error) {
        dataLoadError = error;
        console.error('Gagal memuat konten beranda dari Firebase:', error);
        applyHomepageData({});
      }
      buildRailDots();
      initMailboxModal();
      scheduleThreeWorldInitialization();
      if (dataLoadError) {
        showToast('Gagal memuat data', 'Konten publik belum dapat dimuat dari Firebase. Periksa koneksi atau konfigurasi layanan.');
      } else if (partialDataError) {
        showToast('Sebagian data belum tersedia', 'Beberapa bagian konten gagal dimuat dari Firebase. Bagian lain tetap dapat digunakan.');
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeDetailModal();
          closeMailboxModal();
        }
      });

      window.addEventListener('scroll', handleScroll, { passive: true });
      handleScroll();
    }

    if (document.readyState === 'complete') initializeHomepage();
    else window.addEventListener('load', initializeHomepage, { once: true });
  