import { useState } from 'react'

import { CalculatorFrame, ResultCard } from '@/components/calculators/CalculatorFrame'
import { Field, inputClasses } from '@/components/ui/FormField'
import { BODY_LIMITS, PROTEIN_GOALS, proteinRange } from '@/lib/calculators'
import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'
import { formatAmount } from '@/lib/weeklyNutrition'
import { parseFigure } from '@/types/monthlyRecord'

const TITLE = 'Günlük Protein İhtiyacı Hesaplayıcı'

export function ProteinPage() {
  usePageMeta({
    title: `${TITLE} — ${BRAND_NAME}`,
    description:
      'Kilona ve amacına göre günde kaç gram protein almanın makul olduğunu hesapla: kas kazanımı, yağ yakımı, dayanıklılık, genel sağlık. Ücretsiz, veri saklamaz.',
    path: '/hesaplayicilar/protein',
  })
  const [weight, setWeight] = useState('')
  const [goalValue, setGoalValue] = useState('muscle')
  const parsed = parseFigure(weight)
  const weightValue = typeof parsed === 'number' && parsed >= BODY_LIMITS.weight.min && parsed <= BODY_LIMITS.weight.max ? parsed : null
  const goal = PROTEIN_GOALS.find((entry) => entry.value === goalValue) ?? PROTEIN_GOALS[2]
  const range = weightValue === null ? null : proteinRange(weightValue, goal)

  return (
    <CalculatorFrame
      title={TITLE}
      current="/hesaplayicilar/protein"
      intro="Vücut ağırlığını ve amacını seç; günde kaç gram protein almanın makul olduğunu aralık olarak göster. Tek bir sihirli sayı yok, aralığın içinde kendi iştahına ve programına göre seçersin."
      explanation={
        <>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Rakamlar nereden geliyor?</h2>
          <p>
            Sağlıklı bir yetişkin için önerilen günlük protein alımı vücut ağırlığının kilogramı başına 0,8 gramdır. Düzenli antrenman
            yapanlarda ihtiyaç artar: Uluslararası Spor Beslenmesi Derneği (ISSN) egzersiz yapan çoğu kişi için günde 1,4–2,0 g/kg
            aralığını güvenli ve yeterli bulur. Kuvvet ve güç sporcuları için yayımlanan aralık 1,6–2,0, dayanıklılık sporcuları için
            1,0–1,6 g/kg&apos;dır. Kalori açığında (yağ yakarken) kası korumak için daha yüksek alım gerekebilir; ISSN bunun 2,3–3,1 g/kg&apos;a
            kadar çıkabileceğini belirtir.
          </p>
          <p className="mt-3">
            Burada gösterilen &quot;yağ yakarken&quot; aralığı, genel aralığın üst sınırından (2,0) ISSN&apos;nin kalori açığı aralığının
            alt sınırına (2,3) kadardır; çok zayıf ve ileri düzey biriysen daha fazlası gerekebilir. Bunlar nüfus ortalamalarıdır, sana özel
            ayar için ölçümlerini ve ilerlemeni izlemek gerekir.
          </p>
          <p className="mt-3">
            Protein ihtiyacını tek öğüne sığdırmak gerekmez; gün içine yaymak kolay olur. Böbrek hastalığın varsa ya da düzenli ilaç
            kullanıyorsan, yüksek proteinli beslenmeye başlamadan önce doktoruna danış.
          </p>
        </>
      }
    >
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-text-primary">Bilgilerin</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Kilo (kg)"
            error={weight.trim() !== '' && weightValue === null ? `${BODY_LIMITS.weight.min} ile ${BODY_LIMITS.weight.max} arasında olmalı` : undefined}
          >
            <input value={weight} onChange={(event) => setWeight(event.target.value)} type="text" inputMode="decimal" autoComplete="off" placeholder="örn. 78,5" className={inputClasses} />
          </Field>
          <Field label="Amacın">
            <select value={goalValue} onChange={(event) => setGoalValue(event.target.value)} className={inputClasses}>
              {PROTEIN_GOALS.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {range ? (
          <div className="mt-5">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultCard label="Günlük protein" value={`${formatAmount(range.lowG)} – ${formatAmount(range.highG)} g`} highlight />
              <ResultCard label="Kilo başına" value={`${String(goal.low).replace('.', ',')} – ${String(goal.high).replace('.', ',')} g/kg`} />
              <ResultCard label="3 öğüne bölünce" value={`${formatAmount(Math.round(range.lowG / 3))} – ${formatAmount(Math.round(range.highG / 3))} g`} />
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-text-secondary">{goal.note}</p>
          </div>
        ) : (
          <p className="mt-4 text-xs text-text-muted">Sonucu görmek için kilonu gir.</p>
        )}
      </section>
    </CalculatorFrame>
  )
}
