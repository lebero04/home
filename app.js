const TODAY = new Date();
// Months load from Supabase after sign-in (see auth.js), oldest first.
const MONTHS = window.SITE_MONTHS || [];
const STORAGE = {
  dinnerEdits: 'owenHome.dinnerEdits.v1',
  shoppingChecks: 'owenHome.shoppingChecks.v1',
  customItems: 'owenHome.customItems.v1',
  tipSeen: 'owenHome.tipSeen.v1'
};

const state = {
  tab: 'dinner',
  shoppingMode: 'weekly',
  ...startingView(),
  dinnerEdits: readJSON(STORAGE.dinnerEdits, {}),
  checks: window.SHARED_CHECKS || readJSON(STORAGE.shoppingChecks, {}),
  customItems: readJSON(STORAGE.customItems, [])
};

// Shopping check-offs are shared in Supabase so Owen and Abbie see the same list.
async function saveCheck(key,on){
  writeJSON(STORAGE.shoppingChecks,state.checks);
  if(!window.sb||window.SHARED_CHECKS==null) return;
  const r = on ? await window.sb.from('shopping_checks').upsert({key,checked:true,updated_by:window.HOME_EMAIL,updated_at:new Date().toISOString()})
               : await window.sb.from('shopping_checks').delete().eq('key',key);
  if(r.error) console.warn('check not saved',r.error.message);
}
(async function migrateLocalChecks(){
  // One time: move Owen's existing on-phone checks up to the shared list.
  if(window.HOME_ROLE!=='owner'||window.HOME_PREVIEW||!window.sb||window.SHARED_CHECKS==null) return;
  if(Object.keys(window.SHARED_CHECKS).length) return;
  const local=readJSON(STORAGE.shoppingChecks,{}); const keys=Object.keys(local).filter(k=>local[k]);
  if(!keys.length) return;
  const {error}=await window.sb.from('shopping_checks').upsert(keys.map(key=>({key,checked:true,updated_by:window.HOME_EMAIL})));
  if(!error){ keys.forEach(k=>state.checks[k]=true); }
})();
function readJSON(key, fallback){
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeJSON(key, value){ localStorage.setItem(key, JSON.stringify(value)); }
// Open on the current month; between planned months, open on the next one.
function startingView(){
  const now = TODAY.getFullYear()*12 + TODAY.getMonth();
  const found = MONTHS.findIndex(m => m.year*12 + m.month >= now);
  const monthIdx = found >= 0 ? found : MONTHS.length-1;
  const m = MONTHS[monthIdx];
  const week = m.year*12 + m.month === now ? m.weeks.findIndex(w => w.days.includes(TODAY.getDate())) : 0;
  return {monthIdx, activeWeek: Math.max(week,0)};
}
function current(){ return MONTHS[state.monthIdx]; }
function monthName(){ return new Date(current().year,current().month,1).toLocaleDateString('en-US',{month:'long'}); }
function isToday(day){ return new Date(current().year,current().month,day).toDateString() === TODAY.toDateString(); }
// September keeps its original storage keys so existing edits and checks survive.
function scoped(key){ return current().id === '2026-09' ? key : `${current().id}|${key}`; }
function dayLabel(day){ return new Date(current().year,current().month,day).toLocaleDateString('en-US',{weekday:'short'}); }
function mealFor(day){
  const base = current().meals[day] || {};
  const edited = state.dinnerEdits[scoped(day)];
  if(edited === undefined || edited === base.meal) return base;
  return {...base, meal: edited, link: undefined, steps: undefined};
}

const COOKS={owen:['O','Owen'],abbie:['A','Abbie'],both:['O+A','Owen & Abbie'],out:['Out','Eating out'],left:['LO','Leftovers']};
function cookOf(info){ return (info.cook||'').toLowerCase() || (info.tag==='left' ? 'left' : info.meal ? 'tbd' : ''); }
function cookBubble(info,day){
  const c=cookOf(info); if(!c) return '';
  const [short,long]=COOKS[c]||['?','Cook not set'];
  if(day==null) return `<span class="cook-bubble cook-${escapeAttr(c)}" title="${escapeAttr(long)}">${escapeHTML(short)}</span>`;
  return `<button type="button" class="cook-bubble cook-${escapeAttr(c)}" data-day="${escapeAttr(String(day))}" title="${escapeAttr(long)} · tap to change" aria-label="Cooking: ${escapeAttr(long)}. Tap to change.">${escapeHTML(short)}</button>`;
}
// Tap a cook bubble to cycle who's cooking; saves to Supabase (owner-only set_cook function).
const COOK_CYCLE=['tbd','owen','abbie','both','out','left'];
function paintCook(day,c){
  const [short,long]=COOKS[c]||['?','Cook not set'];
  document.querySelectorAll(`.cook-bubble[data-day="${CSS.escape(String(day))}"]`).forEach(b=>{
    b.className=`cook-bubble cook-${c}`; b.textContent=short; b.title=`${long} · tap to change`; b.setAttribute('aria-label',`Cooking: ${long}. Tap to change.`);
  });
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('.cook-bubble[data-day]'); if(!b) return;
  e.preventDefault(); e.stopPropagation();
  const day=b.dataset.day, m=current(), info=(m.meals||{})[day]; if(!info) return;
  const prev=cookOf(info)||'tbd'; const next=COOK_CYCLE[(COOK_CYCLE.indexOf(prev)+1)%COOK_CYCLE.length];
  const prevCook=info.cook;
  if(next==='tbd') delete info.cook; else info.cook=next;
  paintCook(day,cookOf(info)||'tbd');
  const {error}=await window.sb.rpc('set_cook',{p_month:m.id,p_day:Number(day),p_cook:next==='tbd'?null:next});
  if(error){ if(prevCook===undefined) delete info.cook; else info.cook=prevCook; paintCook(day,cookOf(info)||'tbd'); alert('That didn’t save: '+error.message); }
},true);

const panel = document.getElementById('panel');
const scrim = document.getElementById('scrim');
const panelTitle = document.getElementById('panelTitle');
const todayLabel = document.getElementById('todayLabel');
todayLabel.textContent = TODAY.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});

function openPanel(tab){
  state.tab = tab;
  panel.classList.add('open');
  scrim.classList.add('open');
  panel.setAttribute('aria-hidden','false');
  setTab(tab);
}
function closePanel(){
  panel.classList.remove('open');
  scrim.classList.remove('open');
  panel.setAttribute('aria-hidden','true');
}
function setTab(tab){
  state.tab = tab;
  document.querySelectorAll('.primary-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('dinnerPanel').classList.toggle('active',tab==='dinner');
  document.getElementById('shoppingPanel').classList.toggle('active',tab==='shopping');
  const rp=document.getElementById('recipesPanel'); if(rp) rp.classList.toggle('active',tab==='recipes');
  const pp=document.getElementById('pantryPanel'); if(pp) pp.classList.toggle('active',tab==='pantry');
  document.querySelector('.month-nav').classList.toggle('hidden',tab==='recipes'||tab==='pantry');
  panelTitle.textContent = {dinner:'Dinner Schedule',recipes:'Recipe Book',pantry:'Pantry'}[tab] || 'Shopping List';
  document.querySelectorAll('.table-toggle-btn').forEach(b => {
    const active = b.dataset.open === tab;
    b.classList.toggle('active',active);
    b.setAttribute('aria-pressed',String(active));
  });
  renderMonthNav();
  if(tab==='recipes'){ if(window.renderRecipes) window.renderRecipes(); return; }
  if(tab==='pantry'){ if(window.renderPantry) window.renderPantry(); return; }
  if(tab==='dinner') renderDinner(); else renderShopping();
}
window.openKitchen = openPanel;

document.querySelectorAll('.table-toggle-btn').forEach(b => b.addEventListener('click',()=>openPanel(b.dataset.open)));
document.querySelectorAll('.primary-tab').forEach(b => b.addEventListener('click',()=>setTab(b.dataset.tab)));
document.getElementById('closeBtn').addEventListener('click',closePanel);
scrim.addEventListener('click',closePanel);
document.addEventListener('keydown',e=>{ if(e.key!=='Escape') return; const sh=document.getElementById('rbSheet'); if(sh&&sh.classList.contains('open')){ sh.classList.remove('open'); return; } closePanel(); });

function renderMonthNav(){
  document.getElementById('monthLabel').textContent = `${monthName()} ${current().year}`;
  document.getElementById('prevMonth').disabled = state.monthIdx === 0;
  document.getElementById('nextMonth').disabled = state.monthIdx === MONTHS.length-1;
}
function changeMonth(step){
  const next = state.monthIdx + step;
  if(!MONTHS[next]) return;
  state.monthIdx = next; state.activeWeek = 0;
  renderMonthNav(); renderDinner(); renderShopping();
}
document.getElementById('prevMonth').addEventListener('click',()=>changeMonth(-1));
document.getElementById('nextMonth').addEventListener('click',()=>changeMonth(1));

function renderDinner(){
  const wrap = document.getElementById('dinnerList');
  const monthWrap = document.getElementById('monthGrid');
  const wk = current().weeks[state.activeWeek];
  renderWeekButtons(document.getElementById('dinnerWeeks'));
  document.getElementById('dinnerRangeLabel').textContent = `${wk.label.toUpperCase()} · ${wk.range.toUpperCase()}`;
  wrap.innerHTML='';
  const mo=current();
  if(mo.preliminary||mo.note){
    const p=document.createElement('p'); p.className='section-copy month-note'; p.textContent=mo.note||'Preliminary plan'; wrap.appendChild(p);
  }
  if(mo.sweets&&mo.sweets.length){
    const box=document.createElement('section'); box.className='sweets-box';
    box.innerHTML=`<div class="section-kicker">THIS MONTH'S SWEETS</div>`+mo.sweets.map(s=>`<div class="sweet-item"><span class="meal-name">${escapeHTML(s.meal)}</span>${s.link?`<a class="recipe-link" href="${escapeAttr(s.link)}" target="_blank" rel="noopener">Recipe: ${escapeHTML(s.source||'link')} ↗</a>`:s.source?`<div class="recipe-src">Recipe: ${escapeHTML(s.source)}</div>`:''}</div>`).join('');
    wrap.appendChild(box);
  }
  wrap.appendChild(weekGlance(wk));
  if(wk.theme){ const t=document.createElement('p'); t.className='week-theme'; t.innerHTML=`<span class="week-theme-label">${escapeHTML(wk.label)} theme</span>${escapeHTML(wk.theme)}`; wrap.appendChild(t); }
  wk.days.forEach(day=>{
    const info=mealFor(day);
    const card=document.createElement('article');
    card.className='dinner-card'+(isToday(day)?' today-card':'');
    const display = info.meal || info.note || (info.prep ? 'Chicken & rice meal prep' : 'No dinner planned');
    const note = info.meal && info.note ? info.note : info.noshop ? 'No shopping needed' : '';
    const tags=[];
    if(info.tag==='left') tags.push('<span class="tag left">leftovers</span>');
    if(info.tag==='lunch') tags.push('<span class="tag lunch">lunch extra</span>');
    if(info.prep) tags.push('<span class="tag prep">meal prep</span>');
    const cooking = info.meal && info.tag!=='left' && !info.noshop;
    const photo = cooking ? `<div class="meal-photo${info.photo?'':' placeholder'}" ${info.photo?`data-photo="${escapeAttr(info.photo)}"`:''} aria-hidden="true">${info.photo?'':'<span>🍽</span><small>Your photo here</small>'}</div>` : '';
    card.innerHTML=`<div class="date-chip"><span class="dow">${dayLabel(day).toUpperCase()}</span><span class="num">${day}</span>${cookBubble(info,day)}</div>
      <div class="meal-main">${photo}<div class="meal-body"><div class="meal-name">${escapeHTML(display)}</div>${note?`<div class="meal-note">${escapeHTML(note)}</div>`:''}${info.link?`<a class="recipe-link" href="${escapeAttr(info.link)}" target="_blank" rel="noopener">Recipe: ${escapeHTML(info.source||'link')} ↗</a>`:info.source?`<div class="recipe-src">Recipe: ${escapeHTML(info.source)}</div>`:''}${info.recipe_id&&window.HOME_ROLE==='owner'?`<button class="rb-open" data-open-recipe="${escapeAttr(info.recipe_id)}">📖 Recipe book</button>`:''}${info.portions?`<div class="portions">🍽 ${escapeHTML(info.portions.plan)}${info.portions.scaled?`<span>${escapeHTML(info.portions.scaled)}</span>`:''}</div>`:''}${info.breakfast?`<div class="meal-extra">Breakfast: ${escapeHTML(info.breakfast)}</div>`:''}${info.lunch?`<div class="meal-extra">Lunch: ${escapeHTML(info.lunch)}</div>`:''}${(current().dayIngr&&current().dayIngr[day]&&current().dayIngr[day].length)?`<details class="cook-plan ingr-list"><summary>Ingredients (${current().dayIngr[day].length})</summary><ul>${current().dayIngr[day].map(ingrLine).join('')}</ul></details>`:''}${info.steps?`<details class="cook-plan"><summary>Cooking plan</summary><ol>${info.steps.map(s=>`<li>${escapeHTML(s)}</li>`).join('')}</ol></details>`:''}${tags.length?`<div class="meal-tags">${tags.join('')}</div>`:''}</div></div>
      <button class="edit-btn" aria-label="Edit dinner for ${monthName()} ${day}">✎</button>`;
    card.querySelector('.edit-btn').addEventListener('click',()=>editDinner(card,day,display));
    const ph=card.querySelector('.meal-photo[data-photo]');
    if(ph&&window.sb){ window.sb.storage.from('meal-photos').createSignedUrl(ph.dataset.photo, 3600).then(({data})=>{ if(data&&data.signedUrl){ ph.style.backgroundImage=`url("${data.signedUrl}")`; } }); }
    wrap.appendChild(card);
  });
  wrap.appendChild(nextMonthButton());
  renderMonth(monthWrap);
}
function weekGlance(wk){
  const det=document.createElement('details'); det.className='week-glance'; det.open=true;
  const rows=wk.days.map(day=>{
    const info=mealFor(day);
    const dinner=info.meal||info.note||'—';
    const cell=(v,cls)=>`<td class="${cls}${v?'':' empty'}">${v?escapeHTML(v):'—'}</td>`;
    return `<tr class="${isToday(day)?'glance-today':''}"><th scope="row">${escapeHTML(dayLabel(day))} ${day}</th>${cell(info.breakfast,'b')}${cell(info.lunch,'l')}${cell(dinner,'d')}</tr>`;
  }).join('');
  det.innerHTML=`<summary>This week at a glance: breakfast, lunch &amp; dinner</summary><div class="glance-wrap"><table class="glance"><thead><tr><th></th><th>Breakfast</th><th>Lunch</th><th>Dinner</th></tr></thead><tbody>${rows}</tbody></table></div><p class="glance-note">— means nothing planned: your usual, or whatever's around.</p>`;
  return det;
}
function nextMonthButton(){
  const frag=document.createElement('div'); frag.className='next-month-wrap';
  const nxt=MONTHS[state.monthIdx+1], prv=MONTHS[state.monthIdx-1];
  const mk=(m,step,label)=>{ const b=document.createElement('button'); b.type='button'; b.className='next-month-btn'+(step<0?' back':''); b.textContent=label; b.addEventListener('click',()=>{ changeMonth(step); document.getElementById('dinnerList').scrollIntoView({block:'start'}); }); return b; };
  const name=m=>new Date(m.year,m.month,1).toLocaleDateString('en-US',{month:'long'});
  if(nxt) frag.appendChild(mk(nxt,1,`${nxt.preliminary?'Preview':'See'} the ${name(nxt)} menu →`));
  else if(prv) frag.appendChild(mk(prv,-1,`← Back to ${name(prv)}`));
  return frag;
}

function editDinner(card,day,current){
  if(card.querySelector('.edit-row')) return;
  const row=document.createElement('div');
  row.className='edit-row';
  row.innerHTML=`<input aria-label="Dinner for ${monthName()} ${day}" value="${escapeAttr(current)}"><button class="save-btn">Save</button><button class="cancel-btn">Cancel</button>`;
  card.appendChild(row);
  const input=row.querySelector('input');input.focus();input.select();
  const save=()=>{
    state.dinnerEdits[scoped(day)]=input.value.trim();
    writeJSON(STORAGE.dinnerEdits,state.dinnerEdits);
    renderDinner();
  };
  row.querySelector('.save-btn').addEventListener('click',save);
  row.querySelector('.cancel-btn').addEventListener('click',()=>row.remove());
  input.addEventListener('keydown',e=>{if(e.key==='Enter') save();});
}

function renderMonth(wrap){
  const dow=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let html=`<div class="calendar-head">${dow.map(d=>`<div>${d}</div>`).join('')}</div><div class="calendar-grid">`;
  const {year,month}=current();
  const wks=current().weeks||[];
  for(let day=1;day<=new Date(year,month+1,0).getDate();day++){
    const wkStart=wks.find(w=>w.days&&w.days[0]===day);
    const dow0=new Date(year,month,day).getDay();
    if(wkStart&&wkStart.theme&&(day===1||dow0===0)) html+=`<div class="cal-theme"><b>${escapeHTML(wkStart.label)}:</b> ${escapeHTML(wkStart.theme)}</div>`;
    if(day===1) for(let i=0;i<dow0;i++) html+='<div class="calendar-day empty"></div>';
    const info=mealFor(day); const label=info.meal||info.note||(info.prep?'Meal prep':'—');
    html+=`<div class="calendar-day ${info.noshop?'noshop':''} ${isToday(day)?'current':''}"><div class="daynum">${day}${cookBubble(info,day)}</div><div class="mini-meal">${info.link?`<a href="${escapeAttr(info.link)}" target="_blank" rel="noopener">${escapeHTML(label)}</a>`:escapeHTML(label)}</div></div>`;
  }
  html+='</div>';wrap.innerHTML=html;
  wrap.appendChild(nextMonthButton());
}

document.getElementById('calendarToggle').addEventListener('click',e=>{
  const grid=document.getElementById('monthGrid');
  const list=document.getElementById('dinnerList');
  const opening=grid.classList.contains('hidden');
  grid.classList.toggle('hidden',!opening);list.classList.toggle('hidden',opening);
  document.getElementById('dinnerWeeks').classList.toggle('hidden',opening);
  e.currentTarget.textContent=opening?'By week':'Full month';
});

function renderShopping(){
  document.querySelectorAll('.mode-btn').forEach(b=>b.classList.toggle('active',b.dataset.mode===state.shoppingMode));
  renderWeekSelector();
  const list=document.getElementById('shoppingList'); list.innerHTML='';
  if(state.shoppingMode==='weekly') renderWeekly(list); else renderMaster(list);
  renderCustomItems(list);
  updateProgress();
}

document.querySelectorAll('.mode-btn').forEach(b=>b.addEventListener('click',()=>{
  state.shoppingMode=b.dataset.mode; renderShopping();
}));

function renderWeekSelector(){
  const wrap=document.getElementById('weekSelector');
  wrap.style.display = state.shoppingMode==='weekly' ? 'flex' : 'none';
  renderWeekButtons(wrap);
}

function renderWeekButtons(wrap){
  wrap.innerHTML='';
  current().weeks.forEach((w,idx)=>{
    const b=document.createElement('button');b.className='week-btn'+(idx===state.activeWeek?' active':'');
    b.innerHTML=`<strong>${w.label}</strong><span>${w.range}</span>`;
    b.addEventListener('click',()=>{state.activeWeek=idx;renderShopping();renderDinner();});
    wrap.appendChild(b);
  });
}

function renderWeekly(wrap){
  const week=current().weeks[state.activeWeek], dayIngr=current().dayIngr;
  const days=week.days.filter(day=>dayIngr[day]?.length);
  if(!days.length){wrap.innerHTML='<div class="empty-note">Nothing to shop for this week — eating out or no dinner planned yet.</div>';return;}
  const agg=addUp(days);
  const intro=document.createElement('p');intro.className='section-copy list-intro';intro.textContent='Fresh and perishable items for this week. Shelf-stable staples are on the Monthly stock-up list.';wrap.appendChild(intro);
  const cats={};Object.values(agg).filter(it=>!lastsMonth(it)).forEach(it=>(cats[it.cat]??=[]).push(it));
  Object.entries(cats).forEach(([cat,items])=>{
    const block=document.createElement('section');block.className='cat-block';
    block.innerHTML=`<h3 class="cat-title">${escapeHTML(cat)}</h3>`;
    items.sort((a,b)=>(!!state.checks[scoped(`weekly|${state.activeWeek}|${cat}|${a.name}`)])-(!!state.checks[scoped(`weekly|${state.activeWeek}|${cat}|${b.name}`)])); items.forEach((it,idx)=>block.appendChild(checkRow(scoped(`weekly|${state.activeWeek}|${cat}|${it.name}`),it.name,sumQty(it.qtys),mayOwn(it.name),it)));
    wrap.appendChild(block);
  });
}

// Monthly vs weekly: shelf-stable things are bought once at the start of the month; fresh things each week.
const MONTH_DAIRY=/^(salted )?butter$|parmesan|mayonnaise|dressing/i;
const MONTH_PRODUCE=/^garlic$|frozen/i; // onions and shallots stay on the weekly list so you can check what's left
function lastsMonth(it){
  if(it.cat==='Pantry') return true;
  if(it.cat==='Dairy & Refrigerated') return MONTH_DAIRY.test(it.name);
  if(it.cat==='Produce') return MONTH_PRODUCE.test(it.name);
  return false;
}
// Things you may already have at home: check the pantry or fridge before buying.
const PANTRY_CHECK=/oil|vinegar|honey|maple|sugar|flour|baking|cornstarch|vanilla|soy|tamari|worcestershire|dijon|mustard|hot sauce|mayo|butter|^eggs$|^garlic$|rice|broth|tomato paste|sesame|capers|panko|black pepper|flakes|powder|paprika|cumin|oregano|cinnamon|turmeric|garam|bay leaves|seasoning|cayenne|parmesan|^(whole )?milk$|chili crisp|gochujang|salt|ricotta/i;
function mayOwn(name){ return PANTRY_CHECK.test(name) && !/buttermilk|coconut|olives/i.test(name); }

// Replacements: each ingredient can carry alt {i, q, note, skip}. Requests to swap live in Supabase (menu_swaps).
function swapFor(name){ return (window.MENU_SWAPS||[]).find(w=>w.month_id===current().id&&w.ingredient.toLowerCase()===name.toLowerCase()); }
function altText(alt){
  if(!alt) return '';
  if(alt.skip) return alt.note ? `${alt.note}, can skip` : 'optional, can skip';
  return `${alt.q?alt.q+' ':''}${alt.i.toLowerCase()}${alt.note?', '+alt.note:''}`;
}
function ingrLine(x){
  const sw=x.alt&&(x.alt.chosen||swapFor(x.i));
  const base=`<b>${escapeHTML(String(x.q||''))}</b> ${escapeHTML(x.i||'')}`;
  if(!x.alt) return `<li>${base}</li>`;
  if(sw) return `<li class="has-swap swapped">${base} <span class="swap-note">(${x.alt.skip?(x.alt.note?(/^use /i.test(x.alt.note)?escapeHTML(x.alt.note):'skipping: '+escapeHTML(x.alt.note)):'skipping it'):'replacing: using '+escapeHTML(altText(x.alt))})</span></li>`;
  return `<li class="has-swap">${base} <span class="swap-note">(${x.alt.skip?escapeHTML(altText(x.alt)):'use '+escapeHTML(altText(x.alt))+' as replacement if needed'})</span></li>`;
}
async function toggleSwap(name,alt,days,on){
  const mid=current().id;
  if(on){
    const {error}=await window.sb.from('menu_swaps').insert({month_id:mid,ingredient:name,replacement:alt.skip?null:alt.i,days:days.map(String)});
    if(error){alert('That didn’t save: '+error.message);return false;}
    (window.MENU_SWAPS??=[]).push({month_id:mid,ingredient:name,replacement:alt.skip?null:alt.i,status:'requested'});
  } else {
    const {error}=await window.sb.from('menu_swaps').delete().eq('month_id',mid).eq('ingredient',name).eq('status','requested');
    if(error){alert('That didn’t save: '+error.message);return false;}
    window.MENU_SWAPS=(window.MENU_SWAPS||[]).filter(w=>!(w.month_id===mid&&w.ingredient===name));
  }
  return true;
}
function monthUses(name){ const k=name.toLowerCase(); return Object.entries(current().dayIngr||{}).filter(([d,v])=>v.some(x=>x.i.toLowerCase()===k)).map(([d])=>d); }
// Gather every ingredient for the given days, keyed by name.
function addUp(days){
  const agg={};
  days.forEach(day=>(current().dayIngr[day]||[]).forEach(it=>{
    const key=it.i.toLowerCase();
    const a=(agg[key]??={name:it.i,cat:it.c,qtys:[],days:[],alt:null,adds:[]}); if(!a.days.includes(day)) a.days.push(day); if(it.alt) a.alt=it.alt;
    const swapped=it.alt&&(it.alt.chosen||swapFor(it.i));
    if(!swapped){ a.qtys.push(it.q); return; }
    a.replaced=true;
    if(it.alt.skip) return;
    const k2=it.alt.i.toLowerCase();
    const b=(agg[k2]??={name:it.alt.i,cat:it.c,qtys:[],days:[],alt:null,adds:[]});
    b.qtys.push(it.alt.q||it.q); b.adds.push(it.i); if(!b.days.includes(day)) b.days.push(day);
  }));
  return agg;
}
// "1 lb" + "1.5 lbs" -> "2.5 lbs"; anything that isn't a plain number and unit is listed as written.
function sumQty(qtys){
  const sums=new Map(), text=new Set(), plural={bunch:'bunches',box:'boxes',loaf:'loaves'}, fixed=['oz','tbsp','tsp','ml'];
  qtys.forEach(q=>{
    const m=/^(\d+(?:\.\d+)?)(?: ([a-z]+))?$/i.exec(q);
    if(!m){text.add(q);return;}
    const u=m[2]||'', unit=Object.keys(plural).find(k=>plural[k]===u)||(fixed.includes(u)?u:u.replace(/s$/,''));
    sums.set(unit,(sums.get(unit)||0)+Number(m[1]));
  });
  return [...[...sums].map(([u,n])=>`${n} ${n>1&&u&&!fixed.includes(u)?plural[u]||u+'s':u}`.trim()),...text].join(' + ');
}
function renderMaster(wrap){
  const intro=document.createElement('p');intro.className='section-copy list-intro';intro.textContent=`Stock up at the start of ${monthName()}: shelf-stable items for every dinner this month. Fresh items are on each week's list.`;wrap.appendChild(intro);
  const cats={};
  Object.values(addUp(Object.keys(current().dayIngr||{}))).filter(lastsMonth).forEach(it=>(cats[it.cat]??=[]).push(it));
  Object.entries(cats).forEach(([cat,items])=>{
    const el=document.createElement('section');el.className='cat-block';el.innerHTML=`<h3 class="cat-title">${escapeHTML(cat)}</h3>`;
    items.sort((x,y)=>(!!state.checks[scoped(`monthly|${cat}|${x.name}`)])-(!!state.checks[scoped(`monthly|${cat}|${y.name}`)])||mayOwn(x.name)-mayOwn(y.name)||x.name.localeCompare(y.name));
    items.forEach(it=>el.appendChild(checkRow(scoped(`monthly|${cat}|${it.name}`),it.name,sumQty(it.qtys),mayOwn(it.name),it)));
    wrap.appendChild(el);
  });
}

function checkRow(key,name,qty,check,it){
  const row=document.createElement('div'); const checked=!!state.checks[key];
  row.className='item-row'+(checked?' checked':'');
  const id='c-'+hashKey(key);
  row.innerHTML=`<input type="checkbox" id="${id}" ${checked?'checked':''}><label for="${id}">${it&&it.days&&it.days.length?`<span class="ing-name" role="button" tabindex="0" aria-expanded="false">${escapeHTML(name)} <span class="ing-caret">▾</span></span>`:escapeHTML(name)} ${qty?`<span class="qty${check?'':' qty-buy'}">${escapeHTML(qty)}</span>`:''}${check?'<span class="pantry-check">check pantry first</span>':''}</label>`;
  row.querySelector('input').addEventListener('change',e=>{
    if(e.target.checked) state.checks[key]=true; else delete state.checks[key]; saveCheck(key,e.target.checked);row.classList.toggle('checked',e.target.checked);updateProgress();
  });
  if(it&&it.adds&&it.adds.length){ const n=document.createElement('span'); n.className='swap-add'; n.textContent=`includes the swap for ${[...new Set(it.adds)].join(', ').toLowerCase()}`; row.querySelector('label').appendChild(n); }
  const nameBtn=row.querySelector('.ing-name');
  if(nameBtn){
    const open=(e)=>{
      e.preventDefault(); e.stopPropagation();
      let dd=row.querySelector('.ing-recipes');
      if(dd){ dd.remove(); nameBtn.setAttribute('aria-expanded','false'); row.classList.remove('open'); return; }
      dd=document.createElement('ul'); dd.className='ing-recipes';
      it.days.slice().sort((a,b)=>a-b).forEach(day=>{
        const info=mealFor(day); const k=name.toLowerCase();
        const line=(current().dayIngr[day]||[]).find(x=>x.i.toLowerCase()===k) || (()=>{ const o=(current().dayIngr[day]||[]).find(x=>x.alt&&x.alt.i&&x.alt.i.toLowerCase()===k); return o?{q:(o.alt.q||o.q)+' (replacing '+o.i.toLowerCase()+')'}:null; })();
        const li=document.createElement('li');
        const d=new Date(current().year,current().month,day).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
        li.innerHTML=`<span class="ing-day">${escapeHTML(d)}</span> ${escapeHTML(info.meal||info.note||'Dinner')}${line&&line.q?` <span class="ing-amt">${escapeHTML(String(line.q))}</span>`:''}`;
        dd.appendChild(li);
      });
      row.appendChild(dd); nameBtn.setAttribute('aria-expanded','true'); row.classList.add('open');
    };
    nameBtn.addEventListener('click',open);
    nameBtn.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' ') open(e); });
  }
  if(it&&it.alt){
    const uses=monthUses(name);
    if(uses.length===1){
      const sw=swapFor(name)||(it.alt.chosen?{status:'applied'}:null);
      const box=document.createElement('label'); box.className='swap-box'+(sw?' on':'');
      const cb=document.createElement('input'); cb.type='checkbox'; cb.checked=!!sw; cb.disabled=!!(sw&&sw.status==='applied');
      const txt=document.createElement('span');
      const whyText=()=>{
        const day=uses[0]; const info=mealFor(day);
        const d=new Date(current().year,current().month,day).toLocaleDateString('en-US',{month:'short',day:'numeric'});
        const where=`only used once: ${info.meal||'dinner'} (${d})`;
        if(it.alt.skip) return `(${where}, and it's ${it.alt.note||'optional'}. Consider skipping it.)`;
        const have=monthUses(it.alt.i).length>0;
        return `(${where}. Consider replacing with ${altText(it.alt)}${have?', which is already on your list':''}, so you don't buy a whole ${name.toLowerCase()} for one recipe.)`;
      };
      const say=()=>{ const cur=swapFor(name)||(it.alt.chosen?{status:'applied'}:null); txt.textContent = cur ? (cur.status==='applied' ? `Replaced: ${it.alt.skip?'skipping it':'using '+altText(it.alt)} (recipe updated)` : `Replacing: ${it.alt.skip?'skipping it':'using '+altText(it.alt)} · Claude will update the recipe`) : whyText(); box.classList.toggle('on',!!cur); row.classList.toggle('replaced',!!cur); };
      cb.addEventListener('change',async()=>{ cb.disabled=true; const ok=await toggleSwap(name,it.alt,uses,cb.checked); if(!ok){ cb.checked=!cb.checked; cb.disabled=false; say(); return; } renderShopping(); });
      box.append(cb,txt); row.appendChild(box); say();
    }
  }
  row.dataset.checkKey=key;return row;
}

function renderCustomItems(wrap){
  if(!state.customItems.length) return;
  const block=document.createElement('section');block.className='cat-block custom-heading';block.innerHTML='<h3 class="cat-title">Personal additions</h3>';
  state.customItems.forEach(item=>{
    const row=checkRow(`custom|${item.id}`,item.name,'');
    const del=document.createElement('button');del.className='text-btn';del.textContent='remove';del.style.marginLeft='auto';
    del.addEventListener('click',()=>{state.customItems=state.customItems.filter(x=>x.id!==item.id);writeJSON(STORAGE.customItems,state.customItems);delete state.checks[`custom|${item.id}`];saveCheck(`custom|${item.id}`,false);renderShopping();});
    row.appendChild(del);block.appendChild(row);
  });wrap.appendChild(block);
}

document.getElementById('addItemForm').addEventListener('submit',e=>{
  e.preventDefault(); const input=document.getElementById('addItemInput'); const name=input.value.trim(); if(!name)return;
  state.customItems.push({id:Date.now(),name});writeJSON(STORAGE.customItems,state.customItems);input.value='';renderShopping();
});

document.getElementById('clearChecks').addEventListener('click',async()=>{state.checks={};writeJSON(STORAGE.shoppingChecks,{});if(window.sb&&window.SHARED_CHECKS!=null){const r=await window.sb.from('shopping_checks').delete().neq('key','');if(r.error) console.warn(r.error.message);}renderShopping();});

function updateProgress(){
  const rows=[...document.querySelectorAll('#shoppingList .item-row[data-check-key]')];
  const total=rows.length,done=rows.filter(r=>state.checks[r.dataset.checkKey]).length;
  document.getElementById('progressText').textContent=`${done} of ${total} checked`;
  document.getElementById('progressFill').style.width=total?`${done/total*100}%`:'0%';
}
function hashKey(s){let h=0;for(let i=0;i<s.length;i++)h=(Math.imul(31,h)+s.charCodeAt(i))|0;return Math.abs(h);}
function escapeHTML(s=''){return String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function escapeAttr(s=''){return escapeHTML(s).replace(/`/g,'&#96;');}

const tip=document.getElementById('tip');
function showTip(){scrim.classList.add('open');tip.classList.add('open');}
function hideTip(){tip.classList.remove('open');scrim.classList.remove('open');localStorage.setItem(STORAGE.tipSeen,'1');}
document.getElementById('helpBtn').addEventListener('click',showTip);
document.getElementById('dismissTip').addEventListener('click',hideTip);
if(!localStorage.getItem(STORAGE.tipSeen)) setTimeout(showTip,450);

renderMonthNav();
renderDinner();
renderShopping();

document.addEventListener('click',e=>{ const b=e.target.closest('[data-open-recipe]'); if(b&&window.openRecipe){ e.preventDefault(); window.openRecipe(b.dataset.openRecipe); } });
