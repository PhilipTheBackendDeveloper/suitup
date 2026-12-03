'use strict';

const crypto = require('crypto');

const MAX_BODY_BYTES = 32 * 1024;

// Authoritative server-side catalogue (verified Suit Up GH prices only)
const CATALOGUE_PRICES = {
  su01: { name: 'Navy Pinstripe Double-Breasted Suit', price: 1200 },
  su02: { name: 'Camel Pinstripe Double-Breasted Suit', price: 1200 },
  su03: { name: 'Starter Two-Piece Suit', price: 600 },
  su04: { name: 'Black Shawl-Lapel Tuxedo', price: null },
  su05: { name: 'Burgundy Brocade Crystal-Lapel Tuxedo', price: null },
  su06: { name: 'Ivory Crystal-Studded Shawl Tuxedo', price: null },
  su07: { name: 'Executive Three-Piece Suit', price: null },
  su08: { name: 'Ribbed Quarter-Zip Knit Pullover', price: null },
  su09: { name: 'ELUNO Slim-Fit Pinstripe Dress Shirt', price: null },
  su10: { name: 'Striped Dress Shirt & Silk Tie Edit', price: null },
  su11: { name: 'Boxed Leather-Trimmed Suspenders', price: null },
  su12: { name: 'SUIT UP! Bespoke & Safari Commission', price: null }
};

const VALID_DELIVERY = new Set(['standard', 'express', 'collect']);
const VALID_PAYMODE = new Set(['momo', 'store']);

function securityHeaders(extra = {}) {
  return Object.assign({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; font-src 'self'; frame-src https://www.openstreetmap.org; connect-src 'self'; base-uri 'self'; form-action 'self'"
  }, extra);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, securityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  }));
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    // Support both raw Node streams and pre-parsed Vercel body fallback
    if (req.body !== undefined && req.readableEnded) {
      const rawLen = typeof req.body === 'string'
        ? Buffer.byteLength(req.body, 'utf8')
        : Buffer.byteLength(JSON.stringify(req.body || {}), 'utf8');
      if (rawLen > MAX_BODY_BYTES) {
        const err = new Error('Payload too large');
        err.status = 413;
        return reject(err);
      }
      if (!req.body) return resolve({});
      let parsed = req.body;
      if (typeof parsed === 'string') {
        try { parsed = JSON.parse(parsed); } catch (e) {
          const err = new Error('Invalid JSON payload');
          err.status = 400;
          return reject(err);
        }
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        const err = new Error('JSON object body required');
        err.status = 400;
        return reject(err);
      }
      return resolve(parsed);
    }

    const chunks = [];
    let total = 0;
    let aborted = false;
    req.on('data', chunk => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        aborted = true;
        const err = new Error('Payload too large');
        err.status = 413;
        reject(err);
        if (typeof req.destroy === 'function') req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('JSON object body required');
          err.status = 400;
          return reject(err);
        }
        resolve(parsed);
      } catch (e) {
        const err = new Error('Invalid JSON payload');
        err.status = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function getClientIp(req) {
  const xff = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']);
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function isEmail(v) {
  return typeof v === 'string' && v.trim().length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

function isPhone(v) {
  return typeof v === 'string' && /^[+\d][\d\s()-]{6,22}$/.test(v.trim());
}

function cleanStr(v, max = 300) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
}

async function uniqueOrderNo(store) {
  for (let i = 0; i < 20; i++) {
    const candidate = 'SU-' + (260000 + crypto.randomInt(10000, 89999));
    if (!(await store.orderExists(candidate))) return candidate;
  }
  return 'SU-' + Date.now().toString().slice(-6);
}

function denyGetPii(res) {
  return sendJson(res, 403, {
    ok: false,
    error: 'Customer records require authenticated admin access (not exposed publicly).'
  });
}

async function preflightWrite(req, res, store) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, securityHeaders({ 'Cache-Control': 'no-store' }));
    res.end();
    return false;
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    denyGetPii(res);
    return false;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    return false;
  }
  const ip = getClientIp(req);
  if (await store.isRateLimited(ip)) {
    sendJson(res, 429, { ok: false, error: 'Too many requests. Please wait a moment and try again.' });
    return false;
  }
  return true;
}

function handleError(res, err) {
  const status = err && err.status ? err.status : 400;
  const payload = { ok: false, error: (err && err.message) || 'Invalid request' };
  if (err && err.code) payload.code = err.code;
  if (status === 503) payload.persisted = false;
  return sendJson(res, status, payload);
}

async function handleHealth(req, res, store) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  }
  return sendJson(res, 200, {
    ok: true,
    brand: 'Suit Up Ghana',
    handle: '@_suitupgh',
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
    persistence: store.mode
  });
}

async function handleOrders(req, res, store) {
  if (!(await preflightWrite(req, res, store))) return;
  try {
    const body = await readJsonBody(req);
    if (cleanStr(body.website, 50)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid submission.' });
    }
    const email = cleanStr(body.email, 120);
    const phone = cleanStr(body.phone, 40);
    const first = cleanStr(body.first, 80);
    const last = cleanStr(body.last, 80);
    const address = cleanStr(body.address, 200);
    const city = cleanStr(body.city, 80);
    const region = cleanStr(body.region, 80) || 'Greater Accra';
    const delivery = cleanStr(body.delivery, 40) || 'standard';
    const paymode = cleanStr(body.paymode, 40) || 'momo';
    const items = Array.isArray(body.items) ? body.items : null;

    if (!isEmail(email) || !isPhone(phone) || !first || !last || !address || !city) {
      return sendJson(res, 400, { ok: false, error: 'Please provide valid contact, phone, and Accra delivery details.' });
    }
    if (!VALID_DELIVERY.has(delivery) || !VALID_PAYMODE.has(paymode)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid delivery or payment option.' });
    }
    if (!items || !items.length || items.length > 25) {
      return sendJson(res, 400, { ok: false, error: 'Bag must contain between 1 and 25 line items.' });
    }

    let publishedSubtotal = 0;
    let enquiryCount = 0;
    const verifiedItems = [];

    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return sendJson(res, 400, { ok: false, error: 'Each bag item must be a valid object.' });
      }
      const id = cleanStr(item.id, 20);
      const ref = CATALOGUE_PRICES[id];
      if (!ref) {
        return sendJson(res, 400, { ok: false, error: 'Unknown product identifier in bag.' });
      }
      const rawQty = Number(item.qty);
      if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 10) {
        return sendJson(res, 400, { ok: false, error: 'Item quantity must be an integer between 1 and 10.' });
      }
      if (typeof ref.price === 'number') publishedSubtotal += ref.price * rawQty;
      else enquiryCount += rawQty;

      verifiedItems.push({
        id,
        name: ref.name,
        colour: cleanStr(item.colour, 60),
        size: cleanStr(item.size, 30),
        qty: rawQty,
        unitPrice: ref.price
      });
    }

    const dedupeKey = 'ord:' + crypto.createHash('sha256')
      .update(JSON.stringify({ email: email.toLowerCase(), phone, delivery, items: verifiedItems }))
      .digest('hex');
    const dup = await store.getDuplicate(dedupeKey);
    if (dup) {
      return sendJson(res, 200, {
        ok: true,
        duplicate: true,
        order: {
          orderNo: dup.orderNo,
          status: dup.status,
          publishedSubtotal: dup.publishedSubtotal,
          deliveryFee: dup.deliveryFee,
          estimatedTotal: dup.estimatedTotal,
          enquiryCount: dup.enquiryCount
        }
      });
    }

    const deliveryFee = delivery === 'express' ? 50 : 0;
    const orderNo = await uniqueOrderNo(store);
    const fullRecord = await store.appendOrder({
      orderNo,
      createdAt: new Date().toISOString(),
      status: 'Pending WhatsApp / Showroom Confirmation',
      customer: { first, last, email, phone, address, city, region },
      delivery,
      deliveryFee,
      paymode,
      publishedSubtotal,
      enquiryCount,
      estimatedTotal: publishedSubtotal + deliveryFee,
      items: verifiedItems
    });
    await store.setDuplicate(dedupeKey, fullRecord);

    return sendJson(res, 201, {
      ok: true,
      order: {
        orderNo: fullRecord.orderNo,
        status: fullRecord.status,
        publishedSubtotal: fullRecord.publishedSubtotal,
        deliveryFee: fullRecord.deliveryFee,
        estimatedTotal: fullRecord.estimatedTotal,
        enquiryCount: fullRecord.enquiryCount
      }
    });
  } catch (e) {
    return handleError(res, e);
  }
}

async function handleFittings(req, res, store) {
  if (!(await preflightWrite(req, res, store))) return;
  try {
    const body = await readJsonBody(req);
    if (cleanStr(body.website, 50)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid submission.' });
    }
    const name = cleanStr(body.name, 100);
    const phone = cleanStr(body.phone, 40);
    const email = cleanStr(body.email, 120);
    const service = cleanStr(body.service, 100);
    const slot = cleanStr(body.slot, 120);
    const notes = cleanStr(body.notes, 500);

    if (!name || !isPhone(phone)) {
      return sendJson(res, 400, { ok: false, error: 'Valid name and phone/WhatsApp number are required.' });
    }
    if (email && !isEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please provide a valid email address.' });
    }

    const dedupeKey = 'fit:' + crypto.createHash('sha256')
      .update(JSON.stringify({ name, phone, service, slot }))
      .digest('hex');
    const dup = await store.getDuplicate(dedupeKey);
    if (dup) {
      return sendJson(res, 200, { ok: true, duplicate: true, fitting: { refId: dup.refId, status: dup.status } });
    }

    const refId = 'FIT-' + crypto.randomInt(1000, 9999);
    const record = await store.appendFitting({
      refId,
      createdAt: new Date().toISOString(),
      status: 'Requested — Awaiting WhatsApp Confirmation',
      name, phone, email, service, slot, notes
    });
    await store.setDuplicate(dedupeKey, record);
    return sendJson(res, 201, { ok: true, fitting: { refId: record.refId, status: record.status } });
  } catch (e) {
    return handleError(res, e);
  }
}

async function handleContact(req, res, store) {
  if (!(await preflightWrite(req, res, store))) return;
  try {
    const body = await readJsonBody(req);
    if (cleanStr(body.website, 50)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid submission.' });
    }
    const name = cleanStr(body.name, 100);
    const contact = cleanStr(body.contact, 120);
    const topic = cleanStr(body.topic, 80);
    const message = cleanStr(body.message, 1000);
    if (!name || !contact || message.length < 8) {
      return sendJson(res, 400, { ok: false, error: 'Please complete your name, contact, and message (at least 8 characters).' });
    }
    const refId = 'MSG-' + crypto.randomInt(1000, 9999);
    const record = await store.appendEnquiry({
      refId,
      createdAt: new Date().toISOString(),
      name, contact, topic, message
    });
    return sendJson(res, 201, { ok: true, enquiry: { refId: record.refId } });
  } catch (e) {
    return handleError(res, e);
  }
}

async function handleNewsletter(req, res, store) {
  if (!(await preflightWrite(req, res, store))) return;
  try {
    const body = await readJsonBody(req);
    if (cleanStr(body.website, 50)) {
      return sendJson(res, 400, { ok: false, error: 'Invalid submission.' });
    }
    const email = cleanStr(body.email, 120).toLowerCase();
    if (!isEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
    }
    await store.addNewsletter(email);
    return sendJson(res, 201, { ok: true });
  } catch (e) {
    return handleError(res, e);
  }
}

module.exports = {
  CATALOGUE_PRICES,
  securityHeaders,
  sendJson,
  handleHealth,
  handleOrders,
  handleFittings,
  handleContact,
  handleNewsletter
};
