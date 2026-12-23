import type { BrowserContext, Page } from '@playwright/test'

// A passkey device that needs no person: Chrome's virtual authenticator, with user verification always passing.
export async function addAuthenticator(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true }
  })
  return { cdp, authenticatorId }
}

export const SETUP_TOKEN = 'e2e-setup-token'
export const OWNER_STATE = 'tests/e2e/.auth/owner.json'
export const COLLABORATOR_STATE = 'tests/e2e/.auth/collaborator.json'
