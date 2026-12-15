// Grainwise — Section 8: self-test
// Loaded by index.html as a classic script; all files share one global scope.
/* =================================================================
   SECTION 8 — SELF-TEST (known-answer cases)
   ================================================================= */
function selfTest() {
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  const T = [
    ['Cost per round: $50/lb powder, 77 gr; $60/100 bullets; $100/1000 primers; $80/50 cases, 5 loadings = $1.57', () => {
      const db = { powders: { p: { price: 50, priceQty: LB } }, bullets: { b: { price: 60, priceQty: 100 } }, primers: { r: { price: 100, priceQty: 1000 } }, brass: { c: { price: 80, priceQty: 50, reloads: 5 } } };
      const c = costPerRound({ powderId: 'p', bulletId: 'b', primerId: 'r', brassId: 'c', charge: 77 * GR }, (st, id) => db[st][id]);
      return near(c.total, 0.55 + 0.60 + 0.10 + 0.32, 1e-9) && !c.missing.length && near(c.parts[0][1], 0.55, 1e-9); }],
    ['Cost per round lists unpriced parts instead of guessing', () => { const c = costPerRound({ bulletId: 'b', charge: 77 * GR }, () => ({})); return c.parts.length === 0 && c.missing.join() === 'Powder,Bullet,Primer,Brass'; }],
    ['Purchase blends price: 100 @ $0.60 + 100 for $70 → 200 @ $0.65', () => { const o = applyPurchase('bullets', { onHand: 100, price: 60, priceQty: 100 }, 100, 70); return o.onHand === 200 && near(unitCost(o), 0.65, 1e-12); }],
    ['Loading 21 rounds of 77 gr uses 1,617 gr powder, 21 bullets, 21 primers', () => { const u = usageFor({ powderId: 'p', bulletId: 'b', primerId: 'r', brassId: 'c', charge: 77 * GR }, 21); return u.length === 3 && near(u[0][2] / GR, 1617, 1e-9) && u[1][2] === 21 && u[2][2] === 21; }],
    ['OCW session 76.8–78.0 gr, 7 charges × 3 planned = 21 rounds, 1,625.4 gr powder', () => { const strings = [76.8, 77.0, 77.2, 77.4, 77.6, 77.8, 78.0].map(c => ({ charge: c * GR, planned: 3, shots: [] }));
      const u = usageForSession({ strings }, 'p', 'b', 'r'); return u.n === 21 && near(u.kg / GR, 1625.4, 1e-6) && u.use.length === 3 && u.use[2][2] === 21; }],
    ['Session card with more shots than planned counts the shots', () => sessionRounds({ charge: GR, planned: 3, shots: [{}, {}, {}, {}] }) === 4 && sessionRounds({ charge: GR, shots: [] }) === 1 && sessionRounds({ charge: null, planned: 3 }) === 0],
    ['Chrono table: Rangecraft header row found, FPS converted to m/s, shot numbers kept', () => { const r = parseChronoRows([['Date', 'December 3, 2026'], [], ['SHOT #', 'SPEED (FPS)', 'DEV/AVG (FPS)', 'KE (FT-LB)', 'POWER FACTOR', 'TIME'], [1, 2864.2, -6.4, 3824.6, 601.5, '8:41:43 AM'], [2, 2875.7, 5.1, 3855.3, 603.9, '8:46:55 AM']]); return r.shots.length === 2 && r.shots[1].n === 2 && near(r.shots[0].v, 2864.2 * 0.3048, 1e-9) && r.meta.date === 'December 3, 2026'; }],
    ['Chrono CSV with a m/s column', () => { const r = parseChronoRows(csvRows('Shot,Velocity (m/s)\n1,872.3\n2,875.1\n')); return r.shots.length === 2 && near(r.shots[0].v, 872.3, 1e-9) && r.meta.unit === 'mps'; }],
    ['Round-robin 3 charges × 2: shots 1,4 → card 1; 2,5 → card 2; 3,6 → card 3', () => { const o = distributeShots([1, 2, 3, 4, 5, 6], [2, 2, 2], 'rr'); return o[0].map(x => x.v).join() === '1,4' && o[2].map(x => x.fn).join() === '3,6'; }],
    ['Consecutive 3 charges × 2: shots 1,2 → card 1', () => { const o = distributeShots([1, 2, 3, 4, 5, 6], [2, 2, 2], 'cons'); return o[0].map(x => x.v).join() === '1,2' && o[2].map(x => x.fn).join() === '5,6'; }],
    ['Paste with x for a miss; wrong count is refused', () => { const v = parseFired('2875, x 2881\n2869'); return v.length === 4 && v[1] === null && v[3] === 2869 && distributeShots(v, [2, 1], 'rr') === null; }],
    ['Shot chart: 2 seating cards × 3 + 1 empty card = shots 1–7, #7 is a "?"', () => { const mk = c => ({ cbto: c * IN, charge: 77.4 * GR, shots: [870, 872, 874].map(v => ({ v })) }); const d = shotOrderData({ testType: 'seating', strings: [mk(2.763), mk(2.753), { cbto: 2.743 * IN, charge: 77.4 * GR, shots: [] }] });
      return d.shots.map(x => x.n).join() === '1,2,3,4,5,6,7' && d.shots[6].miss && d.cards[0].lbl === (UNITS === 'imp' ? '2.763' : '70.18') && /\?<\/text>/.test(shotOrderSVG(d, 600, 320)); }],
    ['Shot chart: chrono shot numbers 1,2,4 → #3 drawn as a missed round', () => { const d = shotOrderData({ testType: 'ocw', strings: [{ charge: 77 * GR, shots: [{ v: 870, fn: 1 }, { v: 871, fn: 4 }] }, { charge: 77.2 * GR, shots: [{ v: 872, fn: 2 }] }] }); return d.shots.length === 4 && d.shots[2].n === 3 && d.shots[2].miss; }],
    ['Farthest pair of 3 holes', () => farthestPair([[0, 0], [1, 0], [0, 3]]).join() === '1,2'],
    ['Load density: 77.4 gr N565 (960 g/l) in 96 gr H2O case = 84% (80.6/96)', () => { const cap = 96 * GR / 1000; const d = loadDensity(77.4 * GR, 960, cap, null, null); return Math.round(d.total * 1000) === 840 && d.net === null; }],
    ['Load density after a 0.400 in deep .308 bullet is higher than whole-case figure', () => { const d = loadDensity(77.4 * GR, 960, 96 * GR / 1000, 0.4 * 0.0254, 0.308 * 0.0254); return d.net > d.total && d.net > 0.9 && d.net < 0.93; }],
    ['Maker bulk density fallback: Vihtavuori N568 = 907 g/l', () => bulkOf({ maker: 'Vihtavuori', name: 'N568' }).v === 907 && bulkOf({ maker: 'Hodgdon', name: 'H1000' }) === null],
    ['Jump: jam CBTO 2.801, loaded 2.761 = 0.040 jump; other bullet flagged', () => { const fa = { jamCBTO: 2.801 * 0.0254, jamBulletId: 'b1' }; const j = jumpOf(fa, 'b1', 2.761 * 0.0254), k = jumpOf(fa, 'b2', 2.811 * 0.0254); return near(j.jump / 0.0254, 0.040, 1e-9) && !j.other && k.other && k.jump < 0; }],
    ['Fit: the bullet\'s own fit record wins; another bullet\'s record is never used', () => { const keep = D.fits; try {
      D.fits = [{ id: 'f1', firearmId: 'fa', bulletId: 'b1', jamCBTO: 2.801 * IN, date: '2026-12-02' }, { id: 'f2', firearmId: 'fa', bulletId: 'b2', jamCBTO: 2.900 * IN }];
      const fa = { id: 'fa' }, a = fitFor(fa, 'b1'), b = fitFor(fa, 'b3'); return near(a.jam / IN, 2.801, 1e-9) && !a.other && b === null; } finally { D.fits = keep; } }],
    ['Fit: jam 2.801 — 2.771 clear (0.030), 2.791 amber (0.010 off jam), 2.805 red (into lands)', () => { const keep = D.fits; try {
      D.fits = [{ id: 'f1', firearmId: 'fa', bulletId: 'b1', jamCBTO: 2.801 * IN }]; const fa = { id: 'fa' };
      const a = fitCheck(fa, 'b1', 2.771 * IN), b = fitCheck(fa, 'b1', 2.791 * IN), c = fitCheck(fa, 'b1', 2.805 * IN);
      return a.level === 'ok' && near(a.jump / IN, 0.030, 1e-9) && b.level === 'amber' && c.level === 'red'; } finally { D.fits = keep; } }],
    ['Fit: dummy 2.761 CBTO / 3.640 COAL → 2.771 CBTO ≈ 3.650 COAL; magazine 3.655 tight, 3.640 too long', () => { const keep = D.fits; try {
      D.fits = [{ id: 'f1', firearmId: 'fa', bulletId: 'b1', jamCBTO: 2.801 * IN, dummyCBTO: 2.761 * IN, dummyCOAL: 3.640 * IN }];
      const t = fitCheck({ id: 'fa', magCOAL: 3.655 * IN }, 'b1', 2.771 * IN), u = fitCheck({ id: 'fa', magCOAL: 3.640 * IN }, 'b1', 2.771 * IN), v = fitCheck({ id: 'fa', magCOAL: 3.700 * IN }, 'b1', 2.771 * IN);
      return t.coalEst && near(t.coal / IN, 3.650, 1e-9) && t.level === 'amber' && u.level === 'red' && v.level === 'ok'; } finally { D.fits = keep; } }],
    ['Fit: a measured COAL is used instead of the estimate', () => { const keep = D.fits; try { D.fits = [{ id: 'f1', firearmId: 'fa', bulletId: 'b1', jamCBTO: 2.801 * IN, dummyCBTO: 2.761 * IN, dummyCOAL: 3.640 * IN }];
      const o = fitCheck({ id: 'fa' }, 'b1', 2.771 * IN, 3.660 * IN); return !o.coalEst && near(o.coal / IN, 3.660, 1e-9); } finally { D.fits = keep; } }],
    ['Seating steps 2.791 −0.020 ×5 → 2.791 … 2.711', () => { const st = seatingSteps({ start: 2.791 * IN, step: -0.020 * IN, count: 5 }); return st.length === 5 && near(st[4] / IN, 2.711, 1e-9); }],
    ['Drawings: only links starting http(s) are clickable; images listed per record, oldest first', () => { const keep = D.photos; try {
      D.photos = [{ id: 'p2', kind: 'doc', ownerStore: 'cartridges', ownerId: 'c1', created: '2026-12-02T02' }, { id: 'p1', kind: 'doc', ownerStore: 'cartridges', ownerId: 'c1', created: '2026-12-02T01' }, { id: 'g', ownerId: 'c1' }, { id: 'p3', kind: 'doc', ownerStore: 'firearms', ownerId: 'c1' }];
      return isLink('https://saami.org/x.pdf') && !isLink('javascript:alert(1)') && !isLink('Z299.4 p.112') && docsFor('cartridges', 'c1').map(p => p.id).join() === 'p1,p2'; } finally { D.photos = keep; } }],
    ['Targets PDF: 5 targets → 3 pages, valid header, xref and page count', () => { const b = buildTargetPDF('mil', [1, 2, 3, 4, 5].map(i => ({ title: 'Step ' + i, values: ['2026-12-03'] }))); const t = Array.from(b, c => String.fromCharCode(c)).join('');
      const x = +t.match(/startxref\n(\d+)/)[1]; return t.startsWith('%PDF-1.4') && t.slice(x, x + 4) === 'xref' && /\/Count 3 /.test(t) && t.trim().endsWith('%%EOF'); }],
    ['Burn chart: 176 powders; N565 #156, N568 #168; RL-26 = Reloder 26 (#160); H4831SC shares #146; "4350" alone is ambiguous', () => BURN_CHART.length === 176 && burnRankOf({ maker: 'Vihtavuori', name: 'N565' }) === 156 && burnRankOf({ maker: 'Vihtavuori', name: 'N568' }) === 168 && burnRankOf({ maker: 'Alliant', name: 'RL-26' }) === 160 && burnRankOf({ maker: 'Hodgdon', name: 'H4831SC' }) === 146 && burnRankOf({ name: '4350' }) === null && burnRankOf({ maker: 'IMR', name: 'IMR 4350' }) === 130 && burnLabel('Alliant RELODER 25') === 'Alliant Reloder 25'],
    ['Labels: 7 cards on Avery 5160 starting at label 29 → 2 sheets + checklist = 3 pages; 5163 at 1 → 1 sheet', () => { const ls = Array.from({ length: 7 }, (_, i) => ({ head: 'OCW ' + (i + 1) + '/7', big: '77.' + i + ' gr N565', lines: ['CBTO 2.761'], rounds: 3, step: i + 1, charge: 0.005, cbto: 0.07 }));
      const pages = b => +(Array.from(b, c => String.fromCharCode(c)).join('').match(/\/Count (\d+)/) || [])[1];
      return pages(buildLabelsPDF(ls, { stock: 'a5160', start: 29, sheet: true })) === 3 && pages(buildLabelsPDF(ls, { stock: 'a5163', start: 1 })) === 1 && pages(buildLabelsPDF(ls, { stock: 'a5163', start: 1, copies: 2 })) === 2; }],
    // External ballistics: known answers from py-ballisticcalc 3.1.1 (open-source point-mass solver validated against JBM)
    ...(() => { const IN = 0.0254, YD = 0.9144, FPS = 0.3048;
      const run = (c, wind, clock) => EB.solve({ mv: c.fps * FPS, bc: c.bc, model: c.model, sightH: c.sh * IN, atm: EB.atmosphere({ tempK: (c.tF - 32) / 1.8 + 273.15, pressPa: c.inHg * 3386.389, rh: c.rh }),
        wind: EB.windVec(wind * 0.44704, clock), omega: null, bullet: { massKg: c.gr * 6.479891e-5, diaM: c.dia * IN, lenM: c.len * IN, twistM: c.twist * IN }, spin: true, zeroR: c.zero * YD, step: 100 * YD, maxR: 1000 * YD }).rows;
      const prc = { model: 'G7', bc: 0.303, gr: 210, dia: 0.308, len: 1.574, fps: 2867, sh: 1.75, twist: 8.5, zero: 100, inHg: 29.92, tF: 59, rh: 0 };
      const g1 = { model: 'G1', bc: 0.462, gr: 168, dia: 0.308, len: 1.215, fps: 2650, sh: 1.5, twist: 10, zero: 100, inHg: 29.92, tF: 59, rh: 0 };
      return [
        ['Ext. ballistics: 300 PRC 210 TGK G7 .303 @ 2867, 500 yd drop −46.5 in, 2137 fps (reference)', () => { const r = run(prc, 0, 3)[4]; return near(r.y / IN, -46.5, 0.15) && near(r.v / FPS, 2137, 1.5); }],
        ['Ext. ballistics: same, 10 mph from 9 o\'clock with spin drift: 1000 yd drift 76.9 in right (reference)', () => near(run(prc, 10, 9)[9].z / IN, 76.9, 0.3)],
        ['Ext. ballistics: .308 168 G1 .462 @ 2650, 1000 yd drop −422.4 in, 1152 fps (reference)', () => { const r = run(g1, 0, 3)[9]; return near(r.y / IN, -422.4, 0.4) && near(r.v / FPS, 1152, 1.5); }],
        ['Ext. ballistics: MPBR, 6 in zone: apex +3.0 in, zero ≈250 yd, MPBR ≈293 yd', () => { const atm = EB.atmosphere({ tempK: 288.15, pressPa: 101325, rh: 0 });
          const m = EB.mpbr({ mv: 2867 * FPS, bc: 0.303, model: 'G7', sightH: 1.75 * IN, atm, maxR: 800 * YD }, 6 * IN); return m && near(m.apexH / IN, 3, 0.02) && m.mpbr > 285 * YD && m.mpbr < 300 * YD && m.zeroR > 240 * YD && m.zeroR < 260 * YD; }],
        ['Ext. ballistics: truing recovers the MV that produced a come-up (2850 fps from a 2867 start)', () => { const atm = EB.atmosphere({ tempK: 288.15, pressPa: 101325, rh: 0 });
          const cfg = { mv: 2850 * FPS, bc: 0.303, model: 'G7', sightH: 1.75 * IN, atm }; cfg.elev = EB.zeroAngle(cfg, 100 * YD);
          const obs = EB.solve(Object.assign({}, cfg, { step: 600 * YD, maxR: 600 * YD })).rows[0].upMrad;
          return near(EB.trueParam(Object.assign({}, cfg, { mv: 2867 * FPS }), 'mv', 600 * YD, obs) / FPS, 2850, 0.5); }],
        ['Ext. ballistics: zero made on a 59 °F day shoots high at 100 yd on a 95 °F day (thinner air)', () => { const c0 = { mv: 2867 * FPS, bc: 0.303, model: 'G7', sightH: 1.75 * IN, atm: EB.atmosphere({ tempK: 288.15, pressPa: 101325, rh: 50 }) };
          const elev = EB.zeroAngle(c0, 100 * YD); const hot = EB.solve(Object.assign({}, c0, { atm: EB.atmosphere({ tempK: 308.15, pressPa: 101325, rh: 50 }), elev, step: 100 * YD, maxR: 100 * YD })).rows[0];
          return hot.y > 0 && hot.y < 0.2 * IN; }],
        ['Ext. ballistics: moist air is lighter than dry air at the same temperature and pressure', () => EB.atmosphere({ tempK: 303.15, pressPa: 101325, rh: 90 }).rho < EB.atmosphere({ tempK: 303.15, pressPa: 101325, rh: 0 }).rho]
      ]; })(),
    ...(() => { const lot = { id: 'L1', cartridgeId: 'C1', count: 200, firings: 2 }, lots = [lot], card = n => ({ charge: 5e-3, mode: 'shots', planned: n, shots: [] });
      const ses = (id, extra, cards) => Object.assign({ id, firearmId: 'F?', strings: cards }, extra);
      const A = ses('a', { brassId: 'L1' }, [card(3), card(3)]), B = ses('b', { brassId: 'L1' }, [card(5)]), X = ses('x', { brassId: 'L2' }, [card(10)]);
      return [
        ['Brass: fired pile = rounds of sessions using the lot; other lots ignored; ready = count − pile', () => { const st = brState(lot, [A, B, X], lots); return st.pile === 11 && st.ready === 189 && !st.tracked; }],
        ['Brass: recount sets the pile; earlier sessions are not counted again, later ones are', () => { const r = brRecount(lot, [A, B], lots, { count: 190, pile: 30 }), C = ses('c', { brassId: 'L1' }, [card(4)]);
          return brState(r, [A, B], lots).pile === 30 && brState(r, [A, B, C], lots).pile === 34 && brState(r, [A, B, C], lots).ready === 156; }],
        ['Brass: prep cycle moves to the next firing, empties the pile, takes culls off; Undo restores', () => { const p = brPrep(lot, [A, B], lots, { culled: 3, steps: ['size', 'trim'], cap: 97 * 6.479891e-8, date: '2026-12-06' }), st = brState(p, [A, B], lots), u = brUndoPrep(p);
          return p.firings === 3 && st.pile === 0 && p.count === 197 && near(p.caseCap / 6.479891e-8, 97, 1e-9) && p.lastTrim === '2026-12-06' && p.prepLog[0].prepped === 11 && u.firings === 2 && u.count === 200 && brState(u, [A, B], lots).pile === 11 && !u.prepLog.length; }],
        ['Brass: a session with no lot uses the only lot for the rifle\'s cartridge (assumed), none if two', () => { const fa = D.firearms[0]; if (!fa || !fa.cartridgeId) return true; const one = [{ id: 'q1', cartridgeId: fa.cartridgeId }], two = one.concat([{ id: 'q2', cartridgeId: fa.cartridgeId }]), s0 = { firearmId: fa.id };
          const i1 = sesBrassInfo(s0, one), i2 = sesBrassInfo(s0, two); return i1.id === 'q1' && i1.assumed && i2.id === null; }]
      ]; })(),
    ['Targets at 200 yd: squares double (0.72 in), MIL grid cut to ±0.5 mil on one sheet; 1 per sheet past 100 yd', () => { const g = tgGeom('mil', 200, 3.75 * 72); const b = buildTargetPDF('mil', [1, 2, 3].map(i => ({ title: 'T' + i })), { dist: 200, per: 2 }); const t = Array.from(b, c => String.fromCharCode(c)).join('');
      return near(g.SQ / 72, 0.72, 1e-9) && g.N === 5 && g.bracket === 5 && /\/Count 3 /.test(t) && tgPerSheet(100, 2) === 2 && tgPerSheet(300, 2) === 1 && tgGeom('mil', 300, 3.75 * 72).N === 3; }],
    ['Targets at 100 yd keep the original size; 1 per sheet option', () => { const g = tgGeom('mil', 100, 6 * 0.36 * 72); const b = buildTargetPDF('moa', [1, 2].map(i => ({ title: 'T' + i })), { dist: 100, per: 1 }); const t = Array.from(b, c => String.fromCharCode(c)).join(''); return near(g.SQ / 72, 0.36, 1e-9) && g.N === 6 && /\/Count 2 /.test(t); }],
    ['Targets: MOA grid square = 0.25 MOA = 0.2618 in; MIL = 0.36 in', () => near(TGT.moa.sq, 0.2618, 1e-9) && TGT.mil.sq === 0.36 && near(TGT.moa.bar.len, 4.1888, 1e-9)],
    ['PDF text: non-Latin characters are replaced, brackets escaped', () => pdfSafe('a≈b–c…') === 'a~b-c...' && pdfFit('x'.repeat(200), 'F1', 10, 50).endsWith('...')],
    ['Powder temp range start 68, end 41 °F', () => { const r = powderRange({ powderTemp: toSI('temp', 68, 'imp'), powderTempEnd: toSI('temp', 41, 'imp') }); return near(fromSI('temp', r[0], 'imp'), 41, 1e-9) && near(fromSI('temp', r[1], 'imp'), 68, 1e-9) && powderRange({}) === null; }],
    ['Empty charge card counts as shot with no velocity', () => { const q = numberShots([{ charge: 1, shots: [{ v: 800 }] }, { charge: 2, shots: [] }, { charge: 3, shots: [{ v: 810 }] }]); return q[1].shots[0].miss && q[1].shots[0].n === 2 && q[2].shots[0].n === 3 && stringStats(q[1]) === null; }],
    ['Shot-number list 1,2,3,5 → "1–3, 5"', () => numList([5, 1, 2, 3]) === '1–3, 5'],
    ['1 gr = 0.06479891 g', () => near(toSI('mass_gr', 1, 'imp'), 6.479891e-5, 1e-12)],
    ['42.5 gr round-trips', () => near(fromSI('mass_gr', toSI('mass_gr', 42.5, 'imp'), 'imp'), 42.5, 1e-9)],
    ['62,000 psi = 427.47 MPa', () => near(toSI('press', 62000, 'imp') / 1e6, 427.475, 0.001)],
    ['62,000 psi ≈ 4,275 bar', () => near(fromSI('press', toSI('press', 62000, 'imp'), 'met'), 4274.75, 0.01)],
    ['32 °F = 273.15 K', () => near(toSI('temp', 32, 'imp'), 273.15, 1e-9)],
    ['212 °F = 100 °C', () => near(fromSI('temp', toSI('temp', 212, 'imp'), 'met'), 100, 1e-9)],
    ['29.92 inHg = 1013.2 hPa', () => near(fromSI('baro', toSI('baro', 29.92, 'imp'), 'met'), 1013.21, 0.01)],
    ['1 in = 25.4 mm', () => near(fromSI('len_in', toSI('len_in', 1, 'imp'), 'met'), 25.4, 1e-9)],
    ['2,800 fps = 853.44 m/s', () => near(toSI('vel', 2800, 'imp'), 853.44, 1e-9)],
    ['52 gr H₂O = 3.3695 cm³', () => near(fromSI('cap', toSI('cap', 52, 'imp'), 'met'), 3.36954, 1e-4)],
    ['Seating depth 1.910 + 1.250 − 2.800 = 0.360 in', () => near(fromSI('len_in', seatingDepth(toSI('len_in', 1.91, 'imp'), toSI('len_in', 1.25, 'imp'), toSI('len_in', 2.8, 'imp')), 'imp'), 0.36, 1e-9)],
    ['Charge 42.0 over max 41.5 → over', () => chargeStatus(toSI('mass_gr', 42, 'imp'), toSI('mass_gr', 39, 'imp'), toSI('mass_gr', 41.5, 'imp')) === 'over'],
    ['Charge equal to max → in range', () => chargeStatus(toSI('mass_gr', 41.5, 'imp'), toSI('mass_gr', 39, 'imp'), toSI('mass_gr', 41.5, 'imp')) === 'inrange'],
    ['No published max → none', () => chargeStatus(1, null, null) === 'none'],
    ['Start > max → bad', () => chargeStatus(1, 3, 2) === 'bad'],
    ['Band: 54–55k vs 62k MAP → green', () => bandColor(54000, 55000, 62000) === 'green'],
    ['Band: 54–57k vs 62k MAP → amber', () => bandColor(54000, 57000, 62000) === 'amber'],
    ['Band: 58–63k vs 62k MAP → red', () => bandColor(58000, 63000, 62000) === 'red'],
    ['CSV escapes quotes and commas', () => csvCell('a,"b"') === '"a,""b"""'],
    ['HTML escaping', () => esc('<x>&"\'') === '&lt;x&gt;&amp;&quot;&#39;'],
    ['Backup round-trip validates', () => validateBackup(JSON.parse(JSON.stringify(buildBackup()))).ok === true],
    ['Foreign JSON rejected', () => validateBackup({ app: 'Other', stores: {} }).ok === false],
    ['Starter IDs are unique', () => { const st = starterRecords(); const ids = [...st.cartridges, ...st.powders].map(r => r.id); return new Set(ids).size === ids.length; }],
    ['Starter powders carry no model parameters', () => starterRecords().powders.every(p => p.force == null && p.beta == null && p.paramStatus === 'none')],
    ['VV N555 published energy = 3,700 J/g', () => { const p = starterRecords().powders.find(r => r.name === 'N555'); return p && p.mfrEnergy === 3.7e6 && p.bulkDensity === 900; }],
    ['3-shot c-t-c: right triangle 1×1 in → 1.414 in', () => near(fromSI('len_in', groupStats([[0, 0], [toSI('len_in', 1, 'imp'), 0], [0, toSI('len_in', 1, 'imp')]]).ctc, 'imp'), Math.SQRT2, 1e-9)],
    ['Edge-to-edge = c-t-c + .243 in', () => near(fromSI('len_in', groupStats([[0, 0], [toSI('len_in', 0.5, 'imp'), 0]], toSI('len_in', 0.243, 'imp')).e2e, 'imp'), 0.743, 1e-9)],
    ['1.047 in at 100 yd ≈ 1.000 MOA', () => near(groupStats([[0, 0], [toSI('len_in', 1.047, 'imp'), 0]], null, toSI('range', 100, 'imp')).moa, 1.0, 0.001)],
    ['10 cm at 100 m = 1.000 MIL', () => near(groupStats([[0, 0], [0.1, 0]], null, 100).mil, 0.9999997, 1e-6)],
    ['Mean radius of square corners = half diagonal', () => near(groupStats([[0, 0], [2, 0], [2, 2], [0, 2]]).mr, Math.SQRT2, 1e-12)],
    ['Homography: skewed photo square → true square', () => { const H = homography([[10, 20], [110, 30], [100, 130], [5, 115]], [[0, 0], [1, 0], [1, 1], [0, 1]]); const q = applyH(H, [100, 130]); return near(q[0], 1, 1e-9) && near(q[1], 1, 1e-9); }],
    ['Homography preserves a pure scale', () => { const H = homography([[0, 0], [200, 0], [200, 200], [0, 200]], [[0, 0], [1, 0], [1, 1], [0, 1]]); const q = applyH(H, [50, 150]); return near(q[0], 0.25, 1e-12) && near(q[1], 0.75, 1e-12); }],
    ['χ²(0.95, 9) = 16.919', () => near(chi2inv(0.95, 9), 16.919, 0.002)],
    ['χ²(0.05, 9) = 3.325', () => near(chi2inv(0.05, 9), 3.325, 0.002)],
    ['χ²(0.975, 1) = 5.024', () => near(chi2inv(0.975, 1), 5.024, 0.002)],
    ['SD 10, n 10 → 90% CI 7.29–16.45', () => { const c = sdCI(10, 10); return near(c[0], 7.293, 0.005) && near(c[1], 16.45, 0.01); }],
    ['String stats: 2870/2880/2890 fps → SD 10, ES 20', () => { const ss = stringStats({ shots: [2870, 2880, 2890].map(v => ({ v: toSI('vel', v, 'imp') })) }); return near(fromSI('vel', ss.mean, 'imp'), 2880, 1e-9) && near(fromSI('vel', ss.sd, 'imp'), 10, 1e-9) && near(fromSI('vel', ss.es, 'imp'), 20, 1e-9); }],
    ['Excluded shot is left out', () => stringStats({ shots: [{ v: 800 }, { v: 900, ex: true }] }).n === 1],
    ['Summary entry used as given', () => { const ss = stringStats({ mode: 'summary', sumN: 5, sumMean: 850, sumSD: 3 }); return ss.n === 5 && ss.mean === 850 && ss.sd === 3; }],
    ['Flat spot found between 2 equal velocities', () => { const P = [[60, 850], [61, 865], [62, 866], [63, 881]].map(([c, v]) => ({ charge: c, mean: v })); const f = flatSpots(P); return f.length === 1 && f[0][0] === 61; }],
    ['Pressure-sign charge excluded from trend', () => flatSpots([[1, 10], [2, 20], [3, 30], [4, 30, 1]].map(([c, v, x]) => ({ charge: c, mean: v, stop: !!x }))).length === 0],
    ['Bracketing: ceiling is the lower max', () => { const e = effRef({ refType: 'bracketing (nearest bullet weights)', brLoMax: 5, brHiMax: 4.8, brLoStart: 4.5, brHiStart: 4.3 }); return e.max === 4.8 && e.start === 4.3 && e.kind === 'bracketing'; }],
    ['Paste parser reads mixed separators', () => JSON.stringify(parseList('2875, 2881\n2869 2870,5')) === '[2875,2881,2869,2870.5]'],
    ['Ladder 76.0 +0.3 ×10, max 78.5 → 9 kept, 1 dropped', () => { const L = ladderRungs(toSI('mass_gr', 76, 'imp'), toSI('mass_gr', 0.3, 'imp'), 10, toSI('mass_gr', 78.5, 'imp'), null); return L.keep.length === 9 && L.dropped.length === 1 && near(fromSI('mass_gr', L.keep[8], 'imp'), 78.4, 1e-9); }],
    ['Ladder stops below logged pressure signs', () => { const L = ladderRungs(toSI('mass_gr', 78, 'imp'), toSI('mass_gr', 0.4, 'imp'), 5, null, toSI('mass_gr', 79.4, 'imp')); return L.keep.length === 4 && near(fromSI('mass_gr', L.dropped[0][0], 'imp'), 79.6, 1e-9); }],
    ['Ladder charges land on clean 0.01 gr values', () => { const L = ladderRungs(toSI('mass_gr', 70.1, 'imp'), toSI('mass_gr', 0.3, 'imp'), 8, null, null); return L.keep.every(c => near(fromSI('mass_gr', c, 'imp') * 100 % 1, 0, 1e-6) || near(fromSI('mass_gr', c, 'imp') * 100 % 1, 1, 1e-6)); }],
    ['Published lines filter to the recipe bullet + powder', () => { const keep = D.refloads; D.refloads = [{ id: 'a', bulletId: 'b1', cartridgeId: 'c1', powderId: 'p1', max: 1 }, { id: 'b', bulletId: 'b2', cartridgeId: 'c1', powderId: 'p1', max: 1 }, { id: 'c', bulletId: 'b1', cartridgeId: 'c1', powderId: 'p2', max: 1 }]; const pub = refOptionsFor({ bulletId: 'b1', powderId: 'p1' }, 'pub').map(x => x.id).join(), br = refOptionsFor({ bulletId: 'b1', powderId: 'p1' }, 'bracket').map(x => x.id).join(); D.refloads = keep; return pub === 'a' && br === 'b'; }],
    ['Recipe without published data is flagged', () => recipeChecks({ charge: 1 }).some(c => c[0] === 'red' && /No published data/.test(c[1]))]
  ];
  const res = T.map(([n, fn]) => { let ok = false, err = ''; try { ok = !!fn(); } catch (e) { err = e.message; } return { n, ok, err }; });
  return res;
}

