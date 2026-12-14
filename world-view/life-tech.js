// Hood variety (2026-12-13): the streets more unlike each other, read off the boom's newness. Only in a page built with
// TECH=1 (build.js adds this file then and only then; off, the page is the page before it, byte for byte). It wraps
// LIFE.look, so it runs on a street with its look, after the look and before the people, who keep off what it stands
// on the pavement (k.solids).
//
// Two sources, neither of them this file, carried on the street's lay as `tech` (build.js):
//   building dress  hoods.js TECH, by phrases of the street's canon paragraph (why): blocks, pavilions, bridge, fins, gardens
//   pavement pieces build.js TECH_FURN, by the sheet's own Neighborhood_Map.BoomExposure: robot, drone, sensor, dock,
//                   kiosk, pillar, canopy, edge, charger, locker
// Nothing is lettered and nothing is an event: a gadget is street furniture. West Oakland's canon says "brick and
// crane, not glass", so its new blocks are brick and timber with the floors' edges lit, set among and behind the
// converted works, not in place of them. Every draw is from this file's own seeded streams (<street>|tech...), so the
// lots, businesses, homes, people and traffic fall where they did. The robots and drones move on their own streams.
// Draws: one for all the new blocks, one a kind of static piece (boxes, rounds, balls, lit boxes, lit balls), two for
// the robots, three for the drones.
(function () {
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var TIMBER = [26, 0.45, 0.3], DARKT = [24, 0.32, 0.18], CONC = [40, 0.05, 0.6], STEEL = [215, 0.05, 0.5], IRON = [225, 0.06, 0.14], PV = [216, 0.55, 0.2];
  var LEAF = [112, 0.34, 0.24], LEAF2 = [92, 0.32, 0.28], SEDUM = [84, 0.22, 0.24], WARM = [40, 0.75, 0.74], COOL = [192, 0.55, 0.78], GREEN = [140, 0.8, 0.55], WHITE = [0, 0, 0.86];

  // the new blocks' wall: brick piers, a pale floor band with its lit edge, a tall timber-framed window a bay.
  // One tile of 4 bays by 4 floors; [map, lit map], made once for the page.
  var FACADE = null;
  function facade(k) {
    if (FACADE) return FACADE;
    var S = 512, c = S / 4, d = rng(hash('tech|facade')), on = [];
    for (var i = 0; i < 16; i++) on.push(d() < 0.62 ? 0.55 + d() * 0.45 : 0);
    var win = function (x, y) { return [x * c + c * 0.17, y * c + c * 0.2, c * 0.66, c * 0.74]; };
    var map = k.canvasTex(S, S, function (g) {
      g.fillStyle = '#7a4636'; g.fillRect(0, 0, S, S);
      for (var y = 0; y < S; y += 6) for (var x = -6 + (y / 6 % 2) * 6; x < S; x += 12) { var q = d(); g.fillStyle = q < 0.5 ? 'rgba(40,18,10,' + (0.05 + d() * 0.14).toFixed(3) + ')' : 'rgba(255,220,200,' + (0.03 + d() * 0.08).toFixed(3) + ')'; g.fillRect(x, y, 11, 5); }
      for (var fy = 0; fy < 4; fy++) {
        g.fillStyle = '#d9d3c8'; g.fillRect(0, fy * c, S, c * 0.12);          // the floor band
        g.fillStyle = '#5c5a58'; g.fillRect(0, fy * c + c * 0.12, S, 2);
        for (var fx = 0; fx < 4; fx++) {
          var w = win(fx, fy);
          g.fillStyle = '#8a5a34'; g.fillRect(w[0] - 5, w[1] - 5, w[2] + 10, w[3] + 10); // the timber frame
          g.fillStyle = '#2a3440'; g.fillRect(w[0], w[1], w[2], w[3]);
          g.fillStyle = 'rgba(160,190,215,.22)'; g.fillRect(w[0], w[1], w[2] * 0.5, w[3]);
          g.fillStyle = '#8a5a34'; for (var m = 1; m < 4; m++) g.fillRect(w[0] + w[2] * m / 4 - 2, w[1], 4, w[3]); // timber mullions
          g.fillRect(w[0], w[1] + w[3] * 0.72, w[2], 4);
        }
      }
    });
    var em = k.canvasTex(S, S, function (g) {
      g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
      for (var fy = 0; fy < 4; fy++) {
        g.fillStyle = '#bfe6ff'; g.fillRect(0, fy * c + c * 0.12 - 3, S, 3); // the lit edge under each floor band
        for (var fx = 0; fx < 4; fx++) {
          var w = win(fx, fy), a = on[fy * 4 + fx]; if (!a) continue;
          g.globalAlpha = a; g.fillStyle = ['#ffe2ae', '#d8ecff', '#fff1d6'][Math.floor(d() * 3)]; g.fillRect(w[0], w[1], w[2], w[3]); g.globalAlpha = 1;
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(w[0], w[1] + w[3] * 0.06, w[2], w[3] * 0.06);
          var gr = g.createLinearGradient(0, w[1] + w[3] * 0.55, 0, w[1] + w[3]); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(w[0], w[1] + w[3] * 0.55, w[2], w[3] * 0.45);
          g.fillStyle = '#000'; for (var m = 1; m < 4; m++) g.fillRect(w[0] + w[2] * m / 4 - 2, w[1], 4, w[3]);
        }
      }
    });
    map.wrapS = map.wrapT = em.wrapS = em.wrapT = k.THREE.RepeatWrapping;
    return (FACADE = [map, em]);
  }
  // a glazed room's two pictures: the glass as the day sees it (the sky in it, darker low down), and the room lit
  var GLAZE = null;
  function glazing(k) {
    if (GLAZE) return GLAZE;
    var map = k.canvasTex(64, 128, function (g, w, h) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8fa7bd'); gr.addColorStop(0.45, '#4d6276'); gr.addColorStop(1, '#232c36'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, h * 0.1, w, h * 0.05); });
    var em = k.canvasTex(64, 128, function (g, w, h) { g.fillStyle = '#9c7a52'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8cfa0'; g.fillRect(0, h * 0.08, w, h * 0.08); var gr = g.createLinearGradient(0, h * 0.5, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.5); });
    return (GLAZE = [map, em]);
  }
  // many boxes, one geometry: each box's uv scaled to whole bays and floors, a shade of its own in the vertex colour
  function blockGeo(T, list) {
    var P = [], N = [], U = [], C = [], I = [], base = 0;
    list.forEach(function (q) {
      var g = new T.BoxGeometry(q.dx, q.h, q.dz), pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index;
      var bays = Math.max(1, Math.round(q.dz / 3.8)) / 4, fl = Math.max(1, Math.round(q.h / 4.2)) / 4, bays2 = Math.max(1, Math.round(q.dx / 3.8)) / 4;
      for (var v = 0; v < pa.count; v++) {
        P.push(pa.getX(v) + q.x, pa.getY(v) + q.y, pa.getZ(v) + q.z); N.push(na.getX(v), na.getY(v), na.getZ(v));
        var side = Math.abs(na.getX(v)) > 0.5; U.push(ua.getX(v) * (side ? bays : bays2), ua.getY(v) * fl); C.push(q.c, q.c, q.c);
      }
      for (var j = 0; j < ix.count; j++) I.push(ix.getX(j) + base);
      base += pa.count; g.dispose();
    });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.setIndex(I);
    return geo;
  }

  var prevLook = LIFE.look;
  LIFE.look = function (k) { var n = prevLook ? prevLook(k) : null; if (k.LAY && k.LAY.tech && !k.ST.block) LIFE.tech(k); return n; };

  LIFE.tech = function (k) {
    var T = k.THREE, LAY = k.LAY, TK = LAY.tech, H = k.H, WALK = k.WALK, ROAD = k.ROAD, yAt = k.yAt, L = LAY.Lm || k.L, water = k.water;
    var has = function (n) { return TK.furn.indexOf(n) >= 0; }, PV0 = 0.16;
    var BX = [], CY = [], SP = [], LIT = [], LITB = [], GL = [];
    function gl(x, y, z, w, h, d) { GL.push([x, y, z, w, h, d, [0, 0, 1], 0, 0, 0]); } // a glazed room: dark glass by day, its lights on at dusk
    function bx(x, y, z, w, h, d, c, rx, ry, rz) { BX.push([x, y, z, w, h, d, c, rx || 0, ry || 0, rz || 0]); }
    function cy(x, y, z, r, h, c, rx, rz) { CY.push([x, y, z, r, h, r, c, rx || 0, 0, rz || 0]); }
    function sp(x, y, z, r, c, sy) { SP.push([x, y, z, r, r * (sy || 1), r, c, 0, 0, 0]); }
    function lit(x, y, z, w, h, d, c, ry) { LIT.push([x, y, z, w, h, d, c, 0, ry || 0, 0]); }
    function litb(x, y, z, r, c) { LITB.push([x, y, z, r, r, r, c, 0, 0, 0]); }
    function solid(x, z, rad, what) { if (k.solids) k.solids.push([x, z, rad, what]); }
    var places = LAY.places || [], crossings = k.crossings || [], lamps = k.lampSpots || [], signs = k.signs || [];
    function nearRail(z, m) { return places.some(function (p) { return (p.type === 'station' || p.type === 'rail') && p.z != null && Math.abs(p.z - z) < m; }); }
    // is there room on the pavement at (x, z) for something m metres either way?
    function clearAt(s, x, z, m) {
      if (z > 5 || z < -L + 6) return false;
      if (crossings.some(function (c) { return Math.abs(c - z) < 3.6 + m; })) return false;
      if (nearRail(z, 10)) return false;
      if (places.some(function (p) { return p.half > 0 && p.z != null && (p.s === 0 || p.s === s) && Math.abs(p.z - z) < p.half + m + 1; })) return false;
      if ((k.pave || []).some(function (q) { return q[0] === s && z < q[2] + m && z > q[1] - m; })) return false;
      return !(k.solids || []).some(function (q) { return (q[0] < 0 ? -1 : 1) === s && Math.abs(q[1] - z) < m + q[2] + 0.5 && Math.abs(Math.abs(q[0]) - Math.abs(x)) < 1.1; });
    }
    var y1 = function (z) { return yAt(z) + PV0; };

    // ---------- new blocks, in brick and timber, among and behind the converted works ----------
    var pads = [];
    if (TK.blocks && TK.blocks.length) {
      var rs = rng(hash(H.name + '|tech-shade')), boxes = [], bc = k.beacons || [], cranes = 0, drawn = [];
      TK.blocks.forEach(function (q) {
        var x0 = q.s * (WALK + q.x), x1 = q.s * (WALK + q.x + q.d);
        for (var bi2 = 0; bi2 + 2 < bc.length; bi2 += 3) if (bc[bi2 + 1] > 30 && Math.abs(bc[bi2 + 2] - q.z) < q.w / 2 + 3 && bc[bi2] > Math.min(x0, x1) - 3 && bc[bi2] < Math.max(x0, x1) + 3) { cranes++; return; } // (a crane stands there: no block through it)
        drawn.push(q);
        var X = q.s * (WALK + q.x + q.d / 2), y0 = yAt(q.z), sh = 0.78 + rs() * 0.3;
        boxes.push({ x: X, y: y0 + q.h / 2 - 1.5, z: q.z, dx: q.d, h: q.h + 3, dz: q.w, c: sh });
        var top = y0 + q.h, fx = q.s * (WALK + q.x), pd = q.d * 0.55, pw = q.w * 0.7, pcx = fx + q.s * (pd / 2 + 1.2);
        bx(X, top + 0.15, q.z, q.d + 0.3, 0.3, q.w + 0.3, CONC);                                  // the roof's edge
        lit(fx - q.s * 0.17, top - 0.02, q.z, 0.04, 0.05, q.w + 0.3, COOL);                        // lit along it
        // a set-back top floor: a timber-framed room with a planted roof, its edge lit
        gl(pcx, top + 1.8, q.z, pd - 0.3, 3.0, pw - 0.3);
        for (var e = 0, ne = Math.max(3, Math.round(pw / 1.4)); e <= ne; e++) bx(fx + q.s * 1.2, top + 1.8, q.z - pw / 2 + pw * e / ne, 0.18, 3.0, 0.16, TIMBER);
        [-1, 1].forEach(function (o) { for (var u = 0; u <= 3; u++) bx(fx + q.s * (1.2 + (pd - 0.2) * u / 3), top + 1.8, q.z + o * (pw / 2 - 0.1), 0.18, 3.0, 0.18, TIMBER); });
        bx(pcx, top + 3.4, q.z, pd + 0.6, 0.22, pw + 0.6, DARKT); bx(pcx, top + 3.56, q.z, pd + 0.2, 0.12, pw + 0.2, SEDUM);
        for (var b = 0, nb = Math.max(2, Math.round(pw / 2.4)); b < nb; b++) sp(fx + q.s * (1.6 + rs() * (pd - 0.8)), top + 3.7, q.z - pw / 2 + (b + 0.5) * pw / nb, 0.45 + rs() * 0.3, rs() < 0.5 ? LEAF : LEAF2, 0.7);
        lit(fx + q.s * 0.85, top + 3.42, q.z, 0.05, 0.06, pw + 0.6, COOL);
        // solar panels on the rest of the roof
        for (var sr = 0, ns = Math.max(1, Math.floor((q.d - pd - 2.4) / 2.3)); sr < ns; sr++) for (var sa = 0, nz = Math.max(2, Math.floor((q.w - 2) / 1.3)); sa < nz; sa++)
          bx(fx + q.s * (pd + 2.6 + sr * 2.3), top + 0.6, q.z - q.w / 2 + 1.2 + sa * 1.3, 1.9, 0.05, 1.12, PV, 0, 0, q.s * 0.3);
      });
      var FT = facade(k), bm = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, map: FT[0], emissive: 0xffffff, emissiveMap: FT[1] });
      var bmesh = new T.Mesh(blockGeo(T, boxes), bm); bmesh.receiveShadow = true; k.root.add(bmesh);
      // a covered bridge between two blocks of the far line, a floor below the lower roof: timber fins over its glass
      if (TK.bridge) {
        var far = drawn.filter(function (q) { return q.x >= 40; }), made = 0;
        for (var bi = 0; bi + 1 < far.length && made < 2; bi++) {
          var A = far[bi], B = far[bi + 1]; if (A.s !== B.s) continue;
          var za = A.z - A.w / 2, zb = B.z + B.w / 2, gap = za - zb; if (gap < 4 || gap > 24) continue;
          var hy = yAt((za + zb) / 2) + Math.min(A.h, B.h) * 0.62, bxx = A.s * (WALK + A.x + 3.2), mz = (za + zb) / 2, bl = gap + 1;
          gl(bxx, hy, mz, 3.6, 2.6, bl);
          bx(bxx, hy + 1.45, mz, 4.2, 0.35, bl, CONC); bx(bxx, hy - 1.45, mz, 4.2, 0.35, bl, CONC);
          lit(bxx - A.s * 2.12, hy - 1.66, mz, 0.05, 0.06, bl, COOL);
          for (var f = 0, nf = Math.round(bl / 0.8); f <= nf; f++) bx(bxx - A.s * 1.95, hy, zb - 0.5 + bl * f / nf, 0.14, 2.6, 0.12, TIMBER);
          made++;
        }
      }
    }

    // ---------- a timber room on the roof of a firm of the boom's building ----------
    if (TK.pavilions) LAY.parcels.forEach(function (p) {
      if (!p.c || p.k !== 'b' || p.wall === 'glass') return;
      var s = p.s, y0 = yAt(p.z), deck = y0 + p.h + 2.0, pd = Math.min(p.d - 1.5, 6.5), pw = p.w * 0.62, fx = s * (WALK + 0.9), pcx = fx + s * pd / 2, ph = 3.4;
      bx(pcx, deck, p.z, pd + 0.4, 0.22, pw + 0.4, DARKT);                         // its deck, over the saw-tooth
      [-1, 1].forEach(function (o) { [0.3, pd - 0.3].forEach(function (u) { bx(fx + s * u, y0 + p.h + 1.0, p.z + o * (pw / 2 - 0.2), 0.22, 2.0, 0.22, STEEL); }); });
      gl(pcx, deck + ph / 2 + 0.1, p.z, pd - 0.3, ph - 0.2, pw - 0.3);
      for (var e = 0, ne = Math.max(3, Math.round(pw / 1.2)); e <= ne; e++) bx(fx, deck + ph / 2 + 0.1, p.z - pw / 2 + pw * e / ne, 0.2, ph, 0.16, TIMBER);
      [-1, 1].forEach(function (o) { for (var u = 0; u <= 3; u++) bx(fx + s * (0.1 + (pd - 0.2) * u / 3), deck + ph / 2 + 0.1, p.z + o * (pw / 2 - 0.1), 0.2, ph, 0.2, TIMBER); });
      bx(pcx, deck + ph + 0.2, p.z, pd + 0.9, 0.24, pw + 0.9, DARKT); bx(pcx, deck + ph + 0.36, p.z, pd + 0.5, 0.1, pw + 0.5, SEDUM);
      for (var g2 = 0, ng2 = Math.max(2, Math.round(pw / 2.2)); g2 < ng2; g2++) if (g2 % 3 !== 1) sp(fx + s * 0.6, deck + ph + 0.55, p.z - pw / 2 + (g2 + 0.5) * pw / ng2, 0.42, g2 % 2 ? LEAF : LEAF2, 0.7);
      lit(fx - s * 0.46, deck + ph + 0.2, p.z, 0.05, 0.08, pw + 0.9, COOL);         // the lit edge, street side
      pads.push([pcx, deck + ph + 0.45, p.z]);
    });
    // a landing pad on each roof room: a dark disc, a lit ring
    pads.forEach(function (q) { cy(q[0], q[1] + 0.02, q[2], 1.0, 0.06, [220, 0.06, 0.12]); LIT.push([q[0], q[1], q[2], 1.12, 0.05, 1.12, GREEN, 0, 0, 0, 'ring']); });

    // ---------- lit fins up a tower's corners, a lit line along its top ----------
    if (TK.fins) LAY.parcels.forEach(function (p, i) {
      if (p.k !== 'b' || p.wall !== 'glass') return;
      var s = p.s, y0 = yAt(p.z), x = s * (WALK - 0.08), hh = p.h - 6.0; if (hh < 4) return; // (from above the ground floor's signs and awnings to the top)
      [-1, 1].forEach(function (o) { var fz = p.z + o * (p.w / 2 - 0.2); bx(s * (WALK - 0.2), y0 + 5.8 + hh / 2, fz, 0.42, hh, 0.26, [205, 0.08, 0.86]); lit(s * (WALK - 0.42), y0 + 6.0 + hh / 2, fz, 0.03, hh - 0.4, 0.1, COOL); });
      bx(s * (WALK - 0.2), y0 + p.h + 0.2, p.z, 0.46, 0.4, p.w, [205, 0.08, 0.86]); lit(s * (WALK - 0.44), y0 + p.h + 0.2, p.z, 0.03, 0.1, p.w - 0.4, COOL);
      if (i % 2) for (var f = 1; f < 4; f++) lit(x, y0 + p.h * f / 4, p.z, 0.1, 0.07, p.w - 0.3, [205, 0.45, 0.7]);
    });

    // ---------- a planted edge along the roofs of new-build housing, lit under the coping ----------
    if (TK.gardens) LAY.parcels.forEach(function (p) {
      if (p.k !== 'b' || p.wall !== 'flats') return;
      var rg = rng(hash(p.id + '|tech-garden')), s = p.s, top = yAt(p.z) + p.h, x = s * (WALK + 0.55);
      bx(x, top + 0.55, p.z, 0.5, 0.42, p.w - 0.6, CONC);
      for (var g = 0, ng = Math.max(3, Math.round(p.w / 0.9)); g < ng; g++) sp(x, top + 0.95, p.z - p.w / 2 + 0.6 + (g + 0.5) * (p.w - 1.2) / ng, 0.38 + rg() * 0.22, rg() < 0.5 ? LEAF : LEAF2, 0.8);
      for (var t = 0; t < 2; t++) if (rg() < 0.6) { var tz = p.z + (rg() - 0.5) * (p.w - 3); cy(s * (WALK + 1.6), top + 1.0, tz, 0.06, 2.0, DARKT); sp(s * (WALK + 1.6), top + 2.4, tz, 0.9, LEAF, 0.85); }
      lit(s * (WALK + 0.02), top - 0.18, p.z, 0.05, 0.05, p.w - 0.2, WARM);
    });

    // ---------- what stands on the pavement ----------
    var rk = rng(hash(H.name + '|tech-kerb')), KX = ROAD + 0.58; // (every kerb piece drawn inside ROAD + 0.8, where people's walking lanes start: a kiosk's base, the widest, reaches ROAD + 0.78)
    if (has('sensor')) lamps.forEach(function (l, i) { // a sensor pod on every other lamp post, facing the road
      if (i % 2) return; var x = l[0], z = l[1], s = x < 0 ? -1 : 1, y = yAt(z) + 3.3;
      bx(x - s * 0.1, y, z, 0.16, 0.3, 0.2, [220, 0.05, 0.3]); sp(x - s * 0.2, y - 0.12, z, 0.08, [220, 0.05, 0.12]); litb(x - s * 0.19, y + 0.08, z, 0.035, GREEN);
    });
    var KIT = {
      kiosk: function (s, z) { var x = s * KX; bx(x, y1(z) + 1.15, z, 0.26, 2.3, 0.62, IRON); lit(x - s * 0.135, y1(z) + 1.3, z, 0.02, 1.7, 0.5, [200, 0.35, 0.72]); lit(x + s * 0.135, y1(z) + 1.3, z, 0.02, 1.7, 0.5, [200, 0.35, 0.72]); bx(x, y1(z) + 0.04, z, 0.4, 0.08, 0.8, STEEL); solid(x, z, 0.36, 'kiosk'); },
      pillar: function (s, z, x) { bx(x, y1(z) + 1.4, z, 0.22, 2.8, 0.22, IRON); lit(x, y1(z) + 2.55, z, 0.24, 0.5, 0.24, COOL); lit(x - s * 0.115, y1(z) + 1.3, z, 0.02, 1.8, 0.06, COOL); solid(x, z, 0.2, 'pillar'); },
      canopy: function (s, z, x) {
        bx(x, y1(z) + 0.46, z, 0.46, 0.06, 1.8, TIMBER); bx(x + s * 0.22, y1(z) + 0.74, z, 0.05, 0.42, 1.8, TIMBER); [-0.75, 0.75].forEach(function (o) { bx(x, y1(z) + 0.22, z + o, 0.4, 0.44, 0.06, IRON); });
        [-1.1, 1.1].forEach(function (o) { bx(x + s * 0.5, y1(z) + 1.25, z + o, 0.07, 2.5, 0.07, STEEL); });
        bx(x + s * 0.1, y1(z) + 2.55, z, 1.7, 0.06, 2.8, PV, 0, 0, -s * 0.2); lit(x + s * 0.1, y1(z) + 2.49, z, 1.0, 0.02, 2.4, WARM);
        solid(x, z - 0.6, 0.35, 'canopy'); solid(x, z + 0.6, 0.35, 'canopy');
      },
      charger: function (s, z) { var x = s * KX; bx(x, y1(z) + 0.65, z, 0.2, 1.3, 0.3, [210, 0.06, 0.78]); lit(x - s * 0.105, y1(z) + 1.0, z, 0.02, 0.22, 0.18, GREEN); bx(x - s * 0.12, y1(z) + 0.72, z, 0.06, 0.16, 0.12, IRON); bx(x, y1(z) + 0.03, z, 0.34, 0.06, 0.44, STEEL); solid(x, z, 0.22, 'charger'); },
      dock: function (s, z) { var x = s * (ROAD + 0.4); bx(x, y1(z) + 0.03, z, 0.62, 0.06, 1.3, [220, 0.06, 0.26]); lit(x, y1(z) + 0.065, z, 0.5, 0.012, 1.18, [185, 0.7, 0.6]); bx(x + s * 0.27, y1(z) + 0.45, z - 0.5, 0.08, 0.9, 0.12, IRON); litb(x + s * 0.27, y1(z) + 0.9, z - 0.5, 0.06, [185, 0.7, 0.6]); solid(x, z - 0.4, 0.3, 'dock'); solid(x, z + 0.4, 0.3, 'dock'); }
    };
    var placed = {};
    function along(name, s, x, every, m) { // one every `every` metres where the pavement is clear
      for (var z = -4 - rk() * every; z > -L + 8; z -= every * (0.8 + rk() * 0.4)) if (clearAt(s, x, z, m)) { KIT[name](s, z, x); placed[name] = (placed[name] || 0) + 1; }
    }
    if (has('kiosk')) [-1, 1].forEach(function (s) { if (water !== s) along('kiosk', s, s * KX, 46, 0.8); });
    if (has('pillar')) [-1, 1].forEach(function (s) { along('pillar', s, s * (water === s ? ROAD + 2.2 : KX), 24, 0.5); });
    if (has('canopy') && water) along('canopy', water, water * (ROAD + 2.7), 40, 1.6);
    if (has('edge') && water) lit(water * (WALK - 0.08), y1(0) + 0.006, -L / 2 + 6, 0.12, 0.012, L + 24, COOL); // a lit line along the water's edge
    if (has('charger')) (k.carSpots || []).forEach(function (c) { var s = c[0]; if (water === s) return; if (clearAt(s, s * KX, c[1], 0.4)) { KIT.charger(s, c[1]); placed.charger = (placed.charger || 0) + 1; } });
    if (has('locker')) LAY.parcels.forEach(function (p) { // a parcel locker at the door of new-build housing with no business in it
      if (p.k !== 'b' || p.wall !== 'flats' || p.b != null || p.w < 6) return;
      var s = p.s, x = s * (WALK - 0.32), ok = function (z) { return !(p.eDoorZ != null && Math.abs(p.eDoorZ - z) < 1.7) && !signs.some(function (q) { return q[0] === s && Math.abs(q[1] - z) < 2.5; }) && clearAt(s, x, z, 1.1); };
      var z = [p.z - p.w / 2 + 1.4, p.z + p.w / 2 - 1.4].filter(ok)[0]; if (z == null) return; // at one end of the front, never across its street door (template.html plainFront, p.eDoorZ)
      var y = y1(z); bx(x, y + 1.0, z, 0.5, 2.0, 1.9, [210, 0.05, 0.7]);
      for (var r2 = 0; r2 < 5; r2++) for (var c2 = 0; c2 < 3; c2++) bx(x - s * 0.26, y + 0.25 + r2 * 0.37, z - 0.6 + c2 * 0.6, 0.02, 0.33, 0.56, [210, 0.05, r2 === 2 && c2 === 1 ? 0.3 : 0.6]);
      litb(x - s * 0.27, y + 1.0, z, 0.03, GREEN); solid(x, z, 0.5, 'locker'); placed.locker = (placed.locker || 0) + 1;
    });

    // ---------- robots: each goes up and down its own clear stretch of the kerb and rests at its dock ----------
    var bots = [], RX = ROAD + 0.26, BW = 0.34; // (its lane: on the kerb's inside edge, clear of where anyone walks, ROAD + 0.8 and out; BW its width)
    if (has('robot')) {
      var rr = rng(hash(H.name + '|tech-robots')), segs = [];
      [-1, 1].forEach(function (s) {
        if (water === s) return;
        var bl = [];
        (k.solids || []).forEach(function (q) { if ((q[0] < 0 ? -1 : 1) === s && Math.abs(Math.abs(q[0]) - RX) < q[2] + 0.5) bl.push([q[1] - q[2] - 0.55, q[1] + q[2] + 0.55]); });
        crossings.forEach(function (c) { bl.push([c - 4.6, c + 4.6]); }); (k.pave || []).forEach(function (q) { if (q[0] === s) bl.push([q[1] - 0.5, q[2] + 0.5]); }); // (and the market's stalls, as clearAt keeps off them)
        places.forEach(function (p) { if (p.z == null) return; if (p.type === 'rail' || p.type === 'station') bl.push([p.z - 13, p.z + 13]); else if (p.half > 0 && (p.s === 0 || p.s === s)) bl.push([p.z - p.half - 1.5, p.z + p.half + 1.5]); });
        bl.sort(function (a, b) { return b[1] - a[1]; });
        var cur = 2;
        bl.forEach(function (b) { if (b[1] < cur && cur - b[1] >= 6.5 && b[1] > -L + 8) segs.push({ s: s, a: cur, b: Math.max(b[1], -L + 8) }); cur = Math.min(cur, b[0]); });
        if (cur - (-L + 8) >= 6.5) segs.push({ s: s, a: cur, b: -L + 8 });
      });
      segs.sort(function (a, b) { return (b.a - b.b) - (a.a - a.b); });
      segs.slice(0, 8).forEach(function (g, i) {
        var dockZ = g.b + 0.8; KIT.dock(g.s, dockZ);
        bots.push({ s: g.s, a: g.a - 0.6, b: dockZ, z: dockZ + rr() * (g.a - 0.6 - dockZ), dir: rr() < 0.5 ? 1 : -1, v: 0, wait: rr() * 4, hue: [[200, 0.12, 0.88], [32, 0.7, 0.55], [0, 0, 0.9]][i % 3], r: rng(hash(H.name + '|tech-robot|' + i)) });
      });
    }

    // ---------- drones: from one roof room's pad to another's and back, high over the road ----------
    var drones = [];
    if (has('drone') && pads.length >= 2) {
      var rd = rng(hash(H.name + '|tech-drones')), byZ = pads.slice().sort(function (a, b) { return b[2] - a[2]; });
      for (var di = 0; di < Math.min(5, byZ.length); di++) {
        var A = byZ[di], B = byZ.filter(function (q) { return q !== A && (q[0] < 0) !== (A[0] < 0); }).sort(function (a, b) { return Math.abs(a[2] - A[2]) - Math.abs(b[2] - A[2]); })[0] || byZ[(di + 1) % byZ.length];
        drones.push({ A: A, B: B, cruise: Math.max(A[1], B[1]) + 6 + rd() * 5, t0: rd() * 40, wait: 5 + rd() * 6 });
      }
    }

    // ---------- flush ----------
    var M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
    function flush(list, geo, mat, shadow) {
      if (!list.length) return null;
      var im = new T.InstancedMesh(geo, mat, list.length);
      list.forEach(function (q, n) { M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(q[7] || 0, q[8] || 0, q[9] || 0)), S.set(q[3], q[4], q[5])); im.setMatrixAt(n, M); var c = q[6]; im.setColorAt(n, C.setHSL(c[0] / 360, c[1], c[2])); });
      im.castShadow = !!shadow; im.receiveShadow = !!shadow; k.root.add(im); return im;
    }
    var lam = function () { return new T.MeshLambertMaterial({ color: 0xffffff }); }, litM = function () { var m = new T.MeshBasicMaterial({ color: 0xffffff }); m.userData.lit = true; return m; };
    flush(BX, new T.BoxGeometry(1, 1, 1), lam(), true);
    flush(CY, new T.CylinderGeometry(1, 1, 1, 14), lam(), true);
    flush(SP, new T.IcosahedronGeometry(1, 1), lam(), true);
    var ring = LIT.filter(function (q) { return q[10] === 'ring'; }), litBox = LIT.filter(function (q) { return q[10] !== 'ring'; });
    flush(litBox, new T.BoxGeometry(1, 1, 1), litM(), false);
    flush(ring, new T.CylinderGeometry(1, 1, 1, 20), litM(), false);
    flush(LITB, new T.IcosahedronGeometry(1, 1), litM(), false);
    if (GL.length) { var GT = glazing(k); flush(GL, new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff, map: GT[0], emissive: 0xffffff, emissiveMap: GT[1] }), false); }

    // ---------- the movers: matrices set each frame ----------
    var botBody = bots.length ? new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), lam(), bots.length * 5) : null, botLit = bots.length ? new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), litM(), bots.length * 2) : null;
    var drBody = drones.length ? new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), lam(), drones.length * 4) : null, drRotor = drones.length ? new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 12), new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }), drones.length * 4) : null, drLit = drones.length ? new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), litM(), drones.length * 2) : null;
    [botBody, botLit, drBody, drRotor, drLit].forEach(function (im) { if (im) { im.frustumCulled = false; k.root.add(im); } });
    if (botBody) { botBody.castShadow = true; bots.forEach(function (b, i) { [[220, 0.06, 0.16], b.hue, [220, 0.06, 0.3], IRON, [18, 0.9, 0.55]].forEach(function (c, j) { botBody.setColorAt(i * 5 + j, C.setHSL(c[0] / 360, c[1], c[2])); }); botLit.setColorAt(i * 2, C.setHSL(185 / 360, 0.7, 0.62)); botLit.setColorAt(i * 2 + 1, C.setHSL(0, 0.85, 0.55)); }); }
    if (drBody) drones.forEach(function (d, i) { [[220, 0.05, 0.22], [220, 0.05, 0.16], [220, 0.05, 0.16], [32, 0.45, 0.5]].forEach(function (c, j) { drBody.setColorAt(i * 4 + j, C.setHSL(c[0] / 360, c[1], c[2])); }); for (var j = 0; j < 4; j++) drRotor.setColorAt(i * 4 + j, C.setHSL(0, 0, 0.75)); drLit.setColorAt(i * 2, C.setHSL(0, 0.9, 0.55)); drLit.setColorAt(i * 2 + 1, C.setHSL(130 / 360, 0.9, 0.55)); });
    function put(im, n, x, y, z, sx, sy, sz, yaw) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw || 0, 0)), S.set(sx, sy, sz)); im.setMatrixAt(n, M); }
    var people = k.people || [], DBG = window.WV_DEBUG ? (window.__wvTech = { robots: bots.length, drones: drones.length, pads: pads.length, blocks: (TK.blocks || []).length, blocksUnderCranes: typeof cranes === 'number' ? cranes : 0, placed: placed, minGap: 99, minP: 99, minS: 99, stops: 0 }) : null;
    if (DBG) DBG.bots = bots;
    function blocked(b, x) { // someone on the pavement within reach ahead of it, or close by: it stops for them
      for (var j = 0; j < people.length; j++) { var o = people[j]; if (o.x == null || o.z == null) continue; var dz = o.z - b.z, dx = Math.abs(o.x - x); if (dx < 0.95 && (Math.abs(dz) < 0.9 || (dz * b.dir > 0 && Math.abs(dz) < 1.8))) return true; }
      return false;
    }
    k.ticks.push(function (t, dt) {
      dt = Math.min(dt || 0, 0.1);
      if (botBody) {
        bots.forEach(function (b, i) {
          var x = b.s * RX;
          if (b.wait > 0) { b.wait -= dt; b.v = 0; }
          else {
            var tgt = b.dir > 0 ? b.a : b.b, stop = blocked(b, x);
            if (stop && DBG) DBG.stops++;
            b.v += ((stop ? 0 : 0.9) - b.v) * Math.min(1, dt * (stop ? 8 : 2));
            b.z += b.dir * b.v * dt;
            if ((tgt - b.z) * b.dir <= 0) { b.z = tgt; b.dir = -b.dir; b.wait = b.dir > 0 ? 6 + b.r() * 10 : 1.5 + b.r() * 3; } // at its dock it charges a while; at the far end it hands over and turns
          }
          var y = yAt(b.z) + PV0, yaw = b.dir > 0 ? 0 : Math.PI, bob = b.v > 0.05 ? Math.sin(t * 18 + i) * 0.006 : 0;
          put(botBody, i * 5, x, y + 0.1, b.z, BW, 0.12, 0.62, yaw);            // wheels and skirt
          put(botBody, i * 5 + 1, x, y + 0.34 + bob, b.z, BW - 0.01, 0.36, 0.6, yaw);  // body
          put(botBody, i * 5 + 2, x, y + 0.545 + bob, b.z, BW - 0.03, 0.05, 0.56, yaw); // lid
          put(botBody, i * 5 + 3, x + b.s * 0.09, y + 0.95 + bob, b.z - 0.22 * (b.dir > 0 ? -1 : 1), 0.015, 0.8, 0.015, 0); // whip
          put(botBody, i * 5 + 4, x + b.s * 0.09, y + 1.28 + bob, b.z - 0.22 * (b.dir > 0 ? -1 : 1) + 0.09 * (b.dir > 0 ? 1 : -1), 0.01, 0.12, 0.18, 0); // its flag
          put(botLit, i * 2, x, y + 0.42 + bob, b.z, BW + 0.01, 0.04, 0.61, yaw);     // a lit band round it
          put(botLit, i * 2 + 1, x, y + 0.42 + bob, b.z - 0.31 * (b.dir > 0 ? -1 : 1), b.wait > 0 ? 0 : 0.2, 0.05, 0.02, 0); // its tail light, moving
          if (DBG) {
            for (var j = 0; j < people.length; j++) { var o = people[j]; if (o.x == null) continue; if (Math.abs(o.z - b.z) < 0.6) { var gp = Math.abs(o.x - x) - BW / 2 - 0.23; if (gp < DBG.minGap) DBG.minGap = gp; } var dd = Math.hypot(o.x - x, o.z - b.z); if (dd < DBG.minP) { DBG.minP = dd; DBG.minPAt = [H.name, Math.round(o.x * 100) / 100, Math.round(o.z * 10) / 10, Math.round(b.z * 10) / 10]; } }
            (k.solids || []).forEach(function (q) { if (q[3] === 'dock') return; var dd = Math.hypot(q[0] - x, q[1] - b.z) - q[2]; if (dd < DBG.minS) { DBG.minS = dd; DBG.minSAt = q[3]; } });
          }
        });
        botBody.instanceMatrix.needsUpdate = true; botLit.instanceMatrix.needsUpdate = true;
      }
      if (drBody) {
        drones.forEach(function (d, i) {
          var A = d.A, B = d.B, up = d.cruise - A[1], dn = d.cruise - B[1], len = Math.hypot(B[0] - A[0], B[2] - A[2]), legT = up / 2.2 + len / 6 + dn / 2.2, per = 2 * (legT + d.wait), u = (t + d.t0) % per, from = A, to = B, h0 = up, h1 = dn;
          if (u >= legT + d.wait) { u -= legT + d.wait; from = B; to = A; h0 = dn; h1 = up; }
          var x, y, z, f;
          if (u >= legT) { x = to[0]; y = to[1] + 0.25; z = to[2]; }                                      // resting on the pad
          else if (u < h0 / 2.2) { x = from[0]; z = from[2]; y = from[1] + 0.25 + u * 2.2; }            // up
          else if (u < h0 / 2.2 + len / 6) { f = (u - h0 / 2.2) * 6 / len; f = f * f * (3 - 2 * f); x = from[0] + (to[0] - from[0]) * f; z = from[2] + (to[2] - from[2]) * f; y = d.cruise; } // across
          else { x = to[0]; z = to[2]; y = d.cruise - (u - h0 / 2.2 - len / 6) * 2.2; }                   // down
          var yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
          put(drBody, i * 4, x, y, z, 0.62, 0.16, 0.62, yaw);
          put(drBody, i * 4 + 1, x, y + 0.04, z, 1.5, 0.05, 0.08, yaw + Math.PI / 4);
          put(drBody, i * 4 + 2, x, y + 0.04, z, 1.5, 0.05, 0.08, yaw - Math.PI / 4);
          put(drBody, i * 4 + 3, x, y - 0.24, z, 0.38, 0.3, 0.38, yaw);                  // the parcel it carries
          for (var j = 0; j < 4; j++) { var a = yaw + Math.PI / 4 + j * Math.PI / 2; put(drRotor, i * 4 + j, x + Math.sin(a) * 0.68, y + 0.1, z + Math.cos(a) * 0.68, 0.3, 0.02, 0.3, 0); }
          var blink = Math.sin(t * 6 + i) > 0.6 ? 0.07 : 0.035;
          put(drLit, i * 2, x + Math.sin(yaw + Math.PI / 2) * 0.33, y, z + Math.cos(yaw + Math.PI / 2) * 0.33, blink, blink, blink, 0);
          put(drLit, i * 2 + 1, x - Math.sin(yaw + Math.PI / 2) * 0.33, y, z - Math.cos(yaw + Math.PI / 2) * 0.33, 0.045, 0.045, 0.045, 0);
        });
        drBody.instanceMatrix.needsUpdate = true; drRotor.instanceMatrix.needsUpdate = true; drLit.instanceMatrix.needsUpdate = true;
      }
    });
    return { boxes: BX.length, lit: LIT.length + LITB.length, robots: bots.length, drones: drones.length, blocks: (TK.blocks || []).length };
  };
})();
