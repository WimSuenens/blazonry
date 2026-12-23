// Turns branding/tokens.json (DTCG) into app/assets/css/tokens.css, the CSS variables the app is styled from.
//   node scripts/tokens-to-css.mjs           write the file
//   node scripts/tokens-to-css.mjs --check   exit 1 when the file is out of date
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// A token file names a family and nothing else: the fallback stack is a generic class chosen per role.
const FALLBACK = { heading: 'Georgia, "Times New Roman", serif', body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }

export function tokensToCss(tokens) {
  const lines = [`/* Generated from branding/tokens.json (${tokens.$extensions?.branding?.name}, version ${tokens.$extensions?.branding?.version}). Do not edit: run \`pnpm tokens\`. */`, ':root {']
  for (const [role, token] of Object.entries(tokens.color ?? {})) {
    lines.push(`  --brand-${role}: ${token.$value.hex};${token.$description ? ` /* ${token.$description} */` : ''}`)
  }
  for (const [role, token] of Object.entries(tokens.font ?? {})) {
    lines.push(`  --brand-font-${role}: "${token.$value}", ${FALLBACK[role] ?? 'sans-serif'};`)
  }
  lines.push('}', '')
  return lines.join('\n')
}

const out = path.join(root, 'app/assets/css/tokens.css')

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const css = tokensToCss(JSON.parse(fs.readFileSync(path.join(root, 'branding/tokens.json'), 'utf8')))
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
