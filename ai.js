// Panel chat AI: di kiri (komputer) atau bawah (HP), pratinjau tetap terlihat
(() => {
const URL_WORKER = 'https://fourier-series.mryanz.workers.dev/';
const TEKS = {
  en: {hi: 'Ask me for a shape, e.g. "a 6-petal flower", then ask me to change it.', ph: 'Type a message…', send: 'Send', clear: 'Clear chat', close: 'Close', wait: 'Thinking…', drawn: '✓ Applied, you can edit it manually', bad: 'The AI settings could not be used: ', rate: 'Too many requests. Wait a minute.', fail: 'AI is unavailable right now. Try again later.'},
  id: {hi: 'Minta bentuk apa saja, mis. "bunga 6 kelopak", lalu minta aku mengubahnya.', ph: 'Tulis pesan…', send: 'Kirim', clear: 'Hapus chat', close: 'Tutup', wait: 'Berpikir…', drawn: '✓ Diterapkan, bisa kamu edit manual', bad: 'Pengaturan dari AI tidak bisa dipakai: ', rate: 'Terlalu sering. Tunggu semenit.', fail: 'AI sedang tidak bisa dipakai. Coba lagi nanti.'},
};
const T = k => TEKS[document.documentElement.lang === 'id' ? 'id' : 'en'][k];
const el = id => document.getElementById(id);

const css = document.createElement('style');
css.textContent = `#aipanel{display:none}
body.ai aside{display:none!important}
body.ai #aipanel{display:block;min-height:0;grid-column:1;grid-row:1}
body.ai section{grid-row:1;grid-column:2}
body.ai main{grid-template-columns:380px minmax(0,1fr)!important}
@media(max-width:860px){
body.ai main{grid-template-columns:minmax(0,1fr)!important;padding-bottom:48dvh}
body.ai section{grid-column:1}
body.ai header span{display:none}
body.ai #c,body.ai #c3{max-width:min(100%,34dvh)}
body.ai #aipanel{position:fixed;left:0;right:0;bottom:0;height:48dvh;z-index:55;box-shadow:0 -8px 24px #0006}}`;
document.head.append(css);

const panel = document.createElement('div'); panel.id = 'aipanel';
document.querySelector('main').prepend(panel);
const root = panel.attachShadow({mode: 'open'}); // shadow DOM: lang.js tidak menerjemahkan isi chat
root.innerHTML = `<style>
.box{display:flex;flex-direction:column;height:100%;background:var(--pn);border-right:1px solid var(--ln);box-sizing:border-box}
.top,.bot{display:flex;gap:8px;padding:10px;align-items:center}
.top b{flex:1}
.log{flex:1;overflow-y:auto;padding:0 10px;display:flex;flex-direction:column;gap:8px}
.m{padding:8px 11px;border-radius:12px;background:var(--code);white-space:pre-wrap;overflow-wrap:anywhere;max-width:88%;align-self:flex-start}
.u{align-self:flex-end;background:var(--ac);color:var(--acx)}
textarea{flex:1;resize:none;font:16px system-ui;color:var(--ink);background:var(--code);border:1px solid var(--ln);border-radius:8px;padding:8px}
button{font:inherit;color:var(--ink);background:var(--btn);border:1px solid var(--ln);border-radius:8px;padding:7px 12px;cursor:pointer}
</style><div class="box"><div class="top"><b>✨ AI</b><button id="clear"></button><button id="close"></button></div>
<div class="log"></div><div class="bot"><textarea rows="2" maxlength="600"></textarea><button id="send"></button></div></div>`;
const log = root.querySelector('.log'), input = root.querySelector('textarea'), btn = root.getElementById('send');

let chat = [];
try {chat = JSON.parse(localStorage.getItem('cct-chat')) || []} catch (e) {}
const save = () => {try {localStorage.setItem('cct-chat', JSON.stringify(chat.slice(-30)))} catch (e) {}};
function bubble(text, me) {
  const d = document.createElement('div'); d.className = me ? 'm u' : 'm'; d.textContent = text;
  log.append(d); log.scrollTop = log.scrollHeight; return d;
}
function render() {
  log.textContent = '';
  bubble(T('hi'));
  chat.forEach(m => bubble(m.content, m.role === 'user'));
  input.placeholder = T('ph'); btn.textContent = T('send');
  root.getElementById('clear').textContent = T('clear');
  root.getElementById('close').textContent = T('close');
}

// pengaturan yang boleh dibaca dan diubah AI (sama seperti isi kode simpanan)
const KEYS = ['src', 'md', 'fx', 'fy', 'fz', 'n', 'N', 'sz', 'pl', 'rx', 'ry', 'rz', 'X', 'Y', 'Z', 'ox', 'oy', 'oz', 'cm', 'en', 'K', 'jp', 'sa', 'ss', 'sv', 'sp', 'sps', 'cp', 'm', 'pt', 'lim', 'vw'];
const current = () => Object.fromEntries(KEYS.map(k => [k, el(k).type === 'checkbox' ? el(k).checked : el(k).value]));
// periksa satu nilai; lempar error kalau tidak boleh dipakai
function check(k, v) {
  const e = el(k);
  if (e.type === 'checkbox') return v === true || v === 'true';
  v = String(v);
  if (e.tagName === 'SELECT') {
    if (k === 'm' && /^setblock ~~~ [a-z0-9_:]+$/.test(v)) return el('m').options[1].value = v;
    if (![...e.options].some(o => o.value === v)) throw new Error(k + ' = ' + v);
  } else if (e.type === 'number' || e.type === 'range') {
    if (!Number.isFinite(+v) || v === '') throw new Error(k + ' = ' + v);
    return String(Math.min(e.max === '' ? Infinity : +e.max, Math.max(e.min === '' ? -Infinity : +e.min, +v)));
  }
  if (k === 'en' && !/^[\w .-]{1,32}$/.test(v)) throw new Error('entity name');
  if (k === 'sa' && !/^[-\d., ]{1,600}$/.test(v)) throw new Error('angles');
  if ((k === 'fx' || k === 'fz' || (k === 'fy' && v.trim()))) {
    const fn = parse(v); // parser simulator, tanpa eval
    for (let i = 0; i < 360; i++) if (!Number.isFinite(fn(i / 360 * 2 * Math.PI))) throw new Error(k + ': infinite value');
  }
  return v;
}
function apply(set) {
  // semua diperiksa dulu, supaya tidak ada perubahan setengah jalan
  const changes = KEYS.filter(k => set[k] !== undefined).map(k => [k, check(k, set[k])]);
  if (!changes.length) throw new Error('no usable settings');
  for (const [k, v] of changes) {
    if (el(k).type === 'checkbox') el(k).checked = v; else el(k).value = v;
    el(k).dispatchEvent(new Event('input', {bubbles: true})); el(k).dispatchEvent(new Event('change', {bubbles: true}));
  }
  const three = el('vw').value === '3d';
  draw();
  // di HP: geser supaya pratinjau berada tepat di bawah judul
  if (innerWidth <= 860) setTimeout(() => {const c = el(three ? 'c3' : 'c'); scrollBy(0, c.getBoundingClientRect().top - document.querySelector('header').offsetHeight - 8)}, 300);
  else window.scrollTo(0, 0);
}

async function ask(messages) {
  const r = await fetch(URL_WORKER, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({messages, current: current()})});
  if (!r.ok) throw new Error(r.status === 429 ? T('rate') : T('fail'));
  return r.json();
}
async function send() {
  const text = input.value.trim();
  if (!text || btn.disabled) return;
  input.value = ''; btn.disabled = true;
  chat.push({role: 'user', content: text}); bubble(text, true);
  const wait = bubble(T('wait'));
  try {
    let a = await ask(chat.slice(-12)), note = '';
    if (a.set) {
      try {apply(a.set); note = '\n' + T('drawn')}
      catch (first) { // satu kali minta perbaikan
        a = await ask([...chat.slice(-12), {role: 'user', content: `Your settings failed (${first.message}): ${JSON.stringify(a.set)}. Fix it.`}]);
        try {if (a.set) {apply(a.set); note = '\n' + T('drawn')}}
        catch (e) {note = '\n' + T('bad') + e.message}
      }
    }
    wait.textContent = a.reply + note;
    chat.push({role: 'assistant', content: a.reply}); save();
  } catch (e) {
    chat.pop(); input.value = text;
    wait.textContent = e instanceof TypeError ? T('fail') : e.message;
  }
  btn.disabled = false; log.scrollTop = log.scrollHeight;
}

const open = document.createElement('button');
open.type = 'button'; open.id = 'aibtn'; open.textContent = '✨ AI';
document.querySelector('header').append(open);
const toggle = on => {document.body.classList.toggle('ai', on); if (on) render()};
open.onclick = () => toggle(!document.body.classList.contains('ai'));
el('side').addEventListener('click', () => toggle(false));
root.getElementById('close').onclick = () => toggle(false);
root.getElementById('clear').onclick = () => {chat = []; save(); render()};
btn.onclick = send;
input.onkeydown = e => {if (e.key === 'Enter' && !e.shiftKey) {e.preventDefault(); send()}};
new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
render();
})();
