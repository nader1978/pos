/* Start: decide between guest and staff, pick the data store, follow the address */
{
  const parse = () => { const h = decodeURIComponent(location.hash.slice(1)); if (h === 'order') return { p: 'menu', online: true }; const m = h.match(/^(table|review|rate)-([\w-]+)$/); return !m ? null : m[1] === 'table' ? { p: 'menu', table: m[2] } : m[1] === 'review' ? { p: 'rate', table: m[2] } : { p: 'rate', id: m[2] }; };
  let g = parse(), face = '';
  const route = () => { g = parse(); if (!g && Store.ready && !Store.canStaff) g = { p: 'menu', online: true }; const f = g ? 'guest' : 'staff'; if (face && f !== face && ['sharepoint', 'gateway'].includes(Store.kind)) return location.reload(); face = f; document.body.classList.remove('guest', 'staff', 'open'); document.body.classList.add(f); document.title = g ? (S0().name || 'Menu') : 'Orbit F&D'; g ? Guest.go(g) : Staff.go(location.hash.slice(1)); };
  addEventListener('hashchange', () => { closeDlg(); route(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) return closeDlg(); if (e.target.closest('[data-a=makelists]')) return Connect.make(); if (e.target.closest('[data-signin]')) return Connect.signIn(); face === 'guest' ? Guest.click(e) : Staff.click(e); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-a]')) Staff.click(e); }); document.addEventListener('input', e => face === 'staff' && !dlg().open && Staff.input(e));
  dlg().addEventListener('click', e => { if (e.target === dlg()) { const r = dlg().getBoundingClientRect(); if ((e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) && !$('form', dlg())) closeDlg(); } });
  document.addEventListener('change', e => { if (!e.target.matches('[data-lang]')) return; I18N.use(e.target.value, true); document.body.classList.remove('open'); face === 'guest' ? Guest.draw(true) : (Staff.draw(), e.target.id === 'dlang' && Staff.look()); });
  I18N.start(!!parse());
  let first = true; Store.on = c => { if (first && Store.ready) { first = false; route(); } Staff.changed(face === 'staff'); if (face === 'guest') { clearTimeout(Store.t); Store.t = setTimeout(() => Guest.draw(), 40); } };
  const say = (t, b = '') => { $('#app').innerHTML = `<div class="gmsg"><p>${esc(t)}</p>${b}</div>`; };
  (async () => {
    route(); const c = Connect.conf();
    try {
      if (window.DEMO) await Demo.start();
      else if (window.claude && claude.use) { if (!await usePreview(Store)) useLocal(Store); }
      else if (g && c.gateway) useGateway(Store, c.gateway, g.table, g.id);
      else if (c.clientId && g) say('Ordering is not connected yet. Please ask our staff.');
      else if (c.clientId) { if (!await Connect.start()) say('Sign in with your work account to open the restaurant system.', '<button class="pri big" data-signin>Sign in with Microsoft</button>'); }
      else useLocal(Store);
    } catch (e) { say('The system could not start: ' + e.message, '<button class="big" onclick="location.reload()">Try again</button>'); }
  })();
  if ('serviceWorker' in navigator && !window.DEMO && !(window.claude && claude.use) && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
