import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/** What a link preview or a crawler that does not run scripts sees: index.html as it is on disk. */
const root = resolve(import.meta.dirname, '..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')

function meta(attribute: 'name' | 'property', key: string): string | undefined {
  const tag = html.match(new RegExp(`<meta[^>]*${attribute}="${key}"[^>]*>`, 's'))?.[0]
  return tag?.match(/content="([^"]*)"/s)?.[1]
}

describe('search and sharing tags in index.html', () => {
  it('has a title and a description of a length search results show', () => {
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''
    expect(title.length).toBeGreaterThan(20)
    expect(title.length).toBeLessThanOrEqual(70)
    const description = meta('name', 'description') ?? ''
    expect(description.length).toBeGreaterThan(80)
    expect(description.length).toBeLessThanOrEqual(170)
  })

  it('names the service the way people search for it', () => {
    const keywords = (meta('name', 'keywords') ?? '').toLocaleLowerCase('tr')
    for (const phrase of ['online koçluk', 'doğal vücut geliştirme', 'kişiye özel antrenman programı', 'beslenme']) {
      expect(keywords).toContain(phrase)
    }
  })

  it('has a canonical address and Open Graph and Twitter tags with an absolute image', () => {
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/[^"]+"/)
    for (const key of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) {
      expect(meta('property', key), key).toBeTruthy()
    }
    expect(meta('property', 'og:image')).toMatch(/^https:\/\//)
    expect(meta('name', 'twitter:card')).toBe('summary_large_image')
  })

  it('has structured data that is valid JSON', () => {
    const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]
    expect(block).toBeTruthy()
    const data = JSON.parse(block as string)
    expect(data['@context']).toBe('https://schema.org')
    expect(data.name).toBe('Süleyman Emre ARLI')
  })

  it('does not carry the old brand name anywhere a person or a search engine reads it', () => {
    // The web address (s2000coaching.me) stays; only the name with a space in it is the old brand.
    expect(html).not.toMatch(/S2000 +Coaching/i)
    expect(readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8')).not.toMatch(/S2000/i)
  })

  it('does not depend on Google Fonts any more', () => {
    expect(html).not.toContain('fonts.googleapis.com')
    expect(html).not.toContain('fonts.gstatic.com')
  })

  it('ships the image, the sitemap and robots.txt it points at', () => {
    for (const file of ['public/og-image.png', 'public/sitemap.xml', 'public/robots.txt']) {
      expect(() => readFileSync(resolve(root, file)), file).not.toThrow()
    }
    expect(readFileSync(resolve(root, 'public/robots.txt'), 'utf8')).toContain('Sitemap: https://')
    expect(readFileSync(resolve(root, 'public/sitemap.xml'), 'utf8')).toContain('<loc>https://')
  })
})
