import { jsPDF } from 'jspdf'
import { autoTable, type RowInput } from 'jspdf-autotable'

import boldUrl from '@/lib/pdf/fonts/Inter-Bold.ttf?url'
import regularUrl from '@/lib/pdf/fonts/Inter-Regular.ttf?url'
import { INTENSITY_LABELS, weeklyMinutes, type CardioIntensity, type CardioPlan, type CardioSession } from '@/types/cardio'
import { DAY_TYPES, mealCalories, mealsOfDay, targetsOf, type Meal, type NutritionPlan } from '@/types/nutrition'
import {
  SET_TYPES,
  clusterText,
  dropText,
  setTypeName,
  setTypeShort,
  supersetLabels,
  type PlanExercise,
  type SetType,
  type TrainingPlan,
} from '@/types/training'

/**
 * The plans as a PDF, built in the browser: A4, light paper, a dark cover band on the first page and one section per
 * plan. Loaded only when someone downloads (jsPDF and the font are kept out of the pages). The font is Inter cut down
 * to Latin and Turkish letters; the PDF's built-in fonts have no ğ, ş or ı.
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

type Rgb = [number, number, number]

const BRAND = 'SÜLEYMAN EMRE ARLI'
const SITE = 's2000coaching.me'
const ORANGE: Rgb = [222, 84, 36]
const INK: Rgb = [24, 22, 21]
const MUTED: Rgb = [124, 117, 112]
const FAINT: Rgb = [168, 161, 156]
const LINE: Rgb = [232, 227, 222]
const CHIP: Rgb = [245, 242, 239]
const NIGHT: Rgb = [21, 19, 18]
/** The warm paper of framed panels (card heads, figure boxes, notes). */
const PAPER: Rgb = [249, 247, 244]
/** A second accent beside the brand orange: supplements, calm figures. */
const TEAL: Rgb = [13, 118, 108]
const MARGIN = 16
const TOP = 26
const BOTTOM = 22
const COVER_HEIGHT = 74

async function base64Of(url: string): Promise<string> {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  }
  return btoa(binary)
}

let fonts: Promise<[string, string]> | null = null

/**
 * The two cuts of the font, fetched once per visit. Building a PDF then takes a fraction of a second, which matters on
 * an iPhone: the share sheet opens only if it is asked for soon after the tap.
 */
export function loadFonts(): Promise<[string, string]> {
  fonts ??= Promise.all([base64Of(regularUrl), base64Of(boldUrl)]).catch((error: unknown) => {
    fonts = null
    throw error
  })
  return fonts
}

/** "25 Kasım 2026" */
function longDate(date: Date): string {
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** A4 with the Turkish-capable font loaded, and a writer at the top of the first page. Shared by every PDF here. */
export async function openDocument(title: string): Promise<{ doc: jsPDF; writer: Writer }> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const [regular, bold] = await loadFonts()
  doc.addFileToVFS('Inter-Regular.ttf', regular)
  doc.addFileToVFS('Inter-Bold.ttf', bold)
  doc.addFont('Inter-Regular.ttf', 'Inter', 'normal')
  doc.addFont('Inter-Bold.ttf', 'Inter', 'bold')
  doc.setFont('Inter', 'normal')
  doc.setProperties({ title, author: BRAND, creator: SITE })
  return { doc, writer: new Writer(doc) }
}

/** Letter-spaced capitals, the small labels of the design; returns the width they took. */
function caps(doc: jsPDF, text: string, x: number, y: number, options: { size?: number; color?: Rgb; align?: 'left' | 'right' } = {}) {
  const spacing = 0.45
  const upper = text.toLocaleUpperCase('tr-TR')
  doc.setFont('Inter', 'bold').setFontSize(options.size ?? 7).setTextColor(...(options.color ?? ORANGE))
  const width = doc.getTextWidth(upper) + spacing * Math.max(0, upper.length - 1)
  doc.text(upper, options.align === 'right' ? x - width : x, y, { charSpace: spacing })
  return width
}

export interface Cover {
  /** What the document is: "Antrenman programı", "Aylık ilerleme raporu"… */
  kind: string
  /** The big line: whose it is. */
  title: string
  /** The line under it. */
  subtitle: string
  /** Up to four figures shown under the band, e.g. 4 GÜN · 28 HAREKET. */
  stats?: { value: string; label: string }[]
}

/**
 * The first page's top: a dark band edge to edge with the brand, what the document is and whose, then a row of key
 * figures. Moves the writer below it.
 */
export function drawCover(writer: Writer, cover: Cover) {
  const { doc } = writer
  const width = doc.internal.pageSize.getWidth()
  doc.setFillColor(...NIGHT).rect(0, 0, width, COVER_HEIGHT, 'F')
  // A thin brand-coloured edge along the band's foot.
  doc.setFillColor(...ORANGE).rect(0, COVER_HEIGHT - 1.2, width, 1.2, 'F')

  caps(doc, BRAND, MARGIN, 17, { size: 7.5 })
  doc.setFont('Inter', 'normal').setFontSize(7.5).setTextColor(...FAINT)
  doc.text('Doğal vücut geliştirme koçluğu', MARGIN, 22)
  doc.text(SITE, width - MARGIN, 17, { align: 'right' })

  caps(doc, cover.kind, MARGIN, 40, { size: 8 })
  doc.setFont('Inter', 'bold').setFontSize(26).setTextColor(255, 255, 255)
  const title = (doc.splitTextToSize(cover.title, width - 2 * MARGIN) as string[])[0]
  doc.text(title, MARGIN, 52)
  doc.setFont('Inter', 'normal').setFontSize(9.5).setTextColor(...FAINT)
  doc.text(cover.subtitle, MARGIN, 61)

  writer.y = COVER_HEIGHT + 8
  const stats = (cover.stats ?? []).slice(0, 4)
  if (stats.length > 0) {
    figureBoxes(writer, stats.map((stat) => ({ ...stat, accent: ORANGE })))
    writer.y += 2
  }
}

export interface Figure {
  value: string
  label: string
  /** The thin bar along the box's top. */
  accent?: Rgb
}

/** A row of framed figure boxes, each a big value over a small label: the cover's numbers, a day's targets. */
export function figureBoxes(writer: Writer, figures: Figure[], height = 17) {
  const { doc } = writer
  if (figures.length === 0) return
  writer.ensure(height + 4)
  const gap = 3
  const width = (writer.right - MARGIN - gap * (figures.length - 1)) / figures.length
  figures.forEach((figure, index) => {
    const x = MARGIN + index * (width + gap)
    const y = writer.y
    doc.setFillColor(...PAPER).setDrawColor(...LINE).setLineWidth(0.3).roundedRect(x, y, width, height, 2, 2, 'FD')
    doc.setFillColor(...(figure.accent ?? ORANGE)).roundedRect(x + 4, y, Math.min(14, width - 8), 0.9, 0.45, 0.45, 'F')
    doc.setFont('Inter', 'bold').setFontSize(height > 15 ? 16 : 13).setTextColor(...INK)
    const value = (doc.splitTextToSize(figure.value, width - 8) as string[])[0]
    doc.text(value, x + 4, y + height * 0.55)
    caps(doc, figure.label, x + 4, y + height - 3.6, { size: 5.8, color: MUTED })
  })
  writer.y += height + 5
}

/**
 * Every page but the first gets a slim running head (brand on the left, whose and what on the right); every page a
 * foot with the site and the page number.
 */
export function stampPages(doc: jsPDF, who: string, today: Date, what?: string) {
  const page = { width: doc.internal.pageSize.getWidth(), height: doc.internal.pageSize.getHeight() }
  const pages = doc.getNumberOfPages()
  for (let number = 1; number <= pages; number += 1) {
    doc.setPage(number)
    if (number > 1) {
      caps(doc, BRAND, MARGIN, 14, { size: 6.5 })
      doc.setFont('Inter', 'normal').setFontSize(7.5).setTextColor(...MUTED)
      doc.text(what ? `${who} · ${what}` : who, page.width - MARGIN, 14, { align: 'right' })
      doc.setDrawColor(...LINE).setLineWidth(0.25).line(MARGIN, 18, page.width - MARGIN, 18)
    }
    const foot = page.height - 10
    doc.setDrawColor(...LINE).setLineWidth(0.25).line(MARGIN, foot - 4.5, page.width - MARGIN, foot - 4.5)
    doc.setFont('Inter', 'normal').setFontSize(7).setTextColor(...FAINT)
    doc.text(`${SITE}  ·  ${longDate(today)}`, MARGIN, foot)
    doc.setFont('Inter', 'bold').setTextColor(...MUTED)
    doc.text(`${number} / ${pages}`, page.width - MARGIN, foot, { align: 'right' })
  }
}

export async function buildPlanPdf(input: PlanPdfInput, today = new Date()): Promise<Blob> {
  const { doc, writer } = await openDocument(titleOf(input))
  const kinds = kindsOf(input)

  drawCover(writer, {
    kind: kinds.length === 1 ? kinds[0].long : 'Kişisel program',
    title: input.memberName ?? 'Program şablonu',
    subtitle: input.memberName ? `Sana özel hazırlandı · ${longDate(today)}` : `Şablon · ${longDate(today)}`,
    stats: statsOf(input),
  })

  if (input.training) writeTraining(writer, input.training)
  if (input.nutrition) writeNutrition(writer, input.nutrition)
  if (input.cardio) writeCardio(writer, input.cardio)
  if (kinds.length === 0) {
    writer.paragraph('Henüz atanmış bir plan yok.')
  }

  stampPages(doc, input.memberName ?? 'Şablon', today, kinds.map((kind) => kind.short).join(', ') || undefined)
  return doc.output('blob')
}

function kindsOf(input: PlanSet): { short: string; long: string }[] {
  return [
    input.training ? { short: 'Antrenman', long: 'Antrenman programı' } : null,
    input.nutrition ? { short: 'Beslenme', long: 'Beslenme programı' } : null,
    input.cardio ? { short: 'Kardiyo', long: 'Kardiyo planı' } : null,
  ].filter((kind): kind is { short: string; long: string } => kind !== null)
}

/** "Ayşe Yılmaz · Antrenman, Beslenme" — the document's title. */
export function titleOf(input: PlanPdfInput): string {
  const kinds = kindsOf(input).map((kind) => kind.short)
  return `${input.memberName ?? 'Şablon'} · ${kinds.join(', ') || 'Plan'}`
}

/** How many sets an exercise has: one per written set, or the older count. */
function setsOf(exercise: PlanExercise): number {
  return exercise.setReps && exercise.setReps.length > 0 ? exercise.setReps.length : exercise.setCount
}

/** The figures under the cover: the shape of the week at a glance. */
function statsOf(input: PlanSet): { value: string; label: string }[] {
  const stats: { value: string; label: string }[] = []
  if (input.training) {
    const exercises = input.training.days.flatMap((day) => day.exercises)
    stats.push({ value: String(input.training.days.length), label: 'Gün' })
    stats.push({ value: String(exercises.length), label: 'Hareket' })
    if (!input.nutrition && !input.cardio) {
      stats.push({ value: String(exercises.reduce((total, exercise) => total + setsOf(exercise), 0)), label: 'Set' })
    }
  }
  if (input.nutrition) {
    const calories = targetsOf(input.nutrition, 'TRAINING').calories
    if (calories != null) stats.push({ value: calories.toLocaleString('tr-TR'), label: 'kcal hedef' })
    if (input.nutrition.waterLiters != null) {
      stats.push({ value: `${String(input.nutrition.waterLiters).replace('.', ',')} L`, label: 'Su / gün' })
    }
  }
  if (input.cardio) {
    const minutes = weeklyMinutes(input.cardio)
    if (minutes > 0) stats.push({ value: String(minutes), label: 'dk / hafta' })
    else stats.push({ value: String(input.cardio.sessions.length), label: 'Seans' })
  }
  return stats.slice(0, 4)
}

/** Keeps track of where the next thing goes, and starts a new page when it would not fit. */
export class Writer {
  y = TOP
  readonly doc: jsPDF
  private sections = 0

  constructor(doc: jsPDF) {
    this.doc = doc
  }

  get width(): number {
    return this.doc.internal.pageSize.getWidth()
  }

  /** The right edge of the writing area. */
  get right(): number {
    return this.width - MARGIN
  }

  ensure(height: number) {
    if (this.y + height > this.doc.internal.pageSize.getHeight() - BOTTOM) {
      this.doc.addPage()
      this.y = TOP
    }
  }

  /** A new page, unless the writer is already at the top of an empty one. */
  newPage() {
    if (this.y > TOP) this.breakPage()
  }

  /** A new page, always. */
  breakPage() {
    this.doc.addPage()
    this.y = TOP
  }

  /**
   * A dark band edge to edge of the writing area: an orange tag ("1. GÜN"), the title in white, an aside on the right.
   * Marks where a day (or a part) starts, so the parts of a plan never run into each other.
   */
  band(title: string, aside?: string, tag?: string) {
    const height = 11
    this.ensure(height + 14)
    const top = this.y + 2
    this.doc.setFillColor(...NIGHT).roundedRect(MARGIN, top, this.right - MARGIN, height, 2, 2, 'F')
    let x = MARGIN + 3.5
    if (tag) {
      const upper = tag.toLocaleUpperCase('tr-TR')
      this.doc.setFont('Inter', 'bold').setFontSize(6.5)
      const tagWidth = this.doc.getTextWidth(upper) + 0.45 * Math.max(0, upper.length - 1) + 5
      this.doc.setFillColor(...ORANGE).roundedRect(x, top + 2.8, tagWidth, 5.4, 1.2, 1.2, 'F')
      caps(this.doc, tag, x + 2.5, top + 6.6, { size: 6.5, color: [255, 255, 255] })
      x += tagWidth + 3.5
    }
    this.doc.setFont('Inter', 'normal').setFontSize(8)
    const asideWidth = aside ? this.doc.getTextWidth(aside) + 6 : 0
    this.doc.setFont('Inter', 'bold').setFontSize(11.5).setTextColor(255, 255, 255)
    const fitted = (this.doc.splitTextToSize(title, this.right - 3.5 - asideWidth - x) as string[])[0]
    this.doc.text(fitted, x, top + 7.3)
    if (aside) {
      this.doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...FAINT)
      this.doc.text(aside, this.right - 3.5, top + 7.1, { align: 'right' })
    }
    this.y = top + height + 4
  }

  /** A plan's title. The first follows the cover; each later one starts a fresh page. */
  section(kind: string, name: string) {
    if (this.sections > 0 && this.y > TOP) {
      this.doc.addPage()
      this.y = TOP
    }
    this.sections += 1
    this.ensure(24)
    caps(this.doc, kind, MARGIN, this.y + 3)
    this.doc.setFont('Inter', 'bold').setFontSize(18).setTextColor(...INK)
    const lines = this.doc.splitTextToSize(name, this.right - MARGIN) as string[]
    this.doc.text(lines, MARGIN, this.y + 11)
    this.y += 11 + (lines.length - 1) * 7
    // A short brand-coloured rule under the title.
    this.doc.setFillColor(...ORANGE).roundedRect(MARGIN, this.y + 2.6, 16, 1, 0.5, 0.5, 'F')
    this.y += 8
  }

  /** The coach's note on a plan, framed in warm paper with an orange edge. */
  noteBox(text: string, label = 'Koçun notu') {
    const inner = this.right - MARGIN - 12
    this.doc.setFont('Inter', 'normal').setFontSize(8.5)
    const lines = this.doc.splitTextToSize(text, inner) as string[]
    const height = 10.5 + lines.length * 4
    this.ensure(height + 4)
    const top = this.y
    this.doc.setFillColor(...PAPER).setDrawColor(...LINE).setLineWidth(0.3).roundedRect(MARGIN, top, this.right - MARGIN, height, 2, 2, 'FD')
    this.doc.setFillColor(...ORANGE).roundedRect(MARGIN, top, 1.4, height, 0.7, 0.7, 'F')
    caps(this.doc, label, MARGIN + 6, top + 5.4, { size: 6 })
    this.doc.setFont('Inter', 'normal').setFontSize(8.5).setTextColor(...INK)
    this.doc.text(lines, MARGIN + 6, top + 10, { lineHeightFactor: 1.45 })
    this.y = top + height + 5
  }

  /** Where the writing area ends on a page. */
  get bottom(): number {
    return this.doc.internal.pageSize.getHeight() - BOTTOM
  }

  /** A titled block: a day of the week, a kind of day, a part of a report. */
  heading(text: string, aside?: string, eyebrow?: string) {
    this.ensure(eyebrow ? 24 : 20)
    this.y += 4
    if (eyebrow) {
      caps(this.doc, eyebrow, MARGIN, this.y, { size: 6.5 })
      this.y += 5.5
    }
    this.doc.setFont('Inter', 'bold').setFontSize(12.5).setTextColor(...INK)
    this.doc.text(text, MARGIN, this.y)
    if (aside) {
      this.doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...MUTED)
      this.doc.text(aside, this.right, this.y, { align: 'right' })
    }
    this.y += 3
    this.doc.setDrawColor(...INK).setLineWidth(0.35).line(MARGIN, this.y, this.right, this.y)
    this.y += 1.5
  }

  paragraph(text: string, size = 9) {
    this.doc.setFont('Inter', 'normal').setFontSize(size).setTextColor(...MUTED)
    const lines = this.doc.splitTextToSize(text, this.right - MARGIN) as string[]
    const lineHeight = size * 0.5
    this.ensure(lines.length * lineHeight + 3)
    this.doc.text(lines, MARGIN, this.y + 3.5, { lineHeightFactor: 1.45 })
    this.y += lines.length * lineHeight + 3
  }

  /** An open table: no grid, only a rule under the head and hairlines between rows. */
  table(head: string[], body: RowInput[], widths: Record<number, number> = {}) {
    autoTable(this.doc, {
      startY: this.y + 1,
      head: [head.map((cell) => cell.toLocaleUpperCase('tr-TR'))],
      body,
      margin: { left: MARGIN, right: MARGIN, top: TOP, bottom: BOTTOM },
      theme: 'plain',
      styles: {
        font: 'Inter',
        fontSize: 9,
        cellPadding: { top: 2.6, bottom: 2.6, left: 1.5, right: 2.5 },
        textColor: INK,
        lineColor: LINE,
        lineWidth: { bottom: 0.2 },
        valign: 'top',
      },
      headStyles: {
        fontStyle: 'bold',
        fontSize: 6.8,
        textColor: INK,
        fillColor: CHIP,
        lineColor: INK,
        lineWidth: { bottom: 0.3 },
        cellPadding: { top: 2, bottom: 2, left: 1.5, right: 2.5 },
      },
      columnStyles: Object.fromEntries(Object.entries(widths).map(([column, width]) => [column, { cellWidth: width }])),
      rowPageBreak: 'avoid',
    })
    this.y = (this.doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
  }
}

/** Each kind of set's own colour on paper: the text/edge colour and a light tint for its box. */
export const SET_COLORS: Record<SetType, { ink: Rgb; tint: Rgb }> = {
  NORMAL: { ink: [51, 65, 85], tint: [237, 240, 245] },
  ISINMA: { ink: [29, 100, 216], tint: [228, 238, 253] },
  HISSETME: { ink: [13, 132, 118], tint: [222, 244, 240] },
  TUKENIS: { ink: [200, 30, 45], tint: [253, 228, 230] },
  BACKOFF: { ink: [112, 64, 200], tint: [238, 232, 252] },
  DROP: { ink: [181, 110, 0], tint: [253, 241, 214] },
}

function setTypeOf(type: string | undefined): SetType {
  return SET_TYPES.some((entry) => entry.value === type) ? (type as SetType) : 'NORMAL'
}

/** One box of an exercise's set row: which set, its reps, its weight share and its kind. */
export interface SetCell {
  /** "1. set", or "4 set" for identical working sets folded into one box. */
  label: string
  reps: string
  /** The weight as a share of the working set's: "%70". */
  weight?: string
  type: SetType
}

/**
 * The sets of an exercise as boxes, in order, each with its kind ("çalışma" included, so no set is left unnamed on
 * paper). Identical working sets fold into one "4 set" box; the older single prescription stays one box.
 */
export function setCellsOf(exercise: PlanExercise): SetCell[] {
  const perSet = exercise.setReps ?? []
  const kinds = exercise.setTypes ?? []
  if (perSet.length === 0) {
    // Written the older way (a count and one reps): every set of it is a working set.
    return [{ label: `${exercise.setCount} set`, reps: exercise.reps, type: 'NORMAL' }]
  }
  const weights = exercise.setWeightPercents ?? []
  const withWeight = (cell: SetCell, index: number): SetCell => (weights[index] != null ? { ...cell, weight: `%${weights[index]}` } : cell)
  const marked = kinds.some((kind) => setTypeShort(kind) !== '')
  const sameWeight = perSet.every((_rep, index) => weights[index] === weights[0])
  if (!marked && sameWeight && perSet.every((rep) => rep === perSet[0])) {
    return [withWeight({ label: `${perSet.length} set`, reps: perSet[0], type: 'NORMAL' }, 0)]
  }
  return perSet.map((rep, index) => withWeight({ label: `${index + 1}. set`, reps: rep, type: setTypeOf(kinds[index]) }, index))
}

/** "90 sn", "2 dk", "2 dk 30 sn". */
export function restText(seconds: number): string {
  if (seconds < 60) return `${seconds} sn`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest === 0 ? `${minutes} dk` : `${minutes} dk ${rest} sn`
}

/** A labelled line under an exercise's sets. */
export interface ExerciseNote {
  label: 'Süper set' | 'Drop' | 'Küme' | 'Not'
  text: string
}

/** Under an exercise on paper: its superset partner, drops and clusters, then the coach's note — each with its label. */
export function exerciseNotes(exercise: PlanExercise, superset?: { label: string; next?: string }): ExerciseNote[] {
  const notes: ExerciseNote[] = []
  if (superset?.next) {
    notes.push({ label: 'Süper set', text: `Bitirince dinlenmeden ${superset.next} hareketine geç; dinlenmeyi ikisinden sonra ver.` })
  }
  ;(exercise.drops ?? []).forEach((drop, at) => {
    if (drop) notes.push({ label: 'Drop', text: `${at + 1}. set: ${dropText(drop)}.` })
  })
  for (const cluster of exercise.clusters ?? []) notes.push({ label: 'Küme', text: `${clusterText(cluster).replace(' küme:', ':')}.` })
  if (exercise.note) notes.push({ label: 'Not', text: exercise.note })
  return notes
}

const NOTE_COLORS: Record<ExerciseNote['label'], Rgb> = {
  'Süper set': ORANGE,
  Drop: SET_COLORS.DROP.ink,
  Küme: SET_COLORS.NORMAL.ink,
  Not: INK,
}

const CARD_PAD_X = 4
const CARD_PAD_Y = 3.6
const BADGE_W = 8.5
const BADGE_H = 5.6
const REST_W = 34
/** The name's column when the sets sit beside it. */
const NAME_COL = 58
const CELL_H = 13.5
const CELL_GAP = 1.8
const CELL_MIN = 22
const NOTE_LABEL_W = 17
const NOTE_LINE = 3.6
const LINK_GAP = 7.5
const CARD_GAP = 3.2

/** Reps that are only numbers ("10", "8-12") read with "tekrar" after them; anything else ("max", "30 sn") as written. */
function repsUnit(reps: string): string {
  return /^[\d\s\-–]+$/.test(reps) ? 'tekrar' : ''
}

function cellWidth(doc: jsPDF, cell: SetCell): number {
  doc.setFont('Inter', 'bold').setFontSize(10)
  let line = doc.getTextWidth(cell.reps)
  const unit = repsUnit(cell.reps)
  if (unit) {
    doc.setFont('Inter', 'normal').setFontSize(6.5)
    line += 1 + doc.getTextWidth(unit)
  }
  if (cell.weight) {
    doc.setFont('Inter', 'bold').setFontSize(8.5)
    line += 2.5 + doc.getTextWidth(cell.weight)
  }
  return Math.max(CELL_MIN, line + 6)
}

/** Where each set box goes, wrapping onto further rows within `width`. */
function layoutCells(doc: jsPDF, cells: SetCell[], width: number) {
  const placed: { cell: SetCell; dx: number; row: number; w: number }[] = []
  let dx = 0
  let row = 0
  for (const cell of cells) {
    const w = Math.min(width, cellWidth(doc, cell))
    if (dx > 0 && dx + w > width) {
      row += 1
      dx = 0
    }
    placed.push({ cell, dx, row, w })
    dx += w + CELL_GAP
  }
  return { placed, rows: row + 1 }
}

/** A set's box: a stripe and tint in its kind's colour, "1. SET" on top, the reps big, the weight share, the kind. */
function drawCell(doc: jsPDF, cell: SetCell, x: number, y: number, w: number) {
  const { ink, tint } = SET_COLORS[cell.type]
  const stripe = 1.3
  doc.setFillColor(...ink).roundedRect(x, y, w, CELL_H, 1.4, 1.4, 'F')
  doc.setFillColor(...tint).roundedRect(x + stripe, y, w - stripe, CELL_H, 1.4, 1.4, 'F')
  doc.rect(x + stripe, y, 1.6, CELL_H, 'F')
  const left = x + stripe + 2.2
  caps(doc, cell.label, left, y + 4, { size: 5.5, color: MUTED })
  doc.setFont('Inter', 'bold').setFontSize(10).setTextColor(...INK)
  doc.text(cell.reps, left, y + 8.6)
  const unit = repsUnit(cell.reps)
  if (unit) {
    const after = left + doc.getTextWidth(cell.reps) + 1
    doc.setFont('Inter', 'normal').setFontSize(6.5).setTextColor(...MUTED)
    doc.text(unit, after, y + 8.6)
  }
  if (cell.weight) {
    doc.setFont('Inter', 'bold').setFontSize(8.5).setTextColor(...ink)
    doc.text(cell.weight, x + w - 2, y + 8.6, { align: 'right' })
  }
  doc.setFont('Inter', 'bold').setFontSize(6.5).setTextColor(...ink)
  doc.text(setTypeName(cell.type), left, y + 11.9)
}

/**
 * One exercise as a card: a numbered head with the name and the rest between sets, a row of set boxes coloured by
 * kind, then its labelled notes. Exercises of a superset carry an orange edge.
 */
function exerciseCard(writer: Writer, exercise: PlanExercise, index: number, superset?: { label: string; next?: string }, linkFrom?: { page: number; y: number }) {
  const { doc } = writer
  const x = MARGIN
  const width = writer.right - MARGIN
  const inner = width - 2 * CARD_PAD_X
  const nameX = x + CARD_PAD_X + BADGE_W + 3
  const rest = exercise.restSeconds != null && exercise.restSeconds > 0 ? restText(exercise.restSeconds) : null

  // Few sets sit on the name's line, to the right of a name column; more wrap onto rows under the name.
  const restSpace = rest ? REST_W : 0
  const inlineX = nameX + NAME_COL
  const inlineWidth = x + width - CARD_PAD_X - restSpace - inlineX
  const inlineCells = layoutCells(doc, setCellsOf(exercise), inlineWidth)
  const inline = inlineCells.rows === 1
  doc.setFont('Inter', 'bold').setFontSize(10.5)
  const nameWidth = inline ? NAME_COL - 4 : x + width - CARD_PAD_X - restSpace - nameX
  const nameLines = doc.splitTextToSize(exercise.exercise.name, nameWidth) as string[]
  const cells = inline ? inlineCells : layoutCells(doc, setCellsOf(exercise), inner)
  doc.setFont('Inter', 'normal').setFontSize(7.8)
  const notes = exerciseNotes(exercise, superset).map((note) => ({
    note,
    lines: doc.splitTextToSize(note.text, inner - 6 - NOTE_LABEL_W) as string[],
  }))

  const nameHeight = Math.max(BADGE_H, nameLines.length * 4.8)
  const cellsHeight = cells.rows * CELL_H + (cells.rows - 1) * CELL_GAP
  const bodyHeight = inline ? Math.max(nameHeight, CELL_H) : nameHeight + 3 + cellsHeight
  const notesInner = notes.reduce((total, { lines }) => total + lines.length * NOTE_LINE, 0) + (notes.length - 1) * 1.4
  const notesHeight = notes.length > 0 ? 3 + notesInner + 4.2 : 0
  const height = CARD_PAD_Y + bodyHeight + notesHeight + CARD_PAD_Y

  const page = doc.getNumberOfPages()
  writer.ensure(height)
  const top = writer.y
  // A superset's partner right below on the same page: join the two cards with a labelled line.
  if (linkFrom && linkFrom.page === doc.getNumberOfPages() && page === linkFrom.page) {
    doc.setDrawColor(...ORANGE).setLineWidth(0.6).line(x + 5, linkFrom.y, x + 5, top)
    caps(doc, 'Süper set · dinlenmeden geç', x + 8, linkFrom.y + (top - linkFrom.y) / 2 + 1, { size: 5.5 })
  }

  doc.setFillColor(255, 255, 255).setDrawColor(...LINE).setLineWidth(0.3).roundedRect(x, top, width, height, 2.2, 2.2, 'FD')
  if (superset) {
    doc.setFillColor(...ORANGE).roundedRect(x, top, 1.6, height, 0.8, 0.8, 'F')
  }

  // Head: number (or A1/A2), name, rest — centred on the set boxes when they share the line.
  const middle = inline ? top + CARD_PAD_Y + bodyHeight / 2 : top + CARD_PAD_Y + BADGE_H / 2
  const badgeY = middle - BADGE_H / 2
  const nameTop = inline ? middle - (nameLines.length - 1) * 2.4 : middle
  doc.setFillColor(...(superset ? ORANGE : NIGHT)).roundedRect(x + CARD_PAD_X, badgeY, BADGE_W, BADGE_H, 1.3, 1.3, 'F')
  doc.setFont('Inter', 'bold').setFontSize(7.5).setTextColor(255, 255, 255)
  doc.text(superset?.label ?? String(index + 1).padStart(2, '0'), x + CARD_PAD_X + BADGE_W / 2, middle + 1.2, { align: 'center' })
  doc.setFont('Inter', 'bold').setFontSize(10.5).setTextColor(...INK)
  doc.text(nameLines, nameX, nameTop + 1.4, { lineHeightFactor: 1.3 })
  if (rest) {
    const right = x + width - CARD_PAD_X
    doc.setFont('Inter', 'bold').setFontSize(9).setTextColor(...INK)
    const restWidth = doc.getTextWidth(rest)
    doc.text(rest, right, middle + 1.3, { align: 'right' })
    caps(doc, 'Dinlenme', right - restWidth - 2, middle + 1.1, { size: 5.5, color: FAINT, align: 'right' })
  }

  // Sets.
  const cellsTop = inline ? top + CARD_PAD_Y + (bodyHeight - CELL_H) / 2 : top + CARD_PAD_Y + nameHeight + 3
  const cellsX = inline ? inlineX : x + CARD_PAD_X
  for (const { cell, dx, row, w } of cells.placed) {
    drawCell(doc, cell, cellsX + dx, cellsTop + row * (CELL_H + CELL_GAP), w)
  }

  // Notes, each with its label in a column of its own.
  if (notes.length > 0) {
    const boxTop = top + CARD_PAD_Y + bodyHeight + 3
    doc.setFillColor(...CHIP).roundedRect(x + CARD_PAD_X, boxTop, inner, notesInner + 4.2, 1.4, 1.4, 'F')
    let y = boxTop + 4.6
    for (const { note, lines } of notes) {
      doc.setFont('Inter', 'bold').setFontSize(7.5).setTextColor(...NOTE_COLORS[note.label])
      doc.text(note.label, x + CARD_PAD_X + 3, y)
      doc.setFont('Inter', 'normal').setFontSize(7.8).setTextColor(...INK)
      doc.text(lines, x + CARD_PAD_X + 3 + NOTE_LABEL_W, y, { lineHeightFactor: 1.35 })
      y += lines.length * NOTE_LINE + 1.4
    }
  }

  writer.y = top + height
}

/** The colour key under the programme's title: one swatch per kind of set, and how the percentages read. */
function writeLegend(writer: Writer) {
  const { doc } = writer
  writer.ensure(16)
  const top = writer.y + 1
  caps(doc, 'Set renkleri', MARGIN, top + 3.4, { size: 6, color: MUTED })
  let x = MARGIN + 24
  let y = top
  for (const kind of SET_TYPES) {
    const name = setTypeName(kind.value)
    doc.setFont('Inter', 'bold').setFontSize(7.5)
    const w = doc.getTextWidth(name) + 9
    if (x + w > writer.right) {
      x = MARGIN + 24
      y += 6.5
    }
    const { ink, tint } = SET_COLORS[kind.value]
    doc.setFillColor(...tint).roundedRect(x, y, w, 5, 1.2, 1.2, 'F')
    doc.setFillColor(...ink).roundedRect(x + 1.6, y + 1.5, 2, 2, 0.5, 0.5, 'F')
    doc.setTextColor(...ink).text(name, x + 5, y + 3.5)
    x += w + 1.8
  }
  writer.y = y + 8
  doc.setFont('Inter', 'normal').setFontSize(7.5).setTextColor(...MUTED)
  doc.text('Kutudaki yüzde (%70 gibi), çalışma setinde kullandığın ağırlığa göredir. Set türlerinin açıklaması en sondadır.', MARGIN, writer.y)
  writer.y += 5
}

function writeTraining(writer: Writer, plan: TrainingPlan) {
  writer.section('Antrenman programı', plan.name)
  if (plan.note) writer.noteBox(plan.note)
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  if (days.some((day) => day.exercises.length > 0)) writeLegend(writer)
  days.forEach((day, dayIndex) => {
    const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)
    const sets = exercises.reduce((total, exercise) => total + setsOf(exercise), 0)
    // Each day on a page of its own, so a day reads (and prints) as one sheet.
    if (dayIndex > 0) writer.newPage()
    writer.ensure(50)
    writer.band(day.name, exercises.length > 0 ? `${exercises.length} hareket · ${sets} set` : undefined, `${dayIndex + 1}. gün`)
    if (day.note) writer.paragraph(day.note, 8.5)
    if (exercises.length === 0) {
      writer.paragraph('Bu güne hareket eklenmedi.', 8.5)
      return
    }
    const labels = supersetLabels(exercises)
    let link: { page: number; y: number } | undefined
    exercises.forEach((exercise, index) => {
      const label = labels.get(exercise.id)
      const next = exercise.supersetWithNext && label ? exercises[index + 1]?.exercise.name : undefined
      exerciseCard(writer, exercise, index, label ? { label, next } : undefined, link)
      if (next) {
        link = { page: writer.doc.getNumberOfPages(), y: writer.y }
        writer.y += LINK_GAP
      } else {
        link = undefined
        writer.y += CARD_GAP
      }
    })
  })
  writeSetKinds(writer, plan)
}

/** What each kind of set asks for, in its own colour, so the boxes read on paper the way the "i" explains them on screen. */
function writeSetKinds(writer: Writer, plan: TrainingPlan) {
  // Every kind's card, whether this plan uses it or not: the paper is also the member's reference for the kinds.
  if (plan.days.every((day) => day.exercises.length === 0)) return
  const { doc } = writer
  const labelX = MARGIN + 6
  const textX = MARGIN + 42
  doc.setFont('Inter', 'normal').setFontSize(8)
  const rows = SET_TYPES.map((kind) => ({ kind, lines: doc.splitTextToSize(kind.description, writer.right - 4 - textX) as string[] }))
  const rowHeight = (lines: string[]) => Math.max(1, lines.length) * 3.8 + 5
  const intro =
    'Setlerin yanındaki yüzde (%70 gibi), çalışma setinde kullandığın ağırlığa göredir: çalışma setinde 100 kg kullanıyorsan %70, 70 kg demektir. RIR, setin sonunda yapabileceğin kalan tekrar sayısıdır.'
  doc.setFont('Inter', 'normal').setFontSize(8.5)
  const introLines = doc.splitTextToSize(intro, writer.right - MARGIN) as string[]
  writer.ensure(20 + introLines.length * 4.2 + rows.reduce((total, row) => total + rowHeight(row.lines) + 2, 0))
  writer.y += 4
  writer.band('Set türleri ve ağırlık yüzdeleri', undefined, 'Rehber')
  writer.paragraph(intro, 8.5)
  writer.y += 1
  for (const { kind, lines } of rows) {
    const { ink, tint } = SET_COLORS[kind.value]
    const h = rowHeight(lines)
    doc.setFillColor(...ink).roundedRect(MARGIN, writer.y, writer.right - MARGIN, h, 1.6, 1.6, 'F')
    doc.setFillColor(...tint).roundedRect(MARGIN + 1.6, writer.y, writer.right - MARGIN - 1.6, h, 1.6, 1.6, 'F')
    doc.rect(MARGIN + 1.6, writer.y, 1.8, h, 'F')
    doc.setFont('Inter', 'bold').setFontSize(8.5).setTextColor(...ink)
    doc.text(kind.label, labelX, writer.y + 5.6)
    doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...INK)
    doc.text(lines, textX, writer.y + 5.6, { lineHeightFactor: 1.4 })
    writer.y += h + 2
  }
}

const MACRO_COLORS = {
  calories: ORANGE,
  protein: SET_COLORS.ISINMA.ink,
  carbs: SET_COLORS.DROP.ink,
  fat: SET_COLORS.HISSETME.ink,
  water: SET_COLORS.NORMAL.ink,
} satisfies Record<string, Rgb>

function writeNutrition(writer: Writer, plan: NutritionPlan) {
  writer.section('Beslenme programı', plan.name)
  if (plan.note) writer.noteBox(plan.note)
  const days = DAY_TYPES.map(({ value, label }) => ({ value, label, blocks: mealsOfDay(plan, value).sort((a, b) => a.displayOrder - b.displayOrder) })).filter(
    (day) => day.blocks.length > 0,
  )
  if (days.length === 0) {
    writer.paragraph('Bu plana henüz öğün eklenmedi.', 8.5)
    return
  }
  days.forEach(({ value: dayType, label, blocks }, dayIndex) => {
    // Training days and rest days each start on a page of their own.
    if (dayIndex > 0) writer.newPage()
    const meals = blocks.filter((block) => block.kind !== 'SUPPLEMENT')
    const supplements = blocks.filter((block) => block.kind === 'SUPPLEMENT')
    writer.ensure(60)
    writer.band(label, `${meals.length} öğün${supplements.length > 0 ? ` · ${supplements.length} supplement` : ''}`, 'Beslenme')

    const targets = targetsOf(plan, dayType)
    const figures: Figure[] = []
    if (targets.calories != null) figures.push({ value: `${targets.calories.toLocaleString('tr-TR')}`, label: 'kcal hedef', accent: MACRO_COLORS.calories })
    if (targets.proteinG != null) figures.push({ value: `${targets.proteinG} g`, label: 'Protein', accent: MACRO_COLORS.protein })
    if (targets.carbsG != null) figures.push({ value: `${targets.carbsG} g`, label: 'Karbonhidrat', accent: MACRO_COLORS.carbs })
    if (targets.fatG != null) figures.push({ value: `${targets.fatG} g`, label: 'Yağ', accent: MACRO_COLORS.fat })
    if (plan.waterLiters != null) figures.push({ value: `${String(plan.waterLiters).replace('.', ',')} L`, label: 'Su / gün', accent: MACRO_COLORS.water })
    figureBoxes(writer, figures, 15)

    meals.forEach((meal, index) => mealCard(writer, meal, String(index + 1).padStart(2, '0'), ORANGE))
    // The "Supplementler" caption travels with the first supplement card, so it never ends a page alone.
    supplements.forEach((block, index) => mealCard(writer, block, `S${index + 1}`, TEAL, index === 0 ? 'Supplementler' : undefined))
  })
}

const MEAL_PAD = 4
/** Where a meal's food names start: after the number badge. */
const MARGIN_IN = 17
const MEAL_HEAD = 10
const AMOUNT_W = 52

/**
 * One meal as a framed card: a warm head with its number, name, time and calories, then one line per food with a
 * dotted leader to its amount (as on a menu), then the coach's note. A meal too long for the page goes on with a
 * "devam" head on the next.
 */
function mealCard(writer: Writer, meal: Meal, badge: string, accent: Rgb, caption?: string) {
  const { doc } = writer
  const x = MARGIN
  const width = writer.right - MARGIN
  const nameX = x + MARGIN_IN
  const amountRight = x + width - MEAL_PAD
  const nameWidth = width - MARGIN_IN - MEAL_PAD - AMOUNT_W - 4
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)

  type Row = { height: number; draw: (y: number) => void }
  const rows: Row[] = items.map((item) => {
    doc.setFont('Inter', 'normal').setFontSize(9)
    const nameLines = doc.splitTextToSize(item.name, nameWidth) as string[]
    doc.setFont('Inter', 'bold').setFontSize(9)
    const amountLines = item.amount ? (doc.splitTextToSize(item.amount, AMOUNT_W) as string[]) : []
    doc.setFont('Inter', 'normal').setFontSize(7.5)
    const noteLines = item.note ? (doc.splitTextToSize(item.note, nameWidth) as string[]) : []
    const textHeight = Math.max(nameLines.length, amountLines.length, 1) * 4.2 + noteLines.length * 3.5
    const height = textHeight + 3.6
    return {
      height,
      draw: (y) => {
        const base = y + 4.6
        doc.setFont('Inter', 'normal').setFontSize(9).setTextColor(...INK)
        doc.text(nameLines, nameX, base, { lineHeightFactor: 1.32 })
        if (amountLines.length > 0) {
          doc.setFont('Inter', 'bold').setFontSize(9).setTextColor(...INK)
          doc.text(amountLines, amountRight, base, { align: 'right', lineHeightFactor: 1.32 })
          // A dotted leader from the name's first line to the amount.
          doc.setFont('Inter', 'normal').setFontSize(9)
          const from = nameX + doc.getTextWidth(nameLines[0]) + 2
          doc.setFont('Inter', 'bold').setFontSize(9)
          const to = amountRight - doc.getTextWidth(amountLines[0]) - 2
          if (nameLines.length === 1 && to - from > 4) {
            doc.setDrawColor(...FAINT).setLineWidth(0.25).setLineDashPattern([0.3, 1.1], 0).line(from, base - 0.6, to, base - 0.6)
            doc.setLineDashPattern([], 0)
          }
        } else {
          doc.setFont('Inter', 'normal').setFontSize(9).setTextColor(...FAINT)
          doc.text('—', amountRight, base, { align: 'right' })
        }
        if (noteLines.length > 0) {
          doc.setFont('Inter', 'normal').setFontSize(7.5).setTextColor(...MUTED)
          doc.text(noteLines, nameX, base + Math.max(nameLines.length, 1) * 4.2 - 0.6, { lineHeightFactor: 1.3 })
        }
      },
    }
  })
  if (rows.length === 0) {
    rows.push({
      height: 8,
      draw: (y) => {
        doc.setFont('Inter', 'normal').setFontSize(8.5).setTextColor(...MUTED)
        doc.text('Bu öğüne henüz besin eklenmedi.', nameX, y + 5)
      },
    })
  }
  if (meal.note) {
    doc.setFont('Inter', 'normal').setFontSize(8)
    const lines = doc.splitTextToSize(meal.note, width - MARGIN_IN - MEAL_PAD - 14) as string[]
    rows.push({
      height: lines.length * 3.7 + 7,
      draw: (y) => {
        doc.setFillColor(...PAPER).roundedRect(nameX - 2, y + 1.5, amountRight - nameX + 2, lines.length * 3.7 + 4.2, 1.2, 1.2, 'F')
        doc.setFont('Inter', 'bold').setFontSize(7.5).setTextColor(...accent)
        doc.text('Not', nameX, y + 5.4)
        doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...INK)
        doc.text(lines, nameX + 10, y + 5.4, { lineHeightFactor: 1.35 })
      },
    })
  }

  const calories = mealCalories(meal)
  const frame = (top: number, bottom: number) => {
    doc.setDrawColor(...LINE).setLineWidth(0.3).roundedRect(x, top, width, bottom - top, 2.2, 2.2, 'S')
    doc.setFillColor(...accent).roundedRect(x, top, 1.5, bottom - top, 0.75, 0.75, 'F')
  }
  const head = (top: number, continued: boolean) => {
    doc.setFillColor(...PAPER).roundedRect(x, top, width, MEAL_HEAD, 2.2, 2.2, 'F')
    doc.rect(x, top + MEAL_HEAD - 2.2, width, 2.2, 'F')
    doc.setDrawColor(...LINE).setLineWidth(0.25).line(x, top + MEAL_HEAD, x + width, top + MEAL_HEAD)
    doc.setFillColor(...accent).roundedRect(x + 4.5, top + 2.3, 8, 5.4, 1.2, 1.2, 'F')
    doc.setFont('Inter', 'bold').setFontSize(7).setTextColor(255, 255, 255)
    doc.text(badge, x + 8.5, top + 5.9, { align: 'center' })
    doc.setFont('Inter', 'bold').setFontSize(10).setTextColor(...INK)
    const title = continued ? `${meal.name} (devam)` : meal.name
    doc.text((doc.splitTextToSize(title, width - 70) as string[])[0], nameX, top + 6.6)
    let right = x + width - MEAL_PAD
    if (calories > 0 && !continued) {
      doc.setFont('Inter', 'bold').setFontSize(8).setTextColor(...MUTED)
      const text = `~${calories.toLocaleString('tr-TR')} kcal`
      doc.text(text, right, top + 6.5, { align: 'right' })
      right -= doc.getTextWidth(text) + 3
    }
    if (meal.timeHint && !continued) {
      doc.setFont('Inter', 'bold').setFontSize(7.5)
      const w = doc.getTextWidth(meal.timeHint) + 5
      doc.setFillColor(255, 255, 255).setDrawColor(...LINE).setLineWidth(0.25).roundedRect(right - w, top + 2.4, w, 5.2, 2.6, 2.6, 'FD')
      doc.setTextColor(...INK).text(meal.timeHint, right - w / 2, top + 5.9, { align: 'center' })
    }
  }

  // A meal is one block: if it fits on a page it is never split, it moves to the next page whole.
  const captionHeight = caption ? 8.5 : 0
  const total = captionHeight + MEAL_HEAD + 1 + rows.reduce((sum, row) => sum + row.height, 0) + MEAL_PAD
  if (total <= writer.bottom - TOP) writer.ensure(total)
  // Longer than a whole page (rare): start it on a fresh page so it breaks only where it has to.
  else writer.newPage()
  if (caption) {
    caps(doc, caption, MARGIN, writer.y + 4.5, { size: 6.5, color: accent })
    writer.y += captionHeight
  }
  let top = writer.y
  head(top, false)
  let y = top + MEAL_HEAD + 1
  rows.forEach((row, index) => {
    if (y + row.height + MEAL_PAD > writer.bottom) {
      frame(top, y + 1.5)
      // Always a new page here: the card's rows are tracked in `y`, not in the writer, so newPage() could not tell.
      writer.breakPage()
      top = writer.y
      head(top, true)
      y = top + MEAL_HEAD + 1
    } else if (index > 0 && index < items.length) {
      doc.setDrawColor(...LINE).setLineWidth(0.2).line(nameX, y, amountRight, y)
    }
    row.draw(y)
    y += row.height
  })
  const bottom = y + 1.5
  frame(top, bottom)
  writer.y = bottom + 3.5
}

/** Light, medium and hard read in calm green, amber and red. */
const INTENSITY_COLORS: Record<CardioIntensity, { ink: Rgb; tint: Rgb }> = {
  HAFIF: SET_COLORS.HISSETME,
  ORTA: SET_COLORS.DROP,
  YUKSEK: SET_COLORS.TUKENIS,
}

function writeCardio(writer: Writer, plan: CardioPlan) {
  writer.section('Kardiyo planı', plan.name)
  if (plan.note) writer.noteBox(plan.note)
  const minutes = weeklyMinutes(plan)
  writer.band('Seanslar', `${plan.sessions.length} seans`, 'Haftalık')
  const figures: Figure[] = [{ value: String(plan.sessions.length), label: 'Seans / hafta', accent: ORANGE }]
  if (minutes > 0) figures.push({ value: `${minutes} dk`, label: 'Toplam süre', accent: TEAL })
  figureBoxes(writer, figures, 15)
  if (plan.sessions.length === 0) {
    writer.paragraph('Bu plana seans eklenmedi.', 8.5)
    return
  }
  plan.sessions.forEach((session) => cardioCard(writer, session))
}

/** One session as a framed row: the day in a dark tag, the activity, its minutes and intensity, then target and note. */
function cardioCard(writer: Writer, session: CardioSession) {
  const { doc } = writer
  const x = MARGIN
  const width = writer.right - MARGIN
  const textX = x + 34
  const textWidth = width - 34 - 48
  doc.setFont('Inter', 'normal').setFontSize(8)
  const extra = [
    session.target ? { label: 'Hedef', lines: doc.splitTextToSize(session.target, textWidth - 12) as string[] } : null,
    session.note ? { label: 'Not', lines: doc.splitTextToSize(session.note, textWidth - 12) as string[] } : null,
  ].filter((entry): entry is { label: string; lines: string[] } => entry !== null)
  const height = 13 + extra.reduce((total, entry) => total + entry.lines.length * 3.7 + 1, 0)
  writer.ensure(height + 3)
  const top = writer.y
  doc.setFillColor(255, 255, 255).setDrawColor(...LINE).setLineWidth(0.3).roundedRect(x, top, width, height, 2.2, 2.2, 'FD')

  // Day.
  doc.setFillColor(...NIGHT).roundedRect(x + 4, top + 3.8, 26, 6, 1.4, 1.4, 'F')
  doc.setFont('Inter', 'bold').setFontSize(7.5).setTextColor(255, 255, 255)
  doc.text((doc.splitTextToSize(session.dayLabel || 'Gün', 24) as string[])[0], x + 17, top + 7.8, { align: 'center' })
  // Activity.
  doc.setFont('Inter', 'bold').setFontSize(10.5).setTextColor(...INK)
  doc.text((doc.splitTextToSize(session.activity, textWidth) as string[])[0], textX, top + 8.3)
  // Minutes and intensity on the right.
  let right = x + width - 4
  if (session.intensity) {
    const { ink, tint } = INTENSITY_COLORS[session.intensity]
    const label = INTENSITY_LABELS[session.intensity]
    doc.setFont('Inter', 'bold').setFontSize(7.5)
    const w = doc.getTextWidth(label) + 6
    doc.setFillColor(...tint).roundedRect(right - w, top + 3.9, w, 5.8, 2.9, 2.9, 'F')
    doc.setTextColor(...ink).text(label, right - w / 2, top + 7.8, { align: 'center' })
    right -= w + 3
  }
  if (session.durationMinutes) {
    doc.setFont('Inter', 'bold').setFontSize(11).setTextColor(...INK)
    doc.text(`${session.durationMinutes} dk`, right, top + 8.4, { align: 'right' })
  }
  let y = top + 13.4
  for (const entry of extra) {
    doc.setFont('Inter', 'bold').setFontSize(7.5).setTextColor(...(entry.label === 'Hedef' ? TEAL : MUTED))
    doc.text(entry.label, textX, y)
    doc.setFont('Inter', 'normal').setFontSize(8).setTextColor(...INK)
    doc.text(entry.lines, textX + 12, y, { lineHeightFactor: 1.35 })
    y += entry.lines.length * 3.7 + 1
  }
  writer.y = top + height + 3
}
