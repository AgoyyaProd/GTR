'use strict';
/* ===== Rue Saint-Michel : façades construites pièce par pièce =====
   Tranche de référence du réalisme : les bâtiments qui bordent la rue Saint-Michel
   sont reconstruits avec de vraies géométries (baies creusées, menuiseries,
   appuis, pans de bois en saillie, devantures, gouttières), sur l'empreinte et
   le profil de toit réels du maillage CityJSON. Le toit garde la forme réelle.
   Appelé par addLodBuilding (world.js) ; renvoie true si le bâtiment est pris en charge. */

const SM_RUE = [[-375.1, 138.9], [-374.7, 140.7], [-371.2, 157.1], [-370.1, 161.6], [-367.0, 174.2], [-362.9, 188.1],
  [-361.5, 196.2], [-359.6, 205.6], [-357.0, 215.8], [-355.2, 222.0], [-354.5, 223.6], [-352.6, 227.9]];

function smDistRue(x, y) {
  let d = 1e9;
  for (let i = 0; i + 1 < SM_RUE.length; i++) {
    const [ax, ay] = SM_RUE[i], [bx, by] = SM_RUE[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return d;
}

/* ---------- matériaux (textures Poly Haven CC0, tex/sm) ---------- */
let SMM = null;
const SMQ = (typeof location!=='undefined') ? new URLSearchParams(location.search) : new URLSearchParams('');
function smMats() {
  if (SMM) return SMM;
  const T = (name, srgb, m, slot) => loadTex('tex/sm/' + name + '.jpg', srgb).then(tx => { if (tx) { m[slot] = tx; m.needsUpdate = true; } });
  const mk = (name, o) => {
    const m = M(Object.assign({ color: 0xffffff, roughness: 0.9, metalness: 0, vertexColors: true }, o));
    if (name && !SMQ.has('smnotex')) { T(name + '_diff', true, m, 'map'); T(name + '_nor_gl', false, m, 'normalMap'); T(name + '_rough', false, m, 'roughnessMap'); }
    m.normalScale = new THREE.Vector2(0.8, 0.8);
    return m;
  };
  SMM = {
    timber: mk('medieval_wood', { roughness: 0.85 }),          // pans de bois (teintés par maison)
    infill: mk('clay_plaster', { roughness: 0.95 }),           // hourdis enduit entre les bois
    plaster: mk('painted_plaster_wall', { roughness: 0.92 }),  // façades enduites
    stone: mk('plaster_stone_wall_01', { roughness: 0.9 }),    // encadrements, pierre
    granite: mk('granite_wall', { roughness: 0.88 }),          // rez-de-chaussée en granit
    joinery: mk('wood_peeling_paint_weathered', { roughness: 0.7 }), // devantures, volets, portes
    frame: M({ color: 0xf2efe8, roughness: 0.55, metalness: 0 }),     // menuiseries peintes en blanc
    glass: M({ color: 0x1b2328, roughness: 0.04, metalness: 0.0, envMapIntensity: 1.6 }),
    shopGlass: M({ color: 0x15120f, roughness: 0.22, metalness: 0.0, envMapIntensity: 0.3, emissive: 0x2a1c0c, emissiveIntensity: 0.25 }),
    zinc: M({ color: 0x8d9497, roughness: 0.45, metalness: 0.6 }),
    sign: M({ roughness: 0.6, metalness: 0, vertexColors: false }),
  };
  SMM.glass.userData.envCap = 0.6; SMM.shopGlass.userData.envCap = 0.15; SMM.shopGlass.userData.sign = true;
  SMM.sign.map = smSignAtlas();
  return SMM;
}

/* enseignes génériques (pas de vrais noms de commerces) : un atlas de 8 panneaux */
const SM_SIGNS = ['BAR', 'CAFÉ', 'PUB', 'CRÊPERIE', 'BRASSERIE', 'CIDRERIE', 'TABAC', 'CAVE'];
function smSignAtlas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const bg = ['#1d3b2a', '#5a1a1a', '#1a2a4a', '#3b2a14', '#222', '#4a3a1a', '#2b1d3b', '#123b3b'];
  for (let i = 0; i < 8; i++) {
    const y = i * 64; g.fillStyle = bg[i]; g.fillRect(0, y, 512, 64);
    g.strokeStyle = '#c9a457'; g.lineWidth = 3; g.strokeRect(6, y + 6, 500, 52);
    g.fillStyle = '#e8cf8a'; g.font = '600 38px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(SM_SIGNS[i], 256, y + 34);
  }
  return canvasTex(c, true);
}

/* ---------- petit outillage géométrique ---------- */
function smRand(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const SM_TIMBER = [[0.42, 0.10, 0.07], [0.10, 0.18, 0.36], [0.30, 0.22, 0.14], [0.12, 0.26, 0.16], [0.20, 0.16, 0.13], [0.55, 0.32, 0.10], [0.16, 0.13, 0.12]];
const SM_INFILL = [[1.0, 0.95, 0.85], [0.98, 0.88, 0.70], [0.95, 0.80, 0.74], [0.92, 0.92, 0.88], [1.0, 0.90, 0.62]];
const SM_PLASTER = [[0.95, 0.90, 0.80], [0.88, 0.84, 0.78], [0.96, 0.86, 0.70], [0.85, 0.80, 0.76], [0.92, 0.88, 0.84]];
const SM_SHOP = [[0.10, 0.22, 0.16], [0.35, 0.08, 0.09], [0.08, 0.10, 0.18], [0.08, 0.08, 0.08], [0.30, 0.20, 0.10]];
const SM_SHUTTER = [[0.42, 0.48, 0.50], [0.30, 0.40, 0.50], [0.36, 0.42, 0.30], [0.55, 0.52, 0.46]];

function stMichelOwns(f) {
  if (SMQ.has('smoff')) return false;
  let near = 1e9;
  for (let q = 0; q < f.length; q += 2) near = Math.min(near, smDistRue(f[q], f[q + 1]));
  return near <= 4.5 && Math.abs(polyArea(f)) <= 900;
}

function stMichelBuild(gb, t, rec, f, h, P, idx, kinds, fe, edgeHeightAt) {
  const S = smMats();
  const ccw = polyArea(f) > 0;
  let seed = 0; for (let q = 0; q < f.length; q++) seed = (seed * 31 + Math.round(f[q] * 10)) | 0;
  const R = smRand(seed);
  const timbered = rec.s === 2 || (rec.s !== 0 && R() < 0.35);
  const timberC = SM_TIMBER[(R() * SM_TIMBER.length) | 0];
  const infillC = SM_INFILL[(R() * SM_INFILL.length) | 0];
  const plasterC = SM_PLASTER[(R() * SM_PLASTER.length) | 0];
  const shopC = SM_SHOP[(R() * SM_SHOP.length) | 0];
  const shutterC = SM_SHUTTER[(R() * SM_SHUTTER.length) | 0];
  const shutters = !timbered && R() < 0.6;
  const signRow = (((seed >>> 0) * 2654435761) >>> 29) & 7; R();
  const wallMat = timbered ? S.infill : S.plaster, wallC = timbered ? infillC : plasterC;

  // point du monde : (u le long de l'arête, z hauteur, o décalage vers l'extérieur)
  const W = (e, u, z, o) => { const nx = ccw ? e[3] : -e[3], ny = ccw ? -e[2] : e[2]; return [e[0] + e[2] * u + nx * o, z, -(e[1] + e[3] * u + ny * o)]; };
  const NRM = (e) => { const nx = ccw ? e[3] : -e[3], ny = ccw ? -e[2] : e[2]; return [nx, 0, -ny]; };
  // rectangle dans le plan de façade, décalé de o ; uv en mètres / échelle
  const rect = (m, e, u0, u1, z0, z1, o, col, sc = 2) => gb.quad(m, W(e, u0, z0, o), W(e, u1, z0, o), W(e, u1, z1, o), W(e, u0, z1, o),
    [u0 / sc, z0 / sc], [u1 / sc, z0 / sc], [u1 / sc, z1 / sc], [u0 / sc, z1 / sc], NRM(e), col);
  // boîte en saillie devant la façade (poutre, appui, pilier) : face avant + 4 côtés
  const box = (m, e, u0, u1, z0, z1, o0, o1, col, sc = 1) => {
    const n = NRM(e), nx = n[0], nz = n[2], tu = [e[2], 0, -e[3]];
    rect(m, e, u0, u1, z0, z1, o1, col, sc);
    gb.quad(m, W(e, u0, z1, o0), W(e, u1, z1, o0), W(e, u1, z1, o1), W(e, u0, z1, o1), [u0 / sc, 0], [u1 / sc, 0], [u1 / sc, (o1 - o0) / sc], [u0 / sc, (o1 - o0) / sc], [0, 1, 0], col);
    gb.quad(m, W(e, u0, z0, o0), W(e, u1, z0, o0), W(e, u1, z0, o1), W(e, u0, z0, o1), [u0 / sc, 0], [u1 / sc, 0], [u1 / sc, (o1 - o0) / sc], [u0 / sc, (o1 - o0) / sc], [0, -1, 0], col);
    gb.quad(m, W(e, u0, z0, o0), W(e, u0, z0, o1), W(e, u0, z1, o1), W(e, u0, z1, o0), [0, z0 / sc], [(o1 - o0) / sc, z0 / sc], [(o1 - o0) / sc, z1 / sc], [0, z1 / sc], [-tu[0], 0, -tu[2]], col);
    gb.quad(m, W(e, u1, z0, o0), W(e, u1, z0, o1), W(e, u1, z1, o1), W(e, u1, z1, o0), [0, z0 / sc], [(o1 - o0) / sc, z0 / sc], [(o1 - o0) / sc, z1 / sc], [0, z1 / sc], tu, col);
    void nx; void nz;
  };
  // poutre oblique (croix de Saint-André, écharpes) : bande en saillie entre deux points du plan
  const brace = (e, ua, za, ub, zb, w, o0, o1, col) => {
    const du = ub - ua, dz = zb - za, L = Math.hypot(du, dz) || 1, pu = -dz / L * w / 2, pz = du / L * w / 2;
    const A = [ua + pu, za + pz], B = [ub + pu, zb + pz], C = [ub - pu, zb - pz], D = [ua - pu, za - pz];
    gb.quad(S.timber, W(e, A[0], A[1], o1), W(e, B[0], B[1], o1), W(e, C[0], C[1], o1), W(e, D[0], D[1], o1), [0, 0], [L, 0], [L, w], [0, w], NRM(e), col);
    gb.quad(S.timber, W(e, A[0], A[1], o0), W(e, B[0], B[1], o0), W(e, B[0], B[1], o1), W(e, A[0], A[1], o1), [0, 0], [L, 0], [L, 0.05], [0, 0.05], [0, 1, 0], col);
    gb.quad(S.timber, W(e, D[0], D[1], o0), W(e, C[0], C[1], o0), W(e, C[0], C[1], o1), W(e, D[0], D[1], o1), [0, 0], [L, 0], [L, 0.05], [0, 0.05], [0, -1, 0], col);
  };

  // mur percé de baies : bande [z0,z1] de l'arête, trous = [[u0,u1,za,zb],...] triés
  const wallBand = (m, e, uA, uB, z0, z1, holes, o, col, sc) => {
    let u = uA;
    for (const [h0, h1, za, zb] of holes) {
      if (h0 > u) rect(m, e, u, h0, z0, z1, o, col, sc);
      if (za > z0) rect(m, e, h0, h1, z0, za, o, col, sc);
      if (zb < z1) rect(m, e, h0, h1, zb, z1, o, col, sc);
      u = h1;
    }
    if (u < uB) rect(m, e, u, uB, z0, z1, o, col, sc);
  };
  // baie creusée : tableau (côtés, linteau, appui) + vitre au fond + menuiserie blanche à petits bois
  const window_ = (e, u0, u1, za, zb, depth, revealMat, revealC, opts = {}) => {
    const n = NRM(e), tu = [e[2], 0, -e[3]];
    gb.quad(revealMat, W(e, u0, za, 0), W(e, u0, za, -depth), W(e, u0, zb, -depth), W(e, u0, zb, 0), [0, za], [depth, za], [depth, zb], [0, zb], tu, revealC);
    gb.quad(revealMat, W(e, u1, za, 0), W(e, u1, za, -depth), W(e, u1, zb, -depth), W(e, u1, zb, 0), [0, za], [depth, za], [depth, zb], [0, zb], [-tu[0], 0, -tu[2]], revealC);
    gb.quad(revealMat, W(e, u0, zb, 0), W(e, u1, zb, 0), W(e, u1, zb, -depth), W(e, u0, zb, -depth), [u0, 0], [u1, 0], [u1, depth], [u0, depth], [0, -1, 0], revealC);
    gb.quad(revealMat, W(e, u0, za, 0), W(e, u1, za, 0), W(e, u1, za, -depth), W(e, u0, za, -depth), [u0, 0], [u1, 0], [u1, depth], [u0, depth], [0, 1, 0], revealC);
    const g = opts.shop ? S.shopGlass : S.glass;
    rect(g, e, u0, u1, za, zb, -depth, undefined, 1);
    if (opts.noFrame) return;
    const fm = opts.frameMat || S.frame, fc = opts.frameC, d = -depth + 0.03, fw = opts.fw || 0.06, w = u1 - u0, hgt = zb - za;
    // dormant
    box(fm, e, u0, u1, za, za + fw, -depth, d, fc); box(fm, e, u0, u1, zb - fw, zb, -depth, d, fc);
    box(fm, e, u0, u0 + fw, za, zb, -depth, d, fc); box(fm, e, u1 - fw, u1, za, zb, -depth, d, fc);
    if (opts.shop) { box(fm, e, u0, u1, zb - hgt * 0.22, zb - hgt * 0.22 + 0.07, -depth, d, fc); return; }
    // deux vantaux à trois carreaux (fenêtre « à la française »)
    const um = (u0 + u1) / 2;
    box(fm, e, um - 0.03, um + 0.03, za, zb, -depth, d + 0.01, fc);
    for (let k = 1; k < 3; k++) { const z = za + hgt * k / 3; box(fm, e, u0, u1, z - 0.018, z + 0.018, -depth, d - 0.005, fc); }
    void n; void w;
  };

  const roofTop = (e, u) => edgeHeightAt(e, u);
  const isStreet = (e) => {
    const um = e[4] / 2, p = W(e, um, 0, 2.5);
    return e[4] > 1.6 && smDistRue(p[0], -p[2]) < smDistRue(e[0] + e[2] * um, e[1] + e[3] * um) - 0.5;
  };

  for (const e of fe) {
    const L = e[4];
    if (L < 0.4) continue;
    let tmin = 1e9, tmax = 0;
    for (let s = 0; s <= 8; s++) { const z = roofTop(e, L * s / 8); tmin = Math.min(tmin, z); tmax = Math.max(tmax, z); }
    if (tmin < 2) tmin = Math.min(h, Math.max(2, tmax));
    const street = isStreet(e);
    if (!street) { // murs mitoyens et arrières : enduit simple qui suit le profil du toit
      const steps = Math.max(1, Math.ceil(L / 2));
      for (let s = 0; s < steps; s++) {
        const ua = L * s / steps, ub = L * (s + 1) / steps, za = roofTop(e, ua), zb = roofTop(e, ub);
        gb.quad(S.plaster, W(e, ua, 0, 0), W(e, ub, 0, 0), W(e, ub, zb, 0), W(e, ua, za, 0), [ua / 2, 0], [ub / 2, 0], [ub / 2, zb / 2], [ua / 2, za / 2], NRM(e), plasterC.map(v => v * 0.92));
      }
      continue;
    }
    // ---- façade sur rue ----
    const GF = Math.min(3.6, tmin * 0.3), nUp = Math.max(1, Math.min(5, Math.round((tmin - GF - 0.5) / 2.8))), FH = (tmin - GF - 0.4) / nUp;
    const nb = Math.max(1, Math.round(L / 2.7)), bw = L / nb;
    const ww = Math.min(1.15, bw * 0.5), recessGF = timbered ? 0.28 : 0.0;
    // rez-de-chaussée : piliers de granit, vitrines, une porte, enseigne
    // commerces réels OSM : le système de devantures du jeu les pose déjà sur ce mur, on leur laisse la place
    const osmU = [];
    { const nx = ccw ? e[3] : -e[3], ny = ccw ? -e[2] : e[2];
      for (const p of t.smShops || []) { const dx = p[1] - e[0], dy = p[2] - e[1], u = dx * e[2] + dy * e[3], o = dx * nx + dy * ny; if (u > -1 && u < L + 1 && o > -8 && o < 6) osmU.push(u); } }
    const shopHoles = [];
    for (let b = 0; b < nb; b++) {
      const c = (b + 0.5) * bw, hw = Math.min(bw / 2 - 0.3, 1.25);
      if (hw < 0.4 || osmU.some(u => Math.abs(u - c) < hw + 3.2)) continue;
      shopHoles.push([c - hw, c + hw, b === 0 && nb > 1 ? 0.0 : 0.45, GF - 0.85]);
    }
    const o0 = -recessGF;
    wallBand(S.granite, e, 0, L, 0, GF - 0.75, shopHoles, o0, [0.95, 0.95, 0.95], 1.6);
    // enseigne en bandeau au-dessus des vitrines
    const sgU0 = 0.3, sgU1 = L - 0.3, r = signRow;
    if (!osmU.length && shopHoles.length) {
    const sa = ccw ? 0 : 1, sb = 1 - sa; // l'enseigne se lit de gauche à droite vue de la rue
    gb.quad(S.sign, W(e, sgU0, GF - 0.72, o0 + 0.05), W(e, sgU1, GF - 0.72, o0 + 0.05), W(e, sgU1, GF - 0.18, o0 + 0.05), W(e, sgU0, GF - 0.18, o0 + 0.05),
      [sa, 1 - (r + 1) / 8], [sb, 1 - (r + 1) / 8], [sb, 1 - r / 8], [sa, 1 - r / 8], NRM(e));
    box(S.joinery, e, sgU0 - 0.05, sgU1 + 0.05, GF - 0.78, GF - 0.72, o0, o0 + 0.09, shopC, 1);
    box(S.joinery, e, sgU0 - 0.05, sgU1 + 0.05, GF - 0.18, GF - 0.1, o0, o0 + 0.09, shopC, 1);
    }
    rect(wallMat, e, 0, L, GF - 0.75, GF, o0, wallC, 2);
    for (const [u0, u1, za, zb] of shopHoles) {
      const door = za === 0;
      window_(e, u0, u1, za, zb, 0.32, S.joinery, shopC, { shop: true, frameMat: S.joinery, frameC: shopC, fw: 0.09 });
      if (!door) box(S.granite, e, u0 - 0.04, u1 + 0.04, za - 0.06, za, o0, o0 + 0.06, [0.85, 0.85, 0.85], 1);
    }
    if (recessGF > 0) { // sous-face de l'encorbellement et sablière sur consoles
      gb.quad(S.timber, W(e, 0, GF, o0), W(e, L, GF, o0), W(e, L, GF, 0.02), W(e, 0, GF, 0.02), [0, 0], [L, 0], [L, 0.3], [0, 0.3], [0, -1, 0], timberC);
      box(S.timber, e, 0, L, GF - 0.02, GF + 0.24, -0.02, 0.06, timberC);
      for (let b = 0; b <= nb; b++) { const u = Math.min(L - 0.12, Math.max(0, b * bw - 0.06)); box(S.timber, e, u, u + 0.12, GF - 0.45, GF, o0, -0.01, timberC); }
    }
    // étages
    for (let k = 0; k < nUp; k++) {
      const z0 = GF + k * FH, z1 = z0 + FH, sill = z0 + FH * 0.32, head = Math.min(z0 + FH * 0.88, z1 - 0.12);
      const holes = [];
      for (let b = 0; b < nb; b++) {
        const c = (b + 0.5) * bw;
        if (head > roofTop(e, c - ww / 2) - 0.3 || head > roofTop(e, c + ww / 2) - 0.3) continue; // sous les rampants
        holes.push([c - ww / 2, c + ww / 2, sill, head]);
      }
      const ztop = k === nUp - 1 ? null : z1;
      if (ztop === null) { // dernier étage : la bande suit le profil du toit
        wallBand(wallMat, e, 0, L, z0, Math.min(tmin, z1), holes, 0, wallC, 2);
        const steps = Math.max(1, Math.ceil(L / 1.5));
        for (let s = 0; s < steps; s++) {
          const ua = L * s / steps, ub = L * (s + 1) / steps, za = roofTop(e, ua), zb = roofTop(e, ub), zbase = Math.min(tmin, z1);
          if (za > zbase + 0.01 || zb > zbase + 0.01) gb.quad(wallMat, W(e, ua, zbase, 0), W(e, ub, zbase, 0), W(e, ub, zb, 0), W(e, ua, za, 0), [ua / 2, zbase / 2], [ub / 2, zbase / 2], [ub / 2, zb / 2], [ua / 2, za / 2], NRM(e), wallC);
        }
      } else wallBand(wallMat, e, 0, L, z0, z1, holes, 0, wallC, 2);
      for (const [u0, u1, za, zb] of holes) {
        window_(e, u0, u1, za, zb, timbered ? 0.14 : 0.22, timbered ? S.timber : S.stone, timbered ? timberC : [0.92, 0.88, 0.8]);
        if (!timbered) {
          box(S.stone, e, u0 - 0.12, u1 + 0.12, za - 0.08, za, 0, 0.07, [0.9, 0.87, 0.8], 1);          // appui saillant
          box(S.stone, e, u0 - 0.14, u0, za, zb + 0.14, 0, 0.025, [0.92, 0.88, 0.8], 1);             // encadrement
          box(S.stone, e, u1, u1 + 0.14, za, zb + 0.14, 0, 0.025, [0.92, 0.88, 0.8], 1);
          box(S.stone, e, u0, u1, zb, zb + 0.14, 0, 0.025, [0.92, 0.88, 0.8], 1);
          if (shutters) { // persiennes ouvertes contre le mur
            const sw = (u1 - u0) / 2;
            box(S.joinery, e, u0 - 0.14 - sw, u0 - 0.16, za + 0.02, zb - 0.02, 0.02, 0.06, shutterC, 1);
            box(S.joinery, e, u1 + 0.16, u1 + 0.14 + sw, za + 0.02, zb - 0.02, 0.02, 0.06, shutterC, 1);
          }
        } else {
          box(S.timber, e, u0 - 0.06, u1 + 0.06, za - 0.1, za, 0, 0.06, timberC);                       // appui de bois
        }
      }
      if (timbered) { // ossature : sablières, poteaux, croix de Saint-André dans les allèges
        box(S.timber, e, 0, L, z0, z0 + 0.2, 0, 0.06, timberC);
        const posts = [0, L - 0.16];
        for (const [u0, u1] of holes) posts.push(u0 - 0.16, u1);
        for (let b = 1; b < nb; b++) posts.push(b * bw - 0.08);
        for (const u of posts) box(S.timber, e, Math.max(0, u), Math.min(L, u + 0.16), z0 + 0.2, Math.min(z1, roofTop(e, u + 0.08)), 0, 0.05, timberC);
        for (const [u0, u1, za] of holes) { // croix sous la baie
          brace(e, u0, z0 + 0.2, u1, za - 0.1, 0.13, 0, 0.045, timberC);
          brace(e, u1, z0 + 0.2, u0, za - 0.1, 0.13, 0, 0.045, timberC);
        }
        for (let b = 0; b < nb; b++) { // écharpes entre les baies
          const c = (b + 0.5) * bw, a0 = c + ww / 2 + 0.18, a1 = Math.min((b + 1) * bw - 0.2, a0 + 0.9);
          if (a1 - a0 > 0.35 && k < nUp - 1) brace(e, a0, z0 + 0.25, a1, z1 - 0.05, 0.13, 0, 0.045, timberC);
        }
      } else if (k === 0) { // bandeau de pierre au-dessus du rez-de-chaussée
        box(S.stone, e, 0, L, z0, z0 + 0.22, 0, 0.06, [0.9, 0.87, 0.8], 1);
      }
    }
    // gouttière zinc et corniche sur la partie horizontale du haut de façade
    if (tmax - tmin < 0.4) {
      if (!timbered) box(S.stone, e, 0, L, tmin - 0.35, tmin - 0.12, 0, 0.16, [0.9, 0.87, 0.8], 1);
      box(S.zinc, e, -0.1, L + 0.1, tmin - 0.12, tmin + 0.02, 0.3, 0.5, undefined, 1);
    }
    box(S.zinc, e, 0.05, 0.15, 0.25, tmin - 0.1, 0.06, 0.16, undefined, 1); // descente d'eau pluviale
  }

  // toit : formes réelles du maillage CityJSON, en ardoise teintée par la couleur mesurée
  let rt;
  if (rec.rc) { const L = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; rt = rec.rc.map(L).map((v, q) => Math.max(0.12, Math.min(1.6, v * 0.75 / [0.171, 0.163, 0.143][q]))); }
  for (let k = 0; k < idx.length; k += 3) {
    const a = P(idx[k]), b = P(idx[k + 1]), c = P(idx[k + 2]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    if (!(kinds[k / 3] === '1' || ny > 0.35)) continue;
    if (ny > 0.97) { gb.tri(MAT.flatroof || MAT.slate, a, b, c, [a[0] / 4, -a[2] / 4], [b[0] / 4, -b[2] / 4], [c[0] / 4, -c[2] / 4]); continue; }
    const hl = Math.hypot(nx, nz) || 1, tx = -nz / hl, tz = nx / hl, sl = 1 / Math.max(0.25, Math.sqrt(1 - ny * ny));
    const UVr = p => [(p[0] * tx + p[2] * tz) / 3, p[1] * sl / 3];
    gb.tri(MAT.slate, a, b, c, UVr(a), UVr(b), UVr(c), rt);
  }
  return true;
}
