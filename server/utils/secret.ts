import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { dataDir } from './db'

let secret: string | undefined

// The installation secret seals the key slots. BLAZONRY_SECRET sets it; without it one is made on the first start and
// kept in the data folder (mode 0600). Losing it makes every key slot unreadable: the admin sets them again.
export function installationSecret(): string {
  if (secret) return secret
  const fromEnv = process.env.BLAZONRY_SECRET
  if (fromEnv) {
    if (fromEnv.length < 32) throw new Error('BLAZONRY_SECRET must be at least 32 characters')
    return (secret = fromEnv)
  }
  const file = path.join(dataDir(), 'secret.key')
  fs.mkdirSync(dataDir(), { recursive: true })
  if (!fs.existsSync(file)) fs.writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' })
  return (secret = fs.readFileSync(file, 'utf8').trim())
}

let setup: string | undefined

// Whoever holds this token may create the admin: the first visitor of a new installation cannot take it over.
export function setupToken(): string {
  return (setup ??= process.env.BLAZONRY_SETUP_TOKEN || randomBytes(18).toString('base64url'))
}
