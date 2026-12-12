/**
 * Fixed-window, in-memory rate limiter. Returns 0 when the call is allowed,
 * otherwise the number of seconds until the visitor can try again.
 */
export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const visits = new Map<string, { count: number; resetAt: number }>();

  return (key: string, now = Date.now()): number => {
    // Drop expired windows so the map cannot grow without bound.
    if (visits.size > 1000) {
      for (const [k, v] of visits) if (v.resetAt <= now) visits.delete(k);
    }
    const entry = visits.get(key);
    if (!entry || entry.resetAt <= now) {
      visits.set(key, { count: 1, resetAt: now + windowMs });
      return 0;
    }
    if (entry.count >= max) return Math.ceil((entry.resetAt - now) / 1000);
    entry.count += 1;
    return 0;
  };
}
