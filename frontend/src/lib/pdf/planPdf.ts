import { jsPDF } from 'jspdf'
import { autoTable, type CellInput, type RowInput } from 'jspdf-autotable'

import boldUrl from '@/lib/pdf/fonts/Inter-Bold.ttf?url'
import regularUrl from '@/lib/pdf/fonts/Inter-Regular.ttf?url'
import { INTENSITY_LABELS, weeklyMinutes, type CardioPlan } from '@/types/cardio'
import { DAY_TYPES, mealsOfDay, targetsOf, type Meal, type NutritionPlan } from '@/types/nutrition'
import { prescriptionOf, type TrainingPlan } from '@/types/training'

/**
 * The plans as a PDF, built in the browser: A4, light paper, one section per plan. Loaded only when someone downloads
 * (jsPDF and the font are kept out of the pages). The font is Inter cut down to Latin and Turkish letters; the PDF's
 * built-in fonts have no ğ, ş or ı.
 */
export interface PlanSet {
  training?: TrainingPlan | null
  nutrition?: NutritionPlan | null
  cardio?: CardioPlan | null
}

export interface PlanPdfInput extends PlanSet {
  /** Whose plans these are; null for a template. */
  memberName: string | null
}

const BRAND = 'SÜLEYMAN EMRE ARLI'
const SITE = 's2000coaching.me'
const ORANGE: [number, number, number] = [212, 68, 26]
const INK: [number, number, number] = [28, 24, 22]
const MUTED: [number, number, number] = [110, 102, 96]
const LINE: [number, number, number] = [226, 220, 214]
const MARGIN = 14
const TOP = 30

async function base64Of(url: string): Promise<string> {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  }
  return btoa(binary)
}

/** A4 with the Turkish-capable font loaded, and a writer at the top of the first page. Shared by every PDF here. */
export async function openDocument(title: string): Promise<{ doc: jsPDF; writer: Writer }> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const [regular, bold] = await Promise.all([base64Of(regularUrl), base64Of(boldUrl)])
  doc.addFileToVFS('Inter-Regular.ttf', regular)
  doc.addFileToVFS('Inter-Bold.ttf', bold)
  doc.addFont('Inter-Regular.ttf', 'Inter', 'normal')
  doc.addFont('Inter-Bold.ttf', 'Inter', 'bold')
  doc.setFont('Inter', 'normal')
  doc.setProperties({ title, author: BRAND, creator: SITE })
  return { doc, writer: new Writer(doc, doc.internal.pageSize.getHeight()) }
}

/** The brand, whose document it is and the date on top of every page; the site and page number below. */
export function stampPages(doc: jsPDF, who: string, today: Date) {
  const page = { width: doc.internal.pageSize.getWidth(), height: doc.internal.pageSize.getHeight() }
  const pages = doc.getNumberOfPages()
  const dated = today.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
  for (let number = 1; number <= pages; number += 1) {
    doc.setPage(number)
    doc.setFont('Inter', 'bold').setFontSize(9).setTextColor(...ORANGE)
    doc.text(BRAND, MARGIN, 14)
    doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...MUTED)
    doc.text('Doğal vücut geliştirme koçluğu', MARGIN, 18.5)
    doc.setFont('Inter', 'bold').setFontSize(9).setTextColor(...INK)
    doc.text(who, page.width - MARGIN, 14, { align: 'right' })
    doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...MUTED)
    doc.text(dated, page.width - MARGIN, 18.5, { align: 'right' })
    doc.setDrawColor(...ORANGE).setLineWidth(0.6).line(MARGIN, 22, page.width - MARGIN, 22)
    doc.setFontSize(7.5).setTextColor(...MUTED)
    doc.text(SITE, MARGIN, page.height - 8)
    doc.text(`Sayfa ${number} / ${pages}`, page.width - MARGIN, page.height - 8, { align: 'right' })
  }
}

export async function buildPlanPdf(input: PlanPdfInput, today = new Date()): Promise<Blob> {
  const { doc, writer } = await openDocument(titleOf(input))

  if (input.training) writeTraining(writer, input.training)
  if (input.nutrition) writeNutrition(writer, input.nutrition)
  if (input.cardio) writeCardio(writer, input.cardio)
  if (!input.training && !input.nutrition && !input.cardio) {
    writer.paragraph('Henüz atanmış bir plan yok.')
  }

  stampPages(doc, input.memberName ?? 'Şablon', today)
  return doc.output('blob')
}

/** "Ayşe Yılmaz · Antrenman, Beslenme" — the document's title. */
export function titleOf(input: PlanPdfInput): string {
  const kinds = [input.training && 'Antrenman', input.nutrition && 'Beslenme', input.cardio && 'Kardiyo'].filter(Boolean)
  return `${input.memberName ?? 'Şablon'} · ${kinds.join(', ') || 'Plan'}`
}

/** Keeps track of where the next thing goes, and starts a new page when it would not fit. */
export class Writer {
  y = TOP
  readonly doc: jsPDF
  private readonly pageHeight: number

  constructor(doc: jsPDF, pageHeight: number) {
    this.doc = doc
    this.pageHeight = pageHeight
  }

  ensure(height: number) {
    if (this.y + height > this.pageHeight - 16) {
      this.doc.addPage()
      this.y = TOP
    }
  }

  /** A plan's title, always at the top of a fresh page except the first. */
  section(kind: string, name: string) {
    if (this.y > TOP) {
      this.doc.addPage()
      this.y = TOP
    }
    this.doc.setFont('Inter', 'bold').setFontSize(8).setTextColor(...ORANGE)
    this.doc.text(kind.toLocaleUpperCase('tr-TR'), MARGIN, this.y + 2)
    this.doc.setFont('Inter', 'bold').setFontSize(16).setTextColor(...INK)
    const lines = this.doc.splitTextToSize(name, 180) as string[]
    this.doc.text(lines, MARGIN, this.y + 9)
    this.y += 9 + lines.length * 6.5
  }

  heading(text: string, aside?: string) {
    this.ensure(18)
    this.y += 3
    this.doc.setFillColor(...ORANGE).rect(MARGIN, this.y - 3.6, 1.2, 4.6, 'F')
    this.doc.setFont('Inter', 'bold').setFontSize(11).setTextColor(...INK)
    this.doc.text(text, MARGIN + 3.5, this.y)
    if (aside) {
      const width = this.doc.getTextWidth(text)
      this.doc.setFont('Inter', 'normal').setFontSize(8.5).setTextColor(...MUTED)
      this.doc.text(aside, MARGIN + 3.5 + width + 3, this.y)
    }
    this.y += 3
  }

  paragraph(text: string, size = 9) {
    this.doc.setFont('Inter', 'normal').setFontSize(size).setTextColor(...MUTED)
    const lines = this.doc.splitTextToSize(text, 182) as string[]
    this.ensure(lines.length * 4.4 + 2)
    this.doc.text(lines, MARGIN, this.y + 3)
    this.y += lines.length * 4.4 + 2
  }

  table(head: string[], body: RowInput[], widths: Record<number, number> = {}) {
    autoTable(this.doc, {
      startY: this.y + 1.5,
      head: [head],
      body,
      margin: { left: MARGIN, right: MARGIN, top: TOP },
      theme: 'grid',
      styles: { font: 'Inter', fontSize: 9, cellPadding: 2, textColor: INK, lineColor: LINE, lineWidth: 0.2, valign: 'middle' },
      headStyles: { font: 'Inter', fontStyle: 'bold', fillColor: [250, 240, 233], textColor: ORANGE, fontSize: 8 },
      alternateRowStyles: { fillColor: [252, 250, 248] },
      columnStyles: Object.fromEntries(Object.entries(widths).map(([column, width]) => [column, { cellWidth: width }])),
      rowPageBreak: 'avoid',
    })
    this.y = (this.doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5
  }
}

function writeTraining(writer: Writer, plan: TrainingPlan) {
  writer.section('Antrenman programı', plan.name)
  if (plan.note) writer.paragraph(plan.note)
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  for (const day of days) {
    const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)
    writer.heading(day.name, `${exercises.length} hareket`)
    if (day.note) writer.paragraph(day.note, 8.5)
    if (exercises.length === 0) {
      writer.paragraph('Bu güne hareket eklenmedi.', 8.5)
      continue
    }
    writer.table(
      ['#', 'Hareket', 'Set × tekrar', 'Kilo', 'Dinlenme', 'Not'],
      exercises.map((exercise, index) => {
        const [sets] = prescriptionOf({ ...exercise, targetWeightKg: null, restSeconds: null }).split(' · ')
        return [
          String(index + 1),
          { content: exercise.exercise.name, styles: { fontStyle: 'bold' } },
          sets,
          exercise.targetWeightKg != null ? `${String(exercise.targetWeightKg).replace('.', ',')} kg` : '',
          exercise.restSeconds != null ? `${exercise.restSeconds} sn` : '',
          exercise.note ?? '',
        ]
      }),
      { 0: 8, 1: 50, 2: 30, 3: 18, 4: 20 },
    )
  }
}

function writeNutrition(writer: Writer, plan: NutritionPlan) {
  writer.section('Beslenme programı', plan.name)
  if (plan.note) writer.paragraph(plan.note)
  if (plan.waterLiters != null) writer.paragraph(`Su: günde ${String(plan.waterLiters).replace('.', ',')} litre`)
  for (const { value: dayType, label } of DAY_TYPES) {
    const blocks = mealsOfDay(plan, dayType).sort((a, b) => a.displayOrder - b.displayOrder)
    if (blocks.length === 0) continue
    const targets = targetsOf(plan, dayType)
    const goal = [
      targets.calories != null ? `${targets.calories} kcal` : null,
      targets.proteinG != null ? `P ${targets.proteinG} g` : null,
      targets.carbsG != null ? `K ${targets.carbsG} g` : null,
      targets.fatG != null ? `Y ${targets.fatG} g` : null,
    ].filter(Boolean)
    writer.heading(label, goal.length > 0 ? `Hedef: ${goal.join(' · ')}` : undefined)
    const meals = blocks.filter((block) => block.kind === 'MEAL')
    const supplements = blocks.filter((block) => block.kind === 'SUPPLEMENT')
    if (meals.length > 0) writer.table(['Öğün', 'Besin', 'Miktar', 'Not'], rowsOf(meals), { 0: 38, 1: 70, 2: 34 })
    if (supplements.length > 0) writer.table(['Supplement', 'Ürün', 'Miktar', 'Not'], rowsOf(supplements), { 0: 38, 1: 70, 2: 34 })
  }
}

/** One row per food; the block's name spans its rows, so a meal reads as one group. */
function rowsOf(blocks: Meal[]): RowInput[] {
  return blocks.flatMap((block) => {
    const items = [...block.items].sort((a, b) => a.displayOrder - b.displayOrder)
    const name = block.timeHint ? `${block.name}\n${block.timeHint}` : block.name
    if (items.length === 0) {
      return [[{ content: name, styles: { fontStyle: 'bold' } }, '—', '', block.note ?? ''] satisfies CellInput[]]
    }
    return items.map((item, index): CellInput[] => {
      const cells: CellInput[] = [item.name, item.amount ?? '', item.note ?? '']
      return index === 0 ? [{ content: name, rowSpan: items.length, styles: { fontStyle: 'bold', valign: 'top' } }, ...cells] : cells
    })
  })
}

function writeCardio(writer: Writer, plan: CardioPlan) {
  writer.section('Kardiyo planı', plan.name)
  if (plan.note) writer.paragraph(plan.note)
  const minutes = weeklyMinutes(plan)
  writer.heading('Seanslar', minutes > 0 ? `Toplam ${minutes} dk` : undefined)
  if (plan.sessions.length === 0) {
    writer.paragraph('Bu plana seans eklenmedi.', 8.5)
    return
  }
  writer.table(
    ['Gün', 'Aktivite', 'Süre', 'Yoğunluk', 'Hedef', 'Not'],
    plan.sessions.map((session) => [
      session.dayLabel ?? '',
      { content: session.activity, styles: { fontStyle: 'bold' } },
      session.durationMinutes ? `${session.durationMinutes} dk` : '',
      session.intensity ? INTENSITY_LABELS[session.intensity] : '',
      session.target ?? '',
      session.note ?? '',
    ]),
    { 0: 28, 1: 36, 2: 16, 3: 20, 4: 36 },
  )
}
