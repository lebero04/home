// Pantry (owner only): what's likely on the shelf, where to buy it and what it cost.
// Stock is an estimate: last time we bought it (or checked it off as "have it"), minus the recipes that used it since.
(function(){
  const sb = window.sb;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const today = new Date(); today.setHours(0,0,0,0);
  const P = { items: {}, buys: [], receipts: [], loaded: false, filter: 'all', q: '', open: null };
  const STORES = ["Trader Joe's", 'Whole Foods', 'Instacart', 'Giant', 'Costco', 'Amazon'];
  const SHELF_DAIRY = /^(salted )?butter$|parmesan|mayonnaise|dressing/i;
  const key = s => s.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').trim();

  // Everything the menus call for that lives on a shelf, plus anything we've bought.
  function universe(){
    const map = {};
    const nowM = today.getFullYear() * 12 + today.getMonth();
    (window.SITE_MONTHS || []).filter(m => m.year * 12 + m.month >= nowM).forEach(m => Object.entries(m.dayIngr || {}).forEach(([d, list]) => (list || []).forEach(x => {
      const shelf = x.c === 'Pantry' || (x.c === 'Dairy & Refrigerated' && SHELF_DAIRY.test(x.i)) || (x.c === 'Produce' && /^garlic$/i.test(x.i));
      if (!shelf) return;
      const swapped = x.alt && x.alt.chosen;
      const name = swapped ? (x.alt.skip ? null : x.alt.i) : x.i;
      if (!name) return;
      const k = key(name);
      const it = (map[k] ??= { name, cat: x.c === 'Pantry' ? 'Pantry' : x.c === 'Produce' ? 'Produce' : 'Fridge', uses: [], qtys: [] });
      it.uses.push(new Date(m.year, m.month, +d)); it.qtys.push(swapped && x.alt.q ? x.alt.q : x.q);
    })));
    P.buys.forEach(b => { const k = key(b.item); if (map[k]) return; if (P.items[k] || /sauce|paste|mix|jar|can|broth|oil|vinegar|spice|seasoning|flour|sugar|pasta|noodle|rice|cheese|mac/i.test(b.item)) map[k] = { name: b.item, cat: 'Pantry', uses: [], qtys: [] }; });
    return map;
  }
  // A jar or can is one use; a spice or condiment measured in spoons lasts about ten recipes.
  function usesPerBuy(it, over){
    if (over && over.uses_per_buy) return over.uses_per_buy;
    const q = it.qtys.join(' ').toLowerCase();
    if (/\b(can|jar|box|bag|bottle|package|carton|lb|oz)\b/.test(q) && !/tsp|tbsp|as needed|pinch/.test(q)) return 1;
    if (/as needed|tsp|tbsp|pinch|pantry/.test(q)) return 10;
    return 3;
  }
  function checkedAtMonthStart(name){
    const k = key(name), hits = [];
    Object.keys(window.SHARED_CHECKS || {}).forEach(c => { const p = c.split('|'); if (p[1] === 'monthly' && key(p[3] || '') === k) { const [y, mo] = p[0].split('-').map(Number); hits.push(new Date(y, mo - 1, 1)); } });
    return hits.sort((a, b) => b - a)[0] || null;
  }
  function assess(it){
    const k = key(it.name), over = P.items[k] || {};
    const buys = P.buys.filter(b => key(b.item) === k).sort((a, b) => b.bought_on.localeCompare(a.bought_on));
    const lastBuy = buys[0] ? new Date(buys[0].bought_on + 'T00:00') : null;
    const had = checkedAtMonthStart(it.name);
    const since = [lastBuy, had].filter(Boolean).sort((a, b) => b - a)[0] || null;
    // Bought 3 cartons? That covers three recipes that call for one.
    const mult = lastBuy && since && +since === +lastBuy ? (parseInt((buys[0].qty || '').match(/^\d+/)?.[0] || '1', 10) || 1) : 1;
    const per = usesPerBuy(it, over) * (usesPerBuy(it, over) === 1 ? mult : 1);
    const used = since ? it.uses.filter(d => d >= since && d <= today).length : 0;
    const next = it.uses.filter(d => d > today).sort((a, b) => a - b)[0] || null;
    let left = since ? Math.max(0, 1 - used / per) : 0;
    let status = !since ? 'out' : left > 0.5 ? 'stocked' : left > 0 ? 'low' : 'out';
    if (over.status_override) { status = over.status_override; left = status === 'stocked' ? Math.max(left, 0.75) : status === 'low' ? 0.3 : 0; }
    // Where we buy it: your pick, else the store we've bought it at most.
    const counts = {}; buys.forEach(b => counts[b.store] = (counts[b.store] || 0) + 1);
    const store = over.preferred_store || Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const priced = buys.filter(b => b.price != null);
    const last = priced[0] || null;
    const best = priced.slice().sort((a, b) => a.price - b.price)[0] || null;
    return { ...it, k, status, left, used, since, sinceHad: since && had && +since === +had, next, store, last, best, buys, over };
  }

  async function load(){
    const [a, b, c] = await Promise.all([
      sb.from('pantry_items').select('*'),
      sb.from('pantry_purchases').select('*').order('bought_on', { ascending: false }),
      sb.from('receipts').select('*').order('bought_on', { ascending: false }).limit(12)
    ]);
    if (a.error || b.error || c.error) { document.getElementById('ptList').innerHTML = `<p class="ms-empty">Couldn't load the pantry: ${esc((a.error || b.error || c.error).message)}</p>`; return; }
    P.items = Object.fromEntries((a.data || []).map(r => [key(r.name), r]));
    P.buys = b.data || []; P.receipts = c.data || []; P.loaded = true;
    draw();
  }
  const short = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const money = n => '$' + Number(n).toFixed(2);

  function draw(){
    if (!document.getElementById('pantryPanel')) return;
    if (!P.loaded) { load(); return; }
    const all = Object.values(universe()).map(assess);
    const n = s => all.filter(x => x.status === s).length;
    document.getElementById('ptSummary').innerHTML = [['all', 'Everything', all.length], ['low', 'Running low', n('low')], ['out', 'Need to buy', n('out')], ['stocked', 'Stocked', n('stocked')]]
      .map(([f, label, c]) => `<button class="pt-sum ${f}${P.filter === f ? ' on' : ''}" data-pfilter="${f}"><b>${c}</b><span>${label}</span></button>`).join('');
    const q = P.q.trim().toLowerCase();
    const order = { out: 0, low: 1, stocked: 2 };
    const rows = all.filter(x => (P.filter === 'all' || x.status === P.filter) && (!q || x.name.toLowerCase().includes(q) || (x.store || '').toLowerCase().includes(q)))
      .sort((a, b) => order[a.status] - order[b.status] || (a.next ? +a.next : 9e15) - (b.next ? +b.next : 9e15) || a.name.localeCompare(b.name));
    document.getElementById('ptList').innerHTML = rows.length ? rows.map(row).join('') : '<p class="ms-empty">Nothing here.</p>';
    document.getElementById('ptReceipts').innerHTML = P.receipts.length ? P.receipts.map(r => {
      const items = P.buys.filter(b => b.receipt_id === r.id);
      return `<li><b>${esc(r.store)}</b> · ${esc(short(new Date(r.bought_on + 'T00:00')))} · ${items.length} item${items.length === 1 ? '' : 's'}${r.total != null ? ' · ' + money(r.total) : ''}${r.notes ? `<em>${esc(r.notes)}</em>` : ''}</li>`; }).join('') : '<li>No receipts yet.</li>';
  }
  function row(x){
    const label = { stocked: 'Stocked', low: 'Running low', out: x.since ? 'Likely out' : 'Need to buy' }[x.status];
    const facts = [
      x.since ? (x.sinceHad ? `Had it ${short(x.since)}` : `Bought ${short(x.since)}`) + (x.used ? ` · used ${x.used}×` : '') : 'Not in the pantry yet',
      x.next ? `next needed ${short(x.next)}` : ''
    ].filter(Boolean).join(' · ');
    const open = P.open === x.k;
    return `<div class="pt-row ${x.status}${open ? ' open' : ''}">
      <button class="pt-main" data-pitem="${esc(x.k)}">
        <span class="pt-name">${esc(x.name)}</span>
        <span class="pt-status">${label}</span>
        <span class="pt-bar"><span style="width:${Math.round(x.left * 100)}%"></span></span>
        <span class="pt-facts">${esc(facts)}</span>
        <span class="pt-buy">${x.store ? `<span class="pt-store">${esc(x.store)}</span>` : '<span class="pt-store none">No store yet</span>'}${x.last ? `<span class="pt-price">${money(x.last.price)}${x.best && x.best.store !== x.last.store ? ` · cheapest ${money(x.best.price)} at ${esc(x.best.store)}` : ''}</span>` : ''}</span>
      </button>
      ${open ? editor(x) : ''}
    </div>`;
  }
  function editor(x){
    const st = x.over.status_override || '';
    return `<div class="pt-edit">
      <div class="pt-edit-row"><span>On the shelf</span>${[['', 'Auto'], ['stocked', 'Stocked'], ['low', 'Low'], ['out', 'Out']].map(([v, l]) => `<button class="pt-opt${st === v ? ' on' : ''}" data-pset="status" data-val="${v}">${l}</button>`).join('')}</div>
      <div class="pt-edit-row"><span>Buy it at</span><select id="ptStore"><option value="">Go by our receipts</option>${STORES.map(s => `<option${x.over.preferred_store === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      ${x.buys.length ? `<ul class="pt-hist">${x.buys.slice(0, 5).map(b => `<li>${esc(short(new Date(b.bought_on + 'T00:00')))} · ${esc(b.store)}${b.qty ? ' · ' + esc(b.qty) : ''}${b.price != null ? ' · ' + money(b.price) : ''}</li>`).join('')}</ul>` : ''}
    </div>`;
  }
  async function setItem(k, patch){
    const it = Object.values(universe()).find(x => key(x.name) === k);
    const rowData = { name: (P.items[k] && P.items[k].name) || it.name, category: it.cat, ...patch, updated_at: new Date().toISOString() };
    const { data, error } = await sb.from('pantry_items').upsert(rowData).select().single();
    if (error) { alert('That didn’t save: ' + error.message); return; }
    P.items[k] = data; draw();
  }

  document.addEventListener('click', e => {
    const f = e.target.closest('[data-pfilter]'); if (f) { P.filter = f.dataset.pfilter; draw(); return; }
    const m = e.target.closest('[data-pitem]'); if (m) { P.open = P.open === m.dataset.pitem ? null : m.dataset.pitem; draw(); return; }
    const o = e.target.closest('[data-pset="status"]'); if (o && P.open) { setItem(P.open, { status_override: o.dataset.val || null }); return; }
  });
  document.addEventListener('change', e => { if (e.target.id === 'ptStore' && P.open) setItem(P.open, { preferred_store: e.target.value || null }); });
  document.addEventListener('input', e => { if (e.target.id === 'ptSearch') { P.q = e.target.value; draw(); } });

  window.renderPantry = draw;
  if (document.getElementById('pantryPanel')?.classList.contains('active')) draw();
})();
