/* Languages. Screens are written in English; this turns the visible text into the chosen language as it appears.
   Names, dishes, notes and comments typed by people stay as they were typed. */
const I18N = (() => {
  const LANGS = [['en', 'English', 'en-GB'], ['ar', 'العربية', 'ar-AE-u-nu-latn'], ['ur', 'اردو', 'ur-PK-u-nu-latn'], ['hi', 'हिन्दी', 'hi-IN-u-nu-latn'], ['ta', 'தமிழ்', 'ta-IN-u-nu-latn'], ['tl', 'Tagalog', 'fil-PH']];
  let lang = 'en', exact = {}, pats = [];
  const get = () => { try { return JSON.parse(localStorage.getItem('rest.lang')); } catch (e) { return null; } }, ok = c => LANGS.some(l => l[0] === c);
  function load() {
    exact = {}; pats = []; const n = LANGS.findIndex(l => l[0] === lang); if (n < 1) return;
    for (const row of LANG_TEXT.split('\n')) {
      const c = row.split('|'), en = c[0], to = c[n]; if (!to) continue;
      if (!en.includes('{}')) { exact[en] = to; continue; }
      pats.push({ re: new RegExp('^' + en.split('{}').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), to, len: en.replace(/{}/g, '').length, loose: en.startsWith('{}') && en.replace(/{}/g, '').length < 14 });
    }
    pats.sort((a, b) => b.len - a.len);
  }
  const UNIT = /^([+\-(]?[\d.,]+\)?) (kg|g|ml|litre|piece|box|bag|tray|tin|bunch)( .+)?$/, comma = () => lang === 'ar' || lang === 'ur' ? '، ' : ', ';
  function tr(s, deep = 0) {
    if (lang === 'en' || !s) return s; if (exact[s] !== undefined) return exact[s]; if (deep > 4 || !/[A-Za-z]/.test(s)) return s;
    let m; if ((m = s.match(UNIT))) return m[1] + ' ' + (exact[m[2]] || m[2]) + (m[3] || ''); if ((m = s.match(/^(.+) \((g|ml|piece)\)$/))) return m[1] + ' (' + exact[m[2]] + ')'; if ((m = s.match(/^(\d{4}) (.+)$/)) && exact[m[2]]) return m[1] + ' ' + exact[m[2]];
    for (const p of pats) { if (!(m = s.match(p.re)) || (p.loose && !/\d/.test(m[1]))) continue; let i = 0; return p.to.replace(/{(\d?)}/g, (_, k) => tr(m[k ? +k : ++i], deep + 1)); }
    if (s.includes(', ')) { const a = s.split(', '), b = a.map(x => tr(x.trim(), deep + 1)); if (b.some((x, i) => x !== a[i])) return b.join(comma()); }
    return s;
  }
  const text = n => { const p = n.parentElement; if (!p || p.closest('script,style,textarea,.notr')) return; const s = n.data, c = s.trim().replace(/\s+/g, ' '); if (!c || !/[A-Za-z]/.test(c)) return; let r = tr(c); if (r === c && /^, /.test(c)) r = comma() + tr(c.slice(2)); if (r !== c) n.data = s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0]; };
  const ATTR = ['placeholder', 'aria-label', 'title', 'data-l'];
  function walk(root) {
    if (root.nodeType === 3) return text(root); if (root.nodeType !== 1) return; const w = document.createTreeWalker(root, 4), a = []; while (w.nextNode()) a.push(w.currentNode); a.forEach(text);
    for (const e of [root, ...root.querySelectorAll('[placeholder],[aria-label],[title],td[data-l]')]) if (!e.closest('.notr')) for (const k of ATTR) { const v = e.getAttribute(k); if (v && (k !== 'data-l' || e.tagName === 'TD')) { const r = tr(v); if (r !== v) e.setAttribute(k, r); } }
  }
  const watch = new MutationObserver(ms => { if (lang === 'en') return; for (const m of ms) { if (m.type === 'characterData') text(m.target); else for (const n of m.addedNodes) walk(n); } });
  function use(c, keep) { lang = ok(c) ? c : 'en'; if (keep) try { localStorage.setItem('rest.lang', JSON.stringify(lang)); } catch (e) { } load(); document.documentElement.lang = lang === 'tl' ? 'fil' : lang; document.documentElement.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'; }
  function start(guest) { let c = get(); if (!ok(c)) c = guest ? (navigator.languages || [navigator.language]).map(x => x.slice(0, 2).toLowerCase().replace('fi', 'tl')).find(ok) || 'en' : 'en'; use(c); watch.observe(document.body, { childList: true, subtree: true, characterData: true }); walk(document.body); }
  /* for printed pages, which are built as text */
  const html = h => { const d = document.createElement('div'); d.innerHTML = h; walk(d); return d.innerHTML; };
  const picker = id => `<label class="lang notr"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><select id="${id}" data-lang aria-label="Language">${LANGS.map(l => `<option value="${l[0]}"${l[0] === lang ? ' selected' : ''}>${l[1]}</option>`).join('')}</select></label>`;
  return { start, use, tr, html, picker, get lang() { return lang; }, get dir() { return document.documentElement.dir; }, get loc() { return LANGS.find(l => l[0] === lang)[2]; } };
})();
