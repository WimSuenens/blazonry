// A small in-memory limiter for the routes that take a secret or start a login. One process, one installation.
const hits = new Map<string, number[]>()

export function allow(key: string, max: number, windowMs: number, at = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter(t => at - t < windowMs)
  if (recent.length >= max) {
    hits.set(key, recent)
    return false
  }
  hits.set(key, [...recent, at])
  return true
}

export function limit(event: Parameters<typeof getRequestIP>[0], name: string, max = 10, windowMs = 60_000) {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  if (!allow(`${name}:${ip}`, max, windowMs)) throw createError({ statusCode: 429, statusMessage: 'Too many attempts. Wait a minute.' })
}
