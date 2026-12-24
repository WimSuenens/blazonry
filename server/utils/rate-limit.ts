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

// Who is asking. `X-Forwarded-For` is whatever the client chooses to send, so it counts only when the installation says a
// proxy is in front, and then only its last value: the one the proxy itself added.
export function clientIp(forwardedFor: string | undefined, remote: string | undefined, trustProxy: boolean): string {
  const added = trustProxy ? forwardedFor?.split(',').pop()?.trim() : undefined
  return added || remote || 'unknown'
}

export function limit(event: Parameters<typeof getRequestIP>[0], name: string, max = 10, windowMs = 60_000) {
  const ip = clientIp(getRequestHeader(event, 'x-forwarded-for'), getRequestIP(event), process.env.BLAZONRY_TRUST_PROXY === 'true')
  if (!allow(`${name}:${ip}`, max, windowMs)) throw createError({ statusCode: 429, statusMessage: 'Too many attempts. Wait a minute.' })
}
