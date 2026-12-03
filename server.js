/*!
 * SUIT UP! Ghana — Local Development Node.js Server
 * Shares exact API validation/security handlers with Vercel Serverless Functions (api/*.js).
 * Uses Upstash Redis if UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set,
 * otherwise uses local dev JSON files under server-data/ (never used on Vercel).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const {
  securityHeaders,
  sendJson,
  handleHealth,
  handleOrders,
  handleFittings,
  handleContact,
  handleNewsletter
} = require('./api/_lib/core');
const { createUpstashStore } = require('./api/_lib/store');

const PORT = parseInt(process.env.PORT, 10) || 8765;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = path.resolve(__dirname);
const DATA_DIR = path.join(ROOT, 'server-data');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function createLocalDevStore(dataDir) {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const rateBuckets = new Map();
  const recentSubmissions = new Map();

  function readStore(file) {
    const p = path.join(dataDir, file);
    try {
      if (!fs.existsSync(p)) return [];
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeStoreAtomic(file, list) {
    const target = path.join(dataDir, file);
    const tmp = target + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
    fs.renameSync(tmp, target);
  }

  function appendStore(file, record) {
    const list = readStore(file);
    list.unshift(record);
    writeStoreAtomic(file, list);
    return record;
  }

  return {
    mode: 'local-json-dev',
    isPersistent: true,
    async isRateLimited(ip) {
      const now = Date.now();
      const hits = (rateBuckets.get(ip) || []).filter(ts => now - ts < 60000);
      if (hits.length >= 25) {
        rateBuckets.set(ip, hits);
        return true;
      }
      hits.push(now);
      rateBuckets.set(ip, hits);
      return false;
    },
    async getDuplicate(key) {
      const entry = recentSubmissions.get(key);
      if (!entry) return null;
      if (Date.now() - entry.ts > 15000) {
        recentSubmissions.delete(key);
        return null;
      }
      return entry.record;
    },
    async setDuplicate(key, record) {
      recentSubmissions.set(key, { ts: Date.now(), record });
      if (recentSubmissions.size > 500) {
        const firstKey = recentSubmissions.keys().next().value;
        recentSubmissions.delete(firstKey);
      }
    },
    async orderExists(orderNo) {
      return readStore('orders.json').some(o => o.orderNo === orderNo);
    },
    async appendOrder(record) {
      return appendStore('orders.json', record);
    },
    async appendFitting(record) {
      return appendStore('fittings.json', record);
    },
    async appendEnquiry(record) {
      return appendStore('enquiries.json', record);
    },
    async addNewsletter(email) {
      const list = readStore('newsletter.json');
      if (list.some(x => x.email === email)) return false;
      appendStore('newsletter.json', { email, createdAt: new Date().toISOString() });
      return true;
    }
  };
}

const activeStore = (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
  ? createUpstashStore(process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN)
  : createLocalDevStore(DATA_DIR);

async function handleApi(req, res, pathname) {
  if (pathname === '/api/health') return handleHealth(req, res, activeStore);
  if (pathname === '/api/orders') return handleOrders(req, res, activeStore);
  if (pathname === '/api/fittings') return handleFittings(req, res, activeStore);
  if (pathname === '/api/contact') return handleContact(req, res, activeStore);
  if (pathname === '/api/newsletter') return handleNewsletter(req, res, activeStore);
  return sendJson(res, 404, { ok: false, error: 'API endpoint not found' });
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, securityHeaders());
    return res.end('Method Not Allowed');
  }
  let rel = pathname === '/' ? '/index.html' : pathname;
  try { rel = decodeURIComponent(rel); } catch (e) { res.writeHead(400, securityHeaders()); return res.end('Bad Request'); }

  const safePath = path.resolve(ROOT, '.' + rel);
  if (safePath !== ROOT && !safePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403, securityHeaders());
    return res.end('Forbidden');
  }

  const baseName = path.basename(safePath);
  const relFromRoot = path.relative(ROOT, safePath);
  const pathSegments = relFromRoot.split(path.sep).filter(Boolean);
  if (
    pathSegments.some(seg => seg.startsWith('.')) ||
    relFromRoot === 'server-data' ||
    relFromRoot.startsWith('server-data' + path.sep) ||
    relFromRoot === 'api' ||
    relFromRoot.startsWith('api' + path.sep) ||
    relFromRoot === 'server.js' ||
    baseName.endsWith('.docx')
  ) {
    res.writeHead(403, securityHeaders());
    return res.end('Forbidden');
  }

  fs.stat(safePath, (err, stat) => {
    if (err || !stat.isFile()) {
      const fallback404 = path.join(ROOT, '404.html');
      fs.readFile(fallback404, (e404, buf) => {
        res.writeHead(404, securityHeaders({ 'Content-Type': 'text/html; charset=utf-8' }));
        res.end(e404 ? 'Not Found' : buf);
      });
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    const total = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      if (isNaN(start) || isNaN(end) || start < 0 || start > end || end >= total) {
        res.writeHead(416, securityHeaders({ 'Content-Range': `bytes */${total}` }));
        return res.end();
      }
      res.writeHead(206, securityHeaders({
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType
      }));
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(safePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, securityHeaders({
      'Content-Type': contentType,
      'Content-Length': total,
      'Accept-Ranges': 'bytes'
    }));
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(safePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      return handleApi(req, res, urlObj.pathname);
    }
    return serveStatic(req, res, urlObj.pathname);
  } catch (e) {
    res.writeHead(400, securityHeaders());
    return res.end('Bad Request');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SUIT UP! Ghana server listening on http://${HOST}:${PORT} (${activeStore.mode})`);
});
