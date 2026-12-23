// A passkey has no secret to guess, so this only keeps the table of open challenges small: 60 a minute per address.
export default defineEventHandler((event) => {
  limit(event, 'login', 60)
  return authenticationOptions(event)
})
