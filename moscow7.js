document.getElementById('ibar').innerHTML = '<input id="inp" placeholder="Write a message..." onkeydown="if(event.key===\'Enter\')sendMsg()"><button class="bsn" onclick="sendMsg()">➤</button>';

const modal = document.createElement('div');
modal.id = 'profModal';
modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:99;align-items:center;justify-content:center;padding:20px';
modal.document.getElementById('ibar').innerHTML = `
  <input id="inp" placeholder="Write a message..." onkeydown="if(event.key==='Enter')sendMsg()">
  <button class="bsn" onclick="sendMsg()">➤</button>
`;

const modal = document.createElement('div');
modal.id = 'profModal';
modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:99;align-items:center;justify-content:center;padding:20px;';
modal.innerHTML = '<div style="background:#141416;border:1px solid rgba(234,179,46,.45);border-radius:20px;padding:22px;width:100%;max-width:340px;text-align:center;color:#f4f4f5"><div style="width:60px;height:60px;border-radius:50%;background:#eab32e;color:#000;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center;margin:0 auto 10px">SL</div><h2 style="color:#eab32e;font-size:18px;font-weight:800">SAMLOCO VIP +</h2><p style="font-size:12px;color:#9ca3af;margin:4px 0 16px">...
document.getElementById('ibar').innerHTML = `
  <input id="inp" placeholder="Write a message..." onkeydown="if(event.key==='Enter')sendMsg()">
  <button class="bsn" onclick="sendMsg()">➤</button>
`;
 = '<div style="background:#141416;border:1px solid rgba(234,179,46,.45);border-radius:20px;padding:22px;width:100%;max-width:340px;text-align:center;color:#f4f4f5"><div style="width:60px;height:60px;border-radius:50%;background:#eab32e;color:#000;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center;margin:0 auto 10px">SL</div><h2 style="color:#eab32e;font-size:18px;font-weight:800">SAMLOCO VIP ✦</h2><p style="font-size:12px;color:#9ca3af;margin:4px 0 16px">Moscow Luxury Counter Pass • Verified Partner</p><button onclick="quickAction(\'⚡ Sent 300 ₽ Tip via СБП!\')" style="width:100%;background:#eab32e;color:#000;border:none;border-radius:12px;padding:12px;font-weight:800;font-size:14px;margin-bottom:8px;cursor:pointer">⚡ Leave Tip via СБП</button><button onclick="quickAction(\'📅 Requested Next Visit Booking\')" style="width:100%;background:#1c1c1f;color:#f4f4f5;border:1px solid rgba(234,179,46,.45);border-radius:12px;padding:12px;font-weight:700;font-size:14px;margin-bottom:12px;cursor:pointer">📅 Book Next Visit</button><button onclick="document.getElementById(\'profModal\').style.display=\'none\'" style="background:none;border:none;color:#9ca3af;font-size:13px;text-decoration:underline;cursor:pointer">Close</button></div>';
document.body.appendChild(modal);

const av = document.querySelector('.av');
if (av) { av.style.cursor = 'pointer'; av.onclick = () => { modal.style.display = 'flex'; }; }

const isOwner = new URLSearchParams(location.search).get('role') === 'owner';
const ROOM = 'samloco_vip_moscow_2026_live';
const myRole = isOwner ? 'owner' : 'guest';
const cid = 'sl_' + myRole + '_' + Math.random().toString(16).slice(2, 8);
let ws = null, ok = false, pc = null, stream = null, pingTimer = null, helloTimer = null, queue = [], relayIdx = 0;
let stamps = parseInt(localStorage.getItem('sl_stamps') || '0', 10);

document.getElementById('rl').textContent = isOwner ? 'Mode: Shop Owner (Counter Desk)' : 'Mode: Customer (No Phone Number)';
if (isOwner) {
  document.getElementById('oc').classList.add('on');
  document.querySelectorAll('.sp').forEach(el => {
    el.style.cursor = 'pointer';
    el.onclick = () => plusStamp();
  });
}

function flipRole() { location.href = isOwner ? location.pathname : location.pathname + '?role=owner'; }
function setSt(good, t) { document.getElementById('dot').className = good ? 'dot ok' : 'dot'; document.getElementById('stx').textContent = t; }
function bubble(t, cls) { const c = document.getElementById('chat'), d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = t; c.appendChild(d); c.scrollTop = c.scrollHeight; }

function quickAction(label) {
  modal.style.display = 'none';
  bubble(label, 'sys');
  pub({ type: 'chat', text: label });
}

function drawStamps() {
  document.getElementById('cnt').textContent = stamps + ' / 5 Stamps';
  document.querySelectorAll('.sp').forEach(e => e.classList.toggle('on', Number(e.dataset.i) <= stamps));
  const s = document.getElementById('sub');
  if (stamps >= 5) { s.textContent = '🎉 REWARD UNLOCKED — Show at counter!'; s.classList.add('win'); }
  else { const r = 5 - stamps; s.textContent = 'Collect ' + r + ' more stamp' + (r === 1 ? '' : 's') + ' for your free VIP reward'; s.classList.remove('win'); }
}

function encS(s) { const b = new TextEncoder().encode(s); return new Uint8Array([b.length >> 8, b.length & 255, ...b]); }
function encL(n) { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return new Uint8Array(o); }
function cat(...a) { const r = new Uint8Array(a.reduce((x, y) => x + y.length, 0)); let o = 0; a.forEach(x => { r.set(x, o); o += x.length; }); return r; }
function pktConn(id) { const v = new Uint8Array([0,4,77,81,84,84,4,2,0,30]), p = encS(id); return cat(new Uint8Array([0x10]), encL(v.length + p.length), v, p); }
function pktSub(t) { const v = new Uint8Array([0,1]), p = cat(encS(t), new Uint8Array([0])); return cat(new Uint8Array([0x82]), encL(v.length + p.length), v, p); }
function pktPub(t, m) { const v = encS(t), p = new TextEncoder().encode(m); return cat(new Uint8Array([0x30]), encL(v.length + p.length), v, p); }

function pub(o) {
  o.from = cid;
  const raw = JSON.stringify(o);
  if (ws && ws.readyState === 1 && ok) {
    ws.send(pktPub(ROOM, raw));
    return true;
  }
  queue.push(raw);
  if (!ws || ws.readyState > 1) connect();
  return false;
}

async function onSignal(d) {
  if (!d || d.from === cid) return;
  if (d.type === 'hello') {
    setSt(true, 'Connected (2 Phones Live!)');
    if (isOwner) pub({ type: 'stamp', stamps, silent: true });
  } else if (d.type === 'chat') {
    setSt(true, 'Connected (2 Phones Live!)');
    bubble(d.text, 'them');
  } else if (d.type === 'stamp') {
    setSt(true, 'Connected (2 Phones Live!)');
    stamps = d.stamps; localStorage.setItem('sl_stamps', stamps); drawStamps();
    if (!d.silent) bubble(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward Unlocked!' : '✦ +1 VIP Stamp Added (' + stamps + '/5)', 'sys');
  } else if (d.type === 'offer') {
    await onOffer(d);
  } else if (d.type === 'answer' && pc) {
    await pc.setRemoteDescription(new RTCSessionDescription(d.sdp));
  } else if (d.type === 'ice' && pc) {
    await pc.addIceCandidate(new RTCIceCandidate(d.cand));
  } else if (d.type === 'hangup') {
    hangup(true);
  }
}

function sendMsg() {
  const i = document.getElementById('inp'), t = i.value.trim();
  if (!t) return;
  bubble(t, 'me'); i.value = '';
  pub({ type: 'chat', text: t });
}

function plusStamp() {
  stamps = stamps < 5 ? stamps + 1 : 1;
  localStorage.setItem('sl_stamps', stamps); drawStamps();
  bubble(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward Unlocked!' : '✦ +1 VIP Stamp Added (' + stamps + '/5)', 'sys');
  pub({ type: 'stamp', stamps, silent: false });
}

function zeroStamp() {
  stamps = 0; localStorage.setItem('sl_stamps', 0); drawStamps();
  bubble('Loyalty card reset to 0/5', 'sys');
  pub({ type: 'stamp', stamps: 0, silent: true });
}

function connect() {
  if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
  const relays = [
    ['wss', '://broker.emqx.io:8084/mqtt'].join(''),
    ['wss', '://test.mosquitto.org:8081/mqtt'].join(''),
    ['wss', '://mqtt.eclipseprojects.io/mqtt'].join('')
  ];
  const n = (relayIdx % relays.length) + 1;
  const host = relays[relayIdx % relays.length];
  relayIdx++;
  setSt(false, 'Connecting (' + n + '/3)...');
  ws = new WebSocket(host, 'mqtt');
  ws.binaryType = 'arraybuffer';
  const bootTimer = setTimeout(() => { if (!ok && ws) ws.close(); }, 3500);
  ws.onopen = () => ws.send(pktConn(cid));
  ws.onmessage = async ev => {
    const rawStr = new TextDecoder().decode(new Uint8Array(ev.data));
    const b = new Uint8Array(ev.data), tp = b[0] >> 4;
    if (tp === 2) {
      clearTimeout(bootTimer);
      ok = true;
      setSt(true, 'Live (Waiting 2nd Phone)');
      ws.send(pktSub(ROOM));
      pub({ type: 'hello', stamps });
      while (queue.length) ws.send(pktPub(ROOM, queue.shift()));
      clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (ws && ws.readyState === 1) ws.send(new Uint8Array([0xC0, 0x00]));
      }, 12000);
      clearInterval(helloTimer);
      helloTimer = setInterval(() => {
        if (ok) pub({ type: 'hello', stamps });
      }, 4000);
    } else {
      const start = rawStr.indexOf('{"');
      const end = rawStr.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try { await onSignal(JSON.parse(rawStr.slice(start, end + 1))); } catch (e) {}
      }
    }
  };
  ws.onclose = () => {
    clearTimeout(bootTimer);
    ok = false;
    clearInterval(pingTimer);
    clearInterval(helloTimer);
    setSt(false, 'Reconnecting...');
    setTimeout(connect, 1000);
  };
  ws.onerror = () => { clearTimeout(bootTimer); if (ws) ws.close(); };
}

function makePC(v) {
  pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun', ':https://google.com'].join('') }] });
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  pc.onicecandidate = e => { if (e.candidate) pub({ type: 'ice', cand: e.candidate }); };
  pc.ontrack = e => { document.getElementById(v ? 'rv' : 'ra').srcObject = e.streams[0]; };
}

async function startCall(v) {
  if (!ok) { bubble('Reconnecting relay — try again in 2s', 'sys'); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: v });
    if (v) { document.getElementById('lv').srcObject = stream; document.getElementById('vb').classList.add('on'); }
    makePC(v);
    const off = await pc.createOffer();
    await pc.setLocalDescription(off);
    pub({ type: 'offer', sdp: off, video: v });
    document.getElementById('cb').classList.add('on');
    document.getElementById('cst').textContent = v ? '📹 Calling Video...' : '🔊 Calling Voice...';
  } catch (e) { bubble('Allow mic/camera permission', 'sys'); }
}

async function onOffer(d) {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: !!d.video });
    if (d.video) { document.getElementById('lv').srcObject = stream; document.getElementById('vb').classList.add('on'); }
    makePC(!!d.video);
    await pc.setRemoteDescription(new RTCSessionDescription(d.sdp));
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    pub({ type: 'answer', sdp: ans });
    document.getElementById('cb').classList.add('on');
    document.getElementById('cst').textContent = d.video ? '📹 Live Video Call' : '🔊 Live Voice Call';
