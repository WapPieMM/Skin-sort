const VISITOR_KEY = 'skin_sort_usage_visitor_v1';
const SESSION_KEY = 'skin_sort_usage_session_v1';
function getOrCreateId(storage, key) {
  try {
    let value = storage.getItem(key);
    if (!value) {
      value = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
          });
      storage.setItem(key, value);
    }
    return value;
  } catch { return null; }
}
export async function trackUsageEvent({ eventType, skins = [], metadata = {} } = {}) {
  if (typeof window === 'undefined') return;
  const visitorId = getOrCreateId(window.localStorage, VISITOR_KEY);
  const sessionId = getOrCreateId(window.sessionStorage, SESSION_KEY);
  if (!visitorId || !sessionId) return;
  const safeSkins = Array.isArray(skins) ? skins.slice(0, 1000).map((skin) => ({
    heroId: String(skin?.heroId || '').slice(0, 120),
    heroName: String(skin?.heroName || '').slice(0, 120),
    skinId: String(skin?.skinId || '').slice(0, 160),
    skinName: String(skin?.skinName || '').slice(0, 160),
  })) : [];
  try {
    await fetch('/api/usage/event', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({
        eventType, visitorId, sessionId, path: window.location.pathname,
        referrer: document.referrer || '', skins: safeSkins,
        metadata: {
          ...metadata, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
          locale: navigator.language || '', platform: navigator.platform || '',
          screen: { width: window.screen?.width || 0, height: window.screen?.height || 0 },
          viewport: { width: window.innerWidth || 0, height: window.innerHeight || 0 },
        },
      }),
    });
  } catch { /* Tracking must never interrupt export. */ }
}
