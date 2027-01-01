import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { addAuthenticator, COLLABORATOR_STATE, OWNER_STATE, SETUP_TOKEN } from './authenticator'

// One installation, one story: the administrator sets it up, invites an owner, the owner invites a collaborator.
test.describe.configure({ mode: 'serial' })

const ADMIN = { name: 'Ada Admin', email: 'ada@example.org' }
const OWNER = { name: 'Olga Owner', email: 'olga@example.org' }
const HELPER = { name: 'Cas Collaborator', email: 'cas@example.org' }

async function newPerson(browser: Browser) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const authenticator = await addAuthenticator(context, page)
  return { context, page, ...authenticator }
}

async function acceptLink(browser: Browser, link: string, name: string) {
  const person = await newPerson(browser)
  // The invitation itself is read by the script; until then the page says that it is loading.
  const release = await holdScripts(person.page)
  await person.page.goto(link, { waitUntil: 'commit' })
  await expect(person.page.getByTestId('still-loading')).toBeVisible()
  release()
  await person.page.getByLabel('Your name').fill(name)
  await person.page.getByRole('button', { name: 'Create the account with a passkey' }).click()
  return person
}

// A slow line: the page is there, its scripts wait until they are released.
async function holdScripts(page: Page) {
  let release = () => {}
  const released = new Promise<void>(done => release = done)
  await page.route(/\/_nuxt\/.*\.js/, async (route) => {
    await released
    await route.continue()
  })
  return release
}

let adminPage: Awaited<ReturnType<typeof newPerson>>
let projectUrl = ''
let projectId = ''

test('the first visitor sets up the one administrator with a passkey', async ({ browser, baseURL }) => {
  adminPage = await newPerson(browser)
  const { page } = adminPage
  // Before its script runs the page takes nothing in, and after a while it says so.
  const release = await holdScripts(page)
  await page.goto('/setup', { waitUntil: 'commit' })
  await expect(page.getByLabel('Your name')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Create the account with a passkey' })).toBeDisabled()
  await expect(page.getByTestId('still-loading')).toBeVisible()
  release()
  await expect(page.getByLabel('Your name')).toBeEnabled()
  await expect(page.getByTestId('still-loading')).toHaveCount(0)
  await page.goto('/projects')
  await expect(page).toHaveURL(url => url.pathname === '/setup')

  await page.getByLabel('Your name').fill(ADMIN.name)
  await page.getByLabel('Your email address').fill(ADMIN.email)
  await page.getByLabel('Setup token').fill('a-wrong-token')
  await page.getByRole('button', { name: 'Create the account with a passkey' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.getByLabel('Setup token').fill(SETUP_TOKEN)
  await page.getByRole('button', { name: 'Create the account with a passkey' }).click()
  await expect(page).toHaveURL(url => url.pathname === '/admin')
  await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible()

  // A second administrator cannot be made: the setup page is closed from now on.
  const second = await page.request.post(`${baseURL}/api/setup/options`, { data: { name: 'x', email: 'x@example.org', token: SETUP_TOKEN } })
  expect(second.status()).toBe(409)
})

test('the administrator invites an owner, who joins with a passkey and signs in again later', async ({ browser }) => {
  const { page } = adminPage
  await page.getByLabel('Email address').fill(OWNER.email)
  await page.getByRole('button', { name: 'Create a link' }).click()
  const link = await page.getByTestId('invitation-link').getByRole('textbox').inputValue()
  expect(link).toMatch(/\/invite\/[\w-]{20,}$/)

  const owner = await acceptLink(browser, link, OWNER.name)
  await expect(owner.page).toHaveURL(url => url.pathname === '/projects')

  // The link works once.
  const again = await browser.newContext()
  const spent = await again.newPage()
  await spent.goto(link)
  await expect(spent.getByText('This link is not valid any more')).toBeVisible()
  await again.close()

  await Promise.all([owner.page.waitForResponse('**/api/logout'), owner.page.getByRole('button', { name: 'Sign out' }).click()])
  await owner.page.goto('/projects')
  await expect(owner.page).toHaveURL(/\/login\?next=/)
  await owner.page.getByRole('button', { name: 'Sign in with a passkey' }).click()
  await expect(owner.page).toHaveURL(url => url.pathname === '/projects')
  await owner.page.context().storageState({ path: OWNER_STATE })
  await owner.context.close()
})

test('an owner makes a project and invites a collaborator, and the administrator sees nothing until allowed', async ({ browser }) => {
  const owner = await newPerson(browser)
  // Signing in on a device that has no passkey for this account must fail, not open anything.
  await owner.page.goto('/login')
  await owner.page.getByRole('button', { name: 'Sign in with a passkey' }).click()
  await expect(owner.page.getByRole('alert')).toContainText('No passkey was used.')
  await owner.context.close()

  const context = await browser.newContext({ storageState: OWNER_STATE })
  const page = await context.newPage()
  await page.goto('/projects')
  await expect(page.getByText('You have no project yet.')).toBeVisible()
  await page.getByLabel('Name of the project').fill('Bike shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await expect(page.getByRole('heading', { name: 'Bike shop' })).toBeVisible()
  projectUrl = new URL(page.url()).pathname

  await page.getByLabel('Email address').fill(HELPER.email)
  await page.getByRole('button', { name: 'Create a link' }).click()
  const link = await page.getByTestId('invitation-link').getByRole('textbox').inputValue()
  const helper = await acceptLink(browser, link, HELPER.name)
  // With one project an invitation leads straight into it.
  await expect(helper.page).toHaveURL(url => url.pathname.startsWith(projectUrl))
  await helper.page.goto('/projects')
  await expect(helper.page.getByTestId('project')).toContainText('Bike shop')
  await helper.context.storageState({ path: COLLABORATOR_STATE })
  // A collaborator invites nobody and sees no administration.
  await helper.page.goto('/admin')
  await expect(helper.page).toHaveURL(url => url.pathname === '/projects')
  await helper.context.close()

  await page.reload()
  await expect(page.getByText(HELPER.name)).toBeVisible()

  // The administrator has no project in the list, and the project itself answers as if it did not exist.
  await adminPage.page.goto('/projects')
  await expect(adminPage.page.getByText('No owner has given you access to a project.')).toBeVisible()
  // The dead end says who makes projects and where the administrator invites one.
  await adminPage.page.getByTestId('projects-invite-owner').click()
  await expect(adminPage.page.getByRole('heading', { name: 'Invite an owner' })).toBeVisible()
  projectId = projectUrl.split('/').pop()!
  expect((await adminPage.page.request.get(`/api/projects/${projectId}`)).status()).toBe(404)

  await page.getByRole('button', { name: 'Allow the administrator to read' }).click()
  await expect(page.getByTestId('grant-state')).toHaveText('The administrator can read this project.')
  await adminPage.page.goto('/projects')
  await expect(adminPage.page.getByTestId('project')).toContainText('Bike shop')
  await adminPage.page.getByRole('link', { name: 'Bike shop' }).click()
  await expect(adminPage.page.getByTestId('read-only')).toBeVisible()
  await expect(adminPage.page.getByRole('button', { name: 'Remove' })).toHaveCount(0)
  const write = await adminPage.page.request.delete(`/api/projects/${projectId}/grant`)
  expect(write.status()).toBe(403)

  await page.getByRole('button', { name: 'Withdraw the access' }).click()
  await expect(page.getByTestId('grant-state')).toHaveText('The administrator cannot read this project.')
  expect((await adminPage.page.request.get(`/api/projects/${projectId}`)).status()).toBe(404)
  await context.close()
})

test('a signed-in page takes nothing in before its script runs', async ({ browser }) => {
  const context = await browser.newContext({ storageState: OWNER_STATE })
  const waits = async (page: Page, path: string, controls: Locator[]) => {
    const release = await holdScripts(page)
    await page.goto(path, { waitUntil: 'commit' })
    await expect(page.getByTestId('still-loading')).toBeVisible()
    const all = [page.getByRole('button', { name: 'Sign out' }), ...controls]
    for (const control of all) await expect(control).toBeDisabled()
    // Whatever is added to these pages later must wait as well.
    await expect(page.locator('button:enabled, input:enabled, select:enabled, textarea:enabled')).toHaveCount(0)
    release()
    for (const control of all) await expect(control).toBeEnabled()
    await expect(page.getByTestId('still-loading')).toHaveCount(0)
  }
  const owner = async (path: string, controls: (page: Page) => Locator[]) => {
    const page = await context.newPage()
    await waits(page, path, controls(page))
  }
  const admin = await adminPage.context.newPage()
  await Promise.all([
    owner('/projects', page => [page.getByLabel('Name of the project'), page.getByRole('button', { name: 'Create the project' })]),
    owner('/account', page => [page.getByLabel('Name of the new passkey'), page.getByRole('button', { name: 'Add a passkey' })]),
    owner(`${projectUrl}/brand`, () => []),
    // The switch shows no position until the setting is known.
    waits(admin, '/admin', [admin.getByLabel('Email address'), admin.getByRole('button', { name: 'Create a link' })])
  ])
  await expect(admin.getByRole('switch', { name: 'Fall back to the installation key' })).toBeEnabled()
  await admin.close()
  await context.close()
})

test('the administrator saves a model key, and no response or page shows it again', async () => {
  const { page } = adminPage
  const KEY = 'sk-test-super-secret-0123456789'
  const seen: string[] = []
  page.on('response', async (response) => {
    if (response.url().includes('/api/') || response.request().resourceType() === 'document') seen.push(await response.text().catch(() => ''))
  })
  await page.goto('/admin')
  const person = page.getByTestId('person').filter({ hasText: OWNER.email })
  await person.getByRole('button', { name: 'Add a model key' }).click()
  await person.getByLabel(`Model key for ${OWNER.name}`).fill(KEY)
  await person.getByRole('button', { name: 'Save the key' }).click()
  await expect(person.getByText('Model key set')).toBeVisible()
  await page.reload()
  await expect(person.getByText('Model key set')).toBeVisible()
  await person.getByRole('button', { name: 'Change the model key' }).click()
  await expect(person.getByLabel(`Model key for ${OWNER.name}`)).toHaveValue('')
  expect(await page.content()).not.toContain(KEY)
  expect(seen.join('\n')).not.toContain('super-secret')

  const toggle = page.getByRole('switch', { name: 'Fall back to the installation key' })
  await expect(toggle).toBeChecked()
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await toggle.click()
})

test('a user who lost every passkey gets a recovery link from the administrator and signs in with a new one', async ({ browser }) => {
  const { page } = adminPage
  await page.goto('/admin')
  const person = page.getByTestId('person').filter({ hasText: OWNER.email })
  await person.getByRole('button', { name: 'Recovery link' }).click()
  const link = await page.getByTestId('invitation-link').getByRole('textbox').inputValue()
  expect(link).toMatch(/\/invite\/[\w-]{20,}$/)

  // A new device, no passkey on it: the link asks for no name, only a new passkey.
  const device = await newPerson(browser)
  await device.page.goto(link)
  await expect(device.page.getByRole('heading', { name: 'Add a new passkey' })).toBeVisible()
  await device.page.getByRole('button', { name: 'Create the new passkey' }).click()
  await expect(device.page).toHaveURL(url => url.pathname.startsWith(projectUrl))

  // The new passkey signs in on its own, on this device.
  await Promise.all([device.page.waitForResponse('**/api/logout'), device.page.getByRole('button', { name: 'Sign out' }).click()])
  await device.page.goto('/login')
  await device.page.getByRole('button', { name: 'Sign in with a passkey' }).click()
  // With one project, signing in leads straight to its next step.
  await expect(device.page).toHaveURL(url => /^\/projects\/[\w-]+\/context$/.test(url.pathname))
  await device.context.close()
})

test('an owner adds a passkey on a second device and removes it, but never the last one', async ({ browser }) => {
  const context = await browser.newContext({ storageState: OWNER_STATE })
  const page = await context.newPage()
  await addAuthenticator(context, page)
  await page.goto('/account')
  const rows = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Remove' }) })
  await expect(rows).toHaveCount(2)

  await page.getByLabel('Name of the new passkey').fill('Laptop')
  await page.getByRole('button', { name: 'Add a passkey' }).click()
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('Laptop')).toBeVisible()
  await rows.filter({ hasText: 'Laptop' }).getByRole('button', { name: 'Remove' }).click()
  await expect(rows).toHaveCount(2)

  await rows.first().getByRole('button', { name: 'Remove' }).click()
  await expect(rows).toHaveCount(1)
  await rows.first().getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(rows).toHaveCount(1)
  await context.close()
})
