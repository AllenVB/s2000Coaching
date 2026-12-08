import { jsPDF } from 'jspdf'

import { loadFonts, setCellsOf } from '@/lib/pdf/planPdf'
import { setTypeShort, supersetLabels, type PlanExercise, type TrainingPlan } from '@/types/training'

/**
 * A training plan as one landscape overview: every day a column (a day name on top, then HAREKET · SET · TKR), as many
 * columns side by side as read comfortably, on a dark page like the app. It is for hanging on a wall or keeping on a
 * phone; the details a table cannot hold (rest, notes) stay in the app. Loaded only when someone downloads.
 */

type Rgb = [number, number, number]

const BRAND = 'SÜLEYMAN EMRE ARLI'
const SITE = 's2000coaching.me'
const ORANGE: Rgb = [255, 107, 44]
const PAGE: Rgb = [12, 11, 10]
const CARD: Rgb = [24, 22, 21]
const LINE: Rgb = [46, 42, 40]
const WHITE: Rgb = [250, 244, 238]
const MUTED: Rgb = [150, 140, 133]
const FAINT: Rgb = [104, 96, 91]
const SET_BOX: Rgb = [58, 36, 26]

const PAGE_W = 297
const PAGE_H = 210
const MARGIN = 12
const GAP = 5
const FOOT = 12
const FIRST_TOP = 35
const NEXT_TOP = 18
const DAY_HEAD = 16
const COLUMN_HEAD = 7

/** One exercise as a line of the table. */
export interface TableRow {
  name: string
  /** A1, A2… when it is done back to back with its neighbour; empty otherwise. */
  tag: string
  sets: number
  /** The reps of each set, "15 · 8 · 6"; one figure when every set is the same. */
  reps: string
}

/** How many sets an exercise has: one per written set, or the older count. */
export function setCountOf(exercise: PlanExercise): number {
  return exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps.length : exercise.setCount
}

/** What the TKR column says: the reps once when every set is alike, otherwise each set's, with its kind where marked. */
export function repsText(exercise: PlanExercise): string {
  const cells = setCellsOf(exercise)
  if (cells.length === 1) return cells[0].reps
  return cells
    .map((cell) => {
      const kind = setTypeShort(cell.type)
      return kind ? `${cell.reps} (${kind})` : cell.reps
    })
    .join(' · ')
}

/** The lines of one day, in the plan's order. */
export function rowsOf(exercises: readonly PlanExercise[]): TableRow[] {
  const ordered = [...exercises].sort((a, b) => a.displayOrder - b.displayOrder)
  const tags = supersetLabels(ordered)
  return ordered.map((exercise) => ({
    name: exercise.exercise.name,
    tag: tags.get(exercise.id) ?? '',
    sets: setCountOf(exercise),
    reps: repsText(exercise),
  }))
}

/** How many day columns go side by side: three or four, so the names stay readable. */
export function columnsFor(days: number): number {
  if (days <= 3) return 3
  if (days === 4) return 4
  return days <= 6 ? 3 : 4
}

/** The part of a day's name worth printing under "1. GÜN": nothing when the name only repeats the number. */
export function dayTitle(name: string): string {
  const trimmed = name.trim()
  return /^(\d+\s*\.?\s*)?gün\s*\d*$/i.test(trimmed) ? '' : trimmed
}

function longDate(date: Date): string {
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

function caps(doc: jsPDF, text: string, x: number, y: number, size: number, color: Rgb, align: 'left' | 'right' | 'center' = 'left') {
  const spacing = 0.35
  const upper = text.toLocaleUpperCase('tr-TR')
  doc.setFont('Inter', 'bold').setFontSize(size).setTextColor(...color)
  const width = doc.getTextWidth(upper) + spacing * Math.max(0, upper.length - 1)
  const left = align === 'left' ? x : align === 'right' ? x - width : x - width / 2
  doc.text(upper, left, y, { charSpace: spacing })
}

export interface TrainingTableInput {
  /** Whose plan; null for a template. */
  memberName: string | null
  plan: TrainingPlan
}

/** The training plan as a landscape A4 PDF. */
export async function buildTrainingTablePdf(input: TrainingTableInput, today = new Date()): Promise<Blob> {
  const { plan } = input
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true })
  const [regular, bold] = await loadFonts()
  doc.addFileToVFS('Inter-Regular.ttf', regular)
  doc.addFileToVFS('Inter-Bold.ttf', bold)
  doc.addFont('Inter-Regular.ttf', 'Inter', 'normal')
  doc.addFont('Inter-Bold.ttf', 'Inter', 'bold')
  doc.setProperties({ title: `${input.memberName ?? 'Şablon'} · Antrenman programı`, author: BRAND, creator: SITE })

  const columns = columnsFor(days.length)
  const colW = (PAGE_W - 2 * MARGIN - GAP * (columns - 1)) / columns
  const setW = 9
  const repsW = Math.round(colW * 0.34)
  const nameW = colW - setW - repsW - 6
  const lineH = 3.5
  const size = 7.8

  const rowsPerDay = days.map((day) => rowsOf(day.exercises))
  const used = new Set<string>()
  doc.setFont('Inter', 'normal').setFontSize(size)

  const measure = (row: TableRow) => {
    const nameLines = (doc.splitTextToSize(row.name, nameW - (row.tag ? 7 : 0)) as string[]).slice(0, 3)
    doc.setFont('Inter', 'normal')
    const repLines = (doc.splitTextToSize(row.reps, repsW - 5) as string[]).slice(0, 4)
    return { nameLines, repLines, height: Math.max(nameLines.length, repLines.length, 1) * lineH + 4.4 }
  }

  const background = () => {
    doc.setFillColor(...PAGE).rect(0, 0, PAGE_W, PAGE_H, 'F')
  }

  background()
  const exerciseCount = rowsPerDay.reduce((total, rows) => total + rows.length, 0)
  const setCount = rowsPerDay.reduce((total, rows) => total + rows.reduce((sum, row) => sum + row.sets, 0), 0)

  // Title block.
  caps(doc, `${input.memberName ?? 'Program şablonu'}`, MARGIN, 17, 7.5, ORANGE)
  doc.setFont('Inter', 'bold').setFontSize(22).setTextColor(...WHITE)
  const lead = `${days.length} GÜNLÜK ANTRENMAN `
  doc.text(lead, MARGIN, 27)
  doc.setTextColor(...ORANGE).text('PROGRAMI', MARGIN + doc.getTextWidth(lead), 27)
  doc.setFont('Inter', 'normal').setFontSize(8.5).setTextColor(...MUTED)
  doc.text(`${plan.name} · ${days.length} gün · ${exerciseCount} hareket · ${setCount} set`, MARGIN, 33)
  caps(doc, BRAND, PAGE_W - MARGIN, 17, 7.5, ORANGE, 'right')
  doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...MUTED)
  doc.text(SITE, PAGE_W - MARGIN, 22, { align: 'right' })

  let y = FIRST_TOP
  for (let first = 0; first < days.length; first += columns) {
    const group = days.slice(first, first + columns)
    const measured = group.map((_day, offset) => rowsPerDay[first + offset].map(measure))
    const height = DAY_HEAD + COLUMN_HEAD + Math.max(...measured.map((rows) => rows.reduce((total, row) => total + row.height, 0)), 8) + 3
    if (y + height > PAGE_H - FOOT) {
      doc.addPage()
      background()
      y = NEXT_TOP
    }

    group.forEach((day, offset) => {
      const x = MARGIN + offset * (colW + GAP)
      doc.setFillColor(...CARD).setDrawColor(...LINE).setLineWidth(0.25).roundedRect(x, y, colW, height, 2.2, 2.2, 'FD')

      // Day head: the orange tag, then the name.
      const number = first + offset + 1
      const tag = `${number}. GÜN`
      doc.setFont('Inter', 'bold').setFontSize(7.5)
      const tagW = doc.getTextWidth(tag) + 0.35 * (tag.length - 1) + 7
      doc.setFillColor(...ORANGE).roundedRect(x + colW / 2 - tagW / 2, y + 3.2, tagW, 5.6, 1.4, 1.4, 'F')
      caps(doc, tag, x + colW / 2, y + 7.1, 7.5, [255, 255, 255], 'center')
      const title = dayTitle(day.name)
      if (title) {
        const fitted = (doc.splitTextToSize(title.toLocaleUpperCase('tr-TR'), colW - 8) as string[])[0]
        caps(doc, fitted, x + colW / 2, y + 13.2, 6.6, MUTED, 'center')
      }

      // Column heads.
      const headY = y + DAY_HEAD + 3.2
      caps(doc, 'Hareket', x + 3, headY, 5.8, FAINT)
      caps(doc, 'Set', x + 3 + nameW + 3 + setW / 2, headY, 5.8, FAINT, 'center')
      caps(doc, 'Tkr', x + colW - repsW + 2, headY, 5.8, FAINT)
      doc.setDrawColor(...LINE).setLineWidth(0.2).line(x + 2, headY + 1.8, x + colW - 2, headY + 1.8)

      let rowY = y + DAY_HEAD + COLUMN_HEAD + 1
      const rows = rowsPerDay[first + offset]
      if (rows.length === 0) {
        doc.setFont('Inter', 'normal').setFontSize(7.5).setTextColor(...FAINT).text('Hareket yok', x + 3, rowY + 5)
      }
      rows.forEach((row, index) => {
        const cell = measured[offset][index]
        if (index > 0) doc.setDrawColor(...LINE).setLineWidth(0.15).line(x + 2, rowY, x + colW - 2, rowY)
        const textY = rowY + 4.2
        let nameX = x + 3
        if (row.tag) {
          doc.setFont('Inter', 'bold').setFontSize(6.2)
          const tagBox = doc.getTextWidth(row.tag) + 2.2
          doc.setFillColor(...SET_BOX).roundedRect(nameX, textY - 3.1, tagBox, 4.2, 0.9, 0.9, 'F')
          doc.setTextColor(...ORANGE).text(row.tag, nameX + 1.1, textY - 0.1)
          nameX += tagBox + 1.4
        }
        doc.setFont('Inter', 'bold').setFontSize(size).setTextColor(...WHITE)
        cell.nameLines.forEach((line, lineIndex) => doc.text(line, nameX, textY + lineIndex * lineH))

        // The set count in a small orange-washed box.
        const boxX = x + 3 + nameW + 3
        doc.setFillColor(...SET_BOX).roundedRect(boxX, textY - 3.4, setW, 4.9, 1.2, 1.2, 'F')
        doc.setFont('Inter', 'bold').setFontSize(size).setTextColor(...ORANGE)
        doc.text(String(row.sets), boxX + setW / 2, textY + 0.1, { align: 'center' })

        doc.setFont('Inter', 'normal').setFontSize(size).setTextColor(...WHITE)
        cell.repLines.forEach((line, lineIndex) => doc.text(line, x + colW - repsW + 2, textY + lineIndex * lineH))
        rowY += cell.height
        for (const mark of row.tag ? [row.tag] : []) used.add(mark)
      })
    })
    y += height + 4
  }

  // Foot of every page: what the marks mean, the site and the page number.
  const pages = doc.getNumberOfPages()
  const legend = [
    used.size > 0 ? 'A1/A2: süper set, dinlenmeden arka arkaya' : '',
    'TKR: tekrar, setlerin sırasıyla',
    'Set türleri ve notlar uygulamada',
  ]
    .filter(Boolean)
    .join('   ·   ')
  for (let number = 1; number <= pages; number += 1) {
    doc.setPage(number)
    doc.setDrawColor(...LINE).setLineWidth(0.2).line(MARGIN, PAGE_H - 11, PAGE_W - MARGIN, PAGE_H - 11)
    doc.setFont('Inter', 'normal').setFontSize(6.8).setTextColor(...FAINT)
    doc.text(`${SITE}  ·  ${longDate(today)}   ·   ${legend}`, MARGIN, PAGE_H - 6.5)
    doc.setFont('Inter', 'bold').setTextColor(...MUTED)
    doc.text(`${number} / ${pages}`, PAGE_W - MARGIN, PAGE_H - 6.5, { align: 'right' })
  }
  return doc.output('blob')
}
