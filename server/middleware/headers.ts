// What every response says to the browser about itself. Routes that serve a drawing or a built page set a stricter
// content-security-policy of their own, and keep it.
export default defineEventHandler((event) => {
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'referrer-policy', 'same-origin')
  setHeader(event, 'x-frame-options', 'SAMEORIGIN')
  setHeader(event, 'permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()')
})
