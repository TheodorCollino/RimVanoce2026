// Offline režim: stránka a knihovny se uloží do telefonu, mapové dlaždice podle toho, co si prohlédneš.
const APP = "rim-app-v2";
const RUNTIME = "rim-runtime-v1";
const TILES = "rim-tiles-v1";
const SKIP = ["firestore.googleapis.com", "firebaseinstallations.googleapis.com", "identitytoolkit.googleapis.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  const keep = [APP, RUNTIME, TILES];
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !keep.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (SKIP.some((h) => url.hostname.endsWith(h))) return;

  // Stránka: nejdřív síť (nová verze), bez signálu uložená kopie
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req, { cache: "no-store" }).then((r) => { const copy = r.clone(); caches.open(APP).then((c) => c.put("./index.html", copy)); return r; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Mapové dlaždice: z mezipaměti, jinak stáhnout a uložit
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    e.respondWith(caches.open(TILES).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }

  // Knihovny, písma, ikony: uložená kopie hned, na pozadí aktualizace
  e.respondWith(
    caches.open(RUNTIME).then((c) => c.match(req).then((hit) => {
      const net = fetch(req).then((r) => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }))
  );
});
