// What a topic still needs, in words: the gaps by name, and what was put aside.
export function useGaps() {
  const { t } = useI18n()
  const names = (ids: string[]) => ids.map(id => t(`needs.${id}`)).join(', ')
  const gapsOf = (p: { open: string[], skipped: string[] }) => [
    ...(p.open.length ? [t('gaps.open', { needs: names(p.open) })] : []),
    ...(p.skipped.length ? [t('gaps.skipped', { needs: names(p.skipped) })] : [])
  ].join(' ') || t('gaps.none')
  return { gapsOf }
}
