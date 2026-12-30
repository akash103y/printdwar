// shop.js
const $ = id => document.getElementById(id);
let user = null;
let shop = null;
let allOrders = [];
let currentFilter = 'all';
let lastOrderCount = 0;

window.showTab = (tabId, el) => {
  document.querySelectorAll('.tab-sec').forEach(s => s.classList.add('hide'));
  const target = $(tabId);
  if (target) target.classList.remove('hide');
  if (el) {
    document.querySelectorAll('.sidebar .nav-item').forEach(a => a.classList.remove('active'));
    el.classList.add('active');
  }
};

function makeSlug() {
  return Math.random().toString(36).substring(2, 8);
}

function playBeep(freq = 880, idCheck = 'sndNew') {
  if (!$(idCheck) || !$(idCheck).checked) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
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
    $('greetTitle').textContent = `Good day, ${data.name}!`;
    $('name').value = data.name;
    $('address').value = data.address;
    $('upi').value = data.upi;
    $('bw').value = data.bw_rate;
    $('color').value = data.color_rate;
    renderQR();
  }
  const ex = JSON.parse(localStorage.getItem('pd_extra_rates') || '{}');
  if (ex.bw2) $('bw2').value = ex.bw2;
  if (ex.a3) $('a3rate').value = ex.a3;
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
  localStorage.setItem('pd_extra_rates', JSON.stringify({
    bw2: $('bw2').value || 3,
    a3: $('a3rate').value || 15
  }));
  const { data, error } = await sb.from('shops').upsert(payload).select().single();
  if (error) return alert(error.message);
  shop = data;
  $('greetTitle').textContent = `Good day, ${data.name}!`;
  renderQR();
  alert('Settings save ho gayi!');
});

$('newqr').addEventListener('click', async () => {
  if (!shop) return;
  const { data, error } = await sb.from('shops').update({ slug: makeSlug() }).eq('id', user.id).select().single();
  if (!error) { shop = data; renderQR(); }
});

$('logoFile').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $('plogo').src = URL.createObjectURL(file);
  $('plogo').classList.remove('hide');
});

$('copyLink').addEventListener('click', () => {
  navigator.clipboard.writeText($('url').textContent);
  alert('Customer link copy ho gaya!');
});

$('copyWa').addEventListener('click', () => {
  const msg = `Namaste! ${shop?.name || 'Hamari dukaan'} par print bhejne ke liye is link par click karein:\n${$('url').textContent}`;
  navigator.clipboard.writeText(msg);
  alert('WhatsApp message copy ho gaya!');
});

$('posterTheme').addEventListener('change', applyPosterTheme);
$('inkSaver').addEventListener('change', applyPosterTheme);
$('pposter').addEventListener('click', () => window.print());
$('ref').addEventListener('click', () => loadOrders(false));

function applyPosterTheme() {
  const theme = $('posterTheme').value;
  const inkSaver = $('inkSaver').checked;
  const poster = $('poster');
  const pname = $('pname');
  const psub = $('psub');
  const prates = $('prates');

  psub.textContent = $('servicesLine').value || 'Scan karein, file bhejein, print lein';
  prates.innerHTML = '';
  poster.style.background = '';
  poster.style.color = '';
  pname.style.color = '';
  psub.style.color = '';
  poster.style.maxWidth = '';
  poster.style.margin = '';
  poster.style.border = '';

  if (inkSaver) {
    poster.style.background = '#fff';
    poster.style.color = '#000';
    pname.style.color = '#000';
    psub.style.color = '#333';
    poster.style.border = '2px solid #000';
    return;
  }

  const themes = {
    midnight: ['linear-gradient(135deg,#020617,#312e81)', '#fff', '#38bdf8', '#cbd5e1'],
    ticket: ['linear-gradient(135deg,#111827,#374151)', '#fff', '#f97316', '#e5e7eb'],
    digital: ['linear-gradient(135deg,#0f172a,#1d4ed8)', '#fff', '#fff', '#bfdbfe'],
    studio: ['linear-gradient(135deg,#064e3b,#047857)', '#fff', '#6ee7b7', '#d1fae5'],
    phone: ['linear-gradient(135deg,#7c2d12,#ea580c)', '#fff', '#fff', '#ffedd5'],
    campus: ['linear-gradient(135deg,#1e3a8a,#4f46e5)', '#fff', '#fde047', '#e0e7ff']
  };

  if (themes[theme]) {
    const [bg, col, hCol, subCol] = themes[theme];
    poster.style.background = bg;
    poster.style.color = col;
    pname.style.color = hCol;
    psub.style.color = subCol;
  } else if (theme === 'mini') {
    poster.style.maxWidth = '290px';
    poster.style.margin = '0 auto';
  } else if (theme === 'ratelist') {
    prates.innerHTML = `<b>Rates:</b> B&amp;W ₹${$('bw').value} | Double ₹${$('bw2').value} | Colour ₹${$('color').value} | A3 ₹${$('a3rate').value}`;
  }
}

function renderQR() {
  const baseUrl = location.href.replace(/shop\.html.*$/, 'index.html');
  const fullUrl = `${baseUrl}?s=${shop.slug}`;
  $('pname').textContent = shop.name;
  $('url').textContent = fullUrl;
  $('qr').innerHTML = '';
  new QRCode($('qr'), { text: fullUrl, width: 190, height: 190 });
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
  const readyOrders = allOrders.filter(o => o.status === 'ready');
  const pendAmt = activeOrders.reduce((s, o) => s + (Number(o.amount) || 0), 0);

  const now = new Date();
  const todayStr = now.toDateString();
  const yestDate = new Date(now);
  yestDate.setDate(now.getDate() - 1);
  const yestStr = yestDate.toDateString();

  const valid = allOrders.filter(o => o.status !== 'cancelled');
  const todayEarn = valid.filter(o => new Date(o.created_at).toDateString() === todayStr).reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const yestEarn = valid.filter(o => new Date(o.created_at).toDateString() === yestStr).reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const monthEarn = valid.filter(o => {
    const d = new Date(o.created_at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, o) => s + (Number(o.amount) || 0), 0);

  $('statNew').textContent = activeOrders.length;
  $('statReady').textContent = readyOrders.length;
  $('statPend').textContent = `₹${pendAmt}`;
  $('statEarn').textContent = `₹${todayEarn}`;
  $('statYest').textContent = `₹${yestEarn}`;
  $('statMonth').textContent = `₹${monthEarn}`;

  if (!firstLoad && activeOrders.length > lastOrderCount) playBeep(880, 'sndNew');
  lastOrderCount = activeOrders.length;
  renderOrders();
}

window.renderOrders = () => {
  const q = ($('searchOrder')?.value || '').toLowerCase().trim();
  const list = allOrders.filter(o => {
    const st = o.status || 'new';
    const matchFilter = currentFilter === 'all' || st === currentFilter;
    const matchSearch = !q || (o.print_id || '').toLowerCase().includes(q) || (o.customer_name || '').toLowerCase().includes(q);
    return matchFilter && matchSearch;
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
      <div class="card" style="border-left:4px solid ${st === 'done' ? '#10b981' : st === 'ready' ? '#3b82f6' : st === 'cancelled' ? '#ef4444' : 'var(--a)'}">
        <b>ID: ${o.print_id}</b> — ${o.customer_name} (₹${o.amount}) <small>[${st.toUpperCase()}]</small><br>
        <small>${o.copies} copy | ${(o.mode || 'bw').toUpperCase()} | ${o.paper || 'A4'} | ${o.sides || 1} side ${o.page_range ? '| Pages: ' + o.page_range : ''}</small><br>
        ${o.note ? `<small>Note: ${o.note}</small><br>` : ''}
        <div style="margin:6px 0">${fileLinks}</div>
        ${st === 'new' ? `<button class="alt" onclick="markReady('${o.id}')">Mark Ready</button>` : ''}
        ${st !== 'done' && st !== 'cancelled' ? `<button onclick="markDone('${o.id}')">Print Done &amp; Delete Files</button>` : ''}
      </div>`;
  }).join('');
};

window.markReady = async (orderId) => {
  await sb.from('orders').update({ status: 'ready' }).eq('id', orderId);
  playBeep(660, 'sndStart');
  loadOrders(true);
};

window.markDone = async (orderId) => {
  const { data: ord } = await sb.from('orders').select('files').eq('id', orderId).single();
  if (ord && ord.files) {
    const paths = ord.files.map(f => f.path).filter(Boolean);
    if (paths.length) await sb.storage.from('prints').remove(paths);
  }
  await sb.from('orders').update({ status: 'done', files: [] }).eq('id', orderId);
  playBeep(1040, 'sndDone');
  loadOrders(true);
};

checkAuth();
