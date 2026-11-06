import { useEffect } from 'react'

const SITE = 'https://s2000coaching.me'

interface PageMeta {
  title: string
  /** Replaces the page's meta description while the page is open. */
  description?: string
  /** A path such as "/hesaplayicilar"; becomes the canonical address. */
  path?: string
  /** For a page that must not appear in search results (a 404, a sign-in page). */
  noindex?: boolean
}

/** Finds the element or makes one, and returns it with a function that puts back what it held before. */
function holder(selector: string, create: () => HTMLElement, attribute: string): { element: HTMLElement; restore: () => void } {
  let element = document.head.querySelector<HTMLElement>(selector)
  const created = element === null
  if (!element) {
    element = create()
    document.head.appendChild(element)
  }
  const previous = element.getAttribute(attribute)
  return {
    element,
    restore: () => {
      if (created) {
        element.remove()
      } else if (previous === null) {
        element.removeAttribute(attribute)
      } else {
        element.setAttribute(attribute, previous)
      }
    },
  }
}

/**
 * Sets the tab title (and, where given, the description, canonical address and robots rule) for the page that is
 * open, and puts the home page's back when it closes. Search engines that run scripts read these; the static copy
 * in index.html is what everything else (link previews, crawlers that do not run scripts) sees.
 */
export function usePageMeta({ title, description, path, noindex }: PageMeta): void {
  useEffect(() => {
    const previousTitle = document.title
    document.title = title
    const restores: Array<() => void> = []

    if (description !== undefined) {
      const { element, restore } = holder('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }), 'content')
      element.setAttribute('content', description)
      restores.push(restore)
    }
    if (path !== undefined) {
      const { element, restore } = holder('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href')
      element.setAttribute('href', `${SITE}${path}`)
      restores.push(restore)
    }
    if (noindex) {
      const { element, restore } = holder('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots' }), 'content')
      element.setAttribute('content', 'noindex, nofollow')
      restores.push(restore)
    }

    return () => {
      document.title = previousTitle
      restores.forEach((restore) => restore())
    }
  }, [title, description, path, noindex])
}
