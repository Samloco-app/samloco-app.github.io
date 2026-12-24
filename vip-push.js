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


  // Load official Supabase JS SDK dynamically and wire Realtime Broadcast + Send button
  const s = document.createElement("script");
  s.src = "https://" + ["cdn","jsdelivr","net"].join(".") + "/npm/@supabase/supabase-js@2";

  s.onload = initSupabase;
  document.head.appendChild(s);

  let sbChan = null;
  const seenPush = new Set();

  function initSupabase() {
    if (!window.supabase || typeof ROOM === "undefined" || typeof UID === "undefined") return;
    const sb = window.supabase.createClient(SB_URL, SB_KEY);
    const roomSlug = "sl_vip_" + ROOM.toLowerCase().replace(/[^a-z0-9]/g, "");

    sbChan = sb.channel(roomSlug, { config: { broadcast: { self: false } } });
    sbChan
      .on("broadcast", { event: "vip" }, ({ payload }) => {
        handleIncomingVip(payload);
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          if (typeof setLive === "function") setLive(true);
          sendVipPayload({ t: "hi", cid: UID, name: "Guest " + UID.slice(-4) });
        }
      });

    // Hook the Send button & Enter key directly so every typed message broadcasts over Supabase
    const inp = document.getElementById("msgIn");
    const btn = document.getElementById("sendBtn");
    function mirrorSend() {
      if (!inp) return;
      const txt = inp.value.trim();
      if (!txt) return;
      const cid = (typeof owner !== "undefined" && owner) ? (typeof activeCust !== "undefined" ? activeCust : null) : UID;
      if (!cid) return;
      sendVipPayload({ t: "msg", cid: cid, name: "Guest " + UID.slice(-4), x: txt });
    }
    if (btn) btn.addEventListener("pointerdown", mirrorSend, true);
    if (inp) inp.addEventListener("keydown", e => { if (e.key === "Enter") mirrorSend(); }, true);
  }

  function sendVipPayload(obj) {
    if (!sbChan || typeof UID === "undefined") return;
    if (!obj.id) obj.id = Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    if (!obj.u) obj.u = UID;
    sbChan.send({ type: "broadcast", event: "vip", payload: obj }).catch(() => {});
  }

  function handleIncomingVip(d) {
    if (!d || !d.id || seenPush.has(d.id) || d.u === UID) return;
    seenPush.add(d.id);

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
    }
  }
})();
