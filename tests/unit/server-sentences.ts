// Every sentence the server can say to a person, read from its own code. A part that is filled in at run time is "7".
import fs from 'node:fs'
import ts from 'typescript'

const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []))

function variants(node: ts.Expression): string[] {
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (ts.isParenthesizedExpression(node)) return variants(node.expression)
  if (ts.isConditionalExpression(node)) return [...variants(node.whenTrue), ...variants(node.whenFalse)]
  if (!ts.isTemplateExpression(node)) return []
  let all = [node.head.text]
  for (const span of node.templateSpans) {
    const filled = ts.isConditionalExpression(span.expression) ? variants(span.expression) : []
    all = all.flatMap(start => (filled.length ? filled : ['7']).map(part => start + part + span.literal.text))
  }
  return all
}

// What a model reads, and not a person: its answer is refused and it tries again.
const FOR_A_MODEL = ['server/interview/translate.ts']
const ERRORS = ['Refused', 'PageError', 'NotMeasured']
// A plain Error reaches a person only from these files; elsewhere the page says something general.
const PLAIN = ['server/interview/brand.ts', 'server/interview/session.ts', 'server/presentation/fonts.ts']

export function serverSentences(): { file: string, text: string }[] {
  const out: { file: string, text: string }[] = []
  for (const file of files('server')) {
    if (FOR_A_MODEL.includes(file)) continue
    const add = (node?: ts.Expression) => {
      if (node) out.push(...variants(node).map(text => ({ file, text })))
    }
    const visit = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) {
        const name = node.name.text
        if (name === 'statusMessage' || (name === 'reason' && file.endsWith('/feedback.ts')) || (name === 'problem' && file.endsWith('/check-icons.ts')) || (name === 'message' && file.endsWith('/interview/brand.ts'))) add(node.initializer)
        if (name === 'problems' && ts.isArrayLiteralExpression(node.initializer)) node.initializer.elements.forEach(add)
      }
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && (ERRORS.includes(node.expression.text) || (node.expression.text === 'Error' && PLAIN.includes(file)))) add(node.arguments?.[0])
      if (ts.isCallExpression(node)) {
        const called = node.expression.getText()
        if (called === 'super' && file.endsWith('/guide.ts')) add(node.arguments[0])
        if (called.endsWith('problems.push')) node.arguments.forEach(add)
        if (called === 'err' && file.endsWith('/interview/brand.ts')) add(node.arguments[1])
      }
      // checkLogo returns its first problem by itself.
      if (ts.isReturnStatement(node) && node.expression && ts.isArrayLiteralExpression(node.expression) && file.includes('/drawing/check-')) node.expression.elements.forEach(add)
      ts.forEachChild(node, visit)
    }
    visit(ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true))
  }
  return [...new Map(out.map(s => [s.text, s])).values()]
}
