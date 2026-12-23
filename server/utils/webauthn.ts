import type { H3Event } from 'h3'
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server'
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server'
import { useStore } from './db'
import type { Credential } from './store'

const CHALLENGE_COOKIE = 'blazonry_challenge'

// The relying party is this installation: its host name, and the origin the browser reports. BLAZONRY_ORIGIN pins it
// when the app sits behind a proxy that does not forward the host.
export function relyingParty(event: H3Event) {
  const origin = process.env.BLAZONRY_ORIGIN || getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  return { rpName: 'Blazonry', rpID: new URL(origin).hostname, origin }
}

function remember(event: H3Event, kind: string, challenge: string, payload: unknown) {
  const id = useStore().saveChallenge(kind, challenge, payload)
  setCookie(event, CHALLENGE_COOKIE, id, { httpOnly: true, sameSite: 'strict', path: '/api', maxAge: 300, secure: getRequestURL(event, { xForwardedProto: true }).protocol === 'https:' })
}

function recall(event: H3Event, kind: string) {
  const id = getCookie(event, CHALLENGE_COOKIE)
  deleteCookie(event, CHALLENGE_COOKIE, { path: '/api' })
  const found = id ? useStore().takeChallenge(id, kind) : undefined
  if (!found) throw createError({ statusCode: 400, statusMessage: 'The passkey request expired. Start again.' })
  return found
}

export async function registrationOptions(event: H3Event, kind: string, user: { id: string, email: string, name: string }, payload: unknown, existing: Credential[] = []) {
  const rp = relyingParty(event)
  const options = await generateRegistrationOptions({
    rpName: rp.rpName,
    rpID: rp.rpID,
    userName: user.email,
    userDisplayName: user.name,
    userID: new TextEncoder().encode(user.id),
    attestationType: 'none',
    excludeCredentials: existing.map(c => ({ id: c.id, transports: (c.transports ?? undefined) as never })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }
  })
  remember(event, kind, options.challenge, payload)
  return options
}

export async function verifyRegistration(event: H3Event, kind: string, response: RegistrationResponseJSON) {
  const { challenge, payload } = recall(event, kind)
  const rp = relyingParty(event)
  let verification
  try {
    verification = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: rp.origin, expectedRPID: rp.rpID, requireUserVerification: false })
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'The passkey could not be verified.' })
  }
  if (!verification.verified || !verification.registrationInfo) throw createError({ statusCode: 400, statusMessage: 'The passkey could not be verified.' })
  const { credential } = verification.registrationInfo
  return { payload, credential: { id: credential.id, publicKey: credential.publicKey, counter: credential.counter, transports: credential.transports as string[] | undefined } }
}

export async function authenticationOptions(event: H3Event) {
  const options = await generateAuthenticationOptions({ rpID: relyingParty(event).rpID, userVerification: 'preferred' })
  remember(event, 'login', options.challenge, {})
  return options
}

export async function verifyAuthentication(event: H3Event, response: AuthenticationResponseJSON) {
  const { challenge } = recall(event, 'login')
  const rp = relyingParty(event)
  const store = useStore()
  const credential = store.getCredential(response.id)
  if (!credential) throw createError({ statusCode: 401, statusMessage: 'This passkey is not known here.' })
  let verification
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: false,
      credential: { id: credential.id, publicKey: credential.publicKey as never, counter: credential.counter, transports: (credential.transports ?? undefined) as never }
    })
  } catch {
    throw createError({ statusCode: 401, statusMessage: 'The passkey could not be verified.' })
  }
  if (!verification.verified) throw createError({ statusCode: 401, statusMessage: 'The passkey could not be verified.' })
  store.setCounter(credential.id, verification.authenticationInfo.newCounter)
  const user = store.getUser(credential.userId)
  if (!user || user.disabledAt) throw createError({ statusCode: 401, statusMessage: 'This account is not active.' })
  return user
}
