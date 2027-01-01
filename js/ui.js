/* Small screen helpers: safe text, dialogs, forms, icons, plates */
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S0 = () => Store.D.settings.main || {};
const cur = () => S0().currency || 'AED';
const n2 = n => (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n0 = n => Math.round(+n || 0).toLocaleString('en-US');
const nq = n => (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const money = n => cur() + ' ' + n2(n);
const when = iso => { const d = new Date(iso); return Core.day(iso) === Core.day(new Date()) ? clock(iso) : d.toLocaleDateString(I18N.loc, { day: 'numeric', month: 'short' }) + ', ' + clock(iso); };
const clock = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const nowISO = () => new Date().toISOString();
const mem = { get(k) { try { return JSON.parse(localStorage.getItem('rest.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('rest.' + k, JSON.stringify(v)); } catch (e) { } } };
const by = (o, k) => Object.values(o).sort((a, b) => a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0);

const ICON = {
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 15.500h6M9 8.500h2', till: 'M4 12h16l1 8H3zM7 12V7h10v5M9 7V3h7v4M10 9.500h4M8 15.500h.01M12 15.500h.01M16 15.500h.01', bag: 'M5 8h14l1 13H4zM9 11V6a3 3 0 016 0v5', dash: 'M4 20V10M10 20V4M16 20v-8M22 20H2', order: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', table: 'M3 8h18M5 8v12M19 8v12M8 8l1-4h6l1 4', star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.500l6.300-.8z',
  fire: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8', down: 'M4 14v6h16v-6M12 3v12M7 10l5 5 5-5', swap: 'M4 8h14l-4-4M20 16H6l4 4', cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
  truck: 'M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19h.01M18 19h.01', people: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-5 3-7 7-7s7 2 7 7M17 4a4 4 0 010 7M22 21c0-4-1.500-6-4-7', coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v10M15 9c-3-2-6-1-6 1 0 3 6 1 6 4 0 2-3 3-6 1', scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z', gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', rail: 'M3 5h18v14H3zM9 5v14M16 9l-3 3 3 3', team: 'M8 11a3 3 0 100-6 3 3 0 000 6zM16.500 11a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM2 19c0-3 2.500-5 6-5s6 2 6 5M16 14c3 0 5 2 5 4.500', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', tick: 'M4 5h16v15H4zM8 3v4M16 3v4M8 13l3 3 5-6', palm: 'M12 21c0-5 0-8 2-11M14 10c-3-4-7-3-9 0M14 10c0-4 3-6 7-4M14 10c4-1 6 2 6 5M14 10c-3 0-5 3-5 6', card: 'M3 5h18v14H3zM7 10h3M7 14h5M15 9h3v4h-3z', wallet: 'M3 7h15v12H3zM3 7l11-3v3M14 13h7v-3h-7z', chev: 'M6 9l6 6 6-6', cloche: 'M3 17h18M5 17a7 7 0 0114 0M12 10V8M10.500 7.500h3M6 20h12M8.500 14a3.500 3.500 0 012-2', hat: 'M7 14v6h10v-6M7 17h10M7 14a4 4 0 01-.500-7.900A5.500 5.500 0 0117.500 6.100 4 4 0 0117 14z', shelf: 'M4 3v18M20 3v18M4 10h16M4 19h16M7 10V6h4v4M13 10V7h4v3M8 19v-5h5v5M15 19v-3h2v3', basket: 'M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9 13.500v3M12 13.500v3M15 13.500v3', chart: 'M4 20h16M6 20v-5h3v5M11 20v-9h3v9M16 20V7h3v13M5 9l5-4 3 2 5-4', badge: 'M5 7h14v14H5zM10 7V3h4v4M12 14a2 2 0 100-4 2 2 0 000 4zM8.500 18c.500-2 2-2.500 3.500-2.500s3 .500 3.500 2.500', sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 100-4 2 2 0 000 4zM9 19a2 2 0 100-4 2 2 0 000 4z', open2: 'M7 13l5 5 5-5M7 6l5 5 5-5', close2: 'M7 11l5-5 5 5M7 18l5-5 5 5', back: 'M19 12H5M11 6l-6 6 6 6', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.500 9.500a2.500 2.500 0 115 0c0 2-2.500 2-2.500 4M12 17h.01', sync: 'M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5', palette: 'M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h2a4 4 0 004-4c0-5-4-8-9-8zM7.500 12h.01M9.500 8h.01M14.500 8h.01', moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19', menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n] || ''}"/></svg>`;
/* a drawn plate for dishes that have no photo yet */
const HUES = { Tomato: ['#c8321f', '#f0683f', '#7fa83a'], Saffron: ['#e0a020', '#f6cc5c', '#c0532a'], Herb: ['#5c8f33', '#a5c95a', '#e8d9a0'], Grill: ['#7a3e1d', '#b56a34', '#e0a24c'], Cream: ['#efe0bd', '#fff5dc', '#c98b3d'], Berry: ['#8f2144', '#d0476a', '#f3b6c0'], Mint: ['#3f9e7c', '#a6ddc0', '#f2e79a'], Coffee: ['#4a2a18', '#8a5636', '#dcb78c'] };
function plate(m) {
  if (/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(m.photo || '')) return `<img class="plate" alt="" src="${m.photo}">`;
  const h = HUES[m.hue] || HUES.Saffron; let s = 0; for (const c of m.id || 'x') s = (s * 31 + c.charCodeAt(0)) >>> 0; const r = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
  let b = ''; for (let i = 0; i < 15; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 21, w = 5 + r() * 7; b += `<ellipse cx="${(50 + Math.cos(a) * d).toFixed(1)}" cy="${(50 + Math.sin(a) * d).toFixed(1)}" rx="${w.toFixed(1)}" ry="${(w * .62).toFixed(1)}" fill="${h[i % 3]}" transform="rotate(${(r() * 180) | 0} 50 50)"/>`; }
  return `<svg class="plate" viewBox="0 0 100 100" aria-hidden="true"><circle cx="52" cy="54" r="45" fill="#0003"/><circle cx="50" cy="50" r="45" fill="#fff"/><circle cx="50" cy="50" r="35" fill="#efeae1"/><circle cx="50" cy="50" r="33" fill="${h[0]}"/>${b}</svg>`;
}
const stars = n => { n = Math.round(n); return `<span class="stars" aria-label="${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`; };
function qr(text, px = 180) { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }).replace('<svg ', `<svg class="qr" style="width:${px}px" role="img" `); }

let toastT; function toast(t, bad) { const e = $('#toast'); e.textContent = t; e.className = bad ? 'bad on' : 'on'; clearTimeout(toastT); toastT = setTimeout(() => e.className = '', bad ? 6000 : 2600); }
const save = async (col, doc, msg) => { try { await Store.put(col, doc); if (msg) toast(msg); return true; } catch (e) { toast('Not saved: ' + (e.code === 'quota_exceeded' ? 'the storage is full' : e.message || e.code), true); return false; } };

/* theme and layout, kept on each device */
const Look = { THEMES: [['spice', 'Spice', '#8c1f1a', '#45132a'], ['orbit', 'Orbit', '#1d4ed8', '#1b1446'], ['olive', 'Olive', '#56751f', '#20300f'], ['sea', 'Sea', '#0e7490', '#0a2f3d'], ['coal', 'Charcoal', '#c2410c', '#1f1f23']], get: () => ({ theme: 'spice', mode: 'auto', space: 'comfy', width: 'full', ...(mem.get('look') || {}) }),
  set(k, v) { mem.set('look', { ...this.get(), [k]: v }); this.apply(); }, dark: () => { const m = Look.get().mode, r = document.documentElement.dataset.theme; return m === 'dark' || (m === 'auto' && (r ? r === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches)); },
  apply() { const l = this.get(), r = document.documentElement; r.dataset.look = l.theme; r.classList.toggle('m-light', l.mode === 'light'); r.classList.toggle('m-dark', l.mode === 'dark'); r.classList.toggle('dense', l.space === 'compact'); r.classList.toggle('mid', l.width === 'centred'); } };
Look.apply();

/* dialogs */
const dlg = () => $('#dlg');
function openDlg(title, html, cls = '') { const d = dlg(); d.className = cls; d.innerHTML = `<header><h2>${esc(title)}</h2><button type="button" class="x" data-close aria-label="Close">${icon('close')}</button></header>${html}`; if (!d.open) d.showModal(); d.scrollTop = 0; return d; }
const closeDlg = () => dlg().open && dlg().close();
function ask(text, yes, fn) { const d = openDlg('Please confirm', `<p>${esc(text)}</p><footer><button type="button" data-close>Go back</button><button type="button" class="pri" id="yes">${esc(yes)}</button></footer>`); $('#yes', d).onclick = async e => { e.target.disabled = true; await fn(); closeDlg(); }; }

/* one form builder for every record. field: {k,label,type,opts,req,hint,wide,step}; type lines: {cols:[...]} */
function opt(o, v) { return o.map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b)}</option>`; }).join(''); }
function control(f, v, id) {
  const a = `id="${id}" data-k="${f.k}"${f.req ? ' required' : ''}${f.ro ? ' readonly' : ''}`;
  if (f.type === 'select') return `<select ${a}>${f.blank ? `<option value="">${esc(f.blank)}</option>` : ''}${opt(f.opts, v)}</select>`;
  if (f.type === 'area') return `<textarea ${a} rows="3">${esc(v)}</textarea>`;
  if (f.type === 'check') return `<input type="checkbox" ${a}${v ? ' checked' : ''}>`;
  if (f.type === 'number') return `<input type="number" inputmode="decimal" step="any" ${f.neg ? '' : 'min="0"'} ${a} value="${esc(v ?? '')}">`;
  return `<input type="${f.type || 'text'}" ${a} value="${esc(v ?? '')}">`;
}
function form({ title, fields, v = {}, ok = 'Save', del, live, onSave, extra = '', cls = '' }) {
  const L = fields.filter(f => f.type === 'lines'), rows = {}; for (const f of L) rows[f.k] = (v[f.k] || []).map(x => ({ ...x }));
  const table = f => `<div class="lines" data-l="${f.k}"><div class="lhead">${f.cols.map(c => `<span class="${c.type === 'select' || c.type === 'show' ? 'g' : ''}">${esc(c.label)}</span>`).join('')}${f.fixed ? '' : '<b></b>'}</div>${rows[f.k].map((r, n) => `<div class="lrow">${f.cols.map(c => `<label class="${c.type === 'select' || c.type === 'show' ? 'g' : ''}"><small>${esc(c.label)}</small>${c.type === 'show' ? `<span class="show">${esc(c.get(r))}</span>` : control({ ...c, k: c.k, opts: typeof c.opts === 'function' ? c.opts() : c.opts }, r[c.k], `l-${f.k}-${n}-${c.k}`)}</label>`).join('')}${f.fixed ? '' : `<button type="button" class="x" data-drop="${n}" aria-label="Remove line">${icon('close')}</button>`}</div>`).join('')}${f.fixed ? '' : `<button type="button" class="add" data-add>${icon('plus')}${esc(f.add || 'Add line')}</button>`}</div>`;
  const d = openDlg(title, `<form novalidate><div class="fields">${fields.map(f => f.type === 'lines' ? `<div class="wide"><h3>${esc(f.label)}</h3><div data-w="${f.k}">${table(f)}</div></div>` : f.type === 'photo' ? `<div class="wide photo"><span>${esc(f.label)}</span><div id="pv">${plate(v)}</div><input type="file" accept="image/*" id="f-photo"><button type="button" id="nophoto">Remove photo</button></div>` : `<label class="${f.wide || f.type === 'area' ? 'wide' : ''} ${f.type === 'check' ? 'check' : ''}"><span>${esc(f.label)}</span>${control(f, v[f.k], 'f-' + f.k)}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</label>`).join('')}</div>${extra}<output id="fsum"></output><p class="err" id="ferr" role="alert"></p><footer>${del ? '<button type="button" class="del" id="fdel">Delete</button>' : ''}<button type="button" data-close>Cancel</button><button class="pri" id="fok">${esc(ok)}</button></footer></form>`, 'wide ' + cls);
  const cast = (f, e) => f.type === 'check' ? e.checked : f.type === 'number' ? (e.value === '' ? '' : +e.value) : e.value.trim();
  const read = () => { const o = { ...v }; for (const f of fields) if (f.type === 'lines') o[f.k] = rows[f.k]; else if (f.type !== 'photo') o[f.k] = cast(f, $('#f-' + f.k, d)); return o; };
  const sum = () => { if (live) $('#fsum', d).innerHTML = live(read(), rows) || ''; };
  d.oninput = d.onchange = e => {
    const w = e.target.closest('[data-l]');
    if (w) { const f = L.find(x => x.k === w.dataset.l), n = $$('.lrow', w).indexOf(e.target.closest('.lrow')), c = f.cols.find(x => x.k === e.target.dataset.k); rows[f.k][n][c.k] = cast(c, e.target); if (c.pick && e.type === 'change') { c.pick(rows[f.k][n]); w.parentElement.innerHTML = table(f); } }
    else if (e.type === 'change') { const f = fields.find(x => x.k === e.target.dataset.k); if (f && f.pick) f.pick(read(), (k, val) => { $('#f-' + k, d).value = val; }); }
    sum();
  };
  $('form', d).onclick = e => {
    const w = e.target.closest('[data-l]'), a = e.target.closest('[data-add]'), x = e.target.closest('[data-drop]'); if (!w || !(a || x)) return;
    const f = L.find(q => q.k === w.dataset.l), p = w.parentElement; if (a) rows[f.k].push({}); else rows[f.k].splice(+x.dataset.drop, 1); p.innerHTML = table(f); if (a) $$('.lrow', p).pop().querySelector('select,input').focus(); sum();
  };
  let photo = v.photo; const ph = $('#f-photo', d); if (ph) { ph.onchange = async () => { try { photo = await shrink(ph.files[0]); $('#pv', d).innerHTML = plate({ ...v, photo }); } catch (e) { $('#ferr', d).textContent = 'This picture could not be read. Use a JPG or PNG.'; } }; $('#nophoto', d).onclick = () => { photo = ''; $('#pv', d).innerHTML = plate({ ...v, photo: '' }); }; }
  if (del) $('#fdel', d).onclick = () => ask('Delete this record? This cannot be undone.', 'Delete', del);
  $('form', d).onsubmit = async e => {
    e.preventDefault(); const o = read(), bad = fields.find(f => f.req && (o[f.k] === '' || o[f.k] === undefined || (f.type === 'number' && !(f.neg || o[f.k] >= 0)))); const er = $('#ferr', d);
    if (bad) { er.textContent = 'Fill in: ' + bad.label; $('#f-' + bad.k, d).focus(); return; }
    if (ph) o.photo = photo; for (const f of L) o[f.k] = JSON.parse(JSON.stringify(rows[f.k]));
    $('#fok', d).disabled = true; let m; try { m = await onSave(o); } catch (x) { m = x.message; } if (m === false) m = 'It was not saved. Try again.'; if (typeof m === 'string') { er.textContent = m; $('#fok', d).disabled = false; } else closeDlg();
  };
  sum(); return d;
}
function shrink(file) { return new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onerror = no; i.onload = () => { const s = Math.min(i.width, i.height), c = document.createElement('canvas'); c.width = c.height = 360; c.getContext('2d').drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, 360, 360); URL.revokeObjectURL(u); let q = .75, d; do { d = c.toDataURL('image/jpeg', q); q -= .1; } while (d.length > 45000 && q > .2); ok(d); }; i.src = u; }); }
async function saveFile(name, data, type) {
  if (window.claude && claude.use) { const x = await claude.use('downloads'); if (!x) return toast('Downloads are not available here', true); try { await x.save({ filename: name, data }); } catch (e) { } return; }
  if (window.RestaurantApp) return /html/.test(type) ? RestaurantApp.print(name, data.replace(/<script>[\s\S]*?<\/script>/g, '')) : RestaurantApp.save(name, data);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
}
/* paper: straight to the printer window of the browser; the Android app and the preview use their own way */
function printPage(name, html) {
  if (window.RestaurantApp || (window.claude && claude.use)) return saveFile(name + '.html', html, 'text/html');
  const old = $('#paper'); if (old) old.remove(); const f = document.createElement('iframe'); f.id = 'paper'; f.title = name; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.srcdoc = html; document.body.append(f);
}
const csv = rows => '\ufeff' + rows.map(r => r.map(c => { let s = String(c ?? ''); if (/^[=+@]/.test(s) || (/^-/.test(s) && isNaN(s))) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
async function copy(t, msg = 'Copied') { try { await navigator.clipboard.writeText(t); toast(msg); } catch (e) { openDlg('Copy this text', `<textarea rows="10" readonly>${esc(t)}</textarea>`); } }
