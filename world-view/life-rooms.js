// The furniture of a room (work list I1/I2; builder 2026-11-28: "Furnish them , don't make this cheap looking ,
// take some pride in what you ship"). template.html's enterPlace decides the kind of room and where things stand;
// this file is the things: each piece is built from boxes, cylinders and balls, and every box in the room is drawn
// as one instanced mesh (likewise the cylinders, the balls, and the lit pieces), so a full room costs four draws.
// Heights are metres above the floor. A piece is furniture only: nobody is in a room without a line of their own.
LIFE.rooms = function (K) {
  var T = K.THREE, root = K.root, Y0 = K.Y + 0.16, R = K.r, col = new T.Color();
  var B = [], C = [], S = [], G = [];
  function hsl(h, s, l) { return col.setHSL((((h % 360) + 360) % 360) / 360, s, l).getHex(); }
  // what stands on the floor is in the way: anything between shin and shoulder height leaves its outline here, and the
  // floor map (nav, below) is drawn from the outlines
  var FP = [];
  function inWay(lo, hi) { return hi > 0.22 && lo < 1.5; }
  function bx(w, h, d, x, y, z, c, ry) { B.push([x, y, z, w, h, d, ry || 0, c]); if (inWay(y - h / 2, y + h / 2)) FP.push([x, z, w / 2, d / 2, ry || 0]); }
  function cy(rad, h, x, y, z, c) { C.push([x, y, z, rad * 2, h, rad * 2, 0, c]); if (inWay(y - h / 2, y + h / 2)) FP.push([x, z, rad]); }
  function ball(rad, x, y, z, c, sy) { S.push([x, y, z, rad * 2, rad * 2 * (sy || 1), rad * 2, 0, c]); if (inWay(y - rad * (sy || 1), y + rad * (sy || 1))) FP.push([x, z, rad]); }
  function lit(w, h, d, x, y, z, c, ry) { G.push([x, y, z, w, h, d, ry || 0, c]); }
  // a piece set down at (x0, z0) and turned: its own -z is its front (the way someone sitting on it faces)
  function at(x0, z0, yaw) {
    var cs = Math.cos(yaw || 0), sn = Math.sin(yaw || 0);
    function wx(lx, lz) { return x0 + lx * cs + lz * sn; } function wz(lx, lz) { return z0 - lx * sn + lz * cs; }
    return {
      b: function (w, h, d, lx, y, lz, c) { bx(w, h, d, wx(lx, lz), y, wz(lx, lz), c, yaw || 0); },
      c: function (rad, h, lx, y, lz, c) { cy(rad, h, wx(lx, lz), y, wz(lx, lz), c); },
      s: function (rad, lx, y, lz, c, sy) { ball(rad, wx(lx, lz), y, wz(lx, lz), c, sy); },
      g: function (w, h, d, lx, y, lz, c) { lit(w, h, d, wx(lx, lz), y, wz(lx, lz), c, yaw || 0); },
      x: wx, z: wz
    };
  }
  function halo(x, y, z, size, c) {
    var sp = new T.Sprite(new T.SpriteMaterial({ map: K.glowTex, color: c || 0xffc98a, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.scale.set(size, size, 1); sp.position.set(x, Y0 + y, z); root.add(sp); return sp;
  }
  function flat(w, d, x, y, z, mat, rz) { var m = new T.Mesh(new T.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; if (rz) m.rotation.z = rz; m.position.set(x, Y0 + y, z); root.add(m); return m; }
  function own(tex, basic, c) { var m = basic ? new T.MeshBasicMaterial({ map: tex, color: c || 0xffffff }) : new T.MeshLambertMaterial({ map: tex, color: c || 0xffffff }); m.userData.own = true; return m; }

  var WOOD = 0x6b4a30, DARK = 0x25222c, STEEL = 0x8d9199, CREAM = 0xd9d2c0, BRASS = 0xb08d3c, POT = 0x9a5a3a;
  var P = { hsl: hsl, bx: bx, cy: cy, ball: ball, lit: lit, at: at, halo: halo, flat: flat, own: own };
  // something the room built itself (a wall, the counter, the lockers): in the way, not drawn here
  P.solid = function (w, h, d, x, y, z) { if (inWay(y - h / 2, y + h / 2)) FP.push([x, z, w / 2, d / 2, 0]); };

  // ---------- the floor map ----------
  // The room from above in squares of 15 cm: a square is shut when anything in the way is within a body's half-width
  // of it. People are routed over the open squares (life-people.js): the shortest way round the furniture, then
  // straightened wherever there is a clear line.
  P.nav = function (x0, x1, z0, z1) {
    var CS = 0.15, PAD = 0.24, nx = Math.ceil((x1 - x0) / CS), nz = Math.ceil((z1 - z0) / CS), N = nx * nz, G0 = new Uint8Array(N);
    function ix(x) { return Math.floor((x - x0) / CS); } function iz(z) { return Math.floor((z - z0) / CS); }
    function cx(i) { return x0 + (i + 0.5) * CS; } function cz(j) { return z0 + (j + 0.5) * CS; }
    function stamp(G, f, pad) {
      var rect = f.length > 3, rad = rect ? Math.sqrt(f[2] * f[2] + f[3] * f[3]) + pad : f[2] + pad, cs = rect ? Math.cos(f[4]) : 1, sn = rect ? Math.sin(f[4]) : 0;
      var i0 = Math.max(0, ix(f[0] - rad)), i1 = Math.min(nx - 1, ix(f[0] + rad)), j0 = Math.max(0, iz(f[1] - rad)), j1 = Math.min(nz - 1, iz(f[1] + rad));
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
        var dx = cx(i) - f[0], dz = cz(j) - f[1];
        if (rect ? Math.abs(dx * cs - dz * sn) <= f[2] + pad && Math.abs(dx * sn + dz * cs) <= f[3] + pad : dx * dx + dz * dz <= rad * rad) G[j * nx + i] = 1;
      }
    }
    FP.forEach(function (f) { stamp(G0, f, PAD); });
    function shut(G, x, z) { var i = ix(x), j = iz(z); return i < 0 || j < 0 || i >= nx || j >= nz || G[j * nx + i] === 1; }
    // every open square that can be walked to from the door
    function flood(G, sx, sz) {
      var R2 = new Uint8Array(N), st = [], s = iz(sz) * nx + ix(sx); if (s < 0 || s >= N) return R2; R2[s] = 1; st.push(s);
      while (st.length) { var c = st.pop(), ci = c % nx, cj = (c - ci) / nx; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var i = ci + d[0], j = cj + d[1]; if (i < 0 || j < 0 || i >= nx || j >= nz) return; var q = j * nx + i; if (!R2[q] && !G[q]) { R2[q] = 1; st.push(q); } }); }
      return R2;
    }
    var RE = null;
    function clear(G, ax, az, bx2, bz2) { var d = Math.sqrt((bx2 - ax) * (bx2 - ax) + (bz2 - az) * (bz2 - az)), n = Math.ceil(d / (CS * 0.2)); for (var q = 0; q <= n; q++) { var u = n ? q / n : 0; if (shut(G, ax + (bx2 - ax) * u, az + (bz2 - az) * u)) return false; } return true; }
    // the true outlines (no body's width added): does one hold a point, does a straight step cross one
    function holds(f, x, z, m) { var dx = x - f[0], dz = z - f[1]; if (f.length <= 3) return dx * dx + dz * dz <= (f[2] + m) * (f[2] + m); var cs = Math.cos(f[4]), sn = Math.sin(f[4]); return Math.abs(dx * cs - dz * sn) <= f[2] + m && Math.abs(dx * sn + dz * cs) <= f[3] + m; }
    function crosses(f, ax, az, bx2, bz2) {
      if (f.length <= 3) { var vx = bx2 - ax, vz = bz2 - az, l2 = vx * vx + vz * vz, u = l2 ? Math.max(0, Math.min(1, ((f[0] - ax) * vx + (f[1] - az) * vz) / l2)) : 0, px = ax + vx * u - f[0], pz = az + vz * u - f[1]; return px * px + pz * pz <= f[2] * f[2]; }
      var cs = Math.cos(f[4]), sn = Math.sin(f[4]), a0 = (ax - f[0]) * cs - (az - f[1]) * sn, a1 = (ax - f[0]) * sn + (az - f[1]) * cs, b0 = (bx2 - f[0]) * cs - (bz2 - f[1]) * sn, b1 = (bx2 - f[0]) * sn + (bz2 - f[1]) * cs;
      var t0 = 0, t1 = 1, d = [b0 - a0, b1 - a1], o = [a0, a1], hh = [f[2], f[3]];
      for (var q = 0; q < 2; q++) { if (Math.abs(d[q]) < 1e-9) { if (Math.abs(o[q]) > hh[q]) return false; } else { var ta = (-hh[q] - o[q]) / d[q], tb = (hh[q] - o[q]) / d[q]; if (ta > tb) { var tt = ta; ta = tb; tb = tt; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return false; } }
      return true;
    }
    return {
      CS: CS,
      door: function (sx, sz) { RE = flood(G0, sx, sz); },
      // where to step into a seat from: the open square near it from which the last straight step crosses the least
      // furniture, not counting what they sit on (anything whose outline holds the seat, and any piece centred inside
      // one that does). Returns [x, z, pieces crossed].
      approach: function (sx, sz, ok) {
        var by = [], own = [], i, j, f;
        for (i = 0; i < FP.length; i++) if (holds(FP[i], sx, sz, 0.03)) own.push(FP[i]); // what they sit on
        function part(f) { for (var o = 0; o < own.length; o++) if (holds(own[o], f[0], f[1], 0)) return true; return false; } // a piece of it (legs, the board under a pew's seat)
        for (i = 0; i < FP.length; i++) { f = FP[i]; var fr = f.length > 3 ? Math.sqrt(f[2] * f[2] + f[3] * f[3]) : f[2], dx = f[0] - sx, dz = f[1] - sz; if (dx * dx + dz * dz <= (1.5 + fr) * (1.5 + fr) && own.indexOf(f) < 0 && !part(f)) by.push(f); }
        var best = null, bc = 1e9, r = Math.ceil(1.35 / CS), ci = ix(sx), cj = iz(sz);
        for (j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r); j++) for (i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) {
          var q = j * nx + i; if (G0[q] || (RE && !RE[q])) continue; var px = cx(i), pz = cz(j), d = Math.sqrt((px - sx) * (px - sx) + (pz - sz) * (pz - sz));
          if (d > 1.35 || d >= bc || (ok && !ok(px, pz))) continue;
          var hits = 0; for (var b = 0; b < by.length && d + 1.2 * hits < bc; b++) if (crosses(by[b], px, pz, sx, sz)) hits++;
          if (d + 1.2 * hits < bc) { bc = d + 1.2 * hits; best = [px, pz, hits]; }
        }
        return best;
      },
      open: function (x, z) { return !shut(G0, x, z); },
      // the open square nearest a point that can be reached from the door (and that ok() allows): a place to stand
      near: function (x, z, ok, far) {
        var best = null, bd = 1e9, r = Math.ceil((far || 3) / CS), ci = ix(x), cj = iz(z);
        for (var j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r); j++) for (var i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) {
          var q = j * nx + i; if (G0[q] || (RE && !RE[q])) continue; var px = cx(i), pz = cz(j), d = (px - x) * (px - x) + (pz - z) * (pz - z);
          if (d < bd && (!ok || ok(px, pz))) { bd = d; best = [px, pz]; }
        }
        // a point already on an open square stays where it is
        if (best && !shut(G0, x, z) && (!RE || RE[iz(z) * nx + ix(x)]) && (!ok || ok(x, z))) return [x, z];
        return best;
      },
      // the way from a to b round what is in the way and round where others stand (stops: [x, z, radius]); null if there is none
      path: function (ax, az, bx2, bz2, stops) {
        var G = G0; if (stops && stops.length) { G = new Uint8Array(G0); stops.forEach(function (c) { stamp(G, c, 0); }); }
        var s = iz(az) * nx + ix(ax), g = iz(bz2) * nx + ix(bx2); if (s < 0 || g < 0 || s >= N || g >= N) return null; G[s] = 0; G[g] = 0;
        var gi = g % nx, gj = (g - gi) / nx, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [], hf = [];
        function push(c, f) { var i = heap.length; heap.push(c); hf.push(f); while (i > 0) { var p2 = (i - 1) >> 1; if (hf[p2] <= f) break; heap[i] = heap[p2]; hf[i] = hf[p2]; i = p2; } heap[i] = c; hf[i] = f; }
        function pop() { var top = heap[0], c = heap.pop(), f = hf.pop(), n2 = heap.length, i = 0; if (n2) { for (;;) { var l = 2 * i + 1; if (l >= n2) break; if (l + 1 < n2 && hf[l + 1] < hf[l]) l++; if (hf[l] >= f) break; heap[i] = heap[l]; hf[i] = hf[l]; i = l; } heap[i] = c; hf[i] = f; } return top; }
        function est(i, j) { var a = Math.abs(i - gi), b = Math.abs(j - gj); return Math.max(a, b) + 0.4142 * Math.min(a, b); }
        cost[s] = 0; push(s, est(s % nx, Math.floor(s / nx)));
        while (heap.length) {
          var c = pop(); if (done[c]) continue; done[c] = 1; if (c === g) break;
          var ci = c % nx, cj = (c - ci) / nx;
          for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
            if (!di && !dj) continue; var i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
            var q = j * nx + i; if (G[q] || done[q]) continue; if (di && dj && (G[cj * nx + i] || G[j * nx + ci])) continue; // no cutting a corner
            var nc = cost[c] + (di && dj ? 1.4142 : 1); if (nc < cost[q]) { cost[q] = nc; from[q] = c; push(q, nc + est(i, j)); }
          }
        }
        if (!done[g]) return null;
        var cells = []; for (var w = g; w >= 0; w = from[w]) cells.push(w); cells.reverse();
        var pts = cells.map(function (c2) { var i = c2 % nx; return [cx(i), cz((c2 - i) / nx)]; }); pts[0] = [ax, az]; pts[pts.length - 1] = [bx2, bz2];
        var out = [pts[0]], a = 0;
        while (a < pts.length - 1) { var b = pts.length - 1; while (b > a + 1 && !clear(G, pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--; out.push(pts[b]); a = b; }
        return out;
      }
    };
  };

  // ---------- seats and tables ----------
  P.chair = function (x, z, yaw, wood, seat) {
    var a = at(x, z, yaw); wood = wood || 0x3a2c22; seat = seat || wood;
    [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(function (q) { a.b(0.04, 0.43, 0.04, q[0], 0.215, q[1], wood); });
    a.b(0.42, 0.05, 0.42, 0, 0.45, 0, seat);
    a.b(0.04, 0.5, 0.04, -0.18, 0.72, 0.19, wood); a.b(0.04, 0.5, 0.04, 0.18, 0.72, 0.19, wood);
    a.b(0.4, 0.14, 0.03, 0, 0.88, 0.19, wood); a.b(0.4, 0.05, 0.03, 0, 0.66, 0.19, wood);
  };
  P.stool = function (x, z, seat) {
    cy(0.17, 0.05, x, 0.69, z, seat || WOOD); cy(0.028, 0.66, x, 0.35, z, DARK); cy(0.13, 0.02, x, 0.26, z, 0x4a4d54); cy(0.17, 0.03, x, 0.015, z, DARK);
  };
  P.table = function (x, z, top, round, size) {
    size = size || 0.8;
    if (round) cy(size / 2, 0.045, x, 0.74, z, top || WOOD); else bx(size, 0.045, size, x, 0.74, z, top || WOOD);
    cy(0.04, 0.7, x, 0.37, z, DARK); cy(0.22, 0.03, x, 0.015, z, DARK);
  };
  P.tall = function (x, z, top) { cy(0.3, 0.045, x, 1.0, z, top || WOOD); cy(0.035, 0.96, x, 0.5, z, DARK); cy(0.2, 0.03, x, 0.015, z, DARK); };
  // what is on a table: a small lamp in the middle; a plate and a cup where someone sits
  P.setting = function (x, z, seats) {
    cy(0.035, 0.09, x, 0.81, z, CREAM); halo(x, 0.9, z, 0.22, 0xffb060);
    (seats || []).forEach(function (q) { cy(0.11, 0.012, x + q[0], 0.77, z + q[1], 0x8a867c); cy(0.035, 0.08, x + q[0] * 0.55 + q[1] * 0.3, 0.8, z + q[1] * 0.55 + q[0] * 0.3, 0x9aa3aa); });
  };
  P.ring = function (x, z, rad, n, wood, seat) { for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2 + 0.3; P.chair(x + Math.sin(a) * rad, z + Math.cos(a) * rad, a, wood, seat); } };
  P.booth = function (x, z, yaw, c) { var a = at(x, z, yaw); a.b(1.25, 0.42, 0.52, 0, 0.21, 0, DARK); a.b(1.25, 0.08, 0.52, 0, 0.46, 0, c); a.b(1.25, 0.62, 0.1, 0, 0.78, 0.26, c); a.b(1.25, 0.05, 0.14, 0, 1.11, 0.26, DARK); };
  P.bench = function (x, z, len, yaw, c) { var a = at(x, z, yaw); a.b(len, 0.06, 0.36, 0, 0.44, 0, c || WOOD); a.b(0.06, 0.42, 0.32, -len / 2 + 0.15, 0.21, 0, DARK); a.b(0.06, 0.42, 0.32, len / 2 - 0.15, 0.21, 0, DARK); };

  // ---------- light, green, pictures ----------
  P.pendant = function (x, z, c, drop) {
    drop = drop || 0.62; bx(0.018, drop, 0.018, x, 3.34 - drop / 2, z, DARK); ball(0.21, x, 3.34 - drop - 0.08, z, c || 0x2f3a3a, 0.72); halo(x, 3.34 - drop - 0.24, z, 0.62);
  };
  P.plant = function (x, z, big) {
    var k = big ? 1.35 : 1; cy(0.17 * k, 0.32 * k, x, 0.16 * k, z, POT); cy(0.15 * k, 0.03, x, 0.32 * k, z, 0x2a1f18);
    for (var i = 0; i < (big ? 6 : 4); i++) { var a = i * 2.4 + R() * 0.8, rad = (0.13 + R() * 0.09) * k; ball(rad * 1.25, x + Math.cos(a) * 0.13 * k, (0.5 + i * 0.13) * k, z + Math.sin(a) * 0.13 * k, hsl(105 + R() * 35, 0.38, 0.2 + R() * 0.1), 1.1); }
    if (big) cy(0.025, 0.7, x, 0.75, z, 0x3a2c22);
  };
  // a framed picture on a wall: face 'W' the window wall (x fixed), 'N' the far wall (z fixed), 'E' the counter wall
  P.picture = function (face, x, y, z, w, h, hue) {
    var n = face === 'N', dx = face === 'W' ? 0.03 : face === 'E' ? -0.03 : 0, dz = n ? 0.03 : 0, c1 = hsl(hue + R() * 60, 0.4, 0.34), c2 = hsl(hue + 150 + R() * 60, 0.45, 0.42), c3 = hsl(hue + 40, 0.2, 0.62);
    function pl(ww, hh, ox, oy, k, c) { if (n) bx(ww, hh, 0.02, x + ox, y + oy, z + dz * k, c); else bx(0.02, hh, ww, x + dx * k, y + oy, z + ox, c); }
    pl(w, h, 0, 0, 0, 0x1c1814); pl(w - 0.1, h - 0.1, 0, 0, 0.4, c3); pl(w * 0.42, h * 0.5, -w * 0.14, -h * 0.08, 0.8, c1); pl(w * 0.3, h * 0.34, w * 0.18, h * 0.12, 1.1, c2);
  };
  // a woven rug: a border, a field, bands across it
  P.rug = function (x, z, w, d, hue, rz) {
    var tex = K.canvasTex(128, 128, function (g, cw, ch) {
      var h2 = (hue + 32) % 360;
      g.fillStyle = 'hsl(' + hue + ',40%,15%)'; g.fillRect(0, 0, cw, ch); g.fillStyle = 'hsl(' + h2 + ',30%,30%)'; g.fillRect(7, 7, cw - 14, ch - 14);
      g.fillStyle = 'hsl(' + hue + ',44%,19%)'; g.fillRect(11, 11, cw - 22, ch - 22); g.strokeStyle = 'hsl(' + h2 + ',28%,36%)'; g.lineWidth = 1.5; g.strokeRect(17, 17, cw - 34, ch - 34);
      g.fillStyle = 'hsl(' + h2 + ',34%,27%)'; g.beginPath(); g.moveTo(cw / 2, 26); g.lineTo(cw - 30, ch / 2); g.lineTo(cw / 2, ch - 26); g.lineTo(30, ch / 2); g.closePath(); g.fill();
      g.fillStyle = 'hsl(' + hue + ',44%,17%)'; g.beginPath(); g.moveTo(cw / 2, 40); g.lineTo(cw - 46, ch / 2); g.lineTo(cw / 2, ch - 40); g.lineTo(46, ch / 2); g.closePath(); g.fill();
      g.fillStyle = 'hsl(' + h2 + ',30%,34%)'; [[24, 24], [cw - 24, 24], [24, ch - 24], [cw - 24, ch - 24], [cw / 2, ch / 2]].forEach(function (q) { g.fillRect(q[0] - 3, q[1] - 3, 6, 6); });
      for (var f = 0; f < 700; f++) { g.fillStyle = 'rgba(0,0,0,' + (0.04 + R() * 0.08) + ')'; g.fillRect(R() * cw, R() * ch, 1, 2); }
    });
    return flat(w, d, x, 0.006, z, own(tex), rz);
  };
  P.beam = function (z, width) { bx(width, 0.16, 0.2, 0, 3.26, z, 0x2a1f18); };
  P.windowFrame = function (x, z, c) { bx(0.07, 0.07, 1.86, x, 2.7, z, c); bx(0.12, 0.06, 1.96, x + 0.02, 0.9, z, c); bx(0.07, 1.8, 0.07, x, 1.8, z - 0.9, c); bx(0.07, 1.8, 0.07, x, 1.8, z + 0.9, c); };
  P.baseboard = function (hw, len, c) { bx(0.05, 0.14, len + 1, -hw + 0.12, 0.07, -len / 2 + 0.5, c); bx(0.05, 0.14, len + 1, hw - 0.12, 0.07, -len / 2 + 0.5, c); bx(hw * 2, 0.14, 0.05, 0, 0.07, -len + 0.12, c); };
  P.door = function (x, z, c) { bx(1.0, 2.1, 0.06, x, 1.05, z, c || 0x4a3626); bx(1.14, 0.08, 0.08, x, 2.14, z, DARK); bx(0.07, 2.14, 0.08, x - 0.54, 1.07, z, DARK); bx(0.07, 2.14, 0.08, x + 0.54, 1.07, z, DARK); ball(0.035, x + 0.38, 1.0, z + 0.05, BRASS); };
  P.mat = function (x, z) { bx(1.2, 0.02, 0.7, x, 0.012, z, 0x2f2a26); };
  P.floorLamp = function (x, z) { cy(0.15, 0.03, x, 0.015, z, DARK); cy(0.018, 1.5, x, 0.78, z, BRASS); cy(0.2, 0.26, x, 1.6, z, 0xd8c7a0); halo(x, 1.55, z, 0.85); };

  // ---------- on a counter ----------
  P.register = function (x, z, yaw) { var a = at(x, z, yaw); a.b(0.32, 0.12, 0.34, 0, 1.06, 0, DARK); a.b(0.28, 0.2, 0.03, 0, 1.24, 0.08, DARK); a.g(0.24, 0.15, 0.01, 0, 1.24, 0.06, 0x7fb2c9); };
  P.espresso = function (x, z, yaw) {
    var a = at(x, z, yaw); a.b(0.62, 0.36, 0.4, 0, 1.18, 0, STEEL); a.b(0.66, 0.05, 0.44, 0, 1.38, 0, 0x3c3f46); a.b(0.56, 0.04, 0.2, 0, 1.02, -0.16, 0x3c3f46);
    a.c(0.03, 0.1, -0.16, 1.1, -0.14, DARK); a.c(0.03, 0.1, 0.16, 1.1, -0.14, DARK);
    for (var i = 0; i < 4; i++) a.c(0.04, 0.07, -0.2 + i * 0.13, 1.44, 0, 0xe9e4d6);
  };
  P.taps = function (x, z, yaw) {
    var a = at(x, z, yaw); a.c(0.04, 0.34, 0, 1.17, 0, BRASS); a.b(0.07, 0.07, 0.62, 0, 1.36, 0, BRASS);
    for (var i = 0; i < 4; i++) { a.b(0.03, 0.14, 0.03, -0.05, 1.47, -0.24 + i * 0.16, [0x1f1f24, 0x7a1f1f, 0x1f4a2a, 0xd9d2c0][i]); a.c(0.012, 0.08, -0.05, 1.3, -0.24 + i * 0.16, STEEL); }
  };
  P.glasses = function (x, z, n, along) { for (var i = 0; i < n; i++) cy(0.032, 0.11, x + (along ? 0 : i * 0.09), 1.055, z + (along ? i * 0.09 : 0), 0xb9c7d0); };
  // a glass case of cakes: the glass is its own see-through box
  P.pastry = function (x, z, len) {
    bx(0.5, 0.05, len, x, 1.02, z, DARK); bx(0.46, 0.02, len - 0.06, x, 1.2, z, 0xcfd6dc);
    for (var i = 0; i < Math.floor(len / 0.24); i++) { var zz = z - len / 2 + 0.16 + i * 0.24; cy(0.08, 0.07, x, 1.085, zz, hsl(20 + R() * 40, 0.5, 0.42 + R() * 0.2)); cy(0.07, 0.06, x, 1.24, zz, hsl(330 + R() * 60, 0.45, 0.5 + R() * 0.2)); }
    var gm = new T.Mesh(new T.BoxGeometry(0.5, 0.42, len), new T.MeshPhongMaterial({ color: 0xbfd6e0, transparent: true, opacity: 0.16, shininess: 90, depthWrite: false })); gm.position.set(x, Y0 + 1.24, z); root.add(gm);
  };
  P.bottleRow = function (x, z, len) { for (var zz = z - len / 2; zz < z + len / 2; zz += 0.1 + R() * 0.05) cy(0.03, 0.2 + R() * 0.08, x, 1.1, zz, hsl(R() * 360, 0.4, 0.3 + R() * 0.2)); };

  // ---------- a home ----------
  P.sofa = function (x, z, yaw, c, len) {
    var a = at(x, z, yaw), c2 = col.setHex(c).offsetHSL(0, -0.03, 0.05).getHex(), c0 = col.setHex(c).offsetHSL(0, 0, -0.06).getHex(); len = len || 2.2;
    a.b(len, 0.28, 0.9, 0, 0.2, 0, c0); a.b(len, 0.6, 0.2, 0, 0.56, 0.37, c0); a.b(0.2, 0.52, 0.9, -len / 2 + 0.1, 0.36, 0, c0); a.b(0.2, 0.52, 0.9, len / 2 - 0.1, 0.36, 0, c0);
    var n = Math.round((len - 0.4) / 0.9), w = (len - 0.44) / n; for (var i = 0; i < n; i++) { var lx = -len / 2 + 0.22 + w * (i + 0.5); a.b(w - 0.04, 0.12, 0.62, lx, 0.39, -0.06, c2); a.b(w - 0.06, 0.38, 0.14, lx, 0.66, 0.22, c2); }
    a.s(0.17, -len / 2 + 0.42, 0.56, 0.08, hsl(30 + R() * 300, 0.45, 0.45), 0.8);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { a.b(0.06, 0.07, 0.06, q[0] * (len / 2 - 0.1), 0.035, q[1] * 0.38, DARK); });
  };
  P.corner = function (x, z, c) { P.sofa(x, z, Math.PI, c); P.coffee(x, z + 1.15, 0); P.armchair(x + 2.0, z + 1.1, Math.PI / 2, c); };
  P.armchair = function (x, z, yaw, c) { P.sofa(x, z, yaw, c, 1.0); };
  P.coffee = function (x, z, yaw) { var a = at(x, z, yaw); a.b(1.1, 0.05, 0.56, 0, 0.4, 0, WOOD); a.b(1.0, 0.03, 0.46, 0, 0.16, 0, 0x4a3626); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { a.b(0.05, 0.4, 0.05, q[0] * 0.5, 0.2, q[1] * 0.23, DARK); }); a.b(0.24, 0.03, 0.17, -0.2, 0.44, 0.05, 0x7a3b3b); a.b(0.22, 0.03, 0.16, -0.19, 0.47, 0.04, 0x2f4a6a); a.c(0.05, 0.09, 0.28, 0.47, -0.08, CREAM); };
  P.tv = function (x, z, yaw) { var a = at(x, z, yaw); a.b(1.5, 0.42, 0.4, 0, 0.21, 0, 0x3a2c22); a.b(1.5, 0.04, 0.42, 0, 0.44, 0, WOOD); a.b(1.25, 0.72, 0.05, 0, 0.92, 0, 0x101014); a.g(1.17, 0.64, 0.01, 0, 0.92, -0.03, 0x1d2b3a); a.b(0.3, 0.08, 0.16, 0, 0.5, 0, 0x101014); };
  P.bookcase = function (x, z, yaw, w, h) {
    var a = at(x, z, yaw); w = w || 1.5; h = h || 1.95; a.b(w, h, 0.05, 0, h / 2, 0.15, 0x3a2c22); a.b(0.05, h, 0.34, -w / 2, h / 2, 0, 0x4a3626); a.b(0.05, h, 0.34, w / 2, h / 2, 0, 0x4a3626);
    for (var s = 0; s <= Math.floor(h / 0.4); s++) { var sy = Math.min(h - 0.02, 0.04 + s * 0.4); a.b(w, 0.04, 0.34, 0, sy, 0, 0x4a3626); if (sy > h - 0.3) continue; for (var px = -w / 2 + 0.08; px < w / 2 - 0.1;) { var bw = 0.035 + R() * 0.04, bh = 0.2 + R() * 0.13; if (R() < 0.86) a.b(bw, bh, 0.2, px + bw / 2, sy + 0.02 + bh / 2, -0.02, hsl(R() * 360, 0.35, 0.25 + R() * 0.25)); px += bw + 0.008; } }
  };
  P.dining = function (x, z, yaw, seats) {
    var a = at(x, z, yaw); a.b(1.7, 0.05, 0.9, 0, 0.74, 0, WOOD); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { a.b(0.07, 0.72, 0.07, q[0] * 0.76, 0.36, q[1] * 0.37, 0x3a2c22); });
    [[-0.42, -0.72, 0], [0.42, -0.72, 0], [-0.42, 0.72, Math.PI], [0.42, 0.72, Math.PI]].slice(0, seats || 4).forEach(function (q) { P.chair(a.x(q[0], q[1]), a.z(q[0], q[1]), (yaw || 0) + q[2] + Math.PI); });
    a.c(0.13, 0.05, 0, 0.79, 0, 0x8a3b28); a.s(0.06, -0.03, 0.85, 0.02, 0xc9552a); a.s(0.06, 0.05, 0.85, -0.03, 0xd9a02a);
  };
  P.kitchen = function (x, z, w) { // along the far wall
    bx(w, 0.86, 0.6, x, 0.43, z, 0x3c4a4a); bx(w + 0.04, 0.05, 0.64, x, 0.885, z, 0xc9c4b6); bx(w, 0.6, 0.34, x, 2.05, z - 0.12, 0x3c4a4a); bx(w, 0.04, 0.3, x, 1.5, z - 0.14, 0x2a1f18);
    for (var i = 0; i < Math.round(w / 0.6); i++) ball(0.02, x - w / 2 + 0.3 + i * 0.6, 0.62, z + 0.31, STEEL);
    bx(0.5, 0.02, 0.36, x - w / 4, 0.915, z, STEEL); cy(0.015, 0.22, x - w / 4, 1.02, z - 0.2, STEEL); cy(0.11, 0.12, x + w / 4, 0.97, z, 0x8a3b28); bx(0.3, 0.26, 0.24, x + w / 2 - 0.3, 1.04, z - 0.05, DARK);
    bx(0.76, 1.85, 0.7, x + w / 2 + 0.5, 0.925, z, 0xb9bdb8); bx(0.03, 0.5, 0.03, x + w / 2 + 0.2, 1.2, z + 0.37, STEEL);
  };

  // ---------- an office, a clinic ----------
  P.desk = function (x, z, yaw, on) {
    var a = at(x, z, yaw); a.b(1.4, 0.05, 0.72, 0, 0.74, 0, 0x7d7669); a.b(0.05, 0.72, 0.66, -0.66, 0.36, 0, 0x2c2a30); a.b(0.05, 0.72, 0.66, 0.66, 0.36, 0, 0x2c2a30); a.b(0.38, 0.5, 0.6, 0.44, 0.46, 0, 0x3c3f46);
    a.b(0.62, 0.38, 0.03, 0, 1.13, -0.2, 0x101014); a.g(0.57, 0.33, 0.01, 0, 1.13, -0.18, on ? 0x86b7d6 : 0x1b2430); a.b(0.05, 0.16, 0.05, 0, 0.86, -0.22, DARK); a.b(0.2, 0.02, 0.14, 0, 0.775, -0.22, DARK);
    a.b(0.42, 0.02, 0.14, 0, 0.775, 0.12, 0x2c2a30); a.c(0.04, 0.1, -0.5, 0.82, 0.1, hsl(R() * 360, 0.3, 0.5)); a.b(0.22, 0.02, 0.3, 0.42, 0.78, 0.1, CREAM);
  };
  P.officeChair = function (x, z, yaw, c) { var a = at(x, z, yaw); a.c(0.26, 0.03, 0, 0.03, 0, DARK); a.c(0.03, 0.4, 0, 0.24, 0, STEEL); a.b(0.46, 0.07, 0.46, 0, 0.45, 0, c || 0x2f3a4a); a.b(0.42, 0.5, 0.06, 0, 0.78, 0.22, c || 0x2f3a4a); };
  P.meeting = function (x, z, len) { bx(1.1, 0.05, len, x, 0.74, z, 0x6b5a48); bx(0.5, 0.7, 0.08, x, 0.36, z - len / 2 + 0.4, 0x2c2a30); bx(0.5, 0.7, 0.08, x, 0.36, z + len / 2 - 0.4, 0x2c2a30); };
  P.cooler = function (x, z) { bx(0.34, 0.95, 0.34, x, 0.475, z, 0xd5d8d6); cy(0.14, 0.38, x, 1.14, z, 0x7fb2c9); bx(0.1, 0.05, 0.04, x, 0.7, z + 0.19, 0x2f4a6a); };
  P.board = function (x, y, z, w, h, style, face) {
    var tex = K.canvasTex(256, 128, function (g, cw, ch) {
      if (style === 'chalk') { g.fillStyle = '#1e2a25'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#d8d2bd'; g.font = '700 20px sans-serif'; g.fillText('TODAY', 16, 28); g.fillRect(16, 36, 70, 2); for (var i = 0; i < 5; i++) { g.globalAlpha = 0.75; g.fillRect(16, 52 + i * 15, 60 + R() * 90, 3); g.fillRect(190 + R() * 10, 52 + i * 15, 26, 3); } g.globalAlpha = 1; }
      else if (style === 'cork') { g.fillStyle = '#7a5c3a'; g.fillRect(0, 0, cw, ch); for (var q = 0; q < 16; q++) { g.fillStyle = 'hsl(' + Math.floor(R() * 360) + ',36%,' + (58 + R() * 18) + '%)'; var px = 8 + R() * (cw - 54), py = 8 + R() * (ch - 46); g.fillRect(px, py, 26 + R() * 20, 28 + R() * 12); g.fillStyle = '#a33'; g.fillRect(px + 10, py + 2, 4, 4); } }
      else { g.fillStyle = '#c4c8c1'; g.fillRect(0, 0, cw, ch); g.lineWidth = 2; for (var k = 0; k < 8; k++) { g.strokeStyle = ['#2a4d8f', '#a33', '#2c6b3a'][k % 3]; g.beginPath(); var wx = 14 + R() * (cw - 90), wy = 16 + R() * (ch - 40); g.moveTo(wx, wy); g.lineTo(wx + 30 + R() * 50, wy + (R() - 0.5) * 16); g.stroke(); if (k % 2) g.strokeRect(wx, wy + 8, 26, 16); } }
    });
    var m = new T.Mesh(new T.PlaneGeometry(w, h), own(tex, true, 0x9c9c9c)); m.position.set(x, Y0 + y, z); if (face === 'E') m.rotation.y = -Math.PI / 2; else if (face === 'W') m.rotation.y = Math.PI / 2; root.add(m);
    if (face === 'E' || face === 'W') bx(0.03, h + 0.1, w + 0.1, x + (face === 'E' ? 0.03 : -0.03), y, z, 0x3a2c22); else bx(w + 0.1, h + 0.1, 0.03, x, y, z - 0.03, 0x3a2c22);
  };

  // ---------- a shop ----------
  // an aisle of goods at x from z0 back for len: shelves of boxes, crates of produce, bins of records, or rails of clothes
  P.aisle = function (x, z0, len, style, hue) {
    var zc = z0 - len / 2, i, zz;
    if (style === 'racks') {
      for (zz = z0 - 0.3; zz > z0 - len + 1.2; zz -= 1.9) {
        cy(0.022, 1.5, x, 0.75, zz, STEEL); cy(0.022, 1.5, x, 0.75, zz - 1.4, STEEL); bx(0.03, 0.03, 1.46, x, 1.5, zz - 0.7, STEEL); bx(0.5, 0.03, 0.05, x, 0.02, zz, DARK); bx(0.5, 0.03, 0.05, x, 0.02, zz - 1.4, DARK);
        for (var gz = zz - 0.1; gz > zz - 1.32; gz -= 0.085 + R() * 0.03) { var gh = 0.55 + R() * 0.35; bx(0.42, gh, 0.04, x, 1.46 - gh / 2, gz, hsl(hue + R() * 300, 0.3 + R() * 0.25, 0.25 + R() * 0.3)); }
      }
      return;
    }
    if (style === 'crates') {
      for (zz = z0 - 0.4; zz > z0 - len + 0.3; zz -= 0.82) {
        bx(0.9, 0.5, 0.74, x, 0.25, zz, 0x4a3626); bx(0.94, 0.22, 0.78, x, 0.6, zz, 0x7a5a3c); var pc = hsl([8, 28, 48, 95, 115, 285][Math.floor(R() * 6)], 0.6, 0.42);
        for (i = 0; i < 9; i++) ball(0.085, x - 0.28 + (i % 3) * 0.28, 0.74 + R() * 0.03, zz - 0.22 + Math.floor(i / 3) * 0.22, pc);
      }
      return;
    }
    if (style === 'bins') {
      for (zz = z0 - 0.4; zz > z0 - len + 0.3; zz -= 0.74) {
        bx(0.8, 0.82, 0.68, x, 0.41, zz, 0x3a2c22); bx(0.86, 0.14, 0.72, x, 0.86, zz, 0x4a3626);
        for (i = 0; i < 9; i++) bx(0.66, 0.3 + R() * 0.03, 0.035, x, 1.0, zz - 0.26 + i * 0.065, hsl(R() * 360, 0.4, 0.28 + R() * 0.3));
      }
      return;
    }
    bx(0.46, 1.32, len, x, 0.66, zc, 0x2c2a30); bx(0.8, 0.08, len + 0.1, x, 0.04, zc, DARK); bx(0.82, 0.05, len + 0.06, x, 1.36, zc, 0x3c3f46);
    for (var lv = 0; lv < 3; lv++) {
      bx(0.78, 0.035, len, x, 0.3 + lv * 0.36, zc, 0xb9bdb8);
      [-1, 1].forEach(function (sd) { for (var bz = z0 - 0.12; bz > z0 - len + 0.12;) { var bw = 0.12 + R() * 0.14, bh = 0.14 + R() * 0.16; bx(0.13, bh, bw, x + sd * 0.31, 0.32 + lv * 0.36 + bh / 2, bz - bw / 2, hsl(hue + R() * 360, 0.42, 0.3 + R() * 0.25)); bz -= bw + 0.015; } });
    }
  };
  P.baskets = function (x, z) { for (var i = 0; i < 4; i++) bx(0.42, 0.07, 0.3, x, 0.05 + i * 0.075, z, i % 2 ? 0x8a2f2f : 0x7a2a2a); };

  // ---------- a bar, a stage ----------
  P.pool = function (x, z) {
    bx(1.42, 0.2, 2.6, x, 0.74, z, 0x3a2416); bx(1.22, 0.03, 2.4, x, 0.85, z, 0x1f6a3c); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { bx(0.14, 0.64, 0.14, x + q[0] * 0.58, 0.32, z + q[1] * 1.16, 0x2a1a10); });
    [[-0.61, 0], [0.61, 0]].forEach(function (q) { bx(0.1, 0.06, 2.5, x + q[0] * 1.08, 0.88, z, 0x4a2c1a); }); bx(1.32, 0.06, 0.1, x, 0.88, z - 1.25, 0x4a2c1a); bx(1.32, 0.06, 0.1, x, 0.88, z + 1.25, 0x4a2c1a);
    [0xe9e4d6, 0xc9a02a, 0x2a4d8f, 0xa33030, 0x101014, 0x5a2a7a, 0xc9552a].forEach(function (c, i) { ball(0.03, x - 0.35 + R() * 0.7, 0.895, z - 0.9 + i * 0.27 + R() * 0.1, c); });
    bx(0.02, 0.02, 1.4, x + 0.3, 0.885, z + 0.2, 0xb08a58, 0.5);
    bx(0.03, 0.9, 0.03, x, 2.89, z, DARK); bx(0.5, 0.14, 1.5, x, 2.38, z, 0x1f4a2a); lit(0.4, 0.02, 1.4, x, 2.3, z, 0xd9c79a);
  };
  P.dj = function (x, z) {
    bx(2.2, 1.0, 0.7, x, 0.5, z, 0x15131c); bx(2.3, 0.05, 0.76, x, 1.02, z, 0x2a2734); cy(0.2, 0.03, x - 0.6, 1.06, z, 0x101014); cy(0.2, 0.03, x + 0.6, 1.06, z, 0x101014); cy(0.06, 0.035, x - 0.6, 1.07, z, 0xb9bdb8); cy(0.06, 0.035, x + 0.6, 1.07, z, 0xb9bdb8); bx(0.4, 0.05, 0.4, x, 1.07, z, 0x3c3f46);
    lit(2.1, 0.05, 0.02, x, 0.78, z + 0.36, 0xb03a7a); lit(2.1, 0.05, 0.02, x, 0.4, z + 0.36, 0x2f8fb0);
    [-1.75, 1.75].forEach(function (o) { bx(0.6, 1.6, 0.5, x + o, 0.8, z, 0x15131c); cy(0.2, 0.03, x + o, 1.2, z + 0.25, 0x2a2734); cy(0.14, 0.03, x + o, 0.62, z + 0.25, 0x2a2734); });
  };
  P.tvWall = function (x, y, z, w, face, hue) {
    var tex = K.canvasTex(128, 72, function (g, cw, ch) { g.fillStyle = 'hsl(' + hue + ',45%,22%)'; g.fillRect(0, 0, cw, ch); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.strokeRect(8, 8, cw - 16, ch - 16); g.beginPath(); g.moveTo(cw / 2, 8); g.lineTo(cw / 2, ch - 8); g.stroke(); g.beginPath(); g.arc(cw / 2, ch / 2, 12, 0, 6.3); g.stroke(); });
    var h = w * 0.56, m = new T.Mesh(new T.PlaneGeometry(w, h), own(tex, true, 0xa8a8a8)); m.position.set(x, Y0 + y, z); if (face === 'W') m.rotation.y = Math.PI / 2; root.add(m);
    if (face === 'W') bx(0.05, h + 0.08, w + 0.08, x - 0.03, y, z, 0x101014); else bx(w + 0.08, h + 0.08, 0.05, x, y, z - 0.03, 0x101014);
  };
  P.stage = function (x, z, w, d, hue) {
    bx(w, 0.3, d, x, 0.15, z, 0x2a2028); bx(w + 0.06, 0.04, d + 0.06, x, 0.31, z, 0x4a3626); lit(w - 0.2, 0.03, 0.03, x, 0.2, z + d / 2 + 0.01, 0xb08d3c);
    var tex = K.canvasTex(128, 64, function (g, cw, ch) { for (var i = 0; i < 16; i++) { g.fillStyle = 'hsl(' + hue + ',55%,' + (i % 2 ? 15 : 24) + '%)'; g.fillRect(i * 8, 0, 8, ch); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, cw, 8); });
    [[-w / 2 + 0.8, 1.6], [w / 2 - 0.55, 1.1]].forEach(function (q) { var cu = new T.Mesh(new T.PlaneGeometry(q[1], 3.0), own(tex)); cu.position.set(x + q[0], Y0 + 1.8, z - d / 2 + 0.06); root.add(cu); }); // a curtain either side of the name
    cy(0.012, 1.25, x, 0.94, z + 0.2, STEEL); cy(0.12, 0.02, x, 0.33, z + 0.2, DARK); ball(0.04, x, 1.6, z + 0.2, 0x3c3f46, 1.5); P.stool(x - 0.9, z + 0.1, 0x2a2028);
    var cone = new T.Mesh(new T.ConeGeometry(1.05, 3.0, 20, 1, true), new T.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); cone.position.set(x, Y0 + 1.85, z + 0.2); root.add(cone);
    var l = new T.PointLight(0xffe9b8, 1.0, 7, 1.5); l.position.set(x, Y0 + 3.0, z + 0.8); root.add(l);
  };

  // ---------- a place of worship ----------
  P.pew = function (x, z, w, c) { bx(w, 0.06, 0.46, x, 0.42, z + 0.02, c); bx(w, 0.52, 0.06, x, 0.66, z + 0.27, c); bx(w, 0.05, 0.1, x, 0.94, z + 0.27, 0x2a1f18); [-1, 1].forEach(function (s) { bx(0.07, 0.86, 0.56, x + s * w / 2, 0.43, z + 0.06, 0x3a2c22); }); bx(w - 0.2, 0.3, 0.05, x, 0.2, z - 0.1, 0x3a2c22); };
  P.lectern = function (x, z) { bx(0.5, 1.05, 0.4, x, 0.525, z, 0x4a3626); bx(0.62, 0.05, 0.5, x, 1.09, z, WOOD); bx(0.4, 0.03, 0.3, x, 1.13, z, CREAM); };
  P.candle = function (x, z) { cy(0.11, 0.03, x, 0.015, z, BRASS); cy(0.018, 1.2, x, 0.6, z, BRASS); cy(0.07, 0.02, x, 1.21, z, BRASS); cy(0.03, 0.22, x, 1.33, z, CREAM); halo(x, 1.5, z, 0.34, 0xffb060); };

  // ---------- a trade's own room (a street's own look; template.html picks the trade off the row's own words) ----------
  // The room keeps its counter, its till and the places people stand. What changes is what stands down the window
  // wall (x = -HW) and across the far end (z = -LEN), where the general room has waiting chairs and a sofa: both
  // strips are clear of every standing place. Furniture only: a chair is empty until someone's own line fills it.
  P.trade = function (kind, HW, LEN, hue, seatC) {
    var W = -HW, N = -LEN, PI = Math.PI, CX = -0.6, i, x, z, WH = 0x8f9694, PAPER = 0xb5af9f, MET = 0x5a5e66, GLASS = 0x34474f; // the lamps are strong: a trade's whites and steels are mid greys, or they burn out
    // // CX: the clear lane down the middle (a bar's tall tables stand in it)
    function waitRow(n) { for (var c = 0; c < Math.min(n, Math.floor((LEN - 3.4) / 0.8)); c++) P.chair(-4.6, -2.0 - c * 0.8, 1.5 * PI, 0x3a2c22, seatC); }
    function legs(x0, z0, w, d, h, c) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { bx(0.05, h, 0.05, x0 + q[0] * (w / 2 - 0.05), h / 2, z0 + q[1] * (d / 2 - 0.05), c || DARK); }); }
    function underName(x0) { return x0 > -2.6 && x0 < 1.4; } // the name board hangs on the far wall, from 1.6 up
    if (kind === 'barber' || kind === 'salon') {
      // three chairs before three mirrors across the far end, a shelf of bottles under each; the pole by the counter's end
      [-1.9, 0.0, 1.9].forEach(function (x0, k) { // across the part of the far wall the doorway looks at
        bx(0.86, 0.92, 0.04, x0, 1.1, N + 0.13, 0x2a2420); bx(0.76, 0.82, 0.02, x0, 1.1, N + 0.16, GLASS); bx(0.1, 0.5, 0.01, x0 - 0.2, 1.15, N + 0.175, 0x55707c); bx(1.1, 0.04, 0.26, x0, 0.6, N + 0.25, WOOD);
        for (var q = 0; q < 5; q++) cy(0.028, 0.1 + (q % 3) * 0.03, x0 - 0.4 + q * 0.2, 0.68 + (q % 3) * 0.015, N + 0.24, hsl(hue + q * 67, 0.45, 0.42));
        var a = at(x0, N + 1.2, 0), lea = hsl(hue + 170 + k * 8, 0.42, 0.24);
        a.c(0.27, 0.04, 0, 0.02, 0, MET); a.c(0.06, 0.4, 0, 0.24, 0, MET); a.b(0.54, 0.13, 0.52, 0, 0.5, 0, lea); a.b(0.5, 0.62, 0.1, 0, 0.86, 0.25, lea); a.b(0.26, 0.15, 0.08, 0, 1.26, 0.27, lea);
        a.b(0.06, 0.05, 0.44, -0.3, 0.68, 0, MET); a.b(0.06, 0.05, 0.44, 0.3, 0.68, 0, MET); a.b(0.38, 0.03, 0.2, 0, 0.2, -0.4, MET);
      });
      if (kind === 'barber') { // the pole is a barber's: a salon has none
        cy(0.085, 0.06, 2.8, 1.05, N + 0.22, MET); cy(0.085, 0.06, 2.8, 1.87, N + 0.22, MET); cy(0.065, 0.76, 2.8, 1.46, N + 0.22, PAPER);
        for (i = 0; i < 6; i++) cy(0.068, 0.055, 2.8, 1.14 + i * 0.125, N + 0.22, i % 2 ? 0x2f4f9a : 0xb3261e);
      } else P.plant(2.75, N + 0.5, false);
      waitRow(4); P.plant(-4.55, N + 0.7, true); bx(0.5, 0.42, 0.5, -4.6, 0.21, -5.9, 0x3a2c22); bx(0.3, 0.03, 0.22, -4.6, 0.44, -5.9, PAPER);
      // down the middle: a bench to wait on and a low table of magazines
      P.bench(CX, -3.6, 1.9, PI / 2, hsl(hue + 170, 0.3, 0.26)); bx(0.6, 0.4, 0.6, CX, 0.2, -5.3, 0x3a2c22); bx(0.3, 0.02, 0.22, CX - 0.1, 0.41, -5.25, PAPER); bx(0.3, 0.02, 0.22, CX + 0.12, 0.43, -5.4, hsl(hue + 60, 0.4, 0.5));
    } else if (kind === 'laundry') {
      // machines along the far wall, a second tier clear of the name; more under the windows; the folding table down the middle
      var machine = function (x0, z0, yaw, y) { var a = at(x0, z0, yaw); a.b(0.68, 0.86, 0.64, 0, y, 0, WH); a.b(0.46, 0.46, 0.02, 0, y - 0.05, -0.325, 0x5a5e66); a.b(0.36, 0.36, 0.02, 0, y - 0.05, -0.335, 0x1f2a33); a.b(0.62, 0.08, 0.02, 0, y + 0.36, -0.325, 0x3c3f46); a.g(0.06, 0.03, 0.01, 0.2, y + 0.36, -0.34, 0x7fd08a); };
      for (x = -4.7; x < 2.7; x += 0.74) { machine(x, N + 0.42, PI, 0.43); if (!underName(x)) machine(x, N + 0.42, PI, 1.31); }
      for (z = -2.0; z > N + 1.4; z -= 0.74) machine(W + 0.42, z, 1.5 * PI, 0.43);
      bx(0.9, 0.05, 2.6, CX, 0.88, -4.3, 0x8a877c); legs(CX, -4.3, 0.9, 2.6, 0.86, MET);
      for (i = 0; i < 5; i++) { var fh = 0.05 + Math.floor(R() * 4) * 0.045; bx(0.34, fh, 0.26, CX + (i % 2 ? 0.2 : -0.2), 0.905 + fh / 2, -3.3 - i * 0.42, hsl(R() * 360, 0.35, 0.55)); }
      bx(0.5, 0.26, 0.38, CX, 1.035, -5.35, PAPER); for (i = 0; i < 4; i++) ball(0.11, CX - 0.12 + (i % 2) * 0.24, 1.2, -5.43 + Math.floor(i / 2) * 0.16, hsl(R() * 360, 0.4, 0.5));
      bx(0.5, 0.3, 0.38, CX, 0.15, -6.1, 0x2f5d8a);
    } else if (kind === 'school' || kind === 'music') {
      var mus = kind === 'music', seat = function (x0, z0) { P.chair(x0, z0, 0, 0x3a2c22, seatC); };
      if (mus) { // a piano by the far wall, guitars on it, chairs and music stands down the middle
        bx(1.5, 1.15, 0.55, 1.75, 0.575, N + 0.42, 0x17130f); bx(1.5, 0.06, 0.3, 1.75, 0.72, N + 0.82, 0x17130f); bx(1.34, 0.025, 0.2, 1.75, 0.765, N + 0.84, PAPER);
        for (i = 0; i < 11; i++) if (i % 7 !== 2 && i % 7 !== 6) bx(0.05, 0.03, 0.12, 1.15 + i * 0.12, 0.785, N + 0.8, 0x111111);
        P.bench(1.75, N + 1.4, 0.9, 0, 0x17130f);
        [-1.9, -1.1, -0.3].forEach(function (x0, k) { var c = hsl(28 + k * 9, 0.55, 0.22 + k * 0.04); bx(0.36, 0.42, 0.09, x0, 0.4, N + 0.2, c); bx(0.27, 0.22, 0.09, x0, 0.71, N + 0.2, c); bx(0.1, 0.1, 0.02, x0, 0.45, N + 0.25, 0x17130f); bx(0.05, 0.6, 0.04, x0, 1.11, N + 0.2, 0x3a2c22); bx(0.08, 0.16, 0.04, x0, 1.47, N + 0.2, 0x17130f); bx(0.3, 0.03, 0.3, x0, 0.16, N + 0.24, DARK); });
        for (z = -3.4; z > N + 2.6; z -= 1.4) [-0.45, 0.45].forEach(function (dx) { seat(CX + dx, z); cy(0.14, 0.02, CX + dx, 0.01, z - 0.6, DARK); cy(0.012, 1.05, CX + dx, 0.53, z - 0.6, DARK); bx(0.38, 0.27, 0.02, CX + dx, 1.16, z - 0.6, DARK); bx(0.3, 0.2, 0.01, CX + dx, 1.16, z - 0.585, PAPER); });
        waitRow(3);
      } else { // a board on the far wall, a row of desks before it, more in pairs down the middle; low shelves of books under the windows
        var desk = function (x0, z0) { bx(0.72, 0.04, 0.46, x0, 0.68, z0, 0xb89468); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { bx(0.03, 0.66, 0.03, x0 + q[0] * 0.32, 0.33, z0 + q[1] * 0.19, MET); }); bx(0.2, 0.03, 0.26, x0 - 0.14, 0.715, z0, hsl(R() * 360, 0.4, 0.45)); cy(0.035, 0.09, x0 + 0.24, 0.745, z0 - 0.1, hsl(R() * 360, 0.4, 0.5)); seat(x0, z0 + 0.5); };
        P.board(2.1, 1.7, N + 0.14, 1.5, 1.15, 'white'); bx(1.4, 0.04, 0.08, 2.1, 1.08, N + 0.18, MET);
        [-3.5, -2.5, -1.5, -0.5, 0.5].forEach(function (x0) { desk(x0, N + 1.05); });
        for (z = -3.2; z > N + 2.7; z -= 1.3) { desk(CX - 0.42, z); desk(CX + 0.42, z); }
        for (z = -2.9, i = 0; z > N + 1.6; z -= 2.6, i++) { P.bookcase(W + 0.32, z, 1.5 * PI, 1.5, 0.95); if (!i) { cy(0.07, 0.04, W + 0.34, 0.99, z, 0x3a2c22); cy(0.012, 0.16, W + 0.34, 1.08, z, BRASS); ball(0.16, W + 0.34, 1.26, z, 0x3d6f9a); } }
      }
    } else if (kind === 'nursery') {
      // a big rug with low tables and small stools on it, blocks in a heap, cubbies under the windows and along the far wall
      P.rug(CX, -4.4, 2.3, 3.6, hue + 200); var TOY = [0, 45, 130, 210, 300];
      [-3.5, -5.3].forEach(function (z0, k) { cy(0.42, 0.04, CX, 0.46, z0, hsl(TOY[k + 1], 0.45, 0.4)); cy(0.05, 0.44, CX, 0.22, z0, MET); [[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]].forEach(function (q, j) { bx(0.26, 0.26, 0.26, CX + q[0], 0.13, z0 + q[1], hsl(TOY[(j + k) % 5], 0.5, 0.4)); }); bx(0.2, 0.02, 0.26, CX - 0.1, 0.49, z0, PAPER); cy(0.04, 0.08, CX + 0.2, 0.52, z0 + 0.1, hsl(TOY[k + 2], 0.5, 0.45)); });
      for (i = 0; i < 9; i++) bx(0.16, 0.16, 0.16, 1.5 + (i % 3) * 0.19 + (i > 5 ? 0.1 : 0), 0.08 + Math.floor(i / 3) * 0.16, N + 0.9 + (i % 2) * 0.1, hsl(TOY[i % 5], 0.55, 0.42), i * 0.4);
      ball(0.16, 2.3, 0.16, N + 1.2, hsl(TOY[0], 0.55, 0.45)); ball(0.12, 1.2, 0.12, N + 1.4, hsl(TOY[3], 0.55, 0.45));
      for (x = -2.2; x < 1.0; x += 0.8) { bx(0.74, 0.9, 0.34, x, 0.45, N + 0.3, 0x6b4a30); bx(0.66, 0.36, 0.02, x, 0.66, N + 0.48, hsl(TOY[Math.round(x * 2 + 9) % 5], 0.45, 0.36)); bx(0.66, 0.36, 0.02, x, 0.24, N + 0.48, hsl(TOY[Math.round(x * 2 + 11) % 5], 0.45, 0.36)); }
      for (z = -2.9; z > N + 1.6; z -= 2.6) P.bookcase(W + 0.32, z, 1.5 * PI, 1.5, 0.95);
    } else if (kind === 'gallery') {
      // pictures round the walls, lit; plinths down the middle with a piece on each; a bench to look from
      P.picture('N', -3.85, 1.75, N + 0.12, 1.8, 1.25, hue + 40); P.picture('N', 2.05, 1.65, N + 0.12, 1.1, 1.4, hue + 200); P.picture('N', -1.6, 0.95, N + 0.12, 0.7, 0.9, hue + 110); P.picture('N', 0.4, 0.95, N + 0.12, 0.9, 0.9, hue + 280);
      [-3.85, 2.05].forEach(function (x0) { bx(0.1, 0.1, 0.16, x0, 3.2, N + 0.9, DARK); lit(0.07, 0.03, 0.07, x0, 3.14, N + 0.86, 0xfff0d0); halo(x0, 3.1, N + 0.86, 0.5); });
      for (z = -2.9; z > N + 1; z -= 2.6) P.picture('W', W + 0.12, 1.0, z, 0.7, 0.6, hue + z * 37);
      for (z = -3.3, i = 0; z > N + 2.3; z -= 1.9, i++) {
        bx(0.55, 1.0, 0.55, CX, 0.5, z, 0x9a968c); var c1 = hsl(hue + 150 + i * 80, 0.6, 0.45), c2 = hsl(hue + 30 + i * 80, 0.55, 0.5);
        if (i % 3 === 0) { ball(0.2, CX, 1.3, z, c1, 1.5); ball(0.1, CX + 0.08, 1.68, z, c2); }
        else if (i % 3 === 1) { bx(0.3, 0.3, 0.3, CX, 1.15, z, c1, 0.5); bx(0.22, 0.22, 0.22, CX, 1.41, z, c2, 1.1); bx(0.14, 0.14, 0.14, CX, 1.59, z, c1, 0.2); }
        else { cy(0.05, 0.7, CX, 1.35, z, c2); ball(0.15, CX, 1.78, z, c1); cy(0.16, 0.04, CX, 1.02, z, DARK); }
      }
      P.bench(-3.85, N + 1.35, 1.8, 0, 0x2a2420); cy(0.32, 0.1, 1.7, 0.05, N + 1.1, DARK); ball(0.36, 1.7, 0.5, N + 1.1, hsl(hue + 200, 0.5, 0.4), 1.2); ball(0.2, 1.82, 1.02, N + 1.1, hsl(hue + 20, 0.6, 0.5));
    } else if (kind === 'climb') {
      // the far wall is the climbing wall: panels, holds all over it, mats at its foot; a boulder block down the middle
      bx(2.5, 3.3, 0.14, -3.8, 1.65, N + 0.17, 0x3b4046); bx(1.5, 3.3, 0.14, 1.95, 1.65, N + 0.17, 0x41464c); bx(3.6, 1.5, 0.14, -0.6, 0.75, N + 0.17, 0x464b52);
      var HC = [0, 45, 130, 210, 300];
      for (i = 0; i < 90; i++) { x = -4.95 + R() * 7.55; var hy = 0.25 + R() * 2.95; if (underName(x) && hy > 1.45) continue; ball(0.05 + R() * 0.05, x, hy, N + 0.26, hsl(HC[i % 5], 0.7, 0.5), 0.8); }
      bx(7.7, 0.26, 1.45, -1.25, 0.13, N + 0.98, 0x2f5d8a);
      bx(1.1, 1.9, 1.4, CX, 0.95, -4.6, 0x4a4f55); bx(0.8, 0.5, 1.0, CX, 2.1, -4.6, 0x3f444a); bx(1.9, 0.12, 2.4, CX, 0.06, -4.6, 0xc9552a);
      for (i = 0; i < 26; i++) { var sd = i % 3, hz = -5.2 + R() * 1.2, hy2 = 0.3 + R() * 1.5; if (sd === 0) ball(0.06 + R() * 0.04, CX + 0.57, hy2, hz, hsl(HC[i % 5], 0.7, 0.5), 0.8); else if (sd === 1) ball(0.06 + R() * 0.04, CX - 0.57, hy2, hz, hsl(HC[i % 5], 0.7, 0.5), 0.8); else ball(0.06 + R() * 0.04, CX - 0.45 + R() * 0.9, hy2, -3.88, hsl(HC[i % 5], 0.7, 0.5), 0.8); }
      P.bench(-4.7, -3.2, 2.4, PI / 2); cy(0.16, 0.3, -4.6, 0.15, -5.0, 0x2c2a30); cy(0.14, 0.02, -4.6, 0.31, -5.0, PAPER); P.cooler(-4.7, -6.0);
    } else if (kind === 'gym') {
      // a mirror and a rack of dumbbells on the far wall, plates on a tree, big balls under the name; two benches with their bars down the middle
      bx(2.6, 1.8, 0.04, -3.75, 1.55, N + 0.13, 0x2a2420); bx(2.5, 1.7, 0.02, -3.75, 1.55, N + 0.16, GLASS);
      [0.42, 0.82].forEach(function (sy, k) { bx(2.4, 0.05, 0.42, -0.6, sy, N + 0.42, DARK); for (var d = 0; d < 6; d++) { var r2 = 0.06 + (k ? d : d + 6) * 0.005, dx2 = -1.6 + d * 0.4; ball(r2, dx2, sy + 0.03 + r2, N + 0.32, 0x17181b); ball(r2, dx2, sy + 0.03 + r2, N + 0.54, 0x17181b); bx(0.03, 0.03, 0.2, dx2, sy + 0.03 + r2, N + 0.43, 0x7c8086); } });
      bx(0.06, 0.9, 0.06, -1.78, 0.45, N + 0.42, MET); bx(0.06, 0.9, 0.06, 0.58, 0.45, N + 0.42, MET);
      cy(0.03, 1.0, 2.3, 0.5, N + 0.5, MET); for (i = 0; i < 6; i++) cy(0.22 - i * 0.015, 0.05, 2.3, 0.1 + i * 0.06, N + 0.5, i % 2 ? 0x8a2f2f : 0x17181b);
      [-3.2, -2.45, 1.35].forEach(function (x0, k) { ball(0.3 - k * 0.02, x0, 0.3 - k * 0.02, N + 0.55, hsl(hue + 120 + k * 90, 0.5, 0.45)); });
      [-3.5, -5.9].forEach(function (z0) { if (z0 < N + 2.6) return;
        bx(0.32, 0.1, 1.2, CX, 0.46, z0, 0x1f2a33); bx(0.26, 0.4, 0.06, CX, 0.2, z0 - 0.45, MET); bx(0.26, 0.4, 0.06, CX, 0.2, z0 + 0.45, MET);
        [-0.5, 0.5].forEach(function (dx) { bx(0.05, 1.12, 0.05, CX + dx, 0.56, z0 - 0.5, MET); bx(0.05, 0.42, 0.42, CX + dx * 1.46, 1.1, z0 - 0.5, 0x17181b); bx(0.04, 0.3, 0.3, CX + dx * 1.58, 1.1, z0 - 0.5, 0x8a2f2f); });
        bx(1.7, 0.035, 0.035, CX, 1.1, z0 - 0.5, 0x7c8086); });
      bx(0.75, 0.03, 1.8, CX, 0.015, -4.7, hsl(hue + 200, 0.35, 0.35));
      P.bench(-4.7, -3.0, 2.2, PI / 2); P.cooler(-4.7, -1.5); for (i = 0; i < 4; i++) { ball(0.11 + i * 0.012, -4.7, 0.11 + i * 0.012, -4.9 - i * 0.42, 0x17181b); bx(0.14, 0.03, 0.03, -4.7, 0.27 + i * 0.024, -4.9 - i * 0.42, 0x17181b); }
    } else if (kind === 'garage') {
      // a car up on the lift down the middle; a bench and its tool board, a tool chest, drums and tyres across the far end
      var car = hsl(hue + 180, 0.5, 0.24), cz0 = Math.max(-4.9, N + 4.5), tyre = function (x0, z0, n) { for (var t = 0; t < n; t++) { cy(0.33, 0.2, x0, 0.1 + t * 0.21, z0, 0x17181b); } cy(0.17, 0.02, x0, n * 0.21, z0, 0x5a5e66); };
      [-0.95, 0.95].forEach(function (dx) { bx(0.14, 2.4, 0.16, CX + dx, 1.2, cz0, 0x2f5d8a); bx(0.4, 0.04, 0.5, CX + dx, 0.02, cz0, 0x2f5d8a); });
      bx(1.9, 0.06, 0.1, CX, 1.02, cz0 - 0.9, DARK); bx(1.9, 0.06, 0.1, CX, 1.02, cz0 + 0.9, DARK);
      bx(1.5, 0.46, 3.5, CX, 1.36, cz0, car); bx(1.34, 0.42, 1.7, CX, 1.79, cz0 - 0.25, 0x1f2a33); bx(1.38, 0.05, 1.5, CX, 2.02, cz0 - 0.25, car); bx(1.4, 0.1, 0.1, CX, 1.2, cz0 + 1.76, 0x5a5e66); bx(1.4, 0.1, 0.1, CX, 1.2, cz0 - 1.76, 0x5a5e66);
      [[-1, 1.15], [1, 1.15], [-1, -1.15], [1, -1.15]].forEach(function (q) { bx(0.2, 0.58, 0.58, CX + q[0] * 0.7, 1.12, cz0 + q[1], 0x17181b); bx(0.22, 0.26, 0.26, CX + q[0] * 0.7, 1.12, cz0 + q[1], 0x6c7178); });
      lit(0.26, 0.1, 0.02, CX - 0.5, 1.42, cz0 + 1.76, 0xfff0c0); lit(0.26, 0.1, 0.02, CX + 0.5, 1.42, cz0 + 1.76, 0xfff0c0);
      bx(2.2, 0.06, 0.7, -3.75, 0.9, N + 0.47, WOOD); legs(-3.75, N + 0.47, 2.2, 0.7, 0.88, 0x3c3f46); bx(2.1, 0.03, 0.6, -3.75, 0.3, N + 0.47, 0x3c3f46); bx(0.2, 0.18, 0.16, -4.5, 1.02, N + 0.5, MET);
      bx(2.2, 1.0, 0.03, -3.75, 1.75, N + 0.13, 0x8a6f4a); for (i = 0; i < 9; i++) bx(0.04 + (i % 3) * 0.03, 0.22 + (i % 4) * 0.08, 0.02, -4.65 + i * 0.22, 1.75 + (i % 2 ? 0.12 : -0.1), N + 0.15, i % 3 ? 0x2c2a30 : 0x8a2f2f);
      bx(0.9, 1.0, 0.5, 1.95, 0.5, N + 0.4, 0xb3261e); for (i = 0; i < 5; i++) bx(0.84, 0.02, 0.02, 1.95, 0.2 + i * 0.18, N + 0.66, 0x25222c); bx(0.94, 0.05, 0.54, 1.95, 1.02, N + 0.4, 0x25222c);
      cy(0.29, 0.88, -2.1, 0.44, N + 0.45, 0x2f5d8a); cy(0.29, 0.88, -1.45, 0.44, N + 0.45, 0xb3261e); cy(0.3, 0.03, -2.1, 0.6, N + 0.45, 0x1f3f5e);
      tyre(-0.5, N + 0.5, 4); tyre(0.25, N + 0.5, 3); tyre(1.0, N + 0.5, 5); tyre(-4.7, -2.3, 4); tyre(-4.7, -3.1, 2); bx(0.5, 0.16, 0.9, -4.6, 0.08, -4.6, 0xb3261e); bx(0.04, 0.5, 0.04, -4.6, 0.36, -4.2, 0x25222c);
    } else if (kind === 'rowing') {
      // the club's lounge at the far end, as the general room has it; oars on the far wall, a shell hung from the beams, two rowing machines down the middle
      P.rug(-2.0, N + 1.9, 4.6, 3.2, 355); P.corner(-2.6, N + 0.75, hsl(hue + 150, 0.25, 0.3)); P.floorLamp(-4.5, N + 0.7);
      [-4.9, -4.55, -4.2, 1.6, 1.95, 2.3, 2.65].forEach(function (x0, k) { bx(0.04, 2.4, 0.04, x0, 1.3, N + 0.13, 0x6b4a30); bx(0.17, 0.52, 0.03, x0, 2.74, N + 0.14, hsl(hue + 180, 0.55, 0.28)); bx(0.17, 0.1, 0.035, x0, 2.9, N + 0.14, PAPER); });
      var sl = LEN - 3.2, sz = -1.4 - sl / 2;
      bx(0.32, 0.18, sl, 1.3, 2.98, sz, 0x6b4526); bx(0.33, 0.05, sl * 0.9, 1.3, 3.06, sz, 0x3a2416); bx(0.2, 0.13, 0.7, 1.3, 2.98, sz - sl / 2 - 0.35, 0x6b4526); bx(0.2, 0.13, 0.7, 1.3, 2.98, sz + sl / 2 + 0.35, 0x6b4526);
      [-1, 1].forEach(function (k) { bx(1.3, 0.02, 0.04, 1.3, 3.08, sz + k * sl * 0.2, MET); bx(0.02, 0.3, 0.02, 1.3, 3.2, sz + k * sl * 0.35, DARK); });
      [-3.4, -5.9].forEach(function (z0) { if (z0 < N + 3.6) return;
        bx(0.1, 0.07, 2.1, CX, 0.3, z0, MET); bx(0.4, 0.28, 0.06, CX, 0.14, z0 + 1.0, DARK); bx(0.4, 0.28, 0.06, CX, 0.14, z0 - 0.9, DARK); bx(0.3, 0.06, 0.26, CX, 0.39, z0 + 0.45, DARK);
        bx(0.14, 0.62, 0.62, CX, 0.52, z0 - 0.95, 0x2c2a30); bx(0.16, 0.36, 0.36, CX, 0.52, z0 - 0.95, 0x5a5e66); bx(0.03, 0.55, 0.03, CX, 0.9, z0 - 0.6, DARK); lit(0.2, 0.14, 0.02, CX, 1.18, z0 - 0.58, 0x86b7d6); bx(0.42, 0.03, 0.03, CX, 0.62, z0 - 0.45, 0x17181b); bx(0.34, 0.22, 0.03, CX, 0.42, z0 - 0.35, 0x3c3f46); });
      waitRow(3);
    } else if (kind === 'kayak') {
      // kayaks on end against the far wall, paddles racked under the name, more boats on a rack down the middle, vests under the windows
      [-4.75, -4.1, -3.45, -2.8, 1.7, 2.35].forEach(function (x0, k) { ball(0.27, x0, 1.3, N + 0.36, hsl(k * 67 + 10, 0.65, 0.46), 4.6); bx(0.22, 0.5, 0.03, x0, 1.3, N + 0.62, 0x17181b); });
      for (i = 0; i < 4; i++) { var py = 0.55 + i * 0.28, pc = hsl(i * 90 + 30, 0.6, 0.5); bx(2.1, 0.03, 0.03, -0.6, py, N + 0.14, 0x25222c); bx(0.38, 0.15, 0.02, -1.75, py, N + 0.14, pc); bx(0.38, 0.15, 0.02, 0.55, py, N + 0.14, pc); }
      var kz = Math.max(-4.8, N + 4.4);
      [[-0.4, -1.5], [0.4, -1.5], [-0.4, 1.5], [0.4, 1.5]].forEach(function (q) { bx(0.06, 1.55, 0.06, CX + q[0], 0.775, kz + q[1], MET); });
      [0.5, 1.15].forEach(function (ky, k) { [-1.5, 1.5].forEach(function (dz) { bx(0.9, 0.05, 0.06, CX, ky - 0.16, kz + dz, MET); }); var kc = hsl(k ? 200 : 20, 0.65, 0.46);
        bx(0.52, 0.26, 3.0, CX, ky, kz, kc); bx(0.36, 0.2, 0.5, CX, ky, kz - 1.75, kc); bx(0.36, 0.2, 0.5, CX, ky, kz + 1.75, kc); bx(0.18, 0.14, 0.36, CX, ky, kz - 2.15, kc); bx(0.18, 0.14, 0.36, CX, ky, kz + 2.15, kc); bx(0.34, 0.02, 0.8, CX, ky + 0.135, kz, 0x17181b); });
      bx(0.03, 0.03, 3.2, W + 0.26, 1.02, -3.6, MET); for (i = 0; i < 6; i++) { bx(0.16, 0.5, 0.38, W + 0.3, 0.75, -2.2 - i * 0.55, i % 3 ? 0xe8601c : 0xe9c21c); bx(0.17, 0.05, 0.39, W + 0.3, 0.75, -2.2 - i * 0.55, 0x25222c); }
      P.bench(-4.6, -6.4, 1.6, PI / 2);
    } else if (kind === 'print') {
      // the press down the middle, paper at both ends of it; rolls and pallets of paper across the far end, proofs on the wall, flat files under the windows
      var pz = Math.max(-4.4, N + 4.4), INK = [0x1f9ad6, 0xd61f8a, 0xe9c21c, 0x17181b];
      bx(1.1, 1.15, 2.6, CX, 0.575, pz, 0x3c4a52); bx(0.9, 0.42, 1.0, CX, 1.36, pz - 0.5, 0x2c343a); bx(0.9, 0.12, 0.12, CX, 1.22, pz + 0.3, MET); bx(0.9, 0.12, 0.12, CX, 1.22, pz + 0.6, MET);
      bx(0.9, 0.04, 0.8, CX, 0.98, pz + 1.7, 0x7c8086); legs(CX, pz + 1.7, 0.9, 0.8, 0.96, MET); bx(0.6, 0.14, 0.45, CX, 1.07, pz + 1.7, PAPER);
      bx(0.9, 0.04, 0.8, CX, 0.7, pz - 1.7, 0x7c8086); legs(CX, pz - 1.7, 0.9, 0.8, 0.68, MET); bx(0.6, 0.22, 0.45, CX, 0.83, pz - 1.7, PAPER);
      lit(0.02, 0.18, 0.3, CX + 0.56, 1.0, pz + 0.9, 0x86b7d6); INK.forEach(function (c, k) { bx(0.02, 0.14, 0.14, CX + 0.56, 0.62, pz + 0.3 - k * 0.22, c); bx(0.02, 0.14, 0.14, CX - 0.56, 0.62, pz + 0.3 - k * 0.22, c); });
      [-4.6, -3.85].forEach(function (x0, k) { cy(0.33, 0.8, x0, 0.4, N + 0.5, PAPER); cy(0.06, 0.82, x0, 0.41, N + 0.5, 0x6b4a30); if (!k) { cy(0.33, 0.8, x0, 1.21, N + 0.5, 0xa39d8e); cy(0.06, 0.82, x0, 1.22, N + 0.5, 0x6b4a30); } });
      [-2.75, 1.95].forEach(function (x0, k) { bx(1.0, 0.12, 0.8, x0, 0.06, N + 0.6, WOOD); bx(0.9, 0.5 + k * 0.3, 0.7, x0, 0.37 + k * 0.15, N + 0.6, PAPER); bx(0.92, 0.03, 0.72, x0, 0.4 + k * 0.1, N + 0.6, 0x8a877c); });
      [-1.7, -0.6, 0.5].forEach(function (x0, k) { P.picture('N', x0, 0.95, N + 0.12, 0.7, 0.9, hue + k * 110); });
      bx(1.0, 0.9, 0.7, -4.55, 0.45, -2.6, 0x4a4d54); for (i = 0; i < 5; i++) bx(0.02, 0.02, 0.6, -4.04, 0.15 + i * 0.16, -2.6, 0x25222c); bx(1.1, 0.05, 0.9, -4.5, 0.9, -4.6, 0x8a877c); legs(-4.5, -4.6, 1.1, 0.9, 0.88, MET); bx(0.7, 0.02, 0.5, -4.5, 0.935, -4.6, PAPER); bx(0.04, 0.06, 0.8, -4.1, 0.96, -4.6, 0x8a2f2f);
    }
  };

  // ---------- outdoors ----------
  P.floodlight = function (x, z) { cy(0.09, 8, x, 4, z, 0x3c3f46); bx(1.5, 0.5, 0.2, x, 8.1, z, 0x2c2a30); for (var i = 0; i < 3; i++) lit(0.36, 0.34, 0.04, x - 0.5 + i * 0.5, 8.1, z + (z < -6 ? 0.12 : -0.12), 0xbdb49a); halo(x, 8.1, z, 3.2, 0xffe9c0); };
  P.tree = function (x, z, k) { cy(0.14 * k, 2.0 * k, x, 1.0 * k, z, 0x2a1f18); ball(1.25 * k, x, 2.9 * k, z, hsl(110 + R() * 25, 0.3, 0.12 + R() * 0.05), 1.15); ball(0.9 * k, x + 0.6 * k, 2.3 * k, z + 0.3 * k, hsl(110 + R() * 25, 0.3, 0.1 + R() * 0.05)); };
  P.bleachers = function (x, z, len, yaw) { var a = at(x, z, yaw); for (var i = 0; i < 3; i++) { a.b(len, 0.06, 0.34, 0, 0.42 + i * 0.36, i * 0.42, 0x9ea3a8); a.b(len, 0.04, 0.22, 0, 0.14 + i * 0.36, i * 0.42 - 0.3, 0x6c7178); } for (var s = -1; s <= 1; s++) { a.b(0.06, 1.2, 0.06, s * (len / 2 - 0.1), 0.6, 0.95, 0x3c3f46); a.b(0.06, 0.06, 1.3, s * (len / 2 - 0.1), 0.2, 0.4, 0x3c3f46); } };
  P.dugout = function (x, z, len, yaw) { var a = at(x, z, yaw); a.b(len, 0.06, 0.4, 0, 0.44, 0, WOOD); a.b(len, 0.4, 0.05, 0, 0.7, 0.24, WOOD); [-1, 0, 1].forEach(function (s) { a.b(0.07, 2.1, 0.07, s * (len / 2 - 0.1), 1.05, 0.34, 0x3c3f46); }); a.b(len + 0.3, 0.06, 1.1, 0, 2.12, 0, 0x2c4a3a); a.c(0.17, 0.4, len / 2 + 0.5, 0.75, 0, 0xd9742a); a.b(0.4, 0.55, 0.4, len / 2 + 0.5, 0.275, 0, 0x6c7178); a.b(0.7, 0.26, 0.32, -len / 2 + 0.6, 0.13, -0.5, 0x2a3a5a); };

  P.flush = function () {
    function inst(geo, mat, list) {
      if (!list.length) return; var m = new T.InstancedMesh(geo, mat, list.length), O = new T.Object3D();
      list.forEach(function (q, i) { O.position.set(q[0], Y0 + q[1], q[2]); O.scale.set(q[3], q[4], q[5]); O.rotation.set(0, q[6], 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, col.setHex(q[7])); });
      m.frustumCulled = false; root.add(m);
    }
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), B);
    inst(new T.CylinderGeometry(0.5, 0.5, 1, 14), new T.MeshLambertMaterial({ color: 0xffffff }), C);
    inst(new T.SphereGeometry(0.5, 12, 9), new T.MeshLambertMaterial({ color: 0xffffff }), S);
    inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff }), G);
    return { boxes: B.length, cylinders: C.length, balls: S.length, lit: G.length };
  };
  return P;
};
LIFE.rooms.TRADES = { barber: 1, salon: 1, laundry: 1, school: 1, nursery: 1, music: 1, gallery: 1, climb: 1, gym: 1, garage: 1, rowing: 1, kayak: 1, print: 1 }; // the trades P.trade can furnish
