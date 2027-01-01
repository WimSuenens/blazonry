// Colours as a style sheet writes them, turned into #RRGGBB, so that they can be held next to a palette.

// The names of CSS Color 4. tests/unit/colour.test.ts checks a few; the verify journey holds all of them next to a browser.
export const NAMES: Record<string, string> = Object.fromEntries(`aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32`.split(' ').reduce<[string, string][]>((all, word, i, words) => (i % 2 ? [...all, [words[i - 1]!, `#${word.toUpperCase()}`]] : all), []))

type Three = [number, number, number]
const hexOf = (rgb: Three) => `#${rgb.map(c => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('').toUpperCase()}`
export const rgbOf = (hex: string): Three => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as Three
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function oklabOf(hex: string): Three {
  const [r, g, b] = rgbOf(hex).map(c => toLinear(c / 255)) as Three
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function fromOklab([L, a, b]: Three): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return hexOf([4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(c => 255 * toGamma(Math.max(0, c))) as Three)
}
// CSS Lab, which has the white of D50.
function fromLab([L, a, b]: Three): string {
  const y = (L + 16) / 116
  const cube = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27))
  const [X, Y, Z] = [0.9642956764 * cube(a / 500 + y), L > 8 ? y ** 3 : L / (24389 / 27), 0.8251046025 * cube(y - b / 200)]
  return hexOf([3.1341358529 * X - 1.6173863321 * Y - 0.490661946 * Z, -0.9787954765 * X + 1.9162543773 * Y + 0.0334427339 * Z, 0.0719553205 * X - 0.2289768264 * Y + 1.4053860351 * Z].map(c => 255 * toGamma(Math.max(0, c))) as Three)
}
// How far apart two colours look. Oklab is made so that the same number is about the same difference to the eye.
export const distance = (a: string, b: string) => Math.hypot(...oklabOf(a).map((v, i) => v - oklabOf(b)[i]!))

const degrees = (v: string) => (/turn$/.test(v) ? parseFloat(v) * 360 : /grad$/.test(v) ? parseFloat(v) * 0.9 : /rad$/.test(v) ? parseFloat(v) * 180 / Math.PI : parseFloat(v))
const share = (v: string, whole: number) => (v.endsWith('%') ? parseFloat(v) / 100 * whole : parseFloat(v))

// One colour function: its hex, null when it is fully see-through, undefined when it cannot be worked out.
function fromFunction(name: string, inside: string): string | null | undefined {
  const words = inside.replace(/[,/]/g, ' ').trim().split(/\s+/)
  if (words.length < 3 || words.length > 4 || words.some(w => !/^(none|[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?(%|deg|g?rad|turn)?)$/i.test(w))) return undefined
  const [x, y, z, alpha] = words.map(w => (/^none$/i.test(w) ? '0' : w.toLowerCase())) as [string, string, string, string?]
  if (alpha !== undefined && parseFloat(alpha) === 0) return null
  if (name.startsWith('rgb')) return hexOf([x, y, z].map(v => share(v, 255)) as Three)
  if (name.startsWith('hsl')) {
    const [h, s, l] = [((degrees(x) % 360) + 360) % 360, share(y, 1) / (y.endsWith('%') ? 1 : 100), share(z, 1) / (z.endsWith('%') ? 1 : 100)]
    const f = (n: number) => {
      const k = (n + h / 30) % 12
      return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
    }
    return hexOf([f(0), f(8), f(4)])
  }
  if (name === 'lab') return fromLab([share(x, 100), share(y, 125), share(z, 125)])
  if (name === 'lch') {
    const [c, h] = [share(y, 150), degrees(z) * Math.PI / 180]
    return fromLab([share(x, 100), c * Math.cos(h), c * Math.sin(h)])
  }
  if (name === 'oklab') return fromOklab([share(x, 1), share(y, 0.4), share(z, 0.4)])
  const [chroma, hue] = [share(y, 0.4), degrees(z) * Math.PI / 180]
  return fromOklab([share(x, 1), chroma * Math.cos(hue), chroma * Math.sin(hue)])
}

// Every colour in the value of a declaration. `unread` counts the ones in a notation this does not work out.
export function coloursIn(value: string): { hex: string[], unread: number } {
  const hex: string[] = []
  let unread = 0
  let rest = value.replace(/url\([^)]*\)/gi, ' ').replace(/"[^"]*"|'[^']*'/g, ' ')
  rest = rest.replace(/\b(rgba?|hsla?|oklab|oklch|lab|lch)\(([^()]*)\)/gi, (_, name: string, inside: string) => {
    const found = fromFunction(name.toLowerCase(), inside)
    if (found) hex.push(found)
    if (found === undefined) unread++
    return found === null ? ' transparent ' : found ? ` ${found} ` : ' '
  })
  hex.length = 0
  // A mix with transparent is its colour, seen through. Another mix is a colour of its own, which is not worked out.
  for (let i = 0; i < 4 && /color-mix\([^()]*\)/i.test(rest); i++) {
    rest = rest.replace(/color-mix\(([^()]*)\)/gi, (_, inside: string) => {
      if (/\btransparent\b/i.test(inside)) return ` ${inside.replace(/^\s*in\s+[^,]*,/i, '').replace(/\btransparent\b/gi, '')} `
      unread++
      return ' '
    })
  }
  // One for a light screen and one for a dark one: somebody sees each.
  rest = rest.replace(/\blight-dark\(([^()]*)\)/gi, ' $1 ')
  rest = rest.replace(/\b(color|hwb|light-dark|color-mix)\([^()]*\)/gi, () => {
    unread++
    return ' '
  })
  for (const m of rest.matchAll(/#([0-9a-f]+)\b|(?<![\w-])([a-z]+)(?![\w(-])/gi)) {
    const digits = m[1]?.toUpperCase()
    if (digits) {
      const long = digits.length < 5 ? [...digits].map(c => c + c).join('') : digits
      if ((long.length === 6 || long.length === 8) && long.slice(6) !== '00') hex.push(`#${long.slice(0, 6)}`)
    } else if (Object.hasOwn(NAMES, m[2]!.toLowerCase())) hex.push(NAMES[m[2]!.toLowerCase()]!)
  }
  return { hex, unread }
}
