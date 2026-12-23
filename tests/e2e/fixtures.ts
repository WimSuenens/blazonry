import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

// `page.goto` returns once the HTML is there; the page answers only after hydration. Filling a field or clicking a button
// before that loses the input, so every page opened here is waited for until the app says it is ready (plugins/hydrated.client.ts).
export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page)
    page.goto = (async (...args: Parameters<typeof goto>) => {
      const response = await goto(...args)
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true')
      return response
    }) as typeof page.goto
    await use(page)
  }
})
