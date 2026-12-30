const prefix = "irgib-private-offline-v1-";
const cacheName = (userId: string) => `${prefix}${encodeURIComponent(userId)}`;
const cacheUrl = (resourceId: string) => new URL(`/__irgib_offline__/${encodeURIComponent(resourceId)}`, window.location.origin).toString();

export async function readOfflineFile(userId: string, resourceId: string) {
  if (!userId || !("caches" in window)) return null;
  const cache = await caches.open(cacheName(userId));
  const response = await cache.match(cacheUrl(resourceId));
  return response?.ok ? response.blob() : null;
}

export async function saveOfflineFile(userId: string, resourceId: string, file: Blob) {
  if (!userId || !("caches" in window)) throw new Error("Le stockage hors ligne n’est pas disponible dans ce navigateur.");
  const cache = await caches.open(cacheName(userId));
  await cache.put(cacheUrl(resourceId), new Response(file, { headers: { "Content-Type": file.type || "application/octet-stream", "X-IRGIB-Cached-At": new Date().toISOString() } }));
  if (navigator.storage?.persist) await navigator.storage.persist();
}

export async function clearOfflineFiles(userId: string) {
  if (!userId || !("caches" in window)) return;
  await caches.delete(cacheName(userId));
}
