(function(){
  let swReg = null;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then(r => { swReg = r; }).catch(() => {});
  }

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

  const mqSockets = Array.of();
  function utf8(s) {
    const b = new TextEncoder().encode(s);
    return Array.of(b.length >> 8, b.length & 255, ...b);
  }
  function remLen(n) {
    const out = Array.of();
    do {
      let d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 128;
      out.push(d);
    } while (n > 0);
    return out;
  }

  function connectBackup() {
    if (typeof ROOM === "undefined" || typeof UID === "undefined") return;
    const topic = "samloco/vip/" + ROOM.toLowerCase().replace(/[^a-z0-9]/g, "");
    const u1 = "wss://" + Array.of("broker", "emqx", "io").join(".") + ":8084/mqtt";
    const u2 = "wss://" + Array.of("broker", "hivemq", "com").join(".") + ":8884/mqtt";
    Array.of(u1, u2).forEach(url => {
      try {
        const ws = new WebSocket(url, "mqtt");
        ws.binaryType = "arraybuffer";
        ws.onopen = () => {
          const cid = "sl_" + UID + "_" + Math.random().toString(36).slice(2, 6);
          const vh = Array.of(0, 4, 77, 81, 84, 84, 4, 2, 0, 60);
          const pl = utf8(cid);
          ws.send(new Uint8Array(Array.of(0x10, ...remLen(vh.length + pl.length), ...vh, ...pl)));
          setTimeout(() => {
            if (ws.readyState !== 1) return;
            const subPl = Array.of(0, 1, ...utf8(topic), 0);
            ws.send(new Uint8Array(Array.of(0x82, ...remLen(subPl.length), ...subPl)));
            if (typeof setLive === "function") setLive(true);
            mqPub({ t: "hi", cid: UID, name: "Guest " + UID.slice(-4) });
          }, 300);
          setInterval(() => {
            if (ws.readyState === 1) ws.send(new Uint8Array(Array.of(0xC0, 0)));
          }, 25000);
        };
        ws.onmessage = ev => {
          const buf = new Uint8Array(ev.data);
          if ((buf.at(0) & 0xF0) !== 0x30) return;
          let i = 1, mult = 1, len = 0, b;
          do {
            b = buf.at(i++);
            len += (b & 127) * mult;
            mult *= 128;
          } while ((b & 128) !== 0);
          const tLen = (buf.at(i) << 8) | buf.at(i + 1);
          const msgBytes = buf.slice(i + 2 + tLen, i + len);
          const raw = new TextDecoder().decode(msgBytes);
          handleRelayMessage(raw);
        };
        ws.onclose = () => setTimeout(connectBackup, 4000);
        mqSockets.push({ ws, topic });
      } catch (e) {}
    });
  }

  function mqPub(obj) {
    if (!obj.id) obj.id = Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    if (!obj.u) obj.u = UID;
    const raw = JSON.stringify(obj);
    const payload = new TextEncoder().encode(raw);
    mqSockets.forEach(({ ws, topic }) => {
      if (ws.readyState === 1) {
        const body = Array.of(...utf8(topic), ...payload);
        ws.send(new Uint8Array(Array.of(0x30, ...remLen(body.length), ...body)));
      }
    });
  }

  if (typeof pub === "function") {
    const _origPub = pub;
    window.pub = function(obj) {
      _origPub(obj);
      mqPub(obj);
    };
  }

  const seenPush = new Set();
  function handleRelayMessage(raw) {
    try {
      const d = JSON.parse(raw);
      if (!d || !d.id || seenPush.has(d.id) || d.u === UID) return;
      seenPush.add(d.id);

      if (typeof owner !== "undefined" && owner && d.cid && typeof custMap !== "undefined") {
        if (!custMap.hasOwnProperty(d.cid)) custMap[d.cid] = { name: d.name || ("Guest " + d.cid.slice(-4)), ts: Date.now() };
        else custMap[d.cid].ts = Date.now();
        localStorage.setItem("sl_cmap_" + ROOM, JSON.stringify(custMap));
        if (!activeCust) activeCust = d.cid;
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
    } catch (e) {}
  }

  setTimeout(connectBackup, 800);
})();
