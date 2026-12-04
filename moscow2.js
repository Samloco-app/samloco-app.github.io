document.getElementById('ibar').innerHTML = '<input id="inp" placeholder="Write a message..." onkeydown="if(event.key===\'Enter\')sendMsg()"><button class="bsn" onclick="sendMsg()">➤</button>';
const isOwner = new URLSearchParams(location.search).get('role') === 'owner';
const ROOM = 'samloco/vip/moscow/desk2026';
const myRole = isOwner ? 'owner' : 'guest';
const cid = 'sl_' + myRole + '_' + Math.random().toString(16).slice(2, 8);
let ws = null, ok = false, pc = null, stream = null;
let stamps = parseInt(localStorage.getItem('sl_stamps') || '0', 10);

document.getElementById('rl').textContent = isOwner ? 'Mode: Shop Owner (Counter Desk)' : 'Mode: Customer (No Phone Number)';
if (isOwner) document.getElementById('oc').classList.add('on');

function flipRole() { location.href = isOwner ? location.pathname : location.pathname + '?role=owner'; }
function setSt(good, t) { document.getElementById('dot').className = good ? 'dot ok' : 'dot'; document.getElementById('stx').textContent = t; }
function bubble(t, cls) { const c = document.getElementById('chat'), d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = t; c.appendChild(d); c.scrollTop = c.scrollHeight; }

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
function pktConn(id) { const v = new Uint8Array([0,4,77,81,84,84,4,2,0,60]), p = encS(id); return cat(new Uint8Array([0x10]), encL(v.length + p.length), v, p); }
function pktSub(t) { const v = new Uint8Array([0,1]), p = cat(encS(t), new Uint8Array([0])); return cat(new Uint8Array([0x82]), encL(v.length + p.length), v, p); }
function pktPub(t, m) { const v = encS(t), p = new TextEncoder().encode(m); return cat(new Uint8Array([0x30]), encLen(v.length + p.length), v, p); }

function pub(o) { o.from = cid; if (ws && ws.readyState === 1) { ws.send(pktPub(ROOM, JSON.stringify(o))); return true; } return false; }

function sendMsg() {
  const i = document.getElementById('inp'), t = i.value.trim();
  if (!t) return;
  bubble(t, 'me'); i.value = '';
  if (!pub({ type: 'chat', text: t })) bubble('Saved locally — connecting relay...', 'sys');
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
  const relays = [
    ['wss', '://https://hivemq.com'].join(''),
    ['wss', '://test.mosquitto.org:8081/mqtt'].join(''),
    ['wss', '://broker.emqx.io:8084/mqtt'].join('')
  ];
  let idx = 0;
  function tryNext() {
    if (ok) return;
    const url = relays[idx % relays.length];
    idx++;
    setSt(false, 'Trying relay ' + ((idx - 1) % relays.length + 1) + '/3...');
    ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    const timer = setTimeout(() => { if (!ok && ws) ws.close(); }, 3500);
    ws.onopen = () => ws.send(pktConn(cid));
    ws.onmessage = async ev => {
      const b = new Uint8Array(ev.data), tp = b[0] >> 4;
      if (tp === 2) {
        clearTimeout(timer);
        ok = true;
        setSt(true, 'Connected (Live)');
        ws.send(pktSub(ROOM));
        pub({ type: 'hello', stamps });
      } else if (tp === 3) {
        let p = 1, m = 1, r = 0, x;
        do { x = b[p++]; r += (x & 127) * m; m *= 128; } while (x & 128);
        const tl = (b[p] << 8) | b[p + 1];
        const txt = new TextDecoder().decode(b.slice(p + 2 + tl));
        try {
          const d = JSON.parse(txt);
          if (d.from === cid) return;
          if (d.type === 'hello') { setSt(true, 'Connected (2 Phones)'); if (isOwner) pub({ type: 'stamp', stamps, silent: true }); }
          else if (d.type === 'chat') bubble(d.text, 'them');
          else if (d.type === 'stamp') {
            stamps = d.stamps; localStorage.setItem('sl_stamps', stamps); drawStamps();
            if (!d.silent) bubble(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward Unlocked!' : '✦ +1 VIP Stamp Added (' + stamps + '/5)', 'sys');
          }
          else if (d.type === 'offer') await onOffer(d);
          else if (d.type === 'answer' && pc) await pc.setRemoteDescription(new RTCSessionDescription(d.sdp));
          else if (d.type === 'ice' && pc) await pc.addIceCandidate(new RTCIceCandidate(d.cand));
          else if (d.type === 'hangup') hangup(true);
        } catch (e) {}
      }
    };
    ws.onclose = () => {
      clearTimeout(timer);
      if (ok) { ok = false; setSt(false, 'Reconnecting...'); }
      setTimeout(tryNext, 800);
    };
    ws.onerror = () => { clearTimeout(timer); };
  }
  tryNext();
}

function makePC(v) {
  pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun', ':https://google.com'].join('') }] });
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  pc.onicecandidate = e => { if (e.candidate) pub({ type: 'ice', cand: e.candidate }); };
  pc.ontrack = e => { document.getElementById(v ? 'rv' : 'ra').srcObject = e.streams[0]; };
}

async function startCall(v) {
  if (!ok) { bubble('Wait for relay to turn green first', 'sys'); return; }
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
  } catch (e) { bubble('Allow mic/camera to answer', 'sys'); }
}

function hangup(rem) {
  if (!rem) pub({ type: 'hangup' });
  if (pc) { pc.close(); pc = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  document.getElementById('cb').classList.remove('on');
  document.getElementById('vb').classList.remove('on');
}

drawStamps();
connect();
