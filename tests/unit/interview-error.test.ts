import { describe, expect, it } from 'vitest'
import { explainStop } from '../../app/utils/interview-error'

describe('explainStop', () => {
  it('reads the server\'s own message out of an HTTP error', () => {
    const raw = 'HTTP 403: {"error":true,"url":"http://x/api","statusCode":403,"statusMessage":"No model key is set for you. Ask the admin.","message":"No model key is set for you. Ask the admin."}'
    expect(explainStop(raw)).toEqual({ kind: 'text', text: 'No model key is set for you. Ask the admin.' })
  })
  it('names a key the provider refused', () => {
    expect(explainStop('AI_APICallError: invalid x-api-key').kind).toBe('key')
    expect(explainStop('HTTP 401 authentication_error').kind).toBe('key')
  })
  it('leaves anything else as it is', () => {
    expect(explainStop('Network down')).toEqual({ kind: 'text', text: 'Network down' })
    expect(explainStop('HTTP 500: not json')).toEqual({ kind: 'text', text: 'HTTP 500: not json' })
  })
})
