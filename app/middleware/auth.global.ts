// Each page says who may open it: definePageMeta({ auth: 'public' | 'user' | 'owner' | 'admin' }). The default is a
// signed-in user. The server checks again on every request: this only sends people to the right page.
declare module '#app' {
  interface PageMeta { auth?: 'public' | 'user' | 'owner' | 'admin', marketing?: boolean }
}

export default defineNuxtRouteMiddleware(async (to) => {
  const { state, refresh, homeFor } = useAuth()
  const localePath = useLocalePath()
  if (!state.value.loaded) await refresh()
  const { user, setupNeeded } = state.value
  const need = to.meta.auth ?? 'user'

  // Without a marketing page the front door opens the app: the person's own start, or signing in.
  if (to.meta.marketing && !useRuntimeConfig().public.marketing) {
    return navigateTo(setupNeeded ? localePath('/setup') : user ? homeFor(user) : localePath('/login'))
  }
  if (setupNeeded && need !== 'public') return navigateTo(localePath('/setup'))
  if (need === 'public') return
  if (!user) return navigateTo(localePath({ path: '/login', query: { next: to.fullPath } }))
  if ((need === 'admin' && user.role !== 'admin') || (need === 'owner' && user.role !== 'owner')) return navigateTo(homeFor(user))
})
