import type { FontChoice } from '~~/server/interview/scene'

// The fonts of a brand: from the file the owner added, and before there is one from the letters of the open font, which
// the server looks up (server/presentation/open-fonts.ts). Each project has its own names, so none replaces another.
type Slot = 'heading' | 'body'
const WEIGHT = { heading: 600, body: 400 } as const

const loaded = new Set<string>()
// What became of the letters that were looked up, by name and weight. Only the browser writes here.
const found = reactive(new Map<string, 'loading' | 'ready' | 'missing'>())
// Rises when a font is ready: who measures text measures it again.
const ready = ref(0)

const bare = (family: string) => family.replace(/["'\\]/g, '')
const letters = (family: string, slot: Slot) => `letters-${bare(family)}-${WEIGHT[slot]}`

// The app carries a few open fonts of its own.
function carried(family: string, weight: number) {
  return [...document.fonts].some((f) => {
    const [from, to = from] = f.weight.split(' ').map(w => (w === 'normal' ? 400 : Number(w))) as [number, number?]
    return bare(f.family) === bare(family) && ((weight >= from && weight <= to!) || (weight >= 600 && from >= 600))
  })
}

async function lookUp(family: string, slot: Slot) {
  const name = letters(family, slot)
  if (found.has(name)) return
  if (carried(family, WEIGHT[slot])) return found.set(name, 'ready')
  found.set(name, 'loading')
  try {
    const res = await fetch(`/api/fonts/${encodeURIComponent(family)}?weight=${WEIGHT[slot]}`)
    if (res.status !== 200) throw new Error('no letters')
    document.fonts.add(await new FontFace(name, await res.arrayBuffer(), { weight: '100 900' }).load())
    found.set(name, 'ready')
    ready.value++
  } catch {
    found.set(name, 'missing')
  }
}

const inSlot = (fonts: FontChoice[], slot: Slot) => fonts.find(f => f.role === slot) ?? fonts[slot === 'heading' ? 0 : 1] ?? fonts[0]

// `fonts`: every set that is on the screen, the one of the brand and the ones to choose from.
export function useBrandFonts(projectId: () => string, sets: () => FontChoice[][]) {
  const face = (role: string) => `sheet-${projectId()}-${role}`
  watch(() => JSON.stringify(sets()), () => {
    if (!import.meta.client) return
    for (const fonts of sets()) {
      for (const slot of ['heading', 'body'] as const) {
        const font = inSlot(fonts, slot)
        if (font && !font.file && (font.licence ?? 'open') === 'open') lookUp(font.family, slot)
      }
      for (const { role } of fonts.filter(f => f.file && !loaded.has(face(f.role)))) {
        const name = face(role)
        loaded.add(name)
        new FontFace(name, `url(/api/projects/${projectId()}/fonts/${encodeURIComponent(role)}/file)`, { weight: '100 900' }).load().then((f) => {
          document.fonts.add(f)
          ready.value++
        }).catch(() => loaded.delete(name))
      }
    }
  }, { immediate: true })
  const stack = (fonts: FontChoice[], slot: Slot) => {
    const font = inSlot(fonts, slot)
    return font ? `${font.file ? `"${face(font.role)}"` : `"${letters(font.family, slot)}"`}, "${bare(font.family)}", ${font.fallback ?? 'sans-serif'}` : undefined
  }
  // The families that are drawn in another typeface, because their letters cannot be had.
  const missing = (fonts: FontChoice[]) => [...new Set((['heading', 'body'] as const).flatMap((slot) => {
    const font = inSlot(fonts, slot)
    return font && !font.file && found.get(letters(font.family, slot)) === 'missing' ? [font.family] : []
  }))]
  return { ready, stack, missing }
}
