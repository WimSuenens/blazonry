import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { createStore, migrate } from './store'
import type { Store } from './store'

// The installation's data (database, secret) lives in one folder, meant to be one volume.
export const dataDir = () => path.resolve(process.env.BLAZONRY_DATA_DIR || '.data')

let store: Store | undefined

export function useStore(): Store {
  if (!store) {
    fs.mkdirSync(dataDir(), { recursive: true })
    const db = new DatabaseSync(path.join(dataDir(), 'blazonry.db'))
    db.exec('PRAGMA journal_mode = WAL')
    migrate(db)
    store = createStore(db)
  }
  return store
}
