// Shows notifications, and a page of our own when there is no connection.
// Nothing a member sees is ever kept here.

const OFFLINE_PAGE = "/offline.html"
const CACHE = "bondii-1"

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE_PAGE)))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  const clearOld = async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
    await self.clients.claim()
  }
  event.waitUntil(clearOld())
})

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_PAGE)))
})

self.addEventListener("push", (event) => {
  const { title, body, url, tag } = event.data.json()
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      renotify: true,
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      data: { url },
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const { href, origin } = new URL(event.notification.data.url, self.location.origin)
  if (origin !== self.location.origin) return
  const open = async () => {
    const [page] = await self.clients.matchAll({ type: "window" })
    if (!page) return self.clients.openWindow(href)
    await page.focus()
    if (page.url !== href) await page.navigate(href)
  }
  event.waitUntil(open())
})
