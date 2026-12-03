'use strict';

/**
 * Persistent storage adapter for Vercel Serverless Functions.
 * Uses Upstash Redis REST API (via native fetch, zero npm dependencies).
 * Never falls back to ephemeral serverless /tmp files on Vercel.
 */
function createUpstashStore(url, token) {
  const baseUrl = String(url).replace(/\/+$/, '');

  async function cmd(args) {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args)
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.error) {
      throw new Error((data && data.error) || `Storage request failed (${res.status})`);
    }
    return data.result;
  }

  return {
    mode: 'upstash-redis',
    isPersistent: true,
    async isRateLimited(ip) {
      const key = `suitup:rl:${ip}`;
      const count = await cmd(['INCR', key]);
      if (count === 1) await cmd(['EXPIRE', key, 60]);
      return count > 25;
    },
    async getDuplicate(key) {
      const raw = await cmd(['GET', `suitup:dedupe:${key}`]);
      if (!raw) return null;
      try { return JSON.parse(raw); } catch (e) { return null; }
    },
    async setDuplicate(key, record) {
      await cmd(['SET', `suitup:dedupe:${key}`, JSON.stringify(record), 'EX', '15']);
    },
    async orderExists(orderNo) {
      const hit = await cmd(['SISMEMBER', 'suitup:orderNos', orderNo]);
      return Boolean(hit);
    },
    async appendOrder(record) {
      await cmd(['SADD', 'suitup:orderNos', record.orderNo]);
      await cmd(['LPUSH', 'suitup:orders', JSON.stringify(record)]);
      return record;
    },
    async appendFitting(record) {
      await cmd(['LPUSH', 'suitup:fittings', JSON.stringify(record)]);
      return record;
    },
    async appendEnquiry(record) {
      await cmd(['LPUSH', 'suitup:enquiries', JSON.stringify(record)]);
      return record;
    },
    async addNewsletter(email) {
      const added = await cmd(['SADD', 'suitup:newsletter_emails', email]);
      if (added) {
        await cmd(['LPUSH', 'suitup:newsletter', JSON.stringify({ email, createdAt: new Date().toISOString() })]);
      }
      return Boolean(added);
    }
  };
}

function createUnconfiguredStore() {
  return {
    mode: 'unconfigured',
    isPersistent: false,
    async isRateLimited() { return false; },
    async getDuplicate() { return null; },
    async setDuplicate() {},
    async orderExists() { return false; },
    async appendOrder() {
      const err = new Error('Persistent database not configured yet. Please confirm via WhatsApp (+233 20 910 5097).');
      err.status = 503;
      err.code = 'STORAGE_NOT_CONFIGURED';
      throw err;
    },
    async appendFitting() {
      const err = new Error('Persistent database not configured yet. Please confirm via WhatsApp (+233 20 910 5097).');
      err.status = 503;
      err.code = 'STORAGE_NOT_CONFIGURED';
      throw err;
    },
    async appendEnquiry() {
      const err = new Error('Persistent database not configured yet. Please confirm via WhatsApp (+233 20 910 5097).');
      err.status = 503;
      err.code = 'STORAGE_NOT_CONFIGURED';
      throw err;
    },
    async addNewsletter() {
      const err = new Error('Persistent database not configured yet. Please follow @_suitupgh or WhatsApp 020 910 5097.');
      err.status = 503;
      err.code = 'STORAGE_NOT_CONFIGURED';
      throw err;
    }
  };
}

function getVercelStore() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (url && token) return createUpstashStore(url, token);
  return createUnconfiguredStore();
}

module.exports = {
  createUpstashStore,
  createUnconfiguredStore,
  getVercelStore
};
