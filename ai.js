// Panel chat AI: di kiri (komputer) atau bawah (HP), pratinjau tetap terlihat
(() => {
const URL_WORKER = 'https://fourier-series.mryanz.workers.dev/';
const TEKS = {
  en: {hi: 'Ask me for a shape, e.g. "a 6-petal flower", then ask me to change it.', ph: 'Type a message…', send: 'Send', clear: 'Clear chat', close: 'Close', wait: 'Thinking…', drawn: '✓ Shape applied', bad: 'The AI formula could not be used: ', rate: 'Too many requests. Wait a minute.', fail: 'AI is unavailable right now. Try again later.'},
  id: {hi: 'Minta bentuk apa saja, mis. "bunga 6 kelopak", lalu minta aku mengubahnya.', ph: 'Tulis pesan…', send: 'Kirim', clear: 'Hapus chat', close: 'Tutup', wait: 'Berpikir…', drawn: '✓ Bentuk diterapkan', bad: 'Rumus dari AI tidak bisa dipakai: ', rate: 'Terlalu sering. Tunggu semenit.', fail: 'AI sedang tidak bisa dipakai. Coba lagi nanti.'},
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

// rumus yang sedang tampil, dalam format yang dipahami AI
function current() {
  if (el('src').value !== 'rumus') return null;
  const x = el('fx').value, h = el('fy').value.trim(), z = el('fz').value;
  return {dim: h ? 3 : 2, x, y: h || `-(${z})`, z: h ? z : '', turns: +el('n').value, detail: +el('N').value};
}
const int = (v, min, max, def) => Math.min(max, Math.max(min, Math.round(+v) || def));
function apply(s) {
  const three = +s.dim === 3, n = int(s.turns, 1, 20, 1);
  // periksa dulu dengan parser simulator (tanpa eval)
  for (const src of three ? [s.x, s.y, s.z] : [s.x, s.y]) {
    const fn = parse(String(src));
    for (let i = 0; i < 360; i++) if (!Number.isFinite(fn(i / 360 * 2 * Math.PI * n))) throw new Error('infinite value');
  }
  const fire = (id, type) => el(id).dispatchEvent(new Event(type));
  el('src').value = 'rumus';
  el('fx').value = s.x;
  el('fz').value = three ? s.z : `-(${s.y})`;
  el('fy').value = three ? s.y : '';
  el('n').value = n; el('N').value = int(s.detail, 1, 100, 24);
  if (three) {el('md').value = 'satu'; el('vw').value = '3d'} else el('vw').value = '2d';
  fire('md', 'input'); fire('src', 'input'); fire('src', 'change'); fire('vw', 'input');
  draw();
  // di HP: geser supaya pratinjau berada tepat di bawah judul
  if (innerWidth <= 860) setTimeout(() => {const c = el(three ? 'c3' : 'c'); scrollBy(0, c.getBoundingClientRect().top - document.querySelector('header').offsetHeight - 8)}, 300);
  else window.scrollTo(0, 0);
}

async function ask(messages) {
  const r = await fetch(URL_WORKER, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({messages, shape: current()})});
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
    if (a.shape) {
      try {apply(a.shape); note = '\n' + T('drawn')}
      catch (first) { // satu kali minta perbaikan
        a = await ask([...chat.slice(-12), {role: 'user', content: `Your formula failed (${first.message}): ${JSON.stringify(a.shape)}. Fix it.`}]);
        try {if (a.shape) {apply(a.shape); note = '\n' + T('drawn')}}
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
