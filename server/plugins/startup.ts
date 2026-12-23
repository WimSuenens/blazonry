import { useStore } from '../utils/db'
import { installationSecret, setupToken } from '../utils/secret'

// On start: open the database (migrations run), make sure the secret exists, and say how to set up a new installation.
export default defineNitroPlugin(() => {
  const store = useStore()
  installationSecret()
  if (!store.adminExists()) {
    console.log(`\n  Blazonry has no admin yet. Open /setup and enter this setup token:\n\n    ${setupToken()}\n`)
  }
})
