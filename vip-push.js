(function(){
  const U = "https://" + "jlnynpdhgzynwqyxbmmu." + "supabase.co";
  const K = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpsbnlucGRoZ3p5bndxeXhibW11Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNDgyNzIsImV4cCI6MjExMTcyNDI3Mn0.FYVKjVFqmz6d13Po_AWstV2W5FvndfO5lSs5lRAxJnU";
  let sw = null, ch = null, lastTxt = "", seen = new Set();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(r => sw = r).catch(() => {});

  const bar = document.querySelector(".hd > div:last-child");
  if (bar && !document.getElementById("bellBtn")) {
    const b = document.createElement("button");
    b.id = "bellBtn"; b.className = "pill"; b.style.cssText = "background:#1c1c21;color:var(--g)"; b.textContent = "🔔";
    b.onclick = () => { if (typeof chime === "function") chime(); if ("Notification" in window) Notification.requestPermission(); };
    bar.insertBefore(b, bar.firstChild);
  }

  const s = document.createElement("script");
  s.src = "https://" + ["cdn","jsdelivr","net"].join(".") + "/npm/@supabase/supabase-js@2";
  s.onload = () => {
    const room = (localStorage.getItem("sl_room") || "MOSCOW").toUpperCase();
    const uid = localStorage.getItem("sl_uid") || ("G" + Math.random().toString(36).slice(2, 6));
    const sb = window.supabase.createClient(U, K);
    ch = sb.channel("vip_" + room.toLowerCase(), { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "m" }, ({ payload: d }) => {
      if (!d || !d.id || seen.has(d.id) || d.u === uid) return;
      seen.add(d.id);
           const box = document.getElementById("msgs") || document.getElementById("box") || document.querySelector(".msg")?.parentElement;
      if (box && d.x) {
        const div = document.createElement("div");
        div.className = "msg them"; div.textContent = d.x;
        box.appendChild(div); box.scrollTop = box.scrollHeight;
      }
 
      }
      if (typeof chime === "function") chime();
      if ("Notification" in window && Notification.permission === "granted") {
        const o = { body: d.x, icon: "IMG_9022.jpeg", tag: "sl", renotify: true };
        if (sw && sw.showNotification) sw.showNotification("SAMLOCO VIP", o).catch(() => {});
        else try { new Notification("SAMLOCO VIP", o); } catch (e) {}
      }
    }).subscribe();

        const inp = document.querySelector("input[placeholder*='Private']"), btn = inp && inp.parentElement.querySelector("button:last-of-type");

    if (inp) inp.addEventListener("input", () => { if (inp.value.trim()) lastTxt = inp.value.trim(); });
    const fire = () => {
      const t = (inp && inp.value.trim()) || lastTxt;
      if (!t || !ch) return;
      lastTxt = "";
      ch.send({ type: "broadcast", event: "m", payload: { id: Date.now() + "_" + uid, u: uid, x: t } });
    };
    if (btn) btn.addEventListener("click", fire, true);
    if (inp) inp.addEventListener("keydown", e => { if (e.key === "Enter") fire(); }, true);
  };
  document.head.appendChild(s);
})();
