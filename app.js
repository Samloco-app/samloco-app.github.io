document.body.innerHTML = `
  <div class="header">
    <div class="brand"><div class="avatar">SL</div><div class="brand-info"><h1>SAMLOCO<br>VIP</h1><div class="status"><span class="dot" id="statusDot"></span><span id="statusText">Booting...</span></div></div></div>
    <div class="call-actions"><button class="btn-call btn-voice" onclick="startCall(false)">📞 Voice</button><button class="btn-call btn-video" onclick="startCall(true)">📹 Video</button></div>
  </div>
  <div class="role-bar"><span id="roleLabel">Mode: Customer (No Phone Number)</span><button class="role-switch" onclick="toggleRole()">Switch Role</button></div>
  <div class="call-banner" id="callBanner"><span id="callStatus" style="font-size:13px;font-weight:700;color:var(--gold)">🔊 Live Call</span><button class="btn-end" onclick="endCall()">End</button></div>
  <div class="video-box" id="videoBox"><video id="remoteVideo" autoplay playsinline></video><video id="localVideo" autoplay muted playsinline></video></div>
  <audio id="remoteAudio" autoplay></audio>
  <div class="loyalty-wrapper"><div class="loyalty-card">
    <div class="loyalty-top"><span class="loyalty-title">✦ VIP LOYALTY PASS</span><span class="loyalty-count" id="stampCountText">0 / 5 Stamps</span></div>
    <div class="stamps-row"><div class="stamp" data-index="1">1</div><div class="stamp" data-index="2">2</div><div class="stamp" data-index="3">3</div><div class="stamp" data-index="4">4</div><div class="stamp" data-index="5">🎁</div></div>
    <div class="loyalty-sub" id="loyaltySubText">Collect 5 stamps for your free VIP reward</div>
    <div class="owner-controls" id="ownerControls"><button class="btn-stamp" onclick="addStamp()">+1 Stamp</button><button class="btn-reset" onclick="resetStamps()">Reset</button></div>
  </div></div>
  <div class="chat-area" id="chatArea"><div class="privacy-note">🔒 Direct business chat, voice &amp; video. Zero phone numbers shared.</div></div>
  <div class="input-bar"><input type="text" id="msgInput" placeholder="Write a message..." onkeydown="if(event.key==='Enter')sendMessage()" /><button class="btn-send" onclick="sendMessage()">➤</button></div>
`;

const isOwner = new URLSearchParams(location.search).get('role') === 'owner';
const OID = 'samloco-vip-owner-desk-2026', CID = 'samloco-vip-guest-desk-2026';
const myId = isOwner ? OID : CID, targetId = isOwner ? CID : OID;
let peer = null, conn = null, currentCall = null, localStream = null;
let stamps = parseInt(localStorage.getItem('samloco_stamps') || '0', 10);

document.getElementById('roleLabel').textContent = isOwner ? 'Mode: Shop Owner (Counter Desk)' : 'Mode: Customer (No Phone Number)';
if (isOwner) document.getElementById('ownerControls').classList.add('visible');

function toggleRole() { location.href = isOwner ? location.pathname : location.pathname + '?role=owner'; }
function setStatus(ok, t) { document.getElementById('statusDot').className = ok ? 'dot connected' : 'dot'; document.getElementById('statusText').textContent = t; }
function addBubble(t, cls) { const c = document.getElementById('chatArea'), d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = t; c.appendChild(d); c.scrollTop = c.scrollHeight; }

function sendMessage() {
  const i = document.getElementById('msgInput'), t = i.value.trim();
  if (!t) return;
  addBubble(t, 'me');
  i.value = '';
  if (conn && conn.open) conn.send({ type: 'chat', text: t });
  else addBubble('Saved locally — open 2nd phone to sync live', 'system');
}

function renderStamps() {
  document.getElementById('stampCountText').textContent = stamps + ' / 5 Stamps';
  document.querySelectorAll('.stamp').forEach(e => e.classList.toggle('active', Number(e.dataset.index) <= stamps));
  const s = document.getElementById('loyaltySubText');
  if (stamps >= 5) { s.textContent = '🎉 REWARD UNLOCKED — Show at counter!'; s.classList.add('reward-ready'); }
  else { const r = 5 - stamps; s.textContent = 'Collect ' + r + ' more stamp' + (r === 1 ? '' : 's') + ' for your free VIP reward'; s.classList.remove('reward-ready'); }
}

function addStamp() {
  stamps = stamps < 5 ? stamps + 1 : 1;
  localStorage.setItem('samloco_stamps', stamps);
  renderStamps();
  addBubble(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward Unlocked!' : '✦ +1 VIP Stamp Added (' + stamps + '/5)', 'system');
  if (conn && conn.open) conn.send({ type: 'stamp', stamps, silent: false });
}

function resetStamps() {
  stamps = 0; localStorage.setItem('samloco_stamps', 0); renderStamps();
  addBubble('Loyalty card reset to 0/5', 'system');
  if (conn && conn.open) conn.send({ type: 'stamp', stamps: 0, silent: true });
}

function bindConn(c) {
  conn = c; setStatus(true, 'Connected');
  conn.send(isOwner ? { type: 'stamp', stamps, silent: true } : { type: 'sync', stamps });
  conn.on('data', d => {
    if (d.type === 'chat') addBubble(d.text, 'them');
    if (d.type === 'stamp') { stamps = d.stamps; localStorage.setItem('samloco_stamps', stamps); renderStamps(); if (!d.silent) addBubble(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward Unlocked!' : '✦ +1 VIP Stamp Added (' + stamps + '/5)', 'system'); }
    if (d.type === 'sync' && isOwner) { stamps = d.stamps; renderStamps(); }
  });
  conn.on('close', () => { setStatus(false, 'Reconnecting...'); setTimeout(dialPeer, 2000); });
}

function dialPeer() { if (!peer || (conn && conn.open)) return; const c = peer.connect(targetId, { reliable: true }); c.on('open', () => bindConn(c)); }

function startPeer() {
  if (typeof Peer === 'undefined') { setStatus(false, 'Local Mode (CDN blocked)'); return; }
  peer = new Peer(myId);
  peer.on('open', () => { setStatus(false, 'Waiting for 2nd phone...'); dialPeer(); });
  peer.on('connection', bindConn);
  peer.on('call', async ic => {
    const v = ic.metadata && ic.metadata.video;
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: !!v });
      if (v) { document.getElementById('localVideo').srcObject = localStream; document.getElementById('videoBox').classList.add('active'); }
      ic.answer(localStream); bindCall(ic, !!v);
    } catch (e) { addBubble('Allow mic/camera permission', 'system'); }
  });
  peer.on('error', e => { if (e.type === 'peer-unavailable') setTimeout(dialPeer, 2500); });
}

async function startCall(v) {
  if (!conn || !conn.open) { addBubble('Open 2nd phone first to call', 'system'); return; }
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: v });
    if (v) { document.getElementById('localVideo').srcObject = localStream; document.getElementById('videoBox').classList.add('active'); }
    const c = peer.call(targetId, localStream, { metadata: { video: v } });
    bindCall(c, v);
  } catch (e) { addBubble('Allow mic/camera permission', 'system'); }
}

function bindCall(c, v) {
  currentCall = c; document.getElementById('callBanner').classList.add('active');
  document.getElementById('callStatus').textContent = v ? '📹 Live Video Call' : '🔊 Live Voice Call';
  c.on('stream', rs => { document.getElementById(v ? 'remoteVideo' : 'remoteAudio').srcObject = rs; });
  c.on('close', endCall);
}

function endCall() {
  if (currentCall) { currentCall.close(); currentCall = null; }
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  document.getElementById('callBanner').classList.remove('active');
  document.getElementById('videoBox').classList.remove('active');
}

renderStamps();
const s = document.createElement('script');
s.src = 'https://jsdelivr.net' + '/npm/peerjs@1.5.4/dist/peerjs.min.js';
s.onload = startPeer;
s.onerror = () => setStatus(false, 'Local Mode (CDN blocked)');
document.head.appendChild(s);
