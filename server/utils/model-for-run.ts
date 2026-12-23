// The model one person's interview runs on: their own key when the admin saved one, else the installation's, else
// nothing: the scripted model needs no key, a real one does.
export async function modelForRun(userId: string) {
  const modelId = process.env.BLAZONRY_MODEL
  const key = modelId ? modelKeyFor(userId) : { source: 'installation' as const }
  if (key.source === 'none') throw createError({ statusCode: 403, statusMessage: 'No model key is set for you. Ask the admin.' })
  return key.source === 'slot' ? { id: modelId as `${string}/${string}`, apiKey: key.apiKey } : undefined
}
