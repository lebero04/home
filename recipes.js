// Recipe book (owner only): the dishes we've actually made. Recipes live in Supabase; cooked dates come from the menus.
(function(){
  const sb = window.sb;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rb = { list: [], q: '', chip: '', open: null, urls: {}, loaded: false };
  const today = new Date(); today.setHours(0,0,0,0);

  const CATS = [
    ['Chicken', r => /chicken|wings/i.test(r.title)],
    ['Beef', r => /beef|chuck|steak|burger/i.test(r.title)],
    ['Pork', r => /pork|carnitas|sausage/i.test(r.title) || r.tags?.includes('pork')],
    ['Seafood', r => /shrimp|fish|salmon|cod|tuna/i.test(r.title)],
    ['Pasta', r => /pasta|ziti|orzo|pappardelle|noodle|gnocchi|mac/i.test(r.title)],
    ['Soups', r => /soup|zuppa|chili|stew/i.test(r.title)],
    ['Tex-Mex', r => /taco|enchilada|tortilla|taquito|quesadilla/i.test(r.title)],
    ['Comfort', r => r.tags?.includes('cozy') || /braised|roast|sauerkraut|soup|chili/i.test(r.title)],
    ['Breakfast', r => r.tags?.includes('breakfast')],
    ['Sides', r => r.tags?.includes('side')],
    ['Entertaining', r => r.tags?.includes('oscars')],
    ['Drinks', r => r.tags?.includes('drink')],
    ['Sweets', r => r.tags?.includes('sweets')]
  ];
  const catsOf = r => CATS.filter(c => c[1](r)).map(c => c[0]);
  const COOK = {owen:'Owen cooked', abbie:'Abbie cooked', both:'Cooked together', left:'Leftovers'};

  // Every date a recipe shows up on a menu. Leftover nights don't count as a new cook; tonight counts.
  function history(id){
    const past = [], next = [];
    (window.SITE_MONTHS || []).forEach(m => Object.entries(m.meals || {}).forEach(([d, v]) => {
      const date = new Date(m.year, m.month, +d);
      const hit = (v.recipe_id === id && v.tag !== 'left') ? 'Dinner' : (v.breakfast_recipe_id === id ? 'Breakfast' : null);
      if (!hit) return;
      const row = { date, when: hit, cook: v.cook };
      if (date <= today) { if (v.cook !== 'out') past.push(row); } else next.push(row);
    }));
    past.sort((a, b) => b.date - a.date); next.sort((a, b) => a.date - b.date);
    return { past, next };
  }
  const made = r => r.rating != null || r.make_again != null || history(r.id).past.length > 0;
  const fmt = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtLong = d => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  async function load(){
    const { data, error } = await sb.from('recipes').select('*').order('title');
    if (error) { document.getElementById('rbList').innerHTML = `<p class="section-copy">Couldn't load recipes: ${esc(error.message)}</p>`; return; }
    rb.list = data || []; rb.loaded = true;
    draw();
  }
  async function photoUrl(path){
    if (!path) return null;
    if (/^data:|^https?:/.test(path)) return path;
    if (rb.urls[path]) return rb.urls[path];
    const { data } = await sb.storage.from('meal-photos').createSignedUrl(path, 3600);
    return (rb.urls[path] = data && data.signedUrl);
  }
  function paintPhotos(root){
    root.querySelectorAll('[data-rphoto]').forEach(async el => {
      const u = await photoUrl(el.dataset.rphoto);
      if (u) { el.style.backgroundImage = `url("${u}")`; el.classList.add('has-photo'); }
    });
  }
  // Stars that can show halves: each star is filled 0, 50 or 100%.
  function starsHTML(n, cls){
    let h = `<span class="ms-stars ${cls || ''}" aria-label="${n ? n + ' stars' : 'Not rated'}">`;
    for (let i = 1; i <= 5; i++) { const f = n >= i ? 100 : n >= i - 0.5 ? 50 : 0; h += `<span class="ms-star"><span class="ms-star-fill" style="width:${f}%">★</span>★</span>`; }
    return h + '</span>';
  }

  function draw(){
    if (!document.getElementById('recipesPanel')) return;
    if (!rb.loaded) { load(); return; }
    const book = rb.list.filter(made);
    const present = CATS.filter(c => book.some(c[1])).map(c => c[0]);
    if (rb.chip && !present.includes(rb.chip)) rb.chip = '';
    document.getElementById('rbChips').innerHTML = present.length > 1
      ? `<button class="ms-chip${rb.chip ? '' : ' on'}" data-chip="">Everything</button>` + present.map(c => `<button class="ms-chip${rb.chip === c ? ' on' : ''}" data-chip="${esc(c)}">${esc(c)}</button>`).join('')
      : '';
    const q = rb.q.trim().toLowerCase();
    const rows = book.filter(r => (!rb.chip || catsOf(r).includes(rb.chip)) &&
      (!q || `${r.title} ${r.source || ''} ${(r.ingredients || []).map(x => x.i).join(' ')} ${r.tweaks || ''}`.toLowerCase().includes(q)))
      .sort((a, b) => (b.make_again === true) - (a.make_again === true) || (b.rating || 0) - (a.rating || 0) || a.title.localeCompare(b.title));
    document.getElementById('rbCount').textContent = book.length === 1 ? 'One recipe, made at home' : `${book.length} recipes, made at home`;
    const list = document.getElementById('rbList');
    list.innerHTML = rows.length ? rows.map(card).join('')
      : book.length ? '<p class="ms-empty">Nothing matches that search.</p>'
      : '<p class="ms-empty">Your recipe book fills in as you cook. A dish lands here the night you make it.</p>';
    paintPhotos(list);
  }
  function card(r){
    const h = history(r.id);
    const last = h.past[0];
    return `<button class="ms-card" data-rid="${esc(r.id)}">
      <span class="ms-card-photo" ${r.photo ? `data-rphoto="${esc(r.photo)}"` : ''}><span class="ms-card-ph">✻</span></span>
      <span class="ms-card-body">
        <span class="ms-card-kicker">${esc(catsOf(r)[0] || 'Dinner')}${r.make_again === true ? ' · A keeper' : ''}</span>
        <span class="ms-card-title">${esc(r.title)}</span>
        ${r.rating ? starsHTML(Number(r.rating), 'small') : ''}
        <span class="ms-card-meta">${last ? `Last made ${esc(last.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}` : ''}${h.past.length > 1 ? ` · ${h.past.length} times` : ''}</span>
      </span></button>`;
  }

  function sourceLine(r){
    const page = r.page || ((r.source || '').match(/p\. ?(\d+)/) || [])[1];
    if (r.link) return `<a class="ms-source" href="${esc(r.link)}" target="_blank" rel="noopener">Adapted from ${esc(r.source || 'the original')} ↗</a>`;
    if (r.source) return `<div class="ms-source">From ${esc(r.source)}${page && !/p\./.test(r.source) ? `, page ${page}` : ''}</div>`;
    return '<div class="ms-source">A house recipe</div>';
  }
  function ingr(x){
    const a = x.alt, chosen = a && a.chosen;
    let note = '';
    if (a) note = chosen ? (a.skip ? `skipping${a.note ? ', ' + esc(a.note) : ''}` : `using ${esc(a.q ? a.q + ' ' : '')}${esc(a.i.toLowerCase())}${a.note ? ', ' + esc(a.note) : ''}`)
                         : (a.skip ? esc(a.note || 'optional') : `or ${esc(a.i.toLowerCase())}`);
    return `<li${a && a.skip && !chosen ? ' class="opt"' : ''}><span class="ms-q">${esc(x.q)}</span><span>${esc(x.i)}${note ? ` <em>(${note})</em>` : ''}</span></li>`;
  }

  function openRecipe(id){
    const r = rb.list.find(x => x.id === id);
    if (!r) { if (!rb.loaded) load().then(() => openRecipe(id)); return; }
    rb.open = id;
    const h = history(id);
    const page = r.page || ((r.source || '').match(/p\. ?(\d+)/) || [])[1];
    const rating = Number(r.rating || 0);
    const sheet = document.getElementById('rbSheet');
    sheet.innerHTML = `
      <div class="ms-page">
        <button class="ms-back" aria-label="Back to the recipe book">← Recipe book</button>
        <div class="ms-hero" ${r.photo ? `data-rphoto="${esc(r.photo)}"` : ''}><span class="ms-card-ph">✻</span>
          <label class="ms-photo-btn">${r.photo ? 'Add a photo' : 'Add your photo'}<input type="file" accept="image/*" id="rbPhotoIn" hidden></label></div>
        ${(r.gallery || []).length ? `<div class="ms-gallery">${r.gallery.map((p, i) => `<button class="ms-gthumb" data-gidx="${i}" data-rphoto="${esc(p)}" aria-label="Make this the main photo"></button>`).join('')}<span class="ms-ghint">Tap to feature</span></div>` : ''}
        <div class="ms-kicker">${esc(catsOf(r).join(' · ') || 'Dinner')}</div>
        <h2 class="ms-title">${esc(r.title)}</h2>
        ${sourceLine(r)}
        <div class="ms-rule"><span>✻</span></div>
        <div class="ms-facts">${r.serves ? `<div><b>Serves</b>${r.serves}</div>` : ''}<div><b>Made</b>${h.past.length ? h.past.length + (h.past.length === 1 ? ' time' : ' times') : 'Not yet'}</div><div><b>Rating</b>${rating ? rating + ' / 5' : '—'}</div></div>

        <section class="ms-sec">
          <h3>Our verdict</h3>
          <div class="ms-rate" role="group" aria-label="Rating, in half stars">${[1,2,3,4,5].map(n => {
            const f = rating >= n ? 100 : rating >= n - 0.5 ? 50 : 0;
            return `<span class="ms-star big"><span class="ms-star-fill" style="width:${f}%">★</span>★<button class="ms-half l" data-star="${n - 0.5}" aria-label="${n - 0.5} stars"></button><button class="ms-half r" data-star="${n}" aria-label="${n} stars"></button></span>`; }).join('')}
            <span class="ms-rate-val">${rating ? rating : 'Tap to rate'}</span></div>
          <div class="ms-again"><span>Make it again?</span>
            <button class="ms-yn${r.make_again === true ? ' on' : ''}" data-again="true">Yes</button>
            <button class="ms-yn${r.make_again === false ? ' on' : ''}" data-again="false">No</button></div>
        </section>

        <section class="ms-sec">
          <h3>Notes from our kitchen</h3>
          <textarea id="rbTweaks" rows="4" placeholder="What you changed, and what to do next time…">${esc(r.tweaks || '')}</textarea>
          <div class="ms-save-row"><span id="rbSaved" class="ms-saved"></span><button class="ms-btn" id="rbSaveTweaks">Save notes</button></div>
          ${r.notes ? `<p class="ms-fine">${esc(r.notes)}</p>` : ''}
        </section>

        ${(r.ingredients || []).length ? `<section class="ms-sec"><h3>Ingredients</h3><ul class="ms-ingr">${r.ingredients.map(ingr).join('')}</ul></section>` : ''}
        <section class="ms-sec"><h3>Method</h3>
          ${r.steps ? `<ol class="ms-steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `<p class="ms-fine">${page ? `Follow the cookbook, page ${page}.` : r.link ? 'Follow the method at the link above.' : 'Follow the original recipe.'}</p>`}
        </section>

        <section class="ms-sec">
          <h3>From the kitchen log</h3>
          ${h.past.length ? `<ul class="ms-log">${h.past.map(x => `<li><b>${fmtLong(x.date)}</b>${x.when === 'Breakfast' ? ' · breakfast' : ''}${x.cook && COOK[x.cook] ? ` · ${COOK[x.cook]}` : ''}</li>`).join('')}</ul>` : '<p class="ms-fine">Not made yet.</p>'}
          ${h.next.length ? `<p class="ms-fine">Next on the menu: ${h.next.map(x => esc(fmt(x.date))).join(', ')}</p>` : ''}
        </section>

        <section class="ms-sec">
          <h3>Make it again</h3>
          <div class="ms-add-row"><input type="date" id="rbDate" min="${today.toISOString().slice(0,10)}"><button class="ms-btn" id="rbAdd">Add to the menu</button></div>
          <div id="rbAddMsg" class="ms-fine"></div>
        </section>
      </div>`;
    sheet.classList.add('open');
    sheet.scrollTop = 0;
    paintPhotos(sheet);
  }

  async function save(id, patch){
    const { error } = await sb.from('recipes').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) { alert('That didn’t save: ' + error.message); return false; }
    Object.assign(rb.list.find(x => x.id === id), patch);
    return true;
  }
  function shrink(file){
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error('could not read photo')), 'image/jpeg', 0.85);
      };
      img.onerror = () => rej(new Error('could not read photo'));
      img.src = url;
    });
  }
  async function uploadPhoto(id, file){
    const btn = document.querySelector('.ms-photo-btn'); if (btn) btn.firstChild.textContent = 'Uploading…';
    try {
      const blob = await shrink(file);
      const path = `recipes/${id}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from('meal-photos').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      const r = rb.list.find(x => x.id === id);
      const patch = r.photo ? { gallery: [...(r.gallery || []), path] } : { photo: path };
      if (await save(id, patch)) { openRecipe(id); draw(); }
    } catch (e) { alert('Photo didn’t upload: ' + e.message); if (btn) btn.firstChild.textContent = 'Add your photo'; }
  }
  async function addToMenu(id, replace){
    const v = document.getElementById('rbDate').value, msg = document.getElementById('rbAddMsg');
    if (!v) { msg.textContent = 'Pick a date first.'; return; }
    msg.textContent = 'Adding…';
    const { data, error } = await sb.rpc('add_recipe_to_menu', { p_recipe: id, p_date: v, p_replace: !!replace });
    if (error) { msg.textContent = error.message.replace(/^.*?: /, ''); return; }
    const d = new Date(v + 'T12:00');
    if (String(data).startsWith('taken:')) { msg.innerHTML = `${esc(fmt(d))} already has <b>${esc(data.slice(6))}</b>. <button class="ms-btn small" id="rbReplace">Replace it</button>`; return; }
    const fresh = await sb.from('site_months').select('data').order('id');
    if (!fresh.error && fresh.data) window.SITE_MONTHS.splice(0, window.SITE_MONTHS.length, ...fresh.data.map(r => r.data));
    openRecipe(id);
    document.getElementById('rbAddMsg').textContent = `Added to ${fmt(d)}. Its ingredients are on that week's shopping list.`;
    draw();
  }

  document.addEventListener('click', e => {
    const t = e.target;
    const c = t.closest('.ms-card'); if (c) { openRecipe(c.dataset.rid); return; }
    const chip = t.closest('.ms-chip'); if (chip) { rb.chip = chip.dataset.chip; draw(); return; }
    if (t.closest('.ms-back')) { document.getElementById('rbSheet').classList.remove('open'); rb.open = null; return; }
    const id = rb.open; if (!id) return;
    const half = t.closest('.ms-half');
    if (half) { const n = Number(half.dataset.star), cur = Number(rb.list.find(x => x.id === id).rating || 0); save(id, { rating: cur === n ? null : n }).then(ok => { if (ok) { openRecipe(id); draw(); } }); return; }
    const yn = t.closest('.ms-yn');
    if (yn) { const val = yn.dataset.again === 'true', cur = rb.list.find(x => x.id === id).make_again; save(id, { make_again: cur === val ? null : val }).then(ok => { if (ok) { openRecipe(id); draw(); } }); return; }
    const gt = t.closest('.ms-gthumb');
    if (gt) { const r = rb.list.find(x => x.id === id), g = [...(r.gallery || [])], i = +gt.dataset.gidx, pick = g[i]; g[i] = r.photo; save(id, { photo: pick, gallery: g }).then(ok => { if (ok) { openRecipe(id); draw(); } }); return; }
    if (t.id === 'rbSaveTweaks') { const v = document.getElementById('rbTweaks').value.trim(); save(id, { tweaks: v || null }).then(ok => { if (ok) document.getElementById('rbSaved').textContent = 'Saved'; }); return; }
    if (t.id === 'rbAdd') { addToMenu(id, false); return; }
    if (t.id === 'rbReplace') { addToMenu(id, true); return; }
  });
  document.addEventListener('change', e => { if (e.target.id === 'rbPhotoIn' && e.target.files[0] && rb.open) uploadPhoto(rb.open, e.target.files[0]); });
  document.addEventListener('input', e => {
    if (e.target.id === 'rbSearch') { rb.q = e.target.value; draw(); }
    if (e.target.id === 'rbTweaks') { const s = document.getElementById('rbSaved'); if (s) s.textContent = ''; }
  });

  window.renderRecipes = draw;
  window.openRecipe = id => { if (window.openKitchen) window.openKitchen('recipes'); openRecipe(id); };
  if (document.getElementById('recipesPanel')?.classList.contains('active')) draw();
})();
