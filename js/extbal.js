// Grainwise — external ballistics engine (Phase 3). No UI code: pure functions on SI numbers.
//
// Model: 3-degree-of-freedom point-mass trajectory, integrated with 4th-order Runge-Kutta.
//   Drag deceleration  a = rho·v²·Cd_ref(M)·π / (8·BC),  BC in kg/m² (1 lb/in² = 703.0696 kg/m²)
//   i.e. the bullet is treated as the G1 or G7 reference shape scaled by its ballistic coefficient
//   (BC = sectional density / form factor). Mach M = v / speed of sound.
//   Gravity, wind (moving air), Coriolis (-2 Ω × v) and the look (incline) angle act on the bullet;
//   spin drift is added afterwards with Litz's empirical formula.
// Sources: McCoy, Modern Exterior Ballistics (1999), ch. 2–3 (point-mass model, standard drag
//   functions); Litz, Applied Ballistics for Long Range Shooting, 3rd ed. (2015) (G7 BC, spin-drift
//   formula); Miller, 'A New Rule for Estimating Rifling Twist', Precision Shooting (2005) (stability);
//   CIPM-2007 / Davis (1992) for moist-air density; standard G1/G7 Cd-vs-Mach tables (US Army BRL,
//   as tabulated by JBM Ballistics; numbers transcribed from the open-source py-ballisticcalc package).
const EB = (() => {
  const G1 = [0,0.2629,0.05,0.2558,0.1,0.2487,0.15,0.2413,0.2,0.2344,0.25,0.2278,0.3,0.2214,0.35,0.2155,0.4,0.2104,0.45,0.2061,0.5,0.2032,0.55,0.202,0.6,0.2034,0.7,0.2165,0.725,0.223,0.75,0.2313,0.775,0.2417,0.8,0.2546,0.825,0.2706,0.85,0.2901,0.875,0.3136,0.9,0.3415,0.925,0.3734,0.95,0.4084,0.975,0.4448,1,0.4805,1.025,0.5136,1.05,0.5427,1.075,0.5677,1.1,0.5883,1.125,0.6053,1.15,0.6191,1.2,0.6393,1.25,0.6518,1.3,0.6589,1.35,0.6621,1.4,0.6625,1.45,0.6607,1.5,0.6573,1.55,0.6528,1.6,0.6474,1.65,0.6413,1.7,0.6347,1.75,0.628,1.8,0.621,1.85,0.6141,1.9,0.6072,1.95,0.6003,2,0.5934,2.05,0.5867,2.1,0.5804,2.15,0.5743,2.2,0.5685,2.25,0.563,2.3,0.5577,2.35,0.5527,2.4,0.5481,2.45,0.5438,2.5,0.5397,2.6,0.5325,2.7,0.5264,2.8,0.5211,2.9,0.5168,3,0.5133,3.1,0.5105,3.2,0.5084,3.3,0.5067,3.4,0.5054,3.5,0.504,3.6,0.503,3.7,0.5022,3.8,0.5016,3.9,0.501,4,0.5006,4.2,0.4998,4.4,0.4995,4.6,0.4992,4.8,0.499,5,0.4988], G7 = [0,0.1198,0.05,0.1197,0.1,0.1196,0.15,0.1194,0.2,0.1193,0.25,0.1194,0.3,0.1194,0.35,0.1194,0.4,0.1193,0.45,0.1193,0.5,0.1194,0.55,0.1193,0.6,0.1194,0.65,0.1197,0.7,0.1202,0.725,0.1207,0.75,0.1215,0.775,0.1226,0.8,0.1242,0.825,0.1266,0.85,0.1306,0.875,0.1368,0.9,0.1464,0.925,0.166,0.95,0.2054,0.975,0.2993,1,0.3803,1.025,0.4015,1.05,0.4043,1.075,0.4034,1.1,0.4014,1.125,0.3987,1.15,0.3955,1.2,0.3884,1.25,0.381,1.3,0.3732,1.35,0.3657,1.4,0.358,1.5,0.344,1.55,0.3376,1.6,0.3315,1.65,0.326,1.7,0.3209,1.75,0.316,1.8,0.3117,1.85,0.3078,1.9,0.3042,1.95,0.301,2,0.298,2.05,0.2951,2.1,0.2922,2.15,0.2892,2.2,0.2864,2.25,0.2835,2.3,0.2807,2.35,0.2779,2.4,0.2752,2.45,0.2725,2.5,0.2697,2.55,0.267,2.6,0.2643,2.65,0.2615,2.7,0.2588,2.75,0.2561,2.8,0.2533,2.85,0.2506,2.9,0.2479,2.95,0.2451,3,0.2424,3.1,0.2368,3.2,0.2313,3.3,0.2258,3.4,0.2205,3.5,0.2154,3.6,0.2106,3.7,0.206,3.8,0.2017,3.9,0.1975,4,0.1935,4.2,0.1861,4.4,0.1793,4.6,0.173,4.8,0.1672,5,0.1618];
  const tab = a => { const m = [], c = []; for (let i = 0; i < a.length; i += 2) { m.push(a[i]); c.push(a[i + 1]); } return { m, c }; };
  const TABLES = { G1: tab(G1), G7: tab(G7) };
  const LBIN2 = 703.0696, GRAV = 9.80665, OMEGA = 7.2921159e-5;
  function cd(model, M) {
    const T = TABLES[model] || TABLES.G7, m = T.m, c = T.c;
    if (M <= m[0]) return c[0]; if (M >= m[m.length - 1]) return c[c.length - 1];
    let lo = 0, hi = m.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (m[mid] > M) hi = mid; else lo = mid; }
    return c[lo] + (c[hi] - c[lo]) * (M - m[lo]) / (m[hi] - m[lo]);
  }
  // Moist air: density from station pressure (Pa), temperature (K) and relative humidity (%).
  // Saturation vapour pressure: Buck (1981). Speed of sound: dry air, c = 331.3·sqrt(T/273.15).
  function atmosphere(a) {
    const T = a.tempK, P = a.pressPa, rh = Math.max(0, Math.min(100, a.rh ?? 50)) / 100, tc = T - 273.15;
    const es = 611.21 * Math.exp((18.678 - tc / 234.5) * (tc / (257.14 + tc))), pv = rh * es;
    const rho = ((P - pv) * 0.028964 + pv * 0.018016) / (8.314462 * T);
    return { rho, c: 331.3 * Math.sqrt(T / 273.15), T, P, rh: rh * 100 };
  }
  // ICAO standard pressure at an altitude (m), for when only altitude is known
  const stdPressure = h => 101325 * Math.pow(1 - 2.25577e-5 * h, 5.25588);
  const stdTempK = h => 288.15 - 0.0065 * h;
  // Station pressure from a sea-level-corrected (weather report) reading at altitude h
  const stationFromSeaLevel = (pSL, h) => pSL * Math.pow(1 - 2.25577e-5 * h, 5.25588);
  // Miller stability factor, corrected for velocity and air density
  function millerSg(b, atm, v) {
    if (!b.lenM || !b.twistM || !b.diaM || !b.massKg) return null;
    const d = b.diaM / 0.0254, l = b.lenM / b.diaM, t = Math.abs(b.twistM) / b.diaM, gr = b.massKg / 6.479891e-5;
    const sg = 30 * gr / (t * t * d * d * d * l * (1 + l * l));
    const fps = (v ?? 853.44) / 0.3048, tF = (atm.T - 273.15) * 1.8 + 32, inHg = atm.P / 3386.389;
    return sg * Math.cbrt(fps / 2800) * ((tF + 460) / 519) * (29.92 / inHg);
  }
  // Wind from a clock direction: 12 = from the target (head wind), 3 = from the right (moves bullet left)
  function windVec(speed, clock) { const a = (clock % 12) * Math.PI / 6; return [-speed * Math.cos(a), 0, -speed * Math.sin(a)]; }
  // Earth rotation in the shooting frame (x downrange along the line of sight, y up, z right)
  function omegaVec(latDeg, azDeg) {
    if (latDeg == null || azDeg == null || !isFinite(latDeg) || !isFinite(azDeg)) return null;
    const p = latDeg * Math.PI / 180, A = azDeg * Math.PI / 180;
    return [OMEGA * Math.cos(p) * Math.cos(A), OMEGA * Math.sin(p), -OMEGA * Math.cos(p) * Math.sin(A)];
  }
  // One flight. cfg: mv, bc (lb/in²), model, sightH, look (rad), atm, wind [vx,vy,vz], omega; elev = bore angle above LOS (rad).
  // Frame: origin at the scope, x along the line of sight, y perpendicular up, z right. Bore starts sightH below.
  // Returns samples [x, y, z, t, v] every 'dx' metres up to xMax.
  function fly(cfg, elev, xMax, dx) {
    const atm = cfg.atm, k0 = atm.rho * Math.PI / (8 * cfg.bc * LBIN2), c = atm.c, w = cfg.wind || [0, 0, 0], om = cfg.omega;
    const gx = -GRAV * Math.sin(cfg.look || 0), gy = -GRAV * Math.cos(cfg.look || 0);
    const acc = (s, out) => {
      const rx = s[3] - w[0], ry = s[4] - w[1], rz = s[5] - w[2], vr = Math.sqrt(rx * rx + ry * ry + rz * rz);
      const k = k0 * cd(cfg.model, vr / c) * vr;
      let ax = -k * rx + gx, ay = -k * ry + gy, az = -k * rz;
      if (om) { ax -= 2 * (om[1] * s[5] - om[2] * s[4]); ay -= 2 * (om[2] * s[3] - om[0] * s[5]); az -= 2 * (om[0] * s[4] - om[1] * s[3]); }
      out[0] = s[3]; out[1] = s[4]; out[2] = s[5]; out[3] = ax; out[4] = ay; out[5] = az;
    };
    let s = [0, -cfg.sightH, 0, cfg.mv * Math.cos(elev), cfg.mv * Math.sin(elev), 0], t = 0;
    const k1 = new Array(6), k2 = new Array(6), k3 = new Array(6), k4 = new Array(6), tmp = new Array(6), out = [];
    let next = 0; const h = Math.max(5e-5, Math.min(5e-4, 0.25 / cfg.mv));
    while (s[0] <= xMax + dx && t < 12) {
      const prev = s.slice(), tp = t;
      acc(s, k1); for (let i = 0; i < 6; i++) tmp[i] = s[i] + k1[i] * h / 2;
      acc(tmp, k2); for (let i = 0; i < 6; i++) tmp[i] = s[i] + k2[i] * h / 2;
      acc(tmp, k3); for (let i = 0; i < 6; i++) tmp[i] = s[i] + k3[i] * h;
      acc(tmp, k4); for (let i = 0; i < 6; i++) s[i] += h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      t += h;
      while (next <= s[0] && next <= xMax + 1e-9) { // linear interpolation between steps (steps are ~0.25 m)
        const f = (next - prev[0]) / (s[0] - prev[0]), L = (a, b) => a + (b - a) * f;
        const vx = L(prev[3], s[3]), vy = L(prev[4], s[4]), vz = L(prev[5], s[5]);
        out.push([next, L(prev[1], s[1]), L(prev[2], s[2]), L(tp, t), Math.sqrt(vx * vx + vy * vy + vz * vz)]);
        next += dx;
      }
      if (Math.sqrt(s[3] * s[3] + s[4] * s[4] + s[5] * s[5]) < 30) break; // bullet has essentially stopped
    }
    return out;
  }
  const heightAt = (cfg, elev, x) => { const o = fly(cfg, elev, x, x); return o.length > 1 ? o[o.length - 1][1] : NaN; };
  // Bore elevation that puts the bullet on the line of sight at zeroR (secant method)
  function zeroAngle(cfg, zeroR) {
    let a0 = 0, a1 = 0.002, f0 = heightAt(cfg, a0, zeroR), f1 = heightAt(cfg, a1, zeroR);
    for (let i = 0; i < 30 && Math.abs(f1) > 1e-6; i++) {
      if (!isFinite(f0) || !isFinite(f1) || f1 === f0) break;
      const a2 = a1 - f1 * (a1 - a0) / (f1 - f0); a0 = a1; f0 = f1; a1 = a2; f1 = heightAt(cfg, a1, zeroR);
    }
    if (!isFinite(f1) || Math.abs(f1) > 1e-3) throw new Error('No zero found at that range (bullet falls short?)');
    return a1;
  }
  // Full solution. cfg adds: zeroR, bullet {massKg, diaM, lenM, twistM (+ right hand)}, spin (bool), step, maxR
  function solve(cfg) {
    const elev = cfg.elev ?? zeroAngle(cfg, cfg.zeroR), dx = cfg.step, maxR = cfg.maxR;
    const raw = fly(cfg, elev, maxR, dx);
    const sg = cfg.bullet ? millerSg(cfg.bullet, cfg.atm, cfg.mv) : null, dir = cfg.bullet && cfg.bullet.twistM < 0 ? -1 : 1;
    const rows = [];
    raw.forEach(p => {
      const x = p[0]; if (x < 1e-9) return;
      const spin = cfg.spin && sg ? dir * 1.25 * (sg + 1.2) * Math.pow(p[3], 1.83) * 0.0254 : 0;
      const z = p[2] + spin;
      rows.push({ r: x, y: p[1], z, spin, t: p[3], v: p[4], mach: p[4] / cfg.atm.c, e: 0.5 * (cfg.bullet ? cfg.bullet.massKg : 0) * p[4] * p[4],
        upMrad: -Math.atan2(p[1], x) * 1000, rightMrad: -Math.atan2(z, x) * 1000 });
    });
    return { elev, sg, rows, fine: raw };
  }
  // Maximum point-blank range for a vital zone of diameter D (m): the zero that keeps the path within ±D/2 longest.
  function mpbr(cfg, D) {
    const half = D / 2, xMax = cfg.maxR || 1000;
    const profile = zr => { const e = zeroAngle(cfg, zr); return { e, pts: fly(cfg, e, xMax, 1) }; };
    const apex = pts => pts.reduce((m, p) => p[1] > m[1] ? p : m, pts[0]);
    let lo = 10, hi = Math.min(xMax, 900), best = null;
    for (let i = 0; i < 40; i++) { // bisection on zero range: the apex rises as the zero moves out
      const mid = (lo + hi) / 2; let pr; try { pr = profile(mid); } catch (e) { hi = mid; continue; }
      const ap = apex(pr.pts); best = { zr: mid, e: pr.e, pts: pr.pts, ap };
      if (ap[1] > half) hi = mid; else lo = mid; if (hi - lo < 0.05) break;
    }
    if (!best) return null;
    const pts = best.pts, ap = best.ap;
    const near = pts.find(p => p[1] >= -half && p[0] > 0), far = pts.find(p => p[0] > ap[0] && p[1] < -half);
    const nearZero = (pts.find((p, i) => i > 0 && pts[i - 1][1] < 0 && p[1] >= 0) || [null])[0];
    return { zeroR: best.zr, elev: best.e, apexR: ap[0], apexH: ap[1], nearR: near ? near[0] : 0, nearZero, mpbr: far ? far[0] - 1 : null };
  }
  // Point-blank range with the zero you already have: last range at which the path is still within ±D/2
  function pointBlank(cfg, elev, D) {
    const pts = fly(cfg, elev, cfg.maxR || 1000, 1), half = D / 2; let last = null, apex = pts[0];
    for (const p of pts) { if (p[1] > apex[1]) apex = p; if (p[0] > 0 && Math.abs(p[1]) <= half) last = p[0]; else if (last != null && p[1] < -half) break; }
    return { limit: last, apexR: apex[0], apexH: apex[1], overHigh: apex[1] > half };
  }
  // Truing: muzzle velocity (or a BC scale) that reproduces an observed come-up (mrad, + = up) at range r
  function trueParam(cfg, which, r, obsMrad) {
    const f = p => { const c = Object.assign({}, cfg, which === 'mv' ? { mv: p } : { bc: p }); const s = solve(Object.assign(c, { step: r, maxR: r }));
      return s.rows.length ? s.rows[s.rows.length - 1].upMrad - obsMrad : NaN; };
    let p0 = which === 'mv' ? cfg.mv : cfg.bc, p1 = p0 * 1.02, f0 = f(p0), f1 = f(p1);
    for (let i = 0; i < 30 && Math.abs(f1) > 1e-5; i++) { if (f1 === f0) break; const p2 = p1 - f1 * (p1 - p0) / (f1 - f0); p0 = p1; f0 = f1; p1 = p2; f1 = f(p1); }
    if (!isFinite(f1) || Math.abs(f1) > 0.01) throw new Error('Could not match that drop');
    return p1;
  }
  return { cd, atmosphere, stdPressure, stdTempK, stationFromSeaLevel, millerSg, windVec, omegaVec, fly, zeroAngle, solve, mpbr, pointBlank, trueParam, LBIN2 };
})();
