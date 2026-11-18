import { useState } from 'react'

import { useReactToWorkout } from '@/api/trainingApi'
import { inputClasses } from '@/components/ui/FormField'
import { WORKOUT_REACTIONS, type WorkoutLog } from '@/types/training'

/**
 * The coach's quickest answer to a workout: tap an emoji, or add one line ("Squat'ta derinlik iyi"). The student is
 * notified on their phone. Tapping the chosen emoji again takes it back.
 */
export function WorkoutReactionBar({ memberId, log }: { memberId: string; log: WorkoutLog }) {
  const react = useReactToWorkout(memberId)
  const [writing, setWriting] = useState(false)
  const [comment, setComment] = useState(log.coachComment ?? '')
  const current = log.coachReaction ?? null

  const send = (reaction: string | null, text: string | null) =>
    react.mutate({ workoutLogId: log.id, reaction, comment: text }, { onSuccess: () => setWriting(false) })

  return (
    <div className="mt-2 border-t border-border pt-2">
      <div className="flex flex-wrap items-center gap-1">
        {WORKOUT_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            disabled={react.isPending}
            aria-pressed={current === emoji}
            aria-label={`${emoji} tepkisi`}
            onClick={() => send(current === emoji ? null : emoji, log.coachComment ?? null)}
            className={`flex h-9 w-9 items-center justify-center rounded-full text-base transition-colors ${
              current === emoji ? 'bg-primary/20 ring-1 ring-primary' : 'hover:bg-white/5'
            }`}
          >
            {emoji}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setWriting((open) => !open)}
          className="ml-1 min-h-9 text-xs font-semibold text-primary hover:underline"
        >
          {log.coachComment ? 'Yorumu düzenle' : 'Yorum yaz'}
        </button>
      </div>
      {log.coachComment && !writing ? <p className="mt-1 text-xs text-text-secondary">Yorumun: {log.coachComment}</p> : null}
      {writing ? (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            send(current, comment.trim() || null)
          }}
        >
          <input
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={300}
            placeholder="Örn: Squat'ta derinlik iyi, böyle devam"
            aria-label="Antrenman yorumu"
            className={`${inputClasses} h-10 flex-1`}
          />
          <button type="submit" disabled={react.isPending} className="h-10 rounded-lg bg-primary px-3 text-xs font-bold uppercase text-canvas disabled:opacity-50">
            Gönder
          </button>
        </form>
      ) : null}
      {react.isError ? <p className="mt-1 text-xs text-error">{react.error.message}</p> : null}
    </div>
  )
}
