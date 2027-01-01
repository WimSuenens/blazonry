// French puts a space before ? ! : ; and inside « ». It must not break, or the mark stands alone on the next line. English
// and Dutch never write that space, so the text says for itself whether this applies. Only for showing: the brand book
// keeps the ordinary space, so that texts stay equal when they are compared.
const FIXED = '\u00A0'
export const typeset = (text: string) => text.replace(/(?<=\S) (?=(?:[?!:;]+|»)(?:[\s.,)”"]|$))/g, FIXED).replace(/« (?=\S)/g, `«${FIXED}`)
