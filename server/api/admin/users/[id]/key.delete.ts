export default defineEventHandler((event) => {
  requireUser(event, 'admin')
  useStore().deleteKeySlot(getRouterParam(event, 'id')!)
  return { hasKey: false }
})
