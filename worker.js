const SUBS = new Map();

function b64u(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64uToBuf(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const bin = atob(str);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

let vapidPromise = null;
async function getVapid() {
  if (!vapidPromise) {
    vapidPromise = (async () => {
      const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      const rawPub = await crypto.subtle.exportKey("raw", kp.publicKey);
      return { privateKey: kp.privateKey, publicKeyB64: b64u(rawPub) };
    })();
  }
  return vapidPromise;
}

async function signVapidJwt(endpoint, vapid) {
  const aud = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const enc = new TextEncoder();
  const header = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64u(enc.encode(JSON.stringify({ aud, exp, sub: "mailto:admin@samloco.app" })));
  const unsigned = `${header}.${payload}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapid.privateKey, enc.encode(unsigned));
  return `${unsigned}.${b64u(sig)}`;
}

async function encryptPayload(sub, text) {
  const enc = new TextEncoder();
  const plaintext = enc.encode(text);
  const clientPub = await crypto.subtle.importKey("raw", b64uToBuf(sub.keys.p256dh), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const authSecret = b64uToBuf(sub.keys.auth);
  const localKp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const localPubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", localKp.publicKey));
  const sharedSecret = await crypto.subtle.deriveBits({ name: "ECDH", public: clientPub }, localKp.privateKey, 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const prkKey = await crypto.subtle.importKey("raw", authSecret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const prk = await crypto.subtle.sign("HMAC", prkKey, sharedSecret);
  const infoKey = await crypto.subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const keyInfo = new Uint8Array([...enc.encode("WebPush: info\0"), ...b64uToBuf(sub.keys.p256dh), ...localPubRaw, 1]);
  const ikm = (await crypto.subtle.sign("HMAC", infoKey, keyInfo)).slice(0, 32);

  const saltKey = await crypto.subtle.importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const prk2 = await crypto.subtle.sign("HMAC", saltKey, ikm);
  const cekBase = await crypto.subtle.importKey("raw", prk2, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const cekRaw = (await crypto.subtle.sign("HMAC", cekBase, new Uint8Array([...enc.encode("Content-Encoding: aes128gcm\0"), 1]))).slice(0, 16);
  const nonceRaw = (await crypto.subtle.sign("HMAC", cekBase, new Uint8Array([...enc.encode("Content-Encoding: nonce\0"), 1]))).slice(0, 12);

  const aesKey = await crypto.subtle.importKey("raw", cekRaw, { name: "AES-GCM" }, false, ["encrypt"]);
  const padded = new Uint8Array([...plaintext, 2]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonceRaw }, aesKey, padded));

  const header = new Uint8Array(16 + 4 + 1 + localPubRaw.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = localPubRaw.length;
  header.set(localPubRaw, 21);

  const body = new Uint8Array(header.length + ciphertext.length);
  body.set(header, 0);
  body.set(ciphertext, header.length);
  return body;
}

export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    const vapid = await getVapid();

    if (url.pathname === "/vapid") {
      return new Response(JSON.stringify({ publicKey: vapid.publicKeyB64 }), {
        headers: { ...cors, "Content-Type": "application/json" }
      });
    }

    if (url.pathname === "/sub" && request.method === "POST") {
      const data = await request.json();
      if (data.uid && data.sub) {
        SUBS.set(data.uid, { sub: data.sub, role: data.role || "customer", shop: data.shop || "ALL" });
      }
      return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "Content-Type": "application/json" } });
    }

    if (url.pathname === "/push" && request.method === "POST") {
      const { toUid, toRole, shop, title, body, link } = await request.json();
      const payloadStr = JSON.stringify({ title: title || "SAMLOCO VIP", body: body || "New message", url: link || "/" });
      let sent = 0;
      for (const [uid, rec] of SUBS.entries()) {
        const matchUid = toUid && uid === toUid;
        const matchRole = !toUid && toRole && rec.role === toRole && (!shop || rec.shop === shop);
        if (!matchUid && !matchRole) continue;
        try {
          const jwt = await signVapidJwt(rec.sub.endpoint, vapid);
          const encrypted = await encryptPayload(rec.sub, payloadStr);
          await fetch(rec.sub.endpoint, {
            method: "POST",
            headers: {
              "Authorization": `vapid t=${jwt}, k=${vapid.publicKeyB64}`,
              "Content-Encoding": "aes128gcm",
              "TTL": "86400",
              "Content-Type": "application/octet-stream"
            },
            body: encrypted
          });
          sent++;
        } catch (e) {}
      }
      return new Response(JSON.stringify({ sent }), { headers: { ...cors, "Content-Type": "application/json" } });
    }

    return new Response("SAMLOCO Native Push Relay Active", { headers: cors });
  }
};
