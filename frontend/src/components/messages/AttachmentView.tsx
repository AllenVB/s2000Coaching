import { useEffect, useState } from 'react'

import type { ThreadAttachments } from '@/api/messageAttachmentsApi'
import type { MessageAttachment } from '@/types/message'

/**
 * A photo or voice message inside a bubble. The file needs the sign-in header, so it is fetched as a blob and shown
 * from an object URL, which is released when the bubble goes away.
 */
export function AttachmentView({ messageId, attachment, load }: { messageId: string; attachment: MessageAttachment; load: ThreadAttachments['objectUrl'] }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current: string | null = null
    let cancelled = false
    load(messageId)
      .then((objectUrl) => {
        if (cancelled) URL.revokeObjectURL(objectUrl)
        else {
          current = objectUrl
          setUrl(objectUrl)
        }
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      if (current) URL.revokeObjectURL(current)
    }
  }, [messageId, load])

  if (failed) {
    return <p className="mb-1 text-xs text-error">Dosya açılamadı.</p>
  }
  if (!url) {
    return <div className={`mb-2 animate-pulse rounded-xl bg-surface ${attachment.kind === 'IMAGE' ? 'h-40 w-56' : 'h-10 w-56'}`} />
  }
  if (attachment.kind === 'AUDIO') {
    return <audio controls preload="metadata" src={url} className="mb-2 h-10 w-60 max-w-full" aria-label="Sesli mesaj" />
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mb-2 block">
      <img src={url} alt="Gönderilen fotoğraf" className="max-h-72 rounded-xl object-contain" />
    </a>
  )
}
