import fs from 'node:fs'
import path from 'node:path'
import type { Store } from './store'

export const RECOVERY_FILE = 'recover-admin'

// The way back for an administrator who lost every passkey. Only someone who can write in the data folder can ask for it:
// they put a file named `recover-admin` there and restart. The file is removed and one recovery link is made, so a later
// restart makes none.
export function recoverAdmin(store: Store, dataDir: string, origin: string): string | null {
  const file = path.join(dataDir, RECOVERY_FILE)
  if (!fs.existsSync(file)) return null
  fs.rmSync(file, { force: true })
  const admin = store.listUsers().find(u => u.role === 'admin')
  if (!admin) return null
  const { token } = store.createInvitation({ kind: 'recovery', email: admin.email, userId: admin.id, invitedBy: admin.id })
  return `${origin.replace(/\/$/, '')}/invite/${token}`
}
