/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Read from disk, not imported: the test runner returns an empty string for a stylesheet imported with ?raw.
const css = readFileSync(new URL('./index.css', import.meta.url), 'utf-8')

/**
 * The readability rules of the design, written as tests so that a later change cannot quietly undo them.
 *
 * <p>Two things made the site feel crowded before they were measured: text set at 9–11px (it was used in 203
 * places) and a "muted" grey that was too faint on the lighter dark surfaces. Neither shows up in a type check or
 * a build, so they are checked here, against the real stylesheet and the real source files.
 */

const hexToRgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(channel) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** WCAG contrast ratio between two #rrggbb colours: 4.5 is the bar for normal-size text. */
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** The dark theme is the first definition of each token; the light band redefines some of them below. */
const dark: Record<string, string> = {}
for (const [, name, value] of css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)) {
  dark[name!] ??= value!
}
const lightBlock = /\.section-light\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
const light: Record<string, string> = {}
for (const [, name, value] of lightBlock.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)) {
  light[name!] = value!.trim()
}

/** A token's colour in a theme, following `var(--color-x)` through the light overrides and then the dark values. */
function resolve(name: string, overrides: Record<string, string>): string {
  let value: string | undefined = overrides[name] ?? dark[name]
  for (let hops = 0; value && !value.startsWith('#') && hops < 6; hops++) {
    const next: string | undefined = /var\(--color-([a-z-]+)\)/.exec(value)?.[1]
    value = next ? (overrides[next] ?? dark[next]) : undefined
  }
  if (!value) throw new Error(`no colour for --color-${name}`)
  return value
}

const TEXT = ['text-primary', 'text-secondary', 'text-muted', 'primary'] as const
const SURFACES = ['canvas', 'surface', 'surface-elevated', 'surface-high'] as const

describe('text contrast', () => {
  it('keeps every text colour readable on every dark surface (WCAG 4.5:1)', () => {
    for (const fg of TEXT) {
      for (const bg of SURFACES) {
        expect(contrast(resolve(fg, {}), resolve(bg, {})), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps every text colour readable on every surface of the light paper band', () => {
    for (const fg of TEXT) {
      for (const bg of SURFACES) {
        expect(contrast(resolve(fg, light), resolve(bg, light)), `${fg} on ${bg} (paper band)`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps the label on a filled button readable, on the dark theme and on paper', () => {
    expect(contrast(resolve('canvas', {}), resolve('primary', {}))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(resolve('canvas', light), resolve('primary', light))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('type scale', () => {
  const sources = import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })

  it('sets no text smaller than 12px', () => {
    // Built from pieces so that this file does not match its own pattern.
    const tooSmall = new RegExp('text-\\' + '[(\\d+)px\\' + ']', 'g')
    const offenders: string[] = []
    for (const [file, source] of Object.entries(sources)) {
      if (file.endsWith('designRules.test.ts')) continue
      for (const match of source.matchAll(tooSmall)) {
        if (Number(match[1]) < 12) offenders.push(`${file.replace('/src/', '')}: ${match[0]}`)
      }
    }
    expect(offenders, `${offenders.length} places set text under 12px`).toEqual([])
  })
})
