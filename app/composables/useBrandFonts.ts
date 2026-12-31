interface Face { role: string, family: string, fallback?: string, file: boolean }

// The fonts of a brand, from the files the owner added. Each project has its own names, so none replaces another.
const loaded = new Set<string>()
export function useBrandFonts(projectId: () => string, fonts: () => Face[]) {
  const face = (role: string) => `sheet-${projectId()}-${role}`
  // Rises when a font is ready: who measures text measures it again.
  const ready = ref(0)
  watch(() => fonts().filter(f => f.file).map(f => f.role), (roles) => {
    if (!import.meta.client) return
    for (const role of roles.filter(r => !loaded.has(face(r)))) {
      const name = face(role)
      loaded.add(name)
      new FontFace(name, `url(/api/projects/${projectId()}/fonts/${encodeURIComponent(role)}/file)`, { weight: '100 900' }).load().then((f) => {
        document.fonts.add(f)
        ready.value++
      }).catch(() => loaded.delete(name))
    }
  }, { immediate: true })
  const family = (index: number) => {
    const font = fonts()[index] ?? fonts()[0]
    return font ? `"${face(font.role)}", "${font.family.replace(/["\\]/g, '')}", ${font.fallback ?? 'sans-serif'}` : null
  }
  return { ready, family }
}
