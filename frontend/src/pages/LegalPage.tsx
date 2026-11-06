import { Link, useParams } from 'react-router-dom'

import { useLegalDocument } from '@/api/siteApi'
import { SimplePublicHeader } from '@/components/layout/SimplePublicHeader'
import { ApiError } from '@/lib/api'
import { formatDate } from '@/lib/date'
import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'

/**
 * One of the legal pages (terms, privacy notice, distance-sales contract, refund policy). The text
 * is whatever the coach has published; until then the page says so plainly instead of showing a
 * made-up text, and it is shown as plain paragraphs so it can never carry markup.
 */
export function LegalPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const { data, isLoading, error } = useLegalDocument(slug)

  const notFound = error instanceof ApiError && error.status === 404
  usePageMeta({
    title: data ? `${data.title} — ${BRAND_NAME}` : `Yasal Metin — ${BRAND_NAME}`,
    path: `/yasal/${slug}`,
    noindex: notFound,
  })

  return (
    <div className="min-h-dvh">
      <SimplePublicHeader />
      <main className="mx-auto w-full max-w-[760px] px-4 py-10 sm:px-6 sm:py-14">
        {isLoading ? <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" /> : null}

        {notFound ? (
          <>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-text-primary">Sayfa bulunamadı</h1>
            <p className="mt-3 text-sm text-text-secondary">Aradığın yasal metin bu adreste yok.</p>
          </>
        ) : error ? (
          <p role="alert" className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
            Sayfa yüklenemedi: {error.message}
          </p>
        ) : null}

        {data ? (
          <>
            <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-text-primary sm:text-4xl">
              {data.title}
            </h1>
            {data.content ? (
              <>
                {data.updatedAt ? (
                  <p className="mt-2 text-xs text-text-muted">Son güncelleme: {formatDate(data.updatedAt)}</p>
                ) : null}
                <div className="mt-8 whitespace-pre-line text-sm leading-relaxed text-text-secondary">{data.content}</div>
              </>
            ) : (
              <p className="mt-6 rounded-2xl border border-border bg-surface p-6 text-sm leading-relaxed text-text-secondary">
                Bu metin henüz yayınlanmadı. Soruların için koçunla iletişime geçebilirsin.
              </p>
            )}
          </>
        ) : null}

        <Link to="/" className="mt-10 inline-flex min-h-10 items-center text-xs font-semibold uppercase tracking-wide text-primary hover:underline">
          ← Ana sayfaya dön
        </Link>
      </main>
    </div>
  )
}
