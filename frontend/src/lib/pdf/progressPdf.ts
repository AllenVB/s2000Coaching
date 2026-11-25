import { drawCover, openDocument, stampPages } from '@/lib/pdf/planPdf'
import type { ProgressReport } from '@/lib/progressReport'

/** "1,5" — one decimal at most, Turkish comma. */
function num(value: number): string {
  return value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
}

function signed(value: number, unit: string): string {
  if (value === 0) return `0 ${unit}`
  return `${value > 0 ? '+' : '−'}${num(Math.abs(value))} ${unit}`
}

function day(iso: string, withYear = false): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) })
}

const scale = (value: number | null) => (value == null ? '—' : `${num(value)} / 5`)

/**
 * The month on paper: body measures, training, lift progress, the weekly check-ins and the daily mood, with room at
 * the end for the coach's note. Built in the browser like the plan PDF, from the same data the screens show.
 */
export async function buildProgressPdf(report: ProgressReport, today = new Date()): Promise<Blob> {
  const { doc, writer } = await openDocument(`${report.memberName} · Aylık ilerleme raporu`)
  const weight = report.measurements.find((m) => m.unit === 'kg')
  drawCover(writer, {
    kind: 'Aylık ilerleme raporu',
    title: report.memberName,
    subtitle: `${day(report.from)} – ${day(report.to, true)} · son 30 gün`,
    stats: [
      { value: String(report.workouts.days), label: 'Antrenman günü' },
      { value: String(report.workouts.sets), label: 'Set' },
      ...(weight ? [{ value: signed(weight.change, 'kg'), label: 'Kilo değişimi' }] : []),
      { value: String(report.checkIns.count), label: 'Haftalık takip' },
    ],
  })

  writer.heading('Vücut ölçüleri')
  if (report.measurements.length === 0) {
    writer.paragraph('Bu dönemde karşılaştırılacak iki ölçüm yok. Ayda en az iki kez ölçüm girmek değişimi görünür kılar.', 8.5)
  } else {
    writer.table(
      ['Ölçü', 'Başlangıç', 'Son', 'Değişim'],
      report.measurements.map((m) => [m.label, `${num(m.start)} ${m.unit}`, `${num(m.end)} ${m.unit}`, signed(m.change, m.unit)]),
    )
  }

  const w = report.workouts
  writer.heading('Antrenman')
  writer.table(
    ['', 'Bu dönem', 'Önceki 30 gün'],
    [
      ['Antrenman günü', String(w.days), String(w.previousDays)],
      ['Antrenman yapılan hafta', `${w.activeWeeks} / 4`, ''],
      ['Toplam set', String(w.sets), ''],
      ['Kaldırılan toplam ağırlık', `${w.volumeKg.toLocaleString('tr-TR')} kg`, ''],
    ],
  )

  if (report.lifts.length > 0) {
    writer.heading('Hareketlerde ilerleme', 'en az iki gün yapılanlar')
    writer.table(
      ['Hareket', 'İlk gün', 'En iyi', 'Fark', 'Gün'],
      report.lifts.map((lift) => [lift.exercise, `${num(lift.firstKg)} kg`, `${num(lift.bestKg)} kg`, signed(lift.bestKg - lift.firstKg, 'kg'), String(lift.sessions)]),
    )
  }

  const c = report.checkIns
  writer.heading('Haftalık takip', c.count > 0 ? `${c.count} hafta` : undefined)
  if (c.count === 0) {
    writer.paragraph('Bu dönemde haftalık takip girilmedi.', 8.5)
  } else {
    writer.table(
      ['Uyku', 'Stres', 'Enerji', 'Açlık', 'Beslenme uyumu'],
      [[scale(c.sleep), scale(c.stress), scale(c.energy), scale(c.hunger), c.adherence == null ? '—' : `%${num(c.adherence)}`]],
    )
  }

  const m = report.mood
  writer.heading('Günlük durum', m.answers > 0 ? `${m.answers} gün cevaplandı` : undefined)
  if (m.answers === 0) {
    writer.paragraph('Bu dönemde "Bugün nasılsın?" cevaplanmadı.', 8.5)
  } else {
    writer.table(['Enerji', 'Uyku', 'Motivasyon'], [[scale(m.energy), scale(m.sleep), scale(m.motivation)]])
  }

  // Room for the coach to write by hand, or to fill in before sending.
  writer.heading('Koçun notu')
  writer.ensure(40)
  doc.setDrawColor(226, 220, 214).setLineWidth(0.2)
  for (let line = 0; line < 5; line += 1) {
    const y = writer.y + 8 + line * 7.5
    doc.line(16, y, writer.right, y)
  }
  writer.y += 44

  stampPages(doc, report.memberName, today, 'Aylık rapor')
  return doc.output('blob')
}
