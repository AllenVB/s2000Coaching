import { jsPDF } from 'jspdf'

import { exerciseNotes, loadFonts, restText } from '@/lib/pdf/planPdf'
import { setTypeShort, supersetLabels, type PlanExercise, type TrainingPlan } from '@/types/training'

/**
 * A training plan as a dark portrait PDF made to be read on a phone, scrolling down: every day a full-width card, every
 * exercise a line with its name and set count on the left and one box per set on the right (the set's number above, its
 * reps big). Rest, notes and weights stay in the app. Loaded only when someone downloads.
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
const CHIP: Rgb = [38, 35, 33]

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 12
const FOOT = 16
const FIRST_TOP = 44
const NEXT_TOP = 14
const DAY_HEAD = 15
const CARD_GAP = 6
const NAME_W = 64
const CHIP_W = 16
const CHIP_H = 11.5
const CHIP_GAP = 1.8
const DETAIL_W = PAGE_W - 2 * MARGIN - 5 - NAME_W - 4 - 4
const DETAIL_LABEL_W = 18

/** One set as a box: what it says above the reps ("1. SET", or its kind) and the reps. */
export interface SetChip {
  label: string
  reps: string
  /** True for a marked kind (warm-up, drop…); drawn in orange. */
  marked: boolean
}

/** One exercise as a line of the PDF. */
export interface TableRow {
  name: string
  /** A1, A2… when it is done back to back with its neighbour; empty otherwise. */
  tag: string
  sets: number
  chips: SetChip[]
  /** Labelled lines for the right side under the boxes: rest, target weight, weight %, drops, clusters, the coach's note. */
  details: { label: string; text: string }[]
}

/** How many sets an exercise has: one per written set, or the older count. */
export function setCountOf(exercise: PlanExercise): number {
  return exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps.length : exercise.setCount
}

/** One box per set, in order; an exercise written the older way (a count and one reps) repeats that reps. */
export function chipsOf(exercise: PlanExercise): SetChip[] {
  const perSet = exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps : Array.from({ length: exercise.setCount }, () => exercise.reps)
  return perSet.map((reps, index) => {
    const kind = setTypeShort(exercise.setTypes?.[index])
    return { label: kind ? kind.toLocaleUpperCase('tr-TR') : `${index + 1}. SET`, reps, marked: kind !== '' }
  })
}

/** What goes under an exercise's set boxes. */
export function detailsOf(exercise: PlanExercise): { label: string; text: string }[] {
  const lines: { label: string; text: string }[] = []
  if (exercise.restSeconds != null && exercise.restSeconds > 0) lines.push({ label: 'Dinlenme', text: restText(exercise.restSeconds) })
  if (exercise.targetWeightKg != null && exercise.targetWeightKg > 0) lines.push({ label: 'Hedef', text: `${exercise.targetWeightKg} kg` })
  const percents = exercise.setWeightPercents ?? []
  if (percents.some((percent) => percent != null)) {
    lines.push({ label: 'Ağırlık', text: percents.map((percent) => (percent != null ? `%${percent}` : '–')).join(' · ') })
  }
  for (const note of exerciseNotes(exercise)) lines.push({ label: note.label, text: note.text })
  return lines
}

/** The lines of one day, in the plan's order. */
export function rowsOf(exercises: readonly PlanExercise[]): TableRow[] {
  const ordered = [...exercises].sort((a, b) => a.displayOrder - b.displayOrder)
  const tags = supersetLabels(ordered)
  return ordered.map((exercise) => ({
    name: exercise.exercise.name,
    tag: tags.get(exercise.id) ?? '',
    sets: setCountOf(exercise),
    chips: chipsOf(exercise),
    details: detailsOf(exercise),
  }))
}

/** The part of a day's name worth printing next to "1. GÜN": nothing when the name only repeats the number. */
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

/** The training plan as a portrait A4 PDF, days one under another. */
export async function buildTrainingTablePdf(input: TrainingTableInput, today = new Date()): Promise<Blob> {
  const { plan } = input
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  const [regular, bold] = await loadFonts()
  doc.addFileToVFS('Inter-Regular.ttf', regular)
  doc.addFileToVFS('Inter-Bold.ttf', bold)
  doc.addFont('Inter-Regular.ttf', 'Inter', 'normal')
  doc.addFont('Inter-Bold.ttf', 'Inter', 'bold')
  doc.setProperties({ title: `${input.memberName ?? 'Şablon'} · Antrenman programı`, author: BRAND, creator: SITE })

  const cardW = PAGE_W - 2 * MARGIN
  const chipsX = MARGIN + 5 + NAME_W + 4
  const perLine = Math.max(1, Math.floor((MARGIN + cardW - 4 - chipsX + CHIP_GAP) / (CHIP_W + CHIP_GAP)))
  const rowsPerDay = days.map((day) => rowsOf(day.exercises))
  const used = new Set<string>()

  const measure = (row: TableRow) => {
    doc.setFont('Inter', 'bold').setFontSize(10)
    const nameLines = (doc.splitTextToSize(row.name, NAME_W - (row.tag ? 8 : 0)) as string[]).slice(0, 3)
    const chipLines = Math.max(1, Math.ceil(row.chips.length / perLine))
    const left = nameLines.length * 4.8 + 5
    doc.setFont('Inter', 'normal').setFontSize(7.6)
    const details = row.details.map((detail) => ({ ...detail, lines: doc.splitTextToSize(detail.text, DETAIL_W - DETAIL_LABEL_W) as string[] }))
    const detailHeight = details.reduce((total, detail) => total + detail.lines.length * 3.7 + 0.8, 0)
    const right = chipLines * (CHIP_H + CHIP_GAP) - CHIP_GAP + (detailHeight > 0 ? detailHeight + 1.2 : 0)
    return { nameLines, details, chipsHeight: chipLines * (CHIP_H + CHIP_GAP) - CHIP_GAP, height: Math.max(left, right) + 6 }
  }

  const background = () => {
    doc.setFillColor(...PAGE).rect(0, 0, PAGE_W, PAGE_H, 'F')
  }

  background()
  const exerciseCount = rowsPerDay.reduce((total, rows) => total + rows.length, 0)
  const setCount = rowsPerDay.reduce((total, rows) => total + rows.reduce((sum, row) => sum + row.sets, 0), 0)

  // Title block.
  caps(doc, input.memberName ?? 'Program şablonu', MARGIN, 18, 8, ORANGE)
  doc.setFont('Inter', 'bold').setFontSize(20).setTextColor(...WHITE)
  const lead = `${days.length} GÜNLÜK ANTRENMAN `
  doc.text(lead, MARGIN, 28)
  doc.setTextColor(...ORANGE).text('PROGRAMI', MARGIN + doc.getTextWidth(lead), 28)
  doc.setFont('Inter', 'normal').setFontSize(9).setTextColor(...MUTED)
  doc.text(`${plan.name} · ${days.length} gün · ${exerciseCount} hareket · ${setCount} set`, MARGIN, 35)
  caps(doc, BRAND, PAGE_W - MARGIN, 18, 7.5, ORANGE, 'right')
  doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...MUTED)
  doc.text(SITE, PAGE_W - MARGIN, 23, { align: 'right' })

  let y = FIRST_TOP
  const limit = PAGE_H - FOOT

  days.forEach((day, dayIndex) => {
    const rows = rowsPerDay[dayIndex]
    const measured = rows.map(measure)
    const dayTitleText = dayTitle(day.name)

    // A day is a card; when it does not fit under the previous one it starts a new page, and a day longer than a page
    // continues on the next with "devam" in its head.
    let next = 0
    let continued = false
    const wholeHeight = DAY_HEAD + 3 + measured.reduce((total, cell) => total + cell.height, 0)
    if (y + wholeHeight > limit && wholeHeight <= limit - NEXT_TOP && y > NEXT_TOP) {
      doc.addPage()
      background()
      y = NEXT_TOP
    }
    do {
      const firstHeight = measured[next]?.height ?? 10
      if (y + DAY_HEAD + firstHeight + 3 > limit) {
        doc.addPage()
        background()
        y = NEXT_TOP
      }
      let end = next
      let spent = DAY_HEAD + 3
      while (end < rows.length && y + spent + measured[end].height <= limit) {
        spent += measured[end].height
        end += 1
      }
      if (rows.length === 0) spent += 10
      doc.setFillColor(...CARD).setDrawColor(...LINE).setLineWidth(0.25).roundedRect(MARGIN, y, cardW, spent, 2.6, 2.6, 'FD')

      // Day head: the orange tag, then the name.
      const tag = `${dayIndex + 1}. GÜN`
      doc.setFont('Inter', 'bold').setFontSize(8)
      const tagW = doc.getTextWidth(tag) + 0.35 * (tag.length - 1) + 8
      doc.setFillColor(...ORANGE).roundedRect(MARGIN + 4, y + 3.8, tagW, 6.4, 1.6, 1.6, 'F')
      caps(doc, tag, MARGIN + 4 + tagW / 2, y + 8.2, 8, [255, 255, 255], 'center')
      const title = [dayTitleText, continued ? 'devam' : ''].filter(Boolean).join(' · ')
      if (title) {
        const fitted = (doc.splitTextToSize(title.toLocaleUpperCase('tr-TR'), cardW - tagW - 14) as string[])[0]
        caps(doc, fitted, MARGIN + 4 + tagW + 4, y + 8.2, 8, MUTED)
      }
      doc.setDrawColor(...LINE).setLineWidth(0.2).line(MARGIN + 3, y + DAY_HEAD - 1.5, MARGIN + cardW - 3, y + DAY_HEAD - 1.5)

      let rowY = y + DAY_HEAD
      if (rows.length === 0) doc.setFont('Inter', 'normal').setFontSize(8.5).setTextColor(...FAINT).text('Hareket yok', MARGIN + 5, rowY + 6)
      for (let index = next; index < end; index += 1) {
        const row = rows[index]
        const cell = measured[index]
        if (index > next) doc.setDrawColor(...LINE).setLineWidth(0.15).line(MARGIN + 3, rowY, MARGIN + cardW - 3, rowY)
        const textY = rowY + 7.2
        let nameX = MARGIN + 5
        if (row.tag) {
          doc.setFont('Inter', 'bold').setFontSize(6.6)
          const tagBox = doc.getTextWidth(row.tag) + 2.4
          doc.setFillColor(...SET_BOX).roundedRect(nameX, textY - 3.4, tagBox, 4.6, 1, 1, 'F')
          doc.setTextColor(...ORANGE).text(row.tag, nameX + 1.2, textY - 0.1)
          nameX += tagBox + 1.6
          used.add(row.tag)
        }
        doc.setFont('Inter', 'bold').setFontSize(10).setTextColor(...WHITE)
        cell.nameLines.forEach((line, lineIndex) => doc.text(line, nameX, textY + lineIndex * 4.8))
        doc.setFont('Inter', 'bold').setFontSize(7.6).setTextColor(...ORANGE)
        doc.text(`${row.sets} SET`, MARGIN + 5, textY + cell.nameLines.length * 4.8 - 0.4)

        // One box per set: its number (or kind) above, the reps big.
        row.chips.forEach((chip, chipIndex) => {
          const cx = chipsX + (chipIndex % perLine) * (CHIP_W + CHIP_GAP)
          const cy = rowY + 3 + Math.floor(chipIndex / perLine) * (CHIP_H + CHIP_GAP)
          doc.setFillColor(...(chip.marked ? SET_BOX : CHIP)).roundedRect(cx, cy, CHIP_W, CHIP_H, 1.6, 1.6, 'F')
          doc.setFont('Inter', 'bold').setFontSize(6).setTextColor(...(chip.marked ? ORANGE : FAINT))
          doc.text(chip.label, cx + CHIP_W / 2, cy + 3.7, { align: 'center' })
          doc.setFont('Inter', 'bold').setFontSize(11).setTextColor(...WHITE)
          doc.text((doc.splitTextToSize(chip.reps, CHIP_W - 2) as string[])[0], cx + CHIP_W / 2, cy + 8.9, { align: 'center' })
        })

        // Under the boxes: the lines that explain them, each with its label.
        let detailY = rowY + 3 + cell.chipsHeight + 4.6
        for (const detail of cell.details) {
          doc.setFont('Inter', 'bold').setFontSize(6).setTextColor(...ORANGE)
          doc.text(detail.label.toLocaleUpperCase('tr-TR'), chipsX, detailY, { charSpace: 0.2 })
          doc.setFont('Inter', 'normal').setFontSize(7.6).setTextColor(...MUTED)
          detail.lines.forEach((line, lineIndex) => doc.text(line, chipsX + DETAIL_LABEL_W, detailY + lineIndex * 3.7))
          detailY += detail.lines.length * 3.7 + 0.8
        }
        rowY += cell.height
      }
      y += spent + CARD_GAP
      next = end
      continued = true
    } while (next < rows.length)
  })

  // Foot of every page: what the marks mean, the site and the page number.
  const pages = doc.getNumberOfPages()
  const legend = [used.size > 0 ? 'A1/A2: süper set, dinlenmeden arka arkaya' : '', 'Kutular: setlerin tekrarı'].filter(Boolean).join('  ·  ')
  for (let number = 1; number <= pages; number += 1) {
    doc.setPage(number)
    doc.setDrawColor(...LINE).setLineWidth(0.2).line(MARGIN, PAGE_H - 13, PAGE_W - MARGIN, PAGE_H - 13)
    doc.setFont('Inter', 'normal').setFontSize(6.6).setTextColor(...FAINT)
    doc.text(`${SITE}  ·  ${longDate(today)}`, MARGIN, PAGE_H - 8.5)
    doc.text(legend, MARGIN, PAGE_H - 5)
    doc.setFont('Inter', 'bold').setFontSize(7).setTextColor(...MUTED)
    doc.text(`${number} / ${pages}`, PAGE_W - MARGIN, PAGE_H - 8.5, { align: 'right' })
  }
  return doc.output('blob')
}
