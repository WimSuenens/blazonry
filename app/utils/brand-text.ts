export interface TextPart { text: string, hex?: string }

// Cuts a line at its hex values. The space before a colour does not break, so that it stays beside its name.
export function colourParts(line: string): TextPart[] {
  return line.split(/(#[0-9A-Fa-f]{6})(?![0-9A-Za-z])/).flatMap((text, i): TextPart[] => {
    if (i % 2) return [{ text, hex: text }]
    return text ? [{ text }] : []
  }).map((part, i, all) => (!part.hex && all[i + 1]?.hex ? { text: part.text.replace(/ $/, '\u00A0') } : part))
}

// A model sometimes escapes a quotation mark twice. Nobody writes a backslash before one on purpose.
export const unescaped = (text: string) => text.replace(/\\+(?=["'“”])/g, '')
