// The templates Blazonry offers: seven types, each with two or three fixed layouts. A layout is a list of sections (a post, a page,
// a slide) and each section a list of blocks, positioned as fractions of the section. The same blocks draw the lo-fi mockup the
// owner judges and place the content of the HTML file that is built, so what was chosen is what is made.

export type Kind = 'title' | 'text' | 'logo' | 'image' | 'box' | 'line'
export type Role = 'logo' | 'headline' | 'kicker' | 'body' | 'fact' | 'cta' | 'contact' | 'image' | 'field' | 'rule' | 'quote' | 'attribution' | 'name' | 'job' | 'recipient' | 'letter' | 'company' | 'number' | 'heading' | 'subtitle' | 'details' | 'table' | 'terms' | 'section'
export type Fill = 'primary' | 'accent' | 'text' | 'background'

export interface Block { kind: Kind, role: Role, x: number, y: number, w: number, h: number, size?: number, fill?: Fill, align?: 'left' | 'center' | 'right' }
export interface Section { id: string, width: number, height: number, blocks: Block[] }
export interface Layout { id: string, sections: Section[] }
export interface TemplateType { id: TypeId, format: 'html', office?: readonly Office[], size: string, layouts: Layout[] }

// The files for an Office program, next to the HTML: one to work in and one to start from.
export type Office = 'pptx' | 'potx' | 'docx' | 'dotx'

export const TYPES = ['social-square', 'onepager', 'letter', 'quote', 'report', 'email-signature', 'slide'] as const
export type TypeId = (typeof TYPES)[number]

const b = (kind: Kind, role: Role, x: number, y: number, w: number, h: number, extra: Partial<Block> = {}): Block => ({ kind, role, x, y, w, h, ...extra })

const post = (id: string, blocks: Block[]): Layout => ({ id, sections: [{ id: 'post', width: 1080, height: 1080, blocks }] })
const page = (id: string, blocks: Block[]): Layout => ({ id, sections: [{ id: 'page', width: 794, height: 1123, blocks }] })
const sig = (id: string, blocks: Block[]): Layout => ({ id, sections: [{ id: 'signature', width: 500, height: 200, blocks }] })
const paper = (id: string, first: Block[], next: Block[]): Layout => ({ id, sections: [{ id: 'page', width: 794, height: 1123, blocks: first }, { id: 'next', width: 794, height: 1123, blocks: next }] })
const cover = (id: string, first: Block[], next: Block[]): Layout => ({ id, sections: [{ ...paper(id, first, next).sections[0]!, id: 'cover' }, paper(id, first, next).sections[1]!] })
// The page after the first: the name on top, the number of the page at the bottom.
const around = (align: 'left' | 'center', fill: Fill, inside: Block[]): Block[] => [b('text', 'kicker', 0.11, align === 'left' ? 0.05 : 0.045, 0.78, 0.03, { size: 0.0105, align }), ...inside, b('line', 'rule', 0.11, 0.92, 0.78, 0.0015, { fill }), b('text', 'number', 0.11, 0.93, 0.78, 0.03, { size: 0.0105, align })]
const nextPage = (align: 'left' | 'center', fill: Fill) => around(align, fill, [b('text', 'body', 0.11, align === 'left' ? 0.12 : 0.14, 0.78, 0.6, { size: 0.0125 })])
const contentPage = (align: 'left' | 'center', fill: Fill) => around(align, fill, [b('text', 'section', 0.11, 0.12, 0.78, 0.5, { size: 0.0125 }), b('box', 'table', 0.11, 0.64, 0.78, 0.2, { size: 0.0125 })])
const slide = (id: string, sections: [string, Block[]][]): Layout => ({ id, sections: sections.map(([name, blocks]) => ({ id: name, width: 1280, height: 720, blocks })) })

export const CATALOGUE: Record<TypeId, TemplateType> = {
  'social-square': {
    id: 'social-square',
    format: 'html',
    size: '1080 × 1080 px',
    layouts: [
      post('A', [b('logo', 'logo', 0.09, 0.08, 0.34, 0.09), b('line', 'rule', 0.09, 0.55, 0.11, 0.008, { fill: 'primary' }), b('title', 'headline', 0.09, 0.58, 0.82, 0.24, { size: 0.105 }), b('text', 'body', 0.09, 0.86, 0.5, 0.06, { size: 0.04 }), b('box', 'cta', 0.62, 0.85, 0.29, 0.075, { fill: 'primary', size: 0.036, align: 'center' })]),
      post('B', [b('box', 'field', 0, 0, 1, 0.56, { fill: 'primary' }), b('title', 'headline', 0.09, 0.12, 0.82, 0.34, { size: 0.1, fill: 'primary' }), b('logo', 'logo', 0.09, 0.63, 0.3, 0.08), b('text', 'body', 0.09, 0.74, 0.82, 0.09, { size: 0.04 }), b('box', 'cta', 0.09, 0.86, 0.4, 0.075, { fill: 'accent', size: 0.036, align: 'center' })]),
      post('C', [b('logo', 'logo', 0.09, 0.08, 0.3, 0.08), b('title', 'quote', 0.09, 0.26, 0.82, 0.42, { size: 0.075 }), b('line', 'rule', 0.09, 0.74, 0.11, 0.008, { fill: 'accent' }), b('text', 'attribution', 0.09, 0.78, 0.6, 0.06, { size: 0.036 }), b('box', 'field', 0, 0.94, 1, 0.06, { fill: 'primary' })])
    ]
  },
  'onepager': {
    id: 'onepager',
    format: 'html',
    size: 'A4, portrait',
    layouts: [
      page('A', [b('logo', 'logo', 0.08, 0.05, 0.3, 0.05), b('title', 'headline', 0.08, 0.14, 0.84, 0.1, { size: 0.036 }), b('text', 'body', 0.08, 0.27, 0.5, 0.2, { size: 0.0165 }), b('image', 'image', 0.62, 0.27, 0.3, 0.2), b('text', 'fact', 0.08, 0.52, 0.26, 0.1, { size: 0.0165 }), b('text', 'fact', 0.37, 0.52, 0.26, 0.1, { size: 0.0165 }), b('text', 'fact', 0.66, 0.52, 0.26, 0.1, { size: 0.0165 }), b('box', 'cta', 0.08, 0.68, 0.4, 0.055, { fill: 'primary', size: 0.0175, align: 'center' }), b('text', 'contact', 0.08, 0.9, 0.84, 0.05, { size: 0.0145 })]),
      page('B', [b('image', 'image', 0, 0, 1, 0.34), b('logo', 'logo', 0.08, 0.38, 0.3, 0.05), b('title', 'headline', 0.08, 0.46, 0.84, 0.1, { size: 0.036 }), b('text', 'body', 0.08, 0.58, 0.84, 0.18, { size: 0.0165 }), b('box', 'cta', 0.08, 0.8, 0.4, 0.055, { fill: 'accent', size: 0.0175, align: 'center' }), b('line', 'rule', 0.08, 0.88, 0.84, 0.002, { fill: 'text' }), b('text', 'contact', 0.08, 0.9, 0.84, 0.05, { size: 0.0145 })])
    ]
  },
  'letter': {
    id: 'letter',
    format: 'html',
    office: ['docx', 'dotx'],
    size: 'A4, portrait',
    layouts: [
      paper('A', [b('logo', 'logo', 0.11, 0.05, 0.34, 0.05), b('text', 'contact', 0.55, 0.05, 0.34, 0.05, { size: 0.0105, align: 'right' }), b('text', 'recipient', 0.55, 0.16, 0.34, 0.07, { size: 0.0125 }), b('text', 'letter', 0.11, 0.28, 0.78, 0.5, { size: 0.0125 }), b('line', 'rule', 0.11, 0.92, 0.78, 0.0015, { fill: 'primary' }), b('text', 'company', 0.11, 0.93, 0.78, 0.03, { size: 0.0105 })], [b('text', 'kicker', 0.11, 0.05, 0.5, 0.03, { size: 0.0105 }), b('text', 'body', 0.11, 0.12, 0.78, 0.6, { size: 0.0125 }), b('line', 'rule', 0.11, 0.92, 0.78, 0.0015, { fill: 'primary' }), b('text', 'number', 0.11, 0.93, 0.3, 0.03, { size: 0.0105 })]),
      paper('B', [b('logo', 'logo', 0.3, 0.045, 0.4, 0.055, { align: 'center' }), b('line', 'rule', 0.11, 0.125, 0.78, 0.0015, { fill: 'accent' }), b('text', 'recipient', 0.11, 0.17, 0.34, 0.07, { size: 0.0125 }), b('text', 'letter', 0.11, 0.29, 0.78, 0.5, { size: 0.0125 }), b('text', 'contact', 0.11, 0.915, 0.78, 0.02, { size: 0.0105, align: 'center' }), b('text', 'company', 0.11, 0.935, 0.78, 0.02, { size: 0.0105, align: 'center' })], [b('text', 'kicker', 0.11, 0.045, 0.78, 0.03, { size: 0.0105, align: 'center' }), b('text', 'body', 0.11, 0.14, 0.78, 0.6, { size: 0.0125 }), b('text', 'number', 0.11, 0.92, 0.78, 0.03, { size: 0.0105, align: 'center' })])
    ]
  },
  'quote': {
    id: 'quote',
    format: 'html',
    office: ['docx', 'dotx'],
    size: 'A4, portrait',
    layouts: [
      paper('A', [b('logo', 'logo', 0.11, 0.05, 0.34, 0.05), b('text', 'contact', 0.55, 0.05, 0.34, 0.05, { size: 0.0105, align: 'right' }), b('title', 'heading', 0.11, 0.15, 0.78, 0.05, { size: 0.03 }), b('text', 'details', 0.11, 0.22, 0.4, 0.07, { size: 0.0125 }), b('text', 'recipient', 0.55, 0.22, 0.34, 0.07, { size: 0.0125 }), b('box', 'table', 0.11, 0.33, 0.78, 0.25, { size: 0.0125 }), b('text', 'terms', 0.11, 0.63, 0.78, 0.22, { size: 0.0125 }), b('line', 'rule', 0.11, 0.92, 0.78, 0.0015, { fill: 'primary' }), b('text', 'company', 0.11, 0.93, 0.78, 0.03, { size: 0.0105 })], nextPage('left', 'primary')),
      paper('B', [b('logo', 'logo', 0.3, 0.045, 0.4, 0.055, { align: 'center' }), b('line', 'rule', 0.11, 0.125, 0.78, 0.0015, { fill: 'accent' }), b('text', 'recipient', 0.11, 0.17, 0.34, 0.07, { size: 0.0125 }), b('title', 'heading', 0.11, 0.27, 0.78, 0.05, { size: 0.03 }), b('text', 'details', 0.11, 0.33, 0.5, 0.07, { size: 0.0125 }), b('box', 'table', 0.11, 0.42, 0.78, 0.25, { size: 0.0125 }), b('text', 'terms', 0.11, 0.69, 0.78, 0.2, { size: 0.0125 }), b('text', 'contact', 0.11, 0.915, 0.78, 0.02, { size: 0.0105, align: 'center' }), b('text', 'company', 0.11, 0.935, 0.78, 0.02, { size: 0.0105, align: 'center' })], nextPage('center', 'accent'))
    ]
  },
  'report': {
    id: 'report',
    format: 'html',
    office: ['docx', 'dotx'],
    size: 'A4, portrait',
    layouts: [
      cover('A', [b('logo', 'logo', 0.11, 0.05, 0.34, 0.05), b('box', 'field', 0.11, 0.3, 0.78, 0.24, { fill: 'primary' }), b('title', 'heading', 0.16, 0.34, 0.68, 0.1, { size: 0.036 }), b('text', 'subtitle', 0.16, 0.45, 0.68, 0.05, { size: 0.0145 }), b('line', 'rule', 0.11, 0.92, 0.78, 0.0015, { fill: 'primary' }), b('text', 'company', 0.11, 0.93, 0.78, 0.03, { size: 0.0105 })], contentPage('left', 'primary')),
      cover('B', [b('logo', 'logo', 0.3, 0.045, 0.4, 0.055, { align: 'center' }), b('title', 'heading', 0.11, 0.36, 0.78, 0.1, { size: 0.036, align: 'center' }), b('line', 'rule', 0.11, 0.48, 0.78, 0.0015, { fill: 'accent' }), b('text', 'subtitle', 0.11, 0.5, 0.78, 0.05, { size: 0.0145, align: 'center' }), b('text', 'company', 0.11, 0.935, 0.78, 0.02, { size: 0.0105, align: 'center' })], contentPage('center', 'accent'))
    ]
  },
  'email-signature': {
    id: 'email-signature',
    format: 'html',
    size: '500 px wide',
    layouts: [
      sig('A', [b('logo', 'logo', 0, 0, 0.36, 0.2), b('text', 'name', 0, 0.3, 0.7, 0.12), b('text', 'job', 0, 0.44, 0.7, 0.1), b('text', 'contact', 0, 0.6, 0.9, 0.2)]),
      sig('B', [b('logo', 'logo', 0, 0.08, 0.28, 0.5), b('line', 'rule', 0.32, 0.05, 0.008, 0.9, { fill: 'primary' }), b('text', 'name', 0.36, 0.08, 0.6, 0.14), b('text', 'job', 0.36, 0.24, 0.6, 0.1), b('text', 'contact', 0.36, 0.45, 0.62, 0.4)])
    ]
  },
  'slide': {
    id: 'slide',
    format: 'html',
    office: ['pptx', 'potx'],
    size: '16:9',
    layouts: [
      slide('A', [
        ['title', [b('box', 'field', 0, 0, 0.02, 1, { fill: 'primary' }), b('logo', 'logo', 0.06, 0.08, 0.2, 0.1), b('title', 'headline', 0.06, 0.38, 0.7, 0.25, { size: 0.11 }), b('text', 'kicker', 0.06, 0.7, 0.5, 0.08, { size: 0.036 })]],
        ['statement', [b('box', 'field', 0, 0, 0.02, 1, { fill: 'primary' }), b('title', 'headline', 0.08, 0.3, 0.84, 0.4, { size: 0.12 }), b('line', 'rule', 0.08, 0.78, 0.1, 0.01, { fill: 'accent' })]],
        ['content', [b('box', 'field', 0, 0, 0.02, 1, { fill: 'primary' }), b('title', 'headline', 0.06, 0.1, 0.88, 0.12, { size: 0.07 }), b('text', 'body', 0.06, 0.28, 0.52, 0.55, { size: 0.036 }), b('image', 'image', 0.64, 0.28, 0.3, 0.55), b('logo', 'logo', 0.74, 0.9, 0.2, 0.06, { align: 'right' })]]
      ]),
      slide('B', [
        ['title', [b('box', 'field', 0, 0, 1, 1, { fill: 'primary' }), b('logo', 'logo', 0.4, 0.14, 0.2, 0.1, { align: 'center' }), b('title', 'headline', 0.1, 0.4, 0.8, 0.25, { size: 0.1, fill: 'primary', align: 'center' }), b('text', 'kicker', 0.2, 0.72, 0.6, 0.08, { size: 0.036, fill: 'primary', align: 'center' })]],
        ['statement', [b('title', 'headline', 0.1, 0.3, 0.8, 0.4, { size: 0.11, align: 'center' }), b('line', 'rule', 0.45, 0.78, 0.1, 0.01, { fill: 'primary' })]],
        ['content', [b('title', 'headline', 0.1, 0.1, 0.8, 0.12, { size: 0.07, align: 'center' }), b('image', 'image', 0.1, 0.28, 0.38, 0.55), b('text', 'body', 0.54, 0.28, 0.36, 0.55, { size: 0.036 }), b('logo', 'logo', 0.4, 0.9, 0.2, 0.06, { align: 'center' })]]
      ])
    ]
  }
}

export const isType = (id: string): id is TypeId => (TYPES as readonly string[]).includes(id)
export const layoutOf = (type: TypeId, id: string) => CATALOGUE[type].layouts.find(l => l.id === id)
