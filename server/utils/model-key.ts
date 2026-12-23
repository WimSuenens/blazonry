import { openKey } from './crypto'
import { installationSecret } from './secret'
import { useStore } from './db'

export const FALLBACK_SETTING = 'fallback_to_installation_key'

// Whether a user without a key slot may use the key the installation itself holds (the provider's environment variable).
export const fallbackEnabled = () => useStore().getSetting(FALLBACK_SETTING) !== 'false'

export type ModelKey = { source: 'slot', apiKey: string, version: string } | { source: 'installation' } | { source: 'none' }

// The key a user's model calls run with. It is read here, on the server, and goes to the model provider and nowhere else.
export function modelKeyFor(userId: string): ModelKey {
  const slot = useStore().getKeySlot(userId)
  if (slot) return { source: 'slot', apiKey: openKey(installationSecret(), userId, slot), version: slot.updatedAt }
  return fallbackEnabled() ? { source: 'installation' } : { source: 'none' }
}
