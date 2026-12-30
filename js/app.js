(() => {
'use strict';
const FILES = ['terms', 'batch-01', 'batch-02', 'batch-03']; // batch baru: tambahkan namanya di sini (terms harus pertama)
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

const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const list = a => Array.isArray(a) ? a.filter(Boolean) : [];
const loadScript = name => new Promise(done => {
  const el = document.createElement('script');
  el.src = `./js/data/${name}.js`;
  el.onload = () => done(true);
  el.onerror = () => { failed.push(name + '.js'); done(false); };
  document.head.append(el);
});

/* Gabungkan semua batch: entri ganda (id sama) dilewati, relasi dibuat dua arah. */
function build(raw) {
  const map = new Map();
  for (const r of raw) {
    if (!r || !r.term || !r.definition) continue;
    const id = r.id || slug(r.term);
    if (map.has(id)) continue;
    const refs = list(r.refs).map(x => x.startsWith('~') ? { text: x.slice(1), status: 'lama' } : { text: x, status: 'rujukan' });
    map.set(id, { ...r, id, def: r.definition, cat: r.category || 'Umum', extra: r.example || '', source: '',
      aliases: list(r.aliases), syn: list(r.aliases).join(', '), elements: list(r.elements), tags: list(r.tags).slice(0, 3),
      references: refs, ref: refs.map(x => x.text).join('; '), related: new Set(), confusable: new Map() });
  }
  for (const t of map.values()) {
    for (const name of list(t.rel)) { const o = map.get(slug(name)); if (o && o !== t) { t.related.add(o.id); o.related.add(t.id); } }
    const o = t.confuse && map.get(slug(t.confuse.with));
    if (o) { t.confusable.set(o.id, t.confuse.ask); o.confusable.set(t.id, t.confuse.ask); }
  }
  return [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'id'));
}

async function load() {
  const loaded = [];
  for (const name of FILES) if (await loadScript(name)) loaded.push(name);
  terms = build(window.LEXDATA || []);
  $('#count').textContent = terms.length;
  $('#batchStat').textContent = terms.length ? `${loaded.length}/${FILES.length} batch` : 'Belum ada';
  const options = (all, items) => `<option value="">${all}</option>` + [...new Set(items)].sort().map(c => `<option>${esc(c)}</option>`).join('');
  $('#cat').innerHTML = options('Semua kategori', terms.map(t => t.cat));
  $('#batch').innerHTML = options('Semua batch', terms.map(t => t.batch));
  render();
}

const actions = t => `<div class="row"><button class="btn" data-copy>Salin</button><button class="btn" data-save aria-pressed="${saved.has(t.id)}">${saved.has(t.id) ? 'Tersimpan' : 'Simpan'}</button><button class="btn" data-compare aria-pressed="${compare.includes(t)}">Banding</button></div>`;
const marked = t => (marks[t.id] || []).reduce((h, m) => h.replace(esc(m), `<mark title="Ketuk untuk hapus">${esc(m)}</mark>`), esc(t.def));

function render() {
  const q = $('#q').value.trim().toLowerCase(), cat = $('#cat').value, batch = $('#batch').value, only = $('#savedOnly').ariaPressed === 'true';
  view = terms.filter(t => (!cat || t.cat === cat) && (!batch || t.batch === batch) && (!only || saved.has(t.id))
      && [t.term, t.syn, t.ref, t.summary, t.def, ...t.tags, t.arabic?.transliteration, t.arabic?.term].join(' ').toLowerCase().includes(q))
    .sort((a, b) => q ? b.term.toLowerCase().startsWith(q) - a.term.toLowerCase().startsWith(q) : 0);
  $('#list').innerHTML = view.slice(0, shown).map((t, i) => `<article class="card glass lens" tabindex="0" data-i="${i}" aria-label="${esc(t.term)}"><span class="tag">${esc(t.cat)}</span><h3>${esc(t.term)}</h3><p>${esc(t.summary || t.def)}</p>${actions(t)}</article>`).join('');
  $('#more').hidden = view.length <= shown;
  $('#status').textContent = (view.length ? `${view.length} istilah ditampilkan.` : '') + (failed.length && terms.length ? ` Gagal dimuat: ${failed.join(', ')}.` : '');
  $('#empty').hidden = view.length > 0;
  $('#empty h3').textContent = !terms.length ? 'Data istilah belum tersedia' : only && !saved.size ? 'Belum ada istilah tersimpan' : 'Tidak ada istilah yang cocok';
  $('#empty p').textContent = !terms.length ? `Periksa folder js/data/ (${FILES.join('.js, ')}.js), lalu muat ulang halaman.` : only && !saved.size ? 'Tekan Simpan pada kartu istilah untuk menaruhnya di sini.' : 'Coba kata lain atau hapus filter.';
  $('#reset').hidden = !terms.length;
  $('#savedCount').textContent = terms.filter(t => saved.has(t.id)).length;
  $('#dock').hidden = !compare.length;
  $('#dock').textContent = `Bandingkan (${compare.length}/3)`;
}

const link = id => `<button class="btn" data-go="${esc(id)}">${esc(terms.find(t => t.id === id)?.term || id)}</button>`;
function detail(t) {
  current = t;
  const part = (title, html) => html ? `<h3>${title}</h3>${html}` : '';
  $('#detailBody').innerHTML = `<span class="tag">${esc(t.cat)}</span><h2>${esc(t.term)}</h2>`
    + (t.arabic ? `<p class="arabic" lang="ar" dir="rtl">${esc(t.arabic.term)}</p><p class="note">${esc(t.arabic.transliteration)}</p>` : '')
    + (t.syn ? `<p class="note">Sinonim: ${esc(t.syn)}</p>` : '')
    + `<p><b>${esc(t.summary || '')}</b></p><p id="def">${marked(t)}</p>`
    + part('Unsur atau syarat', t.elements.length ? `<ul>${t.elements.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '')
    + part('Contoh', t.extra && `<p>${esc(t.extra)}</p>`)
    + part('Analogi (disederhanakan)', t.analogy && `<p>${esc(t.analogy)}</p>`)
    + part('Dasar hukum', t.references.length ? `<ul>${t.references.map(r => `<li>${r.status === 'lama' ? 'Ketentuan lama (transisi): ' : ''}${esc(r.text)}</li>`).join('')}</ul><p class="note">Verifikasi ke naskah resmi. Untuk perkara pidana, waktu perbuatan dan tahap perkara menentukan aturan yang dipakai.</p>` : '')
    + part('Jangan tertukar', [...t.confusable].map(([id, ask]) => `<p>${link(id)}<br>${esc(ask)}</p>`).join(''))
    + part('Istilah terkait', t.related.size ? `<div class="row">${[...t.related].map(link).join('')}</div>` : '')
    + (t.tags.length ? `<p class="note">Tag: ${t.tags.map(esc).join(', ')}</p>` : '')
    + actions(t)
    + `<p class="row"><button class="btn" id="hl">Stabilo pilihan</button><button class="btn" data-step="-1">← Sebelumnya</button><button class="btn" data-step="1">Berikutnya →</button></p>`;
  if (!$('#detail').open) $('#detail').showModal();
  $('#detail').scrollTop = 0;
}
const step = n => { const a = view.includes(current) ? view : terms; if (a.length) detail(a[(a.indexOf(current) + n + a.length) % a.length]); };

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
  if (el.dataset.go) return detail(terms.find(t => t.id === el.dataset.go));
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
