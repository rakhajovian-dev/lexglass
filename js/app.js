(() => {
'use strict';
const FILES = ['js/data/terms.js', 'js/data/batch-01.js'];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let terms = [], shown = 60, current = null, view = [];
let saved = new Set(read('lg-saved', [])), marks = read('lg-marks', {}), compare = [];

/* Adaptor data: menjalankan berkas data tanpa mengubah isinya, lalu mengumpulkan
   semua entri (global, const/let/var, window.X, maupun export). */
function evaluate(src) {
  src = src.replace(/^\s*import\s.*$/gm, '')
    .replace(/export\s+default\s+/g, 'var __default = ')
    .replace(/export\s*\{[^}]*\}\s*;?/g, '')
    .replace(/^\s*export\s+/gm, '');
  const names = new Set(['__default']);
  for (const m of src.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  const before = new Set(Object.keys(window));
  const out = new Function(src + '\n;return [' + [...names].map(n => `typeof ${n}!=="undefined"?${n}:null`).join() + ']')();
  return out.concat(Object.keys(window).filter(k => !before.has(k)).map(k => window[k]));
}

const pick = (o, keys) => { for (const k of keys) if (typeof o[k] === 'string' && o[k].trim()) return o[k].trim(); return ''; };
function collect(node, map, seen, cat = '') {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  const tuple = Array.isArray(node) && node.length >= 2 && typeof node[0] === 'string' && typeof node[1] === 'string' && node[1].length > 25;
  const term = tuple ? node[0] : pick(node, ['term', 'istilah', 'kata', 'nama', 'title', 'judul', 'word']);
  const def = tuple ? node[1] : pick(node, ['definition', 'definisi', 'arti', 'pengertian', 'def', 'meaning', 'penjelasan', 'deskripsi', 'description']);
  if (term && def) {
    const id = (term + '|' + def).toLowerCase();
    map.set(id, { id, term, def, cat: pick(node, ['category', 'kategori', 'bidang', 'cat']) || cat || 'Umum',
      extra: pick(node, ['example', 'contoh']), source: pick(node, ['source', 'sumber', 'dasarHukum', 'dasar_hukum']) });
    return;
  }
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === 'string' && !Array.isArray(node) && v.length > 25 && /\s/.test(v) && !/\s{2}|^https?:/.test(v) && Object.values(node).every(x => typeof x === 'string') && Object.keys(node).length > 3)
      map.set((k + '|' + v).toLowerCase(), { id: (k + '|' + v).toLowerCase(), term: k, def: v, cat: cat || 'Umum' });
    else collect(v, map, seen, Array.isArray(node) ? cat : k);
  }
}

async function load() {
  const sources = [], errors = [];
  for (const f of FILES) {
    try { const r = await fetch(f); if (!r.ok) throw new Error('HTTP ' + r.status); sources.push([f, await r.text()]); }
    catch (e) { errors.push(`${f}: ${e.message}`); }
  }
  let values = [];
  try { values = evaluate(sources.map(s => s[1]).join('\n;\n')); }
  catch { // nama variabel bentrok: jalankan terpisah
    for (const [f, src] of sources) try { values.push(...evaluate(src)); } catch (e) { errors.push(`${f}: ${e.message}`); }
  }
  const map = new Map(), seen = new Set();
  values.forEach(v => collect(v, map, seen));
  terms = [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'id'));
  $('#count').textContent = terms.length;
  $('#cat').innerHTML = '<option value="">Semua kategori</option>' + [...new Set(terms.map(t => t.cat))].sort().map(c => `<option>${esc(c)}</option>`).join('');
  render();
  if (errors.length) $('#status').textContent += '\nGagal dimuat: ' + errors.join('; ');
}

const actions = t => `<div class="row"><button class="btn" data-save aria-pressed="${saved.has(t.id)}">★ Simpan</button><button class="btn" data-compare aria-pressed="${compare.includes(t)}">⇄ Banding</button></div>`;
const marked = t => (marks[t.id] || []).reduce((h, m) => h.replace(esc(m), `<mark title="Ketuk untuk hapus">${esc(m)}</mark>`), esc(t.def));

function render() {
  const q = $('#q').value.trim().toLowerCase(), cat = $('#cat').value, only = $('#savedOnly').ariaPressed === 'true';
  view = terms.filter(t => (!cat || t.cat === cat) && (!only || saved.has(t.id)) && (t.term + ' ' + t.def).toLowerCase().includes(q))
    .sort((a, b) => q ? b.term.toLowerCase().startsWith(q) - a.term.toLowerCase().startsWith(q) : 0);
  $('#list').innerHTML = view.slice(0, shown).map((t, i) => `<article class="card glass lens" tabindex="0" data-i="${i}" style="animation-delay:${i % 12 * 35}ms"><span class="tag">${esc(t.cat)}</span><h3>${esc(t.term)}</h3><p>${esc(t.def)}</p>${actions(t)}</article>`).join('');
  $('#more').hidden = view.length <= shown;
  $('#status').textContent = view.length ? `${view.length} istilah` : 'Tidak ada istilah yang cocok.';
  $('#dock').hidden = !compare.length;
  $('#dock').textContent = `⇄ Bandingkan (${compare.length}/3)`;
}

function detail(t) {
  current = t;
  $('#detailBody').innerHTML = `<span class="tag">${esc(t.cat)}</span><h2>${esc(t.term)}</h2><p id="def">${marked(t)}</p>${t.extra ? `<p><b>Contoh:</b> ${esc(t.extra)}</p>` : ''}${t.source ? `<p><b>Sumber:</b> ${esc(t.source)}</p>` : ''}${actions(t)}<p class="row"><button class="btn" id="hl">🖍 Stabilo pilihan</button><button class="btn" data-step="-1">←</button><button class="btn" data-step="1">→</button></p><small>Blok teks lalu tekan Stabilo. Geser kiri/kanan untuk pindah istilah.</small>`;
  if (!$('#detail').open) $('#detail').showModal();
}
const step = n => { if (view.length) detail(view[(view.indexOf(current) + n + view.length) % view.length]); };

function toggle(t, isSave) {
  if (isSave) { saved.has(t.id) ? saved.delete(t.id) : saved.add(t.id); write('lg-saved', [...saved]); }
  else if (compare.includes(t)) compare = compare.filter(x => x !== t);
  else compare = [...compare, t].slice(-3);
  render();
  if ($('#detail').open) detail(current);
}
function showCompare() {
  $('#compareBody').innerHTML = compare.map(t => `<article><span class="tag">${esc(t.cat)}</span><h3>${esc(t.term)}</h3><p>${marked(t)}</p></article>`).join('') || '<p>Pilih istilah dengan tombol Banding.</p>';
  if (!$('#compare').open) $('#compare').showModal();
}

function setTheme(t) { document.documentElement.dataset.theme = t; write('lg-theme', t); }
function setComfort(on) { document.documentElement.toggleAttribute('data-comfort', on); $('#comfort').ariaPressed = on; write('lg-comfort', on); }
const commands = [
  ['Ganti tema', () => $('#theme').click()], ['Mode nyaman', () => $('#comfort').click()],
  ['Tampilkan tersimpan', () => $('#savedOnly').click()], ['Buka banding', showCompare],
  ['Donasi / QRIS', () => $('#donate').showModal()]
];
let hits = [], sel = 0;
function palette() {
  const q = $('#cmd').value.toLowerCase();
  hits = commands.filter(c => c[0].toLowerCase().includes(q))
    .concat(q ? terms.filter(t => t.term.toLowerCase().includes(q)).slice(0, 8).map(t => [t.term, () => detail(t)]) : []);
  sel = Math.max(0, Math.min(sel, hits.length - 1));
  $('#results').innerHTML = hits.map((h, i) => `<li><button data-hit="${i}" class="${i === sel ? 'on' : ''}">${esc(h[0])}</button></li>`).join('');
}
const run = i => { if (hits[i]) { $('#palette').close(); hits[i][1](); } };
function openPalette() { if ($('#palette').open) return; $('#cmd').value = ''; sel = 0; palette(); $('#palette').showModal(); }

document.addEventListener('click', e => {
  const el = e.target;
  if (el.tagName === 'DIALOG') { const r = el.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) el.close(); return; }
  if (el.closest('.close')) return el.closest('dialog').close();
  if (el.dataset.open) return $('#' + el.dataset.open).showModal();
  if (el.dataset.hit) return run(+el.dataset.hit);
  if (el.dataset.step) return step(+el.dataset.step);
  if (el.id === 'hl') {
    const s = getSelection(), text = String(s).trim();
    if (text && $('#def').contains(s.anchorNode) && current.def.includes(text)) { marks[current.id] = [...new Set([...(marks[current.id] || []), text])]; write('lg-marks', marks); detail(current); }
    return;
  }
  if (el.tagName === 'MARK' && el.closest('#def')) { marks[current.id] = marks[current.id].filter(m => m !== el.textContent); write('lg-marks', marks); return detail(current); }
  const card = el.closest('.card'), t = card ? view[card.dataset.i] : current;
  if (el.closest('[data-save]')) return toggle(t, true);
  if (el.closest('[data-compare]')) return toggle(t, false);
  if (card) detail(t);
});
$('#q').oninput = $('#cat').onchange = () => { shown = 60; render(); };
$('#savedOnly').onclick = e => { e.target.ariaPressed = e.target.ariaPressed !== 'true'; shown = 60; render(); };
$('#more').onclick = () => { shown += 60; render(); };
$('#dock').onclick = showCompare;
$('#clearCompare').onclick = () => { compare = []; render(); showCompare(); };
$('#openPalette').onclick = openPalette;
$('#theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'ocean' ? 'mist' : 'ocean');
$('#comfort').onclick = () => setComfort(!document.documentElement.hasAttribute('data-comfort'));
$('#cmd').oninput = () => { sel = 0; palette(); };
$('#cmd').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; palette(); }
  if (e.key === 'Enter') { e.preventDefault(); run(sel); }
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
  else if (e.key === 'Enter' && e.target.matches('.card')) detail(view[e.target.dataset.i]);
  else if ($('#detail').open && !$('#palette').open && /Arrow(Left|Right)/.test(e.key)) step(e.key === 'ArrowRight' ? 1 : -1);
});
let start;
$('#detail').addEventListener('touchstart', e => start = e.touches[0], { passive: true });
$('#detail').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
  if (String(getSelection()) === '' && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
});
const still = matchMedia('(prefers-reduced-motion: reduce)');
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('.lens'); if (!el) return;
  const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px');
  if (el.matches('.card') && e.pointerType === 'mouse' && !still.matches) { el.style.setProperty('--rx', (.5 - y / r.height) * 6 + 'deg'); el.style.setProperty('--ry', (x / r.width - .5) * 6 + 'deg'); }
});
document.addEventListener('pointerout', e => { const el = e.target.closest?.('.card'); if (el && !el.contains(e.relatedTarget)) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); } });
addEventListener('scroll', () => $('.bar').style.setProperty('--blur', Math.min(36, 18 + scrollY / 12) + 'px'), { passive: true });

setTheme(read('lg-theme', 'ocean'));
setComfort(read('lg-comfort', false));
load();
})();
