/// <reference lib="webworker" />
import { buildBodyMesh } from '@/lib/anatomy/body3d'

/** Builds the figure off the main thread, so the page keeps scrolling meanwhile; the arrays are handed over, not copied. */
self.onmessage = (event: MessageEvent<{ step: number }>) => {
  const mesh = buildBodyMesh(event.data.step)
  ;(self as unknown as DedicatedWorkerGlobalScope).postMessage(mesh, [
    mesh.positions.buffer,
    mesh.normals.buffer,
    mesh.indices.buffer,
    mesh.muscles.buffer,
    mesh.seconds.buffer,
    mesh.leans.buffer,
    mesh.covers.buffer,
    mesh.tendons.buffer,
    mesh.seams.buffer,
    mesh.fibres.buffer,
  ])
}
