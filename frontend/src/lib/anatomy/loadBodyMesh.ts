import type { BodyMesh } from '@/lib/anatomy/body3d'

/** Grid size of the figure in metres: fine enough for the face, fingers and muscle heads, quick enough for a phone. */
const STEP = 0.008

let pending: Promise<BodyMesh> | null = null

/**
 * The figure's mesh, built once per visit in a worker (the main thread if workers are not to be had) and kept for
 * every map shown afterwards.
 */
export function loadBodyMesh(): Promise<BodyMesh> {
  pending ??= new Promise<BodyMesh>((resolve, reject) => {
    const onMainThread = () =>
      import('@/lib/anatomy/body3d').then(({ buildBodyMesh }) => resolve(buildBodyMesh(STEP)), reject)
    try {
      const worker = new Worker(new URL('./bodyMesh.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<BodyMesh>) => {
        resolve(event.data)
        worker.terminate()
      }
      worker.onerror = () => {
        worker.terminate()
        void onMainThread()
      }
      worker.postMessage({ step: STEP })
    } catch {
      void onMainThread()
    }
  }).catch((error: unknown) => {
    pending = null
    throw error
  })
  return pending
}
