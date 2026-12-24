import { recoverAdmin } from '../utils/admin-recovery'
import { dataDir, useStore } from '../utils/db'
import { installationSecret, setupToken } from '../utils/secret'

// On start: open the database (migrations run), make sure the secret exists, and say how to set up a new installation.
export default defineNitroPlugin(() => {
  const store = useStore()
  installationSecret()
  const link = recoverAdmin(store, dataDir(), process.env.BLAZONRY_ORIGIN || `http://localhost:${process.env.PORT || 3000}`)
  if (link) console.log(`\n  A recovery link for the administrator. It works once and for seven days:\n\n    ${link}\n`)
  if (!store.adminExists()) {
    console.log(`\n  Blazonry has no admin yet. Open /setup and enter this setup token:\n\n    ${setupToken()}\n`)
  }
})
