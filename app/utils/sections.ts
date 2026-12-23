// The sections of a brand book are English words in the file; the page says them in its own language.
const KEYS: Record<string, string> = { 'Personality and tone': 'personality', 'Core message': 'core' }
export const sectionKey = (heading: string) => KEYS[heading] ?? heading.toLowerCase()
