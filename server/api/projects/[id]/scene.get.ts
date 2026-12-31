import { sceneOf } from '../../../interview/scene'

// The first encounter with the brand, as far as it is decided. Whoever may read the project may read it.
export default defineEventHandler((event) => {
  const { project } = loadProject(event, requireUser(event))
  return sceneOf(useStore(), project)
})
