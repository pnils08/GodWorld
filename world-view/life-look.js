// A street's own dress. LIFE.look(kit) is called once per place, after the lots, lamps, traffic and street detail are
// built and before the people. It runs only on a page built with LOOK=1 (build.js; off until the builder has seen it).
//
// Two sources, neither of them this file:
//   k.ST.look   hoods.js: the pavement, the line along the roofs, what stands on them, what stands proud of a front,
//               what a house has in front of it, the lamp. Each entry hangs off phrases of the canon paragraph.
//   k.LAY.furn  build.js STREET_FURN: what stands on the pavement, by the sheet's own label for the street
//               (Neighborhood_Map.EmployerCharacter).
// Nothing here is sim data and nothing is lettered. Every draw is from this file's own seeded stream
// (<street>|look...), so the lots, the people and the traffic fall where they did. Draw calls: up to 7 a place
// (boxes, cylinders, cones, balls, lit pieces, ground pieces, road patches) plus the pavement's own texture.
(function () {
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // the page's wall grid (template.html WALLS: n, win, tile), copied so a balcony lands under a window
  var WALLS = { brick: { n: 2, win: [30, 38] }, works: { n: 2, win: [46, 42] }, loft: { n: 2, win: [46, 42] }, stucco: { n: 3, win: [20, 24] }, concrete: { n: 4, win: [18, 18] }, glass: { n: 4, win: [27, 27] }, flats: { n: 3, win: [30, 26] } };
  var FOOD = /restaurant|dining|cafe|bar\b|food|brew|kitchen|taquer|pizz|ramen|coffee|lounge|brunch|ice cream|dessert|bakery|patisserie|noodle|diner|tavern|bistro/i;
  var GLASS = [44, 0.5, 0.9], IRON = [225, 0.06, 0.13], WOOD = [28, 0.4, 0.26], STEEL = [215, 0.05, 0.5], STONE = [38, 0.08, 0.62], LEAF = [118, 0.4, 0.24], LEAF2 = [100, 0.38, 0.3], TERRA = [16, 0.5, 0.4], CONC = [40, 0.04, 0.55];
  var PAVES = {};
  // one tile of pavement, painted near white: the street's own tone is the material's colour. [metres a tile, painter]
  var PAVE = {
    slab: [2.4, function (g, S, d) { var n = 2, c = S / n; for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var v = 205 + Math.floor(d() * 40); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x * c, y * c, c, c); } g.fillStyle = 'rgba(0,0,0,.4)'; for (var q = 0; q < n; q++) { g.fillRect(q * c, 0, 3, S); g.fillRect(0, q * c, S, 3); } }],
    'new': [3.0, function (g, S, d) { var rows = 4, c = S / rows; for (var y = 0; y < rows; y++) for (var x = 0; x < 2; x++) { var v = 225 + Math.floor(d() * 26); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x * S / 2 + (y % 2) * S / 4 - S / 4, y * c, S / 2, c); g.fillRect(x * S / 2 + (y % 2) * S / 4 + S * 0.75, y * c, S / 2, c); } g.fillStyle = 'rgba(0,0,0,.22)'; for (y = 0; y < rows; y++) { g.fillRect(0, y * c, S, 2); for (x = 0; x < 3; x++) g.fillRect(x * S / 2 + (y % 2) * S / 4 - 1, y * c, 2, c); } }],
    brick: [1.6, function (g, S, d) { var bw = S / 8, bh = S / 16; for (var y = 0; y < 16; y++) for (var x = -1; x < 8; x++) { var v = 150 + Math.floor(d() * 100), w = d(); g.fillStyle = 'rgb(' + v + ',' + Math.floor(v * (0.86 + w * 0.1)) + ',' + Math.floor(v * (0.78 + w * 0.12)) + ')'; g.fillRect(x * bw + (y % 2) * bw / 2 + 1, y * bh + 1, bw - 2, bh - 2); } }, '#5a5148'],
    stone: [3.2, function (g, S, d) { var rows = 5, c = S / rows; for (var y = 0; y < rows; y++) { var x = -d() * 60; while (x < S) { var w = 50 + d() * 90, v = 200 + Math.floor(d() * 50), t = d(); g.fillStyle = 'rgb(' + v + ',' + Math.floor(v * (0.95 + t * 0.04)) + ',' + Math.floor(v * (0.88 + t * 0.1)) + ')'; g.fillRect(x + 1.5, y * c + 1.5, w - 3, c - 3); x += w; } } }, '#77716a'],
    tile: [1.2, function (g, S, d) { var n = 4, c = S / n; for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var v = ((x + y) % 2 ? 236 : 176) + Math.floor(d() * 18); g.fillStyle = 'rgb(' + v + ',' + Math.floor(v * 0.94) + ',' + Math.floor(v * 0.88) + ')'; g.fillRect(x * c + 1, y * c + 1, c - 2, c - 2); } }, '#6b6058'],
    worn: [4.8, function (g, S, d) { var n = 4, c = S / n, q; for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { var v = 180 + Math.floor(d() * 60); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(x * c, y * c, c, c); } g.fillStyle = 'rgba(0,0,0,.45)'; for (q = 0; q < n; q++) { g.fillRect(q * c, 0, 3, S); g.fillRect(0, q * c, S, 3); }
      for (q = 0; q < 5; q++) { g.fillStyle = 'rgba(40,40,46,' + (0.35 + d() * 0.3).toFixed(2) + ')'; g.fillRect(d() * S, d() * S, 20 + d() * 70, 14 + d() * 40); } // patches where it was dug up and filled
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; for (q = 0; q < 6; q++) { var cx = d() * S, cy = d() * S; g.beginPath(); g.moveTo(cx, cy); for (var e = 0; e < 4; e++) { cx += (d() - 0.5) * 50; cy += d() * 34; g.lineTo(cx, cy); } g.stroke(); } }]
  };
  function paveTex(k, kind) {
    if (PAVES[kind]) return PAVES[kind];
    var P = PAVE[kind] || PAVE.slab, d = rng(hash('pave|' + kind));
    var t = k.canvasTex(256, 256, function (g, S) { g.fillStyle = P[2] || '#8d8d92'; g.fillRect(0, 0, S, S); P[1](g, S, d); for (var q = 0; q < 900; q++) { g.fillStyle = d() < 0.5 ? 'rgba(0,0,0,' + (0.03 + d() * 0.05).toFixed(3) + ')' : 'rgba(255,255,255,' + (0.03 + d() * 0.05).toFixed(3) + ')'; g.fillRect(d() * S, d() * S, 2, 2); } });
    t.wrapS = t.wrapT = k.THREE.RepeatWrapping; return (PAVES[kind] = t);
  }

  LIFE.look = function (k) {
    var T = k.THREE, ST = k.ST, LK = ST.look || {}, LAY = k.LAY, H = k.H, WALK = k.WALK, ROAD = k.ROAD, yAt = k.yAt, L = LAY.Lm || k.L, water = k.water;
    var FURN = LAY.furn || { kerb: [], shop: [] }, blockSt = !!ST.block, PV = 0.16;
    var rr = rng(hash(H.name + '|look')), pick = function (a) { return a[Math.floor(rr() * a.length)]; };
    var cosT = Math.cos(Math.atan(k.slope || 0));
    // ---- batches: [x, y, z, sx, sy, sz, hsl, rx, ry, rz]
    var BX = [], CY = [], CN = [], SP = [], LIT = [], GB = [], GP = [];
    function bx(x, y, z, w, h, d, c, rx, ry, rz) { BX.push([x, y, z, w, h, d, c, rx || 0, ry || 0, rz || 0]); }
    function cy(x, y, z, r, h, c, rx, rz) { CY.push([x, y, z, r, h, r, c, rx || 0, 0, rz || 0]); }
    function cn(x, y, z, r, h, c) { CN.push([x, y, z, r, h, r, c, 0, 0, 0]); }
    function sp(x, y, z, r, c, sy) { SP.push([x, y, z, r, r * (sy || 1), r, c, 0, 0, 0]); }
    function lit(x, y, z, w, h, d, c) { LIT.push([x, y, z, w, h, d, c, 0, 0, 0]); }
    function gb(x, y, z, w, h, d, c) { GB.push([x, y, (z - 10) / cosT, w, h, d, c, 0, 0, 0]); } // on the ground as it tilts: x, height above the road, the street's z
    function solid(x, z, rad, what) { if (k.solids) k.solids.push([x, z, rad, what]); }
    var tint = function (c, dl, ds) { return [c[0], Math.max(0, Math.min(1, c[1] * (ds == null ? 1 : ds))), Math.max(0.04, Math.min(0.92, c[2] * dl))]; };
    var places = LAY.places || [], signs = k.signs || [], crossings = k.crossings || [], lamps = k.lampSpots || [];
    function nearRail(z, m) { return places.some(function (p) { return (p.type === 'station' || p.type === 'rail') && p.z != null && Math.abs(p.z - z) < m; }); }
    function clearKerb(s, z, m) {
      if (z > 6 || z < -L + 5) return false;
      if (crossings.some(function (c) { return Math.abs(c - z) < 3.4 + m; })) return false;
      if (nearRail(z, 9)) return false;
      if ((k.pave || []).some(function (q) { return q[0] === s && z < q[2] + m && z > q[1] - m; })) return false;
      return !(k.solids || []).some(function (q) { return (q[0] < 0 ? -1 : 1) === s && Math.abs(q[1] - z) < m + q[2] + 0.5 && Math.abs(Math.abs(q[0]) - (ROAD + 0.6)) < 1.1; });
    }

    // ---------- the ground ----------
    if (k.paves && LK.pave) {
      var tone = LK.paveTone || [265, 0.08, 0.34], tx = paveTex(k, LK.pave).clone(), tm = (PAVE[LK.pave] || PAVE.slab)[0]; tx.needsUpdate = true;
      var gl = k.paves[0].geometry.parameters.depth; tx.repeat.set((WALK - ROAD) / tm, gl / tm);
      var pm = new T.MeshLambertMaterial({ map: tx, color: new T.Color().setHSL(tone[0] / 360, tone[1], tone[2]) }); pm.userData.own = true;
      k.paves.forEach(function (m, i) { m.material = i ? pm : pm; });
      if (k.kerbs) { var km = new T.MeshLambertMaterial({ color: new T.Color().setHSL(tone[0] / 360, tone[1] * 0.6, Math.min(0.8, tone[2] * 1.25)) }); k.kerbs.forEach(function (m) { m.material = km; }); }
    }
    if (k.land) k.land.material.userData.dayC = 0x23261f; // the ground behind the fronts is earth by day, not the night's black
    if (LK.road === 'rails' && !blockSt) { // old track left in the asphalt: two rails down one lane, setts between them
      var rz0 = -L / 2 + 6, rl = L + 28;
      gb(-1.25, 0.012, rz0, 1.62, 0.012, rl, [30, 0.06, 0.2]); gb(-2.0, 0.022, rz0, 0.07, 0.02, rl, STEEL); gb(-0.5, 0.022, rz0, 0.07, 0.02, rl, STEEL);
    }
    if (LK.road === 'patched' && !blockSt) { // where the road was dug up and filled: darker squares, a few long trench scars
      var rp = rng(hash(H.name + '|look-road'));
      for (var pz = 2; pz > -L; pz -= 5 + rp() * 9) { var px = (rp() - 0.5) * (ROAD * 2 - 3), tr = rp() < 0.3; if (crossings.some(function (c) { return Math.abs(c - pz) < 4; })) continue; GP.push([px, 0.006, (pz - 10) / cosT, tr ? 0.7 : 1.4 + rp() * 1.6, 0.004, tr ? 6 + rp() * 7 : 1.2 + rp() * 2, 0.62 + rp() * 0.25]); }
    }

    // ---------- lamps: a head on each post ----------
    lamps.forEach(function (l) {
      var x = l[0], z = l[1], s = x < 0 ? -1 : 1, y = yAt(z) + 4.4, glowC = [38, 0.9, 0.72];
      if (LK.lamp === 'globe') { bx(x, y + 0.02, z, 0.9, 0.05, 0.05, IRON); cy(x, y - 0.5, z, 0.09, 0.5, IRON); [-0.42, 0.42].forEach(function (o) { cy(x + o, y + 0.1, z, 0.03, 0.2, IRON); sp(x + o, y + 0.36, z, 0.2, GLASS); }); cy(x, y + 0.1, z, 0.05, 0.2, IRON); sp(x, y + 0.44, z, 0.24, GLASS); }
      else if (LK.lamp === 'mast') { cy(x, y + 1.3, z, 0.045, 2.6, STEEL); bx(x - s * 1.0, y + 2.55, z, 2.0, 0.07, 0.1, STEEL); lit(x - s * 1.75, y + 2.49, z, 0.6, 0.05, 0.22, [200, 0.3, 0.86]); }
      else if (LK.lamp === 'arm') { bx(x - s * 0.45, y + 0.12, z, 1.0, 0.06, 0.06, IRON, 0, 0, s * 0.22); cn(x - s * 0.92, y + 0.12, z, 0.26, 0.22, IRON); lit(x - s * 0.92, y - 0.02, z, 0.2, 0.08, 0.2, glowC); }
      else { bx(x, y + 0.16, z, 0.24, 0.3, 0.24, [225, 0.06, 0.2]); lit(x, y + 0.14, z, 0.2, 0.2, 0.2, glowC); cn(x, y + 0.4, z, 0.24, 0.16, IRON); }
    });

    // ---------- the fronts: the line along the roof, what stands on it, what stands proud of the wall ----------
    var scaf = {}; (k.scaffolded || []).forEach(function (p) { scaf[p.id] = 1; });
    var roofTone = LK.roofTone || [14, 0.45, 0.32], TOPS = LK.top || [], shutH = [172, 205, 350, 140, 25, 265];
    LAY.parcels.forEach(function (p) {
      if (p.k !== 'b' || !p.B) return;
      var r = rng(hash(p.id + '|look')), s = p.s, y0 = yAt(p.z), top = y0 + p.h, X = s * WALK, cx = s * (WALK + p.d / 2), W = WALLS[p.wall] || WALLS.stucco, tn = p.tone || ST.tone;
      var works = p.wk || p.c, glassW = p.wall === 'glass', flats = p.wall === 'flats';
      var roof = glassW ? null : flats ? 'coping' : works ? null : LK.roof;
      var dark = tint(tn, 0.5, 0.6), light = tint(tn, 1.22, 0.7);
      if (roof && roof !== 'cap') bx(cx, top + 0.1, p.z, p.d + 0.3, 0.2, p.w + 0.2, [tn[0], tn[1] * 0.3, 0.16]); // the roof itself, where the page's own cap would be
      if (roof === 'cornice') {
        bx(s * (WALK - 0.2), top - 0.22, p.z, 0.5, 0.36, p.w + 0.12, light); bx(s * (WALK - 0.3), top + 0.02, p.z, 0.72, 0.12, p.w + 0.3, tint(tn, 1.34, 0.6));
        bx(s * (WALK - 0.06), top - 0.62, p.z, 0.14, 0.1, p.w + 0.04, light);
        for (var bk = 0, nb = Math.max(2, Math.round(p.w / 1.1)); bk <= nb; bk++) bx(s * (WALK - 0.17), top - 0.47, p.z - p.w / 2 + 0.12 + (p.w - 0.24) * bk / nb, 0.34, 0.2, 0.16, dark);
      } else if (roof === 'parapet') {
        var ph = 0.6 + r() * 0.7, step = r(); bx(s * (WALK + 0.16), top + ph / 2, p.z, 0.32, ph, p.w, tn); bx(s * (WALK + 0.12), top + ph + 0.05, p.z, 0.44, 0.1, p.w + 0.1, light);
        if (step < 0.6) { var sw = p.w * (0.34 + r() * 0.2), sh = 0.4 + r() * 0.5; bx(s * (WALK + 0.16), top + ph + sh / 2, p.z, 0.32, sh, sw, tn); bx(s * (WALK + 0.12), top + ph + sh + 0.05, p.z, 0.44, 0.1, sw + 0.1, light); if (step < 0.25) bx(s * (WALK + 0.16), top + ph + sh + 0.25, p.z, 0.32, 0.3, sw * 0.45, tn); }
      } else if (roof === 'tile') {
        var rt = tint(roofTone, 0.85 + r() * 0.3); bx(s * (WALK - 0.2), top - 0.12, p.z, 1.05, 0.09, p.w + 0.24, rt, 0, 0, s * 0.6); bx(s * (WALK + 0.24), top + 0.2, p.z, 0.2, 0.16, p.w + 0.24, tint(rt, 0.8));
        for (var tk = 0, nt = Math.round(p.w / 0.42); tk < nt; tk++) bx(s * (WALK - 0.22), top - 0.1, p.z - p.w / 2 + (tk + 0.5) * p.w / nt, 1.0, 0.05, 0.07, tint(rt, 0.7), 0, 0, s * 0.6); // the laps of the tiles
      } else if (roof === 'coping') bx(cx, top + 0.23, p.z, p.d + 0.36, 0.1, p.w + 0.26, [215, 0.05, flats ? 0.78 : 0.62]);
      // what stands on the roof
      var tp = TOPS.length && !works ? TOPS[Math.floor(r() * TOPS.length)] : null, rx = s * (WALK + 1.6 + r() * Math.max(0.5, p.d - 4)), rz = p.z + (r() - 0.5) * p.w * 0.5, ry = top + 0.2, go = r() < 0.7;
      if (flats && !tp) tp = 'terrace';
      if (tp === 'crown' && !glassW) tp = null;
      if (tp && go) {
        if (tp === 'tank' && p.h >= 6 && p.w >= 6) { [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(function (o) { bx(rx + o[0], ry + 0.7, rz + o[1], 0.09, 1.4, 0.09, IRON); }); bx(rx, ry + 1.4, rz, 1.5, 0.08, 1.5, IRON); cy(rx, ry + 2.3, rz, 0.92, 1.75, [26, 0.36, 0.24]); [1.75, 2.3, 2.85].forEach(function (b) { cy(rx, ry + b, rz, 0.95, 0.05, IRON); }); cn(rx, ry + 3.45, rz, 1.04, 0.56, [24, 0.2, 0.16]); }
        else if (tp === 'plant') { for (var a = 0, na = 1 + Math.floor(r() * 3); a < na; a++) { var ax = rx + (r() - 0.5) * 3, az = p.z + (r() - 0.5) * p.w * 0.7; bx(ax, ry + 0.45, az, 1.2, 0.8, 0.9, [210, 0.04, 0.62]); bx(ax, ry + 0.87, az, 0.8, 0.05, 0.6, [210, 0.04, 0.25]); } bx(rx, ry + 0.2, p.z, 0.3, 0.3, p.w * 0.6, [210, 0.04, 0.5]); }
        else if (tp === 'dish') { cy(rx, ry + 1.2, rz, 0.03, 2.4, IRON); bx(rx, ry + 2.1, rz, 0.9, 0.03, 0.03, IRON); bx(rx, ry + 1.8, rz, 0.6, 0.03, 0.03, IRON); cn(rx + 0.8, ry + 0.75, rz + 0.7, 0.42, 0.22, [0, 0, 0.8]); cy(rx + 0.8, ry + 0.35, rz + 0.7, 0.03, 0.7, IRON); }
        else if (tp === 'solar') { for (var sa = 0, ns = Math.max(2, Math.floor((p.w - 1.5) / 1.25)); sa < ns; sa++) for (var sb = 0; sb < 2; sb++) bx(s * (WALK + 1.6 + sb * 2.2), ry + 0.42, p.z - p.w / 2 + 1.2 + sa * 1.25, 1.75, 0.05, 1.08, [216, 0.55, 0.2], 0, 0, s * 0.32); }
        else if (tp === 'terrace') {
          var tx0 = s * (WALK + 0.22); bx(tx0, ry + 1.0, p.z, 0.05, 0.05, p.w - 0.2, STEEL); for (var tpn = 0, tn2 = Math.max(2, Math.round(p.w / 1.5)); tpn <= tn2; tpn++) bx(tx0, ry + 0.5, p.z - p.w / 2 + 0.1 + (p.w - 0.2) * tpn / tn2, 0.05, 1.0, 0.05, STEEL);
          bx(tx0, ry + 0.5, p.z, 0.02, 0.8, p.w - 0.3, [200, 0.25, 0.7]);
          var uh = [8, 42, 200, 150, 330][Math.floor(r() * 5)], uz = p.z + (r() - 0.5) * p.w * 0.5, ux = s * (WALK + 1.7); cy(ux, ry + 1.1, uz, 0.03, 2.2, IRON); cn(ux, ry + 2.25, uz, 1.15, 0.42, [uh, 0.55, 0.55]); cy(ux, ry + 0.72, uz, 0.42, 0.05, [30, 0.2, 0.7]);
          for (var pb = 0; pb < 3; pb++) { var pz2 = p.z - p.w / 2 + 0.8 + r() * (p.w - 1.6); bx(s * (WALK + 0.7), ry + 0.25, pz2, 0.5, 0.5, 0.9, CONC); sp(s * (WALK + 0.7), ry + 0.68, pz2, 0.42, r() < 0.5 ? LEAF : LEAF2, 0.8); }
        } else if (tp === 'crown' && glassW) {
          var cw = p.w * (0.5 + r() * 0.22), cd = p.d * 0.6, ch = 2.6 + r() * 3.4, cc = [tn[0], tn[1] * 0.8, 0.3];
          bx(cx, top + ch / 2, p.z, cd, ch, cw, cc); lit(cx, top + ch + 0.08, p.z, cd + 0.1, 0.14, cw + 0.1, [200, 0.5, 0.8]);
          if (r() < 0.6) { cy(cx, top + ch + 3.2, p.z, 0.07, 6.4, STEEL); lit(cx, top + ch + 6.5, p.z, 0.22, 0.22, 0.22, [0, 0.9, 0.6]); } else { bx(cx, top + ch + 0.7, p.z - cw * 0.3, cd * 0.5, 1.4, 0.08, STEEL); bx(cx, top + ch + 0.7, p.z + cw * 0.3, cd * 0.5, 1.4, 0.08, STEEL); }
        }
      }
      // what stands proud of the front, floor by floor, under the wall's own windows
      var relief = scaf[p.id] ? null : flats ? 'glassbalc' : works ? null : glassW ? (LK.relief === 'glassbalc' ? 'glassbalc' : null) : LK.relief;
      if (!relief || p.F < 2) return;
      var bw = p.w / p.B, fh = p.h / p.F, wf = W.win[0] * W.n / 128, hf = W.win[1] * W.n / 128, ww = bw * wf, wh = fh * hf, Fm = Math.min(p.F, 12);
      var zc = function (i) { return p.z - p.w / 2 + (i + 0.5) * bw; }, wy = function (f) { return y0 + f * fh + fh * (1 - hf) / 2; };
      var bySign = function (z, ya, yb) { return ya < 5.4 + y0 && yb > 3.7 + y0 && signs.some(function (q) { return q[0] === s && Math.abs(q[1] - z) < 0.9 + bw * 0.5; }); };
      var f, i;
      if (relief === 'glassbalc') {
        for (f = 1; f < Fm; f++) { var gy = wy(f) - 0.14; if (bySign(p.z + p.w / 2 - 0.4, gy, gy + 1.1)) continue;
          bx(s * (WALK - 0.5), gy, p.z, 1.0, 0.1, p.w - 0.5, [210, 0.04, 0.8]); bx(s * (WALK - 0.98), gy + 0.55, p.z, 0.03, 0.95, p.w - 0.5, [198, 0.3, 0.72]); bx(s * (WALK - 0.98), gy + 1.04, p.z, 0.05, 0.04, p.w - 0.5, STEEL);
          for (i = 0; i <= p.B; i += Math.max(1, Math.round(p.B / 4))) bx(s * (WALK - 0.5), gy + 0.55, p.z - p.w / 2 + 0.26 + (p.w - 0.52) * i / p.B, 1.0, 0.95, 0.04, [210, 0.04, 0.7]);
          if (r() < 0.5) { var gz2 = zc(Math.floor(r() * p.B)); bx(s * (WALK - 0.72), gy + 0.3, gz2, 0.3, 0.4, 0.5, TERRA); sp(s * (WALK - 0.72), gy + 0.66, gz2, 0.3, LEAF2, 0.9); } }
      } else if (relief === 'balcony') {
        var solidR = p.wall === 'concrete', every = p.B <= 2 ? 1 : 2, off = Math.floor(r() * every), railC = solidR ? light : IRON, has = r() < 0.85;
        if (has) for (f = 1; f < Fm; f++) for (i = off; i < p.B; i += every) {
          var by = wy(f) - 0.1, bz = zc(i), bl = Math.min(bw - 0.15, ww + 0.7); if (bySign(bz, by, by + 1.0)) continue;
          bx(s * (WALK - 0.42), by, bz, 0.84, 0.08, bl, solidR ? light : [30, 0.05, 0.3]);
          if (solidR) { bx(s * (WALK - 0.82), by + 0.48, bz, 0.07, 0.9, bl, railC); bx(s * (WALK - 0.42), by + 0.48, bz - bl / 2 + 0.03, 0.84, 0.9, 0.06, railC); bx(s * (WALK - 0.42), by + 0.48, bz + bl / 2 - 0.03, 0.84, 0.9, 0.06, railC); }
          else { bx(s * (WALK - 0.82), by + 0.95, bz, 0.04, 0.04, bl, railC); bx(s * (WALK - 0.82), by + 0.12, bz, 0.03, 0.03, bl, railC); for (var bb = 0, nbb = Math.max(3, Math.round(bl / 0.28)); bb <= nbb; bb++) bx(s * (WALK - 0.82), by + 0.52, bz - bl / 2 + bl * bb / nbb, 0.025, 0.86, 0.025, railC); bx(s * (WALK - 0.42), by + 0.95, bz - bl / 2, 0.84, 0.04, 0.04, railC); bx(s * (WALK - 0.42), by + 0.95, bz + bl / 2, 0.84, 0.04, 0.04, railC); }
          var q = r(); if (q < 0.3) { bx(s * (WALK - 0.66), by + 0.24, bz + bl * 0.25, 0.28, 0.32, 0.28, TERRA); sp(s * (WALK - 0.66), by + 0.56, bz + bl * 0.25, 0.24, LEAF2); } else if (q < 0.42) bx(s * (WALK - 0.86), by + 0.62, bz, 0.03, 0.55, bl * 0.6, [[350, 205, 48, 150][Math.floor(r() * 4)], 0.45, 0.6]); // a plant in a pot, or something hung over the rail to dry
        }
      } else if (relief === 'escape') {
        if (p.F < 3 || r() > 0.75) return;
        var eb = Math.floor(r() * p.B), ez = zc(eb), el = Math.min(bw * 0.92, 2.6), dz = (eb + 1 < p.B || eb === 0 ? 1 : -1);
        for (f = 1; f < Fm; f++) { var ey = wy(f) - 0.08; if (bySign(ez, ey, ey + 1.0)) continue;
          bx(s * (WALK - 0.42), ey, ez, 0.8, 0.05, el, IRON); bx(s * (WALK - 0.8), ey + 0.9, ez, 0.035, 0.035, el, IRON); bx(s * (WALK - 0.8), ey + 0.45, ez, 0.03, 0.03, el, IRON);
          for (i = 0; i <= 4; i++) bx(s * (WALK - 0.8), ey + 0.45, ez - el / 2 + el * i / 4, 0.03, 0.9, 0.03, IRON);
          if (f + 1 < Fm) { var run = el * 0.7, ang = Math.atan2(fh, run), len = Math.sqrt(fh * fh + run * run); bx(s * (WALK - 0.55), ey + fh / 2, ez, 0.05, 0.05, len, IRON, -dz * ang * (f % 2 ? 1 : -1)); bx(s * (WALK - 0.3), ey + fh / 2, ez, 0.05, 0.05, len, IRON, -dz * ang * (f % 2 ? 1 : -1)); } }
        bx(s * (WALK - 0.78), wy(1) - 1.0, ez + el * 0.35, 0.04, 1.9, 0.3, IRON); // the drop ladder, drawn up
      } else if (relief === 'bay') {
        var evb = p.B <= 2 ? 1 : 2, ob = Math.floor(r() * evb); if (r() > 0.8) return;
        for (i = ob; i < p.B; i += evb) { var bz2 = zc(i), bwid = Math.min(bw - 0.3, ww + 0.9); if (bySign(bz2, wy(1), wy(Fm - 1) + wh)) continue;
          var yb0 = wy(1) - 0.45, yb1 = wy(Fm - 1) + wh + 0.35; bx(s * (WALK - 0.26), (yb0 + yb1) / 2, bz2, 0.52, yb1 - yb0, bwid, light);
          bx(s * (WALK - 0.2), yb0 - 0.14, bz2, 0.4, 0.28, bwid * 0.8, dark); bx(s * (WALK - 0.3), yb1 + 0.07, bz2, 0.66, 0.14, bwid + 0.16, tint(tn, 1.34, 0.6));
          var PANE = [212, 0.3, 0.3], FR = tint(tn, 1.4, 0.4), gw = bwid * 0.62;
          for (f = 1; f < Fm; f++) { var my = wy(f) + wh / 2; bx(s * (WALK - 0.525), my, bz2, 0.03, wh, gw, PANE); bx(s * (WALK - 0.545), my, bz2, 0.03, wh, 0.07, FR); bx(s * (WALK - 0.545), my + wh * 0.18, bz2, 0.03, 0.06, gw, FR);
            [-1, 1].forEach(function (e) { bx(s * (WALK - 0.545), my, bz2 + e * gw / 2, 0.03, wh + 0.1, 0.08, FR); bx(s * (WALK - 0.3), my, bz2 + e * (bwid / 2 + 0.005), 0.26, wh * 0.92, 0.03, PANE); });
            bx(s * (WALK - 0.55), wy(f) - 0.07, bz2, 0.08, 0.1, gw + 0.2, FR); bx(s * (WALK - 0.545), wy(f) + wh + 0.05, bz2, 0.04, 0.1, gw + 0.16, FR); } }
      } else if (relief === 'shutter') {
        if (r() > 0.75) return; var sc = [shutH[Math.floor(r() * shutH.length)], 0.4, 0.3];
        for (f = 1; f < Fm; f++) for (i = 0; i < p.B; i++) { var sz = zc(i), sy = wy(f) + wh / 2; if (bySign(sz, sy - wh / 2, sy + wh / 2)) continue; bx(s * (WALK - 0.03), sy, sz - ww / 2 - ww * 0.17, 0.05, wh, ww * 0.3, sc); bx(s * (WALK - 0.03), sy, sz + ww / 2 + ww * 0.17, 0.05, wh, ww * 0.3, sc); }
      }
    });

    // ---------- a house's front: lawn, a path to the step, and what the street keeps at the pavement's edge ----------
    var GARDEN = LK.garden || (ST.fill === 'house' || blockSt ? 'picket' : null);
    (k.houseList || []).forEach(function (hm) {
      var r = rng(hash(H.name + '|garden|' + hm.z)), s = hm.s, z0 = hm.z - hm.w / 2 - 1.0, z1 = hm.z + hm.w / 2 + 1.0, len = z1 - z0, gx = s * (WALK + 1.25), pz = hm.step, fx = s * (WALK + 0.14), G = GARDEN || 'picket';
      gb(gx, PV + 0.015, (z0 + z1) / 2, 2.5, 0.03, len, [105, 0.38, 0.2 + r() * 0.05]); gb(gx, PV + 0.035, pz, 2.5, 0.03, 0.95, [35, 0.08, 0.5]);
      var runs = [[z0 + 0.05, pz - 0.6], [pz + 0.6, z1 - 0.05]];
      runs.forEach(function (rn) { var a = rn[0], b = rn[1], ln = b - a, mid = (a + b) / 2; if (ln < 0.3) return;
        if (G === 'picket') { var wc = [0, 0, 0.86]; gb(fx, PV + 0.32, mid, 0.04, 0.06, ln, wc); gb(fx, PV + 0.62, mid, 0.04, 0.06, ln, wc); for (var q = 0, nq = Math.max(2, Math.round(ln / 0.24)); q <= nq; q++) gb(fx - s * 0.03, PV + 0.4, a + ln * q / nq, 0.03, 0.8, 0.08, wc); }
        else if (G === 'hedge') { gb(s * (WALK + 0.3), PV + 0.42, mid, 0.55, 0.85, ln, [120, 0.42, 0.19]); gb(s * (WALK + 0.3), PV + 0.86, mid, 0.5, 0.04, ln - 0.05, [112, 0.42, 0.25]); }
        else if (G === 'tallhedge') { gb(s * (WALK + 0.38), PV + 0.95, mid, 0.75, 1.9, ln, [128, 0.4, 0.15]); gb(s * (WALK + 0.38), PV + 1.92, mid, 0.68, 0.05, ln - 0.06, [120, 0.4, 0.2]); }
        else { gb(fx + s * 0.06, PV + 0.3, mid, 0.3, 0.6, ln, [32, 0.1, 0.46]); gb(fx + s * 0.06, PV + 0.63, mid, 0.38, 0.07, ln, [32, 0.08, 0.6]); }
      });
      if (G === 'wall' || G === 'hedge' || G === 'tallhedge') [pz - 0.6, pz + 0.6].forEach(function (gz) { gb(fx + s * 0.06, PV + (G === 'tallhedge' ? 1.05 : 0.5), gz, 0.34, G === 'tallhedge' ? 2.1 : 1.0, 0.34, [32, 0.1, 0.5]); });
      // a bed under the windows, something in flower
      var fh2 = [340, 48, 12, 290, 0][Math.floor(r() * 5)]; gb(s * (WALK + 2.2), PV + 0.12, hm.z - hm.w * 0.22, 0.5, 0.22, hm.w * 0.4, [120, 0.4, 0.2]); gb(s * (WALK + 2.2), PV + 0.26, hm.z - hm.w * 0.22, 0.4, 0.08, hm.w * 0.34, [fh2, fh2 ? 0.6 : 0, fh2 ? 0.58 : 0.86]);
      if (r() < 0.5) sp(s * (WALK + 1.2 + r() * 0.9), yAt(hm.z) + PV + 0.42, z1 - 0.9, 0.5 + r() * 0.2, r() < 0.5 ? LEAF : LEAF2, 0.85);
    });

    // ---------- a planted strip at the kerb ----------
    if (LK.verge && !blockSt) { var rv = rng(hash(H.name + '|look-verge'));
      [-1, 1].forEach(function (s) { if (water === s) return; for (var vz = 4; vz > -L + 6; vz -= 7) { if (rv() > LK.verge || !clearKerb(s, vz - 2.4, 2.6)) continue; var vl = 4.4, vx = s * (ROAD + 0.72); gb(vx, PV + 0.02, vz - 2.4, 0.95, 0.05, vl, [108, 0.4, 0.2]); if (rv() < 0.6) { var fc = [340, 48, 280, 12][Math.floor(rv() * 4)]; for (var fq = 0; fq < 7; fq++) gb(vx + (rv() - 0.5) * 0.6, PV + 0.11, vz - 0.5 - fq * 0.6 - rv() * 0.3, 0.16, 0.14, 0.16, [fc + rv() * 16, 0.55, 0.6]); gb(vx, PV + 0.07, vz - 2.4, 0.7, 0.08, vl - 0.6, [112, 0.4, 0.24]); } } });
    }

    // ---------- what stands on the pavement: at the kerb, and at the front of a business ----------
    var y1 = function (z) { return yAt(z) + PV; }, hoodHue = ST.sky != null ? ST.sky : 30;
    var KERB = {
      bench: function (x, z, s) { bx(x, y1(z) + 0.46, z, 0.46, 0.06, 1.6, WOOD); bx(x - s * 0.22, y1(z) + 0.74, z, 0.05, 0.42, 1.6, WOOD); [-0.65, 0.65].forEach(function (o) { bx(x, y1(z) + 0.22, z + o, 0.42, 0.44, 0.06, IRON); }); solid(x, z - 0.5, 0.3, 'bench'); solid(x, z + 0.5, 0.3, 'bench'); },
      bin: function (x, z) { cy(x, y1(z) + 0.45, z, 0.24, 0.9, [150, 0.25, 0.18]); cy(x, y1(z) + 0.93, z, 0.27, 0.07, IRON); solid(x, z, 0.27, 'bin'); },
      bikerack: function (x, z, s, r) { for (var q = 0; q < 3; q++) { var bz = z - 0.9 + q * 0.9; bx(x, y1(z) + 0.4, bz - 0.25, 0.05, 0.8, 0.05, STEEL); bx(x, y1(z) + 0.4, bz + 0.25, 0.05, 0.8, 0.05, STEEL); bx(x, y1(z) + 0.8, bz, 0.05, 0.05, 0.55, STEEL);
          if (r() < 0.6) { var bc = [[8, 205, 48, 150, 0][Math.floor(r() * 5)], 0.6, 0.45], bz2 = bz + 0.1; cy(x + 0.08, y1(z) + 0.3, bz2 - 0.5, 0.3, 0.025, IRON, 0, Math.PI / 2); cy(x + 0.08, y1(z) + 0.3, bz2 + 0.5, 0.3, 0.025, IRON, 0, Math.PI / 2); cy(x + 0.08, y1(z) + 0.3, bz2 - 0.5, 0.24, 0.03, [0, 0, 0.55], 0, Math.PI / 2); cy(x + 0.08, y1(z) + 0.3, bz2 + 0.5, 0.24, 0.03, [0, 0, 0.55], 0, Math.PI / 2); bx(x + 0.08, y1(z) + 0.55, bz2, 0.04, 0.05, 0.95, bc, 0.25); bx(x + 0.08, y1(z) + 0.62, bz2 - 0.1, 0.04, 0.4, 0.04, bc); bx(x + 0.08, y1(z) + 0.9, bz2 + 0.48, 0.4, 0.04, 0.04, IRON); bx(x + 0.08, y1(z) + 0.84, bz2 - 0.16, 0.12, 0.05, 0.24, IRON); } } solid(x, z - 0.7, 0.35, 'rack'); solid(x, z + 0.7, 0.35, 'rack'); },
      planter: function (x, z, s, r) { bx(x, y1(z) + 0.28, z, 0.62, 0.56, 0.62, tint(CONC, 0.8 + r() * 0.3)); sp(x, y1(z) + 0.72, z, 0.4, r() < 0.5 ? LEAF : LEAF2, 0.75); var fc = [340, 48, 12, 290][Math.floor(r() * 4)]; sp(x + 0.12, y1(z) + 0.9, z + 0.1, 0.16, [fc, 0.65, 0.58]); sp(x - 0.14, y1(z) + 0.86, z - 0.12, 0.14, [fc, 0.65, 0.62]); solid(x, z, 0.42, 'planter'); },
      stoneplanter: function (x, z, s, r) { bx(x, y1(z) + 0.3, z, 0.8, 0.6, 2.2, STONE); bx(x, y1(z) + 0.62, z, 0.9, 0.06, 2.3, tint(STONE, 1.15)); for (var q = 0; q < 3; q++) sp(x, y1(z) + 0.82, z - 0.7 + q * 0.7, 0.36, q % 2 ? LEAF : LEAF2, 0.8); solid(x, z - 0.6, 0.5, 'planter'); solid(x, z + 0.6, 0.5, 'planter'); },
      boxball: function (x, z) { bx(x, y1(z) + 0.26, z, 0.52, 0.52, 0.52, [0, 0, 0.2]); cy(x, y1(z) + 0.72, z, 0.04, 0.42, WOOD); sp(x, y1(z) + 1.12, z, 0.36, [125, 0.45, 0.2]); solid(x, z, 0.36, 'planter'); },
      barrel: function (x, z, s, r) { cy(x, y1(z) + 0.3, z, 0.36, 0.6, WOOD); cy(x, y1(z) + 0.15, z, 0.375, 0.05, IRON); cy(x, y1(z) + 0.45, z, 0.375, 0.05, IRON); sp(x, y1(z) + 0.66, z, 0.36, LEAF2, 0.7); var fc = [340, 48, 12][Math.floor(r() * 3)]; sp(x + 0.1, y1(z) + 0.82, z, 0.15, [fc, 0.65, 0.58]); solid(x, z, 0.4, 'planter'); },
      bollard: function (x, z) { for (var q = -1; q <= 1; q++) { cy(x, y1(z) + 0.42, z + q * 1.5, 0.1, 0.84, [220, 0.05, 0.22]); lit(x, y1(z) + 0.76, z + q * 1.5, 0.21, 0.04, 0.21, [45, 0.8, 0.7]); solid(x, z + q * 1.5, 0.14, 'bollard'); } },
      flag: function (x, z, s, r) { var fc = [[215, 0.55, 0.4], [0, 0, 0.9], [45, 0.75, 0.55], [150, 0.4, 0.35]][Math.floor(r() * 4)]; cy(x, y1(z) + 3.6, z, 0.045, 7.2, [0, 0, 0.75]); sp(x, y1(z) + 7.25, z, 0.09, [45, 0.7, 0.6]); bx(x + s * 0.02, y1(z) + 6.5, z - 0.8, 0.03, 1.0, 1.55, fc); bx(x + s * 0.02, y1(z) + 6.2, z - 0.8, 0.035, 0.26, 1.55, tint(fc, 1.3)); solid(x, z, 0.1, 'pole'); },
      shelter: function (x, z, s) { var X = x + s * 0.2; [[-1.4], [1.4]].forEach(function (o) { bx(X + s * 0.45, y1(z) + 1.15, z + o[0], 0.07, 2.3, 0.07, STEEL); bx(X - s * 0.35, y1(z) + 1.15, z + o[0], 0.07, 2.3, 0.07, STEEL); }); bx(X, y1(z) + 2.34, z, 1.3, 0.08, 3.1, [210, 0.1, 0.3]); bx(X + s * 0.45, y1(z) + 1.3, z, 0.03, 1.7, 2.8, [198, 0.3, 0.72]); bx(X + s * 0.2, y1(z) + 0.45, z, 0.36, 0.06, 2.0, WOOD); solid(X, z - 1.4, 0.2, 'shelter'); solid(X, z + 1.4, 0.2, 'shelter'); solid(X + s * 0.3, z, 0.5, 'shelter'); },
      schoolsign: function (x, z) { cy(x, y1(z) + 1.5, z, 0.035, 3.0, STEEL); bx(x, y1(z) + 2.75, z + 0.03, 0.62, 0.62, 0.03, [50, 0.95, 0.5], 0, 0, Math.PI / 4); bx(x, y1(z) + 2.75, z + 0.05, 0.5, 0.5, 0.02, [50, 0.95, 0.6], 0, 0, Math.PI / 4); solid(x, z, 0.08, 'pole'); },
      drum: function (x, z, s, r) { cy(x, y1(z) + 0.15, z, 0.56, 0.3, [220, 0.05, 0.25]); var hues = [hoodHue, (hoodHue + 140) % 360, (hoodHue + 220) % 360]; for (var q = 0; q < 3; q++) cy(x, y1(z) + 0.65 + q * 0.7, z, 0.5, 0.68, [hues[(q + Math.floor(r() * 3)) % 3], 0.5, 0.5]); cy(x, y1(z) + 2.44, z, 0.58, 0.1, [220, 0.05, 0.25]); cn(x, y1(z) + 2.7, z, 0.5, 0.42, [220, 0.05, 0.2]); solid(x, z, 0.6, 'drum'); },
      cone: function (x, z) { for (var q = 0; q < 3; q++) { var cz2 = z - 0.9 + q * 0.9; bx(x, y1(z) + 0.02, cz2, 0.34, 0.04, 0.34, [18, 0.9, 0.45]); cn(x, y1(z) + 0.3, cz2, 0.14, 0.56, [18, 0.95, 0.52]); cy(x, y1(z) + 0.3, cz2, 0.095, 0.1, [0, 0, 0.92]); } solid(x, z, 0.5, 'cone'); },
      barrier: function (x, z) { [-0.8, 0.8].forEach(function (o) { bx(x, y1(z) + 0.45, z + o, 0.5, 0.9, 0.05, [18, 0.2, 0.3]); }); for (var q = 0; q < 6; q++) bx(x, y1(z) + 0.8, z - 0.85 + q * 0.34, 0.05, 0.26, 0.34, q % 2 ? [0, 0, 0.92] : [18, 0.95, 0.52]); solid(x, z - 0.6, 0.35, 'barrier'); solid(x, z + 0.6, 0.35, 'barrier'); }
    };
    var kerbList = (FURN.kerb || []).filter(function (n) { return KERB[n]; });
    if (kerbList.length && !blockSt) { var rk = rng(hash(H.name + '|look-kerb')), ki = 0;
      [-1, 1].forEach(function (s) { for (var z = 1 - rk() * 4; z > -L + 6; z -= 6.5 + rk() * 6) {
        var name = water === s ? 'bench' : kerbList[ki++ % kerbList.length], m = name === 'shelter' || name === 'stoneplanter' || name === 'bikerack' || name === 'bollard' ? 2.2 : 1.2;
        if (name === 'shelter' && rk() < 0.6) name = kerbList[ki++ % kerbList.length];
        if (name === 'banner' || !clearKerb(s, z, m)) continue;
        KERB[name](s * (ROAD + (water === s ? 2.6 : 0.66)), z, s, rk); } });
    }
    if (kerbList.indexOf('banner') >= 0 && !blockSt) lamps.forEach(function (l, i) { // a pair of plain banners on every other lamp post, in the street's own two colours
      if (i % 4 > 1) return; var x = l[0], z = l[1], s = x < 0 ? -1 : 1, y = yAt(z) + 3.3, c1 = [hoodHue, 0.6, 0.45], c2 = [(hoodHue + 150) % 360, 0.55, 0.5];
      bx(x + s * 0.36, y + 0.72, z, 0.72, 0.04, 0.04, IRON); bx(x + s * 0.36, y - 0.72, z, 0.72, 0.04, 0.04, IRON); bx(x + s * 0.4, y, z, 0.6, 1.4, 0.03, i % 8 < 4 ? c1 : c2); bx(x + s * 0.4, y - 0.5, z + 0.005, 0.6, 0.2, 0.035, i % 8 < 4 ? c2 : c1); });

    var SHOP = {
      table: function (p, z, s, r) { var x = s * (WALK - 0.75), y = y1(z), cc = [[8, 205, 150, 45, 0][Math.floor(r() * 5)], 0.4, 0.4]; cy(x, y + 0.36, z, 0.04, 0.72, IRON); cy(x, y + 0.74, z, 0.36, 0.04, [30, 0.15, 0.75]); cy(x, y + 0.02, z, 0.2, 0.03, IRON);
        [-0.62, 0.62].forEach(function (o) { bx(x, y + 0.44, z + o, 0.36, 0.05, 0.36, cc); bx(x, y + 0.22, z + o, 0.3, 0.42, 0.04, IRON); bx(x, y + 0.72, z + o * 1.27, 0.36, 0.5, 0.04, cc); }); solid(x, z, 0.5, 'table'); solid(x, z - 0.7, 0.3, 'table'); solid(x, z + 0.7, 0.3, 'table'); },
      crate: function (p, z, s, r) { var x = s * (WALK - 0.5), y = y1(z), n = 2 + Math.floor(r() * 3); for (var q = 0; q < n; q++) { var cz2 = z - (n - 1) * 0.31 + q * 0.62, st = r() < 0.4 ? 2 : 1; for (var e = 0; e < st; e++) bx(x, y + 0.17 + e * 0.33, cz2, 0.5, 0.3, 0.56, tint(WOOD, 1.1 + r() * 0.5)); bx(x, y + 0.06 + st * 0.33, cz2, 0.42, 0.1, 0.48, [[25, 110, 50, 0, 95, 340][Math.floor(r() * 6)], 0.7, 0.48]); } solid(x, z, 0.3 + n * 0.3, 'crate'); },
      aboard: function (p, z, s, r) { var x = s * (WALK - 1.15), y = y1(z), c = [[hoodHue, 20, 150, 210][Math.floor(r() * 4)], 0.3, 0.22]; bx(x - 0.12, y + 0.46, z, 0.04, 0.95, 0.6, c, 0, 0, -0.2); bx(x + 0.12, y + 0.46, z, 0.04, 0.95, 0.6, c, 0, 0, 0.2); bx(x - s * 0.15, y + 0.52, z, 0.03, 0.6, 0.48, [40, 0.3, 0.82], 0, 0, -s * 0.2); solid(x, z, 0.4, 'board'); },
      planter: function (p, z, s, r) { KERB.planter(s * (WALK - 0.45), z, s, r); },
      boxball: function (p, z, s) { KERB.boxball(s * (WALK - 0.42), z, s); },
      barrel: function (p, z, s, r) { KERB.barrel(s * (WALK - 0.48), z, s, r); }
    };
    if (!blockSt) LAY.parcels.forEach(function (p) {
      if (p.k !== 'b' || p.b == null || p.c || p.w < 5 || scaf[p.id]) return;
      var b = H.biz[p.b] || {}, r = rng(hash(p.id + '|look-shop')), list = (FOOD.test(String(b.s || '') + ' ' + String(b.n || '')) && FURN.food) || FURN.shop || []; list = list.filter(function (n) { return SHOP[n]; }); if (!list.length) return;
      var dz = p.doorZ != null ? p.doorZ : p.z, used = [];
      var room = function (z, m) { return Math.abs(z - dz) > 0.75 + m && z > p.z - p.w / 2 + 0.7 && z < p.z + p.w / 2 - 0.7 && !used.some(function (u) { return Math.abs(u[0] - z) < u[1] + m + 0.15; }) && !(k.pave || []).some(function (q) { return q[0] === p.s && z < q[2] + 1 && z > q[1] - 1; }) && !nearRail(z, 6); };
      list.forEach(function (name) { if (r() > 0.8) return; var m = name === 'table' ? 1.0 : name === 'crate' ? 0.9 : 0.45;
        var flank = name === 'planter' || name === 'boxball' || name === 'barrel', tries = flank ? [dz - 0.95 - m, dz + 0.95 + m] : [dz - 1.7 - m - r() * 1.5, dz + 1.7 + m + r() * 1.5, p.z - p.w / 2 + 1.4, p.z + p.w / 2 - 1.4];
        (flank ? tries : [tries[Math.floor(r() * 2)], tries[2 + Math.floor(r() * 2)]].slice(0, name === 'table' && p.w > 9 ? 2 : 1)).forEach(function (z) { if (room(z, m)) { SHOP[name](p, z, p.s, r); used.push([z, m]); } }); });
    });

    // ---------- a lot nobody has built on, on a street the sheet calls construction: a hoarding along the pavement ----------
    if (FURN.lot === 'hoarding' && !blockSt) [-1, 1].forEach(function (s) {
      var row = LAY.parcels.filter(function (p) { return p.s === s && p.z < 4 && p.z > -L + 6; }).sort(function (a, b) { return b.z - a.z; });
      for (var i = 0; i + 1 < row.length; i++) { var a = row[i].z - row[i].w / 2, b = row[i + 1].z + row[i + 1].w / 2, gap = a - b; if (gap < 2.4 || k.held(s, b, a)) continue;
        var n = Math.max(1, Math.round(gap / 1.25)), mid = (a + b) / 2, x = s * (WALK + 0.2), y = yAt(mid) + PV;
        for (var q = 0; q < n; q++) bx(x, y + 1.1, b + (q + 0.5) * gap / n, 0.06, 2.2, gap / n - 0.04, q % 2 ? [205, 0.45, 0.36] : [205, 0.4, 0.42]);
        bx(x, y + 2.24, mid, 0.1, 0.08, gap, [0, 0, 0.85]); bx(x - s * 0.05, y + 1.5, mid, 0.02, 0.5, Math.min(gap - 0.6, 2.2), [0, 0, 0.9]); }
    });

    // ---------- one-off dress ----------
    var extra = LK.extra || [];
    if (extra.indexOf('lanterns') >= 0 && !blockSt && !(H.night && H.night.w >= 1)) { var rl2 = rng(hash(H.name + '|look-lanterns')); // strings of paper lanterns over the road, front to front
      for (var lz = -10; lz > -L + 12; lz -= 15 + rl2() * 5) { if (nearRail(lz, 14) || places.some(function (p) { return p.half > 0 && p.z != null && Math.abs(p.z - lz) < p.half + 2; })) continue;
        var hy = yAt(lz) + 6.4, nL = 9; for (var q2 = 0; q2 < nL; q2++) { var u = (q2 + 0.5) / nL, lx = -WALK + 0.3 + u * (WALK * 2 - 0.6), sag = 4 * u * (1 - u) * 0.9, u2 = (q2 + 1.5) / nL, sag2 = 4 * u2 * (1 - u2) * 0.9;
          LIT.push([lx, hy - sag - 0.32, lz, 0.25, 0.3, 0.25, q2 % 2 ? [45, 0.9, 0.6] : [4, 0.85, 0.5], 0, 0, 0, 1]); bx(lx, hy - sag - 0.02, lz, 0.02, 0.1, 0.02, IRON); cy(lx, hy - sag - 0.06, lz, 0.11, 0.05, IRON); cy(lx, hy - sag - 0.6, lz, 0.1, 0.05, IRON); bx(lx, hy - sag - 0.72, lz, 0.03, 0.2, 0.03, [45, 0.8, 0.5]);
          if (q2 + 1 < nL) { var dx = (WALK * 2 - 0.6) / nL, dy = sag - sag2; bx(lx + dx / 2, hy - (sag + sag2) / 2, lz, Math.sqrt(dx * dx + dy * dy), 0.02, 0.02, IRON, 0, 0, Math.atan2(dy, dx)); } }
        bx(-WALK + 0.15, hy - 0.02, lz, 0.5, 0.02, 0.02, IRON); bx(WALK - 0.15, hy - 0.02, lz, 0.5, 0.02, 0.02, IRON); }
    }
    if (extra.indexOf('balustrade') >= 0 && water && !blockSt) { // a stone rail along the water: a plinth, turned balusters, a coping, a pier every few metres
      // where the pergola stands the lake edge is left open (life-water.js, the same stretch): the rail stops either side of it
      var wx = water * (WALK + 0.3), z0b = 8, z1b = -L - 6, runs = k.ST.set && k.ST.set.indexOf('pergola') >= 0 ? [[z0b, -L * 0.5 + 15.5], [-L * 0.5 - 15.5, z1b]] : [[z0b, z1b]];
      runs.forEach(function (rn) {
        var mz = (rn[0] + rn[1]) / 2, ln = rn[0] - rn[1]; if (ln < 1) return;
        bx(wx, PV + 0.1, mz, 0.4, 0.2, ln, STONE); bx(wx, PV + 0.98, mz, 0.42, 0.12, ln, tint(STONE, 1.12));
        for (var bz3 = rn[0]; bz3 > rn[1]; bz3 -= 0.55) cy(wx, PV + 0.56, bz3, 0.075, 0.74, tint(STONE, 1.05));
        for (bz3 = rn[0]; bz3 > rn[1]; bz3 -= 6.6) { bx(wx, PV + 0.6, bz3, 0.5, 1.2, 0.5, STONE); sp(wx, PV + 1.36, bz3, 0.2, tint(STONE, 1.1)); }
        bx(wx, PV + 0.6, rn[1], 0.5, 1.2, 0.5, STONE); sp(wx, PV + 1.36, rn[1], 0.2, tint(STONE, 1.1)); // a pier where a run ends
      });
    }

    // ---------- flush ----------
    var M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
    function flush(list, geo, mat, to, shadow) {
      if (!list.length) return null;
      var im = new T.InstancedMesh(geo, mat, list.length);
      list.forEach(function (q, n) { M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(q[7] || 0, q[8] || 0, q[9] || 0)), S.set(q[3], q[4], q[5])); im.setMatrixAt(n, M); var c = q[6]; im.setColorAt(n, typeof c === 'number' ? C.setRGB(c, c, c) : C.setHSL(c[0] / 360, c[1], c[2])); });
      im.castShadow = !!shadow; im.receiveShadow = !!shadow; (to || k.root).add(im); return im;
    }
    var lam = function () { return new T.MeshLambertMaterial({ color: 0xffffff }); };
    flush(BX, new T.BoxGeometry(1, 1, 1), lam(), null, true);
    flush(CY, new T.CylinderGeometry(1, 1, 1, 10), lam(), null, true);
    flush(CN, new T.CylinderGeometry(0, 1, 1, 10), lam(), null, true);
    flush(SP, new T.IcosahedronGeometry(1, 1), lam(), null, true);
    flush(GB, new T.BoxGeometry(1, 1, 1), lam(), k.ground, true);
    var litBox = LIT.filter(function (q) { return !q[10]; }), litBall = LIT.filter(function (q) { return q[10]; });
    [[litBox, new T.BoxGeometry(1, 1, 1)], [litBall, new T.IcosahedronGeometry(1, 1)]].forEach(function (pr) { var lm = new T.MeshBasicMaterial({ color: 0xffffff }); lm.userData.lit = true; flush(pr[0], pr[1], lm, null, false); });
    if (GP.length) { var pmat = new T.MeshLambertMaterial({ color: 0x1a1a22 }); pmat.userData.dayC = 0x3a3b43; flush(GP, new T.BoxGeometry(1, 1, 1), pmat, k.ground, false); }
    return { boxes: BX.length, round: CY.length + CN.length + SP.length, lit: LIT.length, ground: GB.length + GP.length };
  };
})();
