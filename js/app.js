(() => {
'use strict';
const FILES = ['js/data/terms.js', 'js/data/batch-01.js'];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('lexglass_' + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('lexglass_' + k, JSON.stringify(v)); } catch {} };
const legacy = k => { try { return JSON.parse(localStorage.getItem('lg-' + k)); } catch { return null; } };
const strings = a => Array.isArray(a) ? a.filter(x => typeof x === 'string') : [];
let terms = [], shown = 60, current = null, view = [], failed = [], compare = [];
let saved = new Set(strings(read('saved', legacy('saved'))));
const rawMarks = read('marks', legacy('marks'));
let marks = Object.fromEntries(Object.entries(rawMarks && typeof rawMarks === 'object' ? rawMarks : {}).map(([k, v]) => [k, strings(v)]));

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
      extra: pick(node, ['example', 'contoh', 'penerapan']),
      summary: pick(node, ['summary', 'ringkasan']), ref: pick(node, ['pasal', 'rujukan', 'referensi']),
      syn: [node.sinonim, node.synonyms].flat().filter(x => typeof x === 'string').join(', '), source: pick(node, ['source', 'sumber', 'dasarHukum', 'dasar_hukum']) });
    return;
  }
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === 'string' && !Array.isArray(node) && v.length > 25 && /\s/.test(v) && !/\s{2}|^https?:/.test(v) && Object.values(node).every(x => typeof x === 'string') && Object.keys(node).length > 3)
      map.set((k + '|' + v).toLowerCase(), { id: (k + '|' + v).toLowerCase(), term: k, def: v, cat: cat || 'Umum' });
    else collect(v, map, seen, Array.isArray(node) ? cat : k);
  }
}

async function load() {
  const sources = [];
  for (const f of FILES) {
    try { const r = await fetch('./' + f); if (!r.ok) throw new Error('HTTP ' + r.status); sources.push([f, await r.text()]); }
    catch (e) { failed.push(`${f} (${e.message})`); }
  }
  const map = new Map(), loaded = [];
  sources.forEach(([f, src], i) => {
    let values;
    try { values = evaluate(sources.slice(0, i + 1).map(s => s[1]).join('\n;\n')); } // berkas bisa bergantung pada berkas sebelumnya
    catch { try { values = evaluate(src); } catch (e) { failed.push(`${f} (${e.message})`); return; } }
    const found = new Map(), seen = new Set();
    values.forEach(v => collect(v, found, seen));
    const batch = f.split('/').pop().replace('.js', '');
    found.forEach((t, id) => { if (!map.has(id)) map.set(id, { ...t, batch }); });
    loaded.push(batch);
  });
  terms = [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'id'));
  $('#count').textContent = terms.length;
  $('#batchStat').textContent = terms.length ? `${loaded.length}/${FILES.length} batch` : 'Belum ada';
  const options = (all, list) => `<option value="">${all}</option>` + [...new Set(list)].sort().map(c => `<option>${esc(c)}</option>`).join('');
  $('#cat').innerHTML = options('Semua kategori', terms.map(t => t.cat));
  $('#batch').innerHTML = options('Semua batch', terms.map(t => t.batch));
  render();
}

const actions = t => `<div class="row"><button class="btn" data-copy>Salin</button><button class="btn" data-save aria-pressed="${saved.has(t.id)}">${saved.has(t.id) ? 'Tersimpan' : 'Simpan'}</button><button class="btn" data-compare aria-pressed="${compare.includes(t)}">Banding</button></div>`;
const marked = t => (marks[t.id] || []).reduce((h, m) => h.replace(esc(m), `<mark title="Ketuk untuk hapus">${esc(m)}</mark>`), esc(t.def));

function render() {
  const q = $('#q').value.trim().toLowerCase(), cat = $('#cat').value, batch = $('#batch').value, only = $('#savedOnly').ariaPressed === 'true';
  view = terms.filter(t => (!cat || t.cat === cat) && (!batch || t.batch === batch) && (!only || saved.has(t.id))
      && [t.term, t.syn, t.ref, t.source, t.summary, t.def].join(' ').toLowerCase().includes(q))
    .sort((a, b) => q ? b.term.toLowerCase().startsWith(q) - a.term.toLowerCase().startsWith(q) : 0);
  $('#list').innerHTML = view.slice(0, shown).map((t, i) => `<article class="card glass lens" tabindex="0" data-i="${i}" aria-label="${esc(t.term)}"><span class="tag">${esc(t.cat)}</span><h3>${esc(t.term)}</h3><p>${esc(t.summary || t.def)}</p>${actions(t)}</article>`).join('');
  $('#more').hidden = view.length <= shown;
  $('#status').textContent = (view.length ? `${view.length} istilah ditampilkan.` : '') + (failed.length && terms.length ? ` Gagal dimuat: ${failed.join(', ')}.` : '');
  $('#empty').hidden = view.length > 0;
  $('#empty h3').textContent = !terms.length ? 'Data istilah belum tersedia' : only && !saved.size ? 'Belum ada istilah tersimpan' : 'Tidak ada istilah yang cocok';
  $('#empty p').textContent = !terms.length ? `Tambahkan berkas ${FILES.join(' dan ')}, lalu muat ulang halaman.` : only && !saved.size ? 'Tekan Simpan pada kartu istilah untuk menaruhnya di sini.' : 'Coba kata lain atau hapus filter.';
  $('#reset').hidden = !terms.length;
  $('#savedCount').textContent = terms.filter(t => saved.has(t.id)).length;
  $('#dock').hidden = !compare.length;
  $('#dock').textContent = `Bandingkan (${compare.length}/3)`;
}

function detail(t) {
  current = t;
  $('#detailBody').innerHTML = `<span class="tag">${esc(t.cat)}</span><h2>${esc(t.term)}</h2><p id="def">${marked(t)}</p>${t.extra ? `<p><b>Contoh:</b> ${esc(t.extra)}</p>` : ''}${t.syn ? `<p><b>Sinonim:</b> ${esc(t.syn)}</p>` : ''}${t.ref ? `<p><b>Rujukan:</b> ${esc(t.ref)}</p>` : ''}<p><b>Catatan sumber:</b> ${esc(t.source || 'Belum dicantumkan. Verifikasi ke peraturan resmi.')}</p>${actions(t)}<p class="row"><button class="btn" id="hl">Stabilo pilihan</button><button class="btn" data-step="-1">← Sebelumnya</button><button class="btn" data-step="1">Berikutnya →</button></p><small>Blok teks lalu tekan Stabilo. Geser kiri/kanan untuk pindah istilah.</small>`;
  if (!$('#detail').open) $('#detail').showModal();
}
const step = n => { if (view.length) detail(view[(view.indexOf(current) + n + view.length) % view.length]); };

function toggle(t, isSave) {
  if (isSave) { saved.has(t.id) ? saved.delete(t.id) : saved.add(t.id); write('saved', [...saved]); }
  else if (compare.includes(t)) compare = compare.filter(x => x !== t);
  else compare = [...compare, t].slice(-3);
  render();
  if ($('#detail').open) detail(current);
}
function showCompare() {
  $('#compareBody').innerHTML = compare.map(t => `<article><span class="tag">${esc(t.cat)}</span><h3>${esc(t.term)}</h3><p>${marked(t)}</p></article>`).join('') || '<p>Pilih istilah dengan tombol Banding.</p>';
  if (!$('#compare').open) $('#compare').showModal();
}

function setComfort(on) { document.documentElement.toggleAttribute('data-comfort', on); $('#comfort').ariaPressed = on; write('comfort', on); }
const commands = [
  ['Mode nyaman', () => $('#comfort').click()],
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
    if (text && $('#def').contains(s.anchorNode) && current.def.includes(text)) { marks[current.id] = [...new Set([...(marks[current.id] || []), text])]; write('marks', marks); detail(current); }
    return;
  }
  if (el.tagName === 'MARK' && el.closest('#def')) { marks[current.id] = marks[current.id].filter(m => m !== el.textContent); write('marks', marks); return detail(current); }
  const card = el.closest('.card'), t = card ? view[card.dataset.i] : current;
  if (el.closest('[data-copy]')) {
    const b = el.closest('[data-copy]'), say = m => { b.textContent = m; setTimeout(() => b.textContent = 'Salin', 1500); };
    return navigator.clipboard?.writeText(`${t.term}: ${t.def}`).then(() => say('Tersalin'), () => say('Gagal menyalin')) ?? say('Gagal menyalin');
  }
  if (el.closest('[data-save]')) return toggle(t, true);
  if (el.closest('[data-compare]')) return toggle(t, false);
  if (card) detail(t);
});
const refresh = () => { shown = 60; render(); };
let wait;
$('#q').oninput = () => { clearTimeout(wait); wait = setTimeout(refresh, 180); };
$('#cat').onchange = $('#batch').onchange = refresh;
$('#reset').onclick = () => { $('#q').value = $('#cat').value = $('#batch').value = ''; $('#savedOnly').ariaPressed = 'false'; refresh(); };
$('#goCat').onclick = () => { $('#kamus').scrollIntoView(); $('#cat').focus({ preventScroll: true }); };
$('#savedOnly').onclick = e => { e.target.ariaPressed = e.target.ariaPressed !== 'true'; refresh(); $('#kamus').scrollIntoView(); };
$('#more').onclick = () => { shown += 60; render(); };
$('#dock').onclick = showCompare;
$('#clearCompare').onclick = () => { compare = []; render(); showCompare(); };
$('#openPalette').onclick = openPalette;
$('#comfort').onclick = () => setComfort(!document.documentElement.hasAttribute('data-comfort'));
$('#cmd').oninput = () => { sel = 0; palette(); };
$('#cmd').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel += e.key === 'ArrowDown' ? 1 : -1; palette(); }
  if (e.key === 'Enter') { e.preventDefault(); run(sel); }
};
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card') && !e.preventDefault()) detail(view[e.target.dataset.i]);
  else if ($('#detail').open && !$('#palette').open && /Arrow(Left|Right)/.test(e.key)) step(e.key === 'ArrowRight' ? 1 : -1);
});
let start;
$('#detail').addEventListener('touchstart', e => start = e.touches[0], { passive: true });
$('#detail').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
  if (String(getSelection()) === '' && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
});
document.addEventListener('pointermove', e => {
  const el = e.target.closest?.('.lens'); if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--x', e.clientX - r.left + 'px'); el.style.setProperty('--y', e.clientY - r.top + 'px');
});

setComfort(read('comfort', legacy('comfort')) === true);
load();
})();
