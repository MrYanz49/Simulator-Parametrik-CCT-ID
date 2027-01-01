// Mesin hitung (tanpa DOM). Dipakai halaman DAN worker.js
const f = Math.fround, D = Math.PI / 180, BIG = 100000, SEL = '@e[type=armor_stand,name=parametric]';
var TAIL = '';
  // bidang: PL[0] memetakan (x,y) ke titik mendatar, PL[1] cermin akhir, PL[2] membaca hasil (kanan, atas)
  const PL = {
    XZ: [(x, y) => [x, -y], null, (a, b, c) => [a, -c], ['X', 'Z', -1]],
    XY: [(x, y) => [-x, y], 'rotated 0 -45', (a, b, c) => [a, b], ['X', 'Y', 1]],
    ZY: [(x, y) => [y, -x], 'rotated -90 -45', (a, b, c) => [c, b], ['Z', 'Y', 1]]
  };
  const NAMES = ['floor', 'asin', 'acos', 'atan', 'sqrt', 'sign', 'abs', 'exp', 'log', 'sin', 'cos', 'tan', 'min', 'max', 'pi', 't'];
  // jalur dari gambar: {S: 720 titik, sumbu: 0|1, c: pusat}
  function jalur({S, sumbu, c}) {
    return t => {const u = ((t / (2 * Math.PI)) % 1 + 1) % 1 * 720, i = Math.floor(u) % 720, r = u - Math.floor(u), v = S[i][sumbu] + (S[(i + 1) % 720][sumbu] - S[i][sumbu]) * r; return sumbu ? c - v : v - c};
  }
  function parse(s) {
    if (typeof s !== 'string') {if (!('neg' in s)) return jalur(s); const g = parse(s.neg); return t => -g(t)}
    if (!s.trim()) throw 'Rumus x(t) masih kosong.';
    const tok = [], re = new RegExp('\\s*(\\d+\\.?\\d*|\\.\\d+|' + NAMES.join('|') + '|[-+*/^(),])', 'iy'), src = s.trim();
    while (re.lastIndex < src.length) {const m = re.exec(src); if (!m) throw 'Ada tulisan yang tidak dikenal di rumus.'; tok.push(m[1].toLowerCase())}
    let js = '', prev = '';
    for (const k of tok) {
      const num = /^[\d.]/.test(k), val = k === 't' || k === 'pi', fn = NAMES.includes(k) && !val;
      const ended = /^[\d.]|^(t|pi|\))$/.test(prev), begins = num || val || fn || k === '(';
      if (NAMES.includes(prev) && prev !== 't' && prev !== 'pi' && k !== '(') throw prev + ' harus diikuti kurung.';
      if (ended && begins) {if (num && /^[\d.]/.test(prev)) throw 'Perkalian antar angka wajib pakai *.'; js += '*'}
      js += k === '^' ? '**' : ' ' + k; prev = k;
    }
    const g = Function('t', 'const{sin,cos,tan,asin,acos,atan,abs,sqrt,exp,log,sign,floor,min,max,PI:pi}=Math;return ' + js);
    return t => {const v = g(t); if (!Number.isFinite(v)) throw 'Rumus menghasilkan nilai tak hingga atau kosong pada suatu t.'; return v};
  }
  function terms(P, n, N, min = .03) {
    const M = 720, S = []; for (let k = 0; k < M; k++)S.push(P(2 * Math.PI * n * k / M));
    const T = []; for (let m = -N; m <= N; m++) {
      let a = 0, b = 0; S.forEach(([u, v], k) => {const w = -2 * Math.PI * m * k / M; a += u * Math.cos(w) - v * Math.sin(w); b += u * Math.sin(w) + v * Math.cos(w)});
      const A = Math.hypot(a, b) / M; if (A > min) T.push([m, A, +(Math.atan2(b, a) / D - 90).toFixed(4)])
    }
    return T;
  }
  const off = v => v ? '~' + v : '~';
  // pecah command: posisi sementara dititipkan di stand itu sendiri, lalu dibaca command block berikutnya
  let CMDS = [], LIM = 5000, SETUP = '';
  // 3D: LIFT = fungsi (tanda) -> vektor ketinggian; ENT = selector entity bila bentuk 3D digambar langsung di sekitarnya
  let LIFT = null, ENT = '';
  const center = s => ENT ? s.replaceAll('facing 0 0 0', `facing entity ${ENT} feet`) : s;
  function split(segs, X, Y, Z, end) {
    if (TAIL) segs = [...segs, TAIL];
    const head = `/execute as ${SEL} positioned `, next = `${head}as @s${ENT ? '' : ` positioned ${off(-X)}${off(-Y)}${off(-Z)}`}`;
    const here = ENT ? '' : ` positioned ${off(X)}${off(Y)}${off(Z)}`, save = `${here} rotated as @s run tp @s ~~~ ~~`, last = TAIL ? ` run ${end}` : `${here} run ${end}`;
    const out = []; let cur = head + (ENT ? `as ${ENT}` : '0 0 0');
    segs.forEach(s => {if ((cur + ' ' + s).length + Math.max(save.length, last.length) > LIM) {out.push(cur + save); cur = next} cur += ' ' + s});
    out.push(cur + last); return out;
  }
  function build(T, pl, X, Y, Z, end, big = BIG, alt = false) {
    if (!T.length) throw 'Kurvanya kosong. Cek rumusnya.';
    let back = [];
    const add = ([m, A, ph]) => m ? `rotated as @s rotated ~${ph} ~ positioned ^^^${A.toFixed(4)}` : `rotated ${ph} 0 positioned ^^^${A.toFixed(4)}`;
    // alt: titik jauh bergantian di +big dan -big, supaya galat pantulan berurutan saling mengurangi
    let sg = -1; const flip = rot => {sg = alt ? -sg : 1; return `${rot} positioned ^^^${sg * big} facing 0 0 0 positioned ^^^${2 * big} ${rot} positioned ^^^${sg * big}`};
    const peel = () => {T.filter(t => t[0] === 0 || t[0] === 1).forEach(t => back.push(add(t))); T = T.filter(t => t[0] !== 0 && t[0] !== 1)};
    const mirror = st => {back.push(flip(st ? 'rotated as @s' : 'rotated 0 0')); T = T.map(([m, A, ph]) => [st ? 2 - m : -m, A, -ph]); peel()};
    const chain = terms => {
      T = terms; back = []; peel();
      while (T.some(t => t[0] > 1)) {mirror(true); if (T.length) mirror(false)}
      while (T.length) {mirror(false); if (T.length) mirror(true)}
      return back.reverse()
    };
    let segs = chain(T);
    if (LIFT) {   // ketinggian dulu (mendatar), ditegakkan cermin 45 derajat, baru x-z digambar di atasnya
      const sign = segs.filter(s => s.includes(' facing ')).length % 2 ? -1 : 1;   // tiap cermin mendatar membalik tinggi
      const up = LIFT(sign);
      if (up.length) segs = [...chain(up), flip('rotated 0 -45'), ...(ENT ? [] : ['positioned 0 ~ ~']), ...segs];
    }
    back = segs; if (PL[pl][1]) back.push(flip(PL[pl][1]));
    back = back.map(center);
    CMDS = split(back, X, Y, Z, end);
    return `/execute as ${SEL} positioned ${ENT ? `as ${ENT}` : '0 0 0'} ${back.join(' ')} ${TAIL || `positioned ${off(X)}${off(Y)}${off(Z)}`} run ${end}`;
  }
  // simulasi teks command (float32)
  function run(cmd, s) {
    const w = cmd.split(' run ')[0].replace(/(~[^ ~]*)(~[^ ~]*)(~[^ ~]*)$/, '$1 $2 $3').replace(/@e\[[^\]]*\]/g, 'S').split(' ').slice(1); let P = [0, 0, 0], y = 0, p = 0, i = 0, n = 0;
    const co = (t, k) => f(t[0] === '~' ? P[k] + (+t.slice(1) || 0) : +t + (k !== 1 && !t.includes('.') ? .5 : 0));
    while (i < w.length) {
      const c = w[i++];
      if (c === 'positioned' && w[i][0] === '^') {
        const [a, b, k] = w[i++].slice(1).split('^').map(v => +v || 0), Y = y * D, X = p * D, h = k * Math.cos(X) - b * Math.sin(X);
        P = [f(P[0] + a * Math.cos(Y) - h * Math.sin(Y)), f(P[1] + b * Math.cos(X) - k * Math.sin(X)), f(P[2] + a * Math.sin(Y) + h * Math.cos(Y))]
      }
      else if (c === 'positioned') {P = [0, 1, 2].map(k => co(w[i + k], k)); i += 3}
      else if (c === 'facing') {const d = [0, 1, 2].map(k => co(w[i + k], k) - P[k]); i += 3; y = f(Math.atan2(d[2], d[0]) / D - 90); p = f(-Math.atan2(d[1], Math.hypot(d[0], d[2])) / D)}
      else if (c === 'as') {i++}
      else if (w[i] === 'as') {y = typeof s === 'function' ? s(n++) : s; p = 0; i += 2}
      else {y = w[i][0] === '~' ? f(y + +w[i].slice(1)) : +w[i]; if (w[i + 1] !== '~') p = +w[i + 1]; i += 2}
    }
    return P;
  }
  // mode titik banyak: garis MEF sepanjang X, posisi X jadi t, kurva disusun di Z-Y lalu dicermin ke bidang pilihan
  const L = 64, B = 100000, NEST = '@e[name=nested]';
  const MANY = {ZY: [(x, y) => [x, y], []], XY: [(x, y) => [x, -y], ['rotated -45 0']], XZ: [(x, y) => [-x, y], ['rotated -45 0', 'rotated 0 -45']]};
  function buildMany(T, o, big = B, alt = false) {
    if (!T.length) throw 'Kurvanya kosong. Cek rumusnya.';
    const C = new Map(T.map(([m, A, ph]) => [m, [A * Math.cos((ph + 90) * D), A * Math.sin((ph + 90) * D)]]));
    const flip = (r, c, d) => `${r} positioned ^^^${d} ${c} positioned ^^^${2 * d} ${r} positioned ^^^${d}`, mid = 'facing ~ 0 0';
    const z = flip('rotated 0 0', mid, B), d = flip(`facing 0 ~${L} ~ rotated ~-90 ~`, mid, B), up = `${z} ${d} ${z} ${d}`, down = `${d} ${z} ${d} ${z}`;
    const out = []; for (let w = L / 2, i = 0; i < Math.log2(o.K); i++, w /= 2)out.push(`rotated as ${NEST} positioned ^^^${w}`);
    out.push('positioned ~ 0 0');
    const add = m => {const c = C.get(m); if (c) out.push(`rotated 0 0 positioned ^^${+c[1].toFixed(4)}^${+c[0].toFixed(4)}`)};
    const lo = Math.min(...C.keys()), hi = Math.max(...C.keys());
    add(hi); for (let m = hi - 1; m >= lo; m--) {out.push(up); add(m)}
    for (let i = 0; i < Math.abs(lo); i++)out.push(lo < 0 ? down : up);
    out.push('positioned 0 ~ ~');
    MANY[o.pl][1].forEach(r => out.push(flip(r, 'facing 0 0 0', BIG)));
    // atur jarak dan arah tiap pencerminan menurut urutannya (alt: bergantian +big, -big)
    let k = 0; const cermin = /positioned \^\^\^100000 (.*?) positioned \^\^\^200000 (.*?) positioned \^\^\^100000(?!\d)/g;
    out.forEach((s, i) => out[i] = s.replace(cermin, (_, a, b) => {const d = alt && k++ % 2 ? -big : big; return `positioned ^^^${d} ${a} positioned ^^^${2 * big} ${b} positioned ^^^${d}`}));
    const here = ` positioned ${off(o.X)}${off(o.Y)}${off(o.Z)}`, full = `/execute positioned 0 0 0 ${out.join(' ')}${TAIL ? ' ' + TAIL : here} run ${o.m}`;
    CMDS = [full]; SETUP = '';
    if (full.length > LIM) splitMany(out, o, here);
    return full;
  }
  // terlalu panjang: tiap titik garis jadi satu stand 'titik'. X-nya menyimpan t, Y-Z menyimpan hasil sementara.
  function splitMany(out, o, here) {
    const bits = Math.log2(o.K), who = '/execute as @e[type=armor_stand,name=titik] at @s positioned ';
    SETUP = `/execute positioned 0 0 0 ${out.slice(0, bits).join(' ')}${here} run summon armor_stand ~~~ ~~ none titik`;
    const save = `${here} run tp @s ~~~`, last = TAIL ? ` run ${o.m}` : `${here} run ${o.m}`;
    const next = `${who}${off(-o.X)}${off(-o.Y)}${off(-o.Z)}`;
    let cur = `${who}${off(-o.X)} 0 0`; CMDS = [];
    (TAIL ? [...out.slice(bits + 1), TAIL] : out.slice(bits + 1)).forEach(s => {if ((cur + ' ' + s).length + Math.max(save.length, last.length) > LIM) {CMDS.push(cur + save); cur = next} cur += ' ' + s});
    CMDS.push(cur + last);
  }
  // blok yang terisi: posisi dibulatkan ke bawah (pusat gambar ada di tengah blok)
  function cellsOf(pts, pl) {
    const s = new Map(); pts.forEach(([a, b]) => {const u = Math.floor(a + .5), v = pl === 'XZ' ? -Math.floor(.5 - b) : Math.floor(b + .5); s.set(u + ',' + v, [u, v])});
    return [...s.values()];
  }
  function buatLift(raw) {
    return (sign, two) => (two ? raw : raw.filter(t => t[0] >= 0).map(([m, A, ph]) => [m, m ? 2 * A : A, ph])).map(([m, A, ph]) => [m, A, sign < 0 ? ph + 180 : ph]);
  }
  function generate(o) {
    const x = parse(o.fx), y = parse(o.fy), hy = o.h ? parse(o.h) : null; let far = 0;
    if (hy && o.md === 'banyak') throw 'Mode titik banyak belum mendukung ketinggian y(t). Kosongkan y, atau pakai mode 1 titik dengan banyak pemutar.';
    for (let i = 0; i <= 1440; i++) {const t = 2 * Math.PI * o.n * i / 1440; far = Math.max(far, Math.hypot(x(t), y(t), hy ? hy(t) : 0))}
    if (!far) throw 'Kurvanya hanya satu titik.';
    if (o.far) far = o.far;
    const block = o.m.startsWith('setblock'); if (block) o = {...o, Y: o.Y + .5};   // tengah blok di sumbu Y juga
    const k = o.sz / far, X = t => x(t) * k, Y = t => y(t) * k, many = o.md === 'banyak', T = terms(t => (many ? MANY : PL)[o.pl][0](X(t), Y(t)), o.n, o.N, many ? .03 : .01);
    const pts = []; let err = 0;
    const H = hy ? t => hy(t) * k : null;
    // nilai nyata: tanpa entity cukup frekuensi >= 0 (sisa di X dibuang), dengan entity dipakai pasangan +-m
    let lift = null;
    if (H) {
      const raw = terms(t => [0, H(t)], o.n, o.N, .01);
      lift = buatLift(raw); lift.raw = raw;
    }
    LIFT = lift && (s => lift(s));
    if (many) {
      const bits = Math.log2(o.K);
      // coba beberapa jarak pantul pada sampel titik, pakai yang galatnya paling kecil
      let best;
      for (const [big, alt] of [[B, false], [B, true], [50000, true], [20000, true], [10000, true]]) {
        const c = buildMany(T, o, big, alt); let e = 0;
        for (let j = 0; j < o.K; j += Math.max(1, o.K >> 7)) {
          const side = i => (j >> (bits - 1 - i)) & 1 ? 1 : -1; let hx = 0; for (let i = 0, w = L / 2; i < bits; i++, w /= 2)hx -= side(i) * w;
          const P = run(c, i => side(i) > 0 ? 90 : 270), a = P[0] - o.X - .5, b = P[1] - o.Y, z = P[2] - o.Z - .5, q = o.pl === 'ZY' ? [z, b] : o.pl === 'XY' ? [a, b] : [a, -z], t = o.n * 4 * Math.atan2(L, hx);
          e = Math.max(e, Math.hypot(q[0] - X(t), q[1] - Y(t)));
        }
        if (!best || e < best.e) best = {e, big, alt};
      }
      const {big, alt} = best, cmd = buildMany(T, o, big, alt);   // build terakhir juga mengisi CMDS
      for (let j = 0; j < o.K; j++) {
        const side = i => (j >> (bits - 1 - i)) & 1 ? 1 : -1; let hx = 0; for (let i = 0, w = L / 2; i < bits; i++, w /= 2)hx -= side(i) * w;
        const P = run(cmd, i => side(i) > 0 ? 90 : 270), a = P[0] - o.X - .5, b = P[1] - o.Y, c = P[2] - o.Z - .5, q = o.pl === 'ZY' ? [c, b] : o.pl === 'XY' ? [a, b] : [a, -c], t = o.n * 4 * Math.atan2(L, hx);
        pts.push(q); err = Math.max(err, Math.hypot(q[0] - X(t), q[1] - Y(t)));
      }
      return {T, big, alt, cmd, pts, err, many, block, cells: block ? cellsOf(pts, o.pl) : []};
    }
    // coba beberapa jarak pantul, pakai yang galat simulasinya paling kecil (yang pertama = cara lama)
    let best;
    for (const [big, alt] of [[BIG, false], [BIG, true], [50000, true], [20000, true], [10000, true]]) {
      const c = build(T, o.pl, o.X, o.Y, o.Z, o.m, big, alt); let e = 0;
      for (let i = 0; i < 360; i++) {const t = o.n * i * D, P = run(c, i), q = PL[o.pl][2](P[0] - o.X - .5, P[1] - o.Y, P[2] - o.Z - .5); e = Math.max(e, Math.hypot(q[0] - X(t), q[1] - Y(t), H ? P[1] - o.Y - H(t) : 0))}
      if (!best || e < best.e) best = {e, big, alt};
    }
    const {big, alt} = best, cmd = build(T, o.pl, o.X, o.Y, o.Z, o.m, big, alt);   // build terakhir juga mengisi CMDS
    for (let i = 0; i <= 1440; i++) {const s = i / 4, t = o.n * s * D, P = run(cmd, s), q = PL[o.pl][2](P[0] - o.X - .5, P[1] - o.Y, P[2] - o.Z - .5); if (H) q.push(P[1] - o.Y); pts.push(q); err = Math.max(err, Math.hypot(q[0] - X(t), q[1] - Y(t), H ? q[2] - H(t) : 0))}
    const step = o.step || +(1.5 / Math.max(1, ...[...T, ...(lift ? lift(1) : [])].map(t => Math.abs(t[0])))).toFixed(2), tick = [];
    LIFT = null;
    if (block) for (let s = 0; s < 360; s += Math.abs(step)) {const P = run(cmd, s); tick.push(PL[o.pl][2](P[0] - o.X - .5, P[1] - o.Y, P[2] - o.Z - .5))}
    return {T, big, alt, lift: lift && lift.raw, cmd, pts, err, step, block, cells: block ? cellsOf(tick, o.pl) : []};
  }
  // vektor: [frekuensi, panjang, sudut awal], diurutkan dari yang terpanjang (frekuensi 0 paling awal)
  function vectors(o) {
    const x = parse(o.fx), y = parse(o.fy); let far = 0;
    for (let i = 0; i <= 1440; i++) {const t = 2 * Math.PI * o.n * i / 1440; far = Math.max(far, Math.hypot(x(t), y(t)))}
    const k = o.sz / (o.far || far);
    return terms(t => [x(t) * k, y(t) * k], o.n, o.N, .01).map(([m, A, ph]) => [m, A, (ph + 90) * D]).sort((a, b) => (a[0] !== 0) - (b[0] !== 0) || b[1] - a[1]);
  }
  // format LaTeX Desmos (mode derajat): V_k = [vector(pangkal,ujung), ...]
  function desmos(V, n, copies) {
    const num = v => String(+v.toFixed(3)), par = s => `\\left(${s}\\right)`, out = [];
    for (let k = 0; k < copies; k++) {
      let x = '', y = ''; const list = V.map(([m, A, al]) => {
        let deg = (al / D + 360 * k / copies) % 360; if (deg > 180) deg -= 360; if (deg <= -180) deg += 360; deg = +deg.toFixed(2);
        const t = m === 0 ? '' : n === 1 ? (m === 1 ? 'T' : m === -1 ? '-T' : m + 'T') : `\\frac{${m}T}{${n}}`, arg = t ? t + (deg ? (deg > 0 ? '+' : '') + deg : '') : String(deg);
        const from = x ? par(`${x},${y}`) : par('0,0');
        x += (x ? '+' : '') + `${num(A)}\\cos${par(arg)}`; y += (y ? '+' : '') + `${num(A)}\\sin${par(arg)}`;
        return `\\operatorname{vector}${par(from + ',' + par(`${x},${y}`))}`;
      });
      out.push(`V_{${k + 1}}=\\left[${list.join(',')}\\right]`);
      // titik ujung: X(t), Y(t), lalu (X(t),Y(t))
      const s = copies > 1 ? `_{${k + 1}}` : '', fn = v => `${v}${s}${par('t')}`;
      out.push(`${fn('X')}=${x.replace(/T/g, 't')}`, `${fn('Y')}=${y.replace(/T/g, 't')}`, par(`${fn('X')},${fn('Y')}`));
    }
    return out.join('\n');
  }
