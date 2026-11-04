import { Component, type ReactNode } from 'react'

/**
 * The last safety net: without it, an error while drawing a page — or a download that failed twice — leaves a
 * blank screen with nothing to press. This says what happened and offers the one thing that usually helps.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) {
      return this.props.children
    }
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-2xl font-extrabold uppercase text-text-primary">Sayfa açılamadı</h1>
        <p className="max-w-sm text-sm leading-relaxed text-text-secondary">
          Bağlantı kopmuş ya da site yeni güncellenmiş olabilir. Sayfayı yenilemek çoğu zaman çözer.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-11 rounded-full bg-primary px-6 text-sm font-semibold uppercase tracking-wide text-canvas transition-colors hover:bg-primary-hover"
        >
          Sayfayı Yenile
        </button>
      </div>
    )
  }
}
