// The name of a language in the language of the screen, also for a code that came with an imported book.
export function useLanguageName() {
  const { locale } = useI18n()
  return (code: string) => {
    try {
      return new Intl.DisplayNames([locale.value], { type: 'language' }).of(code) ?? code
    } catch {
      return code
    }
  }
}
