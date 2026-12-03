import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { treeRadius, type Frame, type OrnamentType } from './data'

export const TAU = Math.PI * 2
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const color = (hex: number) => new T.Color(hex)
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const boxGeo = new T.BoxGeometry(1, 1, 1)
const sphereGeo = new T.SphereGeometry(1, 18, 12)
const smallSphere = new T.SphereGeometry(1, 9, 6)

export function mesh<M extends T.Material>(group: T.Object3D, geometry: T.BufferGeometry, material: M, x = 0, y = 0, z = 0) {
  const item = new T.Mesh(geometry, material)
  item.position.set(x, y, z)
  group.add(item)
  return item
}
export function box(group: T.Object3D, material: T.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
  const item = mesh(group, boxGeo, material, x, y, z)
  item.scale.set(w, h, d)
  return item
}
const ball = (group: T.Object3D, material: T.Material, r: number, x = 0, y = 0, z = 0, detailed = false) =>
  mesh(group, detailed ? sphereGeo : smallSphere, material, x, y, z).scale.setScalar(r)
function tube(group: T.Object3D, material: T.Material, points: T.Vector3[], radius: number, segments = 16) {
  return mesh(group, new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, radius, 5, false), material)
}
const torus = (group: T.Object3D, material: T.Material, r: number, t: number, x = 0, y = 0, z = 0) =>
  mesh(group, new T.TorusGeometry(r, t, 7, 32), material, x, y, z)

function combine(group: T.Group) {
  group.updateMatrixWorld(true)
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  for (const child of group.children) {
    if (!(child instanceof T.Mesh) || Array.isArray(child.material)) continue
    const list = batches.get(child.material) ?? []
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()
    geo.applyMatrix4(child.matrix)
    list.push(geo)
    batches.set(child.material, list)
    if (child.geometry !== boxGeo && child.geometry !== sphereGeo && child.geometry !== smallSphere) child.geometry.dispose()
  }
  group.clear()
  for (const [material, geometries] of batches) {
    mesh(group, mergeGeometries(geometries), material)
    geometries.forEach(geometry => geometry.dispose())
  }
  return group
}

function grain() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const context = canvas.getContext('2d')!
  context.fillStyle = '#996748'
  context.fillRect(0, 0, 512, 128)
  const rand = random(352)
  for (let y = 0; y < 178; y++) {
    const b = 45 + Math.round(rand() * 75)
    context.strokeStyle = `rgba(${b + 45},${b + 4},${Math.round(b * 0.53)},0.28)`
    context.lineWidth = 0.25 + rand() * 1.2
    context.beginPath()
    for (let x = 0; x <= 512; x += 8) {
      const line = (y * 0.81) + Math.sin(x * 0.027 + y * 0.081) * 1.4 + Math.sin(x * 0.012 + y * 0.4) * 2
      if (x === 0) context.moveTo(x, line)
      else context.lineTo(x, line)
    }
    context.stroke()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createMaterials() {
  const metal = (c: number, roughness = 0.3) => new T.MeshStandardMaterial({ color: c, metalness: 0.83, roughness, envMapIntensity: 1.1 })
  const matte = (c: number, roughness = 0.83) => new T.MeshStandardMaterial({ color: c, roughness })
  return {
    brass: metal(0xe6b665), paleGold: metal(0xffd794, 0.22), darkGold: metal(0xa26c35, 0.39),
    cord: metal(0xab7c46, 0.48), silver: metal(0xc4d4df, 0.24),
    wood: new T.MeshStandardMaterial({ color: 0x654231, roughness: 0.56, map: grain() }),
    red: new T.MeshPhysicalMaterial({ color: 0xa8242d, metalness: 0.49, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.13 }),
    velvet: new T.MeshPhysicalMaterial({ color: 0x791827, roughness: 0.79, sheen: 1, sheenColor: color(0xc35d66), sheenRoughness: 0.56, side: T.DoubleSide }),
    burgundy: matte(0x6d222c), green: matte(0x31533d), blue: matte(0x33465e),
    cream: matte(0xe6cfa6), ivory: matte(0xf9e7c7), cookie: matte(0xba713e),
    pearl: new T.MeshPhysicalMaterial({ color: 0xffe8c3, roughness: 0.24, metalness: 0.16, clearcoat: 0.85, iridescence: 0.26 }),
    glass: new T.MeshPhysicalMaterial({ color: 0xe3f2ff, roughness: 0.085, metalness: 0.26, transparent: true, opacity: 0.34, depthWrite: false, clearcoat: 1 }),
    gem: new T.MeshPhysicalMaterial({ color: 0xe4f7ff, roughness: 0.13, metalness: 0.27, transparent: true, opacity: 0.32, depthWrite: false, clearcoat: 1 }),
  }
}
export type Materials = ReturnType<typeof createMaterials>

export function pine(quality: number, materials: Materials) {
  const group = new T.Group()
  const rand = random(12077)
  const green = [0x1d3627, 0x305435, 0x45623b, 0x2a4d35, 0x51683d, 0x244733, 0x3b583e].map(color)
  const needles: number[] = [], shades: number[] = []
  const branchGeos: T.BufferGeometry[] = []
  const up = vec(0, 1, 0)
  const trunk = mesh(group, new T.CylinderGeometry(0.035, 0.142, 4.36, 11), materials.wood, 0, 2.67)
  trunk.rotation.z = 0.014
  function stick(start: T.Vector3, end: T.Vector3, radius: number) {
    const axis = end.clone().sub(start)
    const geometry = new T.CylinderGeometry(radius * 0.46, radius, axis.length(), 5)
    geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    const center = start.clone().lerp(end, 0.5)
    geometry.translate(center.x, center.y, center.z)
    branchGeos.push(geometry)
  }

  function spray(start: T.Vector3, end: T.Vector3, size: number, shade: number, count: number, wood: boolean) {
    const direction = end.clone().sub(start).normalize()
    const lateral = direction.clone().cross(up).normalize()
    const vertical = lateral.clone().cross(direction).normalize()
    const point = vec(), tip = vec(), across = vec(), ridge = vec()
    if (wood) stick(start, end, size * 0.047)
    for (let i = 0; i < count; i++) {
      const u = (i + rand() * 0.7) / count
      point.copy(start).lerp(end, u)
      tip.copy(point)
      const a = i * 2.399963 + rand() * 0.54
      const length = size * (0.61 + rand() * 0.71) * (1 - 0.53 * u)
      tip.addScaledVector(lateral, Math.cos(a) * length)
      tip.addScaledVector(vertical, Math.sin(a) * length * 0.85 + length * 0.12)
      tip.addScaledVector(direction, length * (0.38 + rand() * 0.58))
      across.copy(tip).sub(point).cross(direction).normalize().multiplyScalar(length * 0.084 + 0.001)
      ridge.copy(point).lerp(tip, 0.25).addScaledVector(vertical, length * 0.035)
      needles.push(
        point.x - across.x, point.y - across.y, point.z - across.z, ridge.x, ridge.y, ridge.z, tip.x, tip.y, tip.z,
        ridge.x, ridge.y, ridge.z, point.x + across.x, point.y + across.y, point.z + across.z, tip.x, tip.y, tip.z,
      )
      const tint = green[(shade + Math.floor(rand() * 3)) % green.length]
      const root = 0.54 + rand() * 0.34
      const tipLight = 0.88 + rand() * 0.25
      for (const power of [root, root * 1.16, tipLight, root * 1.05, root * 0.89, tipLight]) {
        shades.push(tint.r * power, tint.g * power, tint.b * power)
      }
    }
  }

  for (let tier = 0; tier < 13; tier++) {
    const height = 0.87 + tier * 0.305
    const around = 16 - Math.floor(tier * 0.69)
    for (let j = 0; j < around; j++) {
      const angle = (j + rand() * 0.43) * TAU / around + tier * 0.83
      const radial = vec(Math.sin(angle), 0, Math.cos(angle))
      const lateral = vec(Math.cos(angle), 0, -Math.sin(angle))
      const y = height + (rand() - 0.5) * 0.27
      const length = treeRadius(y) * (0.73 + rand() * 0.26 + Math.sin(angle * 2.8 + tier) * 0.045)
      const start = vec(0, y + 0.14, 0)
      const middle = radial.clone().multiplyScalar(length * 0.58).add(vec(0, y + 0.03, 0))
      const end = radial.clone().multiplyScalar(length).add(vec(0, y - 0.075 + rand() * 0.17, 0))
      end.addScaledVector(lateral, (rand() - 0.5) * length * 0.20)
      const shade = Math.floor(rand() * green.length)
      stick(start, middle, Math.max(0.013, length * 0.024))
      spray(middle, end, 0.115 + length * 0.071, shade, Math.round(45 * quality), true)
      for (let i = 0; i < 12; i++) {
        const offset = 0.14 + i * 0.064
        const root = offset < 0.58 ? start.clone().lerp(middle, offset / 0.58) : middle.clone().lerp(end, (offset - 0.58) / 0.42)
        const size = (1 - offset * 0.83) * length
        const outer = root.clone().addScaledVector(lateral, (i % 2 ? 1 : -1) * size * (0.26 + rand() * 0.19))
        outer.addScaledVector(radial, size * (0.26 + rand() * 0.22))
        outer.y += (rand() - 0.23) * (0.12 + size * 0.22)
        spray(root, outer, 0.095 + Math.pow(size, 0.8) * 0.082, shade, Math.round(30 * quality), i % 3 === 0)
        if (i < 10) {
          const base = root.clone().lerp(outer, 0.43)
          const secondary = base.clone().addScaledVector(radial, size * 0.24).addScaledVector(lateral, (i % 2 ? 1 : -1) * size * 0.11)
          secondary.y += (rand() - 0.28) * 0.17
          spray(base, secondary, 0.083 + size * 0.047, (shade + 2) % 7, Math.round(19 * quality), false)
        }
      }
    }
  }
  for (let i = 0; i < 27; i++) {
    const y = 4.53 + rand() * 0.28
    const a = rand() * TAU
    const r = (4.89 - y) * (0.4 + rand() * 0.75)
    spray(vec(0, y, 0), vec(Math.sin(a) * r, y + 0.11, Math.cos(a) * r), 0.105, i % 7, 22, false)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(needles, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  geo.computeVertexNormals()
  const foliage = mesh(group, geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89, side: T.DoubleSide }))
  foliage.receiveShadow = true
  mesh(group, mergeGeometries(branchGeos), materials.wood)
  branchGeos.forEach(geometry => geometry.dispose())
  return group
}

function shapeGeometry(shape: T.Shape, thickness: number, bevel: number) {
  const geometry = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 18 })
  geometry.translate(0, 0, -thickness / 2)
  return geometry
}
export function starGeometry(radius = 0.31, depth = 0.095) {
  const contour = Array.from({ length: 10 }, (_, index) => {
    const angle = index * Math.PI / 5 + Math.PI / 2
    const r = radius * (index % 2 ? 0.43 : 1)
    return vec(Math.cos(angle) * r, Math.sin(angle) * r, 0)
  })
  const points: number[] = []
  for (let i = 0; i < 10; i++) {
    const a = contour[i], b = contour[(i + 1) % 10]
    points.push(0, 0, depth, a.x, a.y, 0.012, b.x, b.y, 0.012)
    points.push(0, 0, -depth, b.x, b.y, -0.012, a.x, a.y, -0.012)
    points.push(a.x, a.y, 0.012, a.x, a.y, -0.012, b.x, b.y, -0.012)
    points.push(a.x, a.y, 0.012, b.x, b.y, -0.012, b.x, b.y, 0.012)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.computeVertexNormals()
  return geometry
}

function ribbonGeometry(columns: T.Vector3[], width: (progress: number) => number) {
  const curve = new T.CatmullRomCurve3(columns)
  const positions: number[] = [], index: number[] = [], uv: number[] = []
  const steps = 19
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const point = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const across = vec(-tangent.y, tangent.x, 0).normalize()
    for (let j = 0; j < 5; j++) {
      const side = (j - 2) / 2
      positions.push(point.x + across.x * side * width(t), point.y + across.y * side * width(t), point.z + 0.021 * (1 - side * side))
      uv.push(t, j / 4)
      if (i < steps && j < 4) {
        const k = i * 5 + j
        index.push(k, k + 1, k + 5, k + 1, k + 6, k + 5)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

export function bow(group: T.Object3D, material: T.Material, y = 0, z = 0, scale = 1) {
  const parts = new T.Group()
  const doubleSided = material
  for (const side of [-1, 1]) {
    mesh(parts, ribbonGeometry([
      vec(0, 0.015, 0), vec(side * 0.12, 0.077, 0.045), vec(side * 0.23, 0.092, 0.02),
      vec(side * 0.251, 0.027, -0.025), vec(side * 0.12, 0.009, -0.03), vec(0, 0, 0),
    ], t => 0.018 + Math.sin(t * Math.PI) * 0.055), doubleSided)
    mesh(parts, ribbonGeometry([
      vec(0, 0, 0.032), vec(side * 0.069, -0.06, 0.052), vec(side * 0.085, -0.13, 0.032),
      vec(side * 0.16, -0.22, 0.063),
    ], t => 0.031 + t * 0.008), doubleSided)
  }
  mesh(parts, sphereGeo, material, 0, 0.016, 0.058).scale.set(0.059, 0.045, 0.039)
  parts.position.set(0, y, z)
  parts.scale.setScalar(scale)
  group.add(parts)
  return parts
}
function hanger(group: T.Group, materials: Materials, top = 0.16, length = 0.19) {
  tube(group, materials.cord, [vec(-0.034, top, 0), vec(-0.026, top + length * 0.63, -0.075),
    vec(0, top + length, -0.145), vec(0.023, top + length * 0.65, -0.075), vec(0.034, top, 0)], 0.006, 11)
}
function bell(group: T.Group, materials: Materials, x: number, tilt: number) {
  const bell = new T.Group()
  const profile = [[0, 0.135], [0.041, 0.134], [0.075, 0.108], [0.087, 0.05], [0.104, -0.043],
    [0.144, -0.084], [0.145, -0.104], [0.127, -0.104], [0.104, -0.071], [0.072, 0.01], [0.052, 0.1], [0, 0.124]]
  mesh(bell, new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 26), materials.brass)
  torus(bell, materials.paleGold, 0.139, 0.008, 0, -0.092).rotation.x = Math.PI / 2
  ball(bell, materials.darkGold, 0.03, 0, -0.107)
  bell.position.x = x
  bell.rotation.z = tilt
  group.add(bell)
}
function candy(group: T.Group, materials: Materials) {
  const points = [vec(-0.079, -0.235), vec(-0.079, 0.02), vec(-0.079, 0.137), vec(-0.035, 0.191), vec(0.035, 0.191), vec(0.079, 0.146), vec(0.079, 0.092)]
  const curve = new T.CatmullRomCurve3(points)
  const base = new T.TubeGeometry(curve, 38, 0.030, 9, false)
  const position = base.getAttribute('position')
  const uv = base.getAttribute('uv')
  const rgb = []
  const red = color(0xa41629), cream = color(0xffe9ce)
  for (let i = 0; i < position.count; i++) {
    const band = Math.sin(TAU * (uv.getX(i) * 7.5 + uv.getY(i)))
    const tint = red.clone().lerp(cream, T.MathUtils.smoothstep(band, -0.18, 0.18))
    rgb.push(tint.r, tint.g, tint.b)
  }
  base.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const material = materials.ivory.clone()
  material.vertexColors = true
  material.color.set(0xffffff)
  mesh(group, base, material).rotation.z = -0.24
}
function snowflake(group: T.Group, materials: Materials) {
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6
    const axis = vec(Math.cos(a), Math.sin(a))
    const side = vec(-Math.sin(a), Math.cos(a))
    tube(group, materials.silver, [vec(), axis.clone().multiplyScalar(0.206)], 0.011, 3)
    for (const sign of [-1, 1]) {
      const tip = axis.clone().multiplyScalar(0.166).addScaledVector(side, 0.054 * sign)
      tube(group, materials.silver, [axis.clone().multiplyScalar(0.106), tip], 0.008, 3)
    }
  }
  ball(group, materials.pearl, 0.036)
}

export function ornament(kind: OrnamentType, materials: Materials) {
  const group = new T.Group()
  const compound: T.Group[] = []
  switch (kind) {
    case 'bow':
      compound.push(bow(group, materials.velvet))
      hanger(group, materials, 0.09, 0.2)
      break
    case 'bell': {
      bell(group, materials, -0.08, -0.28)
      bell(group, materials, 0.103, 0.31)
      compound.push(bow(group, materials.velvet, 0.155, 0.032, 0.42))
      hanger(group, materials, 0.18, 0.13)
      break
    }
    case 'ruby':
    case 'gold':
    case 'glass': {
      const m = kind === 'ruby' ? materials.red : kind === 'gold' ? materials.paleGold : materials.glass
      ball(group, m, 0.151, 0, -0.02, 0, true)
      mesh(group, new T.CylinderGeometry(0.047, 0.056, 0.055, 12), materials.brass, 0, 0.142)
      torus(group, materials.cord, 0.026, 0.007, 0, 0.183)
      if (kind !== 'glass') {
        const ring = torus(group, kind === 'ruby' ? materials.darkGold : materials.brass, 0.151, 0.006, 0, -0.02)
        ring.rotation.x = 1.35
        ring.rotation.y = 0.34
        for (let i = 0; i < 9; i++) {
          const a = i * TAU / 9
          ball(group, materials.paleGold, 0.011, Math.sin(a) * 0.149, 0.013, Math.cos(a) * 0.149)
        }
      } else {
        for (let i = 0; i < 7; i++) ball(group, materials.pearl, 0.015, Math.sin(i * 2.4) * 0.10, -0.11 + (i % 3) * 0.017, Math.cos(i * 2.4) * 0.08)
      }
      hanger(group, materials, 0.19, 0.14)
      break
    }
    case 'candy':
      candy(group, materials)
      hanger(group, materials, 0.18, 0.14)
      break
    case 'pearl':
      for (let i = 0; i < 14; i++) {
        const t = i / 13
        ball(group, i % 4 === 0 ? materials.brass : materials.pearl, i % 4 === 0 ? 0.025 : 0.032, (t - 0.5) * 0.55, -0.11 + Math.pow(t - 0.5, 2) * 0.89, Math.sin(t * Math.PI) * 0.08)
      }
      hanger(group, materials, 0.12, 0.16)
      break
    case 'cookie': {
      const p = new T.Shape()
      p.moveTo(-0.047, 0.09); p.bezierCurveTo(-0.18, 0.17, -0.07, 0.29, 0, 0.26)
      p.bezierCurveTo(0.13, 0.27, 0.14, 0.14, 0.061, 0.09)
      p.lineTo(0.155, 0.041); p.quadraticCurveTo(0.215, -0.031, 0.122, -0.051)
      p.lineTo(0.067, -0.034); p.lineTo(0.104, -0.177); p.quadraticCurveTo(0.062, -0.249, 0.023, -0.183)
      p.lineTo(0, -0.124); p.lineTo(-0.04, -0.197); p.quadraticCurveTo(-0.116, -0.23, -0.109, -0.156)
      p.lineTo(-0.072, -0.032); p.lineTo(-0.15, -0.05); p.quadraticCurveTo(-0.225, -0.018, -0.152, 0.046); p.closePath()
      mesh(group, shapeGeometry(p, 0.043, 0.013), materials.cookie)
      for (const x of [-0.033, 0.034]) ball(group, materials.ivory, 0.014, x, 0.187, 0.035)
      tube(group, materials.ivory, [vec(-0.033, 0.146, 0.036), vec(0, 0.134, 0.039), vec(0.034, 0.146, 0.036)], 0.008)
      for (const y of [0.054, 0.003, -0.048]) ball(group, materials.ivory, 0.015, 0, y, 0.037)
      hanger(group, materials, 0.26, 0.10)
      break
    }
    case 'horse': {
      const shape = new T.Shape()
      shape.moveTo(-0.195, 0.028); shape.lineTo(-0.127, 0.069); shape.lineTo(0.037, 0.061)
      shape.lineTo(0.108, 0.211); shape.lineTo(0.157, 0.167); shape.lineTo(0.226, 0.103)
      shape.quadraticCurveTo(0.234, 0.045, 0.164, 0.054); shape.lineTo(0.122, -0.023)
      shape.lineTo(0.129, -0.153); shape.lineTo(0.075, -0.151); shape.lineTo(0.061, -0.057)
      shape.lineTo(-0.102, -0.062); shape.lineTo(-0.144, -0.159); shape.lineTo(-0.194, -0.153)
      shape.lineTo(-0.169, -0.042); shape.lineTo(-0.228, -0.09); shape.lineTo(-0.238, -0.054); shape.closePath()
      mesh(group, shapeGeometry(shape, 0.062, 0.014), materials.wood)
      box(group, materials.burgundy, 0.134, 0.06, 0.115, -0.034, 0.052, 0)
      ball(group, materials.darkGold, 0.013, 0.153, 0.128, 0.044)
      for (const z of [-0.038, 0.038]) tube(group, materials.brass, [vec(-0.254, -0.151, z), vec(-0.11, -0.20, z), vec(0.093, -0.2, z), vec(0.234, -0.145, z)], 0.018)
      hanger(group, materials, 0.132, 0.19)
      break
    }
    case 'snow':
      snowflake(group, materials)
      hanger(group, materials, 0.18, 0.13)
      break
    case 'star':
      mesh(group, starGeometry(0.2, 0.059), materials.paleGold)
      hanger(group, materials, 0.183, 0.13)
      break
    case 'present': {
      box(group, materials.burgundy, 0.253, 0.242, 0.164)
      box(group, materials.brass, 0.05, 0.246, 0.169)
      box(group, materials.brass, 0.259, 0.044, 0.17)
      compound.push(bow(group, materials.velvet, 0.137, 0.041, 0.4))
      hanger(group, materials, 0.18, 0.12)
      break
    }
    case 'envelope':
      envelope(group, materials)
      hanger(group, materials, 0.125, 0.17)
      break
  }
  if (compound.length || kind === 'bell') {
    const childGroups = group.children.filter((child): child is T.Group => child instanceof T.Group)
    childGroups.forEach(child => group.remove(child))
    combine(group)
    childGroups.forEach(child => group.add(combine(child)))
    return group
  }
  if (kind === 'star' || kind === 'candy') return group
  return combine(group)
}

export function envelope(group: T.Object3D, materials: Materials) {
  box(group, materials.cream, 0.34, 0.235, 0.033)
  const flap = new T.Shape()
  flap.moveTo(-0.169, 0.116); flap.lineTo(0.169, 0.116); flap.lineTo(0, -0.031); flap.closePath()
  mesh(group, shapeGeometry(flap, 0.006, 0.003), materials.ivory, 0, 0, 0.02)
  mesh(group, new T.CylinderGeometry(0.03, 0.035, 0.015, 14), materials.red, 0, -0.025, 0.032).rotation.x = Math.PI / 2
}

function heartShape(size: number) {
  const s = new T.Shape()
  s.moveTo(0, -0.99 * size)
  s.bezierCurveTo(-0.34 * size, -0.68 * size, -1.16 * size, -0.13 * size, -1.09 * size, 0.44 * size)
  s.bezierCurveTo(-1.0 * size, 1.1 * size, -0.34 * size, 1.13 * size, 0, 0.66 * size)
  s.bezierCurveTo(0.34 * size, 1.13 * size, 1.0 * size, 1.1 * size, 1.09 * size, 0.44 * size)
  s.bezierCurveTo(1.16 * size, -0.13 * size, 0.34 * size, -0.68 * size, 0, -0.99 * size)
  return s
}
function uvBounds(geometry: T.BufferGeometry, width: number, height: number) {
  const p = geometry.getAttribute('position')
  const uv: number[] = []
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / width + 0.5, p.getY(i) / height + 0.5)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return geometry
}
export function photoFrame(frame: Frame, materials: Materials) {
  const group = new T.Group()
  let width = 0.42, height = 0.315, top = 0.239
  let picture: T.BufferGeometry = new T.PlaneGeometry(width, height)
  let imageY = 0.018, imageZ = 0.038
  let shell: T.Mesh | undefined
  if (frame === 'heart') {
    width = 0.48; height = 0.45
    picture.dispose()
    picture = uvBounds(new T.ShapeGeometry(heartShape(0.211), 24), width, height)
    mesh(group, shapeGeometry(heartShape(0.248), 0.045, 0.014), materials.brass)
    imageY = 0; imageZ = 0.045
  } else if (frame === 'orb' || frame === 'crystal') {
    width = frame === 'orb' ? 0.375 : 0.39
    height = frame === 'orb' ? 0.29 : 0.29
    picture.dispose()
    picture = new T.PlaneGeometry(width, height)
    imageY = -0.007; imageZ = 0.018
    box(group, materials.cream, width + 0.035, height + 0.035, 0.03)
    if (frame === 'orb') {
      shell = mesh(group, sphereGeo, materials.glass)
      shell.scale.setScalar(0.266)
      torus(group, materials.darkGold, 0.265, 0.009)
      mesh(group, new T.CylinderGeometry(0.046, 0.058, 0.065, 13), materials.brass, 0, 0.27)
      top = 0.31
    } else {
      shell = mesh(group, new T.OctahedronGeometry(0.34), materials.gem)
      shell.scale.set(1.10, 1.03, 0.55)
      const edges = new T.LineSegments(new T.EdgesGeometry(shell.geometry), new T.LineBasicMaterial({ color: 0xe3d5a3, transparent: true, opacity: 0.44 }))
      edges.scale.copy(shell.scale)
      group.add(edges)
      top = 0.355
    }
  } else {
    const gold = frame === 'gold'
    const post = frame === 'ribbon'
    if (post) {
      width = 0.46; height = 0.282
      picture.dispose()
      picture = new T.PlaneGeometry(width, height)
      imageY = 0
    }
    const edge = gold ? 0.091 : 0.07
    const totalW = width + edge
    const totalH = height + (post ? 0.074 : 0.115)
    box(group, gold ? materials.wood : materials.ivory, totalW, totalH, 0.039, 0, gold ? 0.016 : -0.025)
    if (gold) {
      const trim = 0.021
      for (const x of [-1, 1]) {
        box(group, materials.brass, trim, totalH, 0.032, x * (totalW - trim) / 2, 0.016, 0.031)
        box(group, materials.paleGold, 0.007, totalH - 0.016, 0.025, x * (totalW - 0.075) / 2, 0.016, 0.04)
        for (const y of [-1, 1]) ball(group, materials.paleGold, 0.029, x * (totalW - 0.03) / 2, y * (totalH - 0.032) / 2 + 0.016, 0.05)
      }
      for (const y of [-1, 1]) {
        box(group, materials.brass, totalW, trim, 0.03, 0, y * (totalH - trim) / 2 + 0.016, 0.031)
        box(group, materials.paleGold, totalW - 0.03, 0.009, 0.02, 0, y * (height / 2 + 0.012) + 0.016, 0.043)
      }
    } else if (!post) {
      box(group, materials.cream, 0.14, 0.006, 0.003, 0, -0.183, 0.021)
    }
    if (post) bow(group, materials.velvet, 0.177, 0.048, 0.45)
    top = post ? 0.222 : 0.207
  }
  hanger(group, materials, top, 0.16)
  const material = new T.MeshStandardMaterial({ color: 0xf6e5c9, roughness: 0.76, emissive: 0xffffff, emissiveIntensity: 0.18 })
  const front = mesh(group, picture, material, 0, imageY, imageZ)
  const back = mesh(group, picture, material, 0, imageY, -imageZ)
  back.rotation.y = Math.PI
  if (shell) shell.renderOrder = 2
  return { group, front, back, material, aspect: width / height }
}

export type GiftModel = { group: T.Group; lid: T.Group; ribbons: T.Group; content: T.Group; closedY: number; opened: number }
export function giftModel(index: number, materials: Materials): GiftModel {
  const group = new T.Group(), base = new T.Group(), lid = new T.Group(), ribbons = new T.Group(), content = new T.Group()
  const cloth = [materials.burgundy, materials.darkGold, materials.green, materials.cream, materials.blue][index]
  const trim = [materials.paleGold, materials.velvet, materials.brass, materials.velvet, materials.paleGold][index]
  const [w, h, d] = [[0.64, 0.37, 0.53], [0.47, 0.29, 0.44], [0.57, 0.42, 0.46], [0.47, 0.245, 0.46], [0.54, 0.33, 0.50]][index]
  const wall = 0.037
  box(base, cloth, w, wall, d, 0, wall / 2)
  for (const sign of [-1, 1]) {
    box(base, cloth, w, h, wall, 0, h / 2, sign * (d - wall) / 2)
    box(base, cloth, wall, h, d - 2 * wall, sign * (w - wall) / 2, h / 2)
    box(base, trim, 0.077, h, 0.01, 0, h / 2, sign * (d / 2 + 0.002))
    box(base, trim, 0.01, h, 0.061, sign * (w / 2 + 0.002), h / 2)
  }
  box(base, materials.cream, w - 0.083, 0.034, d - 0.083, 0, wall + 0.025)
  box(lid, cloth, w + 0.05, 0.09, d + 0.045)
  box(lid, trim, 0.08, 0.092, d + 0.052)
  box(lid, trim, w + 0.052, 0.094, 0.071)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * w * 0.15
    if (i !== 2) {
      const flake = mesh(base, starGeometry(0.021, 0.005), index === 3 ? materials.darkGold : materials.paleGold, x, h * (0.4 + (i % 2) * 0.19), d / 2 + 0.005)
      flake.rotation.z = i * 0.46
    }
  }
  combine(lid)
  const ribbon = bow(ribbons, materials.velvet, 0.067, 0.045, 0.95)
  const ribbonMaterial = materials.velvet.clone()
  ribbonMaterial.color.set([0x6d1826, 0x8e3131, 0xa38246, 0x8b2536, 0x9d7447][index])
  ribbon.children.forEach(child => { if (child instanceof T.Mesh) child.material = ribbonMaterial })
  combine(ribbon)
  ribbon.rotation.x = -0.69
  lid.add(ribbons)
  lid.position.y = h + 0.015
  envelope(content, materials)
  content.position.y = 0.09
  content.visible = false
  group.add(lid, base, content)
  return { group, lid, ribbons, content, closedY: lid.position.y, opened: 0 }
}

export function pedestal(materials: Materials) {
  const group = new T.Group()
  const profile = [[0, -0.09], [2.13, -0.09], [2.2, -0.025], [2.2, 0.056], [2.16, 0.09], [2.13, 0.116],
    [2.13, 0.22], [2.185, 0.255], [2.185, 0.308], [2.14, 0.339], [2.06, 0.356], [0, 0.356]]
  mesh(group, new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 100), materials.wood)
  for (const [r, y, thick] of [[2.187, 0.035, 0.022], [2.137, 0.11, 0.01], [2.143, 0.227, 0.012], [2.171, 0.294, 0.016], [2.065, 0.354, 0.009], [1.98, 0.355, 0.006]]) {
    torus(group, materials.brass, r, thick, 0, y).rotation.x = Math.PI / 2
  }
  const carving = new T.Group()
  for (let i = 0; i < 108; i++) {
    const a = i * TAU / 108
    const leaf = mesh(carving, smallSphere, i % 3 === 0 ? materials.paleGold : materials.darkGold, Math.sin(a) * 2.137, 0.168, Math.cos(a) * 2.137)
    leaf.scale.set(0.026, 0.043, 0.01)
    leaf.rotation.set(0, a, i % 2 ? 0.64 : -0.64)
  }
  group.add(combine(carving))
  const pot = [[0, 0.355], [0.46, 0.355], [0.45, 0.405], [0.46, 0.51], [0.52, 0.66], [0.52, 0.72], [0.47, 0.73], [0.44, 0.68], [0, 0.664]]
  mesh(group, new T.LatheGeometry(pot.map(([r, y]) => new T.Vector2(r, y)), 40), materials.wood)
  for (const y of [0.4, 0.695]) torus(group, materials.darkGold, y < 0.5 ? 0.453 : 0.513, 0.018, 0, y).rotation.x = Math.PI / 2
  return group
}
