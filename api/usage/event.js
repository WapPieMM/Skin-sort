import crypto from 'node:crypto';
const ALLOWED_EVENTS = new Set(['page_view', 'skin_grid_export', 'full_poster_export']);
const cleanText = (value, max = 200) => typeof value === 'string' ? value.slice(0, max) : '';
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return res.status(503).json({ error: 'Usage tracking is not configured' });
  const body = req.body || {};
  const { eventType, visitorId, sessionId } = body;
  const validUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v || '');
  if (!ALLOWED_EVENTS.has(eventType) || !validUuid(visitorId) || !validUuid(sessionId)) return res.status(400).json({ error: 'Invalid tracking payload' });
  if (Array.isArray(body.skins) && body.skins.length > 1000) return res.status(400).json({ error: 'Too many skins' });
  const skins = (Array.isArray(body.skins) ? body.skins : []).map((skin) => ({
    heroId: cleanText(skin?.heroId, 120), heroName: cleanText(skin?.heroName, 120),
    skinId: cleanText(skin?.skinId, 160), skinName: cleanText(skin?.skinName, 160),
  }));
  const forwardedFor = req.headers['x-forwarded-for'];
  const ip = (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0].trim() : '') || req.socket?.remoteAddress || '';
  const hashSecret = process.env.USAGE_TRACKING_HASH_SECRET || serviceKey;
  const ipHash = ip ? crypto.createHmac('sha256', hashSecret).update(ip).digest('hex') : null;
  const metadata = body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata) ? body.metadata : {};
  const record = { event_type: eventType, visitor_id: visitorId, session_id: sessionId,
    path: cleanText(body.path, 300), referrer: cleanText(body.referrer, 500),
    skin_count: skins.length, skins, metadata, ip_hash: ipHash,
    user_agent: cleanText(req.headers['user-agent'], 500) };
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/skin_usage_events`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(record),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('Usage event insert failed:', response.status, detail.slice(0, 300));
      return res.status(502).json({ error: 'Could not record usage event' });
    }
    return res.status(204).end();
  } catch (error) {
    console.error('Usage event insert error:', error);
    return res.status(502).json({ error: 'Could not record usage event' });
  }
}
