/**
 * Karakter 3D Faceless & Neckless — Kurta Kombinasi 3 Warna, Sirwal Tidak Isbal & Peci Solid Anti-Tembus
 * Kompatibel dengan Three.js r128+ (Vanilla JS)
 * Konfigurasi Aktif: Dewasa 170 cm | Pola: Blok Dada Formal | Lengan: Panjang Bermanset
 *
 * Cara Pakai:
 *   const karakter = createKurta3WarnaCharacter(THREE, {"pattern":"chestBlock","proportion":"adult","sleeveMode":"long","wearSocks":true,"necklessGap":0.05,"animation":"jump","speed":1,"colors":{"kurta1":"#f5f1e6","kurta2":"#1b2f4d","kurta3":"#c89b3c","sirwal":"#1a1f29","shoes":"#1b1817","peci":"#12141a","socks":"#1f2633","skin":"#e4c1a8"}});
 *   scene.add(karakter.group);
 *
 *   // Dalam loop requestAnimationFrame:
 *   karakter.update(dt);
 *
 *   // Kontrol runtime:
 *   karakter.setAnimation('salam'); // 'idle'|'walk'|'run'|'wave'|'present'|'salam'|'sit'|'jump'
 *   karakter.setPlaying(true);
 *   karakter.setLookTarget(mouseNDC.x, mouseNDC.y);
 */
const characterTextureCaches = new WeakMap();

function createKurta3WarnaCharacter(THREE, userOptions = {}) {
  let textureCache = characterTextureCaches.get(THREE);
  if (!textureCache) {
    textureCache = new Map();
    characterTextureCaches.set(THREE, textureCache);
  }

  const PRESETS = {
    adult: { scale: 1.0, headScale: 1.0, torsoLen: 0.420, collarHeight: 0.032, thighLen: 0.410, calfLen: 0.395, footHeight: 0.080, upperArmLen: 0.292, forearmLen: 0.262, shoulderHalf: 0.204, hipHalf: 0.098, torsoWidth: 0.178, torsoDepth: 0.114 },
    teen:  { scale: 0.912, headScale: 1.04, torsoLen: 0.408, collarHeight: 0.030, thighLen: 0.400, calfLen: 0.388, footHeight: 0.078, upperArmLen: 0.282, forearmLen: 0.252, shoulderHalf: 0.188, hipHalf: 0.093, torsoWidth: 0.164, torsoDepth: 0.106 },
    child: { scale: 0.742, headScale: 1.20, torsoLen: 0.388, collarHeight: 0.028, thighLen: 0.365, calfLen: 0.355, footHeight: 0.076, upperArmLen: 0.260, forearmLen: 0.232, shoulderHalf: 0.174, hipHalf: 0.088, torsoWidth: 0.155, torsoDepth: 0.104 }
  };

  const cfg = Object.assign({
    pattern: 'chestBlock',
    proportion: 'adult',
    sleeveMode: 'long',
    wearSocks: true,
    necklessGap: 0.05,
    animation: 'jump',
    speed: 1,
    colors: {"kurta1":"#f5f1e6","kurta2":"#1b2f4d","kurta3":"#c89b3c","sirwal":"#1a1f29","shoes":"#1b1817","peci":"#12141a","socks":"#1f2633","skin":"#e4c1a8"}
  }, userOptions);

  const p = PRESETS[cfg.proportion] || PRESETS.adult;
  const standY = p.thighLen + p.calfLen + p.footHeight;

  function lathe(pts, seg = 28, sx = 1, sz = 1, phiS = 0, phiL = Math.PI * 2) {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0004, r), y)), seg, phiS, phiL);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return g;
  }

  function limbGeo(len, rT, rM, rB) {
    return lathe([
      [0.001, -len - rB * 0.12], [rB * 0.9, -len], [rB * 1.02, -len * 0.84],
      [rM, -len * 0.52], [rT * 0.98, -len * 0.16], [rT * 0.92, 0], [0.001, rT * 0.18]
    ], 22, 0.97, 1.02);
  }

  // Tekstur 1024x1024 Kurta 3 Warna + Serat Katun Toyobo
  function makeKurtaTex(pat, c1, c2, c3) {
    const key = `kurta|${pat}|${c1}|${c2}|${c3}`;
    if (textureCache.has(key)) return textureCache.get(key);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.fillStyle = c1; ctx.fillRect(0, 0, 1024, 1024);
    if (pat === 'chestBlock') {
      ctx.fillStyle = c2; ctx.fillRect(0, 0, 1024, 388);
      ctx.fillStyle = c3; ctx.fillRect(0, 388, 1024, 30);
    } else if (pat === 'verticalPanel') {
      ctx.fillStyle = c2; ctx.fillRect(248, 0, 264, 1024); ctx.fillRect(0, 0, 1024, 145);
      ctx.fillStyle = c3; ctx.fillRect(490, 0, 24, 1024); ctx.fillRect(236, 0, 16, 1024); ctx.fillRect(0, 145, 1024, 16);
      ctx.fillStyle = c2; ctx.fillRect(252, 0, 238, 170);
    } else {
      ctx.fillStyle = c2; ctx.fillRect(0, 0, 1024, 310);
      ctx.fillStyle = c3; ctx.fillRect(0, 310, 1024, 170);
      ctx.fillStyle = c2; ctx.fillRect(0, 480, 1024, 10);
    }
    ctx.globalAlpha = 0.03; ctx.fillStyle = '#000';
    for (let y = 0; y < 1024; y += 4) ctx.fillRect(0, y, 1024, 1);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    textureCache.set(key, tex);
    return tex;
  }

  function makeSleeveTex(pat, side, c1, c2, c3) {
    const key = `sleeve|${pat}|${side}|${c1}|${c2}|${c3}`;
    if (textureCache.has(key)) return textureCache.get(key);
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = c1; ctx.fillRect(0, 0, 512, 512);
    if (pat === 'chestBlock') {
      ctx.fillStyle = c2; ctx.fillRect(0, 0, 512, 180); ctx.fillStyle = c3; ctx.fillRect(0, 180, 512, 22);
    } else if (pat === 'triBand') {
      ctx.fillStyle = c2; ctx.fillRect(0, 0, 512, 145); ctx.fillStyle = c3; ctx.fillRect(0, 145, 512, 74);
    } else {
      const h = side === -1 ? 150 : 75;
      ctx.fillStyle = c2; ctx.fillRect(0, 0, 512, h); ctx.fillStyle = c3; ctx.fillRect(0, h, 512, 16);
    }
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    textureCache.set(key, tex);
    return tex;
  }

  // Parametric UV-Mapped Torso Loft (u=0.5 depan-tengah, v=0..1 pinggul ke kerah)
  function torsoLoftGeo() {
    const rSeg = 56, hSeg = 24, pos = [], uvs = [], idx = [], stride = rSeg + 1;
    const keys = [[0,0.87,0.93,0],[0.3,0.83,0.88,0.02],[0.72,1,1,0.13],[0.85,1.03,0.96,0.08],[0.94,0.75,0.76,0.01],[1,0.39,0.58,0]];
    const samp = (v) => {
      for (let k = 0; k < keys.length - 1; k++) {
        const a = keys[k], b = keys[k + 1];
        if (v >= a[0] && v <= b[0]) {
          const f = (v - a[0]) / (b[0] - a[0]), s = f * f * (3 - 2 * f);
          return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, a[3] + (b[3] - a[3]) * s];
        }
      }
      return [0.39, 0.58, 0];
    };
    for (let j = 0; j <= hSeg; j++) {
      const v = j / hSeg, y = -0.025 + v * (p.torsoLen + 0.025), [rxf, rzf, cb] = samp(v);
      for (let i = 0; i <= rSeg; i++) {
        const u = i / rSeg, th = (u - 0.5) * Math.PI * 2, cT = Math.cos(th);
        pos.push(Math.sin(th) * p.torsoWidth * rxf, y, cT * p.torsoDepth * rzf + (cT > 0 ? Math.pow(cT, 1.5) * p.torsoDepth * cb : 0));
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < hSeg; j++) for (let i = 0; i < rSeg; i++) {
      const a = j * stride + i, b = a + 1, c = (j + 1) * stride + i, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  // Peci Hitam 100% Solid (THREE.ExtrudeGeometry Oval-Perahu Anti-Tembus)
  function buildSolidPeci(mat) {
    const rx = 0.0895, rz = 0.1135, sh = new THREE.Shape();
    sh.moveTo(0, rz);
    sh.bezierCurveTo(rx * 0.68, rz * 0.96, rx * 1.02, rz * 0.5, rx, 0);
    sh.bezierCurveTo(rx * 1.02, -rz * 0.5, rx * 0.68, -rz * 0.96, 0, -rz);
    sh.bezierCurveTo(-rx * 0.68, -rz * 0.96, -rx * 1.02, -rz * 0.5, -rx, 0);
    sh.bezierCurveTo(-rx * 1.02, rz * 0.5, -rx * 0.68, rz * 0.96, 0, rz);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.104, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.0042, bevelSegments: 4, curveSegments: 40, steps: 8 });
    g.rotateX(-Math.PI / 2); g.translate(0, 0.006, 0);
    const pos = g.attributes.position, totH = 0.116;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), hn = THREE.MathUtils.clamp(y / totH, 0, 1);
      x *= 1 - 0.042 * hn; z *= 1 - 0.025 * hn;
      if (hn > 0.88) y -= 0.0085 * ((hn - 0.88) / 0.12) * Math.exp(-(x * x) / 0.00058);
      pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.colors.skin, roughness: 0.48 });
  const torsoMat = new THREE.MeshStandardMaterial({ map: makeKurtaTex(cfg.pattern, cfg.colors.kurta1, cfg.colors.kurta2, cfg.colors.kurta3), roughness: 0.78 });
  const k1Mat = new THREE.MeshStandardMaterial({ color: cfg.colors.kurta1, roughness: 0.78 });
  const k1Double = k1Mat.clone(); k1Double.side = THREE.DoubleSide;
  const k2Mat = new THREE.MeshStandardMaterial({ color: cfg.colors.kurta2, roughness: 0.76 });
  const k3Mat = new THREE.MeshStandardMaterial({ color: cfg.colors.kurta3, roughness: 0.68 });
  const k3Double = k3Mat.clone(); k3Double.side = THREE.DoubleSide;
  const sirwalMat = new THREE.MeshStandardMaterial({ color: cfg.colors.sirwal, roughness: 0.80 });
  const peciMat = new THREE.MeshStandardMaterial({ color: cfg.colors.peci, roughness: 0.90, metalness: 0.05, side: THREE.DoubleSide, transparent: false, opacity: 1.0, depthWrite: true, depthTest: true });
  const shoeMat = new THREE.MeshStandardMaterial({ color: cfg.colors.shoes, roughness: 0.30, metalness: 0.16 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.55 });
  const sockMat = new THREE.MeshStandardMaterial({ color: cfg.colors.socks || cfg.colors.sirwal, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.95, side: THREE.DoubleSide });
  const btnMat = new THREE.MeshStandardMaterial({ color: '#f1ebe0', roughness: 0.28, metalness: 0.32 });

  const group = new THREE.Group(); group.scale.setScalar(p.scale);

  // Hips & Articulated Kurta Skirt Panels (Warna 1 + Belahan Samping)
  const hips = new THREE.Group(); hips.position.y = standY; group.add(hips);
  hips.add(new THREE.Mesh(lathe([[0.001,-0.095],[0.58,-0.088],[0.9,-0.052],[1,0.005],[0.97,0.065],[0.86,0.115],[0.001,0.125]], 26, p.hipHalf * 1.62, p.torsoDepth * 0.96), sirwalMat));
  hips.add(new THREE.Mesh(lathe([[0.001,-0.02],[1.01,-0.015],[1,0.075],[0.92,0.125],[0.001,0.132]], 28, p.hipHalf * 1.72, p.torsoDepth * 1.07), k1Mat));

  const skLen = p.thighLen * 0.58, arc = Math.PI * 0.78;
  const kurtaFront = new THREE.Group(); kurtaFront.position.y = 0.015; hips.add(kurtaFront);
  kurtaFront.add(new THREE.Mesh(lathe([[1,0.012],[1.02,-skLen*0.35],[1.06,-skLen*0.75],[1.085,-skLen]], 24, p.hipHalf * 1.76, p.torsoDepth * 1.11, -arc * 0.5, arc), k1Double));
  const kurtaBack = new THREE.Group(); kurtaBack.position.y = 0.015; hips.add(kurtaBack);
  kurtaBack.add(new THREE.Mesh(lathe([[1,0.012],[1.02,-skLen*0.35],[1.06,-skLen*0.75],[1.085,-skLen]], 24, p.hipHalf * 1.76, p.torsoDepth * 1.11, Math.PI - arc * 0.5, arc), k1Double));

  // Torso, Kerah Mandarin, Placket 4 Kancing & Saku Dada Kiri (Warna 3 Aksen)
  const waist = new THREE.Group(); waist.position.y = 0.095; hips.add(waist);
  const torso = new THREE.Mesh(torsoLoftGeo(), torsoMat); torso.castShadow = true; waist.add(torso);
  const colGeo = new THREE.CylinderGeometry(1, 1.07, p.collarHeight, 32, 1, true, 0.22, Math.PI * 2 - 0.44); colGeo.scale(0.07, 1, 0.067);
  const col = new THREE.Mesh(colGeo, k3Double); col.position.set(0, p.torsoLen + p.collarHeight * 0.5 - 0.006, 0.002); waist.add(col);
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.034, p.torsoLen * 0.56, 0.012), k3Mat);
  placket.position.set(0, p.torsoLen * 0.70, p.torsoDepth * 1.075); placket.rotation.x = -0.068; waist.add(placket);
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0054, 0.0054, 0.0045, 12).rotateX(Math.PI / 2), btnMat);
    btn.position.set(0, p.torsoLen * (0.905 - b * 0.125), p.torsoDepth * 1.125 - b * 0.0032); waist.add(btn);
  }
  const pocket = new THREE.Group(); pocket.position.set(p.torsoWidth * 0.45, p.torsoLen * 0.635, p.torsoDepth * 0.995); pocket.rotation.y = 0.27;
  pocket.add(new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.072, 0.008), k1Mat));
  const welt = new THREE.Mesh(new THREE.BoxGeometry(0.067, 0.015, 0.011), k3Mat); welt.position.set(0, 0.032, 0.001); pocket.add(welt);
  waist.add(pocket);

  // Floating Faceless & Neckless Head (Anti-Clip Cap) + Peci Solid Hitam
  const headAnchor = new THREE.Group(); headAnchor.position.y = p.torsoLen + p.collarHeight + cfg.necklessGap; waist.add(headAnchor);
  const head = new THREE.Group(); head.scale.setScalar(p.headScale); headAnchor.add(head);
  const headMesh = new THREE.Mesh(lathe([[0.001,0],[0.026,0.006],[0.05,0.022],[0.066,0.048],[0.075,0.084],[0.08,0.122],[0.076,0.144],[0.062,0.162],[0.04,0.174],[0.001,0.18]], 36, 0.95, 1.09), skinMat);
  headMesh.castShadow = true; head.add(headMesh);
  const peci = buildSolidPeci(peciMat); peci.position.set(0, 0.136, -0.003); peci.rotation.x = -0.052; head.add(peci);

  // Arms (Manset Warna 2 + Lis Warna 3)
  function makeArm(side) {
    const sh = new THREE.Group(); sh.position.set(side * p.shoulderHalf, p.torsoLen * 0.855, 0); waist.add(sh);
    const uMat = new THREE.MeshStandardMaterial({ map: makeSleeveTex(cfg.pattern, side, cfg.colors.kurta1, cfg.colors.kurta2, cfg.colors.kurta3), roughness: 0.78 });
    sh.add(new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 18), k2Mat), new THREE.Mesh(limbGeo(p.upperArmLen, 0.052, 0.045, 0.039), uMat));
    const el = new THREE.Group(); el.position.y = -p.upperArmLen; sh.add(el);
    el.add(new THREE.Mesh(new THREE.SphereGeometry(0.0385, 14, 14), k1Mat));
    if (cfg.sleeveMode === 'long') {
      el.add(new THREE.Mesh(limbGeo(p.forearmLen - 0.046, 0.039, 0.0355, 0.032), k1Mat));
      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.0338, 0.0334, 0.011, 20), k3Mat); pip.position.y = -p.forearmLen + 0.049; el.add(pip);
      const cuf = new THREE.Mesh(new THREE.CylinderGeometry(0.0332, 0.0308, 0.046, 20), k2Mat); cuf.position.y = -p.forearmLen + 0.022; el.add(cuf);
    } else {
      const sLen = p.forearmLen * 0.46;
      el.add(new THREE.Mesh(limbGeo(sLen, 0.04, 0.038, 0.0365), k1Mat));
      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.0388, 0.0388, 0.009, 20), k3Mat); pip.position.y = -sLen + 0.027; el.add(pip);
      const cuf = new THREE.Mesh(new THREE.CylinderGeometry(0.0392, 0.0395, 0.025, 20), k2Mat); cuf.position.y = -sLen + 0.011; el.add(cuf);
      const bare = new THREE.Mesh(limbGeo(p.forearmLen - sLen + 0.012, 0.032, 0.029, 0.024), skinMat); bare.position.y = -sLen + 0.012; el.add(bare);
    }
    const wr = new THREE.Group(); wr.position.y = -p.forearmLen; el.add(wr);
    wr.add(new THREE.Mesh(lathe([[0.001,-0.138],[0.019,-0.131],[0.034,-0.062],[0.033,-0.02],[0.024,0.002],[0.001,0.008]], 18, 0.56, 1.06), skinMat));
    return { sh, el, wr };
  }
  const rArm = makeArm(-1), lArm = makeArm(1);

  // Legs: Sirwal Tidak Isbal (~6.5 cm di atas mata kaki) + Pantofel Formal
  const ankleMat = cfg.wearSocks ? sockMat : skinMat;
  function makeLeg(side) {
    const hp = new THREE.Group(); hp.position.set(side * p.hipHalf, 0, 0); hips.add(hp);
    hp.add(new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 16), sirwalMat), new THREE.Mesh(limbGeo(p.thighLen, 0.074, 0.065, 0.056), sirwalMat));
    const kn = new THREE.Group(); kn.position.y = -p.thighLen; hp.add(kn);
    kn.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), sirwalMat));
    const stopY = -(p.calfLen - 0.065);
    kn.add(new THREE.Mesh(lathe([[0.05,stopY],[0.0535,stopY+0.017],[0.0505,stopY+0.023],[0.0545,-p.calfLen*0.52],[0.0585,-p.calfLen*0.18],[0.056,0.004],[0.001,0.016]], 24, 0.98, 1.04), sirwalMat));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.049, 20), darkMat); disc.rotation.x = Math.PI / 2; disc.position.y = stopY + 0.002; kn.add(disc);
    kn.add(new THREE.Mesh(lathe([[0.001,-p.calfLen-0.018],[0.031,-p.calfLen-0.01],[0.032,-p.calfLen+0.012],[0.034,stopY+0.02],[0.001,stopY+0.026]], 20, 0.94, 1.04), ankleMat));
    const ak = new THREE.Group(); ak.position.y = -p.calfLen; kn.add(ak);
    const sole = new THREE.Mesh(lathe([[0.001,0],[0.95,0.002],[1,0.008],[0.97,0.014],[0.001,0.015]], 20, 0.048, 0.132), soleMat); sole.position.set(0, -p.footHeight, 0.044);
    const up = new THREE.Mesh(lathe([[0.001,0],[0.96,0.004],[0.98,0.02],[0.84,0.039],[0.58,0.052],[0.001,0.056]], 22, 0.0456, 0.127), shoeMat); up.position.set(0, -p.footHeight + 0.013, 0.042);
    const colS = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.036, 18), shoeMat); colS.position.set(0, -p.footHeight + 0.048, -0.004);
    ak.add(sole, up, colS);
    return { hp, kn, ak };
  }
  const rLeg = makeLeg(-1), lLeg = makeLeg(1);

  let currentAnim = cfg.animation, playing = true, elapsed = 0, lookX = 0, lookY = 0;
  function damp(e, x, y, z, a) { e.x = THREE.MathUtils.lerp(e.x, x, a); e.y = THREE.MathUtils.lerp(e.y, y, a); e.z = THREE.MathUtils.lerp(e.z, z, a); }

  return {
    group,
    setAnimation(name) { currentAnim = name; },
    setPlaying(flag) { playing = Boolean(flag); },
    setLookTarget(ndcX, ndcY) { lookX = ndcX; lookY = ndcY; },
    update(dt = 0.016) {
      if (playing) elapsed += dt * cfg.speed;
      const a = 1 - Math.exp(-10 * dt), t = elapsed;
      let hy = standY, hx = 0, hz = 0, wx = 0, wy = 0, bob = Math.sin(t * 2.0) * 0.006, hxR = 0;
      let rSh = [0,0,-0.09], rEl = [-0.14,0,0], lSh = [0,0,0.09], lEl = [-0.14,0,0];
      let rHp = [0,0,-0.02], rKn = [0.04,0,0], lHp = [0,0,0.02], lKn = [0.04,0,0];
      let kF = null, kB = null;

      if (currentAnim === 'walk') {
        const w = t * 5.1, s = Math.sin(w), c = Math.cos(w);
        hy = standY - 0.022 + Math.abs(c) * 0.032; hx = s * 0.02; wy = -s * 0.15; wx = 0.05;
        rHp = [s * 0.48, 0, -0.02]; rKn = [Math.max(0.05, Math.sin(w - 1.15) * 0.56 + 0.34), 0, 0];
        lHp = [-s * 0.48, 0, 0.02]; lKn = [Math.max(0.05, Math.sin(w + Math.PI - 1.15) * 0.56 + 0.34), 0, 0];
        rSh = [-s * 0.42, 0, -0.08]; rEl = [-0.22 - Math.max(0, s) * 0.34, 0, 0];
        lSh = [s * 0.42, 0, 0.08]; lEl = [-0.22 - Math.max(0, -s) * 0.34, 0, 0];
      } else if (currentAnim === 'run') {
        const w = t * 9.0, s = Math.sin(w), fl = Math.sin(w * 2 - 0.5);
        hy = standY - 0.052 + fl * 0.056; wy = -s * 0.24; wx = 0.17;
        rHp = [s * 0.85 - 0.12, 0, -0.025]; rKn = [Math.max(0.12, Math.sin(w - 1.35) * 0.92 + 0.8), 0, 0];
        lHp = [-s * 0.85 - 0.12, 0, 0.025]; lKn = [Math.max(0.12, Math.sin(w + Math.PI - 1.35) * 0.92 + 0.8), 0, 0];
        rSh = [-s * 0.84 + 0.1, 0, -0.14]; rEl = [-1.42 + s * 0.2, 0, 0];
        lSh = [s * 0.84 + 0.1, 0, 0.14]; lEl = [-1.42 - s * 0.2, 0, 0];
      } else if (currentAnim === 'wave') {
        const osc = Math.sin(t * 7.0);
        rSh = [-0.26, 0.12, -2.28 - osc * 0.08]; rEl = [-0.16, 0, -0.56 - osc * 0.34];
        lSh = [0.05, 0, 0.15]; lEl = [-0.30, 0, 0];
      } else if (currentAnim === 'present') {
        const g = Math.sin(t * 1.7); wy = 0.12 - g * 0.04;
        rSh = [-0.50 - g * 0.08, 0.24, -0.62 - g * 0.1]; rEl = [-0.72 + g * 0.14, -0.24, -0.15];
        lSh = [-0.26, -0.22, 0.14]; lEl = [-0.94, 0, -0.24];
      } else if (currentAnim === 'salam') {
        const bow = (Math.sin(t * 2.1 - Math.PI * 0.5) + 1) * 0.5;
        hy = standY - bow * 0.012; wx = 0.05 + bow * 0.13; hxR = 0.06 + bow * 0.11;
        rSh = [-0.46 - bow * 0.06, 0.1, -0.24]; rEl = [-1.42, 0, 0.62];
        lSh = [-0.46 - bow * 0.06, -0.1, 0.24]; lEl = [-1.42, 0, -0.62];
      } else if (currentAnim === 'sit') {
        hy = p.calfLen + p.footHeight + 0.01; hz = -0.06; wx = 0.07;
        rHp = [-1.48, -0.07, -0.055]; rKn = [1.5, 0, 0]; lHp = [-1.48, 0.07, 0.055]; lKn = [1.5, 0, 0];
        rSh = [-0.36, -0.12, -0.16]; rEl = [-0.92, 0, 0.18]; lSh = [-0.36, 0.12, 0.16]; lEl = [-0.92, 0, -0.18];
        kF = -1.26; kB = 0.20;
      } else if (currentAnim === 'jump') {
        const ph = (t * 0.85) % 1.0;
        const arc = ph > 0.24 && ph < 0.72 ? Math.sin(((ph - 0.24) / 0.48) * Math.PI) : 0;
        const cr = ph <= 0.24 ? Math.sin((ph / 0.24) * Math.PI * 0.5) : ph >= 0.72 ? Math.sin(((ph - 0.72) / 0.28) * Math.PI) : 0;
        hy = standY + arc * 0.40 - cr * 0.20;
        const hA = -0.75 * cr - 0.44 * arc, kA = 0.04 + 1.38 * cr + 0.90 * arc;
        rHp = [hA, 0, -0.04]; rKn = [kA, 0, 0]; lHp = [hA, 0, 0.04]; lKn = [kA, 0, 0];
        rSh = [0.7 * cr - 1.6 * arc, 0, -0.11 - 0.45 * arc]; lSh = [0.7 * cr - 1.6 * arc, 0, 0.11 + 0.45 * arc];
      }

      if (kF === null) {
        kF = Math.min(rHp[0], lHp[0], 0) * 0.92 - 0.03;
        kB = Math.max(rHp[0], lHp[0], 0) * 0.85 + 0.03;
      }

      hips.position.set(THREE.MathUtils.lerp(hips.position.x, hx, a), THREE.MathUtils.lerp(hips.position.y, hy, a), THREE.MathUtils.lerp(hips.position.z, hz, a));
      damp(waist.rotation, wx, wy, 0, a);
      kurtaFront.rotation.x = THREE.MathUtils.lerp(kurtaFront.rotation.x, kF, a);
      kurtaBack.rotation.x = THREE.MathUtils.lerp(kurtaBack.rotation.x, kB, a);
      headAnchor.position.y = THREE.MathUtils.lerp(headAnchor.position.y, p.torsoLen + p.collarHeight + cfg.necklessGap + bob, a);
      damp(head.rotation, hxR + THREE.MathUtils.clamp(-lookY * 0.22, -0.24, 0.24), THREE.MathUtils.clamp(lookX * 0.42, -0.44, 0.44), 0, a);
      damp(rArm.sh.rotation, rSh[0], rSh[1], rSh[2], a); damp(rArm.el.rotation, rEl[0], rEl[1], rEl[2], a);
      damp(lArm.sh.rotation, lSh[0], lSh[1], lSh[2], a); damp(lArm.el.rotation, lEl[0], lEl[1], lEl[2], a);
      damp(rLeg.hp.rotation, rHp[0], rHp[1], rHp[2], a); damp(rLeg.kn.rotation, rKn[0], rKn[1], rKn[2], a);
      damp(lLeg.hp.rotation, lHp[0], lHp[1], lHp[2], a); damp(lLeg.kn.rotation, lKn[0], lKn[1], lKn[2], a);
    }
  };
}

window.createKurta3WarnaCharacter = createKurta3WarnaCharacter;