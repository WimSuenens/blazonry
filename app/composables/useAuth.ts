import { startAuthentication, startRegistration } from '@simplewebauthn/browser'

export interface SessionUser { id: string, email: string, name: string, role: 'admin' | 'owner' | 'collaborator' }
interface SessionState { loaded: boolean, setupNeeded: boolean, user: SessionUser | null }

// What the server said, in the language the person reads, when this app has it.
export function useServerText() {
  const { $i18n } = useNuxtApp()
  return (said: string) => typeset(serverText(said, $i18n.locale.value, (heading) => {
    const key = `sections.${sectionKey(heading)}`
    return $i18n.te(key) ? $i18n.t(key) : heading
  }))
}

// A call to this installation's own API. A failure carries the server's sentence, which the page shows.
export async function api<T>(url: string, options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE', body?: unknown } = {}): Promise<T> {
  try {
    const answer = await $fetch<T>(url, { method: options.method ?? 'GET', body: options.body as never, headers: useRequestHeaders(['cookie']) }) as T
    if (options.method && options.method !== 'GET' && url.startsWith('/api/projects/')) projectChanged()
    return answer
  } catch (error) {
    const e = error as { data?: { statusMessage?: string }, statusMessage?: string }
    const said = e.data?.statusMessage ?? e.statusMessage ?? 'Something went wrong. Try again.'
    throw new Error(useServerText()(said), { cause: error })
  }
}

// The browser's own words about a passkey are English, technical and end in a link. The person gets a sentence.
async function withPasskey<T>(ask: () => Promise<T>, say: (key: string) => string): Promise<T> {
  try {
    return await ask()
  } catch (error) {
    const known = { NotAllowedError: 'passkey.notAllowed', InvalidStateError: 'passkey.already' }[(error as Error).name]
    throw new Error(say(known ?? 'passkey.other'), { cause: error })
  }
}

export function useAuth() {
  const { $i18n } = useNuxtApp()
  const say = (key: string) => $i18n.t(key)
  const state = useState<SessionState>('session', () => ({ loaded: false, setupNeeded: false, user: null }))
  const localePath = useLocalePath()

  async function refresh() {
    const session = await api<{ setupNeeded: boolean, user: SessionUser | null }>('/api/session')
    state.value = { loaded: true, ...session }
  }

  const homeFor = (user: SessionUser) => localePath(user.role === 'admin' ? '/admin' : '/projects')

  // Where a person arrives after signing in: with one project, straight at its next step.
  async function arrival(user: SessionUser): Promise<string> {
    if (user.role === 'admin') return homeFor(user)
    const projects = await api<{ id: string }[]>('/api/projects').catch(() => [])
    if (projects.length !== 1) return homeFor(user)
    const id = projects[0]!.id
    const { next } = await api<{ next: Journey['next'] }>(`/api/projects/${id}/journey`).catch(() => ({ next: null }))
    return localePath(next ? stepPath(id, next) : `/projects/${id}`)
  }

  // Create a passkey on this device: ask the server for options, let the browser make the credential, send it back.
  async function register<T>(optionsUrl: string, optionsBody: unknown, verifyUrl: string, verifyBody: Record<string, unknown> = {}): Promise<T> {
    const optionsJSON = await api<never>(optionsUrl, { method: 'POST', body: optionsBody })
    const response = await withPasskey(() => startRegistration({ optionsJSON }), say)
    return api<T>(verifyUrl, { method: 'POST', body: { response, ...verifyBody } })
  }

  async function signIn(): Promise<SessionUser> {
    const optionsJSON = await api<never>('/api/login/options', { method: 'POST', body: {} })
    const response = await withPasskey(() => startAuthentication({ optionsJSON }), say)
    const user = await api<SessionUser>('/api/login/verify', { method: 'POST', body: { response } })
    state.value = { loaded: true, setupNeeded: false, user }
    return user
  }

  async function signOut() {
    await api('/api/logout', { method: 'POST', body: {} })
    state.value = { loaded: true, setupNeeded: false, user: null }
    await navigateTo(localePath('/'))
  }

  function signedIn(user: SessionUser) {
    state.value = { loaded: true, setupNeeded: false, user }
  }

  return { state, user: computed(() => state.value.user), refresh, register, signIn, signOut, signedIn, homeFor, arrival }
}
