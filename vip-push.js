(function(){
  const SB_URL = "https:// jlnynpdhgzynwqyxbmmu.supabase.co";
  const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpsbnlucGRoZ3p5bndxeXhibW11Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNDgyNzIsImV4cCI6MjExMTcyNDI3Mn0.FYVKjVFqmz6d13Po_AWstV2W5FvndfO5lSs5lRAxJnU";

  let swReg = null;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then(r => { swReg = r; }).catch(() => {});
  }

  // Visible gold bell button
  const bar = document.querySelector(".hd > div:last-child");
  if (bar && !document.getElementById("bellBtn")) {
    const b = document.createElement("button");
    b.id = "bellBtn";
    b.className = "pill";
    b.style.cssText = "background:#1c1c21;color:var(--g)";
    b.textContent = "🔔";
    b.onclick = () => enableAlerts(true);
    bar.insertBefore(b, bar.firstChild);
  }

  function enableAlerts(manual) {
    if (typeof chime === "function") chime();
    if ("Notification" in window) {
      Notification.requestPermission().then(p => {
        if (p === "granted" && manual && typeof sys === "function") sys("🔔 Lock-screen & sound alerts enabled!");
        else if (p === "denied" && manual) alert("Enable Notifications in browser Site Settings.");
      }).catch(() => {});
    }
  }

  document.addEventListener("pointerdown", function _n() {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    document.removeEventListener("pointerdown", _n);
  }, { passive: true });

  function firePush(title, body) {
    if (typeof chime === "function") chime();
    if ("Notification" in window && Notification.permission === "granted") {
      const opts = { body, icon: "IMG_9022.jpeg", badge: "IMG_9022.jpeg", tag: "sl-vip", renotify: true, vibrate: Array.of(200, 100, 200) };
      if (swReg && swReg.showNotification) swReg.showNotification(title, opts).catch(() => {});
      else try { new Notification(title, opts); } catch (e) {}
    }
  }

  // Direct Supabase Realtime Broadcast WebSocket (Works in Russia without VPN, zero SQL needed)
  let sbWs = null, sbHb = null, sbRef = 1;
  function connectSupabase() {
    if (typeof ROOM === "undefined" || typeof UID === "undefined") return;
    const topic = "realtime:sl_vip_" + ROOM.toLowerCase().replace(/[^a-z0-9]/g, "");
    const wsUrl = SB_URL.replace("https://", "wss://") + "/realtime/v1/websocket?apikey=" + SB_KEY + "&vsn=1.0.0";
    try {
      sbWs = new WebSocket(wsUrl);
      sbWs.onopen = () => {
        sbWs.send(JSON.stringify({
          topic: topic,
          event: "phx_join",
          payload: { config: { broadcast: { self: false, ack: false } } },
          ref: String(sbRef++)
        }));
        if (typeof setLive === "function") setLive(true);
        if (sbHb) clearInterval(sbHb);
        sbHb = setInterval(() => {
          if (sbWs && sbWs.readyState === 1) {
            sbWs.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(sbRef++) }));
          }
        }, 25000);
        setTimeout(() => {
          sbPub({ t: "hi", cid: UID, name: "Guest " + UID.slice(-4) });
        }, 400);
      };
      sbWs.onmessage = ev => {
        try {
          const pkt = JSON.parse(ev.data);
          if (pkt.event === "broadcast" && pkt.payload && pkt.payload.payload) {
            handleSbMessage(pkt.payload.payload);
          }
        } catch (e) {}
      };
      sbWs.onclose = () => {
        if (sbHb) clearInterval(sbHb);
        setTimeout(connectSupabase, 3000);
      };
    } catch (e) {}
  }

  function sbPub(obj) {
    if (!obj || typeof UID === "undefined" || typeof ROOM === "undefined") return;
    if (!obj.id) obj.id = Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    if (!obj.u) obj.u = UID;
    const topic = "realtime:sl_vip_" + ROOM.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (sbWs && sbWs.readyState === 1) {
      sbWs.send(JSON.stringify({
        topic: topic,
        event: "broadcast",
        payload: { type: "broadcast", event: "vip", payload: obj },
        ref: String(sbRef++)
      }));
    }
  }

  if (typeof pub === "function") {
    const _origPub = pub;
    window.pub = function(obj) {
      _origPub(obj);
      sbPub(obj);
    };
  }

  const seenPush = new Set();
  function handleSbMessage(d) {
    if (!d || !d.id || seenPush.has(d.id) || d.u === UID) return;
    seenPush.add(d.id);

    // Register & auto-open customer thread on Shop Owner phone
    if (typeof owner !== "undefined" && owner && d.cid && typeof custMap !== "undefined") {
      if (!custMap.hasOwnProperty(d.cid)) custMap[d.cid] = { name: d.name || ("Guest " + d.cid.slice(-4)), ts: Date.now() };
      else custMap[d.cid].ts = Date.now();
      localStorage.setItem("sl_cmap_" + ROOM, JSON.stringify(custMap));
      if (!activeCust || d.t === "msg" || d.t === "aud") activeCust = d.cid;
      if (typeof renderCustBar === "function") renderCustBar();
    }

    if (d.t === "msg" || d.t === "aud") {
      if (typeof addMsg === "function" && (!owner || d.cid === activeCust)) {
        addMsg(d.x, false, d.id, d.t === "aud" ? d.x : null);
      }
      const who = (typeof owner !== "undefined" && owner) ? (custMap[d.cid]?.name || "VIP Guest") : (ROOM + " VIP");
      firePush("SAMLOCO VIP • " + who, d.t === "aud" ? "🎤 Voice message" : d.x);
    } else if (d.t === "story" && typeof owner !== "undefined" && !owner) {
      firePush("SAMLOCO VIP • " + ROOM, "📸 " + (d.cap || "New VIP Story posted!"));
    } else if (d.t === "rtc" && d.k === "off") {
      const who = (typeof owner !== "undefined" && owner) ? (custMap[d.cid]?.name || "VIP Guest") : (ROOM + " VIP");
      firePush("SAMLOCO VIP • Incoming Call", who + " is calling...");
    }
  }

  setTimeout(connectSupabase, 600);
})();
