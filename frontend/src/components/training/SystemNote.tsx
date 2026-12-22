import type { TrainingSystem } from '@/types/trainingSystem'

/**
 * How an exercise is done when the coach gave it a training system (6'lı set, piramit, A-B-A ...): the name always
 * shows, the principle and the numbered steps open beneath it. Nothing is drawn for an exercise without one.
 */
export function SystemNote({ system, defaultOpen = false }: { system: TrainingSystem | null | undefined; defaultOpen?: boolean }) {
  if (!system) {
    return null
  }
  return (
    <details open={defaultOpen} className="group mb-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
        <span>Sistem: {system.name}</span>
        <span aria-hidden className="transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">{system.principle}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-text-primary">
        {system.steps.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
    </details>
  )
}
