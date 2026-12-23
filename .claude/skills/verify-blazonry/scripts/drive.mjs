#!/usr/bin/env node
// Drives one journey of the feature map against a launched instance and writes the proof.
//   node .claude/skills/verify-blazonry/scripts/drive.mjs <run-id> <journey>
// Journeys: home, marketing-locales, interview-accept, interview-edit, agent-stream. Exit 0 when every assertion held.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const [runId, journeyName] = process.argv.slice(2)
const journeys = {}

const askQuestion = { name: 'ask_question', description: 'Show the owner a question card.', parameters: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, body: { type: 'string' }, recommendation: { type: 'string' } }, required: ['id', 'title', 'body', 'recommendation'] } }
const RECOMMENDATION = 'It repairs bicycles that can still be saved instead of replacing them.'

function frames(text) {
  return text.split('\n\n').filter(Boolean).map(f => JSON.parse(f.replace(/^data: /, '')))
}

// Runs a browser journey and keeps every /api/agent response as a transcript next to the screenshots.
async function inBrowser(ctx, body) {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const responses = []
  page.on('response', (r) => {
    if (r.url().endsWith('/api/agent')) responses.push(r)
  })
  const snap = async (name) => {
    fs.writeFileSync(path.join(ctx.out, `${name}.aria.txt`), `url: ${page.url()}\n${await page.locator('body').ariaSnapshot()}\n`)
    await page.screenshot({ path: path.join(ctx.out, `${name}.png`), fullPage: true })
    ctx.artifacts.push(`${name}.aria.txt`, `${name}.png`)
  }
  try {
    await body(page, snap)
  } finally {
    let n = 0
    for (const r of responses) {
      n += 1
      const file = `agent-run-${n}.sse`
      fs.writeFileSync(path.join(ctx.out, file), await r.text().catch(() => '(response body not readable)'))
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
  entry: 'browser: GET /',
  async run(ctx) {
    await inBrowser(ctx, async (page, snap) => {
      await page.goto(ctx.url + '/')
      await page.getByRole('heading', { level: 1, name: 'Say it once. Precisely.' }).waitFor()
      assert.equal(await page.locator('html').getAttribute('lang'), 'en')
      await page.getByRole('banner').getByTestId('logo').waitFor()
      assert.equal(await page.getByRole('contentinfo').getByRole('link', { name: 'Source code' }).getAttribute('href'), SOURCE)
      await snap('home')
      await page.getByRole('banner').getByRole('link', { name: 'Try the interview' }).click()
      await page.getByRole('heading', { name: 'Interview spike' }).waitFor()
      assert.equal(new URL(page.url()).pathname, '/spike')
      await snap('spike-opened')
    })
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
          assert.ok(await img.evaluate(el => el.complete && el.naturalWidth > 0), `${locale}: picture "${alt}" did not load`)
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

async function interview(ctx, answerStep, expectedText) {
  const responses = await inBrowser(ctx, async (page, snap) => {
    await page.goto(ctx.url + '/spike')
    await page.getByRole('button', { name: 'Start the interview' }).click()
    const card = page.getByTestId('question-card')
    await card.getByRole('heading', { name: 'Why does the company exist?' }).waitFor()
    assert.match(await card.innerText(), new RegExp(RECOMMENDATION.slice(0, 20)))
    await snap('1-question-card')
    await answerStep(card)
    await page.getByTestId('agent-said').waitFor()
    assert.equal(await page.getByTestId('agent-said').innerText(), 'Written down as a draft decision.')
    const decision = page.getByTestId('decision')
    assert.equal(await decision.count(), 1)
    const text = await decision.innerText()
    assert.ok(text.includes(expectedText), `decision text "${text}" lacks "${expectedText}"`)
    assert.ok(/draft/.test(text), 'the decision is not marked draft')
    assert.equal(await card.count(), 0, 'the question card is still shown')
    await snap('2-decision-written')
  })
  // The server's own word for the side effect: the write_decision result in the second run.
  const second = frames(fs.readFileSync(path.join(ctx.out, 'agent-run-2.sse'), 'utf8'))
  const result = second.find(e => e.type === 'TOOL_CALL_RESULT')
  assert.ok(result, 'the second run has no TOOL_CALL_RESULT')
  assert.match(JSON.parse(result.content).id, /^D\d+$/)
  assert.equal(JSON.parse(result.content).status, 'draft')
  assert.equal(responses.length, 2, `expected 2 agent runs, saw ${responses.length}`)
}

journeys['interview-accept'] = {
  feature: 'interview',
  entry: 'browser: /spike, "Accept recommendation"',
  run: ctx => interview(ctx, card => card.getByRole('button', { name: 'Accept recommendation' }).click(), RECOMMENDATION)
}

journeys['interview-edit'] = {
  feature: 'interview',
  entry: 'browser: /spike, "Edit" then "Use my answer"',
  run: ctx => interview(ctx, async (card) => {
    await card.getByRole('button', { name: 'Edit' }).click()
    await card.getByRole('textbox', { name: 'Your answer' }).fill('We fix bikes within two working days.')
    await card.getByRole('button', { name: 'Use my answer' }).click()
  }, 'We fix bikes within two working days.')
}

journeys['agent-stream'] = {
  feature: 'agent-stream',
  entry: 'HTTP: POST /api/agent',
  async run(ctx) {
    const post = async (name, payload) => {
      const res = await fetch(ctx.url + '/api/agent', { method: 'POST', headers: { 'content-type': 'application/json', 'accept': 'text/event-stream' }, body: JSON.stringify(payload) })
      const text = await res.text()
      fs.writeFileSync(path.join(ctx.out, `${name}.txt`), `HTTP ${res.status} ${res.headers.get('content-type')}\n\n${text}`)
      ctx.artifacts.push(`${name}.txt`)
      return { res, text }
    }
    const base = { threadId: 'verify', tools: [askQuestion], context: [], state: {}, forwardedProps: {} }
    const user = { id: 'm1', role: 'user', content: 'Start the interview.' }

    const one = await post('run-1-question', { ...base, runId: 'run-1', messages: [user] })
    assert.equal(one.res.status, 200)
    assert.match(one.res.headers.get('content-type'), /text\/event-stream/)
    const e1 = frames(one.text)
    assert.deepEqual([e1[0].type, e1.at(-1).type], ['RUN_STARTED', 'RUN_FINISHED'])
    const call = e1.find(e => e.type === 'TOOL_CALL_START')
    assert.equal(call.toolCallName, 'ask_question')
    const args = JSON.parse(e1.filter(e => e.type === 'TOOL_CALL_ARGS').map(e => e.delta).join(''))
    assert.equal(args.recommendation, RECOMMENDATION)

    const two = await post('run-2-answer', { ...base, runId: 'run-2', messages: [
      user,
      { id: 'm2', role: 'assistant', toolCalls: [{ id: call.toolCallId, type: 'function', function: { name: 'ask_question', arguments: JSON.stringify(args) } }] },
      { id: 'm3', role: 'tool', toolCallId: call.toolCallId, content: JSON.stringify({ answer: 'Verified over HTTP.' }) }
    ] })
    const e2 = frames(two.text)
    const written = JSON.parse(e2.find(e => e.type === 'TOOL_CALL_RESULT').content)
    assert.match(written.id, /^D\d+$/)
    assert.equal(written.status, 'draft')
    assert.equal(e2.filter(e => e.type === 'TEXT_MESSAGE_CHUNK').map(e => e.delta).join(''), 'Written down as a draft decision.')
    assert.equal(e2.at(-1).type, 'RUN_FINISHED')

    const bad = await post('run-3-invalid', { runId: 'run-3', messages: [] })
    assert.equal(bad.res.status, 400)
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
const ctx = { url: state.url, out, artifacts: [] }
let error = null
try {
  await journey.run(ctx)
} catch (e) {
  error = e instanceof Error ? e.message : String(e)
}
const result = { journey: journeyName, feature: journey.feature, entryPoint: journey.entry, url: state.url, ok: error === null, error, artifacts: ctx.artifacts }
fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n')
console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${journeyName} (${journey.feature}, ${journey.entry})${error ? `\n      ${error}` : ''}\n      evidence: ${out}`)
process.exit(result.ok ? 0 : 1)
