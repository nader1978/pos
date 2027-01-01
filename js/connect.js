/* Connection to Microsoft 365: sign-in, list set-up, and the settings that go into config.js */
const Connect = (() => {
  const conf = () => { const f = window.RESTAURANT || {}; return f.clientId ? f : { ...f, ...(mem.get('config') || {}) }; };
  const READ = ['https://graph.microsoft.com/Sites.ReadWrite.All'], MAKE = ['https://graph.microsoft.com/Sites.Manage.All']; let app, acct, scopes = READ;
  async function start() {
    const c = conf(); await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/msal-browser-2.38.3.min.js'; s.onload = ok; s.onerror = () => no(Error('The sign-in file did not load')); document.head.append(s); });
    app = new msal.PublicClientApplication({ auth: { clientId: c.clientId, authority: 'https://login.microsoftonline.com/' + (c.tenantId || 'organizations'), redirectUri: location.origin + location.pathname }, cache: { cacheLocation: 'localStorage' } });
    const r = await app.handleRedirectPromise(); acct = r && r.account || app.getAllAccounts()[0]; if (!acct) return false; Store.user = acct.username; if (mem.get('making')) scopes = MAKE;
    await useSharePoint(Store, token, c.siteUrl);
    if (mem.get('making') && Store.missing.length) await make(); return true;
  }
  const token = async () => { try { return (await app.acquireTokenSilent({ scopes, account: acct })).accessToken; } catch (e) { if (e instanceof msal.InteractionRequiredAuthError || /interaction|login|monitor_window_timeout/.test(e.errorCode || '')) { await app.acquireTokenRedirect({ scopes, account: acct }); return new Promise(() => { }); } throw e; } };
  /* proves to the e-invoice bridge who is asking; renewed when it is about to end */
  const idToken = async () => { let r = await app.acquireTokenSilent({ scopes, account: acct }); if (!r.idToken || !r.idTokenClaims || r.idTokenClaims.exp * 1000 < Date.now() + 12e4) r = await app.acquireTokenSilent({ scopes, account: acct, forceRefresh: true }); return r.idToken; };
  const signIn = () => app.loginRedirect({ scopes: READ, prompt: 'select_account' });
  async function make() { mem.set('making', true); scopes = MAKE; const d = openDlg('Making the SharePoint lists', '<p id="mk">Starting</p>'); try { await Store.makeLists(n => { $('#mk').textContent = 'Making ' + n; }); mem.set('making', false); closeDlg(); toast('All lists are ready'); } catch (e) { mem.set('making', false); openDlg('The lists could not be made', `<p>${esc(e.message)}</p><p>Making lists needs the owner of the SharePoint site and the permission Sites.Manage.All on the app registration.</p>`); } }
  const missing = () => `<div class="hello"><h1>Set up SharePoint</h1><p>${Store.missing.length} of ${allLists().length} lists are not on the site yet. The app can make them for you, with the right columns.</p><button class="pri big" data-a="makelists">Make the lists</button><details><summary>Missing lists</summary><p>${Store.missing.map(esc).join(', ')}</p></details></div>`;
  function open() {
    const c = conf(); form({ title: 'SharePoint connection', ok: 'Use on this device', v: c, fields: [{ k: 'tenantId', label: 'Directory (tenant) ID', wide: 1 }, { k: 'clientId', label: 'Application (client) ID', wide: 1 }, { k: 'siteUrl', label: 'SharePoint site address', wide: 1, hint: 'Such as https://yourcompany.sharepoint.com/sites/Restaurant' }, { k: 'gateway', label: 'Guest gateway address (Cloudflare Worker)', wide: 1 }], extra: '<p class="mut">To connect every device and the QR codes, copy the text below into config.js on your site. These are addresses, not passwords.</p><button type="button" id="cfg">Copy config.js</button>',
      onSave: o => { if (o.siteUrl && !/^https:\/\/[\w-]+\.sharepoint\.com\/sites\/[^\s/]+\/?$/.test(o.siteUrl)) return 'The site address should look like https://yourcompany.sharepoint.com/sites/Restaurant'; mem.set('config', o); setTimeout(() => location.reload(), 300); } });
    $('#cfg').onclick = () => { const g = k => $('#f-' + k).value.trim(); copy('window.RESTAURANT = ' + JSON.stringify({ tenantId: g('tenantId'), clientId: g('clientId'), siteUrl: g('siteUrl'), gateway: g('gateway') }, null, 2) + ';\n', 'config.js copied'); };
  }
  return { idToken, conf, start, signIn, make, missing, open, out: () => app && app.logoutRedirect({ account: acct }) };
})();
