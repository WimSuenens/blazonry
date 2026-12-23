// Says when the page answers to the visitor: before this, a field that was filled is emptied again by hydration and a
// click on a form button submits nothing. Tests and the verification skill wait for it after opening a page.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    document.documentElement.dataset.hydrated = 'true'
  })
})
