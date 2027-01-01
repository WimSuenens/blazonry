// The logo as an image for Office programs, made here because a browser draws its letters in the font of the brand. It
// happens once per logo, when its owner opens a page that offers the files; without it they carry the name in letters.
interface Todo { key: string, svg: string, width: number, height: number }

const pause = (ms: number) => new Promise(done => setTimeout(done, ms))

async function paint({ svg, width, height }: Todo): Promise<string> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const context = canvas.getContext('2d')!
    // WebKit can paint a drawing before the font inside it is ready: paint once, wait, and paint again.
    for (const wait of [0, 250]) {
      await pause(wait)
      const image = Object.assign(new Image(), { src: url })
      await image.decode()
      context.clearRect(0, 0, width, height)
      context.drawImage(image, 0, 0, width, height)
    }
    return canvas.toDataURL('image/png').split(',')[1]!
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function makeLogoImage(projectId: string): Promise<void> {
  try {
    const { todo } = await api<{ todo: Todo | null }>(`/api/projects/${projectId}/templates/mark`)
    if (todo) await api(`/api/projects/${projectId}/templates/mark`, { method: 'PUT', body: { key: todo.key, png: await paint(todo) } })
  } catch { /* the files are made without the image, and the page says so */ }
}
