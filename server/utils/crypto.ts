import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto'

// A random token for a link or a cookie. Only its hash is stored, so a copy of the database holds no usable token.
export const newToken = () => randomBytes(32).toString('base64url')
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export function safeEqual(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

export interface Sealed { nonce: Buffer, ciphertext: Buffer }

// A key slot is sealed with AES-256-GCM under a key derived from the installation secret. The user's id is the
// associated data, so a slot copied into another user's row does not open.
function slotKey(secret: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, 'blazonry', 'key-slots', 32))
}

export function sealKey(secret: string, userId: string, plaintext: string): Sealed {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', slotKey(secret), nonce)
  cipher.setAAD(Buffer.from(userId))
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return { nonce, ciphertext: Buffer.concat([body, cipher.getAuthTag()]) }
}

export function openKey(secret: string, userId: string, sealed: Sealed): string {
  const decipher = createDecipheriv('aes-256-gcm', slotKey(secret), sealed.nonce)
  decipher.setAAD(Buffer.from(userId))
  decipher.setAuthTag(sealed.ciphertext.subarray(-16))
  return Buffer.concat([decipher.update(sealed.ciphertext.subarray(0, -16)), decipher.final()]).toString('utf8')
}
