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

import { HEAD_SKIN, type BodyMesh } from '@/lib/anatomy/body3d'
import { loadBodyMesh } from '@/lib/anatomy/loadBodyMesh'
import { MUSCLES, type Muscle } from '@/lib/muscleMap'

/**
 * How the figure is painted. On the heat map the muscles that were not worked, and those the map does not track, are a
 * quiet dusky rose so the worked ones stand out; the anatomy view paints every muscle the deep red of an anatomy
 * figure. Tendons are pale and the head is skin in both.
 */
export type BodyPalette = 'heat' | 'anatomy'
const PAINT: Record<BodyPalette, { muscle: string; idle: string; tendon: string; skin: string }> = {
  heat: { muscle: '#735b56', idle: '#86685f', tendon: '#cbbcb1', skin: '#b08a76' },
  anatomy: { muscle: '#93332e', idle: '#9c3832', tendon: '#e3d2c4', skin: '#c99a80' },
}
const TARGET = new Vector3(0, 0.93, 0)
/** Moving less than this between finger down and up is a tap on a muscle, not a turn. */
const TAP_PX = 6

/**
 * The body in 3D as an anatomy figure, lit softly: every muscle striped along its fibres, a dark seam where two meet,
 * tendons pale and smooth. Each mapped muscle is tinted with the colour it is given, blended into its neighbours at
 * the edges so no hard line crosses the body. It turns slowly by itself until touched; drag sideways to turn it, pinch
 * or scroll to come closer, tap a muscle to pick it. Picking one (here or elsewhere) turns the figure to the side it
 * is on. Vertical drags are left to the page, so it can be scrolled past with a finger on the figure.
 */
export default function Body3D({
  colors,
  selected,
  onSelect,
  facing,
  palette = 'heat',
  className = 'h-[420px] sm:h-[480px]',
}: {
  /** One colour per muscle, keyed by muscle; missing ones are shown as not worked. Ignored in the anatomy view. */
  colors: Partial<Record<Muscle, string>>
  selected: Muscle | null
  onSelect: (muscle: Muscle | null) => void
  /** Asks the figure to turn to a side; the counter makes the same side askable twice. */
  facing: { side: 'front' | 'back'; at: number }
  palette?: BodyPalette
  /** The figure's height; the default suits a page of its own. */
  className?: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<{
    uniforms: Uniforms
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
    const paint = PAINT[palette]
    handle.uniforms.uColors.value.forEach((color, index) => {
      if (index === 0) color.set(paint.muscle)
      else color.set(palette === 'anatomy' ? paint.idle : (colors[MUSCLES[index - 1].value] ?? paint.idle))
    })
    handle.uniforms.uTendon.value.set(paint.tendon)
    handle.uniforms.uSkin.value.set(paint.skin)
    const index = selected ? MUSCLES.findIndex((entry) => entry.value === selected) + 1 : -1
    handle.uniforms.uSelected.value = index
    if (index > 0) handle.turnTo(handle.sideOf(index))
  }, [colors, selected, palette, state])

  useEffect(() => {
    // The first value is where it starts anyway; turning to it would stop the slow turn before anyone touched it.
    if (facing.at > 0) scene.current?.turnTo(facing.side === 'front' ? 0 : Math.PI)
  }, [facing])

  return (
    <div
      ref={host}
      data-no-swipe=""
      className={`relative w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,rgba(255,237,226,0.07),transparent_70%)] ${className}`}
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
    uniforms: Uniforms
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
  geometry.setAttribute('tendon', new BufferAttribute(mesh.tendons, 1, true))
  geometry.setAttribute('seam', new BufferAttribute(mesh.seams, 1, true))
  geometry.setAttribute('fibre', new BufferAttribute(mesh.fibres, 4))
  geometry.setIndex(new BufferAttribute(mesh.indices, 1))
  geometry.computeBoundingSphere()

  const uniforms: Uniforms = {
    uColors: { value: Array.from({ length: MUSCLES.length + 1 }, () => new Color(PAINT.heat.idle)) },
    uSelected: { value: -1 },
    uTendon: { value: new Color(PAINT.heat.tendon) },
    uSkin: { value: new Color(PAINT.heat.skin) },
  }
  const material = new MeshStandardMaterial({ roughness: 0.46, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float muscle;
attribute float second;
attribute float lean;
attribute float cover;
attribute float tendon;
attribute float seam;
attribute vec4 fibre;
uniform vec3 uColors[${MUSCLES.length + 1}];
uniform float uSelected;
varying vec3 vTint;
varying float vPicked;
varying float vTendon;
varying float vSeam;
varying vec4 vFibre;
varying vec3 vBody;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 muscleTint = mix(uColors[int(muscle + 0.5)], uColors[int(second + 0.5)], second > 0.5 ? lean : 0.0);
vTint = mix(uColors[0], muscleTint, cover);
float firstPicked = abs(muscle - uSelected) < 0.5 ? 1.0 - lean : 0.0;
float secondPicked = abs(second - uSelected) < 0.5 ? lean : 0.0;
vPicked = (firstPicked + secondPicked) * cover;
vTendon = tendon;
vSeam = seam;
vFibre = fibre;
vBody = position;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uTendon;
uniform vec3 uSkin;
varying vec3 vTint;
varying float vPicked;
varying float vTendon;
varying float vSeam;
varying vec4 vFibre;
varying vec3 vBody;
${FIBRE_GLSL}`,
      )
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        `float skin = smoothstep(${HEAD_SKIN.from.toFixed(3)}, ${HEAD_SKIN.full.toFixed(3)}, vBody.y);
float fleshy = (1.0 - vTendon) * (1.0 - skin);
vec2 grain = fibreGrain(vBody, vFibre) * fleshy;
float seamDepth = vSeam * (1.0 - vTendon) * (1.0 - skin);
vec3 paint = mix(vTint, uTendon, vTendon);
paint *= 1.0 + grain.x * 0.7 + grain.y * 0.45;
paint *= 1.0 - seamDepth * 0.32;
paint = mix(paint, uSkin, skin);
vec4 diffuseColor = vec4( paint, opacity );`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal = bumpAlong(-vViewPosition, normal, grain.x * 0.0006);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(mix(roughnessFactor, 0.36, vTendon), 0.62, skin);`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vTint * vPicked * (1.0 - vTendon) * 0.34;')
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

interface Uniforms {
  uColors: { value: Color[] }
  uSelected: { value: number }
  uTendon: { value: Color }
  uSkin: { value: Color }
}

/**
 * The muscle's grain: value noise stretched far along the fibres and squeezed across them, so it reads as fine
 * streaks running the way the muscle pulls. It is taken round the point the fibres run through: the heading from that
 * point picks the fibre, the distance from it the place along the fibre. Two scales, each fading out where it would be finer than a pixel (no
 * shimmering), so the coarse bundles show on a phone and the fine ones when zoomed in. Each centred on 0, about ±0.5.
 * `bumpAlong` tilts the normal by a height, so the streaks and seams catch the light (Mikkelsen's surface gradient).
 */
const FIBRE_GLSL = `
float fibreHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float fibreNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(fibreHash(i), fibreHash(i + vec3(1, 0, 0)), f.x), mix(fibreHash(i + vec3(0, 1, 0)), fibreHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(fibreHash(i + vec3(0, 0, 1)), fibreHash(i + vec3(1, 0, 1)), f.x), mix(fibreHash(i + vec3(0, 1, 1)), fibreHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fibreBand(vec3 heading, float reach, float distanceTo, float across, float alongIt) {
  vec3 q = heading * (reach * across) + vec3(distanceTo * alongIt);
  // Gone wherever a pixel spans most of a noise cell: too far away to resolve, or where two muscles' points blend.
  vec3 spread = fwidth(q);
  float fade = 1.0 - smoothstep(0.3, 0.7, max(spread.x, max(spread.y, spread.z)));
  return (fibreNoise(q) - 0.5) * fade;
}
// fibre.xyz: the point the fibres run through; fibre.w: the distance at which they are spaced as asked.
vec2 fibreGrain(vec3 p, vec4 fibre) {
  vec3 r = p - fibre.xyz;
  float distanceTo = length(r);
  vec3 heading = r / max(distanceTo, 1e-4);
  return vec2(
    fibreBand(heading, fibre.w, distanceTo, 110.0, 5.0),
    fibreBand(heading + 0.37, fibre.w, distanceTo + 3.7, 300.0, 11.0));
}
vec3 bumpAlong(vec3 position, vec3 normal, float height) {
  vec3 dx = dFdx(position);
  vec3 dy = dFdy(position);
  vec3 r1 = cross(dy, normal);
  vec3 r2 = cross(normal, dx);
  float det = dot(dx, r1);
  vec3 gradient = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * normal - gradient);
}
`
