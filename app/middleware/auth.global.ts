// Each page says who may open it: definePageMeta({ auth: 'public' | 'user' | 'owner' | 'admin' }). The default is a
// signed-in user. The server checks again on every request: this only sends people to the right page.
declare module '#app' {
  interface PageMeta { auth?: 'public' | 'user' | 'owner' | 'admin' }
}

export default defineNuxtRouteMiddleware(async (to) => {
  // The marketing pages are built once, for everybody. Who is signed in is known only to the browser that asks.
  if (import.meta.server && import.meta.prerender) return
  const { state, refresh, homeFor } = useAuth()
  const localePath = useLocalePath()
  if (!state.value.loaded) await refresh()
  const { user, setupNeeded } = state.value
  const need = to.meta.auth ?? 'user'

  if (setupNeeded && need !== 'public') return navigateTo(localePath('/setup'))
  if (need === 'public') return
  if (!user) return navigateTo(localePath({ path: '/login', query: { next: to.fullPath } }))
  if ((need === 'admin' && user.role !== 'admin') || (need === 'owner' && user.role !== 'owner')) return navigateTo(homeFor(user))
})
