const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { Pool } = require('pg');
const nodemailer = require('nodemailer');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use('/media', express.static(path.join(__dirname, '..', 'public', 'media'), { etag: true, maxAge: '1h' }));
app.use(express.static(path.join(__dirname, '..', 'public')));
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false });
const PORT = process.env.PORT || 3000;
const realNotificationsEnabled = process.env.ENABLE_REAL_NOTIFICATIONS === 'true';
const adminPassword = process.env.ADMIN_PASSWORD || '';
const adminSessionSecret = process.env.ADMIN_SESSION_SECRET || '';
const adminSessionDurationMs = 8 * 60 * 60 * 1000;
const adminSessionCookie = 'cloudroute_admin';
const loginAttempts = new Map();

function secretsMatch(candidate, expected) {
  const provided = Buffer.from(String(candidate || ''));
  const configured = Buffer.from(String(expected || ''));
  return provided.length === configured.length && provided.length > 0 && crypto.timingSafeEqual(provided, configured);
}

function adminAuthConfigured() {
  return adminPassword.length >= 16 && adminSessionSecret.length >= 32;
}

function validAdminSession(req) {
  if (!adminAuthConfigured()) return false;
  const cookies = (req.headers.cookie || '').split(';');
  const cookie = cookies.map(value => value.trim()).find(value => value.startsWith(`${adminSessionCookie}=`));
  if (!cookie) return false;
  const [expires, signature] = cookie.slice(adminSessionCookie.length + 1).split('.');
  if (!/^\d+$/.test(expires || '') || Number(expires) <= Date.now() || !signature) return false;
  const expected = crypto.createHmac('sha256', adminSessionSecret).update(expires).digest('hex');
  return secretsMatch(signature, expected);
}

function requireAdmin(req, res, next) {
  if (!adminAuthConfigured()) return res.status(503).json({ error: 'Admin access is not configured on this service' });
  if (!validAdminSession(req)) return res.status(401).json({ error: 'Admin sign-in required' });
  res.set('Cache-Control', 'no-store, private');
  next();
}

function driverLocationTokens() {
  try {
    const parsed = JSON.parse(process.env.DRIVER_LOCATION_TOKENS || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    return Object.entries(parsed).filter(([name, token]) => name.trim() && typeof token === 'string' && token.length >= 32);
  } catch {
    return [];
  }
}

function authenticatedDriver(req) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer (.+)$/i);
  if (!match) return null;
  let driver = null;
  for (const [name, token] of driverLocationTokens()) {
    if (secretsMatch(match[1], token)) driver = name;
  }
  return driver;
}

function requireDriverLocationToken(req, res, next) {
  if (!driverLocationTokens().length) return res.status(503).json({ error: 'Driver location sharing is not configured on this service' });
  if (!authenticatedDriver(req)) return res.status(401).json({ error: 'A valid driver location token is required' });
  next();
}

function requireAdminOrDriver(req, res, next) {
  if (adminAuthConfigured() && validAdminSession(req)) {
    req.authenticatedDriver = null;
    res.set('Cache-Control', 'no-store, private');
    return next();
  }
  const driver = authenticatedDriver(req);
  if (!driver) return res.status(401).json({ error: 'Admin sign-in or an assigned driver token is required' });
  req.authenticatedDriver = driver;
  res.set('Cache-Control', 'no-store, private');
  next();
}

function setAdminCookie(req, res, expires, signature) {
  const secure = process.env.NODE_ENV === 'production' || req.get('x-forwarded-proto') === 'https';
  res.setHeader('Set-Cookie', `${adminSessionCookie}=${expires}.${signature}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(adminSessionDurationMs / 1000)}${secure ? '; Secure' : ''}`);
}

function emailTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

async function sendSms(to, body) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM_NUMBER: from } = process.env;
  if (!sid || !token || !from) throw new Error('Twilio SMS is not configured');
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const form = new URLSearchParams({ To: to, From: from, Body: body });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || `Twilio request failed (${response.status})`);
  return data.sid || '';
}

async function recordAndSend({ eventKey, trackingId, email, phone, customer, status, proof }) {
  const message = `CloudRoute update: parcel ${trackingId} is now ${status}.${proof ? ` Note: ${proof}` : ''}`;
  // The event-level row is unique; repeated delivery events with the same eventKey never fan out again.
  await pool.query('INSERT INTO notification_log(event_key,tracking_id,message) VALUES($1,$2,$3) ON CONFLICT(event_key) DO NOTHING', [eventKey, trackingId, message]);
  if (!realNotificationsEnabled) return { mode: 'simulated', sent: 0 };
  let sent = 0;
  const tasks = [
    { channel: 'email', recipient: email, configured: !!emailTransport() },
    { channel: 'sms', recipient: phone, configured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) }
  ];
  for (const task of tasks) {
    if (!task.recipient) continue;
    const claim = await pool.query(
      `INSERT INTO notification_deliveries(event_key,tracking_id,channel,recipient,delivery_status)
       VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_key,channel) DO NOTHING RETURNING id`,
      [eventKey, trackingId, task.channel, task.recipient, task.configured ? 'pending' : 'skipped']
    );
    if (!claim.rowCount || !task.configured) continue;
    try {
      let providerId = '';
      if (task.channel === 'email') {
        const transport = emailTransport();
        const info = await transport.sendMail({
          from: process.env.MAIL_FROM || process.env.SMTP_USER,
          to: task.recipient,
          subject: `CloudRoute parcel ${trackingId}: ${status}`,
          text: `${customer ? `Hello ${customer},\n\n` : ''}${message}\n\nTrack your parcel${process.env.PUBLIC_BASE_URL ? `: ${process.env.PUBLIC_BASE_URL}/?tracking=${encodeURIComponent(trackingId)}` : ' using the tracking link from your sender'}.\n\nCloudRoute`
        });
        providerId = info.messageId || '';
      } else {
        providerId = await sendSms(task.recipient, message);
      }
      await pool.query("UPDATE notification_deliveries SET delivery_status='sent',provider_id=$1 WHERE id=$2", [providerId, claim.rows[0].id]);
      sent++;
    } catch (err) {
      await pool.query("UPDATE notification_deliveries SET delivery_status='failed',error_message=$1 WHERE id=$2", [String(err.message || err).slice(0, 1000), claim.rows[0].id]);
    }
  }
  return { mode: 'real', sent };
}

async function init() {
  const fs = require('fs');
  await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const count = await pool.query('SELECT COUNT(*)::int AS n FROM parcels');
  if (!count.rows[0].n) {
    const initialParcels = [
      ['CR-1001','Mina Rahman','Dhanmondi, Dhaka','Driver A','Delivered','Received by customer'],
      ['CR-1002','Rafi Ahmed','Uttara, Dhaka','Driver B','In Transit',''],
      ['CR-1003','Nusrat Jahan','Mirpur, Dhaka','Driver A','Delivered','Handed to reception'],
      ['CR-1004','Tanvir Hasan','Banani, Dhaka','Driver C','Failed','Customer unavailable'],
      ['CR-1005','Sadia Islam','Mohakhali, Dhaka','Driver B','In Transit',''],
      ['CR-1006','Imran Hossain','Gulshan, Dhaka','Driver C','Pending','']
    ];
    for (const p of initialParcels) await pool.query('INSERT INTO parcels(tracking_id,customer_name,address,driver_name,status,proof_note) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', p);
  }
  const scenarioParcels = [
    ['CR-1002','Rafi Ahmed','Uttara, Dhaka','Driver B','In Transit',''],
    ['CR-1004','Tanvir Hasan','Banani, Dhaka','Driver C','Failed','Customer unavailable']
  ];
  for (const parcel of scenarioParcels) {
    await pool.query('INSERT INTO parcels(tracking_id,customer_name,address,driver_name,status,proof_note) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', parcel);
  }
  await pool.query(
    `INSERT INTO delivery_events(event_key,tracking_id,status,proof_note)
     SELECT 'seed-failed-' || tracking_id,tracking_id,'Failed',proof_note FROM parcels
     WHERE tracking_id='CR-1004' AND status='Failed' AND proof_note<>''
     ON CONFLICT(event_key) DO NOTHING`
  );
}

app.get('/api/health', async (_req,res) => {
  try { await pool.query('SELECT 1'); res.json({ ok:true, service:'CloudRoute API', database:'connected', notifications: realNotificationsEnabled ? 'real-enabled' : 'simulated' }); }
  catch(e) { res.status(503).json({ ok:false, error:'Database unavailable' }); }
});
app.get('/api/notifications/config', (_req,res) => res.json({
  enabled: realNotificationsEnabled,
  emailConfigured: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
  smsConfigured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER)
}));
app.get('/api/admin/session', (req,res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ configured: adminAuthConfigured(), authenticated: validAdminSession(req) });
});
app.post('/api/admin/login', (req,res) => {
  if (!adminAuthConfigured()) return res.status(503).json({ error: 'Set ADMIN_PASSWORD (16+ characters) and ADMIN_SESSION_SECRET (32+ characters) to enable admin access' });
  res.set('Cache-Control', 'no-store');
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const attempts = loginAttempts.get(ip);
  if (attempts && attempts.resetAt > now && attempts.count >= 5) return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' });
  if (attempts && attempts.resetAt <= now) loginAttempts.delete(ip);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!secretsMatch(password, adminPassword)) {
    const current = loginAttempts.get(ip);
    if (loginAttempts.size > 1000) {
      for (const [key, value] of loginAttempts) if (value.resetAt <= now) loginAttempts.delete(key);
    }
    loginAttempts.set(ip, { count: (current?.count || 0) + 1, resetAt: current?.resetAt > now ? current.resetAt : now + 15 * 60 * 1000 });
    return res.status(401).json({ error: 'Incorrect admin password' });
  }
  loginAttempts.delete(ip);
  const expires = String(now + adminSessionDurationMs);
  const signature = crypto.createHmac('sha256', adminSessionSecret).update(expires).digest('hex');
  setAdminCookie(req, res, expires, signature);
  res.json({ authenticated: true });
});
app.post('/api/admin/logout', (req,res) => {
  const secure = process.env.NODE_ENV === 'production' || req.get('x-forwarded-proto') === 'https';
  res.setHeader('Set-Cookie', `${adminSessionCookie}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure ? '; Secure' : ''}`);
  res.json({ authenticated: false });
});
app.get('/api/driver/location/config', (_req,res) => res.json({ configured: driverLocationTokens().length > 0 }));
app.get('/api/driver/parcels', requireDriverLocationToken, async (req,res) => {
  try {
    const driver = authenticatedDriver(req);
    const stops = await pool.query(
      `SELECT tracking_id AS "trackingId",customer_name AS customer,address,status,driver_name AS driver
       FROM parcels WHERE driver_name=$1 ORDER BY updated_at DESC`,
      [driver]
    );
    res.set('Cache-Control', 'no-store, private');
    res.json(stops.rows);
  } catch(e) { res.status(500).json({ error: 'Could not load this driver’s parcels' }); }
});
app.post('/api/driver/location', requireDriverLocationToken, async (req,res) => {
  const driver = authenticatedDriver(req);
  const { trackingId, latitude, longitude, accuracy = 0 } = req.body || {};
  if (typeof trackingId !== 'string' || !trackingId.trim() || trackingId.length > 100 ||
      !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
      !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 10000) {
    return res.status(400).json({ error: 'Provide a tracking ID and valid GPS coordinates' });
  }
  try {
    const saved = await pool.query(
      `INSERT INTO driver_locations(driver_name,tracking_id,latitude,longitude,accuracy,updated_at)
       SELECT driver_name,tracking_id,$3,$4,$5,NOW() FROM parcels
       WHERE UPPER(tracking_id)=UPPER($1) AND driver_name=$2 AND status='In Transit'
       ON CONFLICT(driver_name) DO UPDATE SET tracking_id=EXCLUDED.tracking_id,latitude=EXCLUDED.latitude,
         longitude=EXCLUDED.longitude,accuracy=EXCLUDED.accuracy,updated_at=NOW()
       RETURNING updated_at AS "updatedAt"`,
      [trackingId.trim(), driver, latitude, longitude, accuracy]
    );
    if (!saved.rowCount) return res.status(409).json({ error: 'Select an in-transit parcel assigned to this driver' });
    res.json({ updatedAt: saved.rows[0].updatedAt });
  } catch(e) { res.status(500).json({ error: 'Could not share driver location' }); }
});
app.delete('/api/driver/location', requireDriverLocationToken, async (req,res) => {
  try {
    await pool.query('DELETE FROM driver_locations WHERE driver_name=$1', [authenticatedDriver(req)]);
    res.json({ shared: false });
  } catch(e) { res.status(500).json({ error: 'Could not stop sharing driver location' }); }
});
app.get('/api/admin/driver-locations', requireAdmin, async (_req,res) => {
  try {
    await pool.query("DELETE FROM driver_locations WHERE updated_at < NOW() - INTERVAL '15 minutes'");
    const locations = await pool.query(
      `SELECT driver_name AS driver,tracking_id AS "trackingId",latitude,longitude,accuracy,updated_at AS "updatedAt"
       FROM driver_locations WHERE updated_at >= NOW() - INTERVAL '2 minutes' ORDER BY updated_at DESC`
    );
    res.json(locations.rows);
  } catch(e) { res.status(500).json({ error: 'Could not load live driver locations' }); }
});
app.get('/api/admin/reports/daily/failed-attempts', requireAdmin, async (_req,res) => {
  try {
    const events = await pool.query(
      `SELECT tracking_id AS "trackingId",proof_note AS proof,created_at AS at
       FROM delivery_events WHERE status='Failed' AND created_at::date=CURRENT_DATE
       ORDER BY created_at DESC`
    );
    res.json(events.rows);
  } catch(e) { res.status(500).json({ error: 'Could not load failed-delivery proof' }); }
});
app.get('/api/parcels', requireAdmin, async (_req,res) => {
  try { const q=await pool.query('SELECT tracking_id AS "trackingId", customer_name AS customer, address, driver_name AS driver, status, proof_note AS proof, updated_at AS updated FROM parcels ORDER BY updated_at DESC'); res.json(q.rows); }
  catch(e){ res.status(500).json({error:'Could not load parcels'}); }
});
app.get('/api/track/:trackingId', async (req,res) => {
  try {
    const q=await pool.query('SELECT tracking_id AS "trackingId", status, address, proof_note AS proof, updated_at AS updated FROM parcels WHERE UPPER(tracking_id)=UPPER($1)',[req.params.trackingId]);
    if(!q.rowCount) return res.status(404).json({error:'Parcel not found'});
    const events=await pool.query('SELECT status,proof_note AS proof,created_at AS at FROM delivery_events WHERE tracking_id=$1 ORDER BY created_at ASC',[q.rows[0].trackingId]);
    const updates=await pool.query('SELECT message,created_at AS at FROM notification_log WHERE tracking_id=$1 ORDER BY created_at DESC LIMIT 10',[q.rows[0].trackingId]);
    res.json({...q.rows[0],events:events.rows,notifications:updates.rows,notificationMode:realNotificationsEnabled?'provider':'simulated'});
  } catch(e){ res.status(500).json({error:'Tracking lookup failed'}); }
});
app.post('/api/parcels', requireAdmin, async (req,res) => {
  const {trackingId,customer,address,driver='Unassigned',status='Pending',email='',phone=''}=req.body||{};
  if(!trackingId||!customer||!address) return res.status(400).json({error:'trackingId, customer and address are required'});
  try {
    const q=await pool.query('INSERT INTO parcels(tracking_id,customer_name,address,driver_name,status,customer_email,customer_phone) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING tracking_id AS "trackingId"',[trackingId,customer,address,driver,status,email,phone]);
    res.status(201).json(q.rows[0]);
  } catch(e){ res.status(409).json({error:'Tracking ID already exists or input is invalid'}); }
});
app.patch('/api/parcels/:trackingId/status', requireAdminOrDriver, async (req,res) => {
  const {status,proof='',eventKey}=req.body||{};
  const allowed=['Pending','In Transit','Delivered','Failed'];
  if(!allowed.includes(status)) return res.status(400).json({error:'Invalid delivery status'});
  const key=eventKey||crypto.randomUUID(); const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const p=await client.query('SELECT tracking_id,customer_name,customer_email,customer_phone,driver_name FROM parcels WHERE UPPER(tracking_id)=UPPER($1) FOR UPDATE',[req.params.trackingId]);
    if(!p.rowCount){ await client.query('ROLLBACK'); return res.status(404).json({error:'Parcel not found'}); }
    const parcel=p.rows[0];
    if(req.authenticatedDriver && parcel.driver_name !== req.authenticatedDriver){ await client.query('ROLLBACK'); return res.status(403).json({error:'This parcel is assigned to another driver'}); }
    const ev=await client.query('INSERT INTO delivery_events(event_key,tracking_id,status,proof_note) VALUES($1,$2,$3,$4) ON CONFLICT(event_key) DO NOTHING RETURNING id',[key,parcel.tracking_id,status,proof]);
    if(ev.rowCount) {
      await client.query('UPDATE parcels SET status=$1,proof_note=$2,updated_at=NOW() WHERE tracking_id=$3',[status,proof,parcel.tracking_id]);
      if(status !== 'In Transit') await client.query('DELETE FROM driver_locations WHERE driver_name=$1 AND tracking_id=$2',[parcel.driver_name,parcel.tracking_id]);
    }
    const out=await client.query('SELECT tracking_id AS "trackingId",status,proof_note AS proof,updated_at AS updated FROM parcels WHERE tracking_id=$1',[parcel.tracking_id]);
    await client.query('COMMIT');
    let notification={mode:'duplicate-ignored',sent:0};
    if(ev.rowCount) {
      try { notification=await recordAndSend({eventKey:key,trackingId:parcel.tracking_id,email:parcel.customer_email,phone:parcel.customer_phone,customer:parcel.customer_name,status,proof}); }
      catch(err) { notification={mode:'queued-error',sent:0,error:String(err.message||err)}; }
    }
    res.json({...out.rows[0],duplicateEvent:!ev.rowCount,notification});
  } catch(e){ await client.query('ROLLBACK'); res.status(500).json({error:'Could not update parcel status'}); }
  finally { client.release(); }
});
app.post('/api/manifest', requireAdmin, async (req,res) => {
  const rows=req.body?.rows;
  if(!Array.isArray(rows)||rows.length>1000) return res.status(400).json({error:'Provide a rows array (maximum 1000 records)'});
  const client=await pool.connect(); let imported=0,skipped=0;
  try {
    await client.query('BEGIN');
    for(const r of rows){
      if(!r.trackingId||!r.customer||!r.address){skipped++;continue;}
      const q=await client.query('INSERT INTO parcels(tracking_id,customer_name,address,driver_name,status,customer_email,customer_phone) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(tracking_id) DO NOTHING',[r.trackingId,r.customer,r.address,r.driver||'Unassigned',r.status||'Pending',r.email||'',r.phone||'']);
      q.rowCount?imported++:skipped++;
    }
    await client.query('COMMIT'); res.json({imported,skipped});
  } catch(e){ await client.query('ROLLBACK'); res.status(500).json({error:'Manifest import failed'}); }
  finally { client.release(); }
});
app.get('/api/reports/daily', async (_req,res) => {
  try {
    const q=await pool.query("SELECT COUNT(DISTINCT tracking_id)::int AS total, COUNT(*) FILTER(WHERE status='Delivered')::int AS delivered, COUNT(*) FILTER(WHERE status='Failed')::int AS failed, COUNT(*) FILTER(WHERE status='In Transit')::int AS in_transit, COUNT(*) FILTER(WHERE proof_note<>'')::int AS proof_records FROM delivery_events WHERE created_at::date=CURRENT_DATE");
    res.json(q.rows[0]);
  }
  catch(e){ res.status(500).json({error:'Could not generate report'}); }
});
app.get('/api/notifications', requireAdmin, async (_req,res) => {
  try {
    const q=await pool.query(`SELECT n.tracking_id AS "trackingId",n.message,n.created_at AS created,
      COALESCE(json_agg(json_build_object('channel',d.channel,'status',d.delivery_status,'recipient',d.recipient,'error',d.error_message)) FILTER (WHERE d.id IS NOT NULL),'[]') AS deliveries
      FROM notification_log n LEFT JOIN notification_deliveries d ON d.event_key=n.event_key
      GROUP BY n.id ORDER BY n.created_at DESC LIMIT 100`);
    res.json(q.rows);
  } catch(e){ res.status(500).json({error:'Could not load notifications'}); }
});
app.get('*', (_req,res)=>res.sendFile(path.join(__dirname,'..','public','index.html')));

init().then(()=>{
  const cleanup = setInterval(() => {
    pool.query("DELETE FROM driver_locations WHERE updated_at < NOW() - INTERVAL '15 minutes'")
      .catch(error => console.error('Driver location retention cleanup failed:', error.message));
  }, 60 * 1000);
  cleanup.unref();
  app.listen(PORT,()=>console.log(`CloudRoute listening on ${PORT}`));
}).catch(e=>{console.error('Startup failed:',e.message);process.exit(1);});
