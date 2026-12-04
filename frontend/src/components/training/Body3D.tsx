import { useEffect, useRef, useState } from 'react'
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  Spherical,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import type { BodyMesh } from '@/lib/anatomy/body3d'
import { loadBodyMesh } from '@/lib/anatomy/loadBodyMesh'
import { MUSCLES, type Muscle } from '@/lib/muscleMap'

/** Skin that is no muscle, and a muscle that was not worked: calm greys, the muscles a shade lighter so they read. */
const SKIN = '#5d5550'
const IDLE = '#7a716a'
const TARGET = new Vector3(0, 0.93, 0)
/** Moving less than this between finger down and up is a tap on a muscle, not a turn. */
const TAP_PX = 6

/**
 * The body in 3D, lit softly, each muscle tinted with the colour it is given (index 0 is bare skin, then
 * {@link MUSCLES} in order), blended into its neighbours and the skin at the edges. It turns slowly by itself until touched; drag sideways to turn it, pinch or scroll to come
 * closer, tap a muscle to pick it. Picking one (here or elsewhere) turns the figure to the side it is on. The colours
 * blend into each other at the edges, so no hard lines cross the body. Vertical drags are left to the page, so it can
 * be scrolled past with a finger on the figure.
 */
export default function Body3D({
  colors,
  selected,
  onSelect,
  facing,
}: {
  /** One colour per muscle, keyed by muscle; missing ones are shown as not worked. */
  colors: Partial<Record<Muscle, string>>
  selected: Muscle | null
  onSelect: (muscle: Muscle | null) => void
  /** Asks the figure to turn to a side; the counter makes the same side askable twice. */
  facing: { side: 'front' | 'back'; at: number }
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<{
    uniforms: { uColors: { value: Color[] }; uSelected: { value: number } }
    turnTo: (azimuth: number) => void
    sideOf: (index: number) => number
  } | null>(null)
  const onSelectRef = useRef(onSelect)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    onSelectRef.current = onSelect
  })

  useEffect(() => {
    const element = host.current
    if (!element) return
    let disposed = false
    let cleanup = () => {}

    loadBodyMesh().then(
      (mesh) => {
        if (disposed) return
        try {
          cleanup = mount(element, mesh, (muscle) => onSelectRef.current(muscle), (handle) => (scene.current = handle))
          setState('ready')
        } catch {
          setState('failed')
        }
      },
      () => !disposed && setState('failed'),
    )
    return () => {
      disposed = true
      cleanup()
      scene.current = null
    }
  }, [])

  // Colours and the picked muscle go straight to the shader: no rebuild.
  useEffect(() => {
    const handle = scene.current
    if (!handle) return
    handle.uniforms.uColors.value.forEach((color, index) => {
      color.set(index === 0 ? SKIN : (colors[MUSCLES[index - 1].value] ?? IDLE))
    })
    const index = selected ? MUSCLES.findIndex((entry) => entry.value === selected) + 1 : -1
    handle.uniforms.uSelected.value = index
    if (index > 0) handle.turnTo(handle.sideOf(index))
  }, [colors, selected, state])

  useEffect(() => {
    // The first value is where it starts anyway; turning to it would stop the slow turn before anyone touched it.
    if (facing.at > 0) scene.current?.turnTo(facing.side === 'front' ? 0 : Math.PI)
  }, [facing])

  return (
    <div
      ref={host}
      data-no-swipe=""
      className="relative h-[420px] w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,rgba(255,237,226,0.07),transparent_70%)] sm:h-[480px]"
      style={{ touchAction: 'pan-y' }}
    >
      {state === 'loading' ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="h-24 w-10 animate-pulse rounded-full bg-surface-high" aria-hidden="true" />
          <span className="sr-only">3D vücut hazırlanıyor</span>
        </div>
      ) : null}
      {state === 'failed' ? (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-text-muted">
          3D görünüm bu cihazda açılamadı; kasların listesi yanda.
        </p>
      ) : null}
    </div>
  )
}

function mount(
  element: HTMLDivElement,
  mesh: BodyMesh,
  pick: (muscle: Muscle | null) => void,
  expose: (handle: {
    uniforms: { uColors: { value: Color[] }; uSelected: { value: number } }
    turnTo: (azimuth: number) => void
    sideOf: (index: number) => number
  }) => void,
): () => void {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.domElement.setAttribute('aria-hidden', 'true')
  element.appendChild(renderer.domElement)

  const scene = new Scene()
  const camera = new PerspectiveCamera(26, 1, 0.1, 30)
  camera.position.set(0, 1.05, 4.6)
  scene.add(camera)

  // The lights move with the camera, so whichever side is shown is lit the same way: a soft key from above right,
  // a fill from the left and a cool rim from behind that draws the outline against the dark card.
  scene.add(new HemisphereLight(0xfff3ea, 0x221b19, 1.05))
  const key = new DirectionalLight(0xffffff, 1.7)
  key.position.set(1.6, 2.2, 3)
  const fill = new DirectionalLight(0xffe7d8, 0.55)
  fill.position.set(-2.4, 0.6, 2)
  const rim = new DirectionalLight(0xcfe0ff, 1.25)
  rim.position.set(-1.2, 1.8, -3.5)
  camera.add(key, fill, rim)

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3))
  geometry.setAttribute('muscle', new BufferAttribute(Float32Array.from(mesh.muscles), 1))
  geometry.setAttribute('second', new BufferAttribute(Float32Array.from(mesh.seconds), 1))
  geometry.setAttribute('lean', new BufferAttribute(mesh.leans, 1, true))
  geometry.setAttribute('cover', new BufferAttribute(mesh.covers, 1, true))
  geometry.setIndex(new BufferAttribute(mesh.indices, 1))
  geometry.computeBoundingSphere()

  const uniforms = {
    uColors: { value: Array.from({ length: MUSCLES.length + 1 }, (_, index) => new Color(index === 0 ? SKIN : IDLE)) },
    uSelected: { value: -1 },
  }
  const material = new MeshStandardMaterial({ roughness: 0.6, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uColors = uniforms.uColors
    shader.uniforms.uSelected = uniforms.uSelected
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float muscle;
attribute float second;
attribute float lean;
attribute float cover;
uniform vec3 uColors[${MUSCLES.length + 1}];
uniform float uSelected;
varying vec3 vTint;
varying float vPicked;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 muscleTint = mix(uColors[int(muscle + 0.5)], uColors[int(second + 0.5)], second > 0.5 ? lean : 0.0);
vTint = mix(uColors[0], muscleTint, cover);
float firstPicked = abs(muscle - uSelected) < 0.5 ? 1.0 - lean : 0.0;
float secondPicked = abs(second - uSelected) < 0.5 ? lean : 0.0;
vPicked = (firstPicked + secondPicked) * cover;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTint;
varying float vPicked;`,
      )
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vTint, opacity );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vTint * vPicked * 0.32;')
  }
  const body = new Mesh(geometry, material)
  scene.add(body)

  // A soft shadow on the floor, so the figure stands rather than floats.
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 128
  const context = shadowCanvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, 'rgba(0,0,0,0.55)')
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
  }
  const shadowTexture = new CanvasTexture(shadowCanvas)
  const shadow = new Mesh(new PlaneGeometry(0.9, 0.5), new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.001
  scene.add(shadow)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(TARGET)
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.9
  controls.minDistance = 2.4
  controls.maxDistance = 6
  controls.minPolarAngle = Math.PI * 0.32
  controls.maxPolarAngle = Math.PI * 0.62
  controls.autoRotate = true
  controls.autoRotateSpeed = 0.9
  controls.update()
  // The page keeps vertical drags (scrolling past the figure); sideways ones and pinches turn and zoom it.
  renderer.domElement.style.touchAction = 'pan-y'

  // Which side each muscle is on: the front if the middle of its skin faces the viewer, else the back.
  const sums = new Float32Array((MUSCLES.length + 1) * 2)
  for (let v = 0; v < mesh.muscles.length; v++) {
    sums[mesh.muscles[v] * 2] += mesh.positions[v * 3 + 2]
    sums[mesh.muscles[v] * 2 + 1] += 1
  }
  const sideOf = (index: number) => (sums[index * 2] / Math.max(1, sums[index * 2 + 1]) > -0.02 ? 0 : Math.PI)

  // Turning to a side eases the camera round the shorter way.
  let goal: number | null = null
  const spherical = new Spherical()
  const offset = new Vector3()
  const turnTo = (azimuth: number) => {
    goal = azimuth
    controls.autoRotate = false
  }
  const stepTurn = () => {
    if (goal === null) return
    offset.copy(camera.position).sub(controls.target)
    spherical.setFromVector3(offset)
    let delta = goal - spherical.theta
    delta = Math.atan2(Math.sin(delta), Math.cos(delta))
    if (Math.abs(delta) < 0.002) {
      goal = null
      return
    }
    spherical.theta += delta * 0.14
    offset.setFromSpherical(spherical)
    camera.position.copy(controls.target).add(offset)
  }
  controls.addEventListener('start', () => {
    controls.autoRotate = false
    goal = null
  })

  // A tap (not a drag) picks the muscle under it.
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  let down: { x: number; y: number } | null = null
  const onDown = (event: PointerEvent) => (down = { x: event.clientX, y: event.clientY })
  const onUp = (event: PointerEvent) => {
    if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_PX) {
      down = null
      return
    }
    down = null
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObject(body)[0]
    if (!hit?.face) {
      pick(null)
      return
    }
    // The label of the corner nearest the hit.
    let best = -1
    let bestDistance = Infinity
    for (const corner of [hit.face.a, hit.face.b, hit.face.c]) {
      const dx = mesh.positions[corner * 3] - hit.point.x
      const dy = mesh.positions[corner * 3 + 1] - hit.point.y
      const dz = mesh.positions[corner * 3 + 2] - hit.point.z
      const d = dx * dx + dy * dy + dz * dz
      if (d < bestDistance) {
        bestDistance = d
        best = mesh.muscles[corner]
      }
    }
    pick(best > 0 ? MUSCLES[best - 1].value : null)
  }
  renderer.domElement.addEventListener('pointerdown', onDown)
  renderer.domElement.addEventListener('pointerup', onUp)

  const resize = () => {
    const width = element.clientWidth
    const height = element.clientHeight
    renderer.setSize(width, height, false)
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
  }
  resize()
  const resizer = new ResizeObserver(resize)
  resizer.observe(element)

  // Draw only while the figure is on screen and the page is shown.
  let onScreen = true
  const frame = () => {
    stepTurn()
    controls.update()
    renderer.render(scene, camera)
  }
  const run = () => renderer.setAnimationLoop(onScreen && document.visibilityState === 'visible' ? frame : null)
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    run()
  })
  visibility.observe(element)
  document.addEventListener('visibilitychange', run)
  run()

  expose({ uniforms, turnTo, sideOf })

  return () => {
    renderer.setAnimationLoop(null)
    visibility.disconnect()
    resizer.disconnect()
    document.removeEventListener('visibilitychange', run)
    renderer.domElement.removeEventListener('pointerdown', onDown)
    renderer.domElement.removeEventListener('pointerup', onUp)
    controls.dispose()
    geometry.dispose()
    material.dispose()
    shadowTexture.dispose()
    shadow.geometry.dispose()
    ;(shadow.material as MeshBasicMaterial).dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
}
