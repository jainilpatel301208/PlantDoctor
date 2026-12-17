/**
 * Cloudflare Worker proxy for PlantDoctor AI (Dify backend + safe image URL fetch).
 *
 * Setup:
 * 1. Create a Cloudflare Worker and paste this file into it.
 * 2. In Worker Settings -> Variables and Secrets, add:
 *      - DIFY_API_KEY   (Secret: your Dify App API key, e.g. app-...)
 *      - DIFY_BASE_URL  (Optional Text, defaults to https://api.dify.ai/v1)
 * 3. Deploy and set WORKER_URL in script.js to your *.workers.dev URL.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function isBlockedHostname(hostname) {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.')
  ) {
    return true;
  }
  const m = host.match(/^172\.(\d+)\./);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    const url = new URL(request.url);
    const difyBase = (env.DIFY_BASE_URL || 'https://api.dify.ai/v1').replace(/\/+$/, '');
    const apiKey = env.DIFY_API_KEY;

    // 1. Proxy /upload -> Dify /files/upload (supports images & PDFs)
    if (url.pathname === '/upload') {
      if (!apiKey) return jsonResponse({ error: 'Missing DIFY_API_KEY on Worker' }, 500);
      try {
        const formData = await request.formData();
        const upstream = await fetch(`${difyBase}/files/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}` },
          body: formData,
        });
        const text = await upstream.text();
        return new Response(text, {
          status: upstream.status,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      } catch (err) {
        return jsonResponse({ error: err.message || 'Upload proxy error' }, 500);
      }
    }

    // 2. Proxy /chat -> Dify /chat-messages
    if (url.pathname === '/chat') {
      if (!apiKey) return jsonResponse({ error: 'Missing DIFY_API_KEY on Worker' }, 500);
      try {
        const body = await request.json();
        const upstream = await fetch(`${difyBase}/chat-messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        const text = await upstream.text();
        return new Response(text, {
          status: upstream.status,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      } catch (err) {
        return jsonResponse({ error: err.message || 'Chat proxy error' }, 500);
      }
    }

    // 3. Safe image URL proxy to bypass browser CORS when loading an image link
    if (url.pathname === '/fetch-image') {
      try {
        const { url: targetUrl } = await request.json();
        const parsed = new URL(targetUrl);
        if (!/^https?:$/i.test(parsed.protocol) || isBlockedHostname(parsed.hostname)) {
          return jsonResponse({ error: 'Disallowed image URL' }, 400);
        }

        const upstream = await fetch(parsed.href, {
          headers: { 'User-Agent': 'PlantDoctor-ImageFetcher/1.0' },
        });
        if (!upstream.ok) {
          return jsonResponse({ error: `Image host returned ${upstream.status}` }, 502);
        }

        const contentType = upstream.headers.get('Content-Type') || '';
        if (!contentType.toLowerCase().startsWith('image/')) {
          return jsonResponse({ error: 'URL did not return an image' }, 400);
        }

        const buf = await upstream.arrayBuffer();
        if (buf.byteLength > MAX_IMAGE_BYTES) {
          return jsonResponse({ error: 'Image exceeds 10 MB limit' }, 413);
        }

        return new Response(buf, {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            'Content-Type': contentType,
          },
        });
      } catch (err) {
        return jsonResponse({ error: err.message || 'Failed to fetch image URL' }, 400);
      }
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};
