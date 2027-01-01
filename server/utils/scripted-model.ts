import { NEEDS, TOPICS } from '../interview/topics'

// A language model that follows a fixed script, so the interview can be run and tested without a provider key.
// It speaks the AI SDK language model spec "v2", which Mastra accepts as a model.
type Part = Record<string, unknown>
type PromptMessage = { role: string, content: unknown }

const byId = new Map(NEEDS.map(n => [n.id, n]))

const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 }

function lastToolResult(prompt: PromptMessage[]): { toolName: string, toolCallId: string, value: unknown } | null {
  const last = prompt[prompt.length - 1]
  if (!last || last.role !== 'tool' || !Array.isArray(last.content)) return null
  // One tool message can carry several results (the state the server looked up, then the owner's answer): the last is the one to answer.
  const part = (last.content as Part[]).findLast(p => p.type === 'tool-result')
  if (!part) return null
  const output = part.output as { value?: unknown } | undefined
  return { toolName: String(part.toolName), toolCallId: String(part.toolCallId), value: output && 'value' in output ? output.value : output }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function streamOf(parts: Part[]) {
  return new ReadableStream<Part>({
    start(controller) {
      for (const part of parts) controller.enqueue(part)
      controller.close()
    }
  })
}

function toolCall(id: string, name: string, input: object): Part[] {
  const json = JSON.stringify(input)
  return [
    { type: 'tool-input-start', id, toolName: name },
    { type: 'tool-input-delta', id, delta: json },
    { type: 'tool-input-end', id },
    { type: 'tool-call', toolCallId: id, toolName: name, input: json }
  ]
}

function reply(parts: Part[], finishReason: 'stop' | 'tool-calls') {
  return {
    stream: streamOf([
      { type: 'stream-start', warnings: [] },
      { type: 'response-metadata', id: 'scripted', modelId: 'scripted', timestamp: new Date(0) },
      ...parts,
      { type: 'finish', finishReason, usage }
    ])
  }
}

type Json = Record<string, unknown>
const asObject = (value: unknown): Json => {
  const parsed = typeof value === 'string' ? safeJson(value) : value
  return parsed && typeof parsed === 'object' ? parsed as Json : {}
}

const text = (id: string, delta: string): Part[] => [{ type: 'text-start', id }, { type: 'text-delta', id, delta }, { type: 'text-end', id }]

// What the scripted model fills in where a real model would use judgment: two palettes and two pairs of
// typefaces to choose from, and a name taken from "The name is X."
const PALETTE = [
  { role: 'background', name: 'Paper', hex: '#F5F2EA' }, { role: 'text', name: 'Ink', hex: '#1A1B22' },
  { role: 'primary', name: 'Copper', hex: '#B5532B' }, { role: 'secondary', name: 'Pine', hex: '#1F4D3A' }, { role: 'highlight', name: 'Yellow', hex: '#F2C94C' }
]
const swap = (hex: string) => PALETTE.map(c => (c.role === 'primary' ? { ...c, name: 'Pine', hex } : c.role === 'secondary' ? { ...c, name: 'Copper', hex: '#B5532B' } : c))
const PALETTES = [{ label: byId.get('colour.palette')!.example, colours: PALETTE }, { label: 'Background Paper, text Ink, primary Pine, secondary Copper, highlight Yellow.', colours: swap('#1F4D3A') }]
const pair = (heading: string, fallback: string, body: string) => [{ role: 'heading', family: heading, licence: 'open', fallback }, { role: 'body', family: body, licence: 'open', fallback: 'sans-serif' }]
const PAIRS = [{ label: byId.get('type.families')!.example, fonts: pair('Fraunces', 'serif', 'Inter') }, { label: 'Headings in Jost, body text in Work Sans.', fonts: pair('Jost', 'sans-serif', 'Work Sans') }]

// A real model words its recommendation differently from the option it means, and so does this one.
const PAIR_MEANT = 'Fraunces above, with Inter for the text.'

type Need = { id: string, title: string, ask: string, why: string, trait?: string, given?: string, writes?: string }
type Next = { sections: string[], basis: string, needs: Need[], earlier: { id: string, section: string }[] }
const example = (id: string) => byId.get(id)?.example ?? ''

function round(next: Next, needs: Need[]): Part[] {
  const alone = needs.find(n => n.trait === 'alone')
  const cards = (needs[0] === alone && alone ? [alone] : needs.filter(n => n.trait !== 'alone')).slice(0, 3).map(n => ({
    id: n.id, title: n.title, body: n.ask, why: n.why,
    recommendation: next.basis === 'none' || n.trait === 'own' ? '' : n.id === 'type.families' ? PAIR_MEANT : example(n.id),
    from: next.basis === 'context' ? ['context'] : next.earlier.slice(0, 1).map(d => d.id),
    ...(n.id === 'colour.palette' ? { options: PALETTES } : {}),
    ...(n.id === 'type.families' ? { options: PAIRS } : {})
  }))
  return toolCall(`call-ask-${cards.map(c => c.id).join('-')}`, 'ask_round', { cards })
}

// One line per need: what the owner said, or the example for a detail. It rests on the first decision of each topic
// this one waits for, where a real model would judge which ones it was built on.
function propose(next: Next, attempt: number): Part[] {
  const textOf = (n: Need) => n.given ?? example(n.id)
  const given = (id: string) => next.needs.find(n => n.id === id)
  const name = given('naming.name')
  return toolCall(`call-propose-${next.sections.join('-').replaceAll(' ', '-')}-${attempt}`, 'propose_topic', {
    understood: `I understand that this is what you decide about ${next.sections.join(' and ')}.`,
    decisions: next.needs.map(n => ({
      settles: [n.id],
      text: textOf(n),
      rests_on: (TOPICS.find(t => t.section === byId.get(n.id)?.section)?.waitsFor ?? []).flatMap(s => next.earlier.find(d => d.section === s) ?? []).map(d => Number(d.id.slice(1)))
    })),
    ...(name ? { name: /\bis\s+([^\s.,;]+)/.exec(textOf(name))?.[1] ?? textOf(name) } : {}),
    ...(given('colour.palette') ? { colours: PALETTES.find(p => textOf(given('colour.palette')!).startsWith(p.label))?.colours ?? PALETTE } : {}),
    ...(given('type.licence') ? { fonts: PAIRS.find(p => (given('type.families')?.given ?? '').startsWith(p.label))?.fonts ?? PAIRS[0]!.fonts } : {})
  })
}

const ending: Record<string, string> = {
  done: 'Every part is complete.',
  waiting: 'What is left rests on a part somebody else is answering. Come back when it is done.',
  nothing: 'No part is handed to you. Ask the owner.'
}

// Walks the real interview: a round of cards for what the topic still needs, then a proposal, then the next topic. It
// asks no extras and no follow-ups: that takes judgment.
export function scriptedModel() {
  return {
    specificationVersion: 'v2' as const,
    provider: 'blazonry',
    modelId: 'scripted',
    supportedUrls: {},
    doGenerate() {
      throw new Error('The scripted model only streams.')
    },
    doStream({ prompt }: { prompt: PromptMessage[] }) {
      const result = lastToolResult(prompt)
      if (!result) return Promise.resolve(reply(toolCall(`call-get_interview_state-${prompt.length}`, 'get_interview_state', {}), 'tool-calls'))
      const value = asObject(result.value)
      const state = result.toolName === 'get_interview_state' ? value : asObject(value.state)
      const next = state.next as Next | undefined
      if (!next) return Promise.resolve(reply(text(`end-${prompt.length}`, ending[String(state.phase)] ?? 'That is all for now.'), 'stop'))
      const open = next.needs.filter(n => !n.given && n.trait !== 'detail')
      return Promise.resolve(reply(open.length ? round(next, open) : propose(next, prompt.length), 'tool-calls'))
    }
  }
}
