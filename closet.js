// My closet: read-only view of the closet table in Supabase (Owen's account only).
(function(){
  const panel = document.getElementById('closet');
  const list = document.getElementById('closetList');
  const filters = document.getElementById('closetFilters');
  const scrim = document.getElementById('scrim');
  const STATUS = { owned: 'Owned', ordered: 'On order', tailoring: 'At the tailor', donate: 'To donate', returned: 'Returned' };
  let rows = [];
  let show = 'all';

  function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(v){ return v == null ? '' : '$' + Number(v).toFixed(2).replace(/\.00$/, ''); }

  function render(){
    filters.replaceChildren();
    ['all', 'owned', 'ordered', 'tailoring', 'donate'].forEach((k) => {
      const n = k === 'all' ? rows.filter((r) => r.status !== 'returned').length : rows.filter((r) => r.status === k).length;
      if (k !== 'all' && !n) return;
      const b = el('button', 'mode-btn' + (show === k ? ' active' : ''), (k === 'all' ? 'All' : STATUS[k]) + ' · ' + n);
      b.addEventListener('click', () => { show = k; render(); });
      filters.appendChild(b);
    });
    list.replaceChildren();
    const shown = rows.filter((r) => show === 'all' ? r.status !== 'returned' : r.status === show);
    if (!shown.length) { list.appendChild(el('p', 'section-copy', 'Nothing here yet.')); return; }
    const groups = {};
    shown.forEach((r) => { (groups[r.category] = groups[r.category] || []).push(r); });
    Object.keys(groups).sort().forEach((cat) => {
      list.appendChild(el('div', 'section-kicker closet-cat', cat.toUpperCase() + ' · ' + groups[cat].length));
      groups[cat].forEach((r) => {
        const card = el('div', 'closet-item');
        const top = el('div', 'closet-top');
        top.appendChild(el('strong', null, [r.brand, r.item].filter(Boolean).join(' ')));
        top.appendChild(el('span', 'closet-pill closet-' + r.status, STATUS[r.status] || r.status));
        card.appendChild(top);
        const sub = [r.color, r.size, r.fit].filter(Boolean).join(' · ');
        if (sub) card.appendChild(el('div', 'closet-sub', sub));
        const meta = [money(r.price), r.acquired_on ? 'since ' + new Date(r.acquired_on + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '', r.notes].filter(Boolean).join(' · ');
        if (meta) card.appendChild(el('div', 'closet-meta', meta));
        list.appendChild(card);
      });
    });
  }

  async function load(){
    const { data, error } = await window.sb.from('closet').select('category,item,brand,color,size,fit,price,status,acquired_on,notes').order('category').order('item');
    if (error) { list.replaceChildren(el('p', 'section-copy', 'The closet didn’t load: ' + error.message)); return; }
    rows = data || [];
    render();
  }

  function open(){ panel.classList.add('open'); scrim.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); load(); }
  function close(){ panel.classList.remove('open'); scrim.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
  document.getElementById('closetBtn').addEventListener('click', open);
  document.getElementById('closetClose').addEventListener('click', close);
  scrim.addEventListener('click', close);
})();
