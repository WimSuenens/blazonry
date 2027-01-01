#!/usr/bin/env node
// Drives one journey of the feature map against a launched instance and writes the proof.
//   node .claude/skills/verify-blazonry/scripts/drive.mjs <run-id> <journey>
// Journeys: home, marketing-locales, onboarding, projects, key-slots, account, interview-accept, interview-edit,
// interview-skip-why, context, delegation, brand-book, brand-language, comments, presentation, export, logo, icons, own-icons, templates, review, web-page, agent-stream. `real-model` and `interview-failures` need an instance launched with VERIFY_MODEL (see their comments). `onboarding` runs first on a fresh instance: it makes the people the other journeys sign in as.
// Exit 0 when every assertion held.
import { chromium, firefox, webkit } from '@playwright/test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const [runId, journeyName] = process.argv.slice(2)
const journeys = {}
// VERIFY_HEADED=1 opens a visible browser, so a person can follow the journey. VERIFY_VIEWPORT=390x844 sets its size.
const launchOptions = process.env.VERIFY_HEADED ? { headless: false, slowMo: 250 } : {}
// VERIFY_BROWSER=webkit or firefox drives the journey there. Only Chromium has a virtual passkey, so signing in happens in a
// Chromium next to it and the session moves over. Journeys that make a passkey (onboarding, projects, account) need Chromium.
const engine = { chromium, firefox, webkit }[process.env.VERIFY_BROWSER ?? 'chromium']
const passkeys = new WeakMap()
const stamp = Date.now().toString(36)

const interviewTools = ['ask_round', 'propose_topic'].map(name => ({ name, description: name, parameters: { type: 'object', properties: {} } }))
const RECOMMENDATION = 'City cyclists in Ghent aged 25 to 55 who ride daily.'

function frames(text) {
  return text.split('\n\n').filter(Boolean).map(f => JSON.parse(f.replace(/^data: /, '')))
}

// The people of this run: their passkeys are kept between journeys, so each journey opens its own browser and signs in.
const peopleFile = () => path.join(root, '.verify/runs', runId, 'people.json')
const people = () => (fs.existsSync(peopleFile()) ? JSON.parse(fs.readFileSync(peopleFile(), 'utf8')) : {})
const remember = (who, data) => fs.writeFileSync(peopleFile(), JSON.stringify({ ...people(), [who]: { ...people()[who], ...data } }, null, 2))
function needPerson(who) {
  const person = people()[who]
  if (!person?.credentials?.length) throw new Error(`precondition: ${who} has no passkey yet. Run the journey that makes them first (onboarding, then projects), on this instance.`)
  return person
}

// A passkey's counter goes up with every sign-in and the server refuses one that goes back, so a device that held a
// person's passkeys hands the new state back when its journey ends.
// A browser with a virtual passkey device, optionally holding the passkeys of a person from an earlier journey.
async function openDevice(browser, who) {
  const [width, height] = (process.env.VERIFY_VIEWPORT ?? '1280x800').split('x').map(Number)
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  if (browser.browserType().name() !== 'chromium') {
    if (!who) return { context, page, who, keep: async () => {} }
    const helper = await chromium.launch()
    const passkey = await openDevice(helper, who)
    passkeys.set(page, passkey)
    browser.on('disconnected', () => helper.close())
    return { context, page, who, keep: passkey.keep }
  }
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true }
  })
  if (who) for (const credential of needPerson(who).credentials) await cdp.send('WebAuthn.addCredential', { authenticatorId, credential })
  const device = { context, page, cdp, authenticatorId, who }
  device.keep = async (name) => {
    const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId })
    remember(name, { credentials })
  }
  return device
}

// Only Chromium has both permissions. WebKit lets a test read after `clipboard-read`; Firefox has neither.
const allowClipboard = (page, ctx) => {
  const name = page.context().browser().browserType().name()
  const permissions = { chromium: ['clipboard-read', 'clipboard-write'], webkit: ['clipboard-read'], firefox: [] }[name]
  return page.context().grantPermissions(permissions, { origin: ctx.url })
}

// Signing in leads to the list, to the administration or, with one project, straight to its next step. A journey that
// names no destination starts from the list.
async function signInOn(page, ctx, destination = null) {
  const passkey = passkeys.get(page)
  if (passkey) {
    await signInOn(passkey.page, ctx, destination)
    await page.context().addCookies(await passkey.context.cookies())
    await page.goto(passkey.page.url())
    return
  }
  await page.goto(ctx.url + '/login')
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click()
  await page.waitForURL(url => (destination ?? /\/(projects|admin)(\/|$)/).test(url.pathname))
  if (!destination && /\/projects\//.test(new URL(page.url()).pathname)) await page.goto(ctx.url + '/projects')
}

// Joining by an invitation link makes a passkey, and only Chromium can pretend to have a device for that. Another browser
// has it done by a Chromium beside it, as with signing in, and goes on signed in.
async function joinOn(device, url, name, arrived) {
  let at = device
  if (device.page.context().browser().browserType().name() !== 'chromium') {
    const helper = await chromium.launch()
    device.page.context().browser().on('disconnected', () => helper.close())
    at = await openDevice(helper)
    device.keep = at.keep
  }
  await at.page.goto(url)
  await at.page.getByLabel('Your name').fill(name)
  await at.page.getByRole('button', { name: 'Create the account with a passkey' }).click()
  await at.page.waitForURL(arrived)
  if (at === device) return
  await device.context.addCookies(await at.context.cookies())
  await device.page.goto(at.page.url())
}

// Runs a browser journey and keeps every interview run's response as a transcript next to the screenshots. With `as`, the
// browser starts signed in as that person, by their passkey. The body gets `tools.device(who)` for a second browser.
async function inBrowser(ctx, body, { as } = {}) {
  const browser = await engine.launch(launchOptions)
  const main = await openDevice(browser, as)
  const page = main.page
  const responses = []
  const watch = (p) => {
    p.on('response', (r) => {
      if (r.request().method() === 'POST' && /\/api\/projects\/[\w-]+\/interview$/.test(r.url())) responses.push(r)
    })
  }
  watch(page)
  const snap = async (name, p = page) => {
    fs.writeFileSync(path.join(ctx.out, `${name}.aria.txt`), `url: ${p.url()}\n${await p.locator('body').ariaSnapshot()}\n`)
    await p.screenshot({ path: path.join(ctx.out, `${name}.png`), fullPage: true })
    ctx.artifacts.push(`${name}.aria.txt`, `${name}.png`)
  }
  const devices = [main]
  const tools = {
    main,
    async device(who, { signIn = true } = {}) {
      const device = await openDevice(browser, who)
      devices.push(device)
      watch(device.page)
      if (who && signIn) await signInOn(device.page, ctx)
      return device
    }
  }
  try {
    if (as) await signInOn(page, ctx)
    await body(page, snap, tools)
  } finally {
    for (const device of devices) if (device.who) await device.keep(device.who).catch(() => {})
    let n = 0
    for (const r of responses) {
      n += 1
      const file = `agent-run-${n}.sse`
      // A stream that never ended must not hold the journey up.
      const body = await Promise.race([r.text().catch(() => '(response body not readable)'), new Promise(resolve => setTimeout(resolve, 5000, '(response body not finished)'))])
      fs.writeFileSync(path.join(ctx.out, file), body)
      ctx.artifacts.push(file)
    }
    await browser.close()
  }
  return responses
}

const locales = ['en', 'nl', 'fr']
const messages = Object.fromEntries(locales.map(l => [l, JSON.parse(fs.readFileSync(path.join(root, 'i18n/locales', `${l}.json`), 'utf8'))]))
const pathOf = l => (l === 'en' ? '/' : `/${l}`)
const SOURCE = 'https://github.com/WimSuenens/blazonry'

journeys.home = {
  feature: 'home',
  entry: 'browser: GET /, then "Sign in" as a visitor',
  async run(ctx) {
    await inBrowser(ctx, async (page, snap) => {
      await page.goto(ctx.url + '/')
      await page.getByRole('heading', { level: 1, name: 'Say it once. Precisely.' }).waitFor()
      assert.equal(await page.locator('html').getAttribute('lang'), 'en')
      await page.getByRole('banner').getByTestId('logo').waitFor()
      assert.equal(await page.getByRole('contentinfo').getByRole('link', { name: 'Source code' }).getAttribute('href'), SOURCE)
      await snap('home')
      assert.equal(await page.getByRole('banner').getByRole('link', { name: 'Install Blazonry' }).getAttribute('href'), `${SOURCE}#run-it-with-docker`)
      await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
      await page.getByRole('heading', { name: 'Sign in', level: 1 }).waitFor()
      assert.equal(new URL(page.url()).pathname, '/login')
      await snap('sign-in-asked')
    })
  }
}

// The playable demo in the hero: three example brands, three choices each, the switch, the files, the three shields.
const EXAMPLE_KEYS = { 'spokes': 'spokes', 'nightjar': 'nightjar', 'carry-one': 'carry' }
journeys['hero-demo'] = {
  feature: 'marketing',
  entry: 'browser: /, /nl and /fr, the three example brands in the hero, on a wide screen and a phone',
  async run(ctx) {
    // The first brand differs per visit, unless the address names one.
    const first = new Set()
    for (let i = 0; i < 24; i++) first.add((await (await fetch(ctx.url + '/')).text()).match(/data-brand="([\w-]+)"/)?.[1])
    assert.ok(first.size > 1 && !first.has(undefined), `24 visits started with ${[...first].join(', ')}`)
    await inBrowser(ctx, async (page, snap) => {
      await allowClipboard(page, ctx)
      const sent = []
      const problems = []
      page.on('request', r => sent.push(r.url()))
      page.on('pageerror', e => problems.push(e.message))
      page.on('console', m => m.type() === 'error' && problems.push(m.text()))
      const hero = page.getByTestId('hero-demo')
      const stage = page.getByTestId('example-stage')
      const ask = page.getByTestId('hero-ask')
      const status = name => stage.locator(`[data-section="${name}"]`).getAttribute('data-status')
      const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      // On a slow line the example waits for the script: a choice made before that would be lost.
      const slow = await page.context().newPage()
      await slow.setViewportSize({ width: 1280, height: 800 })
      const release = await slowLine(slow)
      await slow.goto(ctx.url + '/?brand=spokes', { waitUntil: 'commit' })
      await slow.getByTestId('still-loading').waitFor()
      assert.equal(await slow.locator('button:enabled').count(), 0, 'the example can be pressed before the page answers')
      await slow.waitForTimeout(1500)
      // WebKit calls the typefaces ready only once the whole page is, and that is what is held back here.
      process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1'
      await snap('still-loading', slow)
      await slow.setViewportSize({ width: 390, height: 844 })
      await snap('still-loading-390', slow)
      delete process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY
      release()
      await slow.getByTestId('option-0').click()
      await slow.locator('[data-testid=option-0][aria-pressed=true]').waitFor()
      await slow.close()
      const runs = [['en', 1280, ['nightjar', 'carry-one', 'spokes']], ['nl', 1440, ['carry-one', 'spokes', 'nightjar']], ['fr', 390, ['spokes', 'nightjar', 'carry-one']]]
      for (const [locale, width, order] of runs) {
        const s = messages[locale].stage
        await page.setViewportSize({ width, height: width === 390 ? 844 : 800 })
        await page.goto(`${ctx.url}${pathOf(locale)}?brand=${order[0]}`, { waitUntil: 'networkidle' })
        // The shield draws itself once: after three seconds nothing moves any more.
        await page.waitForTimeout(3200)
        assert.equal(await stage.locator('[data-opening]').count(), 0, `${locale}: the opening still runs`)
        const before = sent.length
        for (const [n, slug] of order.entries()) {
          const words = s.brands[EXAMPLE_KEYS[slug]]
          if (n) {
            await page.getByTestId(`example-${slug}`).click()
            await page.waitForTimeout(1300)
            assert.equal(new URL(page.url()).searchParams.get('brand'), slug, 'the address must name the brand')
          }
          assert.equal(await stage.getAttribute('data-brand'), slug)
          await snap(`${locale}-${n + 1}-${slug}-start`)
          const next = ask.getByRole('button', { name: s.next })
          assert.ok(await next.isDisabled(), `${locale} ${slug}: "next" is open before a choice`)
          for (const [i, section] of ['Core message', 'Colour', 'Type'].entries()) {
            const option = ask.getByTestId(`option-${(i + n) % 3}`)
            if (!i) assert.ok((await option.innerText()).includes(words.lines[`l${(i + n) % 3 + 1}`].a), `${locale} ${slug}: not its own core line`)
            assert.equal(await status(section), 'empty')
            await option.click()
            assert.equal(await option.getAttribute('aria-pressed'), 'true')
            assert.equal(await status(section), 'draft', `${locale} ${slug}: ${section} is no draft after the choice`)
            if (i < 2) await next.click()
          }
          await page.waitForTimeout(800)
          // On a laptop the button and the files are on screen together, without scrolling.
          if (width > 1000) {
            const bottoms = await page.evaluate(() => ['[data-testid="hero-ask"] button.bg-primary', '[data-testid="example-stage"]'].map(q => Math.round(document.querySelector(q).getBoundingClientRect().bottom + scrollY)))
            assert.ok(bottoms.every(b => b <= 800), `${locale} ${slug}: button and files end at ${bottoms.join(' and ')} of 800 px`)
          }
          await snap(`${locale}-${n + 1}-${slug}-chosen`)
          await ask.getByRole('button', { name: s.approve }).click()
          await ask.getByRole('heading', { name: s.done }).waitFor()
          await page.waitForTimeout(1600)
          assert.equal(await stage.locator('[data-status="approved"]').count(), 11, `${locale} ${slug}: not every field is approved`)
          assert.equal(await page.getByTestId('example-caption').innerText(), s.after)
          assert.equal(await sideways(), 0, `${locale} ${slug}: horizontal scroll`)
          // The sections below take the brand over: no picture of the page itself is left.
          assert.equal(await page.locator('main img').count(), 0, `${locale} ${slug}: a section still shows its own example`)
          assert.equal(await page.getByTestId('figure-shield').locator('[data-status="approved"]').count(), 11)
          const shown = await page.locator('main').innerText()
          for (const key of ['shield', 'question', 'decisions', 'palette']) {
            const caption = s.outcome[key].replace('{name}', await page.getByTestId(`example-${slug}`).locator('.font-semibold').innerText())
            assert.ok(shown.includes(caption), `${locale} ${slug}: the page lacks "${caption}"`)
          }
          const saved = page.waitForEvent('download')
          await page.getByTestId('example-download').click()
          const css = fs.readFileSync(await (await saved).path(), 'utf8')
          assert.equal(css.match(/--brand-/g)?.length, 7, `${locale} ${slug}: the CSS file is not complete`)
          await snap(`${locale}-${n + 1}-${slug}-approved`)
          if (!n) {
            // Only the typefaces of the brand that is open are loaded.
            const fonts = sent.slice(before).filter(u => u.endsWith('.woff2')).join(' ')
            const foreign = { 'spokes': /gloock|plex/i, 'nightjar': /zilla|plex/i, 'carry-one': /zilla|gloock/i }[slug]
            assert.ok(!foreign.test(fonts), `${locale}: typefaces of another brand were loaded: ${fonts}`)
          }
        }
        // All three approved: the shields stand together, with an empty one for the visitor.
        await page.getByTestId('hero-together').getByText(s.together.fourth).waitFor()
        await page.waitForTimeout(1200)
        await snap(`${locale}-4-together`)
        assert.equal(await sideways(), 0, `${locale}: horizontal scroll with the three shields`)
        await ask.getByRole('button', { name: s.copy }).click()
        await ask.getByText(s.copied).waitFor()
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), s.message.replace('{url}', SOURCE))
        // A shield leads back to its files, and a brand can start again.
        await page.getByTestId('hero-together').getByRole('button', { name: 'Nightjar' }).click()
        await ask.getByRole('heading', { name: s.done }).waitFor()
        assert.equal(await stage.getAttribute('data-brand'), 'nightjar')
        await ask.getByRole('button', { name: s.again }).click()
        await ask.getByRole('heading', { name: s.questions.line }).waitFor()
        assert.equal(await status('Colour'), 'empty')
        assert.equal(await hero.count(), 1)
      }
      assert.deepEqual(sent.filter(u => /\/api\/(?!session)/.test(u)), [], 'the demo called the server')
      assert.deepEqual(sent.filter(u => !u.startsWith(ctx.url) && !u.startsWith('data:')), [], 'the page called another host')
      assert.deepEqual(problems, [], `the browser reported: ${problems.join('; ')}`)
    })
  }
}

// An installation without the marketing page (the default). Needs an instance of its own: VERIFY_MARKETING=false launch.sh.
journeys['front-door'] = {
  feature: 'marketing',
  entry: 'browser: / on an installation without NUXT_PUBLIC_MARKETING, as a visitor and as an owner',
  async run(ctx) {
    await inBrowser(ctx, async (page, snap) => {
      for (const locale of locales) {
        await page.goto(ctx.url + pathOf(locale))
        await page.waitForURL(u => u.pathname.endsWith('/login'))
        assert.equal(await page.getByTestId('hero-demo').count(), 0, `${locale}: the marketing page shows`)
      }
      await snap('visitor')
    })
    await inBrowser(ctx, async (page, snap) => {
      await page.goto(ctx.url + '/')
      await page.waitForURL(u => u.pathname === '/projects')
      await snap('owner')
    }, { as: 'owner' })
  }
}

journeys['marketing-locales'] = {
  feature: 'marketing',
  entry: 'browser: /, /nl, /fr and the language links in the header',
  async run(ctx) {
    await inBrowser(ctx, async (page, snap) => {
      const problems = []
      page.on('console', (m) => {
        if (m.type() === 'error') problems.push(`console: ${m.text()}`)
      })
      page.on('pageerror', e => problems.push(`page error: ${e.message}`))
      const names = { en: 'English', nl: 'Nederlands', fr: 'Français' }

      for (const locale of locales) {
        const m = messages[locale]
        await page.goto(ctx.url + pathOf(locale))
        await page.getByRole('heading', { level: 1 }).waitFor()
        assert.equal(await page.locator('html').getAttribute('lang'), locale)
        // The page shows what the locale file says: the lead, the section titles, the file list.
        const text = await page.locator('main').innerText()
        for (const expected of [m.hero.lead, m.how.title, m.why.title, m.decisions.title, m.files.title, m.knowledge.title, m.open.title, ...m.files.items]) {
          assert.ok(text.includes(expected), `${locale}: the page lacks "${expected}"`)
        }
        // The three photographed components are there, loaded, and described.
        const imgs = page.locator('main img')
        assert.equal(await imgs.count(), 3, `${locale}: expected 3 pictures`)
        for (const alt of [m.why.caption, m.decisions.caption, m.files.caption]) {
          const img = page.getByRole('img', { name: alt })
          // A lazy picture loads when it comes near; how near differs per browser.
          await img.scrollIntoViewIfNeeded()
          const loaded = () => img.evaluate(el => el.complete && el.naturalWidth > 0)
          for (let i = 0; i < 50 && !await loaded(); i++) await page.waitForTimeout(100)
          assert.ok(await loaded(), `${locale}: picture "${alt}" did not load`)
        }
        const footer = page.getByRole('contentinfo')
        assert.ok((await footer.innerText()).includes(m.footer.licence), `${locale}: the footer lacks the licence line`)
        assert.equal(await footer.getByRole('link', { name: m.footer.source }).getAttribute('href'), SOURCE)
        for (const [width, tag] of [[1280, 'desktop'], [390, 'mobile']]) {
          await page.setViewportSize({ width, height: 800 })
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          assert.equal(overflow, 0, `${locale}: horizontal scroll of ${overflow}px at ${width}px`)
          await snap(`${locale}-${tag}`)
        }
        await page.setViewportSize({ width: 1280, height: 800 })
      }

      // Switching language by the links in the header, as a visitor does.
      await page.goto(ctx.url + '/')
      await page.getByRole('link', { name: names.nl }).click()
      await page.getByRole('heading', { name: messages.nl.how.title }).waitFor()
      await page.waitForURL(url => url.pathname === '/nl')
      await page.getByRole('link', { name: names.fr }).click()
      await page.getByRole('heading', { name: messages.fr.how.title }).waitFor()
      await page.waitForURL(url => url.pathname === '/fr')
      await page.getByRole('link', { name: names.en }).click()
      await page.getByRole('heading', { name: messages.en.how.title }).waitFor()
      await page.waitForURL(url => url.pathname === '/')
      await snap('switched-back')
      assert.deepEqual(problems, [], `the browser reported: ${problems.join('; ')}`)
    })
  }
}

// A project of the owner's own, so a journey never depends on what another one answered.
const BIKE_CONTEXT = 'We repair bicycles that can still be saved, in Ghent, for people who ride daily.'

// What the owner tells Blazonry about the company, through the same route the context page uses.
async function addContext(page, ctx, projectId, text = BIKE_CONTEXT) {
  const added = await page.request.post(`${ctx.url}/api/projects/${projectId}/context`, { data: { kind: 'text', text } })
  assert.equal(added.status(), 200, `adding context failed: ${await added.text()}`)
}

// The page answers only after hydration (plugins/hydrated.client.ts): a field filled before is emptied again.
const hydrated = page => page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true')

// A slow line: the page is there, its scripts wait until they are released.
async function slowLine(page) {
  let release
  const released = new Promise(done => release = done)
  await page.route(/\/_nuxt\/.*\.js/, async (route) => {
    await released
    await route.continue()
  })
  return release
}

async function newProject(page, ctx, name, context = null) {
  await page.goto(ctx.url + '/projects')
  await hydrated(page)
  await page.getByLabel('Name of the project').fill(name)
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name, level: 1 }).waitFor()
  const projectId = new URL(page.url()).pathname.split('/').pop()
  if (context) await addContext(page, ctx, projectId, context)
  return projectId
}

const card = page => page.getByTestId('question-card')

// The interview comes in rounds: up to three cards, then a proposal to confirm. `texts` holds what to type on a card, by
// its title; a card without a recommendation gets a sentence of its own.
async function answerRound(page, texts = {}) {
  await card(page).waitFor()
  const seen = []
  for (;;) {
    const title = await card(page).locator('h2').innerText()
    seen.push(title)
    const box = card(page).getByRole('textbox', { name: 'Your answer' })
    if (texts[title]) await box.fill(texts[title])
    else if (await box.count() && !await box.inputValue()) await box.fill(`Our own answer to: ${title}`)
    const next = card(page).getByRole('button', { name: 'Next' })
    if (!await next.count()) break
    await next.click()
  }
  await card(page).getByRole('button', { name: 'Show what you understand' }).click()
  return seen
}
const proposal = page => page.getByTestId('proposal')
// The lines are compared first, so the proposal stays a moment: then it is gone, or a contradiction is in its place.
const confirm = async (page) => {
  await proposal(page).getByRole('button', { name: /^Confirm/ }).click()
  await proposal(page).waitFor({ state: 'hidden', timeout: 90_000 })
  await direct(page)
}
// Once the tone is decided the owner chooses how the company looks and sounds.
const directionCard = page => page.getByTestId('direction-card')
async function direct(page, name = /^Plain/) {
  if (!await directionCard(page).count()) return
  await directionCard(page).getByRole('radio', { name }).check()
  await directionCard(page).getByRole('button', { name: 'Choose this direction' }).click()
  await directionCard(page).waitFor({ state: 'detached' })
}

async function startInterview(page, ctx, projectId) {
  await page.goto(`${ctx.url}/projects/${projectId}/interview`)
  await page.getByRole('button', { name: 'Start the interview' }).click()
}

async function interview(ctx, label, texts, expected) {
  needPerson('owner')
  const responses = await inBrowser(ctx, async (page, snap) => {
    const projectId = await newProject(page, ctx, `${label} ${stamp}`, BIKE_CONTEXT)
    // Hold the first run back, so the wait for the first question can be seen: the line with its turning icon.
    await page.route('**/interview', async (route) => {
      if (route.request().method() === 'POST') await new Promise(done => setTimeout(done, 1500))
      await route.continue()
    })
    await startInterview(page, ctx, projectId)
    const working = page.getByTestId('interview-working')
    await working.waitFor()
    assert.equal(await working.getAttribute('role'), 'status')
    assert.equal(await working.locator('.animate-spin').count(), 1, 'the wait has no turning icon')
    await snap('0-waiting')
    await card(page).getByRole('heading', { name: 'Who buys?' }).waitFor()
    await page.unroute('**/interview')
    assert.equal(await page.getByTestId('card-count').innerText(), 'Card 1 of 3')
    assert.equal(await card(page).getByRole('textbox', { name: 'Your answer' }).inputValue(), RECOMMENDATION)
    assert.match(await card(page).getByTestId('recommended').innerText(), /recommended answer\. Change what is not right\. It comes from what you told us\.$/)
    await snap('1-question-card')
    assert.deepEqual(await answerRound(page, texts), ['Who buys?', 'What had just happened?', 'Where do they first meet you?'])

    // Nothing is written before the owner says yes to what is on screen.
    await proposal(page).waitFor()
    assert.equal(await proposal(page).getByTestId('proposed').count(), 3)
    assert.ok((await proposal(page).innerText()).includes(expected), `the proposal lacks "${expected}"`)
    assert.equal(await page.getByTestId('decision').count(), 0, 'a decision was written before the owner confirmed')
    await snap('2-proposal')
    // Back to the cards: the answers are still there.
    await proposal(page).getByRole('button', { name: 'Previous' }).click()
    assert.equal(await card(page).getByRole('textbox', { name: 'Your answer' }).inputValue(), expected)
    await answerRound(page)
    await proposal(page).waitFor()
    await proposal(page).getByRole('checkbox').first().check()
    await confirm(page)

    // The next topic: the owner answers first, with hints and without a recommendation.
    await card(page).getByRole('heading', { name: 'Why does this work matter?' }).waitFor()
    assert.equal(await card(page).getByTestId('recommended').count(), 0, 'a recommendation for the purpose')
    assert.equal(await page.getByTestId('decision').count(), 3)
    const first = await page.getByTestId('decision').last().innerText()
    assert.ok(first.includes(expected) && /approved/.test(first), `the first decision reads "${first}"`)
    assert.equal(await page.getByTestId('progress').innerText(), '1 of 11 parts complete.')
    for (const name of ['Give a hint', 'Give another hint', 'Give another hint', 'Show an example from another trade']) await card(page).getByRole('button', { name }).click()
    assert.equal(await card(page).getByTestId('hint').count(), 4)
    assert.equal(await card(page).getByRole('button', { name: /hint|example/ }).count(), 0, 'a hint button with nothing behind it')
    await snap('3-decision-written')

    // What nobody asked customers stays marked in the book until the owner says it was checked.
    await page.goto(`${ctx.url}/projects/${projectId}/brand`)
    const assumed = page.getByTestId('section-audience').getByTestId('assumption')
    await assumed.first().waitFor()
    assert.equal(await assumed.count(), 2)
    await snap('4-assumptions')
    await page.getByRole('button', { name: 'Mark D2 as checked' }).click()
    await page.getByRole('button', { name: 'Mark D2 as checked' }).waitFor({ state: 'detached' })
    assert.equal(await assumed.count(), 1)
  }, { as: 'owner' })
  assert.equal(responses.length, 4, `expected 4 interview runs, saw ${responses.length}`)
}

journeys['interview-accept'] = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview page, the recommended answers, "Confirm and approve"',
  run: ctx => interview(ctx, 'Accept', {}, RECOMMENDATION)
}

journeys['interview-edit'] = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview page, an answer of the owner\'s own',
  run: ctx => interview(ctx, 'Edit', { 'Who buys?': 'People in Ghent who need their bike back within two days.' }, 'People in Ghent who need their bike back within two days.')
}

journeys['interview-skip-why'] = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview page, "Why do we ask this?" and "Skip"',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Skip ${stamp}`)
      await startInterview(page, ctx, projectId)
      await card(page).getByRole('heading', { name: 'Who buys?' }).waitFor()
      // No context yet: the question is open, with no recommendation to accept.
      assert.equal(await card(page).getByTestId('recommended').count(), 0, 'a recommendation without a basis')
      assert.equal(await card(page).getByRole('textbox', { name: 'Your answer' }).inputValue(), '')
      assert.ok(await card(page).getByRole('button', { name: 'Next' }).isDisabled(), 'an empty answer can be sent')
      // The reason for asking is on the card, closed until asked for.
      assert.equal(await card(page).getByTestId('why').isVisible(), false, 'the reason is open before it was asked for')
      await card(page).getByText('Why do we ask this?').click()
      await card(page).getByTestId('why').waitFor({ state: 'visible' })
      assert.match(await card(page).getByTestId('why').innerText(), /needs a real person in mind/)
      await snap('1-why-open')
      // Skip writes nothing and moves on.
      await card(page).getByRole('button', { name: 'Skip' }).click()
      await answerRound(page)
      await proposal(page).waitFor()
      assert.equal(await proposal(page).getByTestId('proposed').count(), 2, 'a skipped card is in the proposal')
      assert.equal(await page.getByTestId('progress').innerText(), '0 of 11 parts complete.')
      assert.equal(await page.getByTestId('gaps-audience').locator('dd').innerText(), 'Still needed: the buying situation, the first meeting. Put aside: who buys.')
      assert.equal(await page.getByTestId('decision').count(), 0, 'a skip wrote a decision')
      await snap('2-skipped')
      const book = await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)
      assert.ok(!/- D\d+ /.test(await book.text()), 'the brand book holds a decision after a skip')
    }, { as: 'owner' })
  }
}

// The whole interview on recommendations: every topic by its gaps, what each decision rests on, a gap that opens again,
// and a book that can be approved as a whole.
journeys.topics = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview from the first card to the last, then /brand',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Topics ${stamp}`, BIKE_CONTEXT)
      await page.goto(`${ctx.url}/projects/${projectId}/interview`)
      await page.getByTestId('topic-gaps').waitFor()
      assert.equal(await page.getByTestId('topic-gaps').locator('dt').count(), 11)
      assert.ok(!/questions? answered|\d%|\b36\b/.test(await page.locator('body').innerText()), 'the page counts questions')
      await snap('1-eleven-parts')
      await page.getByRole('button', { name: 'Start the interview' }).click()
      const rounds = []
      let sawPart = false
      for (;;) {
        await page.locator('[data-testid=question-card], [data-testid=proposal], [data-testid=phase]').first().waitFor()
        if (await page.getByTestId('phase').count()) break
        if (await proposal(page).count()) {
          if (await proposal(page).getByText('Do these details hold?').count()) await snap('2-details-together')
          await confirm(page)
          continue
        }
        const title = await card(page).locator('h2').innerText()
        if (title === 'What are the alternatives?') {
          assert.equal(await page.getByTestId('topic-gaps').locator('dt').count(), 1, 'more than the part in hand is shown')
          await page.getByTestId('gaps-positioning').waitFor()
          sawPart = true
        }
        // A choice to look at stands alone, with its colours and how well text reads on them, or its letters.
        if (await card(page).getByTestId('option').count()) {
          assert.equal(await page.getByTestId('card-count').count(), 0, 'a choice to look at shares its round')
          const type = title === 'Which two families?'
          // The recommendation for the typefaces is worded differently from its option, and is still that option.
          assert.match(await card(page).getByTestId('option').first().innerText(), /Recommended/)
          assert.ok(await card(page).getByTestId('option').first().getByRole('radio').isChecked(), 'the recommended option is not selected')
          assert.match(await card(page).getByTestId('option').first().innerText(), type ? /Fraunces Aa Gg Rr/ : /Text contrast \d+\.\d+:1/)
          await snap(type ? '2-typefaces' : '2-options')
          await card(page).getByRole('radio').nth(1).check()
        }
        rounds.push(await answerRound(page))
        assert.ok(rounds.length <= 40, 'the interview does not end')
      }
      assert.ok(sawPart, 'the alternatives were never asked')
      assert.ok(rounds.every(r => r.length <= 3), 'more than three cards in a round')
      assert.match(await page.getByTestId('phase').innerText(), /Every part is complete/)
      assert.equal(await page.getByTestId('progress').innerText(), '11 of 11 parts complete.')
      await page.getByTestId('customer-questions').waitFor()
      assert.equal(await page.getByTestId('customer-questions').locator('li').count(), 5)
      const colours = (await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()).match(/role: primary\n {4}name: (\w+)/)
      assert.equal(colours?.[1], 'Pine', 'the palette in the book is not the one that was chosen')
      await snap('3-complete')

      // The book says what each decision rests on, with a way to it.
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const rests = page.getByTestId('section-positioning').getByTestId('rests-on').first()
      await rests.waitFor()
      const said = async () => (await rests.innerText()).replace(/\s+/g, ' ').trim()
      assert.equal(await said(), 'Rests on D1, D4')
      assert.equal(await page.getByTestId('section-audience').getByTestId('rests-on').count(), 0, 'a first decision rests on nothing')
      await rests.scrollIntoViewIfNeeded()
      await snap('4-rests-on')
      await rests.getByRole('link', { name: 'D4' }).click()
      assert.equal(new URL(page.url()).hash, '#D4')
      assert.ok(await page.locator('#D4').isVisible())

      // Removing a decision opens its gap again, and nothing rests on it any more.
      assert.equal((await page.request.delete(`${ctx.url}/api/projects/${projectId}/decisions/1`, { data: { why: 'We choose other customers.' } })).status(), 200)
      await page.reload()
      await page.getByTestId('section-audience').getByText('Still needed: who buys.').waitFor()
      assert.equal(await said(), 'Rests on D4')
      await snap('5-gap-open-again')
      // What rested on it waits for another look first.
      await page.goto(`${ctx.url}/projects/${projectId}/interview`)
      await page.getByTestId('cause').getByText('D1 is no longer in the book.').waitFor()
      await page.getByRole('button', { name: 'Mark all as still right' }).click()
      await page.getByTestId('reviews').waitFor({ state: 'detached' })
      await page.getByRole('button', { name: 'Continue the interview' }).click()
      assert.deepEqual(await answerRound(page), ['Who buys?'])
      await confirm(page)
      await page.getByTestId('phase').waitFor()
      const book = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      assert.match(book, /^status: approved$/m, 'a complete interview does not lead to an approved book')
    }, { as: 'owner' })
  }
}

// The drawing next to the interview: it starts hatched, grows with every decision, and says which decision did it.
journeys.scene = {
  feature: 'scene',
  entry: 'browser: a project\'s /interview, the drawing next to the questions, from empty to the end',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, shoot) => {
      // A part that was just decided fades in: a picture waits for it.
      const snap = async (name) => {
        await page.waitForTimeout(600)
        await shoot(name)
      }
      const projectId = await newProject(page, ctx, `Scene ${stamp}`, BIKE_CONTEXT)
      const scene = page.getByTestId('scene')
      const slots = status => scene.locator(`[data-testid=scene-drawing] [data-slot][data-status=${status}]`)
      const cause = scene.getByTestId('scene-cause')
      const stored = async () => (await page.request.get(`${ctx.url}/api/projects/${projectId}/scene`)).json()
      const next = () => card(page).or(proposal(page)).or(directionCard(page)).or(page.getByTestId('phase')).first().waitFor()
      const upTo = async (title, texts = {}) => {
        for (;;) {
          await next()
          if (await directionCard(page).count() || await page.getByTestId('phase').count()) return
          if (await proposal(page).count()) {
            await proposal(page).getByRole('button', { name: /^Confirm/ }).click()
            await proposal(page).waitFor({ state: 'hidden', timeout: 90_000 })
            continue
          }
          if (await card(page).locator('h2').innerText() === title) return
          await answerRound(page, texts)
        }
      }

      // Nothing is decided: every part is hatched, and no decision has a number yet.
      await page.goto(`${ctx.url}/projects/${projectId}/interview`)
      await scene.waitFor()
      assert.equal(await slots('open').count(), 5)
      assert.equal(await scene.locator('[data-tag]').count(), 0)
      assert.equal(await scene.getByTestId('scene-legend').innerText(), 'Hatched parts are not decided yet.')
      await snap('1-empty')
      await scene.getByText('Van', { exact: true }).click()
      assert.equal(await scene.getAttribute('data-place'), 'van')
      await scene.getByText('Website', { exact: true }).click()

      // An answer is drawn while it is typed, with a dashed line: it is not a decision yet.
      await page.getByRole('button', { name: 'Start the interview' }).click()
      const PURPOSE = 'Nobody works on Sunday, so repairs are planned in the week.'
      await upTo('Why does this work matter?')
      await card(page).getByRole('textbox', { name: 'Your answer' }).fill(PURPOSE)
      await scene.locator('[data-slot=purpose][data-status=draft]').waitFor()
      assert.equal((await stored()).parts.purpose, undefined, 'a typed answer was stored')
      await snap('2-while-typing')

      // Approved: it stands there with its number, and the page says which decision did it.
      await upTo('What are the alternatives?', { 'Why does this work matter?': PURPOSE })
      await cause.getByText('the purpose (D4)').waitFor()
      await scene.locator('[data-slot=purpose][data-status=approved]').waitFor()
      await scene.locator('[data-tag=purpose]').click()
      assert.match(await scene.getByTestId('scene-decision').innerText(), /^D4, the purpose\n/)
      assert.ok((await scene.getByTestId('scene-decision').innerText()).includes(PURPOSE))
      await snap('3-purpose-approved')

      // After the tone: three directions in grey. A click on a drawing chooses it. Nothing goes on before the choice.
      await upTo('nothing')
      await directionCard(page).waitFor()
      const variants = scene.getByTestId('scene-variant')
      assert.equal(await variants.count(), 3)
      assert.ok(await directionCard(page).getByRole('button', { name: 'Choose this direction' }).isDisabled())
      assert.equal((await stored()).colours.length, 0)
      await snap('4-three-directions')
      await variants.filter({ hasText: 'Precise' }).click()
      assert.ok(await directionCard(page).getByRole('radio', { name: /^Precise/ }).isChecked())
      await variants.filter({ hasText: 'Familiar' }).click()
      await snap('5-one-chosen')
      await directionCard(page).getByRole('button', { name: 'Choose this direction' }).click()
      await card(page).waitFor()
      assert.equal((await stored()).direction, 'close')
      assert.equal(await scene.getAttribute('data-direction'), 'close')

      // A contradiction has a red outline on both sides, until the owner has chosen.
      await upTo('Which core line?')
      await answerRound(page, { 'Which core line?': 'Core line: "Here for you every day."' })
      await proposal(page).getByRole('button', { name: /^Confirm/ }).click()
      await page.getByTestId('contradiction').waitFor()
      assert.deepEqual(await scene.locator('[data-slot]:has([data-wrong])').evaluateAll(all => all.map(e => e.getAttribute('data-slot')).sort()), ['line', 'purpose'])
      await snap('6-contradiction')
      await page.getByTestId('solution').filter({ hasText: 'Keep the new line' }).click()
      await page.getByTestId('reviews').waitFor()
      assert.equal(await scene.locator('[data-wrong]').count(), 0)
      await slots('review').first().waitFor()
      assert.match(await cause.innerText(), /^Changed: the purpose \(D4\), the core line \(D\d+\)\.$/)
      await snap('7-look-again')
      await page.getByRole('button', { name: 'Mark all as still right' }).click()
      await page.getByTestId('reviews').waitFor({ state: 'detached' })
      assert.equal(await slots('review').count(), 0)

      // Two palettes on the same drawing.
      await upTo('Which palette?')
      if (!await card(page).count()) throw new Error('the palette was never asked')
      assert.ok(await variants.count() >= 2, 'the palettes are not next to each other')
      await variants.last().click()
      assert.ok(await card(page).getByTestId('option').getByRole('radio').last().isChecked(), 'a click on the drawing does not choose')
      await snap('8-palettes')

      // Two pairs of typefaces: the card and the drawing show the letters, and both keep them once it is decided.
      await upTo('Which two families?')
      const drawnIn = async svg => [...new Set(await svg.locator('[data-slot] text').evaluateAll(all => all.map(e => e.getAttribute('font-family'))))].join(' ')
      assert.equal(await variants.count(), 2, 'the pairs of typefaces are not next to each other')
      await card(page).getByTestId('letters-heading').filter({ hasText: 'Jost' }).waitFor()
      await variants.filter({ hasText: 'Jost, Work Sans' }).click()
      assert.ok(await card(page).getByTestId('option').filter({ hasText: 'Jost' }).getByRole('radio').isChecked())
      assert.match(await drawnIn(variants.filter({ hasText: 'Jost, Work Sans' })), /Jost/)
      await snap('8b-typefaces')
      await answerRound(page)
      await proposal(page).getByTestId('proposed-fonts').getByText('Jost').waitFor()
      await snap('8c-typefaces-proposed')
      await proposal(page).getByRole('button', { name: /^Confirm/ }).click()
      await proposal(page).waitFor({ state: 'hidden', timeout: 90_000 })
      await next()
      assert.deepEqual((await stored()).fonts.map(f => f.family), ['Jost', 'Work Sans'])
      assert.match(await drawnIn(scene.getByTestId('scene-drawing')), /Jost/)

      // The end: every surface, and the way back through the decisions.
      await upTo('nothing')
      await page.getByTestId('phase').waitFor()
      await scene.getByTestId('scene-more').waitFor()
      assert.equal(await scene.getByTestId('scene-more').locator('svg').count(), 5)
      assert.equal(await slots('open').count(), 0)
      assert.equal(await scene.getByTestId('scene-legend').count(), 0, 'a legend for hatching that is not there')
      await snap('9-complete')
      const rewind = scene.getByTestId('scene-rewind')
      await rewind.fill('0')
      assert.equal(await slots('open').count(), 5)
      await cause.getByText('Nothing is decided yet.').waitFor()
      await rewind.fill('4')
      await snap('10-back-in-time')
      await scene.getByRole('button', { name: 'Play it back' }).click()
      await scene.getByTestId('scene-more').waitFor({ timeout: 30_000 })
      await scene.getByRole('button', { name: 'Play it back' }).waitFor()

      // The direction can be chosen again, and stays after a reload.
      await scene.getByTestId('scene-direction').click()
      await directionCard(page).getByRole('radio', { name: /^Plain/ }).check()
      await directionCard(page).getByRole('button', { name: 'Choose this direction' }).click()
      await directionCard(page).waitFor({ state: 'detached' })
      await page.reload()
      await page.locator('[data-testid=scene][data-direction=plain]').waitFor()
      await scene.getByTestId('scene-list').locator('summary').click()
      assert.ok(await scene.getByTestId('scene-list').locator('li').count() >= 10)
      await snap('11-other-direction')
      for (const place of ['Van', 'Shop']) {
        await scene.getByText(place, { exact: true }).click()
        await page.waitForTimeout(600)
        await scene.getByTestId('scene-drawing').screenshot({ path: path.join(ctx.out, `scene-${place}.png`) })
      }

      // A typeface the app does not carry, and no file yet: its letters come through this server. Without them the page
      // says that it shows another typeface.
      const other = await newProject(page, ctx, `Letters ${stamp}`)
      const book = fullBook(await (await page.request.get(`${ctx.url}/api/projects/${other}/brand.md`)).text()).replace('family: Fraunces', 'family: Archivo').replace('fallback: serif', 'fallback: sans-serif')
      await page.goto(`${ctx.url}/projects/${other}/brand`)
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(book) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      const found = (await page.request.get(`${ctx.url}/api/fonts/Archivo?weight=600`)).status()
      await page.goto(`${ctx.url}/projects/${other}/interview`)
      await scene.waitFor()
      if (found === 200) {
        await page.waitForFunction(() => [...document.fonts].some(f => f.family.includes('letters-Archivo-600') && f.status === 'loaded'))
        assert.equal(await scene.getByTestId('scene-letters').count(), 0)
        await snap('12-letters-of-archivo')
      } else ctx.notes.push('NOT RUN: jsDelivr could not be reached, so the letters of Archivo were not shown')
      await page.route('**/api/fonts/**', route => route.fulfill({ status: 204 }))
      await page.reload()
      await scene.getByTestId('scene-letters').getByText('No preview yet for Archivo.').waitFor()
      await snap('13-no-letters')
      await scene.getByRole('link', { name: 'Add the font files' }).click()
      await page.getByTestId('font').first().waitFor()
    }, { as: 'owner' })
  }
}

// Two decisions that cannot both hold: the owner sees both, chooses, and looks again at what rests on the one that changed.
journeys.contradictions = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview, a line that contradicts an earlier decision, then /brand',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Contradiction ${stamp}`, BIKE_CONTEXT)
      const clash = page.getByTestId('contradiction')
      const upTo = async (title, texts) => {
        for (;;) {
          await card(page).or(proposal(page)).first().waitFor()
          if (await proposal(page).count()) {
            await confirm(page)
            continue
          }
          if (await card(page).locator('h2').innerText() === title) return
          await answerRound(page, texts)
        }
      }
      await startInterview(page, ctx, projectId)
      await upTo('Which core line?', { 'Why does this work matter?': 'Nobody works on Sunday, so repairs are planned in the week.' })
      await answerRound(page, { 'Which core line?': 'Core line: "Here for you every day."' })
      await confirm(page)

      // Both decisions, why they clash and three ways out. Nothing is written yet.
      await clash.waitFor()
      assert.equal(await clash.getByTestId('party').count(), 2)
      assert.match(await clash.innerText(), /D4, Purpose[^]*Nobody works on Sunday[^]*The new line, Core message|D4, Purpose[^]*the new line, Core message/i)
      assert.equal(await clash.getByTestId('solution').count(), 3)
      const decisions = async () => (await (await page.request.get(`${ctx.url}/api/projects/${projectId}/interview`)).json()).decisions
      const before = await decisions()
      assert.ok(!before.some(d => d.section === 'Core message'), 'the line was written before the owner chose')
      await snap('1-contradiction')
      await clash.getByRole('button', { name: 'Previous' }).click()
      await proposal(page).getByTestId('proposed').waitFor()
      await confirm(page)
      await clash.waitFor()

      // Own words are possible, and going back from them changes nothing.
      await clash.getByRole('button', { name: 'Reword it myself' }).click()
      assert.ok(await clash.getByRole('button', { name: 'Use my text' }).isDisabled(), 'unchanged texts can be sent')
      assert.equal(await clash.getByRole('textbox').count(), 2)
      await clash.getByRole('button', { name: 'Previous' }).click()
      await clash.getByTestId('solution').filter({ hasText: 'Keep the new line' }).click()

      // D4 has its new text, approved. What rests on it waits for the owner; the next round waits too.
      const again = page.getByTestId('reviews')
      await again.waitFor()
      const after = await decisions()
      assert.match(after.find(d => d.n === 4).text, /^On Sunday one person is on call/)
      assert.equal(after.find(d => d.n === 4).status, 'approved')
      assert.ok(after.some(d => d.section === 'Core message' && d.text.includes('every day')))
      const waiting = await again.getByTestId('to-review').count()
      assert.ok(waiting >= 2, `${waiting} decisions to look at`)
      assert.equal(await card(page).count(), 0, 'a question next to what waits for another look')
      assert.match(await again.getByTestId('cause').innerText(), /^D4 now says: On Sunday one person is on call/)
      await snap('2-look-again')

      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.getByTestId('review-again').first().waitFor()
      assert.equal(await page.getByTestId('review-again').count(), waiting)
      await snap('3-in-the-book')
      await page.getByTestId('review-again').first().getByRole('button').click()
      await page.waitForFunction(n => document.querySelectorAll('[data-testid=review-again]').length === n, waiting - 1)

      // One reworded, the rest still holds, and the interview goes on.
      await page.goto(`${ctx.url}/projects/${projectId}/interview`)
      await again.waitFor()
      const first = again.getByTestId('to-review').first()
      const number = Number((await first.innerText()).match(/D(\d+)/)[1])
      await first.getByRole('button', { name: `Change D${number}` }).click()
      await first.getByRole('textbox').fill('Reworded after the change.')
      await first.getByRole('button', { name: 'Save this text' }).click()
      await page.waitForFunction(n => document.querySelectorAll('[data-testid=to-review]').length !== n, waiting - 1)
      assert.deepEqual((({ text, status }) => ({ text, status }))((await decisions()).find(d => d.n === number)), { text: 'Reworded after the change.', status: 'approved' })
      while (await again.count()) {
        const all = again.getByRole('button', { name: 'Mark all as still right' })
        await (await all.count() ? all : again.getByRole('button', { name: /still holds$/ })).first().click()
        await page.waitForTimeout(500)
      }
      await page.getByRole('button', { name: 'Continue the interview' }).click()
      await card(page).getByRole('heading', { name: 'Which name?' }).waitFor()

      // What the company says it does is longer than the sentence rule that comes later: counted, without a model.
      const long = 'We repair every city bike that can still be saved, in our own workshop in Ghent, before we ever talk about a new one.'
      const second = await newProject(page, ctx, `Too long ${stamp}`, BIKE_CONTEXT)
      await startInterview(page, ctx, second)
      await upTo('Which three traits, and which two not?', { 'Why does this work matter?': long })
      await answerRound(page)
      await proposal(page).getByRole('button', { name: /^Confirm/ }).click()
      await clash.waitFor()
      assert.match(await clash.innerText(), /One sentence has 24 words, and the limit is 18\./)
      assert.ok((await clash.innerText()).includes(long))
      await snap('4-too-long')
      await clash.getByRole('button', { name: 'Reword it myself' }).click()
      await clash.getByRole('textbox', { name: /^D\d+/ }).fill('We repair every city bike that can still be saved.')
      await clash.getByRole('button', { name: 'Use my text' }).click()
      await directionCard(page).waitFor()
      await direct(page)
      await page.getByTestId('reviews').or(card(page)).first().waitFor()
      const shorter = (await (await page.request.get(`${ctx.url}/api/projects/${second}/interview`)).json()).decisions
      assert.ok(shorter.some(d => d.text === 'We repair every city bike that can still be saved.'))
      assert.ok(!shorter.some(d => d.text === long))
    }, { as: 'owner' })
  }
}

// The owner hands the Audience section to the collaborator of the project "Bike shop", who answers it; the owner waits,
// then goes on. Needs `projects` to have run on this instance.
journeys.delegation = {
  feature: 'delegation',
  entry: 'browser: /brand "Hand over", the collaborator\'s /interview, the owner\'s /interview',
  async run(ctx) {
    needPerson('owner')
    needPerson('collaborator')
    await inBrowser(ctx, async (page, snap, t) => {
      await page.goto(ctx.url + '/projects')
      await page.getByRole('link', { name: 'Bike shop' }).click()
      await page.waitForURL(u => /^\/projects\/[\w-]+$/.test(u.pathname))
      await addContext(page, ctx, new URL(page.url()).pathname.split('/').pop())
      await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Approve' }).click()
      await page.getByLabel('Hand Audience to').selectOption({ label: 'Cas Collaborator' })
      await page.getByTestId('section-audience').getByRole('button', { name: 'Hand over' }).click()
      await page.getByTestId('section-audience').getByTestId('assignee').getByText('Handed to Cas Collaborator.').waitFor()
      await snap('1-handed-over')
      const interviewUrl = page.url().replace(/\/brand$/, '/interview')

      // The collaborator sees only that section: three needs, then nothing is left.
      const cas = await t.device('collaborator')
      await cas.page.getByRole('link', { name: 'Bike shop' }).click()
      assert.equal(await cas.page.getByTestId('progress').innerText(), '0 of 1 parts complete.')
      await cas.page.getByRole('link', { name: 'Start the interview' }).click()
      await cas.page.getByRole('button', { name: 'Start the interview' }).click()
      assert.equal((await answerRound(cas.page)).length, 3)
      // Their yes writes drafts: approving stays with the owner.
      await proposal(cas.page).getByRole('button', { name: 'Confirm', exact: true }).click()
      await cas.page.getByTestId('phase').getByText('Every part is complete').waitFor()
      await snap('2-collaborator-done', cas.page)
      // Only the project's own interview is open to them, and a project they do not belong to does not exist for them.
      assert.equal((await cas.page.request.post(`${ctx.url}/api/projects/none/interview`, { data: {} })).status(), 404)

      // The owner was not blocked by the hand-over: the owner's own sections stay open.
      await page.goto(interviewUrl)
      assert.equal(await page.getByTestId('phase').count(), 0)
      await page.getByRole('button', { name: 'Start the interview' }).click()
      await card(page).getByRole('heading', { name: 'Why does this work matter?' }).waitFor()
      await snap('3-owner-continues')
      await page.goto(interviewUrl.replace(/\/interview$/, '/brand'))
      await page.getByTestId('section-audience').getByTestId('decision').first().waitFor()
      assert.equal(await page.getByTestId('section-audience').getByTestId('decision').count(), 3)
      assert.equal((await page.getByTestId('section-audience').getByTestId('decision').getByText('draft', { exact: true }).count()), 3)
      await snap('4-audience-in-the-book')
    }, { as: 'owner' })
  }
}

journeys['brand-book'] = {
  feature: 'brand-book',
  entry: 'browser: a project\'s /brand, "Export brand.md" and "Import the file"',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Book ${stamp}`, BIKE_CONTEXT)
      await startInterview(page, ctx, projectId)
      await answerRound(page)
      await confirm(page)
      await card(page).getByRole('heading', { name: 'Why does this work matter?' }).waitFor()
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.getByTestId('section-audience').getByTestId('decision').nth(1).waitFor()
      assert.equal(await page.getByTestId('book-facts').innerText(), 'Status draft, version 1, in English.')
      await snap('1-book')

      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export brand.md' }).click()])
      assert.equal(download.suggestedFilename(), 'brand.md')
      const exported = fs.readFileSync(await download.path(), 'utf8')
      assert.match(exported, new RegExp(`^---\\nformat: 1\\nstatus: draft\\nversion: 1\\nlanguage: en\\nname: Book ${stamp}\\n`))
      assert.match(exported, /## Audience\n- D1 \[approved\] /)
      assert.ok(exported.includes('\n- D2 [approved] '))
      fs.writeFileSync(path.join(ctx.out, 'brand.md'), exported)
      ctx.artifacts.push('brand.md')

      // Back in: nothing is lost.
      const file = page.getByLabel('Choose a brand.md file')
      await file.setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(exported) })
      await page.getByLabel('Replace the decisions in this book').check()
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      const [again] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export brand.md' }).click()])
      assert.equal(fs.readFileSync(await again.path(), 'utf8'), exported, 'export after import differs from the file that went in')
      await snap('2-imported')

      // A file the checker refuses is named with its lines, and nothing changes.
      const broken = exported.replace('- D2 [approved]', '- D1 [approved]')
      await file.setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(broken) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('import-issues').waitFor()
      const issues = await page.getByTestId('import-issues').innerText()
      assert.match(issues, /decision D1 appears twice/)
      assert.match(issues, /Line \d+/)
      assert.equal(await page.getByTestId('imported').count(), 0)
      await snap('3-refused')
      for (const [locale, button, line] of [['nl', 'Het bestand importeren', /Regel \d+: besl[a-z]+ D1 komt twee keer voor/], ['fr', 'Importer le fichier', /Ligne \d+\u00A0: la décision D1 apparaît deux fois/]]) {
        await page.goto(`${ctx.url}/${locale}/projects/${projectId}/brand`)
        await page.waitForLoadState('networkidle')
        await page.locator('input[type=file]').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(broken) })
        await page.locator('form').filter({ hasText: button }).getByRole('checkbox').check()
        await page.getByRole('button', { name: button }).click()
        await page.getByTestId('import-issues').waitFor()
        assert.match(await page.getByTestId('import-issues').textContent(), line)
        await snap(`3-refused-${locale}`)
      }
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.waitForLoadState('networkidle')
      const [last] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export brand.md' }).click()])
      assert.equal(fs.readFileSync(await last.path(), 'utf8'), exported, 'a refused import changed the book')
    }, { as: 'owner' })
  }
}

// The plugin's own checker, when the plugin is installed: it judges what the app makes.
async function pluginChecker() {
  const base = path.join(process.env.HOME ?? '', '.claude/plugins/cache/wimsuenens/branding')
  if (!fs.existsSync(base)) return null
  const found = fs.readdirSync(base).map(d => path.join(base, d, 'scripts', 'check-showcase.mjs')).filter(f => fs.existsSync(f))
  found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
  return found[0] ? (await import(found[0])).checkShowcase : null
}

// The plugin's palette check for a template file (`checkPalette(file, brandText)`), or null without the plugin.
async function pluginPalette() {
  const base = path.join(process.env.HOME ?? '', '.claude/plugins/cache/wimsuenens/branding')
  if (!fs.existsSync(base)) return null
  const found = fs.readdirSync(base).map(d => path.join(base, d, 'scripts', 'check-palette.mjs')).filter(f => fs.existsSync(f))
  found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
  return found[0] ? (await import(found[0])).checkPalette : null
}

const SECTIONS = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Core message', 'Rules', 'Naming', 'Logo', 'Colour', 'Type', 'Imagery']

// A full book of one decision per section, made from the project's own export so the front matter stays the app's.
function fullBook(exported) {
  let text = exported.replace(/^(name: .+)$/m, `$1\ncolours:\n  - role: background\n    name: Paper\n    hex: "#F6F1E7"\n  - role: text\n    name: Ink\n    hex: "#1D1B16"\n  - role: primary\n    name: Rust\n    hex: "#9C3D1B"\nfonts:\n  - role: heading\n    family: Fraunces\n    licence: open\n    fallback: serif`)
  SECTIONS.forEach((section, i) => {
    text = text.replace(new RegExp(`^## ${section}\\n`, 'm'), `## ${section}\n- D${i + 1} [draft] Decision ${i + 1} of ${section}.\n`)
  })
  return text
}

journeys.presentation = {
  feature: 'presentation',
  entry: 'browser: a project\'s /brand ("Approve", "Edit") and /presentation ("Download the presentation", "Add the file"), then the downloaded file itself',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, tools) => {
      const projectId = await newProject(page, ctx, `Showcase ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(fullBook(exported)) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      assert.equal(await page.getByTestId('book-facts').innerText(), 'Status draft, version 1, in English.')
      await page.getByTestId('section-done').first().waitFor()
      await snap('1-drafts')

      // Approval: one decision, then every draft that is left.
      const first = page.getByTestId('section-purpose').getByTestId('decision').first()
      await first.getByRole('button', { name: 'Approve', exact: true }).click()
      await page.getByRole('button', { name: 'Approve all 10 drafts' }).click()
      await page.getByText('Status approved, version 1, in English.').waitFor()
      assert.equal(await page.getByTestId('approve-all').count(), 0)
      await snap('2-approved')

      // An approved decision changes only with a reason: draft again, version 2, the reason under Changes.
      const positioning = page.getByTestId('section-positioning').getByTestId('decision').first()
      await positioning.getByRole('button', { name: 'Edit' }).click()
      await positioning.getByRole('textbox', { name: 'Edit' }).fill('Positioning, reworded.')
      assert.equal(await positioning.getByRole('button', { name: 'Save' }).isDisabled(), true, 'saving without a reason must be impossible')
      await positioning.getByLabel('Why does it change?').fill('The market moved.')
      await positioning.getByRole('button', { name: 'Save' }).click()
      await page.getByText('Status draft, version 2, in English.').waitFor()
      await page.getByText(/v2 \(\d{4}-\d{2}-\d{2}\): D3 changed: The market moved\./).waitFor()
      await snap('3-changed')

      // The presentation, in the page and as a file.
      await page.goto(`${ctx.url}/projects/${projectId}/presentation`)
      const frame = page.frameLocator('[data-testid=presentation-frame]')
      await frame.getByText('Draft, not yet approved').first().waitFor()
      await snap('4-presentation-page')
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download the presentation' }).click()])
      assert.equal(download.suggestedFilename(), 'presentation.html')
      const html = fs.readFileSync(await download.path(), 'utf8')
      const file = path.join(ctx.out, 'presentation.html')
      fs.writeFileSync(file, html)
      ctx.artifacts.push('presentation.html')
      assert.ok(html.includes('<span data-d="D3">Positioning, reworded.</span>'))
      assert.doesNotMatch(html, /(?:src|href)=["']https?:/)
      const check = await pluginChecker()
      if (check) {
        const brand = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
        const problems = check(html, brand)
        assert.deepEqual(problems, [], 'the plugin\'s checker refused the presentation')
        ctx.notes.push('the branding plugin\'s check-showcase.mjs accepted the downloaded presentation')
      } else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its checker did not judge the presentation')

      // The file on its own, offline: eight slides, no sideways scroll at 1280 and at 390 px, and a reader's feedback.
      const reader = await tools.main.context.newPage()
      await reader.goto(`file://${file}`)
      assert.equal(await reader.locator('main > section.slide').count(), 8)
      await snap('5-file-1280', reader)
      await reader.setViewportSize({ width: 390, height: 844 })
      const overflow = await reader.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      assert.ok(overflow <= 0, `the presentation scrolls sideways by ${overflow}px at 390 px`)
      await snap('6-file-390', reader)
      await reader.setViewportSize({ width: 1280, height: 800 })
      await reader.getByRole('button', { name: 'Give feedback' }).click()
      await reader.getByRole('button', { name: 'D3 · Feedback' }).first().click()
      await reader.getByLabel('Proposed text').fill('Positioning, in the reader\'s words.')
      await reader.getByLabel('Comment', { exact: true }).fill('Shorter.')
      await reader.keyboard.press('Escape')
      await reader.getByRole('button', { name: 'Name and download' }).click()
      await reader.getByLabel('Your name').fill('Ann')
      const [feedbackDownload] = await Promise.all([reader.waitForEvent('download'), reader.getByRole('button', { name: 'Download feedback' }).click()])
      const feedback = fs.readFileSync(await feedbackDownload.path(), 'utf8')
      fs.writeFileSync(path.join(ctx.out, 'feedback.json'), feedback)
      ctx.artifacts.push('feedback.json')
      assert.equal(JSON.parse(feedback).format, 'branding-feedback')
      await snap('7-feedback-in-file', reader)
      await reader.close()

      // Back to the owner: the file is read, the proposal sits next to the text, and a draft can take it.
      await page.getByLabel('Choose a feedback file').setInputFiles({ name: 'feedback.json', mimeType: 'application/json', buffer: Buffer.from(feedback) })
      await page.getByRole('button', { name: 'Add the file' }).click()
      await page.getByTestId('feedback-added').waitFor()
      const row = page.getByTestId('feedback-decision')
      assert.match(await row.innerText(), /Positioning, in the reader's words\./)
      assert.match(await row.innerText(), /Shorter\./)
      await snap('8-feedback-read')
      // The brand book only points at it, from the decision it is about.
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const pointer = page.getByTestId('reader-feedback')
      await pointer.getByText('1 reader of the presentation said something about this.').waitFor()
      assert.equal(await pointer.count(), 1)
      await snap('8b-pointer')
      await pointer.getByRole('link', { name: 'Read the feedback' }).click()
      await row.getByText('Shorter.').waitFor()
      await page.waitForFunction(() => document.querySelector('[data-testid=feedback-decision]').getBoundingClientRect().top < innerHeight)
      await row.getByRole('button', { name: 'Use this text' }).click()
      await row.getByText('already in the text').waitFor()
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.getByText('Positioning, in the reader\'s words.').waitFor()
      await snap('9-text-taken')

      // A file about another brand is refused with its reason.
      await page.goto(`${ctx.url}/projects/${projectId}/presentation`)
      await page.getByLabel('Choose a feedback file').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...JSON.parse(feedback), brand: 'Other' })) })
      await page.getByRole('button', { name: 'Add the file' }).click()
      await page.getByRole('alert').getByText(/not on "Showcase /).waitFor()
    }, { as: 'owner' })
  }
}

// The names in a zip, from its central directory.
// The content of one stored file of our zip (it stores, it does not compress).
function zipEntry(file, name) {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]))
  let at = file.readUInt32LE(end + 16)
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    const length = file.readUInt16LE(at + 28)
    if (file.toString('utf8', at + 46, at + 46 + length) === name) {
      const local = file.readUInt32LE(at + 42)
      const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
      return file.subarray(start, start + file.readUInt32LE(at + 24))
    }
    at += 46 + length + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32)
  }
  return null
}

function zipNames(file) {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]))
  let at = file.readUInt32LE(end + 16)
  const out = []
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    const length = file.readUInt16LE(at + 28)
    out.push(file.toString('utf8', at + 46, at + 46 + length))
    at += 46 + length + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32)
  }
  return out
}

journeys.export = {
  feature: 'export',
  entry: 'browser: a project\'s /export (style guide, tokens, "Download the branding folder") and /fonts (font file, licence text)',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, tools) => {
      const projectId = await newProject(page, ctx, `Export ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(fullBook(exported)) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()

      // A draft book: no style guide, and the reason is on the page.
      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('guide-needs-approval').waitFor()
      assert.match(await page.getByTestId('guide-needs-approval').innerText(), /Still in draft: D1, D2/)
      assert.equal((await page.request.get(`${ctx.url}/api/projects/${projectId}/guide.html`)).status(), 409)
      await snap('1-draft-export')

      // Approved: the guide appears.
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.getByRole('button', { name: 'Approve all 11 drafts' }).click()
      await page.getByText('Status approved, version 1, in English.').waitFor()

      // Fonts: no file, then a file without its licence text, then both.
      await page.goto(`${ctx.url}/projects/${projectId}/fonts`)
      const heading = page.getByTestId('font').first()
      assert.match(await heading.getByTestId('font-state').innerText(), /no font file was added/)
      await heading.getByLabel('Font file for Fraunces').setInputFiles(path.join(root, 'branding/assets/fonts/Fraunces-Variable.ttf'))
      await heading.getByText(/the licence text is missing/).waitFor({ timeout: 60000 })
      await heading.getByLabel('Licence text of Fraunces').fill(fs.readFileSync(path.join(root, 'branding/assets/fonts/OFL-Fraunces.txt'), 'utf8'))
      await heading.getByRole('button', { name: 'Save the licence text' }).click()
      await heading.getByText('Embedded in the presentation and the style guide.').waitFor()
      await snap('2-fonts')

      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('guide-frame').waitFor()
      await page.frameLocator('[data-testid=guide-frame]').getByRole('heading', { name: 'Is this on-brand?' }).waitFor()
      assert.equal(await page.getByTestId('export-facts').innerText(), 'Status approved, version 1.')
      await snap('3-export')

      const brand = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const check = await pluginChecker()
      const [guideDownload] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-guide').getByRole('link', { name: 'Download' }).click()])
      const guide = fs.readFileSync(await guideDownload.path(), 'utf8')
      fs.writeFileSync(path.join(ctx.out, 'style-guide.html'), guide)
      ctx.artifacts.push('style-guide.html')
      assert.ok(guide.includes('@font-face { font-family: "Fraunces"'), 'the font is not embedded in the guide')
      assert.doesNotMatch(guide, /(?:src|href)=["']https?:/)
      if (check) {
        assert.deepEqual(check(guide, brand, { guide: true }), [], 'the plugin\'s checker refused the style guide')
        ctx.notes.push('the branding plugin\'s check-showcase.mjs --guide accepted the downloaded style guide')
      } else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its checker did not judge the style guide')

      const [tokensDownload] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-tokensJson').getByRole('link', { name: 'Download' }).click()])
      const tokens = JSON.parse(fs.readFileSync(await tokensDownload.path(), 'utf8'))
      assert.equal(tokens.color.primary.$value.hex, '#9c3d1b')
      assert.deepEqual(tokens.font.heading.$value, ['Fraunces', 'serif'])

      const [zipDownload] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-bundle').click()])
      const zipFile = fs.readFileSync(await zipDownload.path())
      fs.writeFileSync(path.join(ctx.out, 'branding.zip'), zipFile)
      ctx.artifacts.push('branding.zip')
      const names = zipNames(zipFile)
      for (const wanted of ['branding/brand.md', 'branding/presentation.html', 'branding/style-guide.html', 'branding/brand.tokens.json', 'branding/brand.tokens.css', 'branding/assets/fonts/fraunces.ttf', 'branding/assets/fonts/LICENSE-fraunces.txt']) assert.ok(names.includes(wanted), `${wanted} is not in the zip: ${names.join(', ')}`)

      // The guide file on its own, offline: no sideways scroll at 1280 and 390 px, sections in order, copy button works.
      const reader = await tools.main.context.newPage()
      await reader.goto(`file://${path.join(ctx.out, 'style-guide.html')}`)
      assert.equal(await reader.locator('main > section.part').count(), 9)
      await snap('4-guide-1280', reader)
      await reader.setViewportSize({ width: 390, height: 844 })
      const overflow = await reader.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      assert.ok(overflow <= 0, `the guide scrolls sideways by ${overflow}px at 390 px`)
      await snap('5-guide-390', reader)
      await reader.close()
    }, { as: 'owner' })
  }
}

journeys['brand-language'] = {
  feature: 'brand-book',
  entry: 'browser: a project\'s /interview in another language than the book, then /brand ("Change the language", "Translate the decisions", "Accept the translation")',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Language ${stamp}`)
      const markdown = async () => (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.goto(`${ctx.url}/nl/projects/${projectId}/interview`)
      const differs = page.getByTestId('language-differs')
      await differs.waitFor()
      assert.match(await differs.innerText(), /in het Engels\. Je scherm staat in het Nederlands\./)
      await differs.getByRole('button', { name: 'De taal wijzigen' }).click()
      await snap('1-differs')
      await differs.getByRole('button', { name: 'De taal wijzigen' }).click()
      await differs.waitFor({ state: 'detached' })
      assert.match(await markdown(), /^language: nl$/m)

      // A full, approved book: old and new side by side, nothing written before the yes, then one version more.
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(fullBook(await markdown()).replace('Decision 9 of Colour.', 'Background Paper #F6F1E7, text Ink #1D1B16.')) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      await page.getByTestId('approve-all').click()
      await page.getByText('Status approved, version 1, in Dutch.').waitFor()
      const before = await markdown()
      const panel = page.getByTestId('book-language')
      await panel.getByRole('button', { name: 'Change the language' }).click()
      await panel.getByRole('button', { name: 'Translate the decisions' }).click()
      await panel.getByTestId('translated').first().waitFor({ timeout: 180000 })
      assert.equal(await panel.getByTestId('translated').count(), 11)
      assert.equal(await markdown(), before, 'asking for a translation changed the book')
      await snap('2-compare')
      await panel.getByRole('textbox', { name: 'Translation of D1', exact: true }).fill('Written by the owner.')
      await panel.getByRole('button', { name: 'Accept the translation' }).click()
      await page.getByText('Status draft, version 2, in English.').waitFor()
      const after = await markdown()
      assert.match(after, /^- D1 \[draft\] Written by the owner\.$/m)
      assert.match(after, /^- v2 \(.+\): the language is English, it was Dutch$/m)
      await snap('3-accepted')

      // A change of an approved book is written down in the language of that book.
      const headers = { origin: ctx.url }
      for (const [language, line] of [['nl', 'D3 gewijzigd: Reden.'], ['fr', 'D3 modifiée\u00A0: Reden.']]) {
        const put = await page.request.post(`${ctx.url}/api/projects/${projectId}/brand`, { headers, data: { text: before.replace(/^language: nl$/m, `language: ${language}`), replace: true } })
        assert.ok(put.ok(), await put.text())
        const edit = await page.request.put(`${ctx.url}/api/projects/${projectId}/decisions/3`, { headers, data: { text: 'Positioning is now this.', why: 'Reden.' } })
        assert.ok(edit.ok(), await edit.text())
        await page.goto(`${ctx.url}/${language}/projects/${projectId}/brand`)
        await page.getByText(line).waitFor()
        await page.getByText(line).scrollIntoViewIfNeeded()
        await snap(`4-change-${language}`)
      }
    }, { as: 'owner' })
  }
}

// The people of a project talk about the brand book; the owner decides.
journeys.comments = {
  feature: 'comments',
  entry: 'browser: a project\'s /brand ("Comment" at a decision, "Use this text"), as the owner, a collaborator and the administrator',
  async run(ctx) {
    needPerson('owner')
    needPerson('admin')
    await inBrowser(ctx, async (page, snap, t) => {
      const projectId = await newProject(page, ctx, `Comments ${stamp}`)
      await page.getByLabel('Email address').fill(mail(`mia-${Date.now()}`))
      await page.getByRole('button', { name: 'Create a link' }).click()
      const url = await link(page)
      const brand = `${ctx.url}/projects/${projectId}/brand`
      const markdown = async () => (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const put = (text, replace = false) => page.request.post(`${ctx.url}/api/projects/${projectId}/brand`, { headers: { origin: ctx.url }, data: { text, replace } })
      assert.ok((await put(fullBook(await markdown()))).ok())
      await page.goto(brand)
      await page.getByTestId('approve-all').click()
      await page.getByText('Status approved, version 1, in English.').waitFor()
      const mia = await t.device()
      await joinOn(mia, url, 'Mia Member', u => u.pathname.startsWith(`/projects/${projectId}`))
      await mia.page.goto(brand)
      const at = (p, n) => p.getByTestId('decision').filter({ has: p.getByText(`D${n}`, { exact: true }) }).first()
      const said = (p, n) => at(p, n).getByTestId('comment')

      // The member comments, and proposes another text; the field starts with the text of the decision.
      await at(mia.page, 1).getByRole('button', { name: 'Comment on D1' }).click()
      await mia.page.getByLabel('Your comment').fill('Who is this for?\nI miss the riders.')
      await snap('1-writing', mia.page)
      await mia.page.getByRole('button', { name: 'Place the comment' }).click()
      await said(mia.page, 1).getByText('I miss the riders.').waitFor()
      await at(mia.page, 2).getByRole('button', { name: 'Comment on D2' }).click()
      await mia.page.getByLabel('Another text for this decision').check()
      const field = mia.page.getByLabel('Your text for this decision')
      assert.equal(await field.inputValue(), 'Decision 2 of Audience.')
      await field.fill('Daily riders in Ghent.')
      await mia.page.getByRole('button', { name: 'Place the proposal' }).click()
      await said(mia.page, 2).getByText('Proposes this text').waitFor()
      const whole = mia.page.getByTestId('comments-book')
      await whole.getByRole('button', { name: 'Comment', exact: true }).click()
      await mia.page.getByLabel('Your comment').fill('Nothing about our opening hours yet.')
      await mia.page.getByRole('button', { name: 'Place the comment' }).click()
      await whole.getByTestId('comment').waitFor()
      assert.equal(await mia.page.getByRole('button', { name: 'Use this text' }).count(), 0, 'a member can take a proposal over')
      assert.equal(await mia.page.getByRole('button', { name: 'Edit' }).count(), 0, 'a member can edit a decision')
      await snap('2-member', mia.page)

      // Their own words can be changed until somebody answers.
      await said(mia.page, 1).getByRole('button', { name: 'Change' }).click()
      await mia.page.getByLabel('Change what you wrote').fill('Who is this for? I miss the daily riders.')
      await mia.page.getByRole('button', { name: 'Save' }).click()
      await said(mia.page, 1).getByText('edited').waitFor()

      // The owner sees in the list of projects, in the rail and in the book that something was said, and where.
      await page.goto(`${ctx.url}/projects`)
      const card = page.getByTestId('project').filter({ hasText: `Comments ${stamp}` })
      await card.getByTestId('comment-count').getByText('3 open comments, 3 new').waitFor()
      await snap('2b-list')
      await page.goto(`${ctx.url}/projects/${projectId}`)
      await page.getByTestId('rail-comments').getByText('3 new').waitFor()
      await snap('2c-rail')
      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByTestId('step-approve').getByTestId('new-mark').first().waitFor()
      await snap('2d-rail-phone')
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.getByTestId('rail-comments').click()
      const talk = page.getByTestId('open-comments')
      await talk.getByText('3 open comments, 3 new').waitFor()
      assert.deepEqual(await talk.getByRole('link').allInnerTexts(), ['D1', 'D2', 'About the brand book as a whole'])
      await said(page, 1).getByTestId('new-comment-mark').waitFor()
      // Seen: the rail says so at once, while the marks stay on this page until the next visit.
      await page.getByTestId('rail-comments').getByText('3 open comments', { exact: true }).waitFor()
      assert.equal(await page.getByTestId('new-comment-mark').count(), 3)
      await snap('2e-book')
      await page.reload()
      await talk.getByText('3 open comments').waitFor()
      assert.equal(await page.getByTestId('new-comment-mark').count(), 0, 'a comment is new twice')
      await said(page, 1).getByRole('button', { name: 'Answer' }).click()
      await page.getByLabel('Your answer').fill('For them too. Good point.')
      await page.getByRole('button', { name: 'Place the answer' }).click()
      await said(page, 1).getByTestId('reply').getByText('For them too.').waitFor()
      await snap('3-answered')
      await mia.page.reload()
      await said(mia.page, 1).getByTestId('reply').getByText('(owner)').waitFor()
      await said(mia.page, 1).getByTestId('reply').getByTestId('new-comment-mark').waitFor()
      await mia.page.getByTestId('open-comments').getByText('3 open comments, 1 new').waitFor()
      assert.equal(await said(mia.page, 1).getByRole('button', { name: 'Change' }).count(), 0, 'an answered comment can still be changed')

      // The owner takes the proposal over through the ordinary field, with the ordinary reason.
      await said(page, 2).getByRole('button', { name: 'Use this text' }).click()
      await page.getByTestId('taking').getByText('A proposal by Mia Member.').waitFor()
      assert.equal(await page.getByLabel('Edit').inputValue(), 'Daily riders in Ghent.')
      await page.getByLabel('Edit').fill('Daily riders in Ghent and Bruges.')
      assert.ok(await page.getByRole('button', { name: 'Save' }).isDisabled(), 'an approved decision changes without a reason')
      await page.getByLabel('Why does it change?').fill('Mia knows them.')
      await snap('4-taking')
      await page.getByRole('button', { name: 'Save' }).click()
      await at(page, 2).getByText('1 closed comment').click()
      await at(page, 2).getByTestId('taken').waitFor()
      await at(page, 2).getByText('The text was: “Decision 2 of Audience.”').waitFor()
      assert.match(await markdown(), /^- D2 \[draft\] Daily riders in Ghent and Bruges\.$/m)
      await snap('5-taken')

      // Beside every button that approves: people are still talking. It does not block.
      await page.getByTestId('open-comments').getByText('You can approve while comments are open.').waitFor()
      await page.goto(`${ctx.url}/projects/${projectId}/presentation`)
      await page.getByTestId('approve-all').waitFor()
      await page.getByTestId('open-comments').getByRole('link', { name: '2 open comments' }).waitFor()
      await snap('5b-approve-presentation')
      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('brand-panel').getByTestId('open-comments').getByRole('link', { name: '2 open comments' }).waitFor()
      await snap('5c-approve-panel')
      await page.getByTestId('open-comments').getByRole('link').click()
      await at(page, 2).waitFor()

      // Somebody writes about a text that is gone by then: the page says so and shows the new one.
      await at(mia.page, 2).getByRole('button', { name: 'Comment on D2' }).click()
      await mia.page.getByLabel('Your comment').fill('Why not Antwerp?')
      await mia.page.getByRole('button', { name: 'Place the comment' }).click()
      await mia.page.getByRole('alert').getByText('This decision changed while you were writing.').waitFor()
      await at(mia.page, 2).getByText('Daily riders in Ghent and Bruges.').waitFor()
      await snap('6-changed-meanwhile', mia.page)
      await mia.page.getByRole('button', { name: 'Place the comment' }).click()
      await said(mia.page, 2).getByText('Why not Antwerp?').waitFor()

      // Closed and opened again; removed with an answer under it, which stays.
      await said(mia.page, 1).getByRole('button', { name: 'Close' }).click()
      await at(mia.page, 1).getByText('1 closed comment').click()
      await at(mia.page, 1).getByRole('button', { name: 'Open again' }).click()
      await said(mia.page, 1).getByRole('button', { name: 'Remove' }).first().click()
      await said(mia.page, 1).getByText('Remove this for good?').waitFor()
      await snap('7-sure', mia.page)
      await said(mia.page, 1).getByRole('button', { name: 'Remove' }).first().click()
      await said(mia.page, 1).getByText('This comment was removed.').waitFor()
      await said(mia.page, 1).getByTestId('reply').getByText('For them too.').waitFor()

      // A decision that goes takes its comments to a place of their own.
      await page.reload()
      await at(page, 2).getByRole('button', { name: 'Remove' }).last().waitFor()
      const drop = await page.request.delete(`${ctx.url}/api/projects/${projectId}/decisions/2`, { headers: { origin: ctx.url }, data: {} })
      assert.ok(drop.ok(), await drop.text())
      await page.reload()
      const gone = page.getByTestId('comments-gone')
      await gone.getByText('Why not Antwerp?').waitFor()
      await gone.getByText('Written about an earlier text: “Daily riders in Ghent and Bruges.”').waitFor()
      await snap('8-gone')

      // None of it is in a file that leaves the project.
      const secret = /Antwerp|For them too|opening hours/
      assert.doesNotMatch(await markdown(), secret)
      const shown = await page.request.get(`${ctx.url}/api/projects/${projectId}/presentation.html`)
      assert.ok(shown.ok())
      assert.doesNotMatch(await shown.text(), secret)
      const zip = path.join(ctx.out, 'bundle.zip')
      fs.writeFileSync(zip, await (await page.request.get(`${ctx.url}/api/projects/${projectId}/bundle.zip`)).body())
      const inside = execFileSync('unzip', ['-p', zip], { maxBuffer: 1e9 }).toString('utf8')
      assert.ok(inside.includes('Decision 3 of Positioning.'), 'the folder was not read')
      assert.doesNotMatch(inside, secret)

      // The administrator with a grant reads, and only reads. Somebody outside sees nothing.
      const admin = await t.device('admin')
      const api = `${ctx.url}/api/projects/${projectId}/comments`
      assert.equal((await admin.page.request.get(api)).status(), 404)
      assert.ok((await page.request.post(`${ctx.url}/api/projects/${projectId}/grant`, { headers: { origin: ctx.url } })).ok())
      await admin.page.goto(brand)
      await admin.page.getByText('Why not Antwerp?').waitFor()
      for (const name of ['Comment', 'Answer', 'Close', 'Remove']) assert.equal(await admin.page.getByRole('button', { name, exact: true }).count(), 0, `the administrator sees ${name}`)
      assert.equal((await admin.page.request.post(api, { headers: { origin: ctx.url }, data: { decision: null, kind: 'comment', text: 'x' } })).status(), 403)
      await snap('9-administrator', admin.page)

      // In Dutch and French, and on a phone.
      for (const locale of ['nl', 'fr']) {
        await page.goto(`${ctx.url}/${locale}/projects/${projectId}/brand`)
        await page.getByTestId('comments-gone').waitFor()
        await snap(`10-${locale}`)
      }
      await page.setViewportSize({ width: 390, height: 844 })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways on a phone')
      await snap('11-phone')
    }, { as: 'owner' })
  }
}

// The whole book compared with itself: two decisions that were imported together and clash.
journeys['book-check'] = {
  feature: 'brand-book',
  entry: 'browser: a project\'s /brand ("Check the whole book"), then the solutions',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Check ${stamp}`)
      const markdown = async () => (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      await page.getByTestId('book-facts').waitFor()
      assert.equal(await page.getByTestId('book-check').count(), 0, 'an empty book can be checked')
      const planted = fullBook(await markdown()).replace(/Decision \d+ of Purpose\./, 'Nobody works on Sunday.').replace(/Decision \d+ of Core message\./, 'Core line: "Here for you every day."').replace(/Decision \d+ of Rules\./, 'No exclamation marks.').replace(/Decision \d+ of Positioning\./, 'We say "Repaired today!" on the door.')
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(planted) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      await page.getByTestId('approve-all').click()
      await page.getByText('Status approved, version 1').waitFor()
      const before = await markdown()

      const panel = page.getByTestId('book-check')
      const clash = panel.getByTestId('contradiction')
      const check = () => panel.getByRole('button', { name: 'Check the whole book' }).click()
      await check()
      await clash.waitFor({ timeout: 180000 })
      assert.match(await clash.innerText(), /1 of 2/)
      assert.equal(await clash.getByTestId('party').count(), 2)
      await snap('1-found')
      await clash.getByRole('button', { name: 'Stop without changes' }).click()
      await clash.waitFor({ state: 'detached' })
      assert.equal(await markdown(), before, 'checking changed the book')

      // One can stand, the other gets a ready solution. Both are written at the end.
      await check()
      await clash.waitFor({ timeout: 180000 })
      for (let i = 0; i < 2; i++) {
        if (/exclamation/.test(await clash.getByTestId('contradiction-why').innerText())) await clash.getByRole('button', { name: 'Both hold, change nothing' }).click()
        else {
          await snap('2-sunday')
          await clash.getByTestId('solution').first().click()
        }
      }
      await panel.getByTestId('check-result').getByText('Your choices are in the book.').waitFor()
      const after = await markdown()
      assert.match(after, /\[approved\] Core line: "Here for you from Monday to Saturday\."/)
      assert.match(after, /^- v2 \(.+\): D\d+ changed: /m)
      assert.match(after, /^version: 2$/m)
      assert.ok(after.includes('We say "Repaired today!" on the door.'))
      await page.getByTestId('section-core').getByText('from Monday to Saturday').waitFor()
      await snap('3-settled')

      // Neither comes back.
      await check()
      await panel.getByTestId('check-result').getByText('We compared 11 decisions and found no contradiction.').waitFor({ timeout: 180000 })
      await snap('4-nothing-left')
    }, { as: 'owner' })
  }
}

journeys.logo = {
  feature: 'logo',
  entry: 'browser: a project\'s /logo (upload a file, draw three concepts, use one), then the presentation, the guide and the zip',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, tools) => {
      const projectId = await newProject(page, ctx, `Logo ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(fullBook(exported).replace('Decision 9 of Colour.', 'Background Paper #F6F1E7, text Ink #1D1B16, primary Rust #9C3D1B.').replace(/Decision \d+ of Logo\./, 'A symbol beside the name: a wheel.')) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      assert.equal(await page.getByTestId('section-colour').getByTestId('colour').count(), 3, 'the colours of the decision are not shown')
      await page.getByTestId('section-colour').scrollIntoViewIfNeeded()
      await snap('0-colours')

      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('step-draw').getByRole('link', { name: 'Draw' }).click()
      await page.getByTestId('logo-none').waitFor()
      await snap('1-no-logo')

      // A file that breaks the rules is refused with every reason; one without xmlns is accepted and made to render.
      const svg = fill => `<svg viewBox="0 0 220 60" role="img" aria-label="Logo shop"><title>Logo shop</title><text x="10" y="42" textLength="190" lengthAdjust="spacingAndGlyphs" font-family="Georgia, serif" font-size="34" fill="${fill}">Logo shop</text></svg>`
      const primary = page.locator('[data-testid=logo-variant][data-variant=primary]')
      // As a person does it: a click on the button opens the file window.
      const pickFile = async (file) => {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), primary.getByText('Choose a file').click()])
        await chooser.setFiles(file)
      }
      await pickFile({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg('#FF0000').replace('</svg>', '<style>text{fill:red}</style></svg>')) })
      const refusal = await primary.getByTestId('logo-error').innerText()
      assert.match(refusal, /not in the palette/)
      assert.match(refusal, /<style>/)
      await snap('2-refused')
      // The same refusal in the language of the page, with its reasons.
      for (const [locale, says, reason] of [['nl', 'Dit logo komt niet door de controle: ', 'kleur #FF0000 staat niet in het palet van brand.md'], ['fr', 'Ce logo ne passe pas le contrôle\u00A0: ', 'la couleur #FF0000 n’est pas dans la palette de brand.md']]) {
        await page.goto(`${ctx.url}/${locale}/projects/${projectId}/logo`)
        await page.waitForLoadState('networkidle')
        await primary.locator('input[type=file]').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg('#FF0000')) })
        const said = (await primary.getByTestId('logo-error').textContent()).trim()
        assert.ok(said.startsWith(says) && said.includes(reason), `${locale}: ${said}`)
        await snap(`2-refused-${locale}`)
      }
      await page.goto(`${ctx.url}/projects/${projectId}/logo`)
      await page.waitForLoadState('networkidle')
      await pickFile({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg('#1D1B16')) })
      await primary.getByText('Uploaded by you').waitFor()
      assert.match(await page.getByTestId('logo-status').innerText(), /Your own file/)
      const shown = await primary.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)
      assert.ok(shown, 'the uploaded logo does not render as an image')
      const served = await page.request.get(`${ctx.url}/api/projects/${projectId}/logo/logo/primary.svg`)
      assert.match(served.headers()['content-security-policy'], /default-src 'none'/)
      assert.equal(served.headers()['x-content-type-options'], 'nosniff')
      await snap('3-uploaded')

      // Concepts: drawn from the book, one chosen. Without a model they are the three Blazonry draws itself.
      await page.getByTestId('logo-draw').click()
      await page.getByTestId('logo-concept').first().waitFor({ timeout: 180000 })
      const concepts = await page.getByTestId('logo-concept').count()
      if (ctx.state.model === 'scripted') assert.equal(concepts, 3)
      else assert.ok(concepts >= 1, 'the model drew no concept that passes the checks')
      for (const img of await page.getByTestId('logo-concept').locator('img').all()) assert.ok(await img.evaluate(i => i.complete && i.naturalWidth > 0), 'a concept does not render')
      // The book says a symbol beside the name: no concept is another kind of logo.
      for (const c of await page.getByTestId('logo-concept').all()) assert.equal(await c.getAttribute('data-direction'), 'symbol', 'a concept ignores the decision about the sign')
      await snap('4-concepts')
      await page.getByTestId('logo-concept').first().getByTestId('logo-use').click()
      await page.getByText('Drawn from the brand book').waitFor()
      assert.match(await page.getByTestId('logo-status').innerText(), /Concept\. A designer should finish it/)
      await snap('5-chosen')

      // The book follows the files, and the files that go out show the logo, inline, as a concept.
      const book = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      assert.match(book, /logo_status: concept/)
      assert.match(book, /logo:\n {2}- variant: primary\n {4}path: assets\/logo-primary\.svg/)
      const presentation = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/presentation.html`)).text()
      assert.match(presentation, /data-logo-status="concept"[^>]*><svg class="logo" xmlns=/)
      const check = await pluginChecker()
      if (check) {
        assert.deepEqual(check(presentation, book), [], 'the plugin\'s checker refused the presentation with a logo')
        ctx.notes.push('the branding plugin\'s check-showcase.mjs accepted the presentation with the drawn logo inline')
      } else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its checker did not judge the presentation')
      const zipFile = Buffer.from(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/bundle.zip`)).body())
      assert.ok(zipNames(zipFile).includes('branding/assets/logo-primary.svg'), 'the logo is not in the zip')
      fs.writeFileSync(path.join(ctx.out, 'presentation.html'), presentation)
      ctx.artifacts.push('presentation.html')
      const reader = await tools.main.context.newPage()
      await reader.goto(`file://${path.join(ctx.out, 'presentation.html')}`)
      await reader.locator('svg.logo').first().waitFor()
      await snap('6-presentation-logo', reader)
      await reader.close()

      // Removing it empties the list in the book again.
      await page.goto(`${ctx.url}/projects/${projectId}/logo`)
      await page.locator('[data-testid=logo-variant][data-variant=primary]').getByRole('button', { name: 'Remove' }).click()
      await page.getByTestId('logo-none').waitFor()
      assert.doesNotMatch(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text(), /\nlogo:\n/)
    }, { as: 'owner' })
  }
}

journeys.icons = {
  feature: 'icons',
  entry: 'browser: a project\'s /icons (measure a set, use it), then the presentation, the guide and the zip',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, tools) => {
      const projectId = await newProject(page, ctx, `Icons ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const book = fullBook(exported).replace('Decision 11 of Imagery.', 'Outline icons on a 24 px grid with a 2 px stroke.')
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(book) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      await page.getByRole('button', { name: 'Approve all 11 drafts' }).click()
      await page.getByText('Status approved, version 1, in English.').waitFor()

      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('step-draw').getByRole('link', { name: 'Draw' }).click()
      await page.getByTestId('page-icons').click()
      await page.getByTestId('icons-none').waitFor()
      assert.match(await page.getByTestId('icons-decided').innerText(), /stroke of 2 px/)

      // The installed set draws 1.5 px, the decision says 2: measured, refused, with both numbers and a way out.
      const heroicons = page.locator('[data-testid=icon-set][data-prefix=heroicons]')
      await heroicons.getByRole('button', { name: 'Measure Heroicons' }).click()
      await heroicons.getByTestId('icon-verdict').waitFor()
      assert.match(await heroicons.getByTestId('icon-measured').innerText(), /1\.5 px on a 24 px grid/)
      assert.match(await heroicons.getByTestId('icon-verdict').innerText(), /draws with 1\.5 px and the decisions say 2 px/)
      assert.equal(await heroicons.getByTestId('icon-use').count(), 0)
      await heroicons.getByRole('link', { name: 'Change the decision' }).waitFor()
      await snap('1-mismatch')

      // Lucide is read from jsDelivr (only its name leaves the machine). Offline, it is "not measured" and nothing else happens.
      const lucide = page.locator('[data-testid=icon-set][data-prefix=lucide]')
      await lucide.getByRole('button', { name: 'Measure Lucide' }).click()
      await lucide.getByTestId('icon-result').waitFor({ timeout: 90000 })
      if (/Not measured/.test(await lucide.getByTestId('icon-result').innerText())) {
        ctx.notes.push(`NOT RUN: Lucide could not be measured here (${(await lucide.getByTestId('icon-result').innerText()).trim()}), so the library-set path to the pages and the zip was not driven`)
        await snap('2-not-measured')
        return
      }
      assert.match(await lucide.getByTestId('icon-measured').innerText(), /2 px on a 24 px grid/)
      assert.match(await lucide.getByTestId('icon-verdict').innerText(), /fits the brand book/)
      await snap('2-lucide-measured')
      await lucide.getByTestId('icon-use').click()
      await page.getByTestId('icons-current').waitFor()
      assert.match(await page.getByTestId('icons-current').innerText(), /Lucide, 24 px grid, 2 px stroke/)
      await snap('3-chosen')

      const brand = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      assert.match(brand, /icons:\n {2}- set: Lucide\n {4}source: https:\/\/github.com\/lucide-icons\/lucide\n {4}licence: open\n {4}size: 24\n {4}stroke: 2/)
      const presentation = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/presentation.html`)).text()
      const guide = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/guide.html`)).text()
      assert.ok((guide.match(/data-icon-set="Lucide"/g) ?? []).length >= 4, 'the guide shows no Lucide specimens')
      assert.match(guide, /Icons: Lucide, ISC, https:\/\/github.com\/lucide-icons\/lucide/)
      const zipFile = Buffer.from(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/bundle.zip`)).body())
      const licence = zipEntry(zipFile, 'branding/assets/icons/LICENSE-lucide.txt')
      assert.ok(licence && /ISC License/i.test(licence.toString()), 'the licence text of the set is not in the zip')
      const dir = fs.mkdtempSync(path.join(ctx.out, 'folder-'))
      fs.mkdirSync(path.join(dir, 'assets', 'icons'), { recursive: true })
      fs.writeFileSync(path.join(dir, 'assets', 'icons', 'LICENSE-lucide.txt'), licence)
      const check = await pluginChecker()
      if (check) {
        assert.deepEqual(check(presentation, brand, { dir }), [], 'the plugin\'s checker refused the presentation with icons')
        assert.deepEqual(check(guide, brand, { guide: true, dir }), [], 'the plugin\'s checker refused the guide with icons')
        ctx.notes.push('the branding plugin\'s check-showcase.mjs accepted the presentation and the guide with Lucide icons and the licence file')
      } else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its checker did not judge the pages with icons')
      fs.writeFileSync(path.join(ctx.out, 'style-guide.html'), guide)
      ctx.artifacts.push('style-guide.html')
      const reader = await tools.main.context.newPage()
      await reader.goto(`file://${path.join(ctx.out, 'style-guide.html')}`)
      await reader.locator('#imagery svg.icon').first().scrollIntoViewIfNeeded()
      await snap('4-guide-icons', reader)
      await reader.close()

      // Removing the set takes it out of the book and the files.
      await page.goto(`${ctx.url}/projects/${projectId}/icons`)
      await page.getByRole('button', { name: 'Remove the set' }).click()
      await page.getByTestId('icons-none').waitFor()
      assert.doesNotMatch(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text(), /\nicons:\n/)
    }, { as: 'owner' })
  }
}

journeys['own-icons'] = {
  feature: 'own-icons',
  entry: 'browser: a project\'s /own-icons (name concepts, draw, keep one drawing each), then the presentation, the guide and the zip',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, tools) => {
      const projectId = await newProject(page, ctx, `Own icons ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/own-icons`)
      assert.match(await page.getByTestId('own-no-rules').innerText(), /decisions of the brand book/)
      await snap('1-no-stroke')

      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const book = fullBook(exported).replace('Decision 11 of Imagery.', 'Outline icons on a 24 px grid with a 1.5 px stroke.')
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(book) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      await page.getByRole('button', { name: 'Approve all 11 drafts' }).click()
      await page.getByText('Status approved, version 1, in English.').waitFor()

      await page.goto(`${ctx.url}/projects/${projectId}/own-icons`)
      assert.match(await page.getByTestId('own-rules').innerText(), /24 px grid with a 1\.5 px stroke, as the Imagery decisions say/)
      await page.getByTestId('own-concepts').fill('Repair\nWheel')
      await page.getByTestId('own-draw').click()
      assert.match(await page.getByTestId('own-error').innerText(), /Name 4 to 8 concepts/)
      await page.getByTestId('own-concepts').fill('Repair\nWheel\nWarranty\nWorkshop')
      await page.getByTestId('own-draw').click()
      await page.getByTestId('own-row').first().waitFor({ timeout: 240000 })
      assert.equal(await page.getByTestId('own-row').count(), 4)
      const drawn = await page.getByTestId('own-cell').locator('img').count()
      if (ctx.state.model === 'scripted') assert.equal(drawn, 12)
      else assert.ok(drawn >= 8, `the model drew only ${drawn} of 12 icons that pass the checks`)
      for (const img of await page.getByTestId('own-cell').locator('img').all()) assert.ok(await img.evaluate(i => i.complete && i.naturalWidth > 0), 'a drawing does not render')
      await snap('2-drawn')

      // Merge two directions, keep the set.
      await page.getByLabel('wheel, direction B').check()
      await page.getByTestId('own-save').click()
      await page.getByTestId('own-kept').waitFor()
      assert.equal(await page.getByTestId('own-icon').count(), 4)
      await snap('3-kept')

      const brand = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      assert.match(brand, /icons:\n {2}- set: Own icons [^\n]+ icons\n {4}source: custom\n {4}path: assets\/icons\n {4}size: 24\n {4}stroke: 1\.5/)
      const presentation = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/presentation.html`)).text()
      const guide = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/guide.html`)).text()
      assert.equal((guide.match(/data-icon-set="Own icons [^"]+ icons"/g) ?? []).length, 4)
      const check = await pluginChecker()
      if (check) {
        assert.deepEqual(check(presentation, brand), [], 'the plugin\'s checker refused the presentation with own icons')
        assert.deepEqual(check(guide, brand, { guide: true }), [], 'the plugin\'s checker refused the guide with own icons')
        ctx.notes.push('the branding plugin\'s check-showcase.mjs accepted the presentation and the guide with the own icons inline')
      } else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its checker did not judge the pages with own icons')
      const zipFile = Buffer.from(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/bundle.zip`)).body())
      const names = zipNames(zipFile)
      for (const wanted of ['branding/assets/icons/repair.svg', 'branding/assets/icons/warranty.svg', 'branding/assets/icons/icons.svg', 'branding/assets/icons/sheet.html']) assert.ok(names.includes(wanted), `${wanted} is not in the zip`)
      fs.writeFileSync(path.join(ctx.out, 'sheet.html'), zipEntry(zipFile, 'branding/assets/icons/sheet.html'))
      ctx.artifacts.push('sheet.html')
      const reader = await tools.main.context.newPage()
      await reader.goto(`file://${path.join(ctx.out, 'sheet.html')}`)
      assert.equal(await reader.locator('figure').count(), 8)
      await snap('4-proof-sheet', reader)
      await reader.close()

      await page.getByRole('button', { name: 'Remove the set' }).click()
      await page.getByTestId('own-none').waitFor()
      assert.doesNotMatch(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text(), /source: custom/)
    }, { as: 'owner' })
  }
}

journeys.templates = {
  feature: 'templates',
  entry: 'browser: a project\'s /templates (choose a layout and a comment per template), then the template files, the guide and the zip',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, tools) => {
      const projectId = await newProject(page, ctx, `Templates ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(fullBook(exported).replace('Decision 5 of Core message.', 'Core line: "Say it once."')) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      await page.getByRole('button', { name: 'Approve all 11 drafts' }).click()
      await page.getByText('Status approved, version 1, in English.').waitFor()

      // A logo with letters in it, as most logos have: the Office files need it as an image.
      const logoSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 100" role="img" aria-label="Spokes"><title>Spokes</title><circle cx="50" cy="50" r="34" fill="none" stroke="#9C3D1B" stroke-width="9"/><text x="106" y="64" textLength="190" lengthAdjust="spacingAndGlyphs" font-family="Fraunces, serif" font-size="52" font-weight="600" fill="#1D1B16">Spokes</text></svg>'
      const put = await page.request.put(`${ctx.url}/api/projects/${projectId}/logo/primary`, { headers: { origin: ctx.url }, multipart: { file: { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(logoSvg) } } })
      assert.ok(put.ok(), `the logo was refused: ${await put.text()}`)

      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('page-templates').click()
      await page.getByTestId('template-type').first().waitFor()
      assert.equal(await page.getByTestId('template-type').count(), 7)
      for (const img of await page.locator('[data-testid="template-type"] img').all()) assert.ok(await img.evaluate(i => i.complete && i.naturalWidth > 0), 'a mockup does not render')
      await snap('1-mockups')

      const wanted = { 'social-square': 'B', 'onepager': 'A', 'letter': 'A', 'quote': 'A', 'report': 'A', 'email-signature': 'B', 'slide': 'A' }
      for (const [type, layout] of Object.entries(wanted)) {
        await page.getByTestId(`layout-${type}-${layout}`).check()
        await page.getByTestId(`note-${type}`).fill(`Comment on the ${type}.`)
        await page.getByTestId(`choose-${type}`).click()
        await page.getByTestId(`chosen-${type}`).waitFor()
      }
      await snap('2-chosen')

      const brand = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const check = await pluginChecker()
      const palette = await pluginPalette()
      const base = `${ctx.url}/api/projects/${projectId}`
      const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-templates-'))
      fs.mkdirSync(path.join(folder, 'templates'))
      for (const type of Object.keys(wanted)) {
        const file = `${type}-v1.html`
        const html = await (await page.request.get(`${base}/templates/${file}`)).text()
        assert.ok(!html.includes('Core line'), `${file} shows the label of the core line`)
        if (type === 'slide') assert.ok(html.includes('>Say it once.<'), 'the slides do not show the core line')
        assert.match(html, />example</, `${file} is not labelled example`)
        assert.doesNotMatch(html.replaceAll('xmlns="http://www.w3.org/2000/svg"', ''), /<script|https?:\/\//, `${file} loads or runs something`)
        fs.writeFileSync(path.join(folder, 'templates', file), html)
        fs.writeFileSync(path.join(ctx.out, file), html)
        ctx.artifacts.push(file)
        if (palette) assert.deepEqual(palette(path.join(folder, 'templates', file), brand).problems, [], `the plugin's palette check refused ${file}`)
      }
      if (palette) ctx.notes.push('the branding plugin\'s check-palette.mjs accepted all seven HTML templates')
      else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its palette check did not judge the templates')
      // The signature carries the logo as an image that a mail program shows.
      assert.match(fs.readFileSync(path.join(ctx.out, 'email-signature-v1.html'), 'utf8'), /<img src="data:image\/png;base64,/)

      // The Word and PowerPoint files, by their links on the page: real packages with the logo as an image.
      assert.equal(await page.getByTestId('without-logo').count(), 0, 'the logo did not become an image')
      for (const [type, kinds] of [['letter', ['docx', 'dotx']], ['quote', ['docx', 'dotx']], ['report', ['docx', 'dotx']], ['slide', ['pptx', 'potx']]]) {
        for (const kind of kinds) {
          const file = `${type}-v1.${kind}`
          const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId(`office-${type}`).locator(`a[download="${file}"]`).click()])
          await download.saveAs(path.join(ctx.out, file))
          ctx.artifacts.push(file)
          const office = fs.readFileSync(path.join(ctx.out, file))
          const parts = zipNames(office)
          assert.ok(parts.includes('[Content_Types].xml') && parts.some(n => n.endsWith('/media/logo.png')), `${file} has no logo`)
          if (kind.endsWith('x') && !kind.startsWith('p')) assert.match(zipEntry(office, 'word/document.xml').toString(), { letter: /Subject of the letter/, quote: /Quote number/, report: /Title of the report/ }[type])
          if (kind === 'docx') fs.writeFileSync(path.join(ctx.out, 'logo.png'), zipEntry(office, 'word/media/logo.png'))
          fs.writeFileSync(path.join(folder, 'templates', file), office)
        }
      }
      ctx.artifacts.push('logo.png')
      const fonts = Buffer.from(await (await page.request.get(`${base}/templates/fonts.zip`)).body())
      assert.match(zipEntry(fonts, 'README.txt').toString(), /Install these fonts/)
      ctx.notes.push(`fonts to install: ${zipNames(fonts).join(', ')}`)
      // A browser refuses a font file that is broken.
      for (const name of zipNames(fonts).filter(n => n.endsWith('.ttf'))) await page.evaluate(async data => void await new FontFace('probe', `url(data:font/ttf;base64,${data})`).load(), zipEntry(fonts, name).toString('base64'))
      const guide = await (await page.request.get(`${base}/guide.html`)).text()
      for (const file of ['letter-v1.docx', 'quote-v1.docx', 'report-v1.docx', 'slide-v1.pptx']) assert.ok(guide.includes(`href="templates/${file}"`), `the guide does not link ${file}`)
      for (const type of Object.keys(wanted)) assert.ok(guide.includes(`href="templates/${type}-v1.html"`), `the guide does not link the ${type} template`)
      if (check) {
        assert.deepEqual(check(guide, brand, { guide: true, dir: folder }), [], 'the plugin\'s checker refused the guide with template links')
        ctx.notes.push('the branding plugin\'s check-showcase.mjs accepted the guide with its template links')
      }
      const zipFile = Buffer.from(await (await page.request.get(`${base}/bundle.zip`)).body())
      const names = zipNames(zipFile)
      for (const wantedName of ['branding/templates/slide-v1.html', 'branding/templates/slide-v1.potx', 'branding/templates/letter-v1.docx', 'branding/templates/fonts/README.txt', 'branding/templates/templates.md', 'branding/templates/mockups/slide-A-title.svg', 'branding/templates/mockups/email-signature-B-signature.svg']) assert.ok(names.includes(wantedName), `${wantedName} is not in the zip`)
      assert.match(zipEntry(zipFile, 'branding/templates/templates.md').toString(), /Comment on the onepager\./)

      // Look at the files as a reader opens them: each in its own page.
      for (const type of Object.keys(wanted)) {
        const reader = await tools.main.context.newPage()
        await reader.setViewportSize({ width: 1280, height: 900 })
        await reader.goto(`file://${path.join(ctx.out, `${type}-v1.html`)}`)
        await snap(`3-${type}`, reader)
        await reader.close()
      }

      await page.getByTestId('remove-slide').click()
      await page.getByTestId('chosen-slide').waitFor({ state: 'detached' })
    }, { as: 'owner' })
  }
}

journeys.review = {
  feature: 'review',
  entry: 'browser: a project\'s /review (paste a text, add an HTML file), then the kept reports and the zip',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Review ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/brand`)
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      await page.getByLabel('Choose a brand.md file').setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(fullBook(exported).replace('Decision 5 of Core message.', 'Core line: "Say it once."')) })
      await page.getByRole('button', { name: 'Import the file' }).click()
      await page.getByTestId('imported').waitFor()
      await page.getByRole('button', { name: 'Approve all 11 drafts' }).click()
      await page.getByText('Status approved, version 1, in English.').waitFor()
      const brand = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const name = brand.match(/^name: "?([^"\n]+)"?$/m)[1]

      await page.goto(`${ctx.url}/projects/${projectId}/export`)
      await page.getByTestId('page-review').click()
      await page.getByTestId('review-title').waitFor()
      await snap('1-empty')

      await page.getByTestId('review-title').fill('Spring flyer')
      await page.getByTestId('review-text').fill(`Say it once. Visit ${name.toUpperCase()} today!`)
      await page.getByTestId('review-run').click()
      await page.getByTestId('review-result').waitFor({ timeout: 240000 })
      const model = ctx.state.model !== 'scripted'
      const notes = await page.getByTestId('review-note').allInnerTexts()
      if (model) assert.ok(!notes.some(n => /No model was used/.test(n)), 'a model is set, but the review says none was used')
      else assert.ok(notes.some(n => /No model was used/.test(n)), 'without a model the review must say it read nothing')
      assert.ok(await page.locator('[data-testid=review-finding][data-severity=blocker]').filter({ hasText: name.toUpperCase() }).count() >= 1, 'the misspelt name is not a blocker')
      const decisions = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/review`)).json()
      const report = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/review/${decisions.reviews[0].ref}`)).json()
      assert.equal(report.decisions.length, 11, 'every decision of the book must get an answer')
      assert.equal(report.modelUsed, model)
      if (model) {
        assert.ok(!report.notes.some(n => /could not be read/.test(n)), 'the answer of the model could not be read')
        assert.ok(!report.decisions.find(d => d.section === 'Purpose').reasons.some(r => /no model/.test(r)), 'Purpose says no model was used')
      }
      ctx.notes.push(model ? `the model read the piece: ${report.decisions.filter(d => d.verdict !== 'not-testable').length} of ${report.decisions.length} decisions tested` : 'no model on this instance: only the measured checks ran, and the report said so')
      await snap('2-text')

      // An HTML file: its colours and fonts are measured, and the plugin's palette check says the same.
      const flyer = '<p style="color:#123456;font-family:Arial">Say it once. </p>'
      const file = path.join(ctx.out, 'flyer.html')
      fs.writeFileSync(file, flyer)
      ctx.artifacts.push('flyer.html')
      await page.getByTestId('review-how-file').check()
      await page.getByTestId('review-file').setInputFiles(file)
      await page.getByTestId('review-run').click()
      await page.locator('[data-testid=review-finding]').filter({ hasText: '#123456' }).first().waitFor({ timeout: 240000 })
      assert.equal(await page.locator('[data-testid=review-finding]').filter({ hasText: 'Arial' }).count(), 1)
      const palette = await pluginPalette()
      if (palette) {
        const theirs = palette(file, brand).problems
        assert.equal(theirs.length, 2, `the plugin's palette check found ${theirs.length} problems in the flyer`)
        ctx.notes.push('the branding plugin\'s check-palette.mjs found the same two problems in the flyer as the review')
      } else ctx.notes.push('NOT RUN: the branding plugin is not installed, so its palette check did not judge the flyer')
      await snap('3-html')

      // An address inside the network is not read (this instance has the default guard; a page that works is in `web-page`).
      await page.getByTestId('review-how-page').check()
      await page.getByTestId('review-address').fill('http://127.0.0.1/')
      await page.getByTestId('review-run').click()
      await page.getByTestId('review-error').getByText('does not read addresses inside a private network').waitFor()

      const zipFile = Buffer.from(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/bundle.zip`)).body())
      const names = zipNames(zipFile).filter(n => n.startsWith('branding/reviews/'))
      assert.equal(names.length, 2, 'both reviews belong in the zip')
      assert.match(zipEntry(zipFile, names[0]).toString(), /^# Brand review: /)
      await page.getByTestId('review-kept').first().waitFor()
      await page.locator('[data-testid^=review-remove-]').first().click()
      await page.waitForFunction(() => document.querySelectorAll('[data-testid=review-kept]').length === 1)
    }, { as: 'owner' })
  }
}

// A page of a website by its address, on a site of the journey's own. It needs an instance that may read localhost.
journeys['web-page'] = {
  feature: 'web-page',
  entry: 'browser: a project\'s /review ("A web page"), on an instance launched with VERIFY_ALLOW_PRIVATE=true',
  async run(ctx) {
    needPerson('owner')
    const words = '<p>Say it once. This page has more than enough words on it for somebody to read, and for a review to be worth the trouble.</p>'
    const files = {
      '/': ['text/html', `<!doctype html><html lang="en"><head><title>A shop in Ghent</title><meta name="description" content="Repairs, and nothing else."><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/gone.css"></head><body><nav class="menu"><a href="/">Home</a><a href="/contact">Contact</a></nav><main><h1 class="hero">Repairs</h1>${words}<p style="color:tomato">Come in.</p></main><div id="cookie-banner" class="cookies"><p>We use cookies!</p><button>Accept</button></div></body></html>`],
      '/theme.css': ['text/css', ':root{--wp--preset--color--vivid-red:#cf2e2e;--accent:hsl(300 100% 50%)}body{background:#F6F1E7;color:#1D1B16;font-family:Lora,serif}.menu{background:var(--accent)}.hero{color:rgb(255 255 255 / 90%);background:var(--accent)}.cookies{background:#00ff00}.modal{color:#0000ff}'],
      '/contact': ['text/html', `<!doctype html><html lang="fr"><head><title>Contact</title><style>body{color:#1D1B16}</style></head><body><main><h1>Contact</h1>${words.replace('Say it once. ', '')}</main></body></html>`],
      '/app': ['text/html', '<!doctype html><html><head><title>App</title></head><body><div id="app"></div><script>1</script></body></html>']
    }
    const asked = []
    const site = http.createServer((req, res) => {
      asked.push(req.url)
      const found = files[req.url.split('?')[0]]
      if (!found) return res.writeHead(404).end()
      // Slow enough to see what the page shows while it reads.
      setTimeout(() => res.writeHead(200, { 'content-type': found[0] }).end(found[1]), req.url.startsWith('/theme') ? 1200 : 0)
    })
    await new Promise(resolve => site.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${site.address().port}`
    try {
      await inBrowser(ctx, async (page, snap) => {
        const projectId = await newProject(page, ctx, `Site ${stamp}`)
        const markdown = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
        const book = fullBook(markdown).replace('Decision 5 of Core message.', 'Core line: "Say it once."')
        assert.ok((await page.request.post(`${ctx.url}/api/projects/${projectId}/brand`, { headers: { origin: ctx.url }, data: { text: book, replace: true } })).ok())
        await page.goto(`${ctx.url}/projects/${projectId}/review`)
        await page.getByTestId('review-how-page').check()
        assert.ok(await page.getByTestId('review-run').isDisabled(), 'the button works without an address')
        await page.getByTestId('review-address').fill(`${base}/?token=private-code`)
        await snap('1-address')
        await page.getByTestId('review-run').click()
        await page.getByTestId('working').getByText('Reading the page').waitFor()
        await snap('2-working')
        await page.getByTestId('review-result').waitFor({ timeout: 240000 })
        const list = async () => (await (await page.request.get(`${ctx.url}/api/projects/${projectId}/review`)).json()).reviews
        const reportOf = async ref => (await page.request.get(`${ctx.url}/api/projects/${projectId}/review/${ref}`)).json()
        const report = await reportOf((await list())[0].ref)
        assert.equal(report.title, 'A shop in Ghent')
        assert.equal(report.piece.name, `${base}/`)
        assert.ok(!JSON.stringify(report).includes('private-code'), 'the report keeps the part of the address after ?')
        // Only what is on the page: not the preset of the theme, the cookie notice or a class that is nowhere.
        const colours = report.findings.find(f => f.section === 'Colour').swatches
        assert.deepEqual(colours.map(c => [c.hex, c.uses]), [['#FF00FF', 2], ['#FFFFFF', 1], ['#FF6347', 1]])
        assert.equal(await page.getByTestId('review-swatch').count(), 3)
        assert.match(report.findings.find(f => f.section === 'Type').evidence, /^Lora$/)
        assert.equal(report.decisions.find(d => d.section === 'Core message').verdict, 'pass')
        await page.getByTestId('review-note').getByText('1 of 2 style sheets were read.').waitFor()
        await snap('3-report')

        // Once more: the part that was not kept is the person's to add.
        await page.getByTestId('review-again-page').click()
        await page.getByTestId('review-cut').waitFor()
        assert.equal(await page.getByTestId('review-address').inputValue(), `${base}/`)
        await snap('4-again')
        await page.getByTestId('review-run').click()
        await page.waitForFunction(() => document.querySelectorAll('[data-testid=review-kept]').length === 2)
        const before = asked.length
        await page.getByTestId('review-again-page').click()
        await page.waitForFunction(() => document.querySelectorAll('[data-testid=review-kept]').length === 3)
        assert.ok(asked.length > before, 'the page was not read again')

        // Another page, in another language: no core line asked.
        await page.getByTestId('review-title').fill('')
        await page.getByTestId('review-address').fill(`${base}/contact`)
        await page.getByTestId('review-run').click()
        await page.getByRole('heading', { name: 'Contact', exact: true }).waitFor()
        await page.getByTestId('review-note').getByText('The page says it is in French; the brand book is in English.').waitFor()
        const contact = await reportOf((await list())[0].ref)
        assert.equal(contact.decisions.find(d => d.section === 'Core message').verdict, 'not-testable')
        await snap('5-other-language')

        // A page that a script builds is not judged at all.
        await page.getByTestId('review-address').fill(`${base}/app`)
        await page.getByTestId('review-run').click()
        await page.getByTestId('review-error').getByText('There is hardly any text on that page.').waitFor()
        assert.equal((await list()).length, 4)
        await snap('6-no-text')

        // The names of the colours are those of a browser.
        const source = fs.readFileSync(path.join(root, 'server/review/colour.ts'), 'utf8').match(/fromEntries\(`([^`]+)`/)[1].split(' ')
        const wrong = await page.evaluate((words) => {
          const ink = document.createElement('canvas').getContext('2d')
          return words.filter((w, i) => i % 2 === 0 && (ink.fillStyle = '#010203', ink.fillStyle = w, ink.fillStyle) !== `#${words[i + 1]}`).filter(Boolean)
        }, source)
        assert.deepEqual(wrong, [], 'these colour names are wrong')
        assert.equal(source.length / 2, 148)

        for (const locale of ['nl', 'fr']) {
          await page.goto(`${ctx.url}/${locale}/projects/${projectId}/review`)
          await page.getByTestId('review-how-page').check()
          await page.locator('[data-testid^=review-open-]').last().click()
          await page.getByTestId('review-result').waitFor()
          await snap(`7-${locale}`)
        }
        await page.setViewportSize({ width: 390, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways on a phone')
        await snap('8-phone')
      }, { as: 'owner' })
    } finally {
      site.close()
    }
  }
}

// The session cookie of a person who signed in with their passkey in a browser, for a client that speaks HTTP.
async function sessionCookie(ctx, who) {
  const browser = await chromium.launch(launchOptions)
  try {
    const device = await openDevice(browser, who)
    await signInOn(device.page, ctx)
    await device.keep(who)
    return (await device.context.cookies()).filter(c => c.name === 'blazonry_session').map(c => `${c.name}=${c.value}`).join('; ')
  } finally {
    await browser.close()
  }
}

// The contract of the interview stream: what any AG-UI client would send and get.
journeys['agent-stream'] = {
  feature: 'agent-stream',
  entry: 'HTTP: POST /api/projects/<id>/interview, with the session of a signed-in owner',
  async run(ctx) {
    needPerson('owner')
    const cookie = await sessionCookie(ctx, 'owner')
    assert.ok(cookie.startsWith('blazonry_session='), 'signing in gave no session cookie')
    const headers = { 'content-type': 'application/json', 'accept': 'text/event-stream', cookie, 'origin': ctx.url }
    const made = await fetch(ctx.url + '/api/projects', { method: 'POST', headers, body: JSON.stringify({ name: `Stream ${stamp}`, language: 'en' }) })
    assert.equal(made.status, 200)
    const { id: projectId } = await made.json()
    const route = `${ctx.url}/api/projects/${projectId}/interview`
    const supplied = await fetch(`${ctx.url}/api/projects/${projectId}/context`, { method: 'POST', headers, body: JSON.stringify({ kind: 'text', text: BIKE_CONTEXT }) })
    assert.equal(supplied.status, 200, 'the owner could not add context')

    const refused = await fetch(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    fs.writeFileSync(path.join(ctx.out, 'run-0-not-signed-in.txt'), `HTTP ${refused.status}\n\n${await refused.text()}`)
    ctx.artifacts.push('run-0-not-signed-in.txt')
    assert.equal(refused.status, 401, 'a visitor who is not signed in must be refused')
    const post = async (name, payload) => {
      const res = await fetch(route, { method: 'POST', headers, body: JSON.stringify(payload) })
      const text = await res.text()
      fs.writeFileSync(path.join(ctx.out, `${name}.txt`), `HTTP ${res.status} ${res.headers.get('content-type')}\n\n${text}`)
      ctx.artifacts.push(`${name}.txt`)
      return { res, text }
    }
    const base = { threadId: 'verify', tools: interviewTools, context: [], state: {}, forwardedProps: {} }
    const user = { id: 'm1', role: 'user', content: 'Continue the interview.' }

    const one = await post('run-1-question', { ...base, runId: 'run-1', messages: [user] })
    assert.equal(one.res.status, 200)
    assert.match(one.res.headers.get('content-type'), /text\/event-stream/)
    const e1 = frames(one.text)
    assert.deepEqual([e1[0].type, e1.at(-1).type], ['RUN_STARTED', 'RUN_FINISHED'])
    const call = e1.findLast(e => e.type === 'TOOL_CALL_START')
    assert.equal(call.toolCallName, 'ask_round')
    const args = JSON.parse(e1.filter(e => e.type === 'TOOL_CALL_ARGS' && e.toolCallId === call.toolCallId).map(e => e.delta).join(''))
    assert.deepEqual(args.cards.map(c => c.id), ['audience.who', 'audience.moment', 'audience.meet'])
    assert.equal(args.cards[0].recommendation, RECOMMENDATION)
    assert.ok(args.cards.every(c => c.why), 'a card lacks the reason for asking')

    // The thread as the browser sends it back: the server's own look-up is in it, then the owner's answer.
    const lookUp = e1.find(e => e.type === 'TOOL_CALL_START' && e.toolCallName === 'get_interview_state')
    const lookUpResult = e1.find(e => e.type === 'TOOL_CALL_RESULT' && e.toolCallId === lookUp.toolCallId)
    const thread = [
      user,
      { id: 'm2', role: 'assistant', toolCalls: [
        { id: lookUp.toolCallId, type: 'function', function: { name: 'get_interview_state', arguments: '{}' } },
        { id: call.toolCallId, type: 'function', function: { name: 'ask_round', arguments: JSON.stringify(args) } }
      ] },
      { id: 'm3', role: 'tool', toolCallId: lookUp.toolCallId, content: lookUpResult.content },
      { id: 'm4', role: 'tool', toolCallId: call.toolCallId, content: JSON.stringify({ answers: args.cards.map(c => ({ id: c.id, answer: `Verified over HTTP: ${c.id}.` })) }) }
    ]
    const book = async () => (await (await fetch(route, { headers: { cookie } })).json())
    const e2 = frames((await post('run-2-answers', { ...base, runId: 'run-2', messages: thread })).text)
    const offer = e2.findLast(e => e.type === 'TOOL_CALL_START')
    assert.equal(offer.toolCallName, 'propose_topic')
    assert.equal(e2.at(-1).type, 'RUN_FINISHED')
    assert.equal((await book()).decisions.length, 0, 'an answer became a decision before the owner approved it')
    const offered = JSON.parse(e2.filter(e => e.type === 'TOOL_CALL_ARGS' && e.toolCallId === offer.toolCallId).map(e => e.delta).join(''))

    // The owner's yes: the server writes the lines that were on screen, whatever the model does next.
    const e3 = frames((await post('run-3-approved', { ...base, runId: 'run-3', messages: [
      ...thread,
      { id: 'm5', role: 'assistant', toolCalls: [{ id: offer.toolCallId, type: 'function', function: { name: 'propose_topic', arguments: JSON.stringify(offered) } }] },
      { id: 'm6', role: 'tool', toolCallId: offer.toolCallId, content: JSON.stringify({ approved: true }) }
    ] })).text)
    assert.equal(e3.at(-1).type, 'RUN_FINISHED')
    assert.deepEqual((await book()).decisions.map(x => [x.n, x.status, x.text]), args.cards.map((c, i) => [i + 1, 'approved', `Verified over HTTP: ${c.id}.`]))

    // The state a page shows is the same the stream wrote.
    const state = await fetch(route, { headers: { cookie } })
    assert.equal(state.status, 200)
    assert.deepEqual((await state.json()).progress.find(p => p.section === 'Audience').open, [])

    // A project the owner told nothing about: the card carries no recommendation.
    const bareMade = await fetch(ctx.url + '/api/projects', { method: 'POST', headers, body: JSON.stringify({ name: `Bare ${stamp}`, language: 'en' }) })
    const bareRoute = `${ctx.url}/api/projects/${(await bareMade.json()).id}/interview`
    const bare = await fetch(bareRoute, { method: 'POST', headers, body: JSON.stringify({ ...base, runId: 'run-bare', messages: [user] }) })
    const bareText = await bare.text()
    fs.writeFileSync(path.join(ctx.out, 'run-bare-no-context.txt'), `HTTP ${bare.status}\n\n${bareText}`)
    ctx.artifacts.push('run-bare-no-context.txt')
    const eb = frames(bareText)
    const bareCall = eb.findLast(e => e.type === 'TOOL_CALL_START')
    const bareArgs = JSON.parse(eb.filter(e => e.type === 'TOOL_CALL_ARGS' && e.toolCallId === bareCall.toolCallId).map(e => e.delta).join(''))
    assert.equal(bareArgs.cards[0].id, 'audience.who')
    assert.ok(bareArgs.cards.every(c => c.recommendation === ''), 'a recommendation without a basis')
    assert.ok(JSON.parse(eb.find(e => e.type === 'TOOL_CALL_RESULT').content).next.basis === 'none')

    const bad = await post('run-4-invalid', { runId: 'run-4', messages: [] })
    assert.equal(bad.res.status, 400)
  }
}

const KEY = 'sk-verify-9f3c0d6a-NEVER-SHOW-THIS-KEY'
const mail = who => `${who}-${stamp}@example.org`
const link = async (page) => {
  const url = await page.getByTestId('invitation-link').getByRole('textbox').inputValue()
  assert.match(url, /\/invite\/[\w-]{20,}$/)
  return url
}

journeys.onboarding = {
  feature: 'accounts',
  entry: 'browser: /setup, an invitation link, /login',
  async run(ctx) {
    assert.equal(people().admin, undefined, 'precondition: this instance is already set up. Launch a new one.')
    await inBrowser(ctx, async (page, snap, t) => {
      // A visitor to an installation without an administrator is sent to set it up.
      await page.goto(ctx.url + '/projects')
      await page.waitForURL(url => url.pathname === '/setup')
      await snap('1-setup-asked')
      await page.getByLabel('Your name').fill('Ada Admin')
      await page.getByLabel('Your email address').fill(mail('ada'))
      await page.getByLabel('Setup token').fill('not-the-token')
      await page.getByRole('button', { name: 'Create the account with a passkey' }).click()
      await page.getByRole('alert').waitFor()
      await snap('2-wrong-token-refused')
      await page.getByLabel('Setup token').fill(ctx.state.setupToken)
      await page.getByRole('button', { name: 'Create the account with a passkey' }).click()
      await page.waitForURL(url => url.pathname === '/admin')
      await page.getByRole('heading', { name: 'Administration', level: 1 }).waitFor()
      await snap('3-admin-created')
      await t.main.keep('admin')
      remember('admin', { name: 'Ada Admin', email: mail('ada') })

      // The one admin: a second setup is closed, whatever the token.
      const again = await page.request.post(ctx.url + '/api/setup/options', { data: { name: 'Eve', email: mail('eve'), token: ctx.state.setupToken } })
      assert.equal(again.status(), 409, 'a second administrator must be refused')

      // The admin invites an owner; the owner joins on another device with a passkey.
      await page.getByLabel('Email address').fill(mail('olga'))
      await page.getByRole('button', { name: 'Create a link' }).click()
      const url = await link(page)
      await snap('4-owner-link')
      const owner = await t.device()
      await owner.page.goto(url)
      await owner.page.getByLabel('Your name').fill('Olga Owner')
      await owner.page.getByRole('button', { name: 'Create the account with a passkey' }).click()
      await owner.page.waitForURL(u => u.pathname === '/projects')
      await snap('5-owner-joined', owner.page)
      await owner.keep('owner')
      remember('owner', { name: 'Olga Owner', email: mail('olga') })

      // The link works once.
      const stranger = await t.device()
      await stranger.page.goto(url)
      await stranger.page.getByText('This link is not valid any more').waitFor()
      await snap('6-link-spent', stranger.page)

      // Signing out ends the session, signing in again needs the passkey.
      // Wait for the logout to finish: a page that navigates away drops the answer, and its cookie change can come late.
      await Promise.all([owner.page.waitForResponse('**/api/logout'), owner.page.getByRole('button', { name: 'Sign out' }).click()])
      await owner.page.goto(ctx.url + '/projects')
      await owner.page.waitForURL(u => u.pathname === '/login' && u.searchParams.get('next') === '/projects')
      // On a slow line the button waits for the script: a click before that would be lost without a word.
      const signInButton = owner.page.getByRole('button', { name: 'Sign in with a passkey' })
      const release = await slowLine(owner.page)
      await owner.page.goto(ctx.url + '/login?next=/projects', { waitUntil: 'commit' })
      await owner.page.getByTestId('still-loading').waitFor()
      assert.ok(await signInButton.isDisabled(), 'the button can be pressed before the page answers')
      await snap('6-still-loading', owner.page)
      release()
      await signInButton.click()
      await owner.page.waitForURL(u => u.pathname === '/projects')
      await snap('7-owner-signed-in-again', owner.page)
      await owner.keep('owner')

      // A device without the passkey does not get in.
      const outsider = await t.device()
      await outsider.page.goto(ctx.url + '/login')
      await outsider.page.getByRole('button', { name: 'Sign in with a passkey' }).click()
      await outsider.page.getByRole('alert').getByText('No passkey was used.').waitFor()
      assert.equal(new URL(outsider.page.url()).pathname, '/login')
      await snap('8-unknown-device-refused', outsider.page)
      await outsider.page.setViewportSize({ width: 390, height: 844 })
      assert.equal(await outsider.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, 'signing in scrolls sideways on a phone')
      await snap('9-sign-in-phone', outsider.page)
    })
  }
}

journeys.projects = {
  feature: 'projects',
  entry: 'browser: /projects, a project page, an invitation link',
  async run(ctx) {
    needPerson('admin')
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, t) => {
      await page.getByText('You have no project yet.').waitFor()
      // On a slow line the form waits for the script: a name typed before that would be emptied. In a browser context of its
      // own, signed in the same way: WebKit takes the scripts of this page from its memory, where nothing holds them back.
      const fresh = await page.context().browser().newContext({ storageState: await page.context().storageState(), viewport: page.viewportSize() })
      const slow = await fresh.newPage()
      const release = await slowLine(slow)
      await slow.goto(ctx.url + '/projects', { waitUntil: 'commit' })
      await slow.getByTestId('still-loading').waitFor()
      assert.equal(await slow.locator('button:enabled, input:enabled, select:enabled').count(), 0, 'something can be pressed or filled before the page answers')
      process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1'
      await snap('0-still-loading', slow)
      delete process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY
      release()
      await slow.locator('button:enabled').first().waitFor()
      await fresh.close()
      await page.getByLabel('Name of the project').fill('Bike shop')
      await page.getByRole('button', { name: 'Create the project' }).click()
      await page.getByRole('heading', { name: 'Bike shop', level: 1 }).waitFor()
      const projectId = new URL(page.url()).pathname.split('/').pop()
      await snap('1-project-made')

      // The owner invites a collaborator, who joins on another device.
      await page.getByLabel('Email address').fill(mail('cas'))
      await page.getByRole('button', { name: 'Create a link' }).click()
      const url = await link(page)
      const helper = await t.device()
      // With one project an invitation leads straight into it.
      await joinOn(helper, url, 'Cas Collaborator', u => u.pathname.startsWith(`/projects/${projectId}`))
      await helper.page.getByTestId('rail-project').waitFor()
      await snap('2-collaborator-arrives', helper.page)
      await helper.page.goto(ctx.url + '/projects')
      await helper.page.getByTestId('project').filter({ hasText: 'Bike shop' }).waitFor()
      await snap('2-collaborator-sees-project', helper.page)
      await helper.keep('collaborator')
      // A collaborator is not an administrator, and may not invite on the owner's behalf.
      await helper.page.goto(ctx.url + '/admin')
      await helper.page.waitForURL(u => u.pathname === '/projects')
      const invite = await helper.page.request.post(ctx.url + '/api/invitations', { data: { email: mail('zed'), projectId } })
      assert.equal(invite.status(), 403, 'a collaborator must not invite')
      await page.reload()
      await page.getByText('Cas Collaborator').waitFor()
      await snap('3-owner-sees-collaborator')

      // The administrator sees nothing of it.
      const admin = await t.device('admin')
      await admin.page.goto(ctx.url + '/projects')
      await admin.page.getByText('No owner has given you access to a project.').waitFor()
      // The administrator is not left at a dead end: the page says who makes projects and links to the invitation.
      await admin.page.getByTestId('projects-invite-owner').click()
      await admin.page.getByRole('heading', { name: 'Invite an owner' }).waitFor()
      await admin.page.goBack()
      await admin.page.getByTestId('projects-empty').waitFor()
      assert.equal(await admin.page.getByTestId('project').count(), 0)
      assert.equal((await admin.page.request.get(`${ctx.url}/api/projects/${projectId}`)).status(), 404)
      await snap('4-admin-sees-nothing', admin.page)

      // The owner allows it: the administrator reads, and only reads.
      await page.getByRole('button', { name: 'Allow the administrator to read' }).click()
      await page.getByTestId('grant-state').getByText('The administrator can read this project.').waitFor()
      await snap('5-grant-given')
      await admin.page.goto(ctx.url + '/projects')
      await admin.page.getByTestId('project').filter({ hasText: 'Bike shop' }).waitFor()
      await admin.page.getByRole('link', { name: 'Bike shop' }).click()
      await admin.page.getByTestId('read-only').waitFor()
      assert.equal(await admin.page.getByRole('button', { name: 'Remove' }).count(), 0)
      assert.equal(await admin.page.getByRole('button', { name: 'Withdraw the access' }).count(), 0)
      assert.equal((await admin.page.request.delete(`${ctx.url}/api/projects/${projectId}/grant`)).status(), 403, 'the administrator must not change the project')
      await snap('6-admin-reads', admin.page)

      // The owner takes it back.
      await page.getByRole('button', { name: 'Withdraw the access' }).click()
      await page.getByTestId('grant-state').getByText('The administrator cannot read this project.').waitFor()
      assert.equal((await admin.page.request.get(`${ctx.url}/api/projects/${projectId}`)).status(), 404, 'the access must end at once')
      await admin.page.reload()
      await admin.page.getByText('This project does not exist, or you have no access to it.').waitFor()
      await snap('7-grant-withdrawn', admin.page)
    }, { as: 'owner' })
  }
}

journeys.workshop = {
  feature: 'workshop',
  entry: 'browser: a new project, the route in the rail, the next step, a phone',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const step = id => page.getByTestId(`step-${id}`)
      const states = async (want) => {
        for (const [id, value] of Object.entries(want)) await page.locator(`[data-testid="step-${id}"][data-state="${value}"]`).waitFor()
      }
      const projectId = await newProject(page, ctx, `Workshop ${stamp}`)
      const at = path => page.waitForURL(u => u.pathname === `/projects/${projectId}/${path}`)

      // A new project: nothing told, one next step, and no marketing links anywhere.
      await states({ tell: 'empty', decide: 'empty', draw: 'empty', approve: 'empty', use: 'empty' })
      await page.getByTestId('next-step').getByRole('heading', { name: 'Tell what you know about the company.' }).waitFor()
      assert.equal(await page.getByRole('link', { name: 'How it works' }).count(), 0, 'the workshop shows a marketing link')
      await snap('1-new-project')

      // Telling moves the route on without a reload, and offers the way on.
      await page.getByTestId('next-step').getByRole('link', { name: 'Add context' }).click()
      await at('context')
      await page.getByLabel('Your description').fill(BIKE_CONTEXT)
      await page.getByRole('button', { name: 'Add the description' }).click()
      await states({ tell: 'done' })
      assert.equal(await page.getByTestId('hint-tell').innerText(), '1 source')
      await snap('2-told')
      await page.getByTestId('journey-onward').click()
      await at('interview')

      // One part confirmed: the step is started, and the part is approved.
      await page.getByRole('button', { name: 'Start the interview' }).click()
      await answerRound(page)
      await confirm(page)
      await states({ decide: 'started', approve: 'started' })
      await page.getByTestId('hint-decide').getByText('1 of 11 parts complete').waitFor()
      await snap('3-deciding')

      // No step is locked, and every page of a step can be reached.
      for (const [id, name, pages] of [['draw', 'Draw', ['logo', 'fonts', 'icons', 'own-icons']], ['approve', 'Approve', ['brand', 'presentation']], ['use', 'Use', ['export', 'templates', 'review']]]) {
        await step(id).getByRole('link', { name, exact: true }).click()
        for (const path of pages) {
          await page.getByTestId(`page-${path}`).click()
          await at(path)
          await page.getByRole('heading', { level: 1 }).waitFor()
          assert.equal(await step(id).getByRole('link', { name, exact: true }).getAttribute('aria-current'), 'step')
        }
      }
      assert.equal(await page.getByTestId('hint-use').innerText(), 'Files say “not yet approved” for now')

      // A phone: the route is a bar on top, and nothing scrolls sideways.
      await page.setViewportSize({ width: 390, height: 844 })
      for (const path of ['', '/context', '/interview', '/logo', '/brand', '/export']) {
        await page.goto(`${ctx.url}/projects/${projectId}${path}`)
        await page.getByRole('heading', { level: 1 }).waitFor()
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert.ok(extra <= 0, `${path || 'the project page'} is ${extra} px too wide on a phone`)
        if (['', '/interview', '/logo'].includes(path)) await snap(`4-phone${path.replace('/', '-')}`)
      }
      await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Tell', exact: true }).click()
      await at('context')
    }, { as: 'owner' })
  }
}

journeys.shield = {
  feature: 'shield',
  entry: 'browser: a project\'s brand panel (the shield, the sheet, approving), the list of projects, a phone',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const panel = page.getByTestId('brand-panel')
      const body = panel.locator('#brand-panel-body')
      // In the interview the panel is a bar with a small shield; the rest opens upward.
      const small = (section, status) => panel.getByTestId('bar-shield').locator(`[data-section="${section}"][data-status="${status}"]`)
      const field = (section, status) => body.locator(`[data-section="${section}"][data-status="${status}"]`)
      const enamel = section => body.locator(`[data-section="${section}"] [data-part="enamel"]`).evaluate(e => getComputedStyle(e).fill)
      const projectId = await newProject(page, ctx, `Shield ${stamp}`, BIKE_CONTEXT)
      await page.reload()
      await panel.getByTestId('shield-count').getByText('0 of 11 parts approved').waitFor()
      assert.equal(await panel.locator('[data-section][data-status="empty"]').count(), 11)

      // Drafts are a hatching that grows with what is decided.
      const plain = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const purpose = async (n) => {
        const lines = Array.from({ length: n }, (_, i) => `- D${i + 1} [draft] Purpose line ${i + 1}.\n`).join('')
        const sent = await page.request.post(`${ctx.url}/api/projects/${projectId}/brand`, { data: { text: plain.replace('## Purpose\n', `## Purpose\n${lines}`), replace: true } })
        assert.equal(sent.status(), 200, await sent.text())
        await page.goto(`${ctx.url}/projects/${projectId}/interview`)
        await small('Purpose', 'draft').waitFor()
        return body.locator('[data-section="Purpose"] [data-on]').count()
      }
      await purpose(3)
      await snap('1-drafts')

      // Confirming a part in the interview fills its field, in Sable, next to the drafts.
      await page.getByRole('button', { name: /the interview$/ }).click()
      await answerRound(page)
      await confirm(page)
      await small('Audience', 'approved').waitFor()
      await panel.getByTestId('brand-panel-handle').click()
      await field('Audience', 'approved').waitFor()
      await panel.getByTestId('shield-count').getByText('1 of 11 parts approved').waitFor()
      assert.equal(await enamel('Audience'), 'rgb(26, 27, 34)', 'the shield is Sable until Colour is approved')

      // A click on the field opens its decisions. Approving one does not finish the field; approving all does.
      await panel.getByRole('button', { name: 'Purpose: draft' }).click()
      await panel.getByTestId('panel-decision').nth(2).waitFor()
      assert.equal(await panel.getByTestId('panel-decision').count(), 3)
      await panel.getByRole('button', { name: 'Approve D1', exact: true }).click()
      await panel.getByRole('button', { name: 'Approve D1', exact: true }).waitFor({ state: 'detached' })
      await field('Purpose', 'draft').waitFor()
      await panel.getByTestId('panel-back').click()
      await panel.getByRole('button', { name: 'Approve all 2 drafts' }).click()
      await field('Purpose', 'approved').waitFor()
      await panel.getByTestId('shield-count').getByText('2 of 11 parts approved').waitFor()
      await page.waitForTimeout(900)
      await snap('2-first-fields')

      // A whole book: the sheet shows the brand while it is a draft, and approving it gives the shield its own colours.
      const exported = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
      const made = await newProject(page, ctx, `Colours ${stamp}`)
      const book = await (await page.request.get(`${ctx.url}/api/projects/${made}/brand.md`)).text()
      assert.ok(exported.includes('[approved]'), 'approving in the panel did not reach the file')
      const loaded = await page.request.post(`${ctx.url}/api/projects/${made}/brand`, { data: { text: fullBook(book), replace: true } })
      assert.equal(loaded.status(), 200, await loaded.text())
      await page.goto(`${ctx.url}/projects/${made}/export`)
      await panel.locator('[data-section][data-status="draft"]').nth(10).waitFor()
      assert.equal(await enamel('Purpose'), 'rgb(26, 27, 34)')
      await snap('3-draft-book')
      await panel.getByTestId('panel-approve-all').click()
      await panel.getByTestId('shield-count').getByText('11 of 11 parts approved').waitFor()
      const journey = await (await page.request.get(`${ctx.url}/api/projects/${made}/journey`)).json()
      const hex = journey.shield.palette.primary
      await page.waitForTimeout(1600)
      assert.equal(await enamel('Purpose'), `rgb(${[1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')})`, 'the shield does not carry the colours of the brand')
      await page.getByTestId('export-guide').getByRole('link', { name: 'Download' }).waitFor()
      await snap('4-own-colours')

      // The list is a wall of shields.
      await page.goto(ctx.url + '/projects')
      const mine = page.getByTestId('project').filter({ hasText: `Colours ${stamp}` })
      await mine.getByRole('img', { name: 'The shield of the brand: 11 of 11 parts approved' }).waitFor()
      await snap('5-wall')

      // A phone: the panel is a bar at the bottom until it is opened.
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(`${ctx.url}/projects/${made}/logo`)
      await panel.getByTestId('brand-panel-handle').waitFor()
      assert.equal(await panel.getByTestId('shield').isVisible(), false)
      await panel.getByTestId('brand-panel-handle').click()
      await panel.getByTestId('brand-sheet').waitFor()
      await page.waitForTimeout(500)
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      assert.ok(extra <= 0, `the panel is ${extra} px too wide on a phone`)
      await page.screenshot({ path: path.join(ctx.out, '6-phone-panel.png') })
    }, { as: 'owner' })
  }
}

journeys['key-slots'] = {
  feature: 'admin-keys',
  entry: 'browser: /admin, model key and installation key switch',
  async run(ctx) {
    needPerson('admin')
    needPerson('owner')
    const seen = []
    await inBrowser(ctx, async (page, snap, t) => {
      const person = page.getByTestId('person').filter({ hasText: people().owner.email })
      page.on('response', async (r) => {
        if (r.url().startsWith(ctx.url)) seen.push(`${r.url()}\n${await r.text().catch(() => '')}`)
      })
      await person.getByRole('button', { name: 'Add a model key' }).click()
      await person.getByLabel('Model key for Olga Owner').fill(KEY)
      await snap('1-key-typed')
      await person.getByRole('button', { name: 'Save the key' }).click()
      await person.getByText('Model key set').waitFor()
      await page.reload()
      await person.getByText('Model key set').waitFor()
      await person.getByRole('button', { name: 'Change the model key' }).click()
      assert.equal(await person.getByLabel('Model key for Olga Owner').inputValue(), '', 'the field must not hold the key')
      await snap('2-key-saved')
      const users = await page.request.get(ctx.url + '/api/admin/users')
      assert.ok(!(await users.text()).includes(KEY), 'the key is in the user list')
      assert.ok(!(await page.content()).includes(KEY), 'the key is in the page')

      // The administrator can set a key but not read one, and nobody else can set one.
      const owner = await t.device('owner')
      for (const [method, url] of [['get', '/api/admin/users'], ['get', '/api/admin/settings']]) {
        assert.equal((await owner.page.request[method](ctx.url + url)).status(), 403, `${url} must be closed to an owner`)
      }
      const ownerId = (await (await page.request.get(ctx.url + '/api/admin/users')).json()).find(u => u.email === people().owner.email).id
      assert.equal((await owner.page.request.put(`${ctx.url}/api/admin/users/${ownerId}/key`, { data: { key: 'sk-intruder-0123456789' } })).status(), 403)
      const session = await (await owner.page.request.get(ctx.url + '/api/session')).text()
      assert.ok(!session.includes(KEY), 'the key is in the owner session')

      // The installation key switch.
      const toggle = page.getByRole('switch', { name: 'Fall back to the installation key' })
      assert.equal(await toggle.isChecked(), true, 'the fallback starts on')
      await toggle.click()
      await page.waitForFunction(async () => (await (await fetch('/api/admin/settings')).json()).fallbackToInstallationKey === false)
      await snap('3-fallback-off')
      await toggle.click()
      await page.waitForFunction(async () => (await (await fetch('/api/admin/settings')).json()).fallbackToInstallationKey === true)

      // The owner does not see the admin page, and the key is nowhere in what the server sent.
      assert.ok(seen.length > 5, 'the journey saw too few responses to prove anything')
      assert.ok(!seen.join('\n').includes(KEY), 'the key appeared in a response')
      assert.ok(!seen.join('\n').includes('NEVER-SHOW'), 'part of the key appeared in a response')
    }, { as: 'admin' })

    // At rest: not in the database file, not in its write-ahead log, and the secret file is private.
    const dir = ctx.state.dataDir
    for (const file of fs.readdirSync(dir).filter(f => f.startsWith('blazonry.db'))) {
      assert.ok(!fs.readFileSync(path.join(dir, file)).includes(Buffer.from(KEY)), `the key is in clear text in ${file}`)
    }
    assert.equal((fs.statSync(path.join(dir, 'secret.key')).mode & 0o777).toString(8), '600')
    fs.writeFileSync(path.join(ctx.out, 'at-rest.txt'), `checked ${fs.readdirSync(dir).join(', ')}: the key in clear text appears in none of the blazonry.db files; secret.key is mode 600\n`)
    ctx.artifacts.push('at-rest.txt')
  }
}

journeys.account = {
  feature: 'accounts',
  entry: 'browser: /account, and a recovery link from /admin',
  async run(ctx) {
    needPerson('admin')
    needPerson('owner')
    await inBrowser(ctx, async (page, snap, t) => {
      // A second passkey is made on a second device: the first one already holds a passkey for this account, so the
      // browser refuses a duplicate there. The second device is signed in with the owner's session.
      const phone = await t.device()
      await phone.context.addCookies(await t.main.context.cookies())
      const rows = phone.page.getByRole('listitem').filter({ has: phone.page.getByRole('button', { name: 'Remove' }) })
      await phone.page.goto(ctx.url + '/account')
      await rows.first().waitFor()
      const before = await rows.count()
      await phone.page.getByLabel('Name of the new passkey').fill('Phone')
      await phone.page.getByRole('button', { name: 'Add a passkey' }).click()
      await rows.nth(before).waitFor()
      await rows.filter({ hasText: 'Phone' }).waitFor()
      await snap('1-passkey-added', phone.page)
      await rows.filter({ hasText: 'Phone' }).getByRole('button', { name: 'Remove' }).click()
      await rows.filter({ hasText: 'Phone' }).waitFor({ state: 'detached' })
      assert.equal(await rows.count(), before)
      // The last passkey stays.
      assert.equal(before, 1)
      await rows.first().getByRole('button', { name: 'Remove' }).click()
      await phone.page.getByRole('alert').waitFor()
      assert.equal(await rows.count(), 1, 'the last passkey must stay')
      await snap('2-last-passkey-stays', phone.page)

      // The owner lost every device: the administrator makes a recovery link, a new device makes a new passkey.
      const admin = await t.device('admin')
      await admin.page.goto(ctx.url + '/admin')
      await admin.page.getByTestId('person').filter({ hasText: people().owner.email }).getByRole('button', { name: 'Recovery link' }).click()
      const url = await link(admin.page)
      await admin.page.getByTestId('person').filter({ hasText: people().owner.email }).getByTestId('invitation-link').waitFor()
      await allowClipboard(admin.page, ctx)
      await admin.page.getByTestId('invitation-link').getByRole('button', { name: 'Copy' }).click()
      await admin.page.getByText('The link is copied.').waitFor()
      await snap('3-recovery-link', admin.page)
      await admin.page.setViewportSize({ width: 390, height: 844 })
      assert.equal(await admin.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, 'the administration scrolls sideways on a phone')
      await snap('3b-admin-phone', admin.page)
      const fresh = await t.device()
      await fresh.page.goto(url)
      await fresh.page.getByRole('heading', { name: 'Add a new passkey' }).waitFor()
      await fresh.page.getByRole('button', { name: 'Create the new passkey' }).click()
      await fresh.page.waitForURL(u => /^\/projects(\/|$)/.test(u.pathname))
      await snap('4-recovered', fresh.page)
      await fresh.keep('owner')
      const replay = await t.device()
      await replay.page.goto(url)
      await replay.page.getByText('This link is not valid any more').waitFor()
    }, { as: 'owner' })
  }
}

// A short run on a REAL model, not part of the normal sequence: launch with VERIFY_MODEL=<provider/model> and the provider
// key in the environment (ANTHROPIC_API_KEY, from the untracked .env), and run this journey with the same environment.
// The installation key serves the first runs; one run then uses the key in the owner's slot, put there through the admin
// route. The key goes into no screenshot, log or artifact: the journey scans its evidence for it at the end. Needs
// `onboarding` and `projects` to have run. It records what the model did (cards.json) instead of asserting on its wording.
journeys['real-model'] = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview on a real model; the owner\'s key slot; failure paths',
  async run(ctx) {
    needPerson('admin')
    needPerson('owner')
    const key = process.env.ANTHROPIC_API_KEY
    assert.ok(key && ctx.state.model !== 'scripted', 'precondition: launch with VERIFY_MODEL and run with ANTHROPIC_API_KEY in the environment')
    const log = { cards: [], failures: {} }
    const save = () => {
      fs.writeFileSync(path.join(ctx.out, 'cards.json'), JSON.stringify(log, null, 2))
      if (!ctx.artifacts.includes('cards.json')) ctx.artifacts.push('cards.json')
    }
    const ownerEmail = people().owner.email
    await inBrowser(ctx, async (admin, snap, t) => {
      const users = await (await admin.request.get(ctx.url + '/api/admin/users')).json()
      const ownerId = users.find(u => u.email === ownerEmail).id
      const setKey = async value => assert.equal((await admin.request.put(`${ctx.url}/api/admin/users/${ownerId}/key`, { data: { key: value } })).status(), 200)
      const owner = await t.device('owner')
      const page = owner.page

      // `plan.turns` rounds and proposals are answered: the recommendation where there is one, `plan.say` for the first
      // cards, `plan.answers` for a need by its id, else a sentence. Every proposal is confirmed as it stands.
      // VERIFY_ONLY=<label> plays one conversation (`core` plays `core-plain` and `core-familiar`), to look at one thing without paying for all.
      const run = async (label, language, plan, projectName, context = null, seed = {}) => {
        if (process.env.VERIFY_ONLY && process.env.VERIFY_ONLY !== label && !label.startsWith(`${process.env.VERIFY_ONLY}-`)) return null
        await page.goto(ctx.url + '/projects')
        await page.getByLabel('Name of the project').fill(projectName)
        await page.getByLabel('Language of the brand book').selectOption({ label: { en: 'English', nl: 'Nederlands', fr: 'Français' }[language] })
        await page.getByRole('button', { name: 'Create the project' }).click()
        await page.getByRole('heading', { name: projectName, level: 1 }).waitFor()
        const projectId = new URL(page.url()).pathname.split('/').pop()
        if (context) await addContext(page, ctx, projectId, context)
        // `seed` holds decisions per section, so a conversation can start at a later topic.
        if (Object.keys(seed).length) {
          let text = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
          Object.entries(seed).forEach(([section, line], i) => {
            text = text.replace(`## ${section}\n`, `## ${section}\n- D${i + 1} [approved] ${line}\n`)
          })
          const sent = await page.request.post(`${ctx.url}/api/projects/${projectId}/brand`, { data: { text, replace: true } })
          assert.equal(sent.status(), 200, await sent.text())
        }
        await page.goto(`${ctx.url}/projects/${projectId}/interview`)
        await page.getByRole('button', { name: /^(Start|Continue) the interview$/ }).click()
        const wait = async () => {
          for (let i = 0; i < 480; i++) {
            assert.equal(await page.getByRole('alert').count(), 0, `the interview stopped: ${await page.getByRole('alert').allInnerTexts()}`)
            if (await card(page).or(proposal(page)).or(page.getByTestId('phase')).or(page.getByRole('button', { name: 'Continue the interview' })).filter({ visible: true }).count()) return
            // A real model may find a contradiction: it is recorded, and the first way out is taken.
            const clash = page.getByTestId('contradiction')
            const again = page.getByRole('button', { name: 'Mark all as still right' })
            if (await clash.count()) {
              log.cards.push({ run: label, contradiction: await clash.innerText() })
              save()
              await snap(`${label}-contradiction-${log.cards.length}`, page)
              await clash.getByTestId('solution').or(clash.getByRole('button', { name: 'Both hold, change nothing' })).first().click()
            } else if (await again.count()) await again.click()
            else await direct(page, plan.direction)
            await page.waitForTimeout(250)
          }
          throw new Error('nothing to answer after two minutes')
        }
        const said = [...(plan.say ?? [])]
        for (let turn = 1; turn <= plan.turns; turn++) {
          await wait()
          if (await page.getByTestId('phase').count()) break
          if (await page.getByRole('button', { name: 'Continue the interview' }).count()) {
            log.cards.push({ run: label, stuck: await page.getByTestId('agent-said').innerText().catch(() => '') })
            save()
            await page.getByRole('button', { name: 'Continue the interview' }).click()
            continue
          }
          await snap(`${label}-${turn}`, page)
          if (await proposal(page).count()) {
            log.cards.push({ run: label, language, proposal: await proposal(page).innerText() })
            save()
            await proposal(page).getByRole('button', { name: /^Confirm/ }).click()
            await proposal(page).waitFor({ state: 'hidden', timeout: 90_000 })
            continue
          }
          for (;;) {
            await card(page).getByText('Why do we ask this?').click().catch(() => {})
            const box = card(page).getByRole('textbox', { name: 'Your answer' })
            const entry = { run: label, language, title: await card(page).locator('h2').innerText(), card: await card(page).innerText(), recommendation: await box.count() ? await box.inputValue() : null }
            const text = plan.answers?.[await card(page).getAttribute('data-need')] ?? said.shift()
            if (text && await box.count()) await box.fill(text)
            else if (await box.count() && !await box.inputValue()) await box.fill({ en: 'It repairs city bikes so people keep riding them.', nl: 'Het herstelt stadsfietsen zodat mensen blijven fietsen.', fr: 'Il répare les vélos de ville pour que les gens continuent à rouler.' }[language])
            else if (await card(page).getByRole('radio').count() && !await card(page).getByRole('radio', { checked: true }).count()) await card(page).getByRole('radio').first().check()
            entry.answer = await box.count() ? await box.inputValue() : 'an option'
            log.cards.push(entry)
            save()
            const next = card(page).getByRole('button', { name: 'Next' })
            if (!await next.count()) break
            await next.click()
          }
          await card(page).getByRole('button', { name: 'Show what you understand' }).click()
        }
        await page.waitForTimeout(8000)
        const decisions = await page.getByTestId('decision').allInnerTexts()
        const book = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/brand.md`)).text()
        fs.writeFileSync(path.join(ctx.out, `brand-${label}.md`), book)
        ctx.artifacts.push(`brand-${label}.md`)
        log[`decisions-${label}`] = decisions
        save()
        return projectId
      }
      // Language-dependent button names: the interview page speaks the language of the interface, which is English here.
      const CONTEXT = {
        en: 'Wheel and Spoke repairs bicycles in Ghent. Two workshops, open since 1998. Customers are city cyclists aged 25 to 55 who ride daily. We do not sell new bikes under 300 euro.',
        nl: 'Wiel en Spaak herstelt fietsen in Gent. Twee werkplaatsen, open sinds 1998. Klanten zijn stadsfietsers van 25 tot 55 jaar die dagelijks rijden. Wij verkopen geen nieuwe fietsen onder 300 euro.',
        fr: 'Roue et Rayon répare des vélos à Gand. Deux ateliers, ouverts depuis 1998. Les clients sont des cyclistes urbains de 25 à 55 ans qui roulent chaque jour. Nous ne vendons pas de vélo neuf à moins de 300 euros.'
      }
      // No context: the first cards must be open.
      await run('none', 'en', { turns: 1 }, `Smoke none ${stamp}`)
      if (!process.env.VERIFY_ONLY) assert.equal(log.cards.find(c => c.run === 'none').card.includes('This is a recommended answer'), false, 'a recommendation without any context')
      await run('en', 'en', { turns: 4 }, `Smoke en ${stamp}`, CONTEXT.en)
      await run('nl', 'nl', { turns: 2 }, `Smoke nl ${stamp}`, CONTEXT.nl)
      await run('fr', 'fr', { turns: 2 }, `Smoke fr ${stamp}`, CONTEXT.fr)
      // What only a model with judgment does: follow up on a thin answer, let one answer settle several needs, and say
      // what a decision rests on. Recorded, to be read by a person.
      const topics = await run('topics', 'en', {
        turns: Number(process.env.VERIFY_TURNS ?? 12),
        say: ['Families', 'The brake failed on the school run, and they find us through a search on the phone.']
      }, `Smoke topics ${stamp}`, CONTEXT.en)
      if (topics) {
        const book = await (await page.request.get(`${ctx.url}/api/projects/${topics}/brand`)).json()
        log.links = book.sections.flatMap(s => s.decisions.map(d => ({ n: d.n, section: s.heading, restsOn: d.restsOn, text: d.text })))
        log.progress = book.progress
        save()
      }
      // How lines sound that a customer reads, with answers an owner could give; and the core line in two directions.
      const OWNER = {
        en: {
          'purpose.problem': 'A bike that can still ride should not end up on the scrap heap.',
          'purpose.values': 'We repair before we replace. The price is fixed before we start. Nobody works on Sunday.',
          'personality.traits': 'Honest, handy and calm. Not tough, not trendy.',
          'personality.sentences': 'Short sentences, at most 15 words. We say you, never the customer. No exclamation marks.',
          'personality.trouble': 'That should not have happened. Your bike is ready tomorrow at ten.'
        },
        nl: {
          'purpose.problem': 'Een fiets die nog kan rijden, hoort niet op de schroothoop.',
          'purpose.values': 'We herstellen voor we vervangen. De prijs staat vast voor we beginnen. Op zondag werkt hier niemand.',
          'personality.traits': 'Eerlijk, handig en rustig. Niet stoer, niet trendy.',
          'personality.sentences': 'Korte zinnen, hoogstens 15 woorden. We zeggen je. Geen uitroeptekens.',
          'personality.trouble': 'Dat had niet mogen gebeuren. Je fiets staat morgen om tien uur klaar.'
        },
        fr: {
          'purpose.problem': 'Un vélo qui peut encore rouler ne doit pas finir à la ferraille.',
          'purpose.values': 'Nous réparons avant de remplacer. Le prix est fixé avant de commencer. Personne ne travaille le dimanche.',
          'personality.traits': 'Honnête, habile et calme. Ni dur à cuire, ni à la mode.',
          'personality.sentences': 'Des phrases courtes, 15 mots au plus. Nous disons vous. Pas de point d\'exclamation.',
          'personality.trouble': 'Cela n\'aurait pas dû arriver. Votre vélo sera prêt demain à dix heures.'
        }
      }
      await run('words', 'en', { turns: 8, answers: OWNER.en }, `Smoke words ${stamp}`, CONTEXT.en)
      await run('words-nl', 'nl', { turns: 8, answers: OWNER.nl }, `Smoke words-nl ${stamp}`, CONTEXT.nl)
      await run('words-fr', 'fr', { turns: 12, answers: OWNER.fr }, `Smoke words-fr ${stamp}`, CONTEXT.fr)
      const TOLD = {
        'Audience': 'City cyclists in Ghent aged 25 to 55 who ride daily.',
        'Purpose': 'A bike that can still ride should not end up on the scrap heap.',
        'Positioning': 'We have repaired city bikes in Ghent since 1998, in two workshops.',
        'Personality and tone': 'Honest, handy, calm; not tough, not trendy. At most 15 words per sentence.'
      }
      for (const name of ['Plain', 'Familiar']) await run(`core-${name.toLowerCase()}`, 'en', { turns: 2, direction: new RegExp(`^${name}`) }, `Smoke core ${name} ${stamp}`, CONTEXT.en, TOLD)
      // The visible half: options with colours, and proposals that write colours and fonts. The first half is given.
      const face = await run('face', 'en', { turns: Number(process.env.VERIFY_TURNS ?? 10) }, `Smoke face ${stamp}`, CONTEXT.en, {
        'Audience': 'The customer is a city cyclist aged 25 to 55 in Ghent who rides daily.',
        'Purpose': 'Wheel and Spoke repairs city bikes so people keep riding them.',
        'Positioning': 'Chosen against shops that sell a new bike instead of repairing the old one. Proof: open since 1998.',
        'Personality and tone': 'Honest, expert, calm; not bold, not playful. At most 15 words per sentence.',
        'Core message': 'Core line: "Your bike, back on the road."',
        'Naming': 'The name is Wheel and Spoke.'
      })
      if (face) {
        log.face = await (await page.request.get(`${ctx.url}/api/projects/${face}/brand.md`)).text()
        save()
      }
      // The same, on the key in the owner's own slot.
      await setKey(key)
      await run('slot', 'en', { turns: 1 }, `Smoke slot ${stamp}`, CONTEXT.en)
    }, { as: 'admin' })
    // The key must be nowhere in the evidence.
    const leaked = []
    const scan = (dir) => {
      for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, f.name)
        if (f.isDirectory()) scan(full)
        else if (fs.readFileSync(full).includes(key)) leaked.push(path.relative(root, full))
      }
    }
    scan(ctx.out)
    assert.deepEqual(leaked, [], `the key appears in: ${leaked.join(', ')}`)
  }
}

journeys.context = {
  feature: 'context',
  entry: 'browser: a project\'s /context page, then its /interview',
  async run(ctx) {
    needPerson('owner')
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Context ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/interview`)
      await page.getByTestId('no-context').waitFor()
      await snap('1-no-context')
      await page.getByRole('link', { name: 'Add context' }).click()
      await page.getByTestId('context-empty').waitFor()

      // The owner's own words.
      await page.getByLabel('Your description').fill(BIKE_CONTEXT)
      await page.getByRole('button', { name: 'Add the description' }).click()
      await page.getByTestId('context-source').waitFor()
      const extract = page.getByTestId('context-extract')
      assert.equal(await extract.inputValue(), BIKE_CONTEXT)
      await extract.fill('We repair bicycles in Ghent. Two workshops.')
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await page.getByTestId('context-saved').waitFor()
      // Where the owner stands: why now, what exists, what customers recognise.
      const start = page.getByTestId('start-form')
      assert.ok(await start.getByRole('button', { name: 'Save your answers' }).isDisabled())
      await start.getByLabel('Why do you need this now?').fill('A new website in spring.')
      await start.getByLabel('What do customers recognise you by?').fill('The orange van.')
      await start.getByRole('button', { name: 'Save your answers' }).click()
      await page.getByTestId('start-saved').waitFor()
      await page.reload()
      await page.waitForFunction(() => document.querySelector('[data-testid=start-form] textarea')?.value === 'A new website in spring.')
      await snap('2-description-saved')

      // A website: addresses inside the network are not read, and nothing is added.
      for (const address of [ctx.url + '/', 'http://127.0.0.1/', 'http://169.254.169.254/latest/meta-data/', 'ftp://example.org/']) {
        await page.getByLabel('Web address').fill(address)
        await page.getByRole('button', { name: 'Read the website' }).click()
        await page.getByRole('alert').waitFor()
        const said = await page.getByRole('alert').innerText()
        assert.match(said, /private network|web address|usual web ports/, `unexpected message for ${address}: ${said}`)
        assert.equal(await page.getByTestId('context-source').count(), 1, `${address} added a source`)
      }
      await snap('3-private-address-refused')

      // What the interviewer is given is that text and nothing else, and the card recommends again.
      const state = await (await page.request.get(`${ctx.url}/api/projects/${projectId}/interview`)).json()
      assert.equal(state.hasContext, true)
      await page.goto(`${ctx.url}/projects/${projectId}/interview`)
      assert.equal(await page.getByTestId('no-context').count(), 0)
      await page.getByRole('button', { name: 'Start the interview' }).click()
      await card(page).getByRole('heading', { name: 'Who buys?' }).waitFor()
      await card(page).getByTestId('recommended').waitFor()
      await snap('4-recommendation-back')

      // Remove it: the interview is open again.
      await page.goto(`${ctx.url}/projects/${projectId}/context`)
      await page.getByRole('button', { name: 'Remove' }).click()
      await page.getByTestId('context-empty').waitFor()
      for (const box of await page.getByTestId('start-form').locator('textarea').all()) await box.fill('')
      await page.getByRole('button', { name: 'Save your answers' }).click()
      await page.getByTestId('start-saved').waitFor()
      assert.equal((await (await page.request.get(`${ctx.url}/api/projects/${projectId}/interview`)).json()).hasContext, false)
      await snap('5-removed')
    }, { as: 'owner' })
  }
}

// A document as context: read in the browser, summarised by the model, checked by the owner, and only then added.
journeys['context-document'] = {
  feature: 'context',
  entry: 'browser: a project\'s /context page, "Add a document"',
  async run(ctx) {
    needPerson('owner')
    const { pdf, word } = await import(path.join(root, 'tests/unit/documents.ts'))
    await inBrowser(ctx, async (page, snap) => {
      const projectId = await newProject(page, ctx, `Document ${stamp}`)
      await page.goto(`${ctx.url}/projects/${projectId}/context`)
      const form = page.getByTestId('context-document')
      const sent = []
      page.on('request', r => r.method() === 'POST' && sent.push({ url: r.url(), body: r.postData() ?? '' }))
      const choose = (name, data) => form.getByLabel('Choose a document').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(data) })
      const summarise = form.getByRole('button', { name: 'Summarise the document' })
      await summarise.waitFor()
      assert.ok(await summarise.isDisabled(), 'a summary without a document')

      // What cannot be read says why, and nothing is sent.
      for (const [name, data, said] of [['photo.png', 'png', /cannot read this kind/], ['old.doc', [0xD0, 0xCF, 0x11, 0xE0], /old Word file/], ['scan.pdf', pdf(['']), /found no text/]]) {
        await choose(name, data)
        await form.getByRole('alert').getByText(said).waitFor()
        assert.ok(await summarise.isDisabled(), `${name} can be summarised`)
      }
      await snap('1-refused')
      assert.equal(sent.length, 0, 'a file that cannot be read was sent')

      // Word: the summary stands beside the text, can be changed, and is added only after the yes.
      const lines = ['We repair city bikes in Ghent.', 'Every repair has 12 months of warranty.', 'We never work on Sunday.', 'This fourth sentence is not in the summary.']
      await choose('plan.docx', word(lines.map(l => `<w:p><w:r><w:t>${l}</w:t></w:r></w:p>`).join('')))
      await summarise.click()
      const summary = form.getByTestId('document-summary').locator('textarea').or(form.locator('textarea[data-testid=document-summary]')).first()
      await summary.waitFor({ timeout: 180000 })
      const made = await summary.inputValue()
      assert.match(made, /12 months/)
      await form.getByText('Read the text of the document').first().click()
      assert.match(await form.getByTestId('document-text').innerText(), /This fourth sentence/)
      assert.equal(await page.getByTestId('context-source').count(), 0, 'the summary was added before the owner said yes')
      await snap('2-check')
      await summary.fill(`${made} Corrected by the owner.`)
      await form.getByRole('button', { name: 'Add the summary' }).click()
      const source = page.getByTestId('context-source')
      await source.getByText('Summary of a document').waitFor()
      assert.equal(await source.locator('h2').innerText(), 'plan.docx')
      assert.match(await source.getByTestId('context-extract').inputValue(), /Corrected by the owner\.$/)
      assert.ok(!(await (await page.request.get(`${ctx.url}/api/projects/${projectId}/context`)).text()).includes('fourth sentence'), 'the text of the document was kept')
      await snap('3-added')

      // A PDF, thrown away: nothing is added.
      await choose('about.pdf', pdf(['We repair city bikes in Ghent since 1998.']))
      await summarise.click()
      await summary.waitFor({ timeout: 180000 })
      assert.match(await summary.inputValue(), /1998/)
      await form.getByRole('button', { name: 'Discard' }).click()
      await summarise.waitFor()
      assert.equal(await source.count(), 1)
      assert.ok(sent.every(s => !s.body.includes('%PDF') && !s.body.includes('word/document.xml')), 'the file itself was sent')
      assert.equal((await (await page.request.get(`${ctx.url}/api/projects/${projectId}/interview`)).json()).hasContext, true)
    }, { as: 'owner' })
  }
}

// What the owner sees when the model cannot run. Needs an instance launched with VERIFY_MODEL (any model id: no call
// that costs anything is made, because every key here is missing or invalid) and `onboarding`, `projects` before it.
journeys['interview-failures'] = {
  feature: 'interview',
  entry: 'browser: a project\'s /interview with a refused key, and with no key and the fallback off',
  async run(ctx) {
    needPerson('admin')
    needPerson('owner')
    assert.ok(ctx.state.model !== 'scripted', 'precondition: launch with VERIFY_MODEL=<provider/model>')
    const ownerEmail = people().owner.email
    await inBrowser(ctx, async (admin, snap, t) => {
      const users = await (await admin.request.get(ctx.url + '/api/admin/users')).json()
      const ownerId = users.find(u => u.email === ownerEmail).id
      const owner = await t.device('owner')
      const page = owner.page
      const failure = async (name, prepare, expected) => {
        await prepare()
        const projectId = await newProject(page, ctx, `Fail ${name} ${stamp}`)
        await startInterview(page, ctx, projectId)
        const alert = page.getByRole('alert').first()
        await alert.waitFor({ timeout: 60000 })
        const text = await alert.innerText()
        assert.match(text, /The interview stopped/)
        assert.match(text, expected, `the message was: ${text}`)
        assert.ok(!/[{}]/.test(text), `the message holds raw JSON: ${text}`)
        assert.equal(await card(page).count(), 0, 'a card is shown after the failure')
        await page.getByRole('button', { name: 'Try again' }).waitFor()
        await snap(`${name}-1-stopped`, page)
        // Trying again meets the same wall, and the owner stays in control.
        await page.getByRole('button', { name: 'Try again' }).click()
        await alert.waitFor()
        await page.getByRole('button', { name: 'Try again' }).waitFor()
        assert.match(await alert.innerText(), expected)
      }
      await failure('invalid-key', async () => {
        assert.equal((await admin.request.put(`${ctx.url}/api/admin/users/${ownerId}/key`, { data: { key: 'sk-ant-invalid-smoke-00000000000000000000' } })).status(), 200)
      }, /The model provider refused the key\. Ask the administrator to check it\./)
      await failure('no-key-no-fallback', async () => {
        assert.equal((await admin.request.delete(`${ctx.url}/api/admin/users/${ownerId}/key`)).status(), 200)
        assert.equal((await admin.request.put(`${ctx.url}/api/admin/settings`, { data: { fallbackToInstallationKey: false } })).status(), 200)
      }, /No model key is set for you\. Ask the admin\./)
      assert.equal((await admin.request.put(`${ctx.url}/api/admin/settings`, { data: { fallbackToInstallationKey: true } })).status(), 200)
    }, { as: 'admin' })
  }
}

if (!runId || !journeys[journeyName]) {
  console.error(`usage: drive.mjs <run-id> <${Object.keys(journeys).join('|')}>`)
  process.exit(2)
}
const state = JSON.parse(fs.readFileSync(path.join(root, '.verify/runs', runId, 'state.json'), 'utf8'))
const journey = journeys[journeyName]
const out = path.join(root, '.verify/artifacts', runId, journeyName)
fs.mkdirSync(out, { recursive: true })
const ctx = { url: state.url, out, artifacts: [], notes: [], state }
let error = null
try {
  await journey.run(ctx)
} catch (e) {
  error = e instanceof Error ? e.message : String(e)
}
const result = { journey: journeyName, feature: journey.feature, entryPoint: journey.entry, url: state.url, ok: error === null, error, notes: ctx.notes, artifacts: ctx.artifacts }
fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n')
console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${journeyName} (${journey.feature}, ${journey.entry})${error ? `\n      ${error}` : ''}${ctx.notes.map(n => `\n      note: ${n}`).join('')}\n      evidence: ${out}`)
process.exit(result.ok ? 0 : 1)
