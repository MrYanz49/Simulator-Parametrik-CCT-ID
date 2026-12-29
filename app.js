const $ = i => document.getElementById(i);
let anim=0;
function spin(ctx,sets,S){
  const base=ctx.getImageData(0,0,800,800),css=getComputedStyle(document.documentElement),t0=performance.now();
  const frame=now=>{
    const tau=(now-t0)/1000*2*Math.PI/12;   // satu gambar penuh 12 detik
    ctx.putImageData(base,0,0);ctx.lineWidth=2;
    for(const V of sets){let x=0,y=0;
    for(const[m,A,al]of V){const nx=x+A*Math.cos(m*tau+al),ny=y+A*Math.sin(m*tau+al);
      ctx.strokeStyle=css.getPropertyValue('--mut');ctx.globalAlpha=.45;ctx.beginPath();ctx.arc(400+x*S,400-y*S,A*S,0,7);ctx.stroke();
      ctx.globalAlpha=1;ctx.strokeStyle=css.getPropertyValue('--ac');ctx.beginPath();ctx.moveTo(400+x*S,400-y*S);ctx.lineTo(400+nx*S,400-ny*S);ctx.stroke();
      // kepala panah di ujung vektor; mengecil untuk vektor pendek
      const an=Math.atan2(-(ny-y),nx-x),hl=Math.min(18,A*S*.45),tx=400+nx*S,ty=400-ny*S;
      ctx.fillStyle=css.getPropertyValue('--ac');ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx-hl*Math.cos(an-.45),ty-hl*Math.sin(an-.45));ctx.lineTo(tx-hl*Math.cos(an+.45),ty-hl*Math.sin(an+.45));ctx.closePath();ctx.fill();x=nx;y=ny}
    ctx.fillStyle=css.getPropertyValue('--ink');ctx.beginPath();ctx.arc(400+x*S,400-y*S,7,0,7);ctx.fill();}
    anim=requestAnimationFrame(frame);
  };
  anim=requestAnimationFrame(frame);
}
// sudut awal stand, dibawa ke rentang 0–360
function angles(){
  const a=$('sa').value.split(/[,;\s]+/).filter(Boolean).map(Number);
  if(!a.length||a.length>100||!a.every(Number.isFinite))throw'Sudut awal diisi 1 sampai 100 angka, dipisahkan koma.';
  return a.map(v=>+(((v%360)+360)%360).toFixed(2));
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
  if (!r) {if (tanpaWorker) {const h = generate(o); simpan(key, h); return {...h}} throw {perlu: o, key}}
  if (r.galat) throw r.galat;
  return {...r};   // salinan, karena draw() mengganti r.cmd
}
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
    cancelAnimationFrame(anim);$('ds').hidden=true;
    const v = i => $(i).value.trim() === '' ? NaN : +$(i).value, ctx = $('c').getContext('2d'), pl = $('pl').value, sz = v('sz');
    const g = grid(ctx, sz >= 1 && sz <= 100 ? sz : 16, ['X','Y',1]);
    SHAPES = []; cancelAnimationFrame(loop3);
    const ent = $('cm').value === 'ent', d3 = $('vw').value === '3d';
    $('c3').hidden = !d3; $('c').hidden = d3; $('t2').setAttribute('aria-selected', !d3); $('t3').setAttribute('aria-selected', d3); $('enl').hidden = !ent; $('spl').hidden = $('sp').value === 'none';
    ['x','y','z'].forEach(k => $('v' + k).textContent = $('r' + k).value);
    $('xyz').textContent = ent ? 'Posisi mengikuti entity. Isian X Y Z berikut hanya tempat menitip posisi jika command dipecah (chunk harus termuat).' : 'Isi koordinat pusat bentuk:'; $('list').textContent = ''; $('kl').hidden = $('md').value !== 'banyak'; $('pm').hidden = !$('kl').hidden;
    try {
      const o = {fx: $('fx').value, fy: $('fy').value, n: v('n'), N: v('N'), sz, pl: 'XZ', X: v('X'), Y: v('Y'), Z: v('Z'), m: $('m').value, md: $('md').value, K: +$('K').value};
      if (!(Number.isInteger(o.n) && o.n >= 1 && o.n <= 20 && Number.isInteger(o.N) && o.N >= 1 && o.N <= 100)) throw 'Putaran diisi 1–20 dan Detail 1–100.';
      if (!(sz >= 1 && sz <= 100) || ![o.X, o.Y, o.Z].every(Number.isFinite)) throw 'Ukuran diisi 1–100 dan pusat harus angka.';
      const limit = v('lim');
      if (!(limit >= 1000 && limit <= 32767)) throw 'Batas karakter diisi 1000–32767.';
      const img = $('src').value === 'gambar';
      if (img && !PARTS.length) throw 'Unggah gambar, lalu jiplak garisnya atau pakai deteksi otomatis.';
      const jobs = img ? PARTS.map(p => ({id: p.id, o: {...o, fx: p.x, fy: p.y, n: 1, far: p.far}})) : [{id: 1, o}];
      const multi = jobs.length > 1, rows = [];
      // daftar pilihan bagian di bawah grafik (0 = semua)
      const box = $('epp'), key = jobs.map(j => j.id).join();
      if (box.dataset.key !== key) {const old = box.value; box.textContent = ''; box.add(new Option('Semua bagian', 0)); jobs.forEach(j => box.add(new Option('Bagian ' + j.id, j.id))); box.value = jobs.some(j => String(j.id) === old) ? old : 0; box.dataset.key = key}
      $('epl').hidden = !multi || o.md === 'banyak';
      const chosen = multi && $('ep').checked && o.md !== 'banyak' ? +box.value : 0;
      let err = 0, secs = 0, blocks = 0, cells = 0;
      if (o.md === 'banyak') rows.push(['Pasang stand garis pertama (sekali)', '/summon armor_stand ~~~ 90 0 x nested'], ['Pasang stand garis kedua (sekali)', '/summon armor_stand ~~~ 270 0 x nested']);
      for (const job of jobs) {
        LIM = limit - (multi ? 12 : 0);   // sisakan tempat untuk nomor di belakang nama stand
        TAIL = ''; const r = hitung(job.o), tag = multi ? job.id : '', head = multi ? `Bagian ${job.id} · ` : '';
        // susun ulang command dengan ekor posisi/rotasi (pratinjau 2D tetap dari bentuk datarnya)
        const jo = {...job.o, Y: job.o.Y + (r.block && !ent ? .5 : 0)};
        TAIL = tail(jo); r.cmd = r.many ? buildMany(r.T.slice(), jo, r.big, r.alt) : build(r.T.slice(), 'XZ', jo.X, jo.Y, jo.Z, jo.m, r.big, r.alt); TAIL = '';
        SHAPES.push({pts: r.pts, many: r.many, color: multi ? COLORS[(job.id - 1) % COLORS.length] : g.pen});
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
          if (setup) {blocks += chain.length; rows.push([`${head}pasang ${o.K} stand titik (SEKALI saja)`, setup], ...chain.map((c, i) => [`${head}${i ? 'Chain' : 'Repeat'} ${i + 1} dari ${chain.length} (${c.length} karakter)`, c]), [`${head}hapus stand titik (sebelum memasang ulang)`, `/kill @e[type=armor_stand,name=titik${tag}]`])}
          else {blocks++; rows.push([`${head}Repeat: gambar (${r.cmd.length} karakter)`, r.cmd])}
        } else {
          secs = Math.max(secs, Math.round(360 / r.step / 20)); blocks += chain.length;
          rows.push(...angles().map((a, i, all) => [`${head}pasang stand ${i + 1} dari ${all.length} (sekali)`, `/summon armor_stand ~~~ ${a} 0 none parametric${tag}`]),
            [`${head}Repeat: pemutar t`, ren(`/execute as ${SEL} at @s run tp @s ~~~ ~${r.step} 0`)],
            ...chain.map((c, i) => [`${head}Chain ${i + 1} dari ${chain.length}: penggambar (${c.length} karakter)`, c]));
          if (!multi) angles().forEach((a, i) => {const [x, y] = r.pts[Math.round(a * 4) % 1440]; ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ac'); ctx.beginPath(); ctx.arc(400 + x * g.S, 400 - y * g.S, 8, 0, 7); ctx.fill(); ctx.font = '16px system-ui'; ctx.fillText(i + 1, 410 + x * g.S, 390 - y * g.S)});
        }
      }
      ctx.globalAlpha = 1;
      if (ent) rows.unshift([`Pasang entity pusat (sekali)`, `/summon armor_stand ~~~ ~~ none ${entSel().slice(8, -1)}`]);
      if ($('sp').value !== 'none') rows.unshift(['Pasang stand pemutar bentuk (sekali)', '/summon armor_stand ~~~ ~~ none putar'], ['Repeat: putar bentuk', `/execute as @e[name=putar] at @s run tp @s ~~~ ~${num0('sps') / 2} 0`]);
      show3d();
      // Desmos: satu bagian; vektor berputar: bagian yang diperiksa atau semuanya
      const pick = jobs.find(j => j.id === +box.value) || jobs.find(j => j.id === +$('part').value + 1) || jobs[0];
      if (o.md !== 'banyak') {
        const V = vectors(pick.o);
        $('ds').hidden=false;$('dt').value=desmos(V,pick.o.n,Math.min(12,Math.max(1,Math.floor(+$('cp').value)||1)));$('dn').textContent=360*pick.o.n;
        if ($('ep').checked && !d3) spin(ctx, multi && !+box.value ? jobs.map(j => vectors(j.o)) : [V], g.S);
      }
      $('msg').textContent = `${multi ? jobs.length + ' bagian. ' : ''}${o.md === 'banyak' ? o.K + ' titik per bagian' : 'Satu gambar ' + secs + ' detik'}${cells ? ', ' + cells + ' blok terpasang' : ''}. Total ${blocks} command block penggambar. Selisih terbesar ${err.toFixed(2)} blok${err > 1 ? ' (besar: naikkan Detail atau cek Putaran t)' : ''}. Simulasi, belum diuji di game.`;
      rows.forEach(([name, text], i) => {
        const h = document.createElement('div'), t = document.createElement('textarea'), b = document.createElement('button');
        h.textContent = `${i + 1}. ${name}`; t.readOnly = true; t.value = text; t.rows = text.length > 200 ? 6 : 1; b.textContent = 'Salin';
        b.onclick = () => {
          t.select(); const ok = () => b.textContent = 'Tersalin';
          (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(ok, () => {try {document.execCommand('copy') && ok()} catch (e) { } })
        };
        const card = document.createElement('div'); card.className = 'cm'; h.append(b); card.append(h, t); $('list').append(card)
      });
    } catch (e) {if (e.perlu) return minta(e); hentikan(); $('msg').textContent = String(e.message || e)}
    if (dikerjakan) hentikan();
  }
  const EX = [['Hati', '16*sin(t)^3', '13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)', 1], ['Angka 8', 'sin(t)', '0.5*sin(2*t)', 1], ['Mawar 5 kelopak', 'cos(5*t)*cos(t)', 'cos(5*t)*sin(t)', 1], ['Bintang lengkung', 'cos(t)^7', 'sin(t)^7', 1], ['Spirograf 16,3,6', '13*cos(t)+6*cos(13*t/3)', '13*sin(t)-6*sin(13*t/3)', 3], ['Kucing', '-(721*sin(t))/4+196/3*sin(2*t)-86/3*sin(3*t)-131/2*sin(4*t)+477/14*sin(5*t)+27*sin(6*t)-29/2*sin(7*t)+68/5*sin(8*t)+1/10*sin(9*t)+23/4*sin(10*t)-19/2*sin(12*t)-85/21*sin(13*t)+2/3*sin(14*t)+27/5*sin(15*t)+7/4*sin(16*t)+17/9*sin(17*t)-4*sin(18*t)-1/2*sin(19*t)+1/6*sin(20*t)+6/7*sin(21*t)-1/8*sin(22*t)+1/3*sin(23*t)+3/2*sin(24*t)+13/5*sin(25*t)+sin(26*t)-2*sin(27*t)+3/5*sin(28*t)-1/5*sin(29*t)+1/5*sin(30*t)+(2337*cos(t))/8-43/5*cos(2*t)+322/5*cos(3*t)-117/5*cos(4*t)-26/5*cos(5*t)-23/3*cos(6*t)+143/4*cos(7*t)-11/4*cos(8*t)-31/3*cos(9*t)-13/4*cos(10*t)-9/2*cos(11*t)+41/20*cos(12*t)+8*cos(13*t)+2/3*cos(14*t)+6*cos(15*t)+17/4*cos(16*t)-3/2*cos(17*t)-29/10*cos(18*t)+11/6*cos(19*t)+12/5*cos(20*t)+3/2*cos(21*t)+11/12*cos(22*t)-4/5*cos(23*t)+cos(24*t)+17/8*cos(25*t)-7/2*cos(26*t)-5/6*cos(27*t)-11/10*cos(28*t)+1/2*cos(29*t)-1/5*cos(30*t)', '-(637*sin(t))/2-188/5*sin(2*t)-11/7*sin(3*t)-12/5*sin(4*t)+11/3*sin(5*t)-37/4*sin(6*t)+8/3*sin(7*t)+65/6*sin(8*t)-32/5*sin(9*t)-41/4*sin(10*t)-38/3*sin(11*t)-47/8*sin(12*t)+5/4*sin(13*t)-41/7*sin(14*t)-7/3*sin(15*t)-13/7*sin(16*t)+17/4*sin(17*t)-9/4*sin(18*t)+8/9*sin(19*t)+3/5*sin(20*t)-2/5*sin(21*t)+4/3*sin(22*t)+1/3*sin(23*t)+3/5*sin(24*t)-3/5*sin(25*t)+6/5*sin(26*t)-1/5*sin(27*t)+10/9*sin(28*t)+1/3*sin(29*t)-3/4*sin(30*t)-(125*cos(t))/2-521/9*cos(2*t)-359/3*cos(3*t)+47/3*cos(4*t)-33/2*cos(5*t)-5/4*cos(6*t)+31/8*cos(7*t)+9/10*cos(8*t)-119/4*cos(9*t)-17/2*cos(10*t)+22/3*cos(11*t)+15/4*cos(12*t)-5/2*cos(13*t)+19/6*cos(14*t)+7/4*cos(15*t)+31/4*cos(16*t)-cos(17*t)+11/10*cos(18*t)-2/3*cos(19*t)+13/3*cos(20*t)-5/4*cos(21*t)+2/3*cos(22*t)+1/4*cos(23*t)+5/6*cos(24*t)+3/4*cos(26*t)-1/2*cos(27*t)-1/10*cos(28*t)-1/3*cos(29*t)-1/19*cos(30*t)', 1, 30]];
  EX.forEach((e, i) => $('ex').add(new Option(e[0], i)));
  const pick = () => {const e = EX[$('ex').value]; $('fx').value = e[1]; $('fy').value = e[2]; $('n').value = e[3]; $('N').value = e[4] || 16; draw()};
  let wait; document.querySelectorAll('input,select,textarea').forEach(e => e.oninput = () => {clearTimeout(wait); wait = setTimeout(draw, 300)});
  $('jp').oninput=()=>{const k=Math.min(100,Math.floor(+$('jp').value));if(k>=1){$('sa').value=Array.from({length:k},(_,i)=>+(360*i/k).toFixed(2)).join(', ');draw()}};
$('ex').oninput = pick;
  ['n', 'N', 'sz'].forEach(i => {
    const e = $(i);
    e.onkeydown = k => {if (k.key === '-' || k.key === '+' || k.key === 'e') k.preventDefault()};
    e.onchange = () => {if (e.value !== '') e.value = Math.min(+e.max, Math.max(+e.min, +e.value)); draw()};
  });
  new MutationObserver(draw).observe(document.documentElement, {attributes: true});
  matchMedia('(prefers-color-scheme:dark)').onchange = draw;
// ===== banyak bagian =====
var parts=[[]],cur=0,autoParts=[],PARTS=[];
var COLORS=['#c2326b','#1f8fbf','#d9821b','#3a9d4f','#8a5cd6','#8c6d3f'];
// semua bagian berisi, lengkap dengan nomornya
var PCOL=[];   // warna pilihan pengguna per bagian
const colorOf=i=>PCOL[i]||COLORS[i%COLORS.length];
// daftar bagian di bawah area gambar: pilih bagian dan ganti warnanya
function partList(count,sel){
  const box=$('plist');if(!box)return;const key=count+':'+sel+':'+Array.from({length:count},(_,i)=>colorOf(i)).join();
  if(box.dataset.key===key||box.contains(document.activeElement)&&document.activeElement.type==='color')return;box.dataset.key=key;box.textContent='';
  for(let i=0;i<count;i++){
    const chip=document.createElement('span'),col=document.createElement('input'),b=document.createElement('button');
    chip.className='chip'+(i===sel?' on':'');col.type='color';col.value=colorOf(i);col.setAttribute('aria-label','Warna bagian '+(i+1));b.type='button';b.textContent='Bagian '+(i+1);b.setAttribute('aria-pressed',i===sel);
    col.oninput=()=>{PCOL[i]=col.value;refresh()};col.onchange=()=>{PCOL[i]=col.value;col.blur();refresh();draw()};
    b.onclick=()=>{$('part').value=i;$('part').oninput();b.blur()};
    chip.append(col,b);box.append(chip);
  }
}
const shapes=()=>($('im').value==='auto'?autoParts:parts.map(s=>s.flat())).map((P,i)=>({id:i+1,P})).filter(s=>s.P.length>=3);
// satu pusat dan satu skala untuk semua bagian supaya posisinya tetap pas
function buildParts(list){
  const all=list.flatMap(s=>s.P);if(!all.length)return[];
  const mid=c=>(Math.min(...all.map(p=>p[c]))+Math.max(...all.map(p=>p[c])))/2,c=[mid(0),mid(1)];
  const far=Math.max(...all.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])));
  return list.map(s=>({id:s.id,...toPath(s.P,c),far})).filter(p=>p.x);
}
// ===== posisi (absolut / entity), rotasi bebas, putaran, dan pratinjau 3D =====
const rad=Math.PI/180;
const mul=(A,B)=>A.map(r=>[0,1,2].map(j=>r[0]*B[0][j]+r[1]*B[1][j]+r[2]*B[2][j]));
const ap=(M,p)=>M.map(r=>r[0]*p[0]+r[1]*p[1]+r[2]*p[2]);
const RX=a=>{const c=Math.cos(a*rad),s=Math.sin(a*rad);return[[1,0,0],[0,c,-s],[0,s,c]]};
const RY=a=>{const c=Math.cos(a*rad),s=Math.sin(a*rad);return[[c,0,s],[0,1,0],[-s,0,c]]};
// urutan: putar di bidang gambar, miringkan (sumbu X), putar arah (sumbu Y)
const tiltMatrix=(phi,rx,ry)=>mul(RY(ry),mul(RX(rx),RY(phi)));
// rotasi M = dua pencerminan setengah putaran; hasilnya dua arah [yaw,pitch] untuk 'rotated'
function halfTurns(M){
  const th=Math.acos(Math.min(1,Math.max(-1,(M[0][0]+M[1][1]+M[2][2]-1)/2)));if(th<1e-6)return[];
  const unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  let n;
  if(Math.PI-th>1e-3)n=unit([M[2][1]-M[1][2],M[0][2]-M[2][0],M[1][0]-M[0][1]]);
  else{const i=[0,1,2].sort((a,b)=>M[b][b]-M[a][a])[0];n=unit([0,1,2].map(j=>M[j][i]+(i===j?1:0)))}
  const u=unit(cross(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0])),w=cross(n,u),h=th/2,u2=u.map((x,i)=>x*Math.cos(h)+w[i]*Math.sin(h));
  const ang=v=>[+(Math.atan2(-v[0],v[2])/rad).toFixed(4),+(-Math.asin(Math.max(-1,Math.min(1,v[1])))/rad).toFixed(4)];
  return[ang(u),ang(u2)];
}
const num0=i=>{const v=+$(i).value;return Number.isFinite(v)?v:0};
const entSel=()=>`@e[name=${$('en').value.trim().replace(/[^\w.]/g,'')||'central'}]`;
// bagian akhir command: (pindah ke entity) -> putaran -> kemiringan -> pusat/offset
function tail(o){
  const ent=$('cm').value==='ent',sel=entSel(),target=ent?`facing entity ${sel} feet`:'facing 0 0 0';
  let sg=-1;const mirror=r=>{sg=-sg;return`${r} positioned ^^^${sg*BIG} ${target} positioned ^^^${2*BIG} ${r} positioned ^^^${sg*BIG}`};
  const spin=()=>mirror('rotated 0 0')+' '+mirror('rotated as @e[name=putar]'),mode=$('sp').value;
  const out=[];
  if(ent)out.push(`facing 0 ~${BIG} 0 positioned as ${sel} positioned ^^^-${BIG} positioned ~~${BIG}~`);
  if(mode==='roda')out.push(spin());
  halfTurns(tiltMatrix(num0('rz'),num0('rx'),num0('ry'))).forEach(([y,p])=>out.push(mirror(`rotated ${y} ${p}`)));
  if(mode==='meja')out.push(spin());
  const f=v=>{v=+v.toFixed(4);return v?'~'+v:'~'},off3=['ox','oy','oz'].map(num0);
  const base=ent?[0,0,0]:[o.X,o.Y,o.Z];
  out.push(`positioned ${base.map((b,i)=>f(b+off3[i])).join('')}`);
  return out.join(' ');
}
// --- pratinjau 3D (proyeksi tegak; geser untuk memutar kamera) ---
var SHAPES=[],CAM={az:35,el:25},loop3=0;
function show3d(){
  cancelAnimationFrame(loop3);if($('vw').value!=='3d')return;
  const cv=$('c3'),c=cv.getContext('2d'),css=getComputedStyle(document.documentElement),t0=performance.now();
  const ent=$('cm').value==='ent',off3=['ox','oy','oz'].map(num0),M=tiltMatrix(num0('rz'),num0('rx'),num0('ry')),mode=$('sp').value,speed=num0('sps')*20;
  const R=Math.max(4,...SHAPES.flatMap(s=>s.pts.map(([x,y])=>Math.hypot(x,y))))+Math.hypot(...off3),S=340/(R*1.15);
  const frame=now=>{
    const view=mul(RX(CAM.el),RY(-CAM.az)),pr=p=>{const q=ap(view,p);return[400+q[0]*S,400-q[1]*S]};
    c.clearRect(0,0,800,800);c.lineWidth=1;c.strokeStyle=css.getPropertyValue('--ln');
    const line=(a,b)=>{c.beginPath();c.moveTo(...pr(a));c.lineTo(...pr(b));c.stroke()};
    for(let i=-5;i<=5;i++){const v=i*R/5;line([v,0,-R],[v,0,R]);line([-R,0,v],[R,0,v])}
    c.font='bold 18px system-ui';
    [['X',[R,0,0],'#d0483e'],['Y',[0,R,0],'#3a9d4f'],['Z',[0,0,R],'#2f7fd0']].forEach(([n,a,col])=>{c.strokeStyle=c.fillStyle=col;c.lineWidth=2;line([0,0,0],a);c.fillText(n+'+',...pr(a))});
    const sp=mode==='none'?[[1,0,0],[0,1,0],[0,0,1]]:RY(-speed*(now-t0)/1000);
    const W=mode==='roda'?mul(M,sp):mode==='meja'?mul(sp,M):M;
    SHAPES.forEach(s=>{c.strokeStyle=c.fillStyle=s.color;c.lineWidth=3;c.lineJoin='round';
      const P=s.pts.map(([x,y])=>{const w=ap(W,[x,0,-y]);return pr([w[0]+off3[0],w[1]+off3[1],w[2]+off3[2]])});
      if(s.many)P.forEach(p=>{c.beginPath();c.arc(...p,3.5,0,7);c.fill()});
      else{c.beginPath();P.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));c.stroke()}});
    c.fillStyle=css.getPropertyValue('--ink');c.beginPath();c.arc(...pr([0,0,0]),5,0,7);c.fill();
    c.fillText(ent?'entity '+entSel().slice(8,-1):'pusat',405,420);
    loop3=requestAnimationFrame(frame);
  };
  loop3=requestAnimationFrame(frame);
}
function setupView(){
  $('t2').onclick=()=>{$('vw').value='2d';draw()};$('t3').onclick=()=>{$('vw').value='3d';draw()};
  const cv=$('c3');let last=null;
  cv.onpointerdown=e=>{last=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!last)return;CAM.az=CAM.az-(e.clientX-last[0])*.5;CAM.el=Math.max(-90,Math.min(90,CAM.el+(e.clientY-last[1])*.5));last=[e.clientX,e.clientY]};
  cv.onpointerup=cv.onpointercancel=()=>last=null;
  $('sp').oninput=()=>{if($('sp').value!=='none')$('vw').value='3d';draw()};   // langsung tampilkan 3D agar putarannya terlihat
  $('pl').oninput=()=>{const p={XZ:[0,0,0],XY:[90,0,0],ZY:[90,-90,0]}[$('pl').value];if(p){$('rx').value=p[0];$('ry').value=p[1];$('rz').value=p[2]}draw()};
  ['rx','ry','rz'].forEach(i=>$(i).oninput=()=>{$('pl').value='bebas';draw()});
}
  setupView();
  pick();
// ===== bentuk dari gambar =====
let PATH=null,IMG=null,strokes=[],autoPts=null;
// garis pinggir bagian terbesar pada mask (penelusuran tetangga Moore)
function contour(mask,W,H){
  const seen=new Uint8Array(W*H);let best=[],n=0;
  for(let s=0;s<W*H;s++){if(!mask[s]||seen[s])continue;const q=[s];seen[s]=1;
    for(let i=0;i<q.length;i++){const x=q[i]%W,y=q[i]/W|0;for(const[u,v]of[[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){const k=v*W+u;if(u>=0&&v>=0&&u<W&&v<H&&mask[k]&&!seen[k]){seen[k]=1;q.push(k)}}}
    if(q.length>n){n=q.length;best=q}}
  if(n<10)return null;
  const on=new Set(best),at=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&on.has(y*W+x);
  const d=[[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1]],sx=best[0]%W,sy=best[0]/W|0,out=[];
  let x=sx,y=sy,b=0,first=null;
  for(let it=0;it<8*n;it++){let j=1;for(;j<=8;j++){const k=(b+j)%8;if(at(x+d[k][0],y+d[k][1]))break}
    if(j>8)break;const k=(b+j)%8,nx=x+d[k][0],ny=y+d[k][1],key=nx+','+ny;
    if(x===sx&&y===sy){if(first===null)first=key;else if(key===first)break}
    out.push([x,y]);const p=d[(k+7)%8];b=d.findIndex(v=>v[0]===x+p[0]-nx&&v[1]===y+p[1]-ny);x=nx;y=ny}
  return out;
}
// titik berurutan -> x(t), y(t) dengan jarak sama sepanjang garis (y dibalik agar tegak)
function toPath(P,c){
  if(!P||P.length<3)return null;
  const Q=[...P,P[0]],len=[0];for(let i=1;i<Q.length;i++)len.push(len[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));
  const total=len[len.length-1];if(!total)return null;
  const S=[];for(let k=0,i=1;k<720;k++){const s=total*k/720;while(len[i]<s)i++;const r=(s-len[i-1])/(len[i]-len[i-1]||1);S.push([0,1].map(c=>Q[i-1][c]+(Q[i][c]-Q[i-1][c])*r))}
  const mid=c=>(Math.min(...S.map(p=>p[c]))+Math.max(...S.map(p=>p[c])))/2,cx=c?c[0]:mid(0),cy=c?c[1]:mid(1);
  return{x:{S,sumbu:0,c:cx},y:{S,sumbu:1,c:cy}};
}
function detect(){
  const cv=document.createElement('canvas'),W=cv.width=$('tc').width*2,H=cv.height=$('tc').height*2,c=cv.getContext('2d');
  c.drawImage(IMG,0,0,W,H);const a=c.getImageData(0,0,W,H).data,g=[];let clear=false;
  for(let i=0;i<W*H;i++){g.push(.3*a[4*i]+.6*a[4*i+1]+.1*a[4*i+2]);if(a[4*i+3]<128)clear=true}
  const th=+$('th').value,dark=g.map(v=>v<th);
  let edge=0,m=0;for(let x=0;x<W;x++)for(const y of[0,H-1]){edge+=dark[y*W+x];m++}
  const inv=(edge>m/2)!==$('inv').checked;   // latar = warna yang dominan di tepi atas dan bawah
  const mask=g.map((v,i)=>clear?a[4*i+3]>=128:dark[i]!==inv);
  autoParts=outlines(mask,W,H,+$('minp').value/100,$('holes').checked).map(o=>o.map(([x,y])=>[(x+.5)/2,(y+.5)/2]));
}
// garis luar tiap bagian, dari yang terbesar; bagian yang terlalu kecil diabaikan
function outlines(mask,W,H,frac,holes){
  const out=[];let first=0;
  const flood=(m,start)=>{const q=[start];m[start]=false;for(let i=0;i<q.length;i++){const x=q[i]%W,y=q[i]/W|0;for(const[u,v]of[[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){const k=v*W+u;if(u>=0&&v>=0&&u<W&&v<H&&m[k]){m[k]=false;q.push(k)}}}return q.length};
  const take=(m,min,max)=>{while(out.length<max){const o=contour(m,W,H);if(!o)break;const n=flood(m,o[0][1]*W+o[0][0]);if(!first)first=n;else if(n<min())break;out.push(o)}};
  take(mask.slice(),()=>first*frac,holes?15:12);
  if(holes){   // lubang: daerah latar yang tidak tersambung ke tepi gambar
    const m=mask.map(v=>!v);
    for(let x=0;x<W;x++)for(const y of[0,H-1])if(m[y*W+x])flood(m,y*W+x);
    for(let y=0;y<H;y++)for(const x of[0,W-1])if(m[y*W+x])flood(m,y*W+x);
    take(m,()=>Math.max(60,first*frac/40),30);
  }
  return out;
}
let history=[],erased=false,cursor=null;
// hapus bagian goresan di dalam lingkaran; sisa goresan terpotong menjadi beberapa bagian
function erase(list,x,y,r){
  const out=[];
  for(const s of list){
    const d=[s[0]],gap=Math.min(3,r/3);for(let i=1;i<s.length;i++){const a=s[i-1],b=s[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/gap)||1;for(let k=1;k<=n;k++)d.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}
    let run=[];for(const p of d){if(Math.hypot(p[0]-x,p[1]-y)>r)run.push(p);else{if(run.length>1)out.push(run);run=[]}}
    if(run.length>1)out.push(run);
  }
  return out;
}
// goresan baru sesudah menghapus diselipkan di celah yang paling cocok (arahnya boleh dibalik)
function insert(list,s){
  if(!list.length)return[s];
  const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);let best;
  for(let i=1;i<=list.length;i++){const a=list[i-1][list[i-1].length-1],b=list[i%list.length][0];
    for(const t of[s,[...s].reverse()]){const c=d(a,t[0])+d(t[t.length-1],b)-d(a,b);if(!best||c<best.c)best={c,i,t}}}
  return[...list.slice(0,best.i),best.t,...list.slice(best.i)];
}
// tampilan jiplak: zoom, putar, geser. Hanya cara melihat; titik disimpan dalam koordinat gambar asli.
let view={z:1,a:0,x:0,y:0};
const home=()=>{view={z:1,a:0,x:$('tc').width/2,y:$('tc').height/2};$('zm').value=1;$('rot').value=0};
const toImage=([sx,sy],v,W,H)=>{const dx=(sx-W/2)/v.z,dy=(sy-H/2)/v.z,c=Math.cos(v.a),s=Math.sin(v.a);return[v.x+dx*c+dy*s,v.y-dx*s+dy*c]};
function refresh(){
  const cv=$('tc'),c=cv.getContext('2d'),auto=$('im').value==='auto',css=getComputedStyle(document.documentElement),z=view.z;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
  c.translate(cv.width/2,cv.height/2);c.rotate(view.a);c.scale(z,z);c.translate(-view.x,-view.y);
  c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle=css.getPropertyValue('--pn');c.fillRect(0,0,cv.width,cv.height);c.restore();
  if(IMG){c.globalAlpha=.6;c.drawImage(IMG,0,0,cv.width,cv.height);c.globalAlpha=1}
  if(!$('gr')||$('gr').value==='kotak')drawGrid(c,cv,css);
  if(IMG){c.strokeStyle=css.getPropertyValue('--ac');c.lineWidth=3/z;c.strokeRect(0,0,cv.width,cv.height)}
  if(!auto)parts[cur]=strokes;
  const count=auto?autoParts.length:parts.length,sel=$('part');
  if(sel.options.length!==count){const old=+sel.value||0;sel.textContent='';for(let i=0;i<count;i++)sel.add(new Option('Bagian '+(i+1),i));sel.value=Math.min(old,Math.max(0,count-1))}
  if(!auto)sel.value=cur;
  PARTS=buildParts(shapes());
  const line=s=>{c.beginPath();s.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y))};
  (auto?autoParts.map(p=>[p]):parts).forEach((list,i)=>{
    const P=list.flat();if(!P.length)return;
    const active=i===+sel.value;c.strokeStyle=c.fillStyle=colorOf(i);line(P);c.closePath();
    if(auto){c.lineWidth=(active?4:2.5)/z;c.stroke()}
    else{c.globalAlpha=.6;c.setLineDash([6/z,6/z]);c.lineWidth=1.5/z;c.stroke();c.setLineDash([]);c.globalAlpha=1;const pw=+($('pw')?.value||4);c.lineWidth=(active?pw:pw*.7)/z;c.lineCap=c.lineJoin='round';for(const s of list){line(s);c.stroke()}}
  });
  if(!auto&&$('tool').value==='pilih'&&strokes.flat().length){const[x0,y0,x1,y1]=boxOf(strokes.flat());c.strokeStyle=css.getPropertyValue('--ink');c.lineWidth=1.5/z;c.setLineDash([5/z,4/z]);c.strokeRect(x0-6/z,y0-6/z,x1-x0+12/z,y1-y0+12/z);c.setLineDash([])}
  if(!auto&&cursor&&$('tool').value==='hapus'){c.lineWidth=1.5/z;c.strokeStyle=css.getPropertyValue('--ac');c.beginPath();c.arc(cursor[0],cursor[1],$('er').value/z,0,7);c.stroke()}
  if($('skala'))scaleNote();
  partList(count,+sel.value);
}
function source(){
  const img=$('src').value==='gambar',auto=$('im').value==='auto';
  ['ex','fx','fy','n'].forEach(i=>$(i).parentElement.hidden=img);
  $('ip').hidden=$('tp').hidden=!img;$('ao').hidden=!auto;$('mo').hidden=auto;
  if(img){if(auto&&IMG)detect();refresh()}
  draw();
}
function setupImage(){
  const cv=$('tc'),touch=new Map();let down=false,stroke=null,drag=null,pinch=null;
  const screen=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
  const pos=e=>toImage(screen(e),view,cv.width,cv.height);
  const inside=([x,y])=>IMG?[Math.min(cv.width,Math.max(0,x)),Math.min(cv.height,Math.max(0,y))]:[x,y];let start=null,move=null;
  // ubah zoom/putar sambil menjaga titik gambar 'q' tetap berada di posisi layar 's'
  const place=(q,s,z,a)=>{view={z:Math.min(12,Math.max(.1,z)),a,x:0,y:0};const p=toImage(s,view,cv.width,cv.height);view.x=q[0]-p[0];view.y=q[1]-p[1];
    $('zm').value=view.z;$('rot').value=((view.a*180/Math.PI)%360+540)%360-180;refresh()};
  const mid=()=>{const[a,b]=[...touch.values()];return{s:[(a[0]+b[0])/2,(a[1]+b[1])/2],d:Math.hypot(b[0]-a[0],b[1]-a[1])||1,g:Math.atan2(b[1]-a[1],b[0]-a[0])}};
  const rub=p=>{const next=erase(strokes,p[0],p[1],$('er').value/view.z);if(JSON.stringify(next)!==JSON.stringify(strokes)){strokes=next;erased=true}};
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);stroke=null;touch.set(e.pointerId,screen(e));
    if(touch.size===2){   // dua jari: batalkan goresan yang baru mulai, lalu cubit/putar
      if(down){back();down=false;stroke=null}
      drag=null;const m=mid();pinch={...m,q:toImage(m.s,view,cv.width,cv.height),z:view.z,a:view.a};return}
    if(touch.size>2)return;
    if($('im').value!=='manual')return;const tool=$('tool').value;cursor=inside(pos(e));
    if(tool==='pilih'){const i=hitPart(pos(e),15/view.z);if(i<0)return;parts[cur]=strokes;cur=i;strokes=parts[cur];save();down=true;move=cursor;$('part').value=cur;refresh();return}
    save();down=true;start=cursor;
    // kotak dan elips selalu menjadi bagian sendiri
    if((tool==='kotak'||tool==='elips')&&strokes.flat().length){parts[cur]=strokes;parts.push([]);cur=parts.length-1;strokes=parts[cur];erased=false}
    if(tool==='hapus')rub(cursor);else{stroke=[cursor];strokes=[...strokes,stroke]}refresh()};
  cv.onpointermove=e=>{if(touch.has(e.pointerId))touch.set(e.pointerId,screen(e));
    if(pinch&&touch.size===2){const m=mid();place(pinch.q,m.s,pinch.z*m.d/pinch.d,pinch.a+m.g-pinch.g);return}
    if(drag){place(drag.q,screen(e),view.z,view.a);return}
    let p=pos(e);
    if($('im').value==='manual'&&$('tool').value==='pilih'){if(down){p=inside(p);const dx=p[0]-move[0],dy=p[1]-move[1];move=p;strokes=mapStrokes(strokes,([x,y])=>[x+dx,y+dy]);refresh()}return}
    if($('im').value==='manual'&&['garis','kotak','elips'].includes($('tool').value)){if(down){const next=shapePoints($('tool').value,start,inside(p));stroke.length=0;stroke.push(...next);refresh()}return}
    p=inside(p);
    if($('im').value==='manual'&&$('tool').value==='hapus'){cursor=p;if(down)rub(p);refresh();return}
    if(!down)return;const l=stroke[stroke.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])*view.z>2){stroke.push(p);refresh()}};
  cv.onpointerup=cv.onpointercancel=e=>{touch.delete(e.pointerId);if(touch.size<2)pinch=null;drag=null;if(!down)return;down=false;
    if(stroke&&stroke.length<2){back();stroke=null;refresh();return}
    if(['pena','garis'].includes($('tool').value)&&erased&&stroke&&stroke.length>1)strokes=insert(strokes.filter(s=>s!==stroke),stroke);
    stroke=null;refresh();draw()};
  cv.onpointerleave=()=>{cursor=null;refresh()};
  cv.addEventListener('wheel',e=>{e.preventDefault();const s=screen(e);place(toImage(s,view,cv.width,cv.height),s,view.z*Math.exp(-e.deltaY*.0015),view.a)},{passive:false});
  const center=(z,a)=>place([view.x,view.y],[cv.width/2,cv.height/2],z,a);
  $('undo').onclick=()=>{if(back()){refresh();draw()}};
  $('wipe').onclick=()=>{save();strokes=[];erased=false;refresh();draw()};
  $('fit').onclick=()=>{home();refresh()};
  const openImage=async file=>{if(!file)return;
    try{IMG=await createImageBitmap(file)}catch(e){$('msg').textContent='Gambar tidak bisa dibuka. Coba file PNG atau JPG.';return}
    const k=600/Math.max(IMG.width,IMG.height);cv.width=Math.max(2,Math.round(IMG.width*k));cv.height=Math.max(2,Math.round(IMG.height*k));
    strokes=[];parts=[strokes];cur=0;history=[];erased=false;autoParts=[];$('part').textContent='';home();source()};
  $('file').oninput=()=>openImage($('file').files[0]);
  // tempel gambar: Ctrl+V di mana saja, atau tekan lama di kotak 'Tempel' (HP)
  document.addEventListener('paste',e=>{const data=e.clipboardData;if(!data)return;
    const item=[...data.items].find(i=>i.kind==='file'&&i.type.startsWith('image/'));
    if(!item){if(e.target===$('pb')){e.preventDefault();$('msg').textContent='Papan klip tidak berisi gambar. Salin gambarnya (bukan tautannya), lalu tempel lagi.'}return}
    e.preventDefault();const blob=item.getAsFile();
    if($('src').value!=='gambar'){$('src').value='gambar';$('n').value=1;$('N').value=30;source()}
    openImage(blob)});
  // teks data:image/... berisi gambarnya sendiri: diurai langsung tanpa jaringan
  const dataBlob=u=>{try{const i=u.indexOf(','),head=u.slice(0,i),raw=u.slice(i+1),bin=/;base64/i.test(head)?atob(raw.replace(/\s/g,'')):decodeURIComponent(raw);
    return i<0?null:new Blob([Uint8Array.from(bin,c=>c.charCodeAt(0))],{type:head.slice(5).split(';')[0]})}catch(e){return null}};
  // alamat data:image yang ditempel di mana saja juga dibuka
  document.addEventListener('paste',e=>{const t=(e.clipboardData?.getData('text')||'').trim();if(!/^data:image\//i.test(t)||e.target===$('url')||e.target===$('code'))return;
    const b=dataBlob(t);e.preventDefault();if(!b){$('msg').textContent='Teks gambarnya rusak. Salin ulang sampai habis.';return}
    if($('src').value!=='gambar'){$('src').value='gambar';$('n').value=1;$('N').value=30;source()}openImage(b)});
  $('pb').oninput=()=>{$('pb').textContent=''};
  $('get').onclick=async()=>{const u=$('url').value.trim();if(/^data:image\//i.test(u)){const b=dataBlob(u);if(b)await openImage(b);else $('msg').textContent='Teks gambarnya terpotong atau rusak. Salin ulang sampai habis.';return}if(!/^https?:/i.test(u)){$('msg').textContent='Isi alamat https:// atau teks data:image/...';return}
    try{const r=await fetch(u);if(!r.ok)throw 0;await openImage(await r.blob())}
    catch(e){$('msg').textContent='Alamat ini tidak bisa diambil: diblokir oleh halaman claude.ai atau oleh situs gambarnya. Salin gambarnya lalu tempel.'}};
  ['src','im','th','inv'].forEach(i=>$(i).oninput=()=>{if(i==='src'&&$('src').value==='gambar'){$('n').value=1;$('N').value=30}source()});
  $('er').oninput=()=>refresh();
  // joystick: makin jauh ditarik, makin cepat tampilan bergeser ke arah itu
  const joy=$('joy'),knob=$('knob');let push=null,run=0,prev=0;
  const lean=e=>{const r=joy.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,m=Math.hypot(dx,dy),k=m>34?34/m:1;push=[dx*k/34,dy*k/34];knob.style.transform=`translate(${dx*k}px,${dy*k}px)`};
  const step=now=>{if(!push)return;const sp=350*Math.min(.05,(now-prev)/1000);prev=now;const p=toImage([cv.width/2+push[0]*sp,cv.height/2+push[1]*sp],view,cv.width,cv.height);
    [view.x,view.y]=inside(p);refresh();run=requestAnimationFrame(step)};
  joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);lean(e);prev=performance.now();cancelAnimationFrame(run);run=requestAnimationFrame(step)};
  joy.onpointermove=e=>{if(push)lean(e)};
  joy.onpointerup=joy.onpointercancel=()=>{push=null;cancelAnimationFrame(run);knob.style.transform=''};
  $('zm').oninput=()=>center(+$('zm').value,view.a);
  $('rot').oninput=()=>center(view.z,$('rot').value*Math.PI/180);
  home();
}
// ===== editor: urungkan menyeluruh, bentuk siap pakai, pilih & ubah bagian =====
function save(){parts[cur]=strokes;history.push({parts:parts.slice(),cur,erased,pcol:PCOL.slice()});if(history.length>80)history.shift()}
function back(){const s=history.pop();if(!s)return false;parts=s.parts.slice();PCOL=s.pcol.slice();cur=s.cur;erased=s.erased;strokes=parts[cur];$('part').textContent='';return true}
// bentuk dari titik tekan a ke titik geser b
function shapePoints(tool,a,b){
  if(tool==='garis')return[a,b];
  if(tool==='kotak')return[a,[b[0],a[1]],b,[a[0],b[1]],a];
  const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,rx=Math.abs(b[0]-a[0])/2,ry=Math.abs(b[1]-a[1])/2;
  return Array.from({length:73},(_,i)=>[cx+rx*Math.cos(i*Math.PI/36),cy+ry*Math.sin(i*Math.PI/36)]);
}
const boxOf=P=>{const x=P.map(p=>p[0]),y=P.map(p=>p[1]);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};
// bagian yang kena ketuk: dekat garisnya, atau kotaknya yang paling kecil yang memuat titik itu
function hitPart(p,r){
  let near=-1,best=r,inside=-1,area=Infinity;
  parts.forEach((list,i)=>{const P=(i===cur?strokes:list).flat();if(!P.length)return;
    P.forEach(q=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<best){best=d;near=i}});
    const[x0,y0,x1,y1]=boxOf(P),a=(x1-x0)*(y1-y0);if(p[0]>=x0&&p[0]<=x1&&p[1]>=y0&&p[1]<=y1&&a<area){area=a;inside=i}});
  return near>=0?near:inside;
}
const mapStrokes=(list,fn)=>list.map(s=>s.map(fn));
// ubah bagian terpilih di sekitar titik tengahnya
function change(kind){
  if(!strokes.flat().length)return;save();
  if(kind==='copy'){parts.push(mapStrokes(strokes,([x,y])=>[x+25,y+25]));cur=parts.length-1;strokes=parts[cur];$('part').textContent=''}
  else{const[x0,y0,x1,y1]=boxOf(strokes.flat()),cx=(x0+x1)/2,cy=(y0+y1)/2,k={big:1.1,small:1/1.1}[kind]||1,a={left:-15,right:15}[kind]*Math.PI/180||0,fx=kind==='flipx'?-1:1,fy=kind==='flipy'?-1:1;
    strokes=mapStrokes(strokes,([x,y])=>{const u=(x-cx)*k*fx,v=(y-cy)*k*fy;return[cx+u*Math.cos(a)-v*Math.sin(a),cy+u*Math.sin(a)+v*Math.cos(a)]})}
  refresh();draw();
}
function blankCanvas(){
  const[w,h]=$('cs').value.split('x').map(Number),cv=$('tc');
  if(strokes.flat().length||parts.length>1)save();
  IMG=null;$('file').value='';cv.width=w;cv.height=h;parts=[[]];cur=0;strokes=parts[0];erased=false;autoParts=[];$('part').textContent='';
  $('src').value='gambar';$('im').value='manual';$('n').value=1;if(+$('N').value<30)$('N').value=30;home();source();
}
function setupEditor(){
  $('blank').onclick=blankCanvas;
  [['big','big'],['small','small'],['rl','left'],['rr','right'],['fx','flipx'],['fy','flipy'],['dup','copy']].forEach(([id,k])=>$('t_'+id).onclick=()=>change(k));
  $('tool').oninput=()=>{$('selbox').hidden=$('tool').value!=='pilih';refresh()};
  $('cs').oninput=null;
}
setupImage();
// ===== kanvas tak hingga, kisi bertingkat, tata letak alat, sembunyikan pengaturan =====
// kisi digambar ulang tiap zoom: garis selalu tajam dan makin rapat saat diperbesar
function drawGrid(c,cv,css){
  const z=view.z,Q=[[0,0],[cv.width,0],[0,cv.height],[cv.width,cv.height]].map(p=>toImage(p,view,cv.width,cv.height));
  let[x0,y0,x1,y1]=boxOf(Q);if(IMG){x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(cv.width,x1);y1=Math.min(cv.height,y1)}
  const step=gridStep(),line=c.strokeStyle=css.getPropertyValue('--ln');
  for(const[s,w,a]of[[step/5,.7,.55],[step,1.6,1]]){c.globalAlpha=a;c.lineWidth=w/z;c.beginPath();
    for(let x=Math.ceil(x0/s)*s;x<=x1;x+=s){c.moveTo(x,y0);c.lineTo(x,y1)}
    for(let y=Math.ceil(y0/s)*s;y<=y1;y+=s){c.moveTo(x0,y);c.lineTo(x1,y)}c.stroke()}
  c.globalAlpha=1;
}
const gridStep=()=>100*Math.pow(2,Math.round(Math.log2(1/view.z)));
function scaleNote(){
  const far=PARTS[0]&&PARTS[0].far,sz=+$('sz').value;
  $('skala').textContent=!far?'Gambar bebas: ukurannya otomatis disesuaikan dengan Ukuran (blok).':$('gr').value==='kotak'?`1 kotak besar = ${+(gridStep()*sz/far).toFixed(2)} blok di game (ukuran ${sz}).`:`Jarak terjauh dari pusat gambar = ${sz} blok di game.`;
}
// paskan tampilan ke seluruh gambar
function fitView(){
  const P=(($('im').value==='auto')?autoParts:parts.map(s=>s.flat())).flat(),cv=$('tc');home();
  if(!IMG&&P.length>1){const[a,b,c,d]=boxOf(P);view.x=(a+c)/2;view.y=(b+d)/2;view.z=Math.min(12,Math.max(.1,.85*Math.min(cv.width/(c-a||1),cv.height/(d-b||1))));$('zm').value=view.z}
  refresh();
}
function setupLayout(){
  const tp=$('tp'),cv=$('tc'),bar=document.createElement('div'),box=document.createElement('div'),note=document.createElement('p');
  bar.id='bar';box.id='tcbox';const pl=document.createElement('div');pl.id='plist';note.id='skala';
  // alat dipindah ke atas area gambar, joystick menempel di pojoknya
  const lab=i=>$(i).closest('label');
  bar.innerHTML='<label>Latar<select id="gr"><option value="kotak">Kotak-kotak</option><option value="polos">Polos</option></select></label><label>Tebal pena<input id="pw" type="range" min="1" max="30" value="4"></label>';
  bar.prepend(lab('part'));bar.append(lab('zm'),lab('rot'),$('fit'),$('mo'));
  $('joy').previousElementSibling.remove();cv.before(bar,box);box.append(cv,$('joy'));box.after(pl,note);
  $('zm').min=.1;$('zm').max=12;
  $('gr').oninput=$('pw').oninput=()=>{refresh();scaleNote()};
  $('fit').onclick=fitView;
  const t=document.createElement('button');t.id='side';t.type='button';
  const set=full=>{document.body.classList.toggle('full',full);t.textContent=full?'☰ Tampilkan pengaturan':'✕ Sembunyikan pengaturan';t.setAttribute('aria-expanded',!full)};
  t.onclick=()=>set(!document.body.classList.contains('full'));set(true);document.querySelector('header').append(t);
  // tinggi judul dipakai laci pengaturan di HP
  new ResizeObserver(()=>document.documentElement.style.setProperty('--hh',document.querySelector('header').offsetHeight+'px')).observe(document.querySelector('header'));
}
setupEditor();
setupLayout();

// ===== simpan dan muat =====
const KEYS=['src','fx','fy','n','N','sz','pl','X','Y','Z','md','K','m','lim','jp','sa','cp','im','th','minp','vw','rx','ry','rz','sp','sps','cm','en','ox','oy','oz'],STORE='cct-bentuk';
const round=list=>list&&list.map(p=>p.map(v=>Math.round(v*100)/100));
function snapshot(){
  const d={v:1,set:{},pcol:PCOL.slice(),holes:$('holes').checked,inv:$('inv').checked,W:$('tc').width,H:$('tc').height,strokes:strokes.map(round),auto:round(autoParts[0]),parts:parts.map(s=>s.map(round)),autos:autoParts.map(round),cur};
  KEYS.forEach(k=>d.set[k]=$(k).value);return d;
}
function restore(d){
  const pts=l=>Array.isArray(l)&&l.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
  if(!d||d.v!==1||!d.set||!Array.isArray(d.strokes)||!d.strokes.every(pts)||(d.auto&&!pts(d.auto))||!(d.W>0&&d.W<=1200&&d.H>0&&d.H<=1200))throw 0;
  IMG=null;$('file').value='';KEYS.forEach(k=>{if(d.set[k]!==undefined)$(k).value=d.set[k]});$('inv').checked=!!d.inv;$('holes').checked=!!d.holes;PCOL=Array.isArray(d.pcol)?d.pcol.map(v=>/^#[0-9a-f]{6}$/i.test(v)?v:undefined):[];
  $('tc').width=d.W;$('tc').height=d.H;if(d.parts&&!(Array.isArray(d.parts)&&d.parts.every(s=>Array.isArray(s)&&s.every(pts))))throw 0;
  if(d.autos&&!(Array.isArray(d.autos)&&d.autos.every(pts)))throw 0;
  parts=d.parts&&d.parts.length?d.parts:[d.strokes];cur=d.cur>0&&d.cur<parts.length?Math.floor(d.cur):0;strokes=parts[cur];autoParts=d.autos||(d.auto?[d.auto]:[]);$('part').textContent='';history=[];erased=strokes.length>0;home();source();
}
const say=t=>$('sm').textContent=t;
const saved=()=>{try{return JSON.parse(localStorage.getItem(STORE))||{}}catch(e){return{}}};
const keep=all=>{try{localStorage.setItem(STORE,JSON.stringify(all));return true}catch(e){say('Browser menolak menyimpan. Pakai kode simpanan.');return false}};
const list=pick=>{$('sl').textContent='';Object.keys(saved()).forEach(n=>$('sl').add(new Option(n,n)));if(pick)$('sl').value=pick};
$('save').onclick=()=>{const name=$('sn').value.trim()||'tanpa nama',all=saved(),old=Object.hasOwn(all,name);all[name]=snapshot();if(keep(all)){list(name);say((old?'Ditimpa: ':'Tersimpan: ')+name)}};
$('load').onclick=()=>{try{restore(saved()[$('sl').value]);$('sn').value=$('sl').value;say('Dimuat: '+$('sl').value)}catch(e){say('Tidak ada simpanan yang bisa dimuat.')}};
let sure='';
$('del').onclick=()=>{const n=$('sl').value;if(!n)return;if(sure!==n){sure=n;say('Tekan Hapus sekali lagi untuk menghapus '+n);return}const all=saved();delete all[n];sure='';if(keep(all)){list();say('Dihapus: '+n)}};
$('exp').onclick=()=>{const t=JSON.stringify(snapshot());$('code').value=t;$('code').select();(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>say('Kode tersalin.'),()=>say('Salin kode di kotak secara manual.'))};
$('imp').onclick=()=>{try{restore(JSON.parse($('code').value));say('Kode dimuat.')}catch(e){say('Kode tidak valid atau tidak lengkap.')}};
$('edit').onclick=()=>{if(!autoParts.length){say('Belum ada hasil deteksi untuk diedit.');return}
  parts=autoParts.map(p=>[[...p,p[0]]]);cur=Math.min(+$('part').value||0,parts.length-1);strokes=parts[cur];history=[];erased=true;$('im').value='manual';source()};
$('part').oninput=()=>{if($('im').value==='manual'){parts[cur]=strokes;cur=+$('part').value;strokes=parts[cur];erased=strokes.length>0}refresh();draw()};
$('addp').onclick=()=>{parts[cur]=strokes;if(!strokes.length)return;parts.push([]);cur=parts.length-1;strokes=parts[cur];erased=false;refresh();draw()};
$('delp').onclick=()=>{save();parts.splice(cur,1);PCOL.splice(cur,1);if(!parts.length)parts=[[]];cur=Math.max(0,cur-1);strokes=parts[cur];erased=strokes.length>0;$('part').textContent='';refresh();draw()};
$('minp').oninput=$('holes').oninput=()=>source();
['sn','sl','code'].forEach(i=>$(i).oninput=null);
list();
