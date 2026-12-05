var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpsbnlucGRoZ3p5bndxeXhibW11Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNDgyNzIsImV4cCI6MjExMTcyNDI3Mn0.FYVKjVFqmz6d13Po_AWstV2W5FvndfO5lSs5lRAxJnU';
var isOwner = location.search.indexOf('role=owner') !== -1;
var cid = 'sl_' + Math.random().toString(16).slice(2, 8);
var stamps = parseInt(localStorage.getItem('sl_stamps') || '0', 10);
var ws = null, ok = false, ref = 1;

function st(g, t) {
  document.getElementById('dot').className = g ? 'dot ok' : 'dot';
  document.getElementById('stx').textContent = t;
}
function addMsg(t, c) {
  var box = document.getElementById('chat');
  var d = document.createElement('div');
  d.className = 'msg ' + c;
  d.textContent = t;
  box.appendChild(d);
  box.scrollTop = box.scrollHeight;
}
function draw() {
  document.getElementById('cnt').textContent = stamps + ' / 5 Stamps';
  document.querySelectorAll('.sp').forEach(function(el) {
    el.classList.toggle('on', stamps >= Number(el.getAttribute('data-i')));
  });
  document.getElementById('sub').textContent = stamps >= 5 ? '🎉 REWARD UNLOCKED — Show at counter!' : 'Collect ' + (5 - stamps) + ' more stamps for your free VIP reward';
}
function send(o) {
  o.from = cid;
  if (ws && ws.readyState === 1 && ok) {
    ws.send(JSON.stringify({ topic: 'realtime:samloco', event: 'broadcast', payload: { type: 'broadcast', event: 'm', payload: o }, ref: String(ref++) }));
  }
}
function onMsg(d) {
  if (!d || d.from === cid) return;
  st(true, 'Connected (2 Phones Live!)');
  if (d.t === 'hi' && isOwner) send({ t: 'st', v: stamps, s: 1 });
  if (d.t === 'txt') addMsg(d.v, 'them');
  if (d.t === 'st') {
    stamps = d.v;
    localStorage.setItem('sl_stamps', stamps);
    draw();
    if (!d.s) addMsg(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward!' : '✦ +1 VIP Stamp (' + stamps + '/5)', 'sys');
  }
}

document.getElementById('rl').textContent = isOwner ? 'Mode: Shop Owner (Counter)' : 'Mode: Customer (No Number)';
if (isOwner) document.getElementById('oc').classList.add('on');
document.getElementById('swBtn').onclick = function() { location.href = isOwner ? location.pathname : location.pathname + '?role=owner'; };
document.getElementById('sndBtn').onclick = function() {
  var i = document.getElementById('inp'), v = i.value.trim();
  if (!v) return;
  addMsg(v, 'me'); i.value = '';
  send({ t: 'txt', v: v });
};
document.getElementById('inp').onkeydown = function(e) { if (e.key === 'Enter') document.getElementById('sndBtn').click(); };
document.getElementById('addBtn').onclick = function() {
  stamps = stamps >= 5 ? 1 : stamps + 1;
  localStorage.setItem('sl_stamps', stamps); draw();
  addMsg(stamps >= 5 ? '🎉 5/5 Stamps! Free VIP Reward!' : '✦ +1 VIP Stamp (' + stamps + '/5)', 'sys');
  send({ t: 'st', v: stamps, s: 0 });
};
document.getElementById('rstBtn').onclick = function() {
  stamps = 0; localStorage.setItem('sl_stamps', 0); draw();
  addMsg('Card reset to 0/5', 'sys');
  send({ t: 'st', v: 0, s: 1 });
};
document.getElementById('vBtn').onclick = function() { addMsg('📞 Voice Call requested', 'sys'); send({ t: 'txt', v: '📞 Incoming VIP Voice Call' }); };
document.getElementById('vdBtn').onclick = function() { addMsg('📹 Video Call requested', 'sys'); send({ t: 'txt', v: '📹 Incoming VIP Video Call' }); };

draw();
st(false, 'Connecting...');
ws = new WebSocket('wss://jlnynpdhgzynwqyxbmmu.supabase.co/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0');
ws.onopen = function() {
  ws.send(JSON.stringify({ topic: 'realtime:samloco', event: 'phx_join', payload: { config: { broadcast: { self: false } } }, ref: '1' }));
  setInterval(function() { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: '0' })); }, 25000);
};
ws.onmessage = function(e) {
  var m = JSON.parse(e.data);
  if (m.event === 'phx_reply' && m.payload.status === 'ok') {
    ok = true;
    st(true, 'Live Ready — Waiting for 2nd Phone...');
    send({ t: 'hi' });
    setInterval(function() { send({ t: 'hi' }); }, 3000);
  }
  if (m.event === 'broadcast') onMsg(m.payload.payload);
};
ws.onerror = function() { st(false, 'WS Error — Check network'); };
ws.onclose = function() { st(false, 'Closed — Refreshing...'); };
