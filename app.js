const $ = i => document.getElementById(i);
let anim = 0;
  function spin(ctx, sets, S) {
    const base = ctx.getImageData(0, 0, 800, 800), css = getComputedStyle(document.documentElement), t0 = performance.now();
    const frame = now => {
      const tau = (now - t0) / 1000 * 2 * Math.PI / 12;   // satu gambar penuh 12 detik
      ctx.putImageData(base, 0, 0); ctx.lineWidth = 2;
      for (const V of sets) {
        let x = 0, y = 0;
        for (const [m, A, al] of V) {
          const nx = x + A * Math.cos(m * tau + al), ny = y + A * Math.sin(m * tau + al);
          ctx.strokeStyle = css.getPropertyValue('--mut'); ctx.globalAlpha = .45; ctx.beginPath(); ctx.arc(400 + x * S, 400 - y * S, A * S, 0, 7); ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = css.getPropertyValue('--ac'); ctx.beginPath(); ctx.moveTo(400 + x * S, 400 - y * S); ctx.lineTo(400 + nx * S, 400 - ny * S); ctx.stroke();
          // kepala panah di ujung vektor; mengecil untuk vektor pendek
          const an = Math.atan2(-(ny - y), nx - x), hl = Math.min(18, A * S * .45), tx = 400 + nx * S, ty = 400 - ny * S;
          ctx.fillStyle = css.getPropertyValue('--ac'); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - hl * Math.cos(an - .45), ty - hl * Math.sin(an - .45)); ctx.lineTo(tx - hl * Math.cos(an + .45), ty - hl * Math.sin(an + .45)); ctx.closePath(); ctx.fill(); x = nx; y = ny
        }
        ctx.fillStyle = css.getPropertyValue('--ink'); ctx.beginPath(); ctx.arc(400 + x * S, 400 - y * S, 7, 0, 7); ctx.fill();
      }
      anim = requestAnimationFrame(frame);
    };
    anim = requestAnimationFrame(frame);
  }
  // sudut awal stand, dibawa ke rentang 0–360
  function angles() {
    const a = $('sa').value.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (!a.length || a.length > 100 || !a.every(Number.isFinite)) throw 'Sudut awal diisi 1 sampai 100 angka, dipisahkan koma.';
    return a.map(v => +(((v % 360) + 360) % 360).toFixed(2));
  }
  function grid(ctx, sz, names) {
    const css = getComputedStyle(document.documentElement), col = v => css.getPropertyValue(v), half = sz * 1.2, S = 400 / half;
    const u = [1, 2, 5, 10, 20, 25, 50].find(u => half / u <= 12) || 50;
    ctx.clearRect(0, 0, 800, 800); ctx.font = '16px system-ui'; ctx.fillStyle = col('--mut');
    for (let v = -Math.floor(half / u) * u; v <= half; v += u) {
      ctx.strokeStyle = v ? col('--ln') : col('--ink'); ctx.lineWidth = v ? 1 : 2; ctx.beginPath();
      ctx.moveTo(400 + v * S, 0); ctx.lineTo(400 + v * S, 800); ctx.moveTo(0, 400 - v * S); ctx.lineTo(800, 400 - v * S); ctx.stroke();
      if (v) {ctx.fillText(v, 400 + v * S - 8, 418); ctx.fillText(v * names[2], 406, 400 - v * S + 5)}
    }
    ctx.fillStyle = col('--ink'); ctx.beginPath(); ctx.arc(400, 400, 6, 0, 7); ctx.fill();
    const [H, V, s] = names, up = s > 0 ? '+' : '−', down = s > 0 ? '−' : '+'; ctx.font = 'bold 18px system-ui';
    ctx.fillText(H + '+', 772, 390); ctx.fillText(H + '−', 6, 390); ctx.fillText(V + up, 410, 20); ctx.fillText(V + down, 410, 792);
    return {S, pen: col('--pen')};
  }
// ===== Web Worker: hitungan berat berjalan di luar thread tampilan =====
const MEMO = new Map(), busy = document.createElement('div');
busy.textContent = 'Menghitung…'; busy.hidden = true; busy.setAttribute('role', 'status');
busy.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99;padding:8px 16px;border-radius:20px;background:var(--ink);color:var(--pn);font:600 14px system-ui;pointer-events:none';
document.body.append(busy);
let pekerja = null, dikerjakan = null, tanpaWorker = false;
function simpan(key, nilai) {MEMO.delete(key); MEMO.set(key, nilai); if (MEMO.size > 100) MEMO.delete(MEMO.keys().next().value)}
// ambil dari simpanan; kalau belum ada, lempar permintaan supaya dihitung worker
function hitung(o) {
  const key = JSON.stringify(o), r = MEMO.get(key);
  if (!r) {if (tanpaWorker) {const h = generate(o); simpan(key, h); return salin(h)} throw {perlu: o, key}}
  if (r.galat) throw r.galat;
  return salin(r);   // salinan, karena draw() mengganti r.cmd
}
function salin(r) {return {...r, lift: r.lift && buatLift(r.lift)}}
function hentikan() {if (pekerja) pekerja.terminate(); pekerja = dikerjakan = null}
function minta({perlu, key}) {
  busy.hidden = false; $('msg').textContent = 'Menghitung…';
  if (dikerjakan === key) return;
  if (dikerjakan) hentikan();   // hitungan lama sudah basi, batalkan
  const gagal = () => {hentikan(); tanpaWorker = true; draw()};
  try {pekerja = pekerja || new Worker('worker.js')} catch (e) {return void setTimeout(gagal)}
  dikerjakan = key;
  pekerja.onmessage = ({data}) => {dikerjakan = null; simpan(key, data.hasil || {galat: data.galat}); draw()};
  pekerja.onerror = gagal;   // mis. dibuka langsung dari file (file://)
  pekerja.postMessage({o: perlu, lim: LIM});
}
  function draw() {
    busy.hidden = true;
    cancelAnimationFrame(anim); $('ds').hidden = true;
    const v = i => $(i).value.trim() === '' ? NaN : +$(i).value, ctx = $('c').getContext('2d'), pl = $('pl').value, sz = v('sz');
    const g = grid(ctx, sz >= 1 && sz <= 100 ? sz : 16, ['X', 'Z', -1]);
    SHAPES = []; VEC = null; VEC3 = null; $('ep3').hidden = true; cancelAnimationFrame(loop3);
    const ent = $('cm').value === 'ent', d3 = $('vw').value === '3d';
    $('c3').hidden = !d3; $('c').hidden = d3; $('t2').setAttribute('aria-selected', !d3); $('t3').setAttribute('aria-selected', d3); $('enl').hidden = !ent; $('spl').hidden = $('sp').value === 'none';
    ['x', 'y', 'z'].forEach(k => $('v' + k).textContent = $('r' + k).value);
    $('xyz').textContent = ent ? 'Posisi mengikuti entity. Isian X Y Z berikut hanya tempat menitip posisi jika command dipecah (chunk harus termuat).' : 'Isi koordinat pusat bentuk:'; $('list').textContent = ''; ROWS = null; $('ptl').hidden = !$('m').value.startsWith('particle'); $('kl').hidden = $('md').value !== 'banyak'; $('pm').hidden = !$('kl').hidden;
    try {
      const zf = $('fz').value.trim() ? parse($('fz').value) : () => 0;
      // di dalam: fy = arah atas pada pratinjau datar (= -z), h = ketinggian
      const o = {fx: $('fx').value, fy: {neg: $('fz').value.trim() || '0'}, h: $('fy').value.trim(), n: v('n'), N: v('N'), sz, pl: 'XZ', X: v('X'), Y: v('Y'), Z: v('Z'), m: $('m').value.startsWith('particle') ? `particle ${$('pt').value} ~~~` : $('m').value, md: $('md').value, K: +$('K').value};
      $('svl').hidden = !$('ss').checked;
      if ($('ss').checked && o.md !== 'banyak') {
        o.step = +(+$('sv').value).toFixed(2);
        if (!(Math.abs(o.step) >= .01 && Math.abs(o.step) <= 45)) throw 'Kecepatan rotasi diisi 0,01 sampai 45 (minus untuk arah sebaliknya), tidak boleh 0.';
      }
      if (!(Number.isInteger(o.n) && o.n >= 1 && o.n <= 20 && Number.isInteger(o.N) && o.N >= 1 && o.N <= 100)) throw 'Putaran diisi 1–20 dan Detail 1–100.';
      if (!(sz >= 1 && sz <= 100) || ![o.X, o.Y, o.Z].every(Number.isFinite)) throw 'Ukuran diisi 1–100 dan pusat harus angka.';
      const limit = v('lim');
      if (!(limit >= 1000 && limit <= 32767)) throw 'Batas karakter diisi 1000–32767.';
      const img = $('src').value === 'gambar';
      if (img && !PARTS.length) throw 'Unggah gambar, lalu jiplak garisnya atau pakai deteksi otomatis.';
      const jobs = img ? PARTS.map(p => ({id: p.id, o: {...o, fx: p.x, fy: p.y, h: '', n: 1, far: p.far}})) : $('src').value === 'model' ? (window.MODELJOBS || []).map((p, i) => ({id: i + 1, o: {...o, fx: p.fx, fy: p.fy, h: p.h, n: 1, far: p.far, N: p.N}})) : [{id: 1, o}];
      if (!jobs.length) throw 'Pilih contoh atau unggah file .obj.';
      const multi = jobs.length > 1, rows = [];
      // daftar pilihan bagian di bawah grafik (0 = semua)
      const box = $('epp'), key = jobs.map(j => j.id).join();
      if (box.dataset.key !== key) {const old = box.value; box.textContent = ''; box.add(new Option('Semua bagian', 0)); jobs.forEach(j => box.add(new Option('Bagian ' + j.id, j.id))); box.value = jobs.some(j => String(j.id) === old) ? old : 0; box.dataset.key = key}
      $('epl').hidden = !multi || o.md === 'banyak';
      const chosen = multi && $('ep').checked && o.md !== 'banyak' ? +box.value : 0;
      let err = 0, secs = 0, blocks = 0, cells = 0;
      if (o.md === 'banyak') rows.push(['Pasang stand garis pertama (sekali)', '/summon armor_stand ~~~ 90 0 x nested', 'setup'], ['Pasang stand garis kedua (sekali)', '/summon armor_stand ~~~ 270 0 x nested', 'setup']);
      for (const job of jobs) {
        LIM = limit - (multi ? 12 : 0);   // sisakan tempat untuk nomor di belakang nama stand
        TAIL = ''; const r = hitung(job.o), tag = multi ? job.id : '', head = multi ? `Bagian ${job.id} · ` : '';
        // susun ulang command dengan ekor posisi/rotasi (pratinjau 2D tetap dari bentuk datarnya)
        ENT = r.lift && ent ? entSel() : ''; LIFT = r.lift && (s => r.lift(s, !!ENT));
        const jo = {...job.o, Y: job.o.Y + (r.block && !ent ? .5 : 0)};
        TAIL = tail(jo); r.cmd = r.many ? buildMany(r.T.slice(), jo, r.big, r.alt) : build(r.T.slice(), 'XZ', jo.X, jo.Y, jo.Z, jo.m, r.big, r.alt); TAIL = ''; LIFT = null; ENT = '';
        SHAPES.push({id: job.id, pts: r.pts, many: r.many, color: multi ? colorOf(job.id - 1) : g.pen});
        // tiap bagian memakai nama stand sendiri agar tidak saling menimpa
        const ren = s => s.replace(/name=(parametric|titik)\]/g, `name=$1${tag}]`).replace(/none (parametric|titik)$/, `none $1${tag}`);
        const chain = CMDS.map(ren), setup = SETUP && ren(SETUP), color = multi ? colorOf(job.id - 1) : g.pen;
        err = Math.max(err, r.err); cells += r.cells.length;
        ctx.globalAlpha = chosen && chosen !== job.id ? .2 : 1;   // bagian lain diredupkan
        ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath();
        if (r.block) r.cells.forEach(([u, w]) => ctx.fillRect(400 + (u - .5) * g.S + .5, 400 - (w + .5) * g.S + .5, Math.max(1, g.S - 1), Math.max(1, g.S - 1)));
        else if (r.many) r.pts.forEach(([a, b]) => {ctx.beginPath(); ctx.arc(400 + a * g.S, 400 - b * g.S, 4, 0, 7); ctx.fill()});
        else {r.pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](400 + a * g.S, 400 - b * g.S)); ctx.stroke()}
        ctx.font = 'bold 22px system-ui';

        if (r.many) {
          if (setup) {blocks += chain.length; rows.push([`${head}pasang ${o.K} stand titik (SEKALI saja)`, setup, 'setup'], ...chain.map((c, i) => [`${head}${i ? 'Chain' : 'Repeat'} ${i + 1} dari ${chain.length} (${c.length} karakter)`, c, 'run']), [`${head}hapus stand titik (sebelum memasang ulang)`, `/kill @e[type=armor_stand,name=titik${tag}]`])}
          else {blocks++; rows.push([`${head}Repeat: gambar (${r.cmd.length} karakter)`, r.cmd, 'run'])}
        } else {
          secs = Math.max(secs, Math.round(360 / Math.abs(r.step) / 20)); blocks += chain.length;
          rows.push(...angles().map((a, i, all) => [`${head}pasang stand ${i + 1} dari ${all.length} (sekali)`, `/summon armor_stand ~~~ ${a} 0 none parametric${tag}`, 'setup']),
            [`${head}Repeat: pemutar t`, ren(`/execute as ${SEL} at @s run tp @s ~~~ ~${r.step} 0`), 'run'],
            ...chain.map((c, i) => [`${head}Chain ${i + 1} dari ${chain.length}: penggambar (${c.length} karakter)`, c, 'run']));
          if (!multi) angles().forEach((a, i) => {const [x, y] = r.pts[Math.round(a * 4) % 1440]; ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ac'); ctx.beginPath(); ctx.arc(400 + x * g.S, 400 - y * g.S, 8, 0, 7); ctx.fill(); ctx.font = '16px system-ui'; ctx.fillText(i + 1, 410 + x * g.S, 390 - y * g.S)});
        }
      }
      ctx.globalAlpha = 1;
      if (ent) rows.unshift([`Pasang entity pusat (sekali)`, `/summon armor_stand ~~~ ~~ none ${entSel().slice(8, -1)}`, '']);
      if ($('sp').value !== 'none') rows.unshift(['Pasang stand pemutar bentuk (sekali)', '/summon armor_stand ~~~ ~~ none putar', 'setup'], ['Repeat: putar bentuk', `/execute as @e[name=putar] at @s run tp @s ~~~ ~${num0('sps') / 2} 0`, 'run']);
      show3d();
      // Desmos: satu bagian; vektor berputar: bagian yang diperiksa atau semuanya
      const pick = jobs.find(j => j.id === +box.value) || jobs.find(j => j.id === +$('part').value + 1) || jobs[0];
      if (o.md !== 'banyak' && !pick.o.h) {
        const V = vectors(pick.o);
        $('ds').hidden = false; $('dt').value = desmos(V, pick.o.n, Math.min(12, Math.max(1, Math.floor(+$('cp').value) || 1))); $('dn').textContent = 360 * pick.o.n;
        if ($('ep').checked) {
          const sets = multi && !+box.value ? jobs.map(j => vectors(j.o)) : [V];
          if (d3) VEC = sets; else spin(ctx, sets, g.S);
        }
      }
      if (o.md !== 'banyak' && pick.o.h) {
        $('ep3').hidden = d3;
        if (d3 && $('ep').checked && SHAPES[0]) VEC3 = (multi && +box.value ? SHAPES.filter(s => s.id === +box.value) : SHAPES).map(s => harmonics(s.pts));
      }
      $('msg').textContent = `${multi ? jobs.length + ' bagian. ' : ''}${o.md === 'banyak' ? o.K + ' titik per bagian' : 'Satu gambar ' + secs + ' detik'}${cells ? ', ' + cells + ' blok terpasang' : ''}. Total ${blocks} command block penggambar. Selisih terbesar ${err.toFixed(2)} blok${err > 1 ? ' (besar: naikkan Detail atau cek Putaran t)' : ''}. Simulasi, belum diuji di game.`;
      ROWS = rows;
      const sig = JSON.stringify(rows.map(r => [r[0], r[1]]));
      if (sig !== SIG) {EDITS.clear(); SIG = sig}
      rows.forEach((row, i) => {
        const [name, text] = row, key = row[3] = name + '\n' + text;
        if (EDITS.has(key)) row[1] = EDITS.get(key);
        const h = document.createElement('div'), t = document.createElement('textarea'), b = document.createElement('button');
        const title = document.createElement('span'), mark = () => title.textContent = `${i + 1}. ${name}${EDITS.has(key) ? ` · DIEDIT (${row[1].length} karakter)` : ''}`;
        t.readOnly = !$('edc').checked; t.value = row[1]; t.rows = text.length > 200 ? 6 : 1; b.textContent = 'Salin'; mark(); h.append(title);
        t.oninput = () => {row[1] = t.value; if (t.value === text) EDITS.delete(key); else EDITS.set(key, t.value); b.textContent = 'Salin'; mark(); editInfo()};
        b.onclick = () => {
          t.select(); const ok = () => b.textContent = 'Tersalin';
          (navigator.clipboard ? navigator.clipboard.writeText(row[1]) : Promise.reject()).then(ok, () => {try {document.execCommand('copy') && ok()} catch (e) { } })
        };
        const card = document.createElement('div'); card.className = 'cm'; h.append(b); card.append(h, t); $('list').append(card)
      });
      editInfo();
    } catch (e) {if (e.perlu) return minta(e); hentikan(); $('msg').textContent = String(e.message || e)}
    if (dikerjakan) hentikan();
  }
  // ===== jadikan function (.mcpack) =====
  let ROWS = null;
  const EDITS = new Map();   // nama baris + command asli -> hasil editan
  let SIG = '';   // sidik command asli; kalau berubah (generate ulang), semua editan direset
  const editInfo = () => {
    let used = 0; (ROWS || []).forEach(r => {if (EDITS.has(r[3])) used++});
    $('edi').textContent = used ? `${used} command diedit, ikut masuk ke function (pratinjau tetap dari command asli). Editan direset kalau command digenerate ulang.` : '';
  };
  const ICON = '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';   // pack_icon.png 256x256
  const fname = () => $('fnm').value.toLowerCase().replace(/[^a-z0-9_ ]/g, '').trim().replace(/ +/g, '_') || 'curve';
  // isi function diambil persis dari daftar command yang tampil, hanya garis miring di depan yang dibuang
  function functions(rows) {
    const pick = k => rows.filter(r => r[2] === k).flatMap(r => r[1].split('\n')).map(c => c.trim().replace(/^\//, '')).filter(Boolean);
    // entity pusat tidak ikut: pemain menaruhnya sendiri di tempat yang diinginkan
    return {setup: pick('setup'), run: pick('run')};
  }
  const CRC = Array.from({length: 256}, (_, n) => {for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0});
  const zip = files => {
    const enc = new TextEncoder(), body = [], dir = []; let off = 0, len = 0;
    const head = a => {const b = []; for (const [v, s] of a) for (let i = 0; i < s; i++) b.push(v >>> 8 * i & 255); return new Uint8Array(b)};
    for (const [path, text] of files) {
      const nm = enc.encode(path), d = typeof text === 'string' ? enc.encode(text) : text; let c = -1; for (const x of d) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = (c ^ -1) >>> 0;
      const mid = [[20, 2], [0, 2], [0, 2], [0, 2], [0x5D98, 2], [c, 4], [d.length, 4], [d.length, 4], [nm.length, 2], [0, 2]];
      body.push(head([[0x04034b50, 4], ...mid]), nm, d);
      const e = head([[0x02014b50, 4], [20, 2], ...mid, [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]]); dir.push(e, nm); len += e.length + nm.length; off += 30 + nm.length + d.length
    }
    return new Blob([...body, ...dir, head([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [len, 4], [off, 4], [0, 2]])], {type: 'application/octet-stream'})
  };
  const uuid = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
  const fnInfo = () => $('fni').textContent = `Setup (sekali): /function ${fname()}_setup · Jalan: command block Repeat (Always Active) berisi /function ${fname()}`;
  $('fnm').addEventListener('input', fnInfo); fnInfo();
  $('edr').onclick = () => {EDITS.clear(); draw()};
  $('dl').onclick = () => {
    const out = t => $('fnm2').textContent = t;
    if (!ROWS) return out('Belum ada command. Perbaiki dulu pesan di atas pratinjau.');
    const name = fname(), {setup, run} = functions(ROWS);
    if (Math.max(setup.length, run.length) > 10000) return out('Lebih dari 10000 command dalam satu function, Minecraft tidak bisa menjalankannya.');
    // UUID baru tiap unduhan, supaya Minecraft tidak menganggapnya duplikat; kodenya membedakan paket di daftar
    const id = uuid(), tag = id.slice(0, 6), icon = Uint8Array.from(atob(ICON), c => c.charCodeAt(0));
    const man = {format_version: 2, header: {name: `CCT Parametrik ${name} #${tag}`, description: `/function ${name}_setup ${window.T && document.documentElement.lang === 'en' ? 'then' : 'lalu'} /function ${name}`, uuid: id, version: [1, 0, 0], min_engine_version: [1, 21, 0]}, modules: [{type: 'data', uuid: uuid(), version: [1, 0, 0]}]};
    const a = document.createElement('a');
    a.href = URL.createObjectURL(zip([['manifest.json', JSON.stringify(man, null, 2)], ['pack_icon.png', icon], [`functions/${name}_setup.mcfunction`, setup.join('\n') + '\n'], [`functions/${name}.mcfunction`, run.join('\n') + '\n']]));
    a.download = `${name}_${tag}.mcpack`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    out(`Diunduh ${name}_${tag}.mcpack: ${name}_setup (${setup.length} command), ${name} (${run.length} command).${$('cm').value === 'ent' ? ' Entity pusat tidak di-summon oleh setup, taruh sendiri.' : ''}`);
  };
  const EX = [['Hati', '16*sin(t)^3', '13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)', 1], ['Angka 8', 'sin(t)', '0.5*sin(2*t)', 1], ['Mawar 5 kelopak', 'cos(5*t)*cos(t)', 'cos(5*t)*sin(t)', 1], ['Bintang lengkung', 'cos(t)^7', 'sin(t)^7', 1], ['Spirograf 16,3,6', '13*cos(t)+6*cos(13*t/3)', '13*sin(t)-6*sin(13*t/3)', 3], ['Kucing', '-(721*sin(t))/4+196/3*sin(2*t)-86/3*sin(3*t)-131/2*sin(4*t)+477/14*sin(5*t)+27*sin(6*t)-29/2*sin(7*t)+68/5*sin(8*t)+1/10*sin(9*t)+23/4*sin(10*t)-19/2*sin(12*t)-85/21*sin(13*t)+2/3*sin(14*t)+27/5*sin(15*t)+7/4*sin(16*t)+17/9*sin(17*t)-4*sin(18*t)-1/2*sin(19*t)+1/6*sin(20*t)+6/7*sin(21*t)-1/8*sin(22*t)+1/3*sin(23*t)+3/2*sin(24*t)+13/5*sin(25*t)+sin(26*t)-2*sin(27*t)+3/5*sin(28*t)-1/5*sin(29*t)+1/5*sin(30*t)+(2337*cos(t))/8-43/5*cos(2*t)+322/5*cos(3*t)-117/5*cos(4*t)-26/5*cos(5*t)-23/3*cos(6*t)+143/4*cos(7*t)-11/4*cos(8*t)-31/3*cos(9*t)-13/4*cos(10*t)-9/2*cos(11*t)+41/20*cos(12*t)+8*cos(13*t)+2/3*cos(14*t)+6*cos(15*t)+17/4*cos(16*t)-3/2*cos(17*t)-29/10*cos(18*t)+11/6*cos(19*t)+12/5*cos(20*t)+3/2*cos(21*t)+11/12*cos(22*t)-4/5*cos(23*t)+cos(24*t)+17/8*cos(25*t)-7/2*cos(26*t)-5/6*cos(27*t)-11/10*cos(28*t)+1/2*cos(29*t)-1/5*cos(30*t)', '-(637*sin(t))/2-188/5*sin(2*t)-11/7*sin(3*t)-12/5*sin(4*t)+11/3*sin(5*t)-37/4*sin(6*t)+8/3*sin(7*t)+65/6*sin(8*t)-32/5*sin(9*t)-41/4*sin(10*t)-38/3*sin(11*t)-47/8*sin(12*t)+5/4*sin(13*t)-41/7*sin(14*t)-7/3*sin(15*t)-13/7*sin(16*t)+17/4*sin(17*t)-9/4*sin(18*t)+8/9*sin(19*t)+3/5*sin(20*t)-2/5*sin(21*t)+4/3*sin(22*t)+1/3*sin(23*t)+3/5*sin(24*t)-3/5*sin(25*t)+6/5*sin(26*t)-1/5*sin(27*t)+10/9*sin(28*t)+1/3*sin(29*t)-3/4*sin(30*t)-(125*cos(t))/2-521/9*cos(2*t)-359/3*cos(3*t)+47/3*cos(4*t)-33/2*cos(5*t)-5/4*cos(6*t)+31/8*cos(7*t)+9/10*cos(8*t)-119/4*cos(9*t)-17/2*cos(10*t)+22/3*cos(11*t)+15/4*cos(12*t)-5/2*cos(13*t)+19/6*cos(14*t)+7/4*cos(15*t)+31/4*cos(16*t)-cos(17*t)+11/10*cos(18*t)-2/3*cos(19*t)+13/3*cos(20*t)-5/4*cos(21*t)+2/3*cos(22*t)+1/4*cos(23*t)+5/6*cos(24*t)+3/4*cos(26*t)-1/2*cos(27*t)-1/10*cos(28*t)-1/3*cos(29*t)-1/19*cos(30*t)', 1, 30]];
  // contoh 3D: [nama, x, z, putaran, detail, y]
  EX.push(['3D: simpul torus', '(2+cos(3t))cos(2t)', '(2+cos(3t))sin(2t)', 1, 16, '1.25sin(3t)'], ['3D: kupu-kupu', '(exp(sin(t))-2cos(4t))cos(t)', '-(exp(sin(t))-2cos(4t))sin(t)', 1, 16, '((exp(sin(t))-2cos(4t))cos(t))^2/5'], ['3D: bunga', 'cos(6t)*cos(t)', 'cos(6t)*sin(t)', 1, 48, 'abs(cos(6t))']);
  EX.forEach((e, i) => $('ex').add(new Option(e[0], i)));
  const pick = () => {const e = EX[$('ex').value]; $('fx').value = e[1]; $('fz').value = e[5] ? e[2] : `-(${e[2]})`; $('fy').value = e[5] || ''; if (e[5]) $('vw').value = '3d'; $('n').value = e[3]; $('N').value = e[4] || 16; draw()};
  let wait; document.querySelectorAll('input,select,textarea').forEach(e => e.oninput = () => {clearTimeout(wait); wait = setTimeout(draw, 300)});
  $('jp').oninput = () => {const k = Math.min(100, Math.floor(+$('jp').value)); if (k >= 1) {$('sa').value = Array.from({length: k}, (_, i) => +(360 * i / k).toFixed(2)).join(', '); draw()} };
  $('ex').oninput = pick;
  ['n', 'N', 'sz'].forEach(i => {
    const e = $(i);
    e.onkeydown = k => {if (k.key === '-' || k.key === '+' || k.key === 'e') k.preventDefault()};
    e.onchange = () => {if (e.value !== '') e.value = Math.min(+e.max, Math.max(+e.min, +e.value)); draw()};
  });
  new MutationObserver(draw).observe(document.documentElement, {attributes: true});
  matchMedia('(prefers-color-scheme:dark)').onchange = draw;
  // ===== banyak bagian =====
  var parts = [[]], cur = 0, autoParts = [], PARTS = [];
  var COLORS = ['#c2326b', '#1f8fbf', '#d9821b', '#3a9d4f', '#8a5cd6', '#8c6d3f'];
  // semua bagian berisi, lengkap dengan nomornya
  var PCOL = [];   // warna pilihan pengguna per bagian
  const colorOf = i => PCOL[i] || COLORS[i % COLORS.length];
  // daftar bagian di bawah area gambar: pilih bagian dan ganti warnanya
  function partList(count, sel) {
    const box = $('plist'); if (!box) return; const key = count + ':' + sel + ':' + Array.from({length: count}, (_, i) => colorOf(i)).join();
    if (box.dataset.key === key || box.contains(document.activeElement) && document.activeElement.type === 'color') return; box.dataset.key = key; box.textContent = '';
    for (let i = 0; i < count; i++) {
      const chip = document.createElement('span'), col = document.createElement('input'), b = document.createElement('button');
      chip.className = 'chip' + (i === sel ? ' on' : ''); col.type = 'color'; col.value = colorOf(i); col.setAttribute('aria-label', 'Warna bagian ' + (i + 1)); b.type = 'button'; b.textContent = 'Bagian ' + (i + 1); b.setAttribute('aria-pressed', i === sel);
      col.oninput = () => {PCOL[i] = col.value; refresh()}; col.onchange = () => {PCOL[i] = col.value; col.blur(); refresh(); draw()};
      b.onclick = () => {$('part').value = i; $('part').oninput(); b.blur()};
      chip.append(col, b); box.append(chip);
    }
  }
  const shapes = () => ($('im').value === 'auto' ? autoParts : parts.map(s => s.flat())).map((P, i) => ({id: i + 1, P})).filter(s => s.P.length >= 3);
  // satu pusat dan satu skala untuk semua bagian supaya posisinya tetap pas
  function buildParts(list) {
    const all = list.flatMap(s => s.P); if (!all.length) return [];
    const mid = c => (Math.min(...all.map(p => p[c])) + Math.max(...all.map(p => p[c]))) / 2, c = [mid(0), mid(1)];
    const far = Math.max(...all.map(p => Math.hypot(p[0] - c[0], p[1] - c[1])));
    return list.map(s => ({id: s.id, ...toPath(s.P, c), far})).filter(p => p.x);
  }
  // ===== posisi (absolut / entity), rotasi bebas, putaran, dan pratinjau 3D =====
    const rad = Math.PI / 180;
  const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const ap = (M, p) => M.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
  const RX = a => {const c = Math.cos(a * rad), s = Math.sin(a * rad); return [[1, 0, 0], [0, c, -s], [0, s, c]]};
  const RY = a => {const c = Math.cos(a * rad), s = Math.sin(a * rad); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]};
  // urutan: putar di bidang gambar, miringkan (sumbu X), putar arah (sumbu Y)
  const tiltMatrix = (phi, rx, ry) => mul(RY(ry), mul(RX(rx), RY(phi)));
  // rotasi M = dua pencerminan setengah putaran; hasilnya dua arah [yaw,pitch] untuk 'rotated'
  function halfTurns(M) {
    const th = Math.acos(Math.min(1, Math.max(-1, (M[0][0] + M[1][1] + M[2][2] - 1) / 2))); if (th < 1e-6) return [];
    const unit = v => {const l = Math.hypot(...v); return v.map(x => x / l)}, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let n;
    if (Math.PI - th > 1e-3) n = unit([M[2][1] - M[1][2], M[0][2] - M[2][0], M[1][0] - M[0][1]]);
    else {const i = [0, 1, 2].sort((a, b) => M[b][b] - M[a][a])[0]; n = unit([0, 1, 2].map(j => M[j][i] + (i === j ? 1 : 0)))}
    const u = unit(cross(n, Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cross(n, u), h = th / 2, u2 = u.map((x, i) => x * Math.cos(h) + w[i] * Math.sin(h));
    const ang = v => [+(Math.atan2(-v[0], v[2]) / rad).toFixed(4), +(-Math.asin(Math.max(-1, Math.min(1, v[1]))) / rad).toFixed(4)];
    return [ang(u), ang(u2)];
  }
  const num0 = i => {const v = +$(i).value; return Number.isFinite(v) ? v : 0};
  const entSel = () => `@e[name=${$('en').value.trim().replace(/[^\w.]/g, '') || 'central'}]`;
  // bagian akhir command: (pindah ke entity) -> putaran -> kemiringan -> pusat/offset
  function tail(o) {
    const ent = $('cm').value === 'ent', sel = entSel(), target = ent ? `facing entity ${sel} feet` : 'facing 0 0 0';
    let sg = -1; const mirror = r => {sg = -sg; return `${r} positioned ^^^${sg * BIG} ${target} positioned ^^^${2 * BIG} ${r} positioned ^^^${sg * BIG}`};
    const spin = () => mirror('rotated 0 0') + ' ' + mirror('rotated as @e[name=putar]'), mode = $('sp').value;
    const out = [];
    if (ent && !ENT) out.push(`facing 0 ~${BIG} 0 positioned as ${sel} positioned ^^^-${BIG} positioned ~~${BIG}~`);
    if (mode === 'roda') out.push(spin());
    halfTurns(tiltMatrix(num0('rz'), num0('rx'), num0('ry'))).forEach(([y, p]) => out.push(mirror(`rotated ${y} ${p}`)));
    if (mode === 'meja') out.push(spin());
    const f = v => {v = +v.toFixed(4); return v ? '~' + v : '~'}, off3 = ['ox', 'oy', 'oz'].map(num0);
    const base = ent ? [0, 0, 0] : [o.X, o.Y, o.Z];
    out.push(`positioned ${base.map((b, i) => f(b + off3[i])).join('')}`);
    return out.join(' ');
  }
  // --- pratinjau 3D (proyeksi tegak; geser untuk memutar kamera) ---
  // harmonik 3D dari titik bentuk: tiap vektor = a·cos(kτ)+b·sin(kτ), tidak selalu sebidang
  function harmonics(P) {
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], (p[2] || 0) - (q[2] || 0));
    if (P.length > 1 && d(P[0], P[P.length - 1]) < 1e-6) P = P.slice(0, -1);
    const M = P.length, out = [];
    for (let k = 0; k <= Math.min(120, M >> 1); k++) {
      const a = [0, 0, 0], b = [0, 0, 0], g = (k ? 2 : 1) / M;
      P.forEach((p, i) => {const w = 2 * Math.PI * k * i / M, co = Math.cos(w) * g, si = Math.sin(w) * g; for (let j = 0; j < 3; j++) {a[j] += (p[j] || 0) * co; b[j] += (p[j] || 0) * si} });
      const A = Math.hypot(...a, ...b); if (!k || A > .05) out.push({k, a, b, A})
    }
    return [out[0], ...out.slice(1).sort((p, q) => q.A - p.A).slice(0, 50)];
  }
  var VEC3 = null, VEC = null, SHAPES = [], CAM = {az: 35, el: 25}, loop3 = 0;
  var MSEL = 0;
  function show3d() {
    cancelAnimationFrame(loop3); if ($('vw').value !== '3d') return;
    const cv = $('c3'), c = cv.getContext('2d'), css = getComputedStyle(document.documentElement), t0 = performance.now();
    const ent = $('cm').value === 'ent', off3 = ['ox', 'oy', 'oz'].map(num0), M = tiltMatrix(num0('rz'), num0('rx'), num0('ry')), mode = $('sp').value, speed = num0('sps') * 20;
    const R = Math.max(4, ...SHAPES.flatMap(s => s.pts.map(([x, y, u = 0]) => Math.hypot(x, y, u)))) + Math.hypot(...off3), S = 340 / (R * 1.15);
    const frame = now => {
      const view = mul(RX(CAM.el), RY(-CAM.az)), pr = p => {const q = ap(view, p); return [400 + q[0] * S, 400 - q[1] * S]};
      c.clearRect(0, 0, 800, 800); c.lineWidth = 1; c.strokeStyle = css.getPropertyValue('--ln');
      const line = (a, b) => {c.beginPath(); c.moveTo(...pr(a)); c.lineTo(...pr(b)); c.stroke()};
      for (let i = -5; i <= 5; i++) {const v = i * R / 5; line([v, 0, -R], [v, 0, R]); line([-R, 0, v], [R, 0, v])}
      c.font = 'bold 18px system-ui';
      [['X', [R, 0, 0], '#d0483e'], ['Y', [0, R, 0], '#3a9d4f'], ['Z', [0, 0, R], '#2f7fd0']].forEach(([n, a, col]) => {c.strokeStyle = c.fillStyle = col; c.lineWidth = 2; line([0, 0, 0], a); c.fillText(n + '+', ...pr(a))});
      const sp = mode === 'none' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : RY(-speed * (now - t0) / 1000);
      const W = mode === 'roda' ? mul(M, sp) : mode === 'meja' ? mul(sp, M) : M;
      SHAPES.forEach(s => {
        const hi = VEC3 ? +$('epp').value : MSEL; c.globalAlpha = hi && $('src').value === 'model' && SHAPES.length > 1 && s.id !== hi ? .15 : 1; c.strokeStyle = c.fillStyle = s.color; c.lineWidth = 3; c.lineJoin = 'round';
        const P = s.pts.map(([x, y, u = 0]) => {const w = ap(W, [x, u, -y]); return pr([w[0] + off3[0], w[1] + off3[1], w[2] + off3[2]])});
        if (s.many) P.forEach(p => {c.beginPath(); c.arc(...p, 3.5, 0, 7); c.fill()});
        else {c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke()}
      });
      // vektor berputar (episiklus) di bidang bentuk, ikut rotasi, offset, dan putaran bentuk
      if (VEC) {
        const tau = (now - t0) / 1000 * 2 * Math.PI / 12, at = (x, y) => {const w = ap(W, [x, 0, -y]); return pr([w[0] + off3[0], w[1] + off3[1], w[2] + off3[2]])};
        const ac = css.getPropertyValue('--ac'), mut = css.getPropertyValue('--mut');
        for (const V of VEC) {
          let x = 0, y = 0;
          for (const [m, A, al] of V) {
            const nx = x + A * Math.cos(m * tau + al), ny = y + A * Math.sin(m * tau + al), p = at(x, y), q = at(nx, ny);
            c.lineWidth = 1.5; c.strokeStyle = mut; c.globalAlpha = .4; c.beginPath();
            for (let i = 0; i <= 48; i++) {const a = i * Math.PI / 24; c[i ? 'lineTo' : 'moveTo'](...at(x + A * Math.cos(a), y + A * Math.sin(a)))} c.stroke();
            c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = c.fillStyle = ac; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke();
            const an = Math.atan2(q[1] - p[1], q[0] - p[0]), hl = Math.min(16, Math.hypot(q[0] - p[0], q[1] - p[1]) * .45);
            c.beginPath(); c.moveTo(...q); c.lineTo(q[0] - hl * Math.cos(an - .45), q[1] - hl * Math.sin(an - .45)); c.lineTo(q[0] - hl * Math.cos(an + .45), q[1] - hl * Math.sin(an + .45)); c.closePath(); c.fill(); x = nx; y = ny
          }
          c.fillStyle = css.getPropertyValue('--ink'); c.beginPath(); c.arc(...at(x, y), 6, 0, 7); c.fill();
        }
      }
      if (VEC3) {
        const tau = (now - t0) / 1000 * 2 * Math.PI / 12, at = v => {const w = ap(W, [v[0], v[2], -v[1]]); return pr([w[0] + off3[0], w[1] + off3[1], w[2] + off3[2]])};
        const ac = css.getPropertyValue('--ac'), mut = css.getPropertyValue('--mut');
        for (const V of VEC3) {
          let o = [0, 0, 0];
          for (const {k, a, b} of V) {
            const end = th => o.map((v, j) => v + a[j] * Math.cos(th) + b[j] * Math.sin(th)), n = end(k * tau), p = at(o), q = at(n);
            if (k) {
              c.lineWidth = 1.5; c.strokeStyle = mut; c.globalAlpha = .4; c.beginPath();
              for (let i = 0; i <= 48; i++)c[i ? 'lineTo' : 'moveTo'](...at(end(i * Math.PI / 24))); c.stroke()
            }
            c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = c.fillStyle = ac; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke();
            const an = Math.atan2(q[1] - p[1], q[0] - p[0]), hl = Math.min(16, Math.hypot(q[0] - p[0], q[1] - p[1]) * .45);
            c.beginPath(); c.moveTo(...q); c.lineTo(q[0] - hl * Math.cos(an - .45), q[1] - hl * Math.sin(an - .45)); c.lineTo(q[0] - hl * Math.cos(an + .45), q[1] - hl * Math.sin(an + .45)); c.closePath(); c.fill(); o = n
          }
          // garis bantu tegak ke bidang dasar agar ketinggian terbaca
          c.setLineDash([6, 5]); c.lineWidth = 1.5; c.strokeStyle = mut; c.beginPath(); c.moveTo(...at(o)); c.lineTo(...at([o[0], o[1], 0])); c.stroke(); c.setLineDash([]);
          c.fillStyle = css.getPropertyValue('--ink'); c.beginPath(); c.arc(...at(o), 6, 0, 7); c.fill();
        }
      }
      c.globalAlpha = 1; c.fillStyle = css.getPropertyValue('--ink'); c.beginPath(); c.arc(...pr([0, 0, 0]), 5, 0, 7); c.fill();
      c.fillText(ent ? 'entity ' + entSel().slice(8, -1) : 'pusat', 405, 420);
      loop3 = requestAnimationFrame(frame);
    };
    loop3 = requestAnimationFrame(frame);
  }
  function setupView() {
    $('t2').onclick = () => {$('vw').value = '2d'; draw()}; $('t3').onclick = () => {$('vw').value = '3d'; draw()};
    const cv = $('c3'); let last = null;
    cv.onpointerdown = e => {last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId)};
    cv.onpointermove = e => {if (!last) return; CAM.az = CAM.az - (e.clientX - last[0]) * .5; CAM.el = Math.max(-90, Math.min(90, CAM.el + (e.clientY - last[1]) * .5)); last = [e.clientX, e.clientY]};
    cv.onpointerup = cv.onpointercancel = () => last = null;
    $('sp').oninput = () => {if ($('sp').value !== 'none') $('vw').value = '3d'; draw()};   // langsung tampilkan 3D agar putarannya terlihat
    $('pl').oninput = () => {const p = {XZ: [0, 0, 0], XY: [90, 0, 0], ZY: [90, -90, 0]}[$('pl').value]; if (p) {$('rx').value = p[0]; $('ry').value = p[1]; $('rz').value = p[2]} draw()};
    ['rx', 'ry', 'rz'].forEach(i => $(i).oninput = () => {$('pl').value = 'bebas'; draw()});
  }
  setupView();
  pick();
  // ===== bentuk dari gambar =====
  let PATH = null, IMG = null, strokes = [], autoPts = null;
  // garis pinggir bagian terbesar pada mask (penelusuran tetangga Moore)
  function contour(mask, W, H) {
    const seen = new Uint8Array(W * H); let best = [], n = 0;
    for (let s = 0; s < W * H; s++) {
      if (!mask[s] || seen[s]) continue; const q = [s]; seen[s] = 1;
      for (let i = 0; i < q.length; i++) {const x = q[i] % W, y = q[i] / W | 0; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {const k = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && mask[k] && !seen[k]) {seen[k] = 1; q.push(k)} } }
      if (q.length > n) {n = q.length; best = q}
    }
    if (n < 10) return null;
    const on = new Set(best), at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && on.has(y * W + x);
    const d = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]], sx = best[0] % W, sy = best[0] / W | 0, out = [];
    let x = sx, y = sy, b = 0, first = null;
    for (let it = 0; it < 8 * n; it++) {
      let j = 1; for (; j <= 8; j++) {const k = (b + j) % 8; if (at(x + d[k][0], y + d[k][1])) break}
      if (j > 8) break; const k = (b + j) % 8, nx = x + d[k][0], ny = y + d[k][1], key = nx + ',' + ny;
      if (x === sx && y === sy) {if (first === null) first = key; else if (key === first) break}
      out.push([x, y]); const p = d[(k + 7) % 8]; b = d.findIndex(v => v[0] === x + p[0] - nx && v[1] === y + p[1] - ny); x = nx; y = ny
    }
    return out;
  }
  // titik berurutan -> x(t), y(t) dengan jarak sama sepanjang garis (y dibalik agar tegak)
  function toPath(P, c) {
    if (!P || P.length < 3) return null;
    const Q = [...P, P[0]], len = [0]; for (let i = 1; i < Q.length; i++)len.push(len[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
    const total = len[len.length - 1]; if (!total) return null;
    const S = []; for (let k = 0, i = 1; k < 720; k++) {const s = total * k / 720; while (len[i] < s) i++; const r = (s - len[i - 1]) / (len[i] - len[i - 1] || 1); S.push([0, 1].map(c => Q[i - 1][c] + (Q[i][c] - Q[i - 1][c]) * r))}
    const mid = c => (Math.min(...S.map(p => p[c])) + Math.max(...S.map(p => p[c]))) / 2, cx = c ? c[0] : mid(0), cy = c ? c[1] : mid(1);
  return{x:{S,sumbu:0,c:cx},y:{S,sumbu:1,c:cy}};
  }
  function detect() {
    const cv = document.createElement('canvas'), W = cv.width = $('tc').width * 2, H = cv.height = $('tc').height * 2, c = cv.getContext('2d');
    c.drawImage(IMG, 0, 0, W, H); const a = c.getImageData(0, 0, W, H).data, g = []; let clear = false;
    for (let i = 0; i < W * H; i++) {g.push(.3 * a[4 * i] + .6 * a[4 * i + 1] + .1 * a[4 * i + 2]); if (a[4 * i + 3] < 128) clear = true}
    const th = +$('th').value, dark = g.map(v => v < th);
    let edge = 0, m = 0; for (let x = 0; x < W; x++)for (const y of [0, H - 1]) {edge += dark[y * W + x]; m++}
    const inv = (edge > m / 2) !== $('inv').checked;   // latar = warna yang dominan di tepi atas dan bawah
    const mask = g.map((v, i) => clear ? a[4 * i + 3] >= 128 : dark[i] !== inv);
    autoParts = outlines(mask, W, H, +$('minp').value / 100, $('holes').checked).map(o => o.map(([x, y]) => [(x + .5) / 2, (y + .5) / 2]));
  }
  // garis luar tiap bagian, dari yang terbesar; bagian yang terlalu kecil diabaikan
  function outlines(mask, W, H, frac, holes) {
    const out = []; let first = 0;
    const flood = (m, start) => {const q = [start]; m[start] = false; for (let i = 0; i < q.length; i++) {const x = q[i] % W, y = q[i] / W | 0; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {const k = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && m[k]) {m[k] = false; q.push(k)} } } return q.length};
    const take = (m, min, max) => {while (out.length < max) {const o = contour(m, W, H); if (!o) break; const n = flood(m, o[0][1] * W + o[0][0]); if (!first) first = n; else if (n < min()) break; out.push(o)} };
    take(mask.slice(), () => first * frac, holes ? 15 : 12);
    if (holes) {   // lubang: daerah latar yang tidak tersambung ke tepi gambar
      const m = mask.map(v => !v);
      for (let x = 0; x < W; x++)for (const y of [0, H - 1]) if (m[y * W + x]) flood(m, y * W + x);
      for (let y = 0; y < H; y++)for (const x of [0, W - 1]) if (m[y * W + x]) flood(m, y * W + x);
      take(m, () => Math.max(60, first * frac / 40), 30);
    }
    return out;
  }
  let history = [], erased = false, cursor = null;
  // hapus bagian goresan di dalam lingkaran; sisa goresan terpotong menjadi beberapa bagian
  function erase(list, x, y, r) {
    const out = [];
    for (const s of list) {
      const d = [s[0]], gap = Math.min(3, r / 3); for (let i = 1; i < s.length; i++) {const a = s[i - 1], b = s[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap) || 1; for (let k = 1; k <= n; k++)d.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])}
      let run = []; for (const p of d) {if (Math.hypot(p[0] - x, p[1] - y) > r) run.push(p); else {if (run.length > 1) out.push(run); run = []} }
      if (run.length > 1) out.push(run);
    }
    return out;
  }
  // goresan baru sesudah menghapus diselipkan di celah yang paling cocok (arahnya boleh dibalik)
  function insert(list, s) {
    if (!list.length) return [s];
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let best;
    for (let i = 1; i <= list.length; i++) {
      const a = list[i - 1][list[i - 1].length - 1], b = list[i % list.length][0];
      for (const t of [s, [...s].reverse()]) {const c = d(a, t[0]) + d(t[t.length - 1], b) - d(a, b); if (!best || c < best.c) best = {c, i, t}}
    }
    return [...list.slice(0, best.i), best.t, ...list.slice(best.i)];
  }
  // tampilan jiplak: zoom, putar, geser. Hanya cara melihat; titik disimpan dalam koordinat gambar asli.
  let view = {z: 1, a: 0, x: 0, y: 0};
  const home = () => {view = {z: 1, a: 0, x: $('tc').width / 2, y: $('tc').height / 2}; $('zm').value = 1; $('rot').value = 0};
  const toImage = ([sx, sy], v, W, H) => {const dx = (sx - W / 2) / v.z, dy = (sy - H / 2) / v.z, c = Math.cos(v.a), s = Math.sin(v.a); return [v.x + dx * c + dy * s, v.y - dx * s + dy * c]};
  function refresh() {
    const cv = $('tc'), c = cv.getContext('2d'), auto = $('im').value === 'auto', css = getComputedStyle(document.documentElement), z = view.z;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.translate(cv.width / 2, cv.height / 2); c.rotate(view.a); c.scale(z, z); c.translate(-view.x, -view.y);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = css.getPropertyValue('--pn'); c.fillRect(0, 0, cv.width, cv.height); c.restore();
    if (IMG) {c.globalAlpha = .6; c.drawImage(IMG, 0, 0, cv.width, cv.height); c.globalAlpha = 1}
    if (!$('gr') || $('gr').value === 'kotak') drawGrid(c, cv, css);
    if (IMG) {c.strokeStyle = css.getPropertyValue('--ac'); c.lineWidth = 3 / z; c.strokeRect(0, 0, cv.width, cv.height)}
    if (!auto) parts[cur] = strokes;
    const count = auto ? autoParts.length : parts.length, sel = $('part');
    if (sel.options.length !== count) {const old = +sel.value || 0; sel.textContent = ''; for (let i = 0; i < count; i++)sel.add(new Option('Bagian ' + (i + 1), i)); sel.value = Math.min(old, Math.max(0, count - 1))}
    if (!auto) sel.value = cur;
    PARTS = buildParts(shapes());
    const line = s => {c.beginPath(); s.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y))};
    (auto ? autoParts.map(p => [p]) : parts).forEach((list, i) => {
      const P = list.flat(); if (!P.length) return;
      const active = i === +sel.value; c.strokeStyle = c.fillStyle = colorOf(i); line(P); c.closePath();
      if (auto) {c.lineWidth = (active ? 4 : 2.5) / z; c.stroke()}
      else {c.globalAlpha = .6; c.setLineDash([6 / z, 6 / z]); c.lineWidth = 1.5 / z; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; const pw = +($('pw')?.value || 4); c.lineWidth = (active ? pw : pw * .7) / z; c.lineCap = c.lineJoin = 'round'; for (const s of list) {line(s); c.stroke()} }
    });
    if (!auto && $('tool').value === 'pilih' && strokes.flat().length) {const [x0, y0, x1, y1] = boxOf(strokes.flat()); c.strokeStyle = css.getPropertyValue('--ink'); c.lineWidth = 1.5 / z; c.setLineDash([5 / z, 4 / z]); c.strokeRect(x0 - 6 / z, y0 - 6 / z, x1 - x0 + 12 / z, y1 - y0 + 12 / z); c.setLineDash([])}
    if (!auto && cursor && $('tool').value === 'hapus') {c.lineWidth = 1.5 / z; c.strokeStyle = css.getPropertyValue('--ac'); c.beginPath(); c.arc(cursor[0], cursor[1], $('er').value / z, 0, 7); c.stroke()}
    if ($('skala')) scaleNote();
    partList(count, +sel.value);
  }
  function source() {
    const img = $('src').value === 'gambar', auto = $('im').value === 'auto';
    ['ex', 'fx', 'fy', 'fz', 'n'].forEach(i => $(i).parentElement.hidden = img);
    $('ip').hidden = $('tp').hidden = !img; $('ao').hidden = !auto; $('mo').hidden = auto;
    if (img) {if (auto && IMG) detect(); refresh()}
    draw();
  }
  function setupImage() {
    const cv = $('tc'), touch = new Map(); let down = false, stroke = null, drag = null, pinch = null;
    const screen = e => {const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]};
    const pos = e => toImage(screen(e), view, cv.width, cv.height);
    const inside = ([x, y]) => IMG ? [Math.min(cv.width, Math.max(0, x)), Math.min(cv.height, Math.max(0, y))] : [x, y]; let start = null, move = null;
    // ubah zoom/putar sambil menjaga titik gambar 'q' tetap berada di posisi layar 's'
    const place = (q, s, z, a) => {
      view = {z: Math.min(12, Math.max(.1, z)), a, x: 0, y: 0}; const p = toImage(s, view, cv.width, cv.height); view.x = q[0] - p[0]; view.y = q[1] - p[1];
      $('zm').value = view.z; $('rot').value = ((view.a * 180 / Math.PI) % 360 + 540) % 360 - 180; refresh()
    };
    const mid = () => {const [a, b] = [...touch.values()]; return {s: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g: Math.atan2(b[1] - a[1], b[0] - a[0])}};
    const rub = p => {const next = erase(strokes, p[0], p[1], $('er').value / view.z); if (JSON.stringify(next) !== JSON.stringify(strokes)) {strokes = next; erased = true} };
    cv.onpointerdown = e => {
      cv.setPointerCapture(e.pointerId); stroke = null; touch.set(e.pointerId, screen(e));
      if (touch.size === 2) {   // dua jari: batalkan goresan yang baru mulai, lalu cubit/putar
        if (down) {back(); down = false; stroke = null}
        drag = null; const m = mid(); pinch = {...m, q: toImage(m.s, view, cv.width, cv.height), z: view.z, a: view.a}; return
      }
      if (touch.size > 2) return;
      if ($('im').value !== 'manual') return; const tool = $('tool').value; cursor = inside(pos(e));
      if (tool === 'pilih') {const i = hitPart(pos(e), 15 / view.z); if (i < 0) return; parts[cur] = strokes; cur = i; strokes = parts[cur]; save(); down = true; move = cursor; $('part').value = cur; refresh(); return }
      save(); down = true; start = cursor;
      // kotak dan elips selalu menjadi bagian sendiri
      if ((tool === 'kotak' || tool === 'elips') && strokes.flat().length) {parts[cur] = strokes; parts.push([]); cur = parts.length - 1; strokes = parts[cur]; erased = false}
      if (tool === 'hapus') rub(cursor); else {stroke = [cursor]; strokes = [...strokes, stroke]} refresh()
    };
    cv.onpointermove = e => {
      if (touch.has(e.pointerId)) touch.set(e.pointerId, screen(e));
      if (pinch && touch.size === 2) {const m = mid(); place(pinch.q, m.s, pinch.z * m.d / pinch.d, pinch.a + m.g - pinch.g); return }
      if (drag) {place(drag.q, screen(e), view.z, view.a); return }
      let p = pos(e);
      if ($('im').value === 'manual' && $('tool').value === 'pilih') {if (down) {p = inside(p); const dx = p[0] - move[0], dy = p[1] - move[1]; move = p; strokes = mapStrokes(strokes, ([x, y]) => [x + dx, y + dy]); refresh()} return }
      if ($('im').value === 'manual' && ['garis', 'kotak', 'elips'].includes($('tool').value)) {if (down) {const next = shapePoints($('tool').value, start, inside(p)); stroke.length = 0; stroke.push(...next); refresh()} return }
      p = inside(p);
      if ($('im').value === 'manual' && $('tool').value === 'hapus') {cursor = p; if (down) rub(p); refresh(); return }
      if (!down) return; const l = stroke[stroke.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) * view.z > 2) {stroke.push(p); refresh()}
    };
    cv.onpointerup = cv.onpointercancel = e => {
      touch.delete(e.pointerId); if (touch.size < 2) pinch = null; drag = null; if (!down) return; down = false;
      if (stroke && stroke.length < 2) {back(); stroke = null; refresh(); return }
      if (['pena', 'garis'].includes($('tool').value) && erased && stroke && stroke.length > 1) strokes = insert(strokes.filter(s => s !== stroke), stroke);
      stroke = null; refresh(); draw()
    };
    cv.onpointerleave = () => {cursor = null; refresh()};
    cv.addEventListener('wheel', e => {e.preventDefault(); const s = screen(e); place(toImage(s, view, cv.width, cv.height), s, view.z * Math.exp(-e.deltaY * .0015), view.a)}, {passive: false});
    const center = (z, a) => place([view.x, view.y], [cv.width / 2, cv.height / 2], z, a);
    $('undo').onclick = () => {if (back()) {refresh(); draw()} };
    $('wipe').onclick = () => {save(); strokes = []; erased = false; refresh(); draw()};
    $('fit').onclick = () => {home(); refresh()};
    const openImage = async file => {
      if (!file) return;
      try {IMG = await createImageBitmap(file)} catch (e) {$('msg').textContent = 'Gambar tidak bisa dibuka. Coba file PNG atau JPG.'; return }
      const k = 600 / Math.max(IMG.width, IMG.height); cv.width = Math.max(2, Math.round(IMG.width * k)); cv.height = Math.max(2, Math.round(IMG.height * k));
      strokes = []; parts = [strokes]; cur = 0; history = []; erased = false; autoParts = []; $('part').textContent = ''; home(); source()
    };
    $('file').oninput = () => openImage($('file').files[0]);
    // tempel gambar: Ctrl+V di mana saja, atau tekan lama di kotak 'Tempel' (HP)
    document.addEventListener('paste', e => {
      const data = e.clipboardData; if (!data) return;
      const item = [...data.items].find(i => i.kind === 'file' && i.type.startsWith('image/'));
      if (!item) {if (e.target === $('pb')) {e.preventDefault(); $('msg').textContent = 'Papan klip tidak berisi gambar. Salin gambarnya (bukan tautannya), lalu tempel lagi.'} return }
      e.preventDefault(); const blob = item.getAsFile();
      if ($('src').value !== 'gambar') {$('src').value = 'gambar'; $('n').value = 1; $('N').value = 30; source()}
      openImage(blob)
    });
    // teks data:image/... berisi gambarnya sendiri: diurai langsung tanpa jaringan
    const dataBlob = u => {
      try {
        const i = u.indexOf(','), head = u.slice(0, i), raw = u.slice(i + 1), bin = /;base64/i.test(head) ? atob(raw.replace(/\s/g, '')) : decodeURIComponent(raw);
        return i < 0 ? null : new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], {type: head.slice(5).split(';')[0]})
      } catch (e) {return null}
    };
    // alamat data:image yang ditempel di mana saja juga dibuka
    document.addEventListener('paste', e => {
      const t = (e.clipboardData?.getData('text') || '').trim(); if (!/^data:image\//i.test(t) || e.target === $('url') || e.target === $('code')) return;
      const b = dataBlob(t); e.preventDefault(); if (!b) {$('msg').textContent = 'Teks gambarnya rusak. Salin ulang sampai habis.'; return }
      if ($('src').value !== 'gambar') {$('src').value = 'gambar'; $('n').value = 1; $('N').value = 30; source()} openImage(b)
    });
    $('pb').oninput = () => {$('pb').textContent = ''};
    $('get').onclick = async () => {
      const u = $('url').value.trim(); if (/^data:image\//i.test(u)) {const b = dataBlob(u); if (b) await openImage(b); else $('msg').textContent = 'Teks gambarnya terpotong atau rusak. Salin ulang sampai habis.'; return } if (!/^https?:/i.test(u)) {$('msg').textContent = 'Isi alamat https:// atau teks data:image/...'; return }
      try {const r = await fetch(u); if (!r.ok) throw 0; await openImage(await r.blob())}
      catch (e) {$('msg').textContent = 'Alamat ini tidak bisa diambil: diblokir oleh halaman claude.ai atau oleh situs gambarnya. Salin gambarnya lalu tempel.'}
    };
    ['src', 'im', 'th', 'inv'].forEach(i => $(i).oninput = () => {if (i === 'src' && $('src').value === 'gambar') {$('n').value = 1; $('N').value = 30} source()});
    $('er').oninput = () => refresh();
    // joystick: makin jauh ditarik, makin cepat tampilan bergeser ke arah itu
    const joy = $('joy'), knob = $('knob'); let push = null, run = 0, prev = 0;
    const lean = e => {const r = joy.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, m = Math.hypot(dx, dy), k = m > 34 ? 34 / m : 1; push = [dx * k / 34, dy * k / 34]; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`};
    const step = now => {
      if (!push) return; const sp = 350 * Math.min(.05, (now - prev) / 1000); prev = now; const p = toImage([cv.width / 2 + push[0] * sp, cv.height / 2 + push[1] * sp], view, cv.width, cv.height);
      [view.x, view.y] = inside(p); refresh(); run = requestAnimationFrame(step)
    };
    joy.onpointerdown = e => {joy.setPointerCapture(e.pointerId); lean(e); prev = performance.now(); cancelAnimationFrame(run); run = requestAnimationFrame(step)};
    joy.onpointermove = e => {if (push) lean(e)};
    joy.onpointerup = joy.onpointercancel = () => {push = null; cancelAnimationFrame(run); knob.style.transform = ''};
    $('zm').oninput = () => center(+$('zm').value, view.a);
    $('rot').oninput = () => center(view.z, $('rot').value * Math.PI / 180);
    home();
  }
  // ===== editor: urungkan menyeluruh, bentuk siap pakai, pilih & ubah bagian =====
  function save() {parts[cur] = strokes; history.push({parts: parts.slice(), cur, erased, pcol: PCOL.slice()}); if (history.length > 80) history.shift()}
  function back() {const s = history.pop(); if (!s) return false; parts = s.parts.slice(); PCOL = s.pcol.slice(); cur = s.cur; erased = s.erased; strokes = parts[cur]; $('part').textContent = ''; return true}
  // bentuk dari titik tekan a ke titik geser b
  function shapePoints(tool, a, b) {
    if (tool === 'garis') return [a, b];
    if (tool === 'kotak') return [a, [b[0], a[1]], b, [a[0], b[1]], a];
    const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rx = Math.abs(b[0] - a[0]) / 2, ry = Math.abs(b[1] - a[1]) / 2;
    return Array.from({length: 73}, (_, i) => [cx + rx * Math.cos(i * Math.PI / 36), cy + ry * Math.sin(i * Math.PI / 36)]);
  }
  const boxOf = P => {const x = P.map(p => p[0]), y = P.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]};
  // bagian yang kena ketuk: dekat garisnya, atau kotaknya yang paling kecil yang memuat titik itu
  function hitPart(p, r) {
    let near = -1, best = r, inside = -1, area = Infinity;
    parts.forEach((list, i) => {
      const P = (i === cur ? strokes : list).flat(); if (!P.length) return;
      P.forEach(q => {const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best) {best = d; near = i} });
      const [x0, y0, x1, y1] = boxOf(P), a = (x1 - x0) * (y1 - y0); if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && a < area) {area = a; inside = i}
    });
    return near >= 0 ? near : inside;
  }
  const mapStrokes = (list, fn) => list.map(s => s.map(fn));
  // ubah bagian terpilih di sekitar titik tengahnya
  function change(kind) {
    if (!strokes.flat().length) return; save();
    if (kind === 'copy') {parts.push(mapStrokes(strokes, ([x, y]) => [x + 25, y + 25])); cur = parts.length - 1; strokes = parts[cur]; $('part').textContent = ''}
    else {
      const [x0, y0, x1, y1] = boxOf(strokes.flat()), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = {big: 1.1, small: 1 / 1.1}[kind] || 1, a = {left: -15, right: 15}[kind] * Math.PI / 180 || 0, fx = kind === 'flipx' ? -1 : 1, fy = kind === 'flipy' ? -1 : 1;
      strokes = mapStrokes(strokes, ([x, y]) => {const u = (x - cx) * k * fx, v = (y - cy) * k * fy; return [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)]})
    }
    refresh(); draw();
  }
  function blankCanvas() {
    const [w, h] = $('cs').value.split('x').map(Number), cv = $('tc');
    if (strokes.flat().length || parts.length > 1) save();
    IMG = null; $('file').value = ''; cv.width = w; cv.height = h; parts = [[]]; cur = 0; strokes = parts[0]; erased = false; autoParts = []; $('part').textContent = '';
    $('src').value = 'gambar'; $('im').value = 'manual'; $('n').value = 1; if (+$('N').value < 30) $('N').value = 30; home(); source();
  }
  function setupEditor() {
    $('blank').onclick = blankCanvas;
    [['big', 'big'], ['small', 'small'], ['rl', 'left'], ['rr', 'right'], ['fx', 'flipx'], ['fy', 'flipy'], ['dup', 'copy']].forEach(([id, k]) => $('t_' + id).onclick = () => change(k));
    $('tool').oninput = () => {$('selbox').hidden = $('tool').value !== 'pilih'; refresh()};
    $('cs').oninput = null;
  }
  setupImage();
  // ===== kanvas tak hingga, kisi bertingkat, tata letak alat, sembunyikan pengaturan =====
  // kisi digambar ulang tiap zoom: garis selalu tajam dan makin rapat saat diperbesar
  function drawGrid(c, cv, css) {
    const z = view.z, Q = [[0, 0], [cv.width, 0], [0, cv.height], [cv.width, cv.height]].map(p => toImage(p, view, cv.width, cv.height));
    let [x0, y0, x1, y1] = boxOf(Q); if (IMG) {x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(cv.width, x1); y1 = Math.min(cv.height, y1)}
    const step = gridStep(), line = c.strokeStyle = css.getPropertyValue('--ln');
    for (const [s, w, a] of [[step / 5, .7, .55], [step, 1.6, 1]]) {
      c.globalAlpha = a; c.lineWidth = w / z; c.beginPath();
      for (let x = Math.ceil(x0 / s) * s; x <= x1; x += s) {c.moveTo(x, y0); c.lineTo(x, y1)}
      for (let y = Math.ceil(y0 / s) * s; y <= y1; y += s) {c.moveTo(x0, y); c.lineTo(x1, y)} c.stroke()
    }
    c.globalAlpha = 1;
  }
  const gridStep = () => 100 * Math.pow(2, Math.round(Math.log2(1 / view.z)));
  function scaleNote() {
    const far = PARTS[0] && PARTS[0].far, sz = +$('sz').value;
    $('skala').textContent = !far ? 'Gambar bebas: ukurannya otomatis disesuaikan dengan Ukuran (blok).' : $('gr').value === 'kotak' ? `1 kotak besar = ${+(gridStep() * sz / far).toFixed(2)} blok di game (ukuran ${sz}).` : `Jarak terjauh dari pusat gambar = ${sz} blok di game.`;
  }
  // paskan tampilan ke seluruh gambar
  function fitView() {
    const P = (($('im').value === 'auto') ? autoParts : parts.map(s => s.flat())).flat(), cv = $('tc'); home();
    if (!IMG && P.length > 1) {const [a, b, c, d] = boxOf(P); view.x = (a + c) / 2; view.y = (b + d) / 2; view.z = Math.min(12, Math.max(.1, .85 * Math.min(cv.width / (c - a || 1), cv.height / (d - b || 1)))); $('zm').value = view.z}
    refresh();
  }
  function setupLayout() {
    const tp = $('tp'), cv = $('tc'), bar = document.createElement('div'), box = document.createElement('div'), note = document.createElement('p');
    bar.id = 'bar'; box.id = 'tcbox'; const pl = document.createElement('div'); pl.id = 'plist'; note.id = 'skala';
    // alat dipindah ke atas area gambar, joystick menempel di pojoknya
    const lab = i => $(i).closest('label');
    bar.innerHTML = '<label>Latar<select id="gr"><option value="kotak">Kotak-kotak</option><option value="polos">Polos</option></select></label><label>Tebal pena<input id="pw" type="range" min="1" max="30" value="4"></label>';
    bar.prepend(lab('part')); bar.append(lab('zm'), lab('rot'), $('fit'), $('mo'));
    $('joy').previousElementSibling.remove(); cv.before(bar, box); box.append(cv, $('joy')); box.after(pl, note);
    $('zm').min = .1; $('zm').max = 12;
    $('gr').oninput = $('pw').oninput = () => {refresh(); scaleNote()};
    $('fit').onclick = fitView;
    const t = document.createElement('button'); t.id = 'side'; t.type = 'button';
    const set = full => {document.body.classList.toggle('full', full); t.textContent = full ? '☰ Tampilkan pengaturan' : '✕ Sembunyikan pengaturan'; t.setAttribute('aria-expanded', !full)};
    t.onclick = () => set(!document.body.classList.contains('full')); set(true); document.querySelector('header').append(t);
    new ResizeObserver(() => document.documentElement.style.setProperty('--hh', document.querySelector('header').offsetHeight + 'px')).observe(document.querySelector('header'));
  }
  setupEditor();
  setupLayout();

  // ===== simpan dan muat =====
  const KEYS = ['src', 'fx', 'fy', 'fz', 'n', 'N', 'sz', 'pl', 'X', 'Y', 'Z', 'md', 'K', 'm', 'pt', 'lim', 'jp', 'sa', 'sv', 'cp', 'im', 'th', 'minp', 'vw', 'rx', 'ry', 'rz', 'sp', 'sps', 'cm', 'en', 'ox', 'oy', 'oz'], STORE = 'cct-bentuk';
  const round = list => list && list.map(p => p.map(v => Math.round(v * 100) / 100));
  function snapshot() {
    const d = {v: 1, set: {}, pcol: PCOL.slice(), holes: $('holes').checked, ss: $('ss').checked, inv: $('inv').checked, W: $('tc').width, H: $('tc').height, strokes: strokes.map(round), auto: round(autoParts[0]), parts: parts.map(s => s.map(round)), autos: autoParts.map(round), cur};
    KEYS.forEach(k => d.set[k] = $(k).value);
    if ($('src').value === 'model' && window.MODEL) {d.model = window.MODEL.get(); d.set.mdm = $('mdm').value; d.set.mdn = $('mdn').value}
    return d;
  }
  function restore(d) {
    const pts = l => Array.isArray(l) && l.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
    if (!d || d.v !== 1 || !d.set || !Array.isArray(d.strokes) || !d.strokes.every(pts) || (d.auto && !pts(d.auto)) || !(d.W > 0 && d.W <= 1200 && d.H > 0 && d.H <= 1200)) throw 0;
    if (d.set.fz === undefined && d.set.fy) {d.set.fz = `-(${d.set.fy})`; d.set.fy = ''}   // simpanan lama: y lama = arah -z
    IMG = null; $('file').value = ''; $('pt').value = 'minecraft:endrod'; KEYS.forEach(k => {if (d.set[k] !== undefined) $(k).value = d.set[k]}); $('inv').checked = !!d.inv; $('holes').checked = !!d.holes; $('ss').checked = !!d.ss; PCOL = Array.isArray(d.pcol) ? d.pcol.map(v => /^#[0-9a-f]{6}$/i.test(v) ? v : undefined) : [];
    $('tc').width = d.W; $('tc').height = d.H; if (d.parts && !(Array.isArray(d.parts) && d.parts.every(s => Array.isArray(s) && s.every(pts)))) throw 0;
    if (d.autos && !(Array.isArray(d.autos) && d.autos.every(pts))) throw 0;
    parts = d.parts && d.parts.length ? d.parts : [d.strokes]; cur = d.cur > 0 && d.cur < parts.length ? Math.floor(d.cur) : 0; strokes = parts[cur]; autoParts = d.autos || (d.auto ? [d.auto] : []); $('part').textContent = ''; history = []; erased = strokes.length > 0; home(); source();
    if (d.set.src === 'model' && typeof d.model === 'string' && d.model.length < 500000 && window.MODEL) {$('mdm').value = d.set.mdm === 'one' ? 'one' : 'split'; $('mdn').value = +d.set.mdn || 24; window.MODEL.set(d.model)}
    $('src').dispatchEvent(new Event('change'));
  }
  const say = t => $('sm').textContent = t;
  const saved = () => {try {return JSON.parse(localStorage.getItem(STORE)) || {}} catch (e) {return {}} };
  const keep = all => {try {localStorage.setItem(STORE, JSON.stringify(all)); return true} catch (e) {say('Browser menolak menyimpan. Pakai kode simpanan.'); return false} };
  const list = pick => {$('sl').textContent = ''; Object.keys(saved()).forEach(n => $('sl').add(new Option(n, n))); if (pick) $('sl').value = pick};
  $('save').onclick = () => {const name = $('sn').value.trim() || 'tanpa nama', all = saved(), old = Object.hasOwn(all, name); all[name] = snapshot(); if (keep(all)) {list(name); say((old ? 'Ditimpa: ' : 'Tersimpan: ') + name)} };
  $('load').onclick = () => {try {restore(saved()[$('sl').value]); $('sn').value = $('sl').value; say('Dimuat: ' + $('sl').value)} catch (e) {say('Tidak ada simpanan yang bisa dimuat.')} };
  let sure = '';
  $('del').onclick = () => {const n = $('sl').value; if (!n) return; if (sure !== n) {sure = n; say('Tekan Hapus sekali lagi untuk menghapus ' + n); return } const all = saved(); delete all[n]; sure = ''; if (keep(all)) {list(); say('Dihapus: ' + n)} };
  $('exp').onclick = () => {const t = JSON.stringify(snapshot()); $('code').value = t; $('code').select(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => say('Kode tersalin.'), () => say('Salin kode di kotak secara manual.'))};
  $('imp').onclick = () => {try {restore(JSON.parse($('code').value)); say('Kode dimuat.')} catch (e) {say('Kode tidak valid atau tidak lengkap.')} };
  $('edit').onclick = () => {
    if (!autoParts.length) {say('Belum ada hasil deteksi untuk diedit.'); return }
    parts = autoParts.map(p => [[...p, p[0]]]); cur = Math.min(+$('part').value || 0, parts.length - 1); strokes = parts[cur]; history = []; erased = true; $('im').value = 'manual'; source()
  };
  $('part').oninput = () => {if ($('im').value === 'manual') {parts[cur] = strokes; cur = +$('part').value; strokes = parts[cur]; erased = strokes.length > 0} refresh(); draw()};
  $('addp').onclick = () => {parts[cur] = strokes; if (!strokes.length) return; parts.push([]); cur = parts.length - 1; strokes = parts[cur]; erased = false; refresh(); draw()};
  $('delp').onclick = () => {save(); parts.splice(cur, 1); PCOL.splice(cur, 1); if (!parts.length) parts = [[]]; cur = Math.max(0, cur - 1); strokes = parts[cur]; erased = strokes.length > 0; $('part').textContent = ''; refresh(); draw()};
  $('minp').oninput = $('holes').oninput = () => source();
  ['sn', 'sl', 'code'].forEach(i => $(i).oninput = null);
  list();
