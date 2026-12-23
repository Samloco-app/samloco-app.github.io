(function(){
  let swReg = null;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then(r => { swReg = r; }).catch(() => {});
  }

  // Add visible gold bell button in header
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
      const opts = { body, icon: "IMG_9022.jpeg", badge: "IMG_9022.jpeg", tag: "sl-vip", renotify: true, vibrate: [200, 100, 200] };
      if (swReg && swReg.showNotification) swReg.showNotification(title, opts).catch(() => {});
      else try { new Notification(title, opts); } catch (e) {}
    }
  }

  // Listen to the exact same ntfy topic safely in parallel without touching ws.onmessage
  const seenPush = new Set();
  function startPushListener() {
    if (typeof HOST === "undefined" || typeof ROOM === "undefined" || typeof UID === "undefined") return;
    const tp = "sl_vip_" + ROOM.toLowerCase().replace(/[^a-z0-9]/g, "");
    const pws = new WebSocket("wss://" + HOST + "/" + tp + "/ws?since=10s");
    pws.onmessage = e => {
      try {
        const m = JSON.parse(e.data);
        if (m.event !== "message" || !m.message) return;
        const d = JSON.parse(m.message);
        if (!d || !d.id || seenPush.has(d.id) || d.u === UID) return;
        seenPush.add(d.id);

        if (d.t === "msg" || d.t === "aud") {
          if (typeof owner !== "undefined" && owner && d.cid && typeof activeCust !== "undefined") {
            if (!activeCust) { activeCust = d.cid; if (typeof renderCustBar === "function") renderCustBar(); if (typeof loadHist === "function") loadHist(); }
          }
          const who = (typeof owner !== "undefined" && owner) ? (custMap[d.cid]?.name || "VIP Guest") : (ROOM + " VIP");
          firePush("SAMLOCO VIP • " + who, d.t === "aud" ? "🎤 Voice message" : d.x);
        } else if (d.t === "story" && typeof owner !== "undefined" && !owner) {
          firePush("SAMLOCO VIP • " + ROOM, "📸 " + (d.cap || "New VIP Story posted!"));
        } else if (d.t === "rtc" && d.k === "off") {
          const who = (typeof owner !== "undefined" && owner) ? (custMap[d.cid]?.name || "VIP Guest") : (ROOM + " VIP");
          firePush("SAMLOCO VIP • Incoming Call", who + " is calling...");
        }
      } catch (err) {}
    };
    pws.onclose = () => setTimeout(startPushListener, 3000);
  }
  setTimeout(startPushListener, 1500);
})();
