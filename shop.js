// shop.js
const $ = id => document.getElementById(id);
let user = null;
let shop = null;

function makeSlug() {
  return Math.random().toString(36).substring(2, 8);
}

async function checkAuth() {
  const { data } = await sb.auth.getUser();
  user = data.user;
  if (user) {
    $('auth').classList.add('hide');
    $('app').classList.remove('hide');
    await loadShop();
    await cleanupExpiredFiles();
    await loadOrders();
    setInterval(async () => {
      await cleanupExpiredFiles();
      await loadOrders();
    }, 15000);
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
  alert('Jaankari save ho gayi!');
});

$('newqr').addEventListener('click', async () => {
  if (!shop) return;
  const { data, error } = await sb.from('shops').update({ slug: makeSlug() }).eq('id', user.id).select().single();
  if (!error) {
    shop = data;
    renderQR();
  }
});

$('pposter').addEventListener('click', () => window.print());
$('ref').addEventListener('click', () => loadOrders());

function renderQR() {
  const baseUrl = location.href.replace(/shop\.html.*$/, 'index.html');
  const fullUrl = `${baseUrl}?s=${shop.slug}`;
  $('pname').textContent = shop.name;
  $('url').textContent = fullUrl;
  $('qr').innerHTML = '';
  new QRCode($('qr'), { text: fullUrl, width: 200, height: 200 });
}

// 1 GB Storage bachane ke liye expired ya cancelled files delete karein
async function cleanupExpiredFiles() {
  const now = new Date().toISOString();
  const { data: oldOrders } = await sb.from('orders')
    .select('id, files, status, expires_at')
    .eq('shop_id', user.id)
    .or(`expires_at.lt.${now},status.eq.done,status.eq.cancelled`);

  if (!oldOrders || !oldOrders.length) return;

  for (const ord of oldOrders) {
    if (ord.files && ord.files.length) {
      const paths = ord.files.map(f => f.path).filter(Boolean);
      if (paths.length) await sb.storage.from('prints').remove(paths);
    }
    await sb.from('orders').delete().eq('id', ord.id);
  }
}

async function loadOrders() {
  const { data: orders } = await sb.from('orders')
    .select('*')
    .eq('shop_id', user.id)
    .order('created_at', { ascending: false });

  const box = $('orders');
  if (!orders || !orders.length) {
    $('sum').textContent = 'Koi active order nahi hai.';
    box.innerHTML = '';
    return;
  }

  $('sum').textContent = `Kul active orders: ${orders.length}`;
  box.innerHTML = orders.map(o => {
    const fileLinks = (o.files || []).map(f =>
      `<a class="btn alt" href="${f.url}" target="_blank">${f.name}</a>`
    ).join(' ');
    return `
      <div class="card" style="border-left:4px solid var(--a)">
        <b>ID: ${o.print_id}</b> — ${o.customer_name} (₹${o.amount})<br>
        <small>${o.copies} copy | ${o.mode.toUpperCase()} | ${o.paper} | ${o.sides} side ${o.page_range ? '| Pages: ' + o.page_range : ''}</small><br>
        ${o.note ? `<small>Note: ${o.note}</small><br>` : ''}
        <div style="margin:6px 0">${fileLinks}</div>
        <button onclick="markDone('${o.id}')">Print Done &amp; Delete Files</button>
      </div>`;
  }).join('');
}

window.markDone = async (orderId) => {
  const { data: ord } = await sb.from('orders').select('files').eq('id', orderId).single();
  if (ord && ord.files) {
    const paths = ord.files.map(f => f.path).filter(Boolean);
    if (paths.length) await sb.storage.from('prints').remove(paths);
  }
  await sb.from('orders').delete().eq('id', orderId);
  loadOrders();
};

checkAuth();
