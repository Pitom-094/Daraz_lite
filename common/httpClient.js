/**
 * Resilient JSON HTTP client for service-to-service calls.
 *  - Per-request timeout (default 8s) so a slow service can't hang the caller
 *  - Automatic retries with exponential backoff on network errors, timeouts and 502/503/504
 *    (only use retries > 0 for requests that are idempotent, e.g. carry an idempotency key)
 *  - Propagates x-request-id for tracing a request across all 3 organisations
 *
 * Returns { ok, status, data }. Throws an Error with code
 * 'UPSTREAM_TIMEOUT' or 'UPSTREAM_UNAVAILABLE' if the service could not be reached.
 */
const RETRYABLE_STATUS = new Set([502, 503, 504]);

async function httpRequest(url, { method = 'GET', body, headers = {}, timeoutMs = 8000, retries = 0, requestId } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(requestId ? { 'x-request-id': requestId } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });

      let data = {};
      try {
        data = await res.json();
      } catch {}

      if (RETRYABLE_STATUS.has(res.status) && attempt < retries) {
        await backoff(attempt);
        continue;
      }
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
      lastErr = new Error(
        timedOut
          ? `timed out after ${timeoutMs}ms`
          : err.cause?.code || err.message || 'connection failed'
      );
      lastErr.code = timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNAVAILABLE';
      if (attempt < retries) {
        await backoff(attempt);
        continue;
      }
    }
  }
  throw lastErr;
}

function backoff(attempt) {
  const ms = 150 * 2 ** attempt + Math.floor(Math.random() * 100); // 150ms, 300ms, 600ms (+ jitter)
  return new Promise((r) => setTimeout(r, ms));
}

module.exports = { httpRequest };
