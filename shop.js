// shop.js
const $ = id => document.getElementById(id);
let user = null;
let shop = null;
let allOrders = [];
let currentFilter = 'all';
let lastOrderCount = 0;

function makeSlug() {
  return Math.random().toString(36).substring(2, 8);
}

// Naya order aane par halka beep sound bajane ke liye
function playBeep() {
  if (!$('soundOn') || !$('soundOn').checked) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch (e) {}
}

async function checkAuth() {
  const { data } = await sb.auth.getUser();
  user = data.user;
  if (user) {
    $('auth').classList.add('hide');
    $('app').classList.remove('hide');
    await loadShop();
    await loadOrders(true);
    setInterval(() => loadOrders(false), 15000);
  } else {
    $('auth').classList.remove('hide');
    $('app').classList.add('hide');
  }
}

$('auth').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value, password: $('pw').value });
  if (error) return alert(error.message);
  checkAuth();
});

$('reg').addEventListener('click', async () => {
  const { error } = await sb.auth.signUp({ email: $('email').value, password: $('pw').value });
  if (error) return alert(error.message);
  alert('Account ban gaya! Ab Login karein.');
});

$('out').addEventListener('click', async () => {
  await sb.auth.signOut();
  checkAuth();
});

async function loadShop() {
  const { data } = await sb.from('shops').select('*').eq('id', user.id).single();
  if (data) {
    shop = data;
    $('name').value = data.name;
    $('address').value = data.address;
    $('upi').value = data.upi;
    $('bw').value = data.bw_rate;
    $('color').value = data.color_rate;
    renderQR();
  }
}

$('prof').addEventListener('submit', async (e) => {
  e.preventDefault();
  const slug = shop ? shop.slug : makeSlug();
  const payload = {
    id: user.id,
    slug,
    name: $('name').value.trim(),
    address: $('address').value.trim(),
    upi: $('upi').value.trim(),
    bw_rate: parseFloat($('bw').value) || 2,
    color_rate: parseFloat($('color').value) || 10
  };
  const { data, error } = await sb.from('shops').upsert(payload).select().single();
  if (error) return alert(error.message);
  shop = data;
  renderQR();
  alert('Settings save ho gayi!');
});

$('newqr').addEventListener('click', async () => {
  if (!shop) return;
  const { data, error } = await sb.from('shops').update({ slug: makeSlug() }).eq('id', user.id).select().single();
  if (!error) {
    shop = data;
    renderQR();
  }
});

$('posterTheme').addEventListener('change', applyPosterTheme);
$('pposter').addEventListener('click', () => window.print());
$('ref').addEventListener('click', () => loadOrders(false));

function applyPosterTheme() {
  const theme = $('posterTheme').value;
  const poster = $('poster');
  const pname = $('pname');
  const psub = $('psub');

  if (theme === 'digital') {
    poster.style.background = 'linear-gradient(135deg, #0f172a, #1d4ed8)';
    poster.style.color = '#fff';
    pname.style.color = '#fff';
    psub.style.color = '#bfdbfe';
  } else if (theme === 'ticket') {
    poster.style.background = 'linear-gradient(135deg, #111827, #374151)';
    poster.style.color = '#fff';
    pname.style.color = '#f97316';
    psub.style.color = '#e5e7eb';
  } else {
    poster.style.background = '';
    poster.style.color = '';
    pname.style.color = '';
    psub.style.color = '';
  }
}

function renderQR() {
  const baseUrl = location.href.replace(/shop\.html.*$/, 'index.html');
  const fullUrl = `${baseUrl}?s=${shop.slug}`;
  $('pname').textContent = shop.name;
  $('url').textContent = fullUrl;
  $('qr').innerHTML = '';
  new QRCode($('qr'), { text: fullUrl, width: 200, height: 200 });
  applyPosterTheme();
}

window.filterOrders = (type) => {
  currentFilter = type;
  renderOrders();
};

async function loadOrders(firstLoad) {
  const { data: orders } = await sb.from('orders')
    .select('*')
    .eq('shop_id', user.id)
    .order('created_at', { ascending: false });

  allOrders = orders || [];

  const activeOrders = allOrders.filter(o => !o.status || o.status === 'new');
  const todayStr = new Date().toDateString();
  const todayEarn = allOrders
    .filter(o => o.status !== 'cancelled' && new Date(o.created_at).toDateString() === todayStr)
    .reduce((sum, o) => sum + (Number(o.amount) || 0), 0);

  $('statNew').textContent = activeOrders.length;
  $('statEarn').textContent = `₹${todayEarn}`;
  $('statTotal').textContent = allOrders.length;

  if (!firstLoad && activeOrders.length > lastOrderCount) {
    playBeep();
  }
  lastOrderCount = activeOrders.length;

  renderOrders();
}

function renderOrders() {
  const list = allOrders.filter(o => {
    const st = o.status || 'new';
    if (currentFilter === 'all') return true;
    return st === currentFilter;
  });

  const box = $('orders');
  if (!list.length) {
    $('sum').textContent = 'Is category mein koi order nahi hai.';
    box.innerHTML = '';
    return;
  }

  $('sum').textContent = `Dikha raha hai: ${list.length} order`;
  box.innerHTML = list.map(o => {
    const st = o.status || 'new';
    const fileLinks = (o.files || []).map(f =>
      `<a class="btn alt" href="${f.url}" target="_blank">${f.name}</a>`
    ).join(' ');
    return `
      <div class="card" style="border-left:4px solid ${st === 'done' ? '#10b981' : st === 'cancelled' ? '#ef4444' : 'var(--a)'}">
        <b>ID: ${o.print_id}</b> — ${o.customer_name} (₹${o.amount}) <small>[${st.toUpperCase()}]</small><br>
        <small>${o.copies} copy | ${(o.mode || 'bw').toUpperCase()} | ${o.paper || 'A4'} | ${o.sides || 1} side ${o.page_range ? '| Pages: ' + o.page_range : ''}</small><br>
        ${o.note ? `<small>Note: ${o.note}</small><br>` : ''}
        <div style="margin:6px 0">${fileLinks}</div>
        ${st === 'new' ? `<button onclick="markDone('${o.id}')">Print Done &amp; Delete Files</button>` : ''}
      </div>`;
  }).join('');
}

window.markDone = async (orderId) => {
  const { data: ord } = await sb.from('orders').select('files').eq('id', orderId).single();
  if (ord && ord.files) {
    const paths = ord.files.map(f => f.path).filter(Boolean);
    if (paths.length) await sb.storage.from('prints').remove(paths);
  }
  await sb.from('orders').update({ status: 'done', files: [] }).eq('id', orderId);
  loadOrders(true);
};

checkAuth();
