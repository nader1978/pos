/* Data layer. The same screens work on three stores:
     SharePoint  - staff on the real site (Microsoft sign-in, one SharePoint list per table, like ORBIT)
     Gateway     - guests on the real site (no sign-in; the free Cloudflare Worker reads and writes SharePoint for them)
     Preview     - the claude.ai preview (its own database), or this browser only when nothing is connected yet */
const COLS = ['settings', 'users', 'tables', 'zones', 'drivers', 'menu', 'recipes', 'ingredients', 'suppliers', 'purchases', 'receipts', 'payments', 'moves', 'expenses', 'employees', 'hrset', 'hrfiles', 'papers', 'attendance', 'leaves', 'loans', 'payruns', 'journals', 'shifts', 'companies', 'einvoices', 'orders', 'surveys', 'closings'];
/* SharePoint lists: [app field, column name, kind]. t text, n number, d date-time, m long text, b yes/no, j JSON in long text. kids = child lists */
const LISTS = {
  settings: { list: 'Rest_Settings', title: 'id', cols: [['json', 'DataJson', 'j*']] },
  users: { list: 'Rest_Users', title: 'name', cols: [['email', 'Email', 't'], ['role', 'UserRole', 't']] },
  tables: { list: 'Rest_Tables', title: 'name', cols: [['seats', 'Seats', 'n'], ['off', 'Inactive', 'b']] },
  zones: { list: 'Rest_DeliveryAreas', title: 'name', cols: [['nameAr', 'NameArabic', 't'], ['fee', 'DeliveryFee', 'n'], ['min', 'MinOrder', 'n'], ['mins', 'Minutes', 'n'], ['off', 'Inactive', 'b']] },
  drivers: { list: 'Rest_Drivers', title: 'name', cols: [['phone', 'Phone', 't'], ['off', 'Inactive', 'b']] },
  menu: { list: 'Rest_Menu', title: 'name', cols: [['nameAr', 'NameArabic', 't'], ['cat', 'Category', 't'], ['catAr', 'CategoryArabic', 't'], ['price', 'Price', 'n'], ['desc', 'Details', 'm'], ['descAr', 'DetailsArabic', 'm'], ['station', 'Station', 't'], ['hue', 'Look', 't'], ['photo', 'PhotoData', 'm'], ['off', 'SoldOut', 'b'], ['sort', 'SortNo', 'n']] },
  recipes: { list: 'Rest_Recipes', title: 'name', cols: [['portions', 'Portions', 'n'], ['method', 'Method', 'm']], kids: { lines: { list: 'Rest_RecipeLines', cols: [['i', 'IngredientId', 't'], ['name', 'Ingredient', 't'], ['q', 'Qty', 'n'], ['unit', 'Unit', 't'], ['loss', 'LossPct', 'n']] } } },
  ingredients: { list: 'Rest_Ingredients', title: 'name', cols: [['cat', 'Category', 't'], ['unit', 'StockUnit', 't'], ['buy', 'BuyUnit', 't'], ['factor', 'UnitsPerBuyUnit', 'n'], ['price', 'BuyPrice', 'n'], ['min', 'MinQty', 'n'], ['par', 'FullQty', 'n'], ['supplier', 'SupplierId', 't'], ['off', 'Inactive', 'b']] },
  suppliers: { list: 'Rest_Suppliers', title: 'name', cols: [['contact', 'ContactPerson', 't'], ['phone', 'Phone', 't'], ['email', 'Email', 't'], ['terms', 'PaymentDays', 'n'], ['trn', 'TRN', 't']] },
  purchases: { list: 'Rest_PurchaseOrders', title: 'no', cols: [['at', 'EntryDate', 'd'], ['supplier', 'SupplierId', 't'], ['due', 'DeliveryDate', 't'], ['status', 'OrderState', 't'], ['note', 'Remarks', 'm'], ['total', 'Total', 'n'], ['by', 'EnteredBy', 't']], kids: { lines: { list: 'Rest_PurchaseLines', cols: [['i', 'IngredientId', 't'], ['name', 'Ingredient', 't'], ['q', 'Qty', 'n'], ['unit', 'Unit', 't'], ['price', 'Price', 'n']] } } },
  receipts: { list: 'Rest_GoodsReceipts', title: 'no', cols: [['at', 'EntryDate', 'd'], ['po', 'PurchaseId', 't'], ['supplier', 'SupplierId', 't'], ['invoice', 'InvoiceNo', 't'], ['loc', 'StockLocation', 't'], ['pay', 'PayMethod', 't'], ['net', 'Net', 'n'], ['vat', 'VAT', 'n'], ['total', 'Total', 'n'], ['by', 'EnteredBy', 't']], kids: { lines: { list: 'Rest_ReceiptLines', cols: [['i', 'IngredientId', 't'], ['name', 'Ingredient', 't'], ['q', 'Qty', 'n'], ['unit', 'Unit', 't'], ['f', 'UnitsPerBuyUnit', 'n'], ['price', 'Price', 'n']] } } },
  payments: { list: 'Rest_SupplierPayments', title: 'ref', cols: [['at', 'EntryDate', 'd'], ['supplier', 'SupplierId', 't'], ['amount', 'Amount', 'n'], ['pay', 'PayMethod', 't'], ['by', 'EnteredBy', 't']] },
  moves: { list: 'Rest_StockMovements', title: 'name', big: true, cols: [['at', 'EntryDate', 'd'], ['type', 'MoveType', 't'], ['i', 'IngredientId', 't'], ['q', 'Qty', 'n'], ['c', 'UnitCost', 'n'], ['loc', 'StockLocation', 't'], ['to', 'ToLocation', 't'], ['reason', 'Reason', 'm'], ['by', 'EnteredBy', 't']] },
  expenses: { list: 'Rest_Expenses', title: 'desc', cols: [['at', 'EntryDate', 'd'], ['cat', 'AccountCode', 'n'], ['supplier', 'SupplierId', 't'], ['net', 'Net', 'n'], ['vat', 'VAT', 'n'], ['pay', 'PayMethod', 't'], ['ref', 'InvoiceNo', 't'], ['by', 'EnteredBy', 't']] },
  /* people. priv lists hold pay, visas and leave: in SharePoint give only the owner, HR and accountant access to them.
     Everyone else's app then simply works without them. */
  employees: { list: 'Rest_Employees', title: 'name', cols: [['no', 'StaffNo', 't'], ['job', 'JobTitle', 't'], ['dept', 'Team', 't'], ['phone', 'Phone', 't'], ['join', 'JoinDate', 't'], ['left', 'LastDay', 't'], ['rest', 'RestDay', 't'], ['start', 'ShiftStart', 't'], ['hours', 'HoursPerDay', 'n'], ['brk', 'BreakMinutes', 'n'], ['pin', 'ClockPin', 't']] },
  hrset: { list: 'Rest_HrSettings', title: 'id', priv: true, cols: [['json', 'DataJson', 'j*']] },
  hrfiles: { list: 'Rest_StaffPay', title: 'name', priv: true, cols: [['basic', 'BasicPay', 'n'], ['housing', 'Housing', 'n'], ['transport', 'Transport', 'n'], ['other', 'OtherAllowance', 'n'], ['nation', 'Nationality', 't'], ['labour', 'LabourCardNo', 't'], ['route', 'BankRouting', 't'], ['iban', 'IBAN', 't'], ['taken', 'LeaveTakenBefore', 'n'], ['noeos', 'NoGratuity', 'b']] },
  papers: { list: 'Rest_Documents', title: 'type', priv: true, cols: [['emp', 'EmployeeId', 't'], ['no', 'DocNumber', 't'], ['issue', 'IssueDate', 't'], ['expiry', 'ExpiryDate', 't'], ['warn', 'WarnDays', 'n'], ['busy', 'RenewalStarted', 'b'], ['note', 'Remarks', 'm']] },
  attendance: { list: 'Rest_Attendance', title: 'name', days: 100, cols: [['at', 'EntryDate', 'd'], ['emp', 'EmployeeId', 't'], ['date', 'WorkDate', 't'], ['s', 'DayStatus', 't'], ['in', 'ClockIn', 'd'], ['out', 'ClockOut', 'd'], ['ot', 'OvertimeHours', 'n'], ['ot2', 'OvertimeHighHours', 'n'], ['note', 'Remarks', 'm'], ['by', 'EnteredBy', 't']] },
  leaves: { list: 'Rest_Leave', title: 'name', priv: true, cols: [['at', 'EntryDate', 'd'], ['emp', 'EmployeeId', 't'], ['type', 'LeaveType', 't'], ['from', 'FromDate', 't'], ['to', 'ToDate', 't'], ['status', 'LeaveState', 't'], ['note', 'Remarks', 'm'], ['by', 'EnteredBy', 't']] },
  loans: { list: 'Rest_StaffLoans', title: 'name', priv: true, cols: [['at', 'EntryDate', 'd'], ['emp', 'EmployeeId', 't'], ['amount', 'Amount', 'n'], ['monthly', 'MonthlyAmount', 'n'], ['pay', 'PayMethod', 't'], ['note', 'Remarks', 'm'], ['by', 'EnteredBy', 't']] },
  payruns: { list: 'Rest_Payroll', title: 'period', priv: true, cols: [['at', 'EntryDate', 'd'], ['kind', 'RunKind', 't'], ['status', 'RunState', 't'], ['total', 'Total', 'n'], ['pay', 'PayMethod', 't'], ['paidAt', 'PaidAt', 'd'], ['by', 'EnteredBy', 't']], kids: { lines: { list: 'Rest_PayrollLines', cols: [['e', 'EmployeeId', 't'], ['name', 'Employee', 't'], ['basic', 'BasicPay', 'n'], ['allow', 'Allowances', 'n'], ['days', 'DaysEmployed', 'n'], ['absent', 'UnpaidDays', 'n'], ['absAmt', 'UnpaidAmount', 'n'], ['ot', 'OvertimeHours', 'n'], ['ot2', 'OvertimeHighHours', 'n'], ['otAmt', 'OvertimePay', 'n'], ['add', 'Additions', 'n'], ['ded', 'Deductions', 'n'], ['loan', 'LoanRepaid', 'n'], ['net', 'NetPay', 'n'], ['eos', 'GratuitySetAside', 'n'], ['eosPay', 'GratuityPaid', 'n'], ['leavePay', 'LeavePaid', 'n'], ['lv', 'LeaveDays', 'n'], ['gap', 'DaysNotRecorded', 'n'], ['fix', 'LoanFixed', 't'], ['note', 'Remarks', 'm']] } } },
  journals: { list: 'Rest_Journals', title: 'no', cols: [['at', 'EntryDate', 'd'], ['desc', 'Details', 'm'], ['src', 'SourceRef', 't'], ['by', 'EnteredBy', 't']], kids: { lines: { list: 'Rest_JournalLines', cols: [['a', 'AccountCode', 'n'], ['name', 'Account', 't'], ['d', 'Debit', 'n'], ['c', 'Credit', 'n']] } } },
  companies: { list: 'Rest_Companies', title: 'name', cols: [['trn', 'TRN', 't'], ['net', 'OnEInvoiceNetwork', 'b'], ['street', 'Street', 't'], ['city', 'City', 't'], ['emirate', 'Emirate', 't'], ['licType', 'LicenceKind', 't'], ['licNo', 'LicenceNo', 't'], ['licAuth', 'LicenceAuthority', 't'], ['phone', 'Phone', 't'], ['email', 'Email', 't'], ['days', 'PaymentDays', 'n']] },
  einvoices: { list: 'Rest_EInvoices', title: 'no', cols: [['at', 'EntryDate', 'd'], ['type', 'InvoiceType', 't'], ['day', 'IssueDay', 't'], ['due', 'DueDay', 't'], ['uuid', 'InvoiceUUID', 't'], ['company', 'CompanyId', 't'], ['buyer', 'BuyerJson', 'j'], ['seller', 'SellerJson', 'j'], ['parts', 'BillsJson', 'j'], ['paid', 'IsPaid', 'b'], ['pay', 'PayCode', 't'], ['note', 'Remarks', 'm'], ['rate', 'VATRate', 'n'], ['cur', 'CurrencyCode', 't'], ['total', 'Total', 'n'], ['why', 'CreditReason', 't'], ['ref', 'InvoiceRefJson', 'j'], ['status', 'SendState', 't'], ['test', 'IsPractice', 'b'], ['pid', 'ProviderRef', 't'], ['msg', 'ProviderMessage', 'm'], ['sentAt', 'SentAt', 'd'], ['xml', 'InvoiceXml', 'm'], ['by', 'EnteredBy', 't']] },
  shifts: { list: 'Rest_TillShifts', title: 'no', cols: [['at', 'EntryDate', 'd'], ['till', 'TillName', 't'], ['by', 'EnteredBy', 't'], ['float', 'OpeningCash', 'n'], ['cash', 'CashMovesJson', 'j'], ['closedAt', 'ClosedAt', 'd'], ['closedBy', 'ClosedBy', 't'], ['counted', 'CountedCash', 'n'], ['expected', 'ExpectedCash', 'n'], ['diff', 'Difference', 'n'], ['sum', 'SummaryJson', 'j'], ['note', 'Remarks', 'm']] },
  orders: { list: 'Rest_Orders', title: 'no', big: true, cols: [['at', 'EntryDate', 'd'], ['table', 'TableId', 't'], ['tname', 'TableName', 't'], ['kind', 'OrderKind', 't'], ['guest', 'GuestName', 't'], ['phone', 'Phone', 't'], ['zone', 'AreaId', 't'], ['area', 'Area', 't'], ['address', 'Address', 'm'], ['wish', 'PayWish', 't'], ['fee', 'DeliveryFee', 'n'], ['driver', 'Driver', 't'], ['outAt', 'LeftAt', 'd'], ['acct', 'CustomerAccount', 't'], ['note', 'Remarks', 'm'], ['status', 'OrderState', 't'], ['startAt', 'CookingAt', 'd'], ['readyAt', 'ReadyAt', 'd'], ['servedAt', 'ServedAt', 'd'], ['paidAt', 'PaidAt', 'd'], ['pay', 'PayMethod', 't'], ['disc', 'Discount', 'n'], ['total', 'Total', 'n'], ['vat', 'VAT', 'n'], ['cost', 'FoodCost', 'n'], ['cook', 'Cook', 't'], ['by', 'EnteredBy', 't'], ['shift', 'TillShiftId', 't'], ['cashAmt', 'CashPart', 'n'], ['refundAt', 'RefundedAt', 'd'], ['refundPay', 'RefundMethod', 't'], ['backShift', 'RefundShiftId', 't'], ['why', 'RefundReason', 'm']],
    kids: { lines: { list: 'Rest_OrderLines', cols: [['m', 'DishId', 't'], ['name', 'Dish', 't'], ['qty', 'Qty', 'n'], ['price', 'Price', 'n'], ['c', 'FoodCost', 'n'], ['note', 'Remarks', 'm']] }, usage: { list: 'Rest_OrderUsage', cols: [['i', 'IngredientId', 't'], ['name', 'Ingredient', 't'], ['q', 'Qty', 'n'], ['c', 'UnitCost', 'n'], ['loc', 'StockLocation', 't']] } } },
  surveys: { list: 'Rest_Surveys', title: 'no', cols: [['at', 'EntryDate', 'd'], ['tname', 'TableName', 't'], ['overall', 'Overall', 'n'], ['taste', 'Taste', 'n'], ['quality', 'FoodQuality', 'n'], ['service', 'Service', 'n'], ['speed', 'Speed', 'n'], ['clean', 'Cleanliness', 'n'], ['comment', 'Comment', 'm'], ['phone', 'Phone', 't'], ['dishes', 'DishRatingsJson', 'j']] },
  closings: { list: 'Rest_Closings', title: 'id', cols: [['at', 'EntryDate', 'd'], ['profit', 'Profit', 'n'], ['acc', 'BalancesJson', 'j'], ['stock', 'StockJson', 'j']] }
};
const newId = (n = 10) => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(x => a[x % a.length]).join(''); };

const Store = {
  D: Object.fromEntries(COLS.map(c => [c, {}])), kind: '', user: '', ready: false, canStaff: true, note: '', on() {},
  async put(col, doc) {
    const old = this.D[col][doc.id]; this.D[col][doc.id] = doc; this.on(col);
    try { await this.write(col, doc, old); } catch (e) { if (old) this.D[col][doc.id] = old; else delete this.D[col][doc.id]; this.on(col); throw e; }
    return doc;
  },
  async del(col, id) { const old = this.D[col][id]; delete this.D[col][id]; this.on(col); try { await this.erase(col, id, old); } catch (e) { this.D[col][id] = old; this.on(col); throw e; } }
};

/* only what changed is sent, so a cashier taking payment and a cook marking ready never undo each other */
function changed(old, d) { const o = {}; for (const k of new Set([...Object.keys(old), ...Object.keys(d)])) if (JSON.stringify(old[k]) !== JSON.stringify(d[k])) o[k] = d[k] === undefined ? null : JSON.parse(JSON.stringify(d[k])); return o; }

/* ---------- this browser only ---------- */
function useLocal(S) {
  S.kind = 'local'; const K = window.DEMO ? 'orbit-demo-data' + (window.HOSTED ? location.pathname : '') : 'restaurant-data'; try { Object.assign(S.D, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(K, JSON.stringify(S.D)); } catch (e) { } };
  S.write = async () => save(); S.erase = async () => save(); S.ready = true; S.on();
  addEventListener('storage', e => { if (e.key === K && e.newValue) { Object.assign(S.D, JSON.parse(e.newValue)); S.on(); } });
}

/* ---------- claude.ai preview database ---------- */
async function usePreview(S) {
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db) return false;
  S.kind = 'preview'; if (user) { try { S.canStaff = (await user.canEdit()) !== false; } catch (e) { } }
  const again = async f => { for (let n = 0; ; n++) try { return await f(); } catch (e) { if (n > 5 || !['resource_exhausted', 'unavailable'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 600 * 2 ** n * (1 + Math.random()))); } };
  S.write = (c, d, old) => again(() => old ? db.doc(c + '/' + d.id).update(changed(old, d)) : db.doc(c + '/' + d.id).set(JSON.parse(JSON.stringify(d)))); S.erase = (c, id) => again(() => db.doc(c + '/' + id).delete());
  const need = new Set(COLS); const slow = setTimeout(() => { S.note = 'The data is slow to answer. What you see may be out of date.'; S.ready = true; S.on(); }, 10000);
  for (const c of COLS) db.collection(c).onSnapshot(s => {
    const m = {}; s.docs.forEach(d => m[d.id] = { ...d.data(), id: d.id }); S.D[c] = m;
    if (!s.metadata.fromCache) need.delete(c); if (!need.size && !S.ready) S.ready = true; if (!need.size) { clearTimeout(slow); S.note = ''; } S.on(c);
  }, e => { clearTimeout(slow); S.ready = true; S.note = 'The connection to the data was lost. Reload the page.'; S.on(c); });
  return true;
}

/* ---------- guests on the real site ---------- */
function useGateway(S, url, tableId, orderId) {
  S.kind = 'gateway'; S.canStaff = false;
  const call = async b => { const r = await fetch(url, { method: 'POST', body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'The restaurant could not be reached'); return j; };
  const take = j => { for (const c of ['settings', 'tables', 'zones', 'menu', 'orders', 'surveys']) if (j[c]) for (const d of j[c]) S.D[c][d.id] = d; S.ready = true; S.on(); };
  S.write = async (c, d) => { if (c === 'orders') take(await call({ a: 'order', order: d })); else if (c === 'surveys') await call({ a: 'survey', survey: d }); else throw Error('Not allowed'); };
  S.erase = async () => { throw Error('Not allowed'); };
  S.track = async ids => { if (ids.length) take(await call({ a: 'status', ids })); };
  call({ a: 'menu', table: tableId || '', order: orderId || '' }).then(take, e => { S.ready = true; S.note = e.message; S.on(); });
}

/* ---------- SharePoint through Microsoft Graph ---------- */
const kindOf = k => k[0];
function spOut(cols, d) { const f = {}; for (const [k, c, t] of cols) { let v = t === 'j*' ? { ...d, id: undefined } : d[k]; const K = kindOf(t); f[c] = v === undefined || v === '' || v === null ? null : K === 'j' ? JSON.stringify(v) : K === 'n' ? +v : K === 'b' ? !!v : String(v); } return f; }
function spIn(cols, f) { const d = {}; for (const [k, c, t] of cols) { const v = f[c]; if (v === undefined || v === null) continue; const K = kindOf(t); if (t === 'j*') { try { Object.assign(d, JSON.parse(v)); } catch (e) { } } else if (K === 'j') { try { d[k] = JSON.parse(v); } catch (e) { } } else d[k] = K === 'n' ? +v : K === 'd' ? new Date(v).toISOString() : v; } return d; }
function spColumns(cols, child, big) {
  const def = { t: { text: { maxLength: 255 } }, n: { number: { decimalPlaces: 'automatic' } }, d: { dateTime: { format: 'dateTime' } }, m: { text: { allowMultipleLines: true, textType: 'plain' } }, j: { text: { allowMultipleLines: true, textType: 'plain' } }, b: { boolean: {} } };
  const out = [{ name: 'RecId', indexed: true, text: { maxLength: 80 } }]; if (child) out.push({ name: 'ParentId', indexed: true, text: { maxLength: 80 } }, { name: 'LineNo', number: {} }); if (child && big) out.push({ name: 'EntryDate', indexed: true, ...def.d });
  for (const [, c, t] of cols) out.push({ name: c, ...(c === 'EntryDate' && big ? { indexed: true } : {}), ...def[kindOf(t)] }); return out;
}
function Graph(token, siteUrl) {
  const base = 'https://graph.microsoft.com/v1.0'; let site = '', lists = {};
  const req = async (path, o = {}, n = 0) => {
    const r = await fetch(path.startsWith('http') ? path : base + path, { ...o, headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json', Prefer: 'HonorNonIndexedQueriesWarningMayFailRandomly', ...(o.headers || {}) } });
    if ((r.status === 429 || r.status >= 500) && n < 4) { await new Promise(x => setTimeout(x, (+r.headers.get('retry-after') || 2 ** n) * 1000)); return req(path, o, n + 1); }
    const j = r.status === 204 ? {} : await r.json().catch(() => ({})); if (!r.ok) { const e = Error((j.error && j.error.message) || 'SharePoint answered ' + r.status); e.status = r.status; throw e; } return j;
  };
  const all = async path => { let out = [], j = await req(path); for (; ;) { out = out.concat(j.value); if (!j['@odata.nextLink']) return out; j = await req(j['@odata.nextLink']); } };
  return {
    async open() { const u = new URL(siteUrl); site = (await req(`/sites/${u.hostname}:${u.pathname.replace(/\/$/, '')}`)).id; lists = {}; for (const l of await all(`/sites/${site}/lists?$select=id,displayName&$top=200`)) lists[l.displayName] = l.id; },
    has: n => !!lists[n],
    async create(name, columns) { const l = await req(`/sites/${site}/lists`, { method: 'POST', body: JSON.stringify({ displayName: name, columns, list: { template: 'genericList' } }) }); lists[name] = l.id; },
    /* columns added in a later version of this app */
    async extend(name, columns) { const have = new Set((await all(`/sites/${site}/lists/${lists[name]}/columns?$select=name&$top=200`)).map(c => c.name)); for (const c of columns) if (!have.has(c.name)) await req(`/sites/${site}/lists/${lists[name]}/columns`, { method: 'POST', body: JSON.stringify(c) }); },
    items: (n, filter) => all(`/sites/${site}/lists/${lists[n]}/items?$expand=fields&$top=2000${filter ? '&$filter=' + encodeURIComponent(filter) : ''}`),
    add: (n, fields) => req(`/sites/${site}/lists/${lists[n]}/items`, { method: 'POST', body: JSON.stringify({ fields }) }),
    edit: (n, id, fields) => req(`/sites/${site}/lists/${lists[n]}/items/${id}/fields`, { method: 'PATCH', body: JSON.stringify(fields) }),
    drop: (n, id) => req(`/sites/${site}/lists/${lists[n]}/items/${id}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; })
  };
}
function allLists() { const out = []; for (const c of Object.values(LISTS)) { out.push([c.list, spColumns(c.cols, false, c.big || c.days), !!c.priv]); for (const k of Object.values(c.kids || {})) out.push([k.list, spColumns(k.cols, true, c.big), !!c.priv]); } return out; }

async function useSharePoint(S, token, siteUrl, timers = true) {
  S.kind = 'sharepoint'; const G = S.G = Graph(token, siteUrl), row = {}, kid = {}; /* row: list+RecId -> item id; kid: child rows of each record */
  await G.open(); const gone = allLists().filter(([n]) => !G.has(n)); S.missing = gone.some(x => !x[2]) ? gone.map(([n]) => n) : []; S.hidden = gone.filter(x => x[2]).map(([n]) => n); /* only private lists missing: this person may not see them, or they are not made yet */
  S.makeLists = async say => { for (const [n, cols] of allLists()) { say && say(n); if (G.has(n)) await G.extend(n, cols); else await G.create(n, cols); } S.missing = []; S.hidden = []; await S.refresh(COLS); S.ready = true; S.on(); };
  const busy = new Map(), touched = new Map();
  /* a record saved while a read was on its way keeps the saved version */
  const keep = (c, m, t0) => { for (const k of new Set([...busy.keys(), ...[...touched].filter(([, t]) => t >= t0).map(([k]) => k)])) if (k.startsWith(c + '/')) { const i = k.slice(c.length + 1); if (S.D[c][i]) m[i] = S.D[c][i]; else delete m[i]; } return m; };
  async function read(c, since) {
    const L = LISTS[c]; if (L.priv && !G.has(L.list)) return {}; const f = since ? `fields/EntryDate ge '${since}'` : '', kids = Object.entries(L.kids || {});
    const [rows, ...ks] = await Promise.all([G.items(L.list, f), ...kids.map(([, k]) => G.items(k.list, L.big ? f : ''))]), m = {};
    for (const it of rows.sort((a, b) => a.id - b.id)) { const x = it.fields, id = x.RecId; if (!id) continue; row[L.list + id] = it.id; const d = spIn(L.cols, x); d.id = id; if (L.title !== 'id') d[L.title] = x.Title === '-' ? '' : x.Title; for (const [k] of kids) d[k] = []; m[id] = d; }
    kids.forEach(([k, K], n) => { const by = {}; for (const it of ks[n]) { const p = it.fields.ParentId; (by[p] = by[p] || []).push(it); }
      for (const [p, a] of Object.entries(by)) if (m[p]) { const seen = new Set(); a.sort((x, y) => x.id - y.id); const u = a.filter(i => !seen.has(i.fields.LineNo) && seen.add(i.fields.LineNo)).sort((x, y) => x.fields.LineNo - y.fields.LineNo); kid[K.list + p] = u.map(i => i.id); m[p][k] = u.map(i => spIn(K.cols, i.fields)); } });
    return m;
  }
  S.refresh = async cols => {
    const cl = Core.lastClose(S.D); await Promise.all(cols.map(async c => { const t0 = Date.now(), m = await read(c, LISTS[c].days ? new Date(t0 - LISTS[c].days * 864e5).toISOString() : LISTS[c].big && cl ? cl.at : ''); keep(c, m, t0); S.D[c] = m; }));
  };
  /* the live board only asks for the last day of orders */
  S.live = async () => { const t0 = Date.now(), m = keep('orders', await read('orders', new Date(t0 - 864e5).toISOString()), t0); Object.assign(S.D.orders, m); S.on('orders'); };
  let last = Promise.resolve();
  S.write = (c, d, old) => { /* one save at a time, in order */
    const key = c + '/' + d.id; busy.set(key, (busy.get(key) || 0) + 1);
    const run = async () => {
      const L = LISTS[c], f = { Title: String((L.title === 'id' ? d.id : d[L.title]) || '-').slice(0, 250), RecId: d.id, ...spOut(L.cols, d) }, id = row[L.list + d.id];
      /* child rows go first, so a dish line is never missing from a saved order */
      for (const [k, K] of Object.entries(L.kids || {})) {
        if (id && old && JSON.stringify(old[k]) === JSON.stringify(d[k])) continue;
        const have = kid[K.list + d.id] || [], want = d[k] || [], ids = [];
        for (let n = 0; n < want.length; n++) { const x = want[n], g = Object.assign({ Title: String(x.name || (S.D.ingredients[x.i] || {}).name || '-').slice(0, 250), RecId: d.id + '-' + n, ParentId: d.id, LineNo: n }, L.big ? { EntryDate: d.at } : {}, spOut(K.cols, { ...x, name: x.name || (S.D.ingredients[x.i] || {}).name })); if (have[n]) { await G.edit(K.list, have[n], g); ids.push(have[n]); } else ids.push((await G.add(K.list, g)).id); kid[K.list + d.id] = ids.concat(have.slice(ids.length)); }
        for (const x of have.slice(want.length)) await G.drop(K.list, x); kid[K.list + d.id] = ids;
      }
      if (id && old) { const was = spOut(L.cols, old); for (const k of Object.keys(was)) if (was[k] === f[k]) delete f[k]; }
      if (id) await G.edit(L.list, id, f); else row[L.list + d.id] = (await G.add(L.list, f)).id;
    };
    const p = last.then(run, run); last = p.catch(() => { }); return p.finally(() => { touched.set(key, Date.now()); const n = busy.get(key) - 1; n ? busy.set(key, n) : busy.delete(key); });
  };
  S.erase = async (c, id) => { const L = LISTS[c]; touched.set(c + '/' + id, Date.now() + 5000); for (const K of Object.values(L.kids || {})) for (const x of kid[K.list + id] || []) await G.drop(K.list, x); if (row[L.list + id]) await G.drop(L.list, row[L.list + id]); delete row[L.list + id]; };
  if (S.missing.length) { S.ready = true; S.on(); return; }
  await S.refresh(['closings']); await S.refresh(COLS.filter(c => c !== 'closings')); S.ready = true; S.on();
  if (timers) {
    const loop = (f, ms) => setTimeout(async () => { if (!document.hidden) try { await f(); S.note = ''; } catch (e) { S.note = 'SharePoint is not answering: ' + e.message; S.on(); } loop(f, ms); }, ms);
    loop(S.live, 8000); loop(async () => { await S.refresh(COLS); S.on(); }, 90000);
  }
}
if (typeof module !== 'undefined') module.exports = { COLS, LISTS, Store, useSharePoint, spIn, spOut, newId, allLists };
