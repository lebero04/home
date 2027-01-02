// Recipe book (owner only). Recipes live in Supabase; cooked history comes from the menus.
(function(){
  const sb = window.sb;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rb = { list: [], q: '', view: 'all', chip: '', open: null, urls: {}, loaded: false };
  const today = new Date(); today.setHours(0,0,0,0);

  const CATS = [
    ['Chicken', '🍗', r => /chicken|wings/i.test(r.title)],
    ['Beef', '🥩', r => /beef|chuck|steak|burger/i.test(r.title)],
    ['Pork', '🐖', r => /pork|carnitas|sausage/i.test(r.title) || r.tags?.includes('pork')],
    ['Seafood', '🦐', r => /shrimp|fish|salmon|cod|tuna/i.test(r.title)],
    ['Pasta & noodles', '🍝', r => /pasta|ziti|orzo|pappardelle|noodle|gnocchi|mac/i.test(r.title)],
    ['Soups & chili', '🍲', r => /soup|zuppa|chili|stew/i.test(r.title)],
    ['Tacos & Tex-Mex', '🌮', r => /taco|enchilada|tortilla|taquito|quesadilla/i.test(r.title)],
    ['Cozy', '🧣', r => r.tags?.includes('cozy') || /braised|roast|sauerkraut|soup|chili/i.test(r.title)],
    ['Breakfast', '🍳', r => r.tags?.includes('breakfast')],
    ['Sides', '🥔', r => r.tags?.includes('side')],
    ['Party food', '🎬', r => r.tags?.includes('oscars')],
    ['Drinks', '🍹', r => r.tags?.includes('drink')],
    ['Sweets', '🍪', r => r.tags?.includes('sweets')]
  ];
  const catsOf = r => CATS.filter(c => c[2](r));
  const emojiOf = r => (catsOf(r)[0] || ['', '🍽'])[1];
  const COOK = {owen:'Owen', abbie:'Abbie', both:'Both of you', out:'Ate out', left:'Leftovers'};

  // Every date a recipe shows up on a menu. Leftover nights don't count as a new cook.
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
  const isTried = r => !!r.rating || r.make_again != null || history(r.id).past.length > 0;
  const fmt = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  async function load(){
    const { data, error } = await sb.from('recipes').select('*').order('title');
    if (error) { document.getElementById('rbList').innerHTML = `<p class="section-copy">Couldn't load recipes: ${esc(error.message)}</p>`; return; }
    rb.list = data || []; rb.loaded = true;
    draw();
  }
  async function photoUrl(path){
    if (!path) return null;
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
  function stars(n){ return n ? '★'.repeat(n) + '☆'.repeat(5 - n) : ''; }

  function draw(){
    const panel = document.getElementById('recipesPanel');
    if (!panel) return;
    if (!rb.loaded) { load(); return; }
    const chips = CATS.filter(c => rb.list.some(c[2]));
    document.getElementById('rbChips').innerHTML =
      `<button class="rb-chip${rb.chip ? '' : ' on'}" data-chip="">All</button>` +
      chips.map(c => `<button class="rb-chip${rb.chip === c[0] ? ' on' : ''}" data-chip="${esc(c[0])}">${c[1]} ${esc(c[0])}</button>`).join('');
    document.querySelectorAll('.rb-view').forEach(b => b.classList.toggle('active', b.dataset.view === rb.view));
    const q = rb.q.trim().toLowerCase();
    const rows = rb.list.filter(r => {
      if (rb.view === 'tried' && !isTried(r)) return false;
      if (rb.view === 'new' && isTried(r)) return false;
      if (rb.chip && !catsOf(r).some(c => c[0] === rb.chip)) return false;
      if (q && !(`${r.title} ${r.source || ''} ${(r.ingredients || []).map(x => x.i).join(' ')} ${r.tweaks || ''}`).toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => (b.make_again === true) - (a.make_again === true) || (b.rating || 0) - (a.rating || 0) || a.title.localeCompare(b.title));
    const tried = rb.list.filter(isTried).length;
    document.getElementById('rbCount').textContent = `${rows.length} of ${rb.list.length} recipes · ${tried} tried`;
    document.getElementById('rbList').innerHTML = rows.length ? rows.map(card).join('') : '<p class="empty-note">No recipes match. Try another filter.</p>';
    paintPhotos(document.getElementById('rbList'));
  }
  function card(r){
    const h = history(r.id), tried = isTried(r);
    const badges = [
      r.make_again === true ? '<span class="rb-badge keep">♥ Keeper</span>' : '',
      r.make_again === false ? '<span class="rb-badge skip">Not again</span>' : '',
      tried ? '' : '<span class="rb-badge new">Want to try</span>',
      h.next[0] ? `<span class="rb-badge soon">On menu ${esc(h.next[0].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</span>` : ''
    ].join('');
    return `<button class="rb-card" data-rid="${esc(r.id)}">
      <span class="rb-thumb" ${r.photo ? `data-rphoto="${esc(r.photo)}"` : ''}><span>${emojiOf(r)}</span></span>
      <span class="rb-info"><span class="rb-title">${esc(r.title)}</span>
        <span class="rb-src">${esc(r.source || 'Our recipe')}</span>
        ${r.rating ? `<span class="rb-stars">${stars(r.rating)}</span>` : ''}
        <span class="rb-badges">${badges}</span></span></button>`;
  }

  function sourceLine(r){
    const page = r.page || ((r.source || '').match(/p\. ?(\d+)/) || [])[1];
    if (r.link) return `<a class="recipe-link" href="${esc(r.link)}" target="_blank" rel="noopener">Recipe: ${esc(r.source || 'link')} ↗</a>`;
    if (r.source) return `<div class="recipe-src">📖 ${esc(r.source)}${page && !/p\./.test(r.source) ? `, p. ${page}` : ''}</div>`;
    return '';
  }
  function ingr(x){
    const a = x.alt, chosen = a && a.chosen;
    let note = '';
    if (a) note = chosen ? (a.skip ? `(skipping${a.note ? ': ' + esc(a.note) : ''})` : `(using ${esc(a.q ? a.q + ' ' : '')}${esc(a.i.toLowerCase())}${a.note ? ', ' + esc(a.note) : ''})`)
                         : (a.skip ? `(${esc(a.note || 'optional')}, can skip)` : `(or ${esc(a.i.toLowerCase())})`);
    return `<li><b>${esc(x.q)}</b> ${esc(x.i)} ${note ? `<span class="swap-note">${note}</span>` : ''}</li>`;
  }

  function openRecipe(id){
    const r = rb.list.find(x => x.id === id);
    if (!r) { if (!rb.loaded) load().then(() => openRecipe(id)); return; }
    rb.open = id;
    const h = history(id);
    const page = r.page || ((r.source || '').match(/p\. ?(\d+)/) || [])[1];
    const sheet = document.getElementById('rbSheet');
    sheet.innerHTML = `
      <div class="rb-sheet-inner">
        <button class="close-btn rb-close" aria-label="Back to recipes">×</button>
        <div class="rb-hero" ${r.photo ? `data-rphoto="${esc(r.photo)}"` : ''}><span>${emojiOf(r)}</span>
          <label class="rb-photo-btn">${r.photo ? '📷 Add another photo' : '📷 Add your photo'}<input type="file" accept="image/*" id="rbPhotoIn" hidden></label></div>
        ${(r.gallery || []).length ? `<div class="rb-gallery">${r.gallery.map((p, i) => `<button class="rb-gthumb" data-gidx="${i}" data-rphoto="${esc(p)}" aria-label="Show this photo first"></button>`).join('')}<span class="rb-ghint">Tap a photo to make it the main one</span></div>` : ''}
        <h2 class="rb-h">${esc(r.title)}</h2>
        ${sourceLine(r)}
        <div class="rb-meta">${r.serves ? `Serves ${r.serves}` : ''}${catsOf(r).map(c => `<span class="rb-badge cat">${c[1]} ${esc(c[0])}</span>`).join('')}</div>

        <section class="rb-box rb-rate">
          <div class="rb-label">How was it?</div>
          <div class="rb-star-row" role="group" aria-label="Rating">${[1,2,3,4,5].map(n => `<button class="rb-star${(r.rating || 0) >= n ? ' on' : ''}" data-star="${n}" aria-label="${n} stars">★</button>`).join('')}</div>
          <div class="rb-again" role="group" aria-label="Make again?"><span>Make again?</span>
            <button class="rb-yn${r.make_again === true ? ' on yes' : ''}" data-again="true">Yes ♥</button>
            <button class="rb-yn${r.make_again === false ? ' on no' : ''}" data-again="false">No</button></div>
        </section>

        <section class="rb-box">
          <div class="rb-label">Our tweaks &amp; notes</div>
          <textarea id="rbTweaks" rows="4" placeholder="What you changed, what to do differently next time…">${esc(r.tweaks || '')}</textarea>
          <div class="rb-save-row"><span id="rbSaved" class="rb-saved"></span><button class="rb-btn" id="rbSaveTweaks">Save notes</button></div>
          ${r.notes ? `<p class="rb-orig-note">Recipe note: ${esc(r.notes)}</p>` : ''}
        </section>

        ${(r.ingredients || []).length ? `<details class="rb-box cook-plan ingr-list" open><summary>Ingredients (${r.ingredients.length})</summary><ul>${r.ingredients.map(ingr).join('')}</ul></details>` : ''}
        <details class="rb-box cook-plan"${r.steps ? ' open' : ''}><summary>Steps</summary>
          ${r.steps ? `<ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `<p class="section-copy">${page ? `Follow the cookbook, page ${page}.` : r.link ? 'Follow the steps at the recipe link above.' : 'Follow the recipe source above.'}</p>`}
        </details>

        <section class="rb-box">
          <div class="rb-label">Cooked</div>
          ${h.past.length ? `<ul class="rb-hist">${h.past.map(x => `<li><b>${fmt(x.date)}</b> ${x.when === 'Breakfast' ? '· breakfast' : ''}${x.cook && COOK[x.cook] ? ` · ${COOK[x.cook]}` : ''}</li>`).join('')}</ul>` : '<p class="section-copy">Not cooked yet.</p>'}
          ${h.next.length ? `<div class="rb-label rb-sub">Coming up</div><ul class="rb-hist soon">${h.next.map(x => `<li><b>${fmt(x.date)}</b>${x.when === 'Breakfast' ? ' · breakfast' : ''}</li>`).join('')}</ul>` : ''}
        </section>

        <section class="rb-box rb-add">
          <div class="rb-label">Put it on a menu night</div>
          <div class="rb-add-row"><input type="date" id="rbDate" min="${today.toISOString().slice(0,10)}"><button class="rb-btn" id="rbAdd">Add to menu</button></div>
          <div id="rbAddMsg" class="rb-add-msg"></div>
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

  // Phone photos are huge: shrink to 1600px JPEG before uploading.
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
    const btn = document.querySelector('.rb-photo-btn'); if (btn) btn.firstChild.textContent = 'Uploading…';
    try {
      const blob = await shrink(file);
      const path = `recipes/${id}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from('meal-photos').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      const r = rb.list.find(x => x.id === id);
      const patch = r.photo ? { gallery: [...(r.gallery || []), path] } : { photo: path };
      if (await save(id, patch)) { openRecipe(id); draw(); }
    } catch (e) { alert('Photo didn’t upload: ' + e.message); if (btn) btn.firstChild.textContent = '📷 Add your photo'; }
  }

  async function addToMenu(id, replace){
    const v = document.getElementById('rbDate').value, msg = document.getElementById('rbAddMsg');
    if (!v) { msg.textContent = 'Pick a date first.'; return; }
    msg.textContent = 'Adding…';
    const { data, error } = await sb.rpc('add_recipe_to_menu', { p_recipe: id, p_date: v, p_replace: !!replace });
    if (error) { msg.textContent = error.message.replace(/^.*?: /, ''); return; }
    if (String(data).startsWith('taken:')) {
      msg.innerHTML = `${esc(fmt(new Date(v + 'T12:00')))} already has <b>${esc(data.slice(6))}</b>. <button class="rb-btn small" id="rbReplace">Replace it</button>`;
      return;
    }
    // Pull the menus again so the dinner list, shopping list and history all pick it up.
    const fresh = await sb.from('site_months').select('data').order('id');
    if (!fresh.error && fresh.data) window.SITE_MONTHS.splice(0, window.SITE_MONTHS.length, ...fresh.data.map(r => r.data));
    msg.innerHTML = `Added to ${esc(fmt(new Date(v + 'T12:00')))}. Its ingredients are on that week's shopping list.`;
    openRecipe(id); document.getElementById('rbAddMsg').innerHTML = msg.innerHTML;
    draw();
  }

  document.addEventListener('click', e => {
    const t = e.target;
    const c = t.closest('.rb-card'); if (c) { openRecipe(c.dataset.rid); return; }
    const chip = t.closest('.rb-chip'); if (chip) { rb.chip = chip.dataset.chip; draw(); return; }
    const vw = t.closest('.rb-view'); if (vw) { rb.view = vw.dataset.view; draw(); return; }
    if (t.closest('.rb-close')) { document.getElementById('rbSheet').classList.remove('open'); rb.open = null; return; }
    const id = rb.open; if (!id) return;
    const st = t.closest('.rb-star');
    if (st) { const n = +st.dataset.star, cur = rb.list.find(x => x.id === id).rating; save(id, { rating: cur === n ? null : n }).then(ok => { if (ok) { openRecipe(id); draw(); } }); return; }
    const yn = t.closest('.rb-yn');
    if (yn) { const val = yn.dataset.again === 'true', cur = rb.list.find(x => x.id === id).make_again; save(id, { make_again: cur === val ? null : val }).then(ok => { if (ok) { openRecipe(id); draw(); } }); return; }
    const gt = t.closest('.rb-gthumb');
    if (gt) { const r = rb.list.find(x => x.id === id), g = [...(r.gallery || [])], i = +gt.dataset.gidx, pick = g[i]; g[i] = r.photo; save(id, { photo: pick, gallery: g }).then(ok => { if (ok) { openRecipe(id); draw(); } }); return; }
    if (t.id === 'rbSaveTweaks') { const v = document.getElementById('rbTweaks').value.trim(); save(id, { tweaks: v || null }).then(ok => { if (ok) document.getElementById('rbSaved').textContent = 'Saved ✓'; }); return; }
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
