import { useSearchParams } from 'react-router-dom'

import { SectionTabs } from '@/components/ui/SectionTabs'

/**
 * The tabs inside one of the main pages ("Satış": Başvurular, Siparişler, İndirim kodları). The chosen one lives in the
 * address (?bolum=), so a reload, the back button or a link lands on the same tab; the first tab has no parameter.
 */
export function usePageSection<T extends string>(sections: readonly { value: T; label: string }[]): [T, (next: T) => void] {
  const [params, setParams] = useSearchParams()
  const current = sections.find((section) => section.value === params.get('bolum'))?.value ?? sections[0].value
  const choose = (next: T) => {
    const copy = new URLSearchParams(params)
    if (next === sections[0].value) copy.delete('bolum')
    else copy.set('bolum', next)
    setParams(copy, { replace: true })
  }
  return [current, choose]
}

export function PageSections<T extends string>({
  label,
  sections,
  value,
  onChange,
}: {
  label: string
  sections: readonly { value: T; label: string }[]
  value: T
  onChange: (next: T) => void
}) {
  return <SectionTabs label={label} tabs={[...sections]} value={value} onChange={onChange} />
}
