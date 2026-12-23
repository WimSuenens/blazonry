// What a stopped interview says. The raw text comes from two places: the stream (the model provider's error) and the
// HTTP client (`HTTP 403: {json}`). A person reads the message of the server, or the plain reason for a refused key.
export function explainStop(raw: string): { kind: 'key' | 'text', text: string } {
  const http = /^HTTP (\d+): (.*)$/s.exec(raw)
  if (http) {
    try {
      const body = JSON.parse(http[2]!) as { statusMessage?: string, message?: string }
      const said = body.statusMessage ?? body.message
      if (said) return { kind: 'text', text: said }
    } catch {
      // not JSON: fall through to the plain text
    }
  }
  if (/invalid x-api-key|incorrect api key|authentication_error|unauthorized/i.test(raw)) return { kind: 'key', text: raw }
  return { kind: 'text', text: raw }
}
