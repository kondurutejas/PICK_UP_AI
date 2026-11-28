/* In-memory sliding-window rate limiter.
   For production, swap the Map for Redis (e.g. ioredis). */

interface RateLimitEntry { timestamps: number[] }

const buckets = new Map<string, RateLimitEntry>();

// Evict old entries every 5 minutes to prevent memory leak
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const cutoff = Date.now() - 600_000; // 10 min
    buckets.forEach((entry, key) => {
      entry.timestamps = entry.timestamps.filter(t => t > cutoff);
      if (!entry.timestamps.length) buckets.delete(key);
    });
  }, 300_000);
}

interface RateLimitOptions {
  /** Unique key for the bucket (e.g. `login:${ip}`) */
  key: string;
  /** Maximum number of requests in the window */
  limit: number;
  /** Window size in seconds (default: 60) */
  windowSeconds?: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number | null;
}

export function checkRateLimit(opts: RateLimitOptions): RateLimitResult {
  const { key, limit, windowSeconds = 60 } = opts;
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  let entry = buckets.get(key);
  if (!entry) { entry = { timestamps: [] }; buckets.set(key, entry); }

  // Drop expired timestamps
  entry.timestamps = entry.timestamps.filter(t => t > now - windowMs);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0];
    const retryAfterSeconds = Math.ceil((oldest + windowMs - now) / 1000);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  entry.timestamps.push(now);
  return { allowed: true, remaining: limit - entry.timestamps.length, retryAfterSeconds: null };
}
