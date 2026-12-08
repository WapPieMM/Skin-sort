export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  // Temporary maintenance lock: admin login is disabled until editing is re-enabled.
  return res.status(403).json({ error: 'ปิดระบบจัดการฐานข้อมูลชั่วคราว (Read-only mode)' });
}
