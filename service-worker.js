// Service worker de la boîte à jeux « Marzouzoute ».
//
// Stratégie volontairement simple, sans étape de build :
//   - on précache la coquille de l'app (index + assets partagés) à l'install ;
//   - pour les pages, les scripts et les données (.js, .json, .txt), on tente
//     le réseau puis on retombe sur le cache pour rester utilisable
//     hors-ligne. Le réseau est interrogé à chaque fois, sans passer par le
//     cache HTTP du navigateur : GitHub Pages y garde les fichiers 10 minutes,
//     ce qui montrait l'ancienne version d'un jeu juste après un déploiement.
//     Un fichier inchangé ne coûte qu'un « 304 Not Modified ». Les données
//     suivent la même règle que les pages : servies du cache, elles laissaient
//     à Anagramme ses anciennes définitions (décembre 2026) ;
//   - pour les autres ressources même-origine (images, polices, sons), on sert
//     le cache en priorité et on rafraîchit en arrière-plan
//     (stale-while-revalidate).
//
// Numéro de version du cache. Pas besoin de le changer à chaque déploiement :
// pages, scripts et données sont servis réseau-d'abord et les autres assets en
// stale-while-revalidate, donc tout se met à jour seul (une image, un ou deux
// rechargements plus tard). Incrémente-le seulement pour forcer une purge
// immédiate — correctif critique, ou fichiers supprimés/renommés à évacuer du
// cache.
const CACHE_VERSION = "v2"
const CACHE_NAME = `marzouzoute-${CACHE_VERSION}`

// Coquille minimale précachée. Les pages de jeux et les listes de mots
// (dictionnaire.txt, mots-enfants.txt) sont mis en cache à la volée plutôt
// qu'ici, pour ne pas plomber la première installation.
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./confetti.js",
  "./exit-guard.js",
  "./wake-lock.js",
  "./OpenDyslexic-Regular.woff2",
  "./icon-192x192.png",
  "./icon-512x512.png",
]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      // addAll échoue en bloc si une seule URL renvoie une erreur ; on tolère
      // les manquants pour ne pas casser toute l'installation.
      .then((cache) =>
        Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))),
      )
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith("marzouzoute-") && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

// Le réseau, en gardant la réponse pour le hors-ligne. waitUntil : sans lui,
// le navigateur peut arrêter le service worker avant que la copie soit rangée.
async function fromNetwork(event, options) {
  const response = await fetch(event.request, options)
  // Une page d'erreur ne remplace pas la bonne version gardée.
  if (response.ok) {
    const copy = response.clone()
    event.waitUntil(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.put(event.request, copy)),
    )
  }
  return response
}

self.addEventListener("fetch", (event) => {
  const { request } = event

  // On ne gère que les GET même-origine ; le reste passe au réseau directement.
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Pages, scripts et données : réseau d'abord (revalidé, cf. en-tête), cache
  // en secours hors-ligne.
  const isPage = request.mode === "navigate"
  if (isPage || /\.(js|json|txt)$/.test(url.pathname)) {
    event.respondWith(
      fromNetwork(event, { cache: "no-cache" }).catch(
        async () =>
          (await caches.match(request)) ||
          (isPage && (await caches.match("./index.html"))) ||
          Response.error(),
      ),
    )
    return
  }

  // Images, polices, sons : stale-while-revalidate.
  const network = fromNetwork(event)
  event.waitUntil(network.catch(() => {}))
  event.respondWith(
    caches.match(request).then((cached) => cached || network),
  )
})
