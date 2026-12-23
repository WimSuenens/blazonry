import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

// The branding plugin's own scripts, when it is installed: the newest copy that has the script. Tests that compare the app
// with the plugin skip themselves without it.
export function pluginScripts(needs: string[]): string | null {
  const root = path.join(os.homedir(), '.claude/plugins/cache/wimsuenens/branding')
  if (!fs.existsSync(root)) return null
  const found = fs.readdirSync(root).map(d => path.join(root, d, 'scripts')).filter(d => needs.every(n => fs.existsSync(path.join(d, n))))
  found.sort((a, b) => fs.statSync(path.join(b, needs[0]!)).mtimeMs - fs.statSync(path.join(a, needs[0]!)).mtimeMs)
  return found[0] ?? null
}

export const loadPlugin = (scripts: string, name: string) => import(pathToFileURL(path.join(scripts, name)).href)
