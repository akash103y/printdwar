// customer.js
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shopSlug = params.get('s');

let currentShop = null;
let activeOrderId = null;

async function init() {
  if (!shopSlug) return;
  const { data: shop, error } = await sb.from('shops').select('*').eq('slug', shopSlug).single();
  if (error || !shop) {
    $('home').innerHTML = '<h2>Dukaan nahi mili</h2><p>QR code invalid hai ya badal diya gaya hai.</p>';
    return;
  }
  currentShop = shop;
  $('home').classList.add('hide');
  $('order').classList.remove('hide');
  $('sname').textContent = shop.name;
  $('saddr').textContent = shop.address || '';
  $('rates').textContent = `B&W: ₹${shop.bw_rate}/page | Colour: ₹${shop.color_rate}/page`;
  calcEst();
}

function calcEst() {
  if (!currentShop) return;
  const copies = parseInt($('copies').value) || 1;
  const pages = parseInt($('pages').value) || 1;
  const rate = $('mode').value === 'color' ? currentShop.color_rate : currentShop.bw_rate;
  const total = copies * pages * rate;
  $('est').textContent = `Anumaanit rakam: ₹${total}`;
  return total;
}

['copies', 'pages', 'mode'].forEach(id => $(id).addEventListener('input', calcEst));

$('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('send');
  btn.disabled = true;
  btn.textContent = 'Upload ho raha hai...';

  try {
    const fileInput = $('files').files;
    const camInput = $('cam').files;
    const allFiles = [...fileInput, ...camInput];

    if (!allFiles.length) throw new Error('Kam se kam 1 file ya photo chunein.');
    if (allFiles.length > 10) throw new Error('Maximum 10 files allow hain.');

    let totalSize = 0;
    for (const f of allFiles) {
      if (f.size > 5 * 1024 * 1024) throw new Error(`${f.name} 5 MB se badi hai.`);
      totalSize += f.size;
    }
    if (totalSize > 12 * 1024 * 1024) throw new Error('Total file size 12 MB se zyada nahi hona chahiye.');

    const uploaded = [];
    for (const f of allFiles) {
      const path = `${currentShop.id}/${Date.now()}_${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: upErr } = await sb.storage.from('prints').upload(path, f);
      if (upErr) throw upErr;
      const { data: pub } = sb.storage.from('prints').getPublicUrl(path);
      uploaded.push({ name: f.name, path, url: pub.publicUrl, type: f.type, size: f.size });
    }

    const printId = Math.floor(1000 + Math.random() * 9000).toString();
    const keepMins = parseInt($('keep').value) || 30;
    const expiresAt = new Date(Date.now() + keepMins * 60000).toISOString();
    const amount = calcEst();

    const { data: ord, error: oErr } = await sb.from('orders').insert({
      shop_id: currentShop.id,
      print_id: printId,
      customer_name: $('cust').value.trim(),
      files: uploaded,
      copies: parseInt($('copies').value) || 1,
      mode: $('mode').value,
      paper: $('paper').value,
      sides: parseInt($('sides').value) || 1,
      page_range: $('range').value.trim(),
      pages: parseInt($('pages').value) || 1,
      note: $('note').value.trim(),
      amount,
      expires_at: expiresAt
    }).select().single();

    if (oErr) throw oErr;

    activeOrderId = ord.id;
    $('f').classList.add('hide');
    $('done').classList.remove('hide');
    $('pid').textContent = printId;

    if (currentShop.upi) {
      const upiUrl = `upi://pay?pa=${encodeURIComponent(currentShop.upi)}&pn=${encodeURIComponent(currentShop.name)}&am=${amount}&cu=INR&tn=Print-${printId}`;
      $('pay').innerHTML = `<p><b>UPI se ₹${amount} bharein:</b></p><div id="uqr" style="display:inline-block"></div><p><a class="btn" href="${upiUrl}">UPI App kholein</a></p>`;
      new QRCode($('uqr'), { text: upiUrl, width: 140, height: 140 });
    }
  } catch (err) {
    alert(err.message || 'Upload fail ho gaya.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Bhejein';
  }
});

$('cancel').addEventListener('click', async () => {
  if (!activeOrderId) return;
  await sb.from('orders').update({ status: 'cancelled' }).eq('id', activeOrderId);
  $('st').textContent = 'cancelled';
  $('cancel').disabled = true;
});

init();
