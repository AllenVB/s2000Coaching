import { useState } from 'react'

import { CalculatorFrame, ResultCard } from '@/components/calculators/CalculatorFrame'
import { Field, inputClasses } from '@/components/ui/FormField'
import { ONE_REP_MAX_LIMITS, PERCENT_TABLE, oneRepMax } from '@/lib/calculators'
import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'
import { formatAmount } from '@/lib/weeklyNutrition'
import { parseFigure } from '@/types/monthlyRecord'

const TITLE = 'Tek Tekrar Maksimum (1RM) Hesaplayıcı'

function readInRange(text: string, min: number, max: number): number | null | 'invalid' {
  const parsed = parseFigure(text)
  if (parsed === null || parsed === 'invalid') {
    return parsed
  }
  return parsed >= min && parsed <= max ? parsed : 'invalid'
}

/** Rounds to the nearest 0.5 kg, the smallest step most plates allow. */
const toHalfKg = (value: number) => Math.round(value * 2) / 2

export function OneRepMaxPage() {
  usePageMeta({
    title: `${TITLE} — ${BRAND_NAME}`,
    description:
      'Kaldırdığın ağırlık ve tekrar sayısından tek tekrar maksimumunu (1RM) hesapla; yüzdelere göre çalışma ağırlıklarını gör. Ücretsiz, veri saklamaz.',
    path: '/hesaplayicilar/1rm',
  })
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const weightValue = readInRange(weight, ONE_REP_MAX_LIMITS.weight.min, ONE_REP_MAX_LIMITS.weight.max)
  const repsValue = readInRange(reps, ONE_REP_MAX_LIMITS.reps.min, ONE_REP_MAX_LIMITS.reps.max)
  const ready = typeof weightValue === 'number' && typeof repsValue === 'number' && Number.isInteger(repsValue)
  const result = ready ? oneRepMax(weightValue, repsValue) : null

  return (
    <CalculatorFrame
      title={TITLE}
      current="/hesaplayicilar/1rm"
      intro="Bir hareketi kaç kilo ile kaç tekrar yaptığını yaz; tek tekrarla kaldırabileceğin en ağır ağırlığı tahmin edelim. Maksimumu zorlamadan program ağırlıklarını belirlemek için kullanılır."
      explanation={
        <>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">1RM nasıl hesaplanır?</h2>
          <p>
            Tek tekrar maksimum (1RM), bir hareketi doğru formla bir kez kaldırabildiğin en ağır ağırlıktır. Her antrenmanda
            gerçekten denemek yorucu ve sakatlık riski taşıdığı için, daha hafif bir ağırlıkla yaptığın tekrar sayısından tahmin
            edilir. Burada üç yaygın formülün ortalaması alınır: Epley (ağırlık × (1 + tekrar/30)), Brzycki (ağırlık × 36 / (37 −
            tekrar)) ve Lombardi (ağırlık × tekrar<sup>0,10</sup>).
          </p>
          <p className="mt-3">
            Formüller yaklaşık on tekrara kadar birbirine yakın sonuç verir; tekrar sayısı arttıkça birbirinden ayrılır ve
            dayanıklılık etkisi güce karışır. Bu yüzden en çok 12 tekrar kabul edilir; en sağlıklı tahmin 3–8 tekrarlık, sonuna
            kadar zorlanmış bir setten gelir. Sonuç bir tahmindir: gün, uyku, hareket ve form sonucu değiştirir.
          </p>
          <p className="mt-3">
            Çalışma ağırlığı, 1RM&apos;in bir yüzdesi olarak seçilir. Yüzdeler ile tipik tekrar aralıkları yukarıdaki tabloda; her
            kişinin ve hareketin tekrar kapasitesi farklıdır, tabloyu başlangıç olarak al, hissine göre ayarla.
          </p>
        </>
      }
    >
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-text-primary">Setin</h2>
        <div className="grid grid-cols-2 gap-4">
          <Field
            label="Ağırlık (kg)"
            error={weightValue === 'invalid' && weight.trim() !== '' ? `${ONE_REP_MAX_LIMITS.weight.min} ile ${ONE_REP_MAX_LIMITS.weight.max} arasında olmalı` : undefined}
          >
            <input value={weight} onChange={(event) => setWeight(event.target.value)} type="text" inputMode="decimal" autoComplete="off" placeholder="örn. 80" className={inputClasses} />
          </Field>
          <Field
            label="Tekrar"
            error={
              (repsValue === 'invalid' || (typeof repsValue === 'number' && !Number.isInteger(repsValue))) && reps.trim() !== ''
                ? `${ONE_REP_MAX_LIMITS.reps.min} ile ${ONE_REP_MAX_LIMITS.reps.max} arasında tam sayı olmalı`
                : undefined
            }
          >
            <input value={reps} onChange={(event) => setReps(event.target.value)} type="text" inputMode="numeric" autoComplete="off" placeholder="örn. 5" className={inputClasses} />
          </Field>
        </div>

        {result ? (
          <div className="mt-5">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultCard label="Tahmini 1RM" value={`${formatAmount(toHalfKg(result.estimate))} kg`} highlight />
              <ResultCard label="Epley" value={`${formatAmount(toHalfKg(result.epley))} kg`} />
              <ResultCard label="Brzycki" value={`${formatAmount(toHalfKg(result.brzycki))} kg`} />
            </dl>
            {typeof repsValue === 'number' && repsValue > 10 ? (
              <p className="mt-3 text-xs leading-relaxed text-text-secondary">
                10 tekrarın üstünde formüller birbirinden ayrılır; daha ağır ve daha az tekrarlı bir setle denemek daha güvenilir bir
                sonuç verir.
              </p>
            ) : null}

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[320px] border-collapse text-sm">
                <caption className="mb-2 text-left text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Yüzdelere göre çalışma ağırlığı
                </caption>
                <thead>
                  <tr className="border-b border-border text-xs font-semibold uppercase tracking-wider text-text-muted">
                    <th className="py-2 text-left">1RM yüzdesi</th>
                    <th className="py-2 text-right">Ağırlık</th>
                    <th className="py-2 text-right">Tipik tekrar</th>
                  </tr>
                </thead>
                <tbody>
                  {PERCENT_TABLE.map((row) => (
                    <tr key={row.percent} className="border-b border-border/60">
                      <td className="py-2 text-text-primary">%{row.percent}</td>
                      <td className="py-2 text-right font-semibold text-text-primary">{formatAmount(toHalfKg((result.estimate * row.percent) / 100))} kg</td>
                      <td className="py-2 text-right text-text-secondary">{row.reps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs text-text-muted">Sonucu görmek için ağırlığı ve tekrar sayısını gir.</p>
        )}
      </section>
    </CalculatorFrame>
  )
}
