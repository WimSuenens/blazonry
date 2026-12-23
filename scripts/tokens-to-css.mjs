// Turns branding/brand.tokens.json (DTCG) into app/assets/css/tokens.css, the CSS variables the app is styled from.
//   node scripts/tokens-to-css.mjs           write the file
//   node scripts/tokens-to-css.mjs --check   exit 1 when the file is out of date
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// A font token is the family alone, or [family, generic family] when brand.md gives a fallback. Without one, a stack is
// chosen per role.
const STACKS = { heading: 'Georgia, "Times New Roman", serif', body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }

const GENERIC = { 'serif': 'Georgia, "Times New Roman", serif', 'sans-serif': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', 'monospace': 'ui-monospace, Menlo, Consolas, monospace', 'system-ui': 'system-ui, sans-serif', 'cursive': 'cursive', 'fantasy': 'fantasy' }

export function tokensToCss(tokens) {
  const brand = tokens.$extensions?.['io.github.wimsuenens.branding']
  const lines = [`/* Generated from branding/brand.tokens.json (${brand?.name}, version ${brand?.version}). Do not edit: run \`pnpm tokens\`. */`, ':root {']
  for (const [role, token] of Object.entries(tokens.color ?? {})) {
    lines.push(`  --brand-${role}: ${token.$value.hex};${token.$description ? ` /* ${token.$description} */` : ''}`)
  }
  for (const [role, token] of Object.entries(tokens.font ?? {})) {
    const [family, generic] = [token.$value].flat()
    const stack = generic ? (GENERIC[generic] ?? generic) : (STACKS[role] ?? 'sans-serif')
    lines.push(`  --brand-font-${role}: "${family}", ${stack};`)
  }
  lines.push('}', '')
  return lines.join('\n')
}

const out = path.join(root, 'app/assets/css/tokens.css')

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const css = tokensToCss(JSON.parse(fs.readFileSync(path.join(root, 'branding/brand.tokens.json'), 'utf8')))
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== css) {
      console.error('app/assets/css/tokens.css is out of date: run `pnpm tokens`')
      process.exit(1)
    }
  } else {
    fs.writeFileSync(out, css)
    console.log('written app/assets/css/tokens.css')
  }
}
