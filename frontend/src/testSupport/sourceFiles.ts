/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Every .ts and .tsx file under src, by path ("/src/pages/Foo.tsx") and with its text, read from the disk each time.
 *
 * <p>The rule tests use this instead of `import.meta.glob`. The glob's file list is worked out by the bundler and
 * Vitest keeps the transformed test on disk between runs, so a file added after the first run was invisible to the
 * test until the cache was cleared: a guard that does not see new files fails exactly when it is needed.
 */
export function sourceFiles(): Record<string, string> {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const found: Record<string, string> = {}
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) {
        walk(path)
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        found['/src/' + relative(root, path).split('\\').join('/')] = readFileSync(path, 'utf-8')
      }
    }
  }
  walk(root)
  return found
}
