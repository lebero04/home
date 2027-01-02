// Sign-in gate. Nothing private ships in this repo: the menus and closet live in
// Supabase, and its row-level security only returns them to Owen's signed-in account.
// The key below is a publishable key, meant to be public; it can't read anything on its own.
const SUPABASE_URL = 'https://cqpbmoepaagdkdscncti.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1JckNQ_9bex4cUA8-F958A_nkw3DV50';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
});

const gate = document.getElementById('gate');
const gateMsg = document.getElementById('gateMsg');
const gateForm = document.getElementById('gateForm');
const room = document.getElementById('room');
let started = false;

function showGate(msg){
  gate.classList.remove('hidden');
  room.classList.add('hidden');
  gateMsg.textContent = msg;
  gateForm.classList.remove('hidden');
}

gateForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('gateEmail').value.trim();
  gateMsg.textContent = 'Sending…';
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin + window.location.pathname }
  });
  gateMsg.textContent = error ? 'That didn’t send: ' + error.message : 'Check your email for the sign-in link.';
  if (!error) gateForm.classList.add('hidden');
});

async function start(){
  if (started) return;
  started = true;
  gateMsg.textContent = 'Loading your home…';
  const { data, error } = await sb.from('site_months').select('data').order('id');
  if (error || !data || !data.length) {
    started = false;
    await sb.auth.signOut();
    showGate(error ? 'Couldn’t load your data: ' + error.message : 'This account doesn’t have access.');
    return;
  }
  window.SITE_MONTHS = data.map((r) => r.data);
  // Who is signed in decides what shows. Abbie (partner) gets the kitchen only; Owen can preview her view with ?as=abbie.
  const rr = await sb.rpc('my_home_role');
  const realRole = (rr && rr.data) || 'none';
  const preview = realRole === 'owner' && new URLSearchParams(location.search).get('as') === 'abbie';
  window.HOME_ROLE = preview ? 'partner' : realRole;
  window.HOME_PREVIEW = preview;
  if (window.HOME_ROLE !== 'owner') {
    document.querySelectorAll('[data-owner-only]').forEach((el) => el.remove());
    const eb = document.getElementById('homeEyebrow'); if (eb) eb.textContent = 'OUR HOME';
  }
  if (preview) document.getElementById('previewBanner').classList.remove('hidden');
  const ck = await sb.from('shopping_checks').select('key,checked');
  window.SHARED_CHECKS = ck.error ? null : Object.fromEntries((ck.data || []).filter((r) => r.checked).map((r) => [r.key, true]));
  const ses = await sb.auth.getSession();
  window.HOME_EMAIL = ses && ses.data && ses.data.session ? ses.data.session.user.email : null;
  const sw = await sb.from('menu_swaps').select('month_id,ingredient,replacement,status');
  window.MENU_SWAPS = (sw.data || []);
  const s = document.createElement('script');
  s.src = 'app.js?v=2027-01w';
  s.onload = () => { gate.classList.add('hidden'); room.classList.remove('hidden'); };
  document.body.appendChild(s);
  if (window.HOME_ROLE === 'owner') {
    const c = document.createElement('script');
    c.src = 'closet.js?v=1';
    document.body.appendChild(c);
    s.addEventListener('load', () => {
      ['recipes.js?v=3', 'pantry.js?v=1'].forEach((src) => { const x = document.createElement('script'); x.src = src; document.body.appendChild(x); });
    });
  }
}

sb.auth.onAuthStateChange((_event, session) => {
  if (session) start();
});
sb.auth.getSession().then(({ data }) => {
  if (data.session) start();
  else showGate('Sign in with your email to open your home.');
});

document.getElementById('signOutBtn').addEventListener('click', async () => {
  await sb.auth.signOut();
  window.location.reload();
});
window.sb = sb;
