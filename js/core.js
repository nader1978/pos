/* Calculation core: stock, food cost, books and KPIs. No screen code here, so it can be tested alone.
   Every figure is worked out from the saved records:
     receipts  -> stock in,  inventory up, supplier owed (or cash paid)
     moves     -> waste, counts, corrections, transfers, opening stock
     orders    -> at "ready" the recipe quantities leave stock at average cost, and the sale is counted
     expenses, payments -> books */
const Core = (() => {
  const r2 = n => Math.round((+n || 0) * 100) / 100, r4 = n => Math.round((+n || 0) * 1e4) / 1e4;
  const ACC = {
    1000: 'Cash', 1010: 'Bank and card', 1100: 'Unpaid bills', 1200: 'Food inventory', 1300: 'VAT paid on purchases', 1400: 'Staff loans and advances', 1500: 'Equipment and furniture', 1590: 'Depreciation to date',
    2000: 'Owed to suppliers', 2100: 'VAT collected on sales', 2200: 'Loans', 2300: 'Other amounts to pay', 2310: 'Salaries to pay', 2350: 'End of service owed to staff', 3000: 'Owner capital', 3050: 'Owner drawings', 3100: 'Profit of closed periods',
    4000: 'Food and drink sales', 4010: 'Delivery income', 5000: 'Food cost', 5100: 'Waste and stock differences'
  };
  const EXP = { 6000: 'Salaries', 6015: 'Visas and staff documents', 6010: 'Rent', 6020: 'Electricity and water', 6030: 'Gas', 6040: 'Cleaning', 6050: 'Packaging', 6060: 'Maintenance', 6070: 'Marketing', 6080: 'Delivery and transport', 6090: 'Licences and fees', 6100: 'Internet and phone', 6900: 'Other expenses' };
  Object.assign(ACC, EXP, { 6005: 'End of service and leave pay', 6800: 'Depreciation', 6850: 'Loan interest and bank charges', 6950: 'Cash differences at the till' });
  const list = o => Object.values(o || {});
  const day = iso => { const d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const payAcc = m => m === 'Cash' ? 1000 : m === 'Credit' ? 2000 : 1010;
  /* how much of a bill was paid in cash: all, none, or a part */
  const cashOf = o => o.pay === 'Cash' ? r2(o.total) : o.pay === 'Cash and card' ? r2(Math.min(+o.cashAmt || 0, o.total)) : 0;
  const feeNet = o => o.total ? r2((+o.fee || 0) * (o.total - o.vat) / o.total) : 0;
  const lastClose = D => list(D.closings).sort((a, b) => a.at < b.at ? 1 : -1)[0] || null;

  /* prices on the menu include VAT, as UAE menus must */
  function totals(lines, disc, rate, fee = 0) {
    const gross = r2(lines.reduce((s, l) => s + l.price * l.qty, 0)), total = r2(Math.max(0, gross - (+disc || 0)) + (+fee || 0));
    const vat = r2(total * rate / (100 + rate)); return { gross, total, vat, net: r2(total - vat) };
  }
  /* what one order takes from stock: recipe quantity plus trimming loss, for every dish sold */
  function usage(D, order, stock) {
    const u = {};
    for (const l of order.lines) {
      const rc = (D.recipes || {})[l.m]; if (!rc) continue;
      for (const x of rc.lines) { const q = x.q / (rc.portions || 1) * l.qty * (1 + (+x.loss || 0) / 100); u[x.i] = (u[x.i] || 0) + q; }
    }
    return Object.entries(u).map(([i, q]) => ({ i, q: r4(q), c: r4((stock[i] || {}).avg || unitPrice(D, i)) }));
  }
  const unitPrice = (D, i) => { const g = (D.ingredients || {})[i]; return g ? (+g.price || 0) / (+g.factor || 1) : 0; };
  const dishCost = (D, m, stock) => {
    const rc = (D.recipes || {})[m]; if (!rc) return null;
    return r2(rc.lines.reduce((s, x) => s + x.q * (1 + (+x.loss || 0) / 100) * ((stock[x.i] || {}).avg || unitPrice(D, x.i)), 0) / (rc.portions || 1));
  };

  function calc(D) {
    const set = (D.settings || {}).main || {}, from = lastClose(D), t0 = from ? from.at : '';
    const useLoc = set.useFrom || 'Kitchen', S = {}, J = [], moves = [];
    const st = i => S[i] = S[i] || { q: 0, v: 0, loc: { Store: 0, Kitchen: 0 } };
    const put = (i, q, c, loc) => { const s = st(i); s.q += q; s.v += q * c; s.loc[loc] = (s.loc[loc] || 0) + q; };
    const post = (at, ref, text, lines) => { lines = lines.map(([a, d, c]) => [a, r2(d), r2(c)]).filter(l => l[1] || l[2]); if (lines.length) J.push({ at, ref, text, lines }); };
    const move = (at, type, i, q, c, loc, ref, by) => moves.push({ at, type, i, q, c, loc, ref, by });
    if (from) {
      for (const [i, s] of Object.entries(from.stock)) S[i] = { q: s.q, v: s.v, loc: { Store: 0, Kitchen: 0, ...s.loc } };
      J.push({ at: from.at, ref: 'Closing', text: 'Balances carried forward', open: true, lines: Object.entries(from.acc).map(([a, b]) => [+a, b > 0 ? b : 0, b < 0 ? -b : 0]) });
    }
    for (const g of list(D.receipts)) if (g.at > t0) {
      for (const l of g.lines) { const f = +l.f || 1; put(l.i, l.q * f, l.price / f, g.loc || 'Store'); move(g.at, 'Received', l.i, l.q * f, l.price / f, g.loc || 'Store', g.no, g.by); }
      post(g.at, g.no, 'Goods received' + (g.invoice ? ', invoice ' + g.invoice : ''), [[1200, g.net, 0], [1300, g.vat, 0], [payAcc(g.pay), 0, r2(g.net) + r2(g.vat)]]);
    }
    for (const m of list(D.moves)) if (m.at > t0) {
      if (m.type === 'Transfer') { const s = st(m.i); s.loc[m.loc] = (s.loc[m.loc] || 0) - m.q; s.loc[m.to] = (s.loc[m.to] || 0) + m.q; move(m.at, m.type, m.i, m.q, m.c, m.loc + ' to ' + m.to, m.reason, m.by); continue; }
      put(m.i, m.q, m.c, m.loc); move(m.at, m.type, m.i, m.q, m.c, m.loc, m.reason, m.by);
      const v = m.q * m.c, other = m.type === 'Opening' ? 3000 : 5100;
      post(m.at, m.type, ((D.ingredients || {})[m.i] || {}).name || '', v > 0 ? [[1200, v, 0], [other, 0, v]] : [[other, -v, 0], [1200, 0, -v]]);
    }
    for (const o of list(D.orders)) {
      if (o.readyAt && o.readyAt > t0) {
        let cost = 0;
        for (const u of o.usage || []) { put(u.i, -u.q, u.c, useLoc === 'Store' ? 'Store' : (u.loc || 'Kitchen')); cost += u.q * u.c; move(o.readyAt, o.status === 'void' ? 'Voided bill' : 'Cooked', u.i, -u.q, u.c, u.loc || useLoc, o.no, o.cook); }
        if (o.status === 'void') post(o.readyAt, o.no, 'Voided after cooking', [[5100, cost, 0], [1200, 0, cost]]);
        else {
          post(o.readyAt, o.no, 'Sale', [[1100, o.total, 0], [4000, 0, r2(o.total) - r2(o.vat) - feeNet(o)], [4010, 0, feeNet(o)], [2100, 0, o.vat]]);
          post(o.readyAt, o.no, 'Food cost of sale', [[5000, cost, 0], [1200, 0, cost]]);
        }
      }
      if (o.paidAt && o.paidAt > t0 && (o.status !== 'void' || o.refundAt)) { const c = o.pay ? cashOf(o) : o.total; post(o.paidAt, o.no, 'Bill paid, ' + (o.pay || 'Cash'), [[1000, c, 0], [1010, r2(o.total) - c, 0], [1100, 0, o.total]]); }
      if (o.refundAt && o.refundAt > t0) post(o.refundAt, o.no, 'Refund, ' + (o.refundPay || 'Cash'), [[1100, o.total, 0], [payAcc(o.refundPay || 'Cash'), 0, o.total]]);
    }
    for (const s of list(D.shifts)) if (s.closedAt && s.closedAt > t0 && r2(s.diff)) post(s.closedAt, s.no, 'Till count difference', s.diff < 0 ? [[6950, -s.diff, 0], [1000, 0, -s.diff]] : [[1000, s.diff, 0], [6950, 0, s.diff]]);
    for (const e of list(D.expenses)) if (e.at > t0) {
      if (+e.cat === 3000) post(e.at, 'Capital', e.desc || 'Owner money in', [[payAcc(e.pay), e.net, 0], [3000, 0, e.net]]);
      else if (+e.cat === 3050) post(e.at, 'Drawings', e.desc || 'Owner money out', [[3050, e.net, 0], [payAcc(e.pay), 0, e.net]]);
      else post(e.at, 'Expense', e.desc || ACC[e.cat], [[+e.cat, e.net, 0], [1300, e.vat, 0], [payAcc(e.pay), 0, r2(e.net) + r2(e.vat)]]);
    }
    for (const p of list(D.payments)) if (p.at > t0) post(p.at, 'Payment', ((D.suppliers || {})[p.supplier] || {}).name || 'Supplier', [[2000, p.amount, 0], [payAcc(p.pay), 0, p.amount]]);
    for (const j of list(D.journals)) if (j.at > t0) post(j.at, j.no, j.desc, j.lines.map(l => [+l.a, +l.d || 0, +l.c || 0]));
    J.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0); moves.sort((a, b) => a.at < b.at ? 1 : -1);
    for (const [i, s] of Object.entries(S)) { s.avg = s.q > 1e-6 && s.v > 0 ? s.v / s.q : unitPrice(D, i); s.q = r4(s.q); s.v = r2(s.v); }
    const acc = {}; for (const e of J) for (const [a, d, c] of e.lines) acc[a] = r2((acc[a] || 0) + d - c);
    return { stock: S, journal: J, moves, acc, since: t0 };
  }

  function owed(D) { /* supplier balances: bills on credit minus payments; closed periods stay because receipts and payments are never trimmed */
    const b = {};
    for (const g of list(D.receipts)) if (g.pay === 'Credit') b[g.supplier] = r2((b[g.supplier] || 0) + g.total);
    for (const e of list(D.expenses)) if (e.pay === 'Credit' && e.supplier) b[e.supplier] = r2((b[e.supplier] || 0) + e.net + e.vat);
    for (const p of list(D.payments)) b[p.supplier] = r2((b[p.supplier] || 0) - p.amount);
    return b;
  }
  /* one till shift: what was taken, given back, and how much cash should be in the drawer */
  function till(D, s) {
    const os = list(D.orders).filter(o => o.shift === s.id && o.paidAt), bk = list(D.orders).filter(o => o.refundAt && o.backShift === s.id), add = (a, f) => r2(a.reduce((n, x) => n + (+f(x) || 0), 0)), kinds = {};
    for (const o of os) kinds[o.kind || 'Dine in'] = r2((kinds[o.kind || 'Dine in'] || 0) + o.total);
    const cash = add(os, cashOf), bank = add(os.filter(o => o.pay === 'Bank transfer'), o => o.total), total = add(os, o => o.total), back = add(bk.filter(o => o.refundPay === 'Cash'), o => o.total), mv = s.cash || [], inn = add(mv.filter(c => c.v > 0), c => c.v), out = add(mv.filter(c => c.v < 0), c => -c.v);
    return { n: os.length, total, cash, bank, card: r2(total - cash - bank), back, backCard: add(bk.filter(o => o.refundPay !== 'Cash'), o => o.total), in: inn, out, vat: add(os, o => o.vat), disc: add(os, o => o.disc), kinds, expected: r2((+s.float || 0) + cash - back + inn - out) };
  }
  const within = (at, f, t) => { if (!at) return false; const d = day(at); return d >= f && d <= t; };

  function kpi(D, C, f, t) {
    const set = (D.settings || {}).main || {}, target = +set.target || 20;
    const os = list(D.orders).filter(o => o.status !== 'void' && within(o.readyAt, f, t));
    const sum = (a, fn) => r2(a.reduce((s, x) => s + fn(x), 0)), costOf = o => (o.usage || []).reduce((s, u) => s + u.q * u.c, 0);
    const net = sum(os, o => o.total - o.vat), cogs = sum(os, costOf);
    const mins = os.map(o => (new Date(o.readyAt) - new Date(o.at)) / 6e4), avgMin = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : 0;
    const pl = profit(C, f, t), sv = list(D.surveys).filter(s => within(s.at, f, t));
    const avg = k => { const a = sv.map(s => +s[k]).filter(Boolean); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; };
    const dishes = {}, days = {}, hours = {}, kinds = {};
    for (const o of os) {
      const d = day(o.readyAt), h = new Date(o.readyAt).getHours(), n = o.total - o.vat;
      days[d] = (days[d] || 0) + n; hours[h] = (hours[h] || 0) + n; const kd = kinds[o.kind || 'Dine in'] = kinds[o.kind || 'Dine in'] || { n: 0, net: 0 }; kd.n++; kd.net += n;
      const gross = o.lines.reduce((s, l) => s + l.price * l.qty, 0) || 1;
      for (const l of o.lines) { const x = dishes[l.m] = dishes[l.m] || { m: l.m, name: l.name, qty: 0, net: 0, cost: 0 }; x.qty += l.qty; x.net += (n - feeNet(o)) * l.price * l.qty / gross; x.cost += (l.c || 0) * l.qty; }
    }
    const stars = {}; for (const s of sv) for (const x of s.dishes || []) if (x.r) { const y = stars[x.m] = stars[x.m] || [0, 0]; y[0] += +x.r; y[1]++; }
    const top = list(dishes).map(x => ({ ...x, net: r2(x.net), cost: r2(x.cost), stars: stars[x.m] ? stars[x.m][0] / stars[x.m][1] : 0 })).sort((a, b) => b.net - a.net);
    return {
      orders: os.length, net, cogs, gross: r2(net - cogs), foodPct: net ? cogs / net * 100 : 0, avgBill: os.length ? r2(sum(os, o => o.total) / os.length) : 0,
      avgMin, onTime: mins.length ? mins.filter(m => m <= target).length / mins.length * 100 : 0, target, waste: pl.lines[5100] || 0, wastePct: cogs ? (pl.lines[5100] || 0) / cogs * 100 : 0,
      profit: pl.profit, expenses: pl.expenses, days, hours, kinds, top, reviews: sv.length, response: os.length ? sv.length / os.length * 100 : 0,
      taste: avg('taste'), quality: avg('quality'), service: avg('service'), speed: avg('speed'), clean: avg('clean'), overall: avg('overall'),
      stockValue: r2(list(C.stock).reduce((s, x) => s + x.v, 0)), unpaid: C.acc[1100] || 0
    };
  }
  function profit(C, f, t) {
    const lines = {}; for (const e of C.journal) if (!e.open && within(e.at, f, t)) for (const [a, d, c] of e.lines) if (a >= 4000) lines[a] = r2((lines[a] || 0) + d - c);
    const sales = r2(-(lines[4000] || 0) - (lines[4010] || 0)), food = lines[5000] || 0, waste = lines[5100] || 0, expenses = r2(Object.entries(lines).filter(([a]) => a >= 6000).reduce((s, [, v]) => s + v, 0));
    return { lines, sales, food, waste, expenses, gross: r2(sales - food - waste), profit: r2(sales - food - waste - expenses) };
  }
  /* what to buy: anything at or under its minimum after counting what is already on order, topped up to the full level */
  function toBuy(D, C) {
    const coming = {}, got = {};
    for (const g of list(D.receipts)) for (const l of g.lines) if (g.po) got[g.po + l.i] = (got[g.po + l.i] || 0) + +l.q;
    for (const p of list(D.purchases)) if (p.status !== 'received' && p.status !== 'cancelled') for (const l of p.lines) coming[l.i] = (coming[l.i] || 0) + Math.max(0, l.q - (got[p.id + l.i] || 0)) * ((D.ingredients[l.i] || {}).factor || 1);
    return list(D.ingredients).map(g => { const q = (C.stock[g.id] || {}).q || 0, on = coming[g.id] || 0; return { g, q, on, need: q + on <= +g.min ? Math.ceil((g.par - q - on) / (g.factor || 1) - 1e-9) : 0 }; }).filter(x => x.need > 0);
  }
  const received = (D, po) => { const r = {}; for (const g of list(D.receipts)) if (g.po === po) for (const l of g.lines) r[l.i] = (r[l.i] || 0) + +l.q; return r; };
  /* closing a period: balances carried forward, profit moved to one line, so old orders need not be loaded again */
  function closing(C, at) {
    const acc = {}; let p = 0; for (const [a, b] of Object.entries(C.acc)) if (+a >= 4000) p += b; else acc[a] = b;
    acc[3100] = r2((acc[3100] || 0) + p); const stock = {}; for (const [i, s] of Object.entries(C.stock)) stock[i] = { q: s.q, v: s.v, loc: s.loc };
    /* cents lost to rounding stay with inventory so the opening balances agree */
    return { at, acc, stock, profit: r2(-p) };
  }
  /* balance of every account at the end of a day */
  const balances = (C, t) => { const m = {}; for (const e of C.journal) if (!t || day(e.at) <= t) for (const [a, d, c] of e.lines) m[a] = r2((m[a] || 0) + d - c); return m; };
  /* one account: opening balance, every posting, running balance */
  function ledger(C, a, f, t) {
    let bal = 0; const rows = []; let open = 0;
    for (const e of C.journal) for (const [x, d, c] of e.lines) if (x === +a) { const k = day(e.at); if (k > t) continue; bal = r2(bal + d - c); if (k < f || e.open) open = bal; else rows.push({ at: e.at, ref: e.ref, text: e.text, d, c, bal }); }
    return { open, rows, close: bal };
  }
  /* cash flow, direct method: each payment or receipt is explained by the accounts on the other side */
  function cashflow(C, f, t) {
    const cash = a => a === 1000 || a === 1010, g = {}; let open = 0, move = 0;
    for (const e of C.journal) {
      const dc = e.lines.reduce((s, [a, d, c]) => s + (cash(a) ? d - c : 0), 0), k = day(e.at); if (k > t) continue; if (e.open || k < f) { open += dc; continue; }
      if (!dc) continue; move += dc;
      for (const [a, d, c] of e.lines) if (!cash(a)) { const n = a === 1100 || a === 4000 || a === 4010 ? 'guests' : a === 1200 || a === 2000 || a === 5000 || a === 5100 ? 'suppliers' : a === 1300 || a === 2100 ? 'vat' : a >= 6000 || a === 2300 || a === 1400 || a === 2310 || a === 2350 ? 'expenses' : a === 1500 || a === 1590 ? 'equipment' : a === 2200 ? 'loans' : a === 3050 ? 'drawings' : 'capital'; g[n] = r2((g[n] || 0) + c - d); }
    }
    return { open: r2(open), g, move: r2(move), close: r2(open + move) };
  }
  function equity(C, f, t) {
    const o = {}, m = {}; let po = 0; for (const e of C.journal) { const k = day(e.at); if (k > t) continue; for (const [a, d, c] of e.lines) { const v = c - d; if (e.open || k < f) { if (a >= 4000) po += v; else if (a >= 3000) o[a] = (o[a] || 0) + v; } else if (a >= 3000 && a < 4000) m[a] = (m[a] || 0) + v; } }
    const open = r2(Object.values(o).reduce((s, x) => s + x, 0) + po), p = profit(C, f, t).profit;
    return { open, capital: r2(m[3000]), drawings: r2(m[3050]), other: r2(m[3100]), profit: p, close: r2(open + (m[3000] || 0) + (m[3050] || 0) + (m[3100] || 0) + p) };
  }
  const bucket = n => n <= 0 ? 'now' : n <= 30 ? 'd30' : n <= 60 ? 'd60' : 'old', blank = () => ({ now: 0, d30: 0, d60: 0, old: 0, total: 0 });
  /* payables by supplier and by how late they are; payments settle the oldest bill first */
  function payables(D, today = new Date()) {
    const bills = {}, paid = {}; const add = (s, at, v, ref) => (bills[s] = bills[s] || []).push({ at, v, ref });
    for (const g of list(D.receipts)) if (g.pay === 'Credit') add(g.supplier, g.at, g.total, g.invoice || g.no);
    for (const e of list(D.expenses)) if (e.pay === 'Credit' && e.supplier) add(e.supplier, e.at, e.net + e.vat, e.ref || e.desc);
    for (const p of list(D.payments)) paid[p.supplier] = (paid[p.supplier] || 0) + p.amount;
    const out = []; for (const s of new Set([...Object.keys(bills), ...Object.keys(paid)])) { let left = paid[s] || 0; const r = { id: s, ...blank(), bills: [] }, terms = +((D.suppliers || {})[s] || {}).terms || 0;
      for (const b of (bills[s] || []).sort((x, y) => x.at < y.at ? -1 : 1)) { const use = Math.min(left, b.v), v = r2(b.v - use); left -= use; if (v > 0) { const late = Math.floor((today - new Date(b.at)) / 864e5) - terms; r[bucket(late)] += v; r.total += v; r.bills.push({ ...b, v, late }); } }
      if (left > .004) { r.now -= left; r.total -= left; } for (const k of ['now', 'd30', 'd60', 'old', 'total']) r[k] = r2(r[k]); if (r.total) out.push(r); }
    return out.sort((a, b) => b.total - a.total);
  }
  /* receivables: meals sold and not paid, by customer account or table */
  function receivables(D, today = new Date()) {
    const m = {}, t0 = (lastClose(D) || {}).at || ''; for (const o of list(D.orders)) if (o.readyAt && o.readyAt > t0 && !o.paidAt && !['void', 'cancelled'].includes(o.status)) { const k = o.acct || ''; const r = m[k] = m[k] || { id: k, ...blank(), bills: [] }, age = Math.floor((today - new Date(o.readyAt)) / 864e5); r[bucket(age)] += o.total; r.total += o.total; r.bills.push(o); }
    return list(m).map(r => { for (const k of ['now', 'd30', 'd60', 'old', 'total']) r[k] = r2(r[k]); return r; }).sort((a, b) => b.total - a.total);
  }
  /* ---------- people ---------- */
  const dOf = s => new Date(s + 'T12:00'), addD = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return day(d); }, span = (a, b) => Math.round((dOf(b) - dOf(a)) / 864e5) + 1;
  const hrSet = D => ({ hours: 8, brk: 60, ot: 125, ot2: 150, div: 30, holidays: '', ...((D.hrset || {}).main || {}) });
  const works = (e, d) => (!e.join || e.join <= d) && (!e.left || e.left >= d);
  /* what a day was for one person: the attendance record first, then approved leave, holiday, weekly rest */
  function dayOf(D, e, d) {
    if (!works(e, d)) return { s: '-' }; const r = (D.attendance || {})[e.id + '-' + d], h = hrSet(D), hol = h.holidays.includes(d), rest = String(e.rest ?? '') !== '' && dOf(d).getDay() === +e.rest;
    if (r) return { s: r.s, r, off: hol || rest }; const l = list(D.leaves).find(x => x.emp === e.id && x.status === 'approved' && x.from <= d && x.to >= d);
    if (l) return { s: l.type === 'Sick' ? 'S' : l.type === 'Unpaid' ? 'U' : 'L', l }; return { s: hol ? 'H' : rest ? 'R' : '', off: hol || rest };
  }
  /* overtime from the clock: hours above the normal day; all hours on a rest day or holiday count at the higher rate */
  function overtime(D, e, d, tin, tout) { const h = hrSet(D), m = Math.max(0, (new Date(tout) - new Date(tin)) / 6e4 - (+e.brk || h.brk)), x = dayOf({ ...D, attendance: {} }, e, d); if (x.off) return { ot: 0, ot2: r2(Math.floor(m / 15) / 4) }; return { ot: r2(Math.max(0, Math.floor((m - (+e.hours || h.hours) * 60) / 15) / 4)), ot2: 0 }; }
  const leaveDays = l => span(l.from, l.to);
  /* part of a leave day that is not paid: sick 15 full, 30 half, 45 none in a year; maternity 45 full then half */
  function unpaidPart(D, e, d) {
    const l = list(D.leaves).find(x => x.emp === e.id && x.status === 'approved' && x.from <= d && x.to >= d); if (!l) return 0; if (l.type === 'Unpaid') return 1; if (l.type === 'Maternity') return span(l.from, d) > 45 ? .5 : 0; if (l.type !== 'Sick') return 0;
    let n = 0; for (const x of list(D.leaves)) if (x.emp === e.id && x.type === 'Sick' && x.status === 'approved') { const a = x.from < d.slice(0, 4) + '-01-01' ? d.slice(0, 4) + '-01-01' : x.from, b = x.to < d ? x.to : d; if (a <= b) n += span(a, b); } return n <= 15 ? 0 : n <= 45 ? .5 : 1;
  }
  const paidRuns = D => list(D.payruns).filter(r => r.status !== 'draft');
  const staffOwes = (D, id) => r2(list(D.loans).filter(l => l.emp === id).reduce((s, l) => s + l.amount, 0) - paidRuns(D).flatMap(r => r.lines).filter(l => l.e === id).reduce((s, l) => s + (+l.loan || 0), 0));
  const months = (a, b) => { const x = dOf(a), y = dOf(b); return (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth() - (y.getDate() < x.getDate() ? 1 : 0); };
  function leaveBalance(D, e, t = day(new Date())) { if (!e.join) return 0; const end = e.left && e.left < t ? e.left : t, m = months(e.join, addD(end, 1)), earned = m < 6 ? 0 : m < 12 ? m * 2 : m * 2.5; return r2(earned - (+((D.hrfiles || {})[e.id] || {}).taken || 0) - list(D.leaves).filter(l => l.emp === e.id && l.type === 'Annual' && l.status === 'approved').reduce((s, l) => s + leaveDays(l), 0)); }
  /* end of service: 21 days of basic pay a year for five years, then 30; nothing under one year; never above two years of pay */
  function gratuity(basic, join, end, unpaid = 0) { const y = (span(join, end) - unpaid) / 365; return y < 1 ? 0 : r2(Math.min(basic * 24, basic / 30 * (21 * Math.min(y, 5) + 30 * Math.max(0, y - 5)))); }
  function payLine(D, e, ym, keep = {}) {
    const h = hrSet(D), f = (D.hrfiles || {})[e.id] || {}, a = ym + '-01', last = new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate(), z = ym + '-' + String(last).padStart(2, '0'), basic = +f.basic || 0, allow = (+f.housing || 0) + (+f.transport || 0) + (+f.other || 0), gross = basic + allow, today = day(new Date());
    let on = 0, absent = 0, ot = 0, ot2 = 0, gap = 0, lv = 0;
    for (let d = a; d <= z; d = addD(d, 1)) { const x = dayOf(D, e, d); if (x.s === '-') continue; on++; if (x.s === 'A') absent++; else if ('SLU'.includes(x.s) && x.s) { lv++; absent += x.r && x.s === 'U' ? 1 : unpaidPart(D, e, d); } if (x.r) { ot += +x.r.ot || 0; ot2 += +x.r.ot2 || 0; } if (!x.s && d <= today) gap++; }
    const part = on / last, hour = basic / h.div / (+e.hours || h.hours), earned = r2(gross * part), absAmt = r2(Math.min(earned, gross / h.div * absent)), otAmt = r2(hour * (ot * h.ot + ot2 * h.ot2) / 100), add = r2(keep.add), ded = r2(keep.ded), before = r2(earned - absAmt + otAmt + add), owes = staffOwes(D, e.id), plan = list(D.loans).filter(l => l.emp === e.id).reduce((s, l) => s + (+l.monthly || l.amount), 0);
    const loan = r2(Math.max(0, Math.min(keep.loan === undefined || keep.loan === '' ? Math.min(plan, before / 2) : +keep.loan, owes, before - ded))), y = e.join ? span(e.join, z) / 365 : 0;
    return { e: e.id, name: e.name, basic, allow: r2(allow), days: on, absent: r2(absent), absAmt, ot: r2(ot), ot2: r2(ot2), otAmt, add, ded, loan, net: r2(before - ded - loan), eos: f.noeos ? 0 : r2(basic / 30 * (y > 5 ? 30 : 21) / 12 * part), lv, gap, note: keep.note || '', fix: keep.loan ?? '' };
  }
  function settle(D, e, end) {
    const f = (D.hrfiles || {})[e.id] || {}, basic = +f.basic || 0, off = paidRuns(D).flatMap(r => r.lines).filter(l => l.e === e.id).reduce((s, l) => s + (+l.absent || 0), 0), eosPay = f.noeos || !e.join ? 0 : gratuity(basic, e.join, end, off), left = Math.max(0, leaveBalance(D, { ...e, left: end }, end)), leavePay = r2(left * basic / 30), owes = Math.max(0, staffOwes(D, e.id)), set = r2(paidRuns(D).flatMap(r => r.lines).filter(l => l.e === e.id).reduce((s, l) => s + (+l.eos || 0), 0));
    return { eosPay, leave: left, leavePay, loan: r2(Math.min(owes, eosPay + leavePay)), short: r2(Math.max(0, owes - eosPay - leavePay)), set, net: r2(Math.max(0, eosPay + leavePay - owes)) };
  }
  /* the journals payroll sends to finance. They carry totals only, never names, so the books stay complete without showing anyone's pay */
  function payJournal(run) { const s = k => r2(run.lines.reduce((x, l) => x + (+l[k] || 0), 0)), net = s('net'), loan = s('loan'), eos = s('eos'); return [[6000, r2(net + loan), 0], [1400, 0, loan], [2310, 0, net], [6005, eos, 0], [2350, 0, eos]].filter(l => l[1] || l[2]).map(([a, d, c]) => ({ a, name: ACC[a], d, c })); }
  function finalJournal(x, cash) { const own = Math.min(x.set, x.eosPay); return [[2350, x.set, 0], [6005, r2(x.eosPay + x.leavePay - own), 0], [6005, 0, r2(x.set - own)], [1400, 0, x.loan], [cash, 0, x.net]].filter(l => l[1] || l[2]).map(([a, d, c]) => ({ a, name: ACC[a], d, c })); }
  const daysLeft = (d, now = new Date()) => d ? span(day(now), d) - 1 : null;
  /* salary file for the UAE Wage Protection System */
  function sif(D, run, now = new Date()) {
    const h = hrSet(D), p = n => String(n).padStart(2, '0'), bad = [], ym = run.period, z = ym + '-' + p(new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()), id = String(h.employer || '').trim(), bank = String(h.bank || '').trim(); if (!/^\d{13}$/.test(id)) bad.push('Employer number, 13 digits'); if (!/^\d{9}$/.test(bank)) bad.push('Bank routing code of the restaurant, 9 digits');
    const rows = run.lines.filter(l => l.net > 0).map(l => { const f = (D.hrfiles || {})[l.e] || {}, e = (D.employees || {})[l.e] || {}, iban = String(f.iban || '').replace(/\s/g, '').toUpperCase(); if (!/^\d{14}$/.test(f.labour || '')) bad.push(l.name + ': labour card number, 14 digits'); if (!/^\d{9}$/.test(f.route || '')) bad.push(l.name + ': bank routing code, 9 digits'); if (!/^AE\d{21}$/.test(iban)) bad.push(l.name + ': IBAN, AE and 21 digits');
      const vari = r2(Math.min(l.net, (+l.otAmt || 0) + (+l.add || 0))), a = e.join > ym + '-01' ? e.join : ym + '-01', b = e.left && e.left < z ? e.left : z; return ['EDR', f.labour, f.route, iban, a, b, span(a, b), r2(l.net - vari).toFixed(2), vari.toFixed(2), Math.round(l.lv || 0)].join(','); });
    const total = r2(run.lines.reduce((s, l) => s + Math.max(0, l.net), 0)), dt = day(now); rows.push(['SCR', id, bank, dt, p(now.getHours()) + p(now.getMinutes()), ym.slice(5) + ym.slice(0, 4), rows.length, total.toFixed(2), 'AED', 'SALARY' + ym.replace('-', '')].join(','));
    return { bad, text: rows.join('\r\n') + '\r\n', name: id + dt.slice(2).replace(/-/g, '') + p(now.getHours()) + p(now.getMinutes()) + p(now.getSeconds()) + '.SIF' };
  }
  return { cashOf, till, dOf, addD, span, hrSet, works, dayOf, overtime, leaveDays, unpaidPart, staffOwes, months, leaveBalance, gratuity, payLine, settle, payJournal, finalJournal, daysLeft, sif, balances, ledger, cashflow, equity, payables, receivables, ACC, EXP, list, r2, r4, day, totals, usage, dishCost, unitPrice, calc, owed, kpi, profit, toBuy, received, closing, lastClose, within };
})();
if (typeof module !== 'undefined') module.exports = Core;
