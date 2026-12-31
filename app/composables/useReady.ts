// Does the page answer yet? The server sends it ready to read, but before the script runs a click is lost and a field that
// was filled is emptied again. The pages a person opens first, with nothing in the cache, wait for this.
export function useReady() {
  const ready = ref(false)
  onMounted(() => {
    ready.value = true
  })
  return ready
}
