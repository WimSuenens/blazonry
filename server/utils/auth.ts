import type { H3Event } from 'h3'
import type { Role } from './access'
import { SESSION_DAYS } from './store'
import type { User } from './store'
import { useStore } from './db'

const COOKIE = 'blazonry_session'
const secure = (event: H3Event) => getRequestURL(event, { xForwardedProto: true }).protocol === 'https:'

export function startSession(event: H3Event, userId: string) {
  const token = useStore().createSession(userId)
  setCookie(event, COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: secure(event), path: '/', maxAge: SESSION_DAYS * 86_400 })
}

export function endSession(event: H3Event) {
  const token = getCookie(event, COOKIE)
  if (token) useStore().deleteSession(token)
  deleteCookie(event, COOKIE, { path: '/' })
}

export function currentUser(event: H3Event): User | undefined {
  const token = getCookie(event, COOKIE)
  return token ? useStore().userForSession(token) : undefined
}

// A route that needs a signed-in user, and optionally one of these roles.
export function requireUser(event: H3Event, ...roles: Role[]): User {
  const user = currentUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in first' })
  if (roles.length && !roles.includes(user.role)) throw createError({ statusCode: 403, statusMessage: 'Not allowed' })
  return user
}
