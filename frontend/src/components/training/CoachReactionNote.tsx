import type { WorkoutLog } from '@/types/training'

/** What the student sees under their workout: the coach's emoji and line. Nothing until the coach answers. */
export function CoachReactionNote({ log }: { log: WorkoutLog }) {
  if (!log.coachReaction && !log.coachComment) {
    return null
  }
  return (
    <p className="mt-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-text-primary">
      <span className="font-semibold text-primary">Koçun:</span> {log.coachReaction ? <span className="text-base">{log.coachReaction}</span> : null}
      {log.coachComment ? <span> {log.coachComment}</span> : null}
    </p>
  )
}
