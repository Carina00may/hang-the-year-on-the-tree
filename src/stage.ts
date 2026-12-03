import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createMaterials, envelope, giftModel, mesh, ornament, pedestal, photoFrame, pine, random, starGeometry, TAU } from './models'
import { media, treeRadius, type Memory, type Ornament, type Placement, type Settings } from './data'

type Hit = { kind: 'memory' | 'ornament' | 'gift' | 'star' | 'letter'; id: string }
type Hooks = {
  select: (hit: Hit) => void
  hover: (hit: Hit | undefined, x: number, y: number) => void
  move: (id: string, placement: Pick<Placement, 'y' | 'angle'>) => void
  unavailable: () => void
}
type Hanging = { root: T.Group; body: T.Group; home: T.Vector3; data: Memory | Ornament; ref: string; texture?: T.Texture; focus: number }
type Snapshot = { caption?: string; title: boolean; year: boolean; greeting: string }
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const smoother = (delta: number, speed: number) => 1 - Math.exp(-delta * speed)
const clamp = T.MathUtils.clamp
const noMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const compactDevice = matchMedia('(max-width: 650px), (pointer: coarse)').matches
const layoutBias = (width: number, height: number) => width > 760 ? 0.161 : height < 400 && width / height > 1.4 ? 0.15 : 0
const verticalBias = (width: number, height: number) => width <= 760 && (height >= 400 || width / height <= 1.4) ? 0.087 : 0
const setPosition = (width: number) => width <= 760 ? 0.82 : 0.5

function softTexture(halo: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  const stops: [number, string][] = halo ? [
    [0, 'rgba(255,245,197,0.97)'], [0.12, 'rgba(255,211,120,0.77)'],
    [0.31, 'rgba(255,158,56,0.24)'], [0.65, 'rgba(241,111,30,0.052)'], [1, 'rgba(226,103,12,0)'],
  ] : [[0, 'rgba(0,0,0,0.95)'], [0.46, 'rgba(0,0,0,0.61)'], [0.78, 'rgba(0,0,0,0.13)'], [1, 'rgba(0,0,0,0)']]
  stops.forEach(([at, paint]) => glow.addColorStop(at, paint))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 128, 128)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function garland() {
  const group = new T.Group()
  const geometry = new T.BufferGeometry()
  const pos: number[] = [], randoms: number[] = []
  const rand = random(3371)
  const wirePoints: T.Vector3[] = []
  const count = 233
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const a = t * TAU * 8.25 + 0.14
    const y = 0.88 + 3.76 * t + Math.sin(a * 1.08) * 0.064
    const r = treeRadius(y) * (0.92 + Math.sin(a * 1.6) * 0.055) + 0.019
    const point = v(Math.sin(a) * r, y, Math.cos(a) * r)
    wirePoints.push(point)
    pos.push(point.x, point.y, point.z)
    randoms.push(rand())
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(randoms, 1))
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, strength: { value: 1 }, reveal: { value: 5 }, pixel: { value: 1 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute float seed; uniform float time, strength, reveal, pixel;
      varying float fire; varying float tint;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * p;
        float light = (0.86 + 0.14*sin(time*(1.1+seed)+seed*123.0));
        fire = strength * light * smoothstep(position.y-.35,position.y+.10,reveal);
        tint = seed;
        gl_PointSize = pixel * (14.0 + seed*11.0) * 9.0 / max(2.5, -p.z);
      }`,
    fragmentShader: `
      varying float fire; varying float tint;
      void main(){
        float r = length(gl_PointCoord-.5)*2.0;
        float core = exp(-r*r*132.)*.98;
        float halo = exp(-r*r*16.)*.47 + exp(-r*r*4.4)*.17;
        float alpha = (core+halo)*(1.-smoothstep(.67,1.,r))*fire;
        vec3 col = mix(vec3(1.,.55,.18),vec3(1.,.82,.46),tint*.7);
        gl_FragColor = vec4(mix(col,vec3(1.,.95,.76),min(1.,core)),alpha);
      }`,
  })
  const lights = new T.Points(geometry, material)
  lights.renderOrder = 3
  group.add(lights)
  const wire = new T.CatmullRomCurve3(wirePoints)
  mesh(group, new T.TubeGeometry(wire, 450, 0.008, 3, false), new T.MeshStandardMaterial({ color: 0x455237, roughness: 0.58 }))
  return { group, material }
}

function snowField(globe: boolean, count: number) {
  const r = random(globe ? 592 : 171)
  const seeds = Array.from({ length: count }, () => [r(), r(), r(), r(), r()])
  const geometry = new T.BufferGeometry()
  const positions = new Float32Array(count * 3)
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('flake', new T.Float32BufferAttribute(seeds.map(s => s[3]), 1))
  const material = new T.ShaderMaterial({
    uniforms: { alpha: { value: 0 }, pixels: { value: 1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float flake; varying float f; uniform float pixels;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * p;
        gl_PointSize = (1.6 + flake*4.0)*pixels*6.7/max(2.,-p.z);
        f = flake;
      }`,
    fragmentShader: `
      uniform float alpha; varying float f;
      void main(){
        float r = length(gl_PointCoord-.5)*2.;
        float a = (1.-smoothstep(.18+f*.24,1.,r))*(.45+f*.5)*alpha;
        gl_FragColor = vec4(.88,.92,1.,a);
      }`,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = globe ? 5 : 0
  if (!globe) points.material.depthTest = false
  return { geometry, positions, material, points, seeds }
}

function depthOfField() {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  const material = new T.ShaderMaterial({
    uniforms: { plate: { value: target.texture }, radius: { value: 0 }, texel: { value: new T.Vector2() } },
    depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 tex; void main() { tex=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 tex;
      uniform sampler2D plate;
      uniform vec2 texel;
      uniform float radius;
      void main() {
        vec2 delta=radius*texel;
        vec4 light=texture2D(plate,tex)*.24;
        light+=(texture2D(plate,tex+vec2(delta.x,0.))+texture2D(plate,tex-vec2(delta.x,0.)))*.12;
        light+=(texture2D(plate,tex+vec2(0.,delta.y))+texture2D(plate,tex-vec2(0.,delta.y)))*.12;
        light+=(texture2D(plate,tex+delta*.71)+texture2D(plate,tex-delta*.71)
          +texture2D(plate,tex+vec2(delta.x,-delta.y)*.71)+texture2D(plate,tex+vec2(-delta.x,delta.y)*.71))*.07;
        gl_FragColor=vec4(light.rgb/max(light.a,.0001),light.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=light.a;
      }`,
  })
  mesh(scene, new T.PlaneGeometry(2, 2), material)
  return { scene, camera, target, material }
}

export class WinterStage {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(33, 1, 0.1, 55)
  private display = new T.Group()
  private mount = new T.Group()
  private worldFocus = new T.Group()
  private materials = createMaterials()
  private ray = new T.Raycaster()
  private needle: T.Group
  private lighting = garland()
  private star: T.Group
  private starHalo: T.Sprite
  private topLight: T.PointLight
  private portraitLamp: T.PointLight
  private lens = depthOfField()
  private highlight = new T.PointLight(0xffce89, 0, 1.8, 2)
  private hemisphere = new T.HemisphereLight(0xffe4bc, 0x645141, 1.12)
  private key = new T.DirectionalLight(0xffc790, 2.35)
  private rim = new T.DirectionalLight(0xffd49a, 2.1)
  private fill = new T.DirectionalLight(0x9ec9ff, 1.3)
  private floorShadow: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private pmrem: T.WebGLRenderTarget
  private outside = snowField(false, compactDevice ? 140 : 280)
  private inside = snowField(true, compactDevice ? 260 : 520)
  private dome: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  private giftModels = Array.from({ length: 5 }, (_, i) => giftModel(i, this.materials))
  private giftPrint?: { index: number; url: string; mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; texture?: T.Texture }
  private figures = new Map<string, Hanging>()
  private requestedItems = new Set<string>()
  private hits: T.Object3D[] = []
  private library = new Map<string, T.Group>()
  private frame = 0
  private clock = 0
  private lastTime = 0
  private measured = 0
  private framesMeasured = 0
  private day = 0
  private zoom = 1
  private heightShift = 0
  private targetRotation = -0.07
  private selectedGift = -1
  private focusId?: string
  private depthBlur = 0
  private panel = false
  private pointer = new Map<number, T.Vector2>()
  private press?: { x: number; y: number; hit?: Hit; dragged: boolean }
  private hover?: Hit
  private resizeObserver: ResizeObserver
  private resources = new Set<T.Texture>()
  private low = compactDevice
  private pixel = 1
  private settings?: Settings
  editing?: 'ornament' | 'memory'
  blocked = false
  viewing = false
  ritual: number | undefined
  private loader = new T.TextureLoader()
  private outsideOpacity = 0
  private insideOpacity = 0
  private currentBias = 0.161
  private currentVerticalBias = 0
  private disposed = false

  constructor(private canvas: HTMLCanvasElement, private hooks: Hooks) {
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: !this.low, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0, 0)
    this.renderer.outputColorSpace = T.SRGBColorSpace
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = !this.low
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    const room = new RoomEnvironment()
    const generator = new T.PMREMGenerator(this.renderer)
    this.pmrem = generator.fromScene(room, 0.02)
    this.scene.environment = this.pmrem.texture
    this.scene.environmentIntensity = 0.54
    generator.dispose()
    room.dispose()

    this.scene.add(this.camera, this.display, this.worldFocus, this.hemisphere, this.key, this.rim, this.fill, this.highlight)
    this.key.position.set(-3.7, 6.8, 5)
    this.key.target.position.y = 2.15
    this.scene.add(this.key.target)
    this.key.castShadow = !this.low
    this.key.shadow.intensity = 0.56
    this.key.shadow.normalBias = 0.038
    this.key.shadow.bias = -0.0002
    this.key.shadow.mapSize.set(1024, 1024)
    const shadowCamera = this.key.shadow.camera
    shadowCamera.left = -2.9
    shadowCamera.right = 2.9
    shadowCamera.top = 3.6
    shadowCamera.bottom = -3.6
    shadowCamera.near = 1.5
    shadowCamera.far = 13
    shadowCamera.updateProjectionMatrix()
    this.rim.position.set(2.7, 3.1, -3)
    this.fill.position.set(4.5, 5.6, 0.5)
    const shadow = softTexture(false)
    this.resources.add(shadow)
    this.floorShadow = mesh(this.scene, new T.PlaneGeometry(6.85, 6.3), new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false, opacity: 0.7 }), 0.2, -0.103, -0.35)
    this.floorShadow.rotation.x = -Math.PI / 2
    const platform = pedestal(this.materials)
    platform.traverse(object => { if (object instanceof T.Mesh) object.receiveShadow = true })
    this.display.add(this.mount, platform)
    this.needle = pine(this.low ? 0.56 : 1, this.materials)
    this.needle.traverse(object => { if (object instanceof T.Mesh) object.castShadow = true })
    this.display.add(this.needle, this.lighting.group)

    this.star = new T.Group()
    this.star.position.set(0, 5.02, 0)
    this.display.add(this.star)
    mesh(this.star, starGeometry(0.365, 0.107), this.materials.paleGold)
    const cross = mesh(this.star, starGeometry(0.325, 0.09), this.materials.brass)
    cross.rotation.y = Math.PI / 2
    this.topLight = new T.PointLight(0xffc26b, 4, 2.1, 2)
    this.topLight.position.z = 0.22
    this.star.add(this.topLight)
    this.portraitLamp = new T.PointLight(0xffba72, 0, 2, 2)
    this.scene.add(this.portraitLamp)
    for (const light of [this.key, this.rim, this.hemisphere, this.fill, this.portraitLamp, this.highlight, this.topLight]) light.layers.enable(1)
    const glow = softTexture(true)
    this.resources.add(glow)
    this.starHalo = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }))
    this.starHalo.scale.setScalar(0.93)
    this.starHalo.material.opacity = 0.43
    this.starHalo.position.z = 0.07
    this.star.add(this.starHalo)
    this.star.userData.hit = { kind: 'star', id: 'star' } satisfies Hit
    this.hits.push(this.star)
    const positions = [[-1.44, 0.54, -0.28], [0.51, 1.68, -0.13], [1.43, 0.37, 0.29], [-0.83, 1.47, 0.11], [0.86, -1.27, -0.11]]
    this.giftModels.forEach((model, i) => {
      const [x, z, angle] = positions[i]
      model.group.position.set(x, 0.357, z)
      model.group.rotation.y = angle
      model.group.userData.hit = { kind: 'gift', id: String(i) } satisfies Hit
      this.display.add(model.group)
      model.group.traverse(object => { if (object instanceof T.Mesh) { object.castShadow = true; object.receiveShadow = true } })
      this.hits.push(model.group)
    })
    const letter = new T.Group()
    envelope(letter, this.materials)
    letter.position.set(-0.015, 0.399, 1.66)
    letter.scale.setScalar(1.29)
    letter.rotation.set(-1.25, 0.08, 0.19)
    letter.userData.hit = { kind: 'letter', id: 'letter' } satisfies Hit
    this.display.add(letter)
    this.hits.push(letter)

    this.camera.add(this.outside.points)
    this.scene.add(this.inside.points)
    this.dome = new T.Mesh(new T.SphereGeometry(1, 48, 28), new T.ShaderMaterial({
      uniforms: { alpha: { value: 0 } },
      side: T.FrontSide, transparent: true, depthWrite: false,
      vertexShader: `varying vec3 n; varying vec3 e; void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        n = normalize(normalMatrix*normal); e = normalize(-p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `uniform float alpha; varying vec3 n; varying vec3 e; void main(){
        float rim=pow(1.-max(0.,dot(normalize(n),normalize(e))),5.);
        float band=exp(-pow((n.x+.62)*11.,2.))*smoothstep(-.25,.65,n.y)*.06;
        gl_FragColor=vec4(.74,.84,.94,(rim*.39+band)*alpha);
      }`,
    }))
    this.dome.position.y = 2.55
    this.dome.scale.set(2.42, 2.95, 2.42)
    this.dome.renderOrder = 8
    this.scene.add(this.dome)

    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(canvas)
    this.resize()
    canvas.addEventListener('pointerdown', this.pointerdown)
    canvas.addEventListener('pointermove', this.pointermove)
    canvas.addEventListener('pointerup', this.pointerup)
    canvas.addEventListener('pointercancel', this.pointercancel)
    canvas.addEventListener('pointerleave', this.pointerleave)
    canvas.addEventListener('wheel', this.wheel, { passive: false })
    canvas.addEventListener('webglcontextlost', this.lost)
    this.frame = requestAnimationFrame(this.render)
  }

  private lost = (event: Event) => { event.preventDefault(); this.hooks.unavailable() }
  private resize = () => {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1
    this.pixel = Math.min(window.devicePixelRatio, this.low ? 1.02 : 1.5)
    this.renderer.setPixelRatio(this.pixel)
    this.renderer.setSize(w, h, false)
    this.lens.target.setSize(Math.ceil(w * 0.83), Math.ceil(h * 0.83))
    this.lens.material.uniforms.texel.value.set(1 / this.lens.target.width, 1 / this.lens.target.height)
    this.camera.aspect = w / h
    this.applyBias(w, h, this.currentBias, this.currentVerticalBias)
  }
  private applyBias(w: number, h: number, horizontal: number, vertical: number) {
    this.camera.setViewOffset(w, h, -w * horizontal, -h * vertical, w, h)
  }

  setSettings(settings: Settings) { this.settings = settings }
  setGiftPhoto(index: number, url?: string) {
    if (this.giftPrint?.index === index && this.giftPrint.url === url) return
    if (this.giftPrint) {
      this.giftPrint.mesh.removeFromParent()
      this.giftPrint.mesh.geometry.dispose()
      this.giftPrint.mesh.material.dispose()
      this.giftPrint.texture?.dispose()
      this.giftPrint = undefined
    }
    const model = this.giftModels[index]
    if (!model || !url) return
    const print = mesh(model.content, new T.PlaneGeometry(0.32, 0.21), new T.MeshBasicMaterial({ color: 0xf3eadb }), 0, 0, 0.044)
    const entry: NonNullable<WinterStage['giftPrint']> = { index, url, mesh: print }
    this.giftPrint = entry
    this.loader.load(url, texture => {
      if (this.disposed || this.giftPrint !== entry) { texture.dispose(); return }
      const aspect = texture.image.width / texture.image.height
      texture.colorSpace = T.SRGBColorSpace
      print.scale.set(Math.min(1, aspect / (0.32 / 0.21)), Math.min(1, (0.32 / 0.21) / aspect), 1)
      print.material.map = texture
      print.material.color.set(0xffffff)
      print.material.needsUpdate = true
      entry.texture = texture
    }, undefined, () => {})
  }
  setView(options: { panel: boolean; editing?: 'ornament' | 'memory'; blocked: boolean; viewing: boolean; gift: number; focus?: string; ritual?: number }) {
    this.panel = options.panel
    this.editing = options.editing
    this.blocked = options.blocked
    this.viewing = options.viewing
    this.selectedGift = options.gift
    if (options.focus && options.focus !== this.focusId) {
      const item = this.figures.get(options.focus)
      if (item) {
        const current = this.display.rotation.y + item.data.angle
        const visibleAngle = Math.atan2(Math.sin(current), Math.cos(current))
        const correction = clamp(visibleAngle, -0.72, 0.72) - visibleAngle
        this.targetRotation = this.display.rotation.y + correction
      }
    }
    this.focusId = options.focus
    this.ritual = options.ritual
    if ((options.blocked || options.focus) && this.hover) this.pointerleave()
  }

  private updatePlacement(item: Hanging, data: Memory | Ornament) {
    const radius = treeRadius(data.y) * 0.93 + ('frame' in data ? 0.17 : 0.106)
    item.home.set(Math.sin(data.angle) * radius, data.y, Math.cos(data.angle) * radius)
    item.data = data
  }

  setItems(memories: Memory[], ornaments: Ornament[]) {
    const next = [...ornaments, ...memories]
    this.requestedItems = new Set(next.map(item => item.id))
    for (const [id, item] of this.figures) {
      if (!this.requestedItems.has(id) && item.focus <= 0.004) this.removeItem(id, item)
    }
    for (const item of next) {
      const ref = 'frame' in item ? item.frame + item.thumb : item.kind
      const existing = this.figures.get(item.id)
      if (existing?.ref === ref) {
        this.updatePlacement(existing, item)
        continue
      }
      if (existing) this.removeItem(item.id, existing)
      const root = new T.Group()
      const hanging: Hanging = { root, body: new T.Group(), home: v(), data: item, ref, focus: 0 }
      if ('frame' in item) {
        const model = photoFrame(item.frame, this.materials)
        hanging.body = model.group
        this.loader.load(item.thumb, texture => {
          if (this.disposed || this.figures.get(item.id) !== hanging) { texture.dispose(); return }
          texture.colorSpace = T.SRGBColorSpace
          texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
          const ratio = texture.image.width / texture.image.height
          if (ratio > model.aspect) {
            texture.repeat.x = model.aspect / ratio
            texture.offset.x = (1 - texture.repeat.x) / 2
          } else {
            texture.repeat.y = ratio / model.aspect
            texture.offset.y = (1 - texture.repeat.y) / 2
          }
          model.material.color.setHex(0xffffff)
          model.material.map = texture
          model.material.emissiveMap = texture
          model.material.needsUpdate = true
          hanging.texture = texture
        }, undefined, () => {})
      } else {
        let model = this.library.get(item.kind)
        if (!model) {
          model = ornament(item.kind, this.materials)
          this.library.set(item.kind, model)
        }
        hanging.body = model.clone(true)
      }
      root.add(hanging.body)
      root.userData.hit = { kind: 'frame' in item ? 'memory' : 'ornament', id: item.id }
      this.updatePlacement(hanging, item)
      root.position.copy(hanging.home)
      this.mount.add(root)
      this.hits.push(root)
      this.figures.set(item.id, hanging)
    }
  }

  private removeItem(id: string, item: Hanging) {
    item.root.removeFromParent()
    this.hits.splice(this.hits.indexOf(item.root), 1)
    this.figures.delete(id)
    item.texture?.dispose()
    if ('frame' in item.data) {
      const shared = new Set<T.Material>(Object.values(this.materials))
      item.body.traverse(object => {
        if (object instanceof T.Mesh || object instanceof T.LineSegments) {
          if (object.geometry.type !== 'BoxGeometry' && object.geometry.type !== 'SphereGeometry') object.geometry.dispose()
          if (!shared.has(object.material)) object.material.dispose()
        }
      })
    }
  }

  nudge(amount: number) { this.targetRotation += amount }
  changeZoom(amount: number) { this.zoom = clamp(this.zoom + amount, 0.74, 1.31) }
  resetView() { this.zoom = 1; this.targetRotation = -0.07; this.heightShift = 0 }

  private pick(x: number, y: number): Hit | undefined {
    const rect = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new T.Vector2((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2), this.camera)
    const subject = this.ray.intersectObjects(this.hits, true).find(result => {
      let node: T.Object3D | null = result.object
      while (node && !node.userData.hit) node = node.parent
      const hit = node?.userData.hit as Hit | undefined
      if (!hit) return false
      if (hit.kind === 'ornament' || hit.kind === 'memory') {
        if (this.ray.ray.distanceToPoint(v(0, clamp(result.point.y, 0.8, 4.5), 0)) < treeRadius(result.point.y) * 0.69) {
          const center = v(0, result.point.y, 0)
          if (center.distanceTo(this.camera.position) + 0.18 < result.distance) return false
        }
        return hit.kind === 'memory' || this.editing === hit.kind
      }
      return true
    })
    let target = subject?.object
    while (target && !target.userData.hit) target = target.parent ?? undefined
    return target?.userData.hit
  }

  private pointerdown = (event: PointerEvent) => {
    if (event.button !== 0 && event.pointerType === 'mouse' || this.blocked || this.focusId || this.ritual !== undefined) return
    this.pointer.set(event.pointerId, new T.Vector2(event.clientX, event.clientY))
    this.canvas.setPointerCapture(event.pointerId)
    this.press = this.pointer.size === 1 ? { x: event.clientX, y: event.clientY, hit: this.pick(event.clientX, event.clientY), dragged: false } : undefined
    this.canvas.style.cursor = 'grabbing'
    if (this.press?.hit && this.editing === this.press.hit.kind) this.hooks.select(this.press.hit)
  }
  private pointermove = (event: PointerEvent) => {
    const last = this.pointer.get(event.pointerId)
    if (last) {
      const dx = event.clientX - last.x, dy = event.clientY - last.y
      if (this.press && Math.hypot(this.press.x - event.clientX, this.press.y - event.clientY) > 5) this.press.dragged = true
      if (this.pointer.size === 2) {
        const other = [...this.pointer.entries()].find(([id]) => id !== event.pointerId)?.[1]
        if (other) this.changeZoom((Math.hypot(event.clientX - other.x, event.clientY - other.y) - last.distanceTo(other)) * 0.003)
      } else if (this.press?.dragged) {
        const hit = this.press.hit
        const entry = hit && hit.kind === this.editing ? this.figures.get(hit.id) : undefined
        if (entry && hit) {
          const data = entry.data
          const facing = Math.sin(this.display.rotation.y + data.angle)
          const y = clamp(data.y - dy * 0.0095 * this.zoom, 0.84, 4.29)
          const angle = data.angle + dx * 0.0105 / Math.max(0.4, treeRadius(y)) * (facing > 0.90 ? 0.61 : 1)
          this.updatePlacement(entry, { ...data, y, angle })
          this.hooks.move(hit.id, { y, angle })
        } else {
          this.nudge(dx * 0.0095)
          this.heightShift = clamp(this.heightShift + dy * 0.006, -1.25, 1.45)
        }
      }
      last.set(event.clientX, event.clientY)
      return
    }
    if (this.blocked || this.focusId || this.ritual !== undefined || event.pointerType !== 'mouse') return
    const hit = this.pick(event.clientX, event.clientY)
    this.hover = hit
    this.canvas.style.cursor = hit ? 'pointer' : 'grab'
    this.hooks.hover(hit, event.clientX, event.clientY)
  }
  private pointerup = (event: PointerEvent) => {
    const press = this.press
    this.pointer.delete(event.pointerId)
    this.press = undefined
    this.canvas.style.cursor = 'grab'
    if (press?.hit && !press.dragged && press.hit.kind !== this.editing) this.hooks.select(press.hit)
  }
  private pointercancel = (event: PointerEvent) => { this.pointer.delete(event.pointerId); this.press = undefined }
  private pointerleave = () => { this.hover = undefined; this.hooks.hover(undefined, 0, 0) }
  private wheel = (event: WheelEvent) => {
    if (this.blocked || this.focusId || this.ritual !== undefined) return
    event.preventDefault()
    this.changeZoom(event.deltaY * 0.0008)
  }

  private animateSnow(delta: number, time: number, width: number, height: number, amount: number, globe: boolean) {
    const set = globe ? this.inside : this.outside
    const density = globe ? this.insideOpacity : this.outsideOpacity
    const visible = density > 0.003
    set.points.visible = visible
    if (!visible) return
    set.material.uniforms.alpha.value = density
    set.material.uniforms.pixels.value = this.pixel
    const count = Math.floor(set.seeds.length * (amount === 3 ? 1 : amount === 2 ? 0.61 : 0.34))
    const fittedW = Math.max(width, height * 1.777)
    const fittedH = Math.max(height, width / 1.777)
    const left = (width - fittedW) * setPosition(width)
    const top = (height - fittedH) * 0.5
    const fov = Math.tan(this.camera.fov * Math.PI / 360)
    for (let i = 0; i < count; i++) {
      const [a, b, c, d, e] = set.seeds[i]
      const t = ((b - time * (0.048 + e * 0.091)) % 1 + 1) % 1
      const wind = Math.sin(time * (0.47 + d * 0.23) + a * 31)
      if (globe) {
        const y = 0.14 + t * 5.42
        const spread = Math.sqrt(Math.max(0.02, 1 - Math.pow((y - 2.65) / 3.1, 2))) * 2.27
        const r = Math.sqrt(c) * spread
        set.positions[i * 3] = Math.sin(a * TAU) * r + wind * 0.071
        set.positions[i * 3 + 1] = y
        set.positions[i * 3 + 2] = Math.cos(a * TAU) * r
      } else {
        const y = 0.075 + (1 - t) * 0.49
        const arch = Math.min(1, Math.sqrt((y - 0.05) / 0.18))
        const x = 0.844 + ((a - 0.5) * 0.12 + wind * 0.006) * arch
        const depth = 5 + c * 9
        const sx = ((left + x * fittedW) / width - 0.5 - this.currentBias) * 2
        const sy = (0.5 + this.currentVerticalBias - (top + y * fittedH) / height) * 2
        set.positions[i * 3] = sx * depth * fov * this.camera.aspect
        set.positions[i * 3 + 1] = sy * depth * fov
        set.positions[i * 3 + 2] = -depth
      }
    }
    set.geometry.setDrawRange(0, count)
    set.geometry.attributes.position.needsUpdate = true
    void delta
  }

  private render = (now: number) => {
    this.frame = requestAnimationFrame(this.render)
    if (document.hidden) { this.lastTime = 0; return }
    const elapsed = this.lastTime ? (now - this.lastTime) / 1000 : 1 / 60
    this.lastTime = now
    const delta = Math.min(0.05, elapsed)
    const time = this.clock += delta
    if (time > 2 && time < 10 && !this.low && elapsed > 0.006 && elapsed < 0.15) {
      this.measured += elapsed
      this.framesMeasured++
      if (this.framesMeasured === 75 && this.measured / 75 > 0.034) {
        this.low = true
        this.renderer.shadowMap.enabled = false
        this.resize()
      }
    }
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight
    const stageBias = layoutBias(width, height)
    const verticalBiasTarget = verticalBias(width, height)
    const ritual = this.ritual === undefined ? -1 : (now - this.ritual) / 1000
    const activeRitual = ritual >= 0
    const settings = this.settings
    const focused = this.focusId && this.figures.get(this.focusId)
    const instant = noMotion ? 1 : smoother(delta, 3.3)
    this.day += ((activeRitual ? 0 : Number(settings?.day)) || 0) * instant - this.day * instant
    const dark = activeRitual ? T.MathUtils.smoothstep(ritual, 0, 2) * (1 - T.MathUtils.smoothstep(ritual, 4, 8)) : 0
    this.hemisphere.intensity = T.MathUtils.lerp(0.75, 1.77, this.day) * (1 - dark * 0.68)
    this.key.intensity = T.MathUtils.lerp(1.72, 2.82, this.day) * (1 - dark * 0.73)
    this.key.color.setHex(0xffc68c).lerp(colorDay, this.day)
    this.rim.intensity = T.MathUtils.lerp(2.15, 1.4, this.day) * (1 - dark * 0.57)
    this.fill.intensity = T.MathUtils.lerp(0.83, 1.58, this.day) * (1 - dark * 0.66)
    this.floorShadow.material.opacity = 0.82 - this.day * 0.15
    this.scene.environmentIntensity = T.MathUtils.lerp(0.59, 0.82, this.day)
    this.topLight.intensity = (1.1 + Math.sin(time * 1.8) * 0.23 + (activeRitual ? T.MathUtils.smoothstep(ritual, 5.7, 7.5) * 10 : 0)) * (1 - this.day * 0.75)
    this.starHalo.material.opacity = (0.22 + Math.sin(time * 1.4) * 0.055 + (activeRitual ? T.MathUtils.smoothstep(ritual, 5.5, 7.8) * 0.59 : 0)) * (1 - this.day * 0.77)
    const u = this.lighting.material.uniforms
    u.time.value = noMotion ? 0 : time
    u.strength.value = T.MathUtils.lerp(1.53, 0.46, this.day)
    u.reveal.value = activeRitual ? T.MathUtils.lerp(0.43, 5.38, T.MathUtils.smoothstep(ritual, 1.2, 6.2)) : 5.55
    u.pixel.value = this.pixel

    if (!noMotion && ((settings?.rotate && !this.pointer.size && !this.hover && !this.blocked && !focused && !this.editing && !activeRitual))) {
      this.targetRotation += delta * 0.036
    }
    if (!noMotion && activeRitual && ritual > 2.3) this.targetRotation += delta * 0.235 * T.MathUtils.smoothstep(ritual, 2.3, 5.2)
    this.display.rotation.y += (this.targetRotation - this.display.rotation.y) * smoother(delta, 8.7)
    this.display.updateMatrixWorld(true)

    const portrait = focused ? focused.home.clone().applyMatrix4(this.display.matrixWorld) : undefined
    const wide = width > 760
    const fit = Math.max(1, 0.69 / Math.max(this.camera.aspect, 0.25))
    const stageDistance = (wide ? 11.55 : verticalBiasTarget ? 11.55 : 11.35) * fit
    const cameraDistance = stageDistance * this.zoom + (activeRitual ? 0.9 * T.MathUtils.smoothstep(ritual, 0, 3) : 0)
    const cameraPose = portrait ? v(portrait.x * 0.67, 3.35 + portrait.y * 0.12, cameraDistance * 0.79) :
      v(0, (wide ? 3.75 : 3.58) + this.heightShift + (activeRitual ? Math.sin(ritual * 0.23) * 0.48 : 0), cameraDistance)
    const target = portrait ? v(portrait.x * 0.42, 2.31 + portrait.y * 0.1, 0) : v(0, wide ? 2.61 : 2.64, 0)
    if (this.lastTime && this.camera.position.z === 0) this.camera.position.copy(cameraPose)
    this.camera.position.lerp(cameraPose, noMotion ? 1 : smoother(delta, 3.25))
    this.camera.lookAt(target)
    const wantedBias = this.viewing || activeRitual || focused ? 0 : this.panel ? stageBias * 0.32 : stageBias
    this.currentBias += (wantedBias - this.currentBias) * instant
    const targetVertical = this.viewing || activeRitual || focused ? 0 : verticalBiasTarget
    this.currentVerticalBias += (targetVertical - this.currentVerticalBias) * instant
    this.applyBias(width || 1, height || 1, this.currentBias, this.currentVerticalBias)
    this.camera.updateMatrixWorld()

    this.highlight.intensity = 0
    this.portraitLamp.intensity = 0
    const highlighted = activeRitual && ritual > 5.6 ? Math.floor((ritual - 5.6) / 1.05) : -1
    let memoryIndex = 0
    for (const [id, item] of this.figures) {
      const active = id === this.focusId
      const memory = 'frame' in item.data
      if (memory) memoryIndex++
      item.focus += (Number(active) - item.focus) * (noMotion ? 1 : smoother(delta, active ? 3.8 : 4.8))
      const lifting = item.focus > 0.004
      if (!lifting && !this.requestedItems.has(id)) {
        this.removeItem(id, item)
        continue
      }
      if (lifting && item.root.parent !== this.worldFocus) {
        this.worldFocus.add(item.root)
        item.root.traverse(object => object.layers.set(1))
      }
      if (!lifting && item.root.parent !== this.mount) {
        this.mount.add(item.root)
        item.root.traverse(object => object.layers.set(0))
      }
      const data = item.data
      const hovered = id === this.hover?.id
      if (lifting) {
        const pose = item.home.clone().applyMatrix4(this.display.matrixWorld)
        const displayOffset = new T.Vector3(wide ? -1.42 : 0, wide ? 0.03 : 0.33, -3.82)
        this.camera.localToWorld(displayOffset)
        item.root.position.copy(pose.lerp(displayOffset, item.focus))
        const from = new T.Quaternion().setFromEuler(new T.Euler(0, data.angle + this.display.rotation.y, data.turn))
        item.root.quaternion.copy(from.slerp(this.camera.quaternion, item.focus))
        item.root.scale.setScalar(data.scale * (1 + item.focus * (wide ? 0.83 : 0.4)))
        this.portraitLamp.position.copy(item.root.position).add(v(0, 0.35, 0.75))
        this.portraitLamp.intensity = item.focus * 2.8
      } else {
        item.root.position.copy(item.home)
        item.root.rotation.set(0, data.angle, data.turn)
        item.root.scale.setScalar(data.scale)
      }
      const swing = noMotion ? 0 : Math.sin(time * (hovered ? 3.8 : 1.38) + data.angle * 4.82) * (hovered ? 0.115 : 0.022) * (1 - item.focus)
      item.body.rotation.z += (swing - item.body.rotation.z) * smoother(delta, 8)
      item.body.rotation.y = swing * 0.63
      if (hovered || memory && highlighted % Math.max(1, this.figures.size) === memoryIndex - 1) {
        this.highlight.position.copy(item.home).applyMatrix4(this.display.matrixWorld).add(v(0, 0.18, 0.46))
        this.highlight.intensity = hovered ? 0.87 : 3.5 * Math.sin(((ritual - 5.6) % 1.05) / 1.05 * Math.PI)
      }
    }

    this.giftModels.forEach((gift, i) => {
      gift.opened += (Number(this.selectedGift === i) - gift.opened) * (noMotion ? 1 : smoother(delta, 3.2))
      const lid = T.MathUtils.smoothstep(gift.opened, 0.17, 0.98)
      gift.lid.position.y = gift.closedY + lid * 0.63
      gift.lid.position.z = -lid * 0.18
      gift.lid.rotation.x = -lid * 1.14
      gift.lid.rotation.z = lid * 0.19
      const untying = T.MathUtils.smoothstep(gift.opened, 0.04, 0.47)
      gift.ribbons.scale.set(1 + untying * 0.52, Math.max(0.11, 1 - untying * 0.73), 1)
      gift.ribbons.rotation.z = untying * 0.72
      const reveal = T.MathUtils.smoothstep(gift.opened, 0.29, 0.98)
      gift.content.visible = reveal > 0.04
      gift.content.position.set(0, 0.09 + reveal * (gift.closedY + 0.04), reveal * 0.135)
      gift.content.rotation.set(-0.81 + reveal * 0.68, Math.sin(time * 1.24 + i) * 0.07 * reveal, -0.14 * reveal)
    })

    const globe = settings?.globe ?? false
    const amount = activeRitual && ritual > 3 ? Math.max(2, settings?.snow ?? 0) : settings?.snow ?? 0
    this.outsideOpacity += ((amount && (!globe || activeRitual) ? 0.78 : 0) - this.outsideOpacity) * instant
    this.insideOpacity += ((globe && amount ? 0.91 : 0) - this.insideOpacity) * instant
    this.dome.material.uniforms.alpha.value += (Number(globe) - this.dome.material.uniforms.alpha.value) * instant
    this.dome.visible = this.dome.material.uniforms.alpha.value > 0.002
    this.animateSnow(delta, time, width, height, amount, false)
    this.animateSnow(delta, time, width, height, amount, true)
    this.depthBlur += (Number(Boolean(focused)) - this.depthBlur) * instant
    this.draw()
  }

  private draw() {
    const { renderer, camera, scene, lens } = this
    if (this.depthBlur > 0.012) {
      lens.material.uniforms.radius.value = this.depthBlur * (this.low ? 3.4 : 5.2)
      renderer.setRenderTarget(lens.target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(lens.scene, lens.camera)
    } else {
      renderer.render(scene, camera)
    }
    if (this.worldFocus.children.length) {
      renderer.autoClear = false
      renderer.clearDepth()
      camera.layers.set(1)
      renderer.render(scene, camera)
      camera.layers.set(0)
      renderer.autoClear = true
    }
  }

  async snapshot(options: Snapshot) {
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight
    const ratio = Math.min(2.5, 4096 / Math.max(width, height))
    const image = new Image()
    image.src = media(this.settings?.day ? 'room-day.jpg' : 'room-night.jpg')
    await image.decode()
    const output = document.createElement('canvas')
    output.width = Math.round(width * ratio)
    output.height = Math.round(height * ratio)
    const ctx = output.getContext('2d')!
    const w = output.width, h = output.height
    const cover = Math.max(w / image.width, h / image.height)
    const iw = image.width * cover, ih = image.height * cover
    ctx.drawImage(image, (w - iw) * setPosition(width), (h - ih) / 2, iw, ih)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    try {
      this.draw()
      ctx.drawImage(this.canvas, 0, 0, w, h)
    } finally { this.resize() }
    ctx.strokeStyle = 'rgba(215,183,122,.6)'
    ctx.strokeRect(w * 0.026, h * 0.042, w * 0.948, h * 0.916)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#f3eadb'
    ctx.shadowColor = 'rgba(20,13,9,.8)'
    ctx.shadowBlur = ratio * 4
    const textY = width > 760 ? h * 0.34 : h * 0.14
    if (options.year) {
      ctx.font = `italic ${Math.round(h * 0.04)}px Georgia`
      ctx.fillText('Christmas · 2026', w * 0.08, textY)
    }
    if (options.title) {
      ctx.font = `${Math.round(h * 0.061)}px "Songti SC", "Noto Serif CJK SC", serif`
      ctx.fillText(options.caption || '把今年挂在树上', w * 0.08, textY + h * 0.078, w * 0.45)
    }
    if (options.greeting) {
      ctx.font = `${Math.round(h * 0.034)}px "Songti SC", serif`
      ctx.fillText(options.greeting, w * 0.08, h * 0.883, w * 0.84)
    }
    return new Promise<Blob>((resolve, reject) => output.toBlob(blob => blob ? resolve(blob) : reject(new Error('截图生成失败')), 'image/png'))
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointerdown', this.pointerdown)
    this.canvas.removeEventListener('pointermove', this.pointermove)
    this.canvas.removeEventListener('pointerup', this.pointerup)
    this.canvas.removeEventListener('pointercancel', this.pointercancel)
    this.canvas.removeEventListener('pointerleave', this.pointerleave)
    this.canvas.removeEventListener('wheel', this.wheel)
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    for (const [id, item] of this.figures) this.removeItem(id, item)
    this.setGiftPhoto(-1)
    const disposeTree = (root: T.Object3D) => root.traverse(object => {
      if (object instanceof T.Mesh || object instanceof T.Points || object instanceof T.LineSegments) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          if (material.map) this.resources.add(material.map)
          material.dispose()
        }
      }
    })
    disposeTree(this.scene)
    disposeTree(this.lens.scene)
    this.lens.target.dispose()
    this.library.forEach(disposeTree)
    this.starHalo.material.dispose()
    this.resources.forEach(texture => texture.dispose())
    this.pmrem.dispose()
    this.renderer.dispose()
  }
}

const colorDay = new T.Color(0xffe8ce)
