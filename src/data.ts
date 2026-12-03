import { openDB } from 'idb'

export const ornamentNames = {
  bow: '丝绒蝴蝶结', bell: '黄铜铃铛', ruby: '酒红玻璃球', gold: '香槟金球',
  glass: '透明玻璃球', candy: '拐杖糖', pearl: '珍珠串', cookie: '姜饼人',
  horse: '木马', snow: '雪花', star: '金星', present: '迷你礼盒', envelope: '复古信封',
} as const
export const frameNames = {
  paper: '复古拍立得', gold: '金色雕花相框', crystal: '水晶吊坠',
  orb: '玻璃球中照片', ribbon: '丝带明信片', heart: '心形相框',
} as const
export type OrnamentType = keyof typeof ornamentNames
export type Frame = keyof typeof frameNames
export type Placement = { y: number; angle: number; scale: number; turn: number }
export type Ornament = Placement & { id: string; kind: OrnamentType }
export type Memory = Placement & {
  id: string; image: string; thumb: string; title: string; date: string; place: string; note: string;
  frame: Frame; sample?: boolean; positionEdited?: boolean
}
export type Gift = { mode: 'photo' | 'letter' | 'summary' | 'wish' | 'blessing'; text: string }
export const giftModes = { photo: '随机照片', letter: '写给自己', summary: '年度总结', wish: '新年愿望', blessing: '节日祝福' } as const
export const giftNames = ['丝绒红礼盒', '金缎礼盒', '松绿礼盒', '奶油白礼盒', '冬夜蓝礼盒']
export type Settings = {
  day: boolean; snow: 0 | 1 | 2 | 3; globe: boolean; rotate: boolean; music: boolean;
  muted: boolean; ambient: boolean; volume: number; sort: 'date' | 'manual'
}
export type Project = { version: 1; title?: string; memories: Memory[]; ornaments: Ornament[]; gifts: Gift[]; letter: string; settings: Settings }
export const media = (file: string) => import.meta.env.BASE_URL + 'assets/' + file
const turn = Math.PI * 2

export function defaultOrnaments(): Ornament[] {
  const kinds = Object.keys(ornamentNames) as OrnamentType[]
  return Array.from({ length: 46 }, (_, i) => ({
    id: 'ornament-' + i,
    kind: i < kinds.length ? kinds[i] : (['ruby', 'gold', 'gold', 'bow', 'ruby', 'snow', 'bell', 'glass', 'star', 'candy', 'pearl'] as OrnamentType[])[i % 11],
    y: 0.93 + (i % 8) * 0.475 + Math.sin(i * 3.8) * 0.12,
    angle: i * 2.399963 + 0.32,
    scale: (0.82 + (i % 4) * 0.08) * (i % 8 > 5 ? 0.83 : 1),
    turn: Math.sin(i * 12.7) * 0.19,
  })).concat(
    { id: 'front-bow', kind: 'bow', y: 3.65, angle: -0.42, scale: 1.52, turn: -0.12 },
    { id: 'front-bell', kind: 'bell', y: 1.68, angle: -0.03, scale: 1.3, turn: 0.18 },
    { id: 'front-candy', kind: 'candy', y: 1.13, angle: 0.46, scale: 1.28, turn: 0.12 },
  )
}

export const memorySlots: Placement[] = [
  { y: 2.88, angle: -0.50, scale: 1.16, turn: -0.06 },
  { y: 2.32, angle: 0.50, scale: 1.16, turn: 0.05 },
  { y: 1.26, angle: -0.65, scale: 1.26, turn: 0.13 },
  { y: 3.55, angle: 0.64, scale: 0.96, turn: -0.1 },
  ...Array.from({ length: 14 }, (_, i) => ({ y: 1.0 + i % 5 * 0.66, angle: (0.36 + i * 0.139) * turn, scale: 0.92, turn: Math.sin(i) * 0.1 })),
]

export function newProject(): Project {
  const samples = [
    ['cabin.jpg', '山谷小屋', '2026-01-01', '冬季山谷', '灯亮起来的时候，山谷就有了温度。', 'paper'],
    ['forest.jpg', '雪落在松林', '2026-02-01', '冬日松林', '在一条安静的路上，等光穿过树林。', 'gold'],
    ['village.jpg', '街灯亮了', '2026-11-01', '冬日村庄', '天色蓝下去，窗户一扇一扇亮起来。', 'ribbon'],
    ['lake.jpg', '湖面的晨光', '2026-12-01', '冬日湖泊', '清晨的湖几乎没有风。', 'paper'],
  ]
  return {
    version: 1,
    memories: samples.map(([file, title, date, place, note, frame], i) => ({
      ...memorySlots[i], id: 'example-' + i, image: media(file), thumb: media(file),
      title, date, place, note, frame: frame as Frame, sample: true,
    })),
    ornaments: defaultOrnaments(),
    gifts: (['photo', 'letter', 'summary', 'wish', 'blessing'] as const).map(mode => ({ mode, text: '' })),
    letter: '',
    settings: { day: false, snow: 0, globe: false, rotate: true, music: false, muted: false, ambient: false, volume: 0.45, sort: 'date' },
  }
}

export function autoDecorate(items: Ornament[], memories: Placement[]): Ornament[] {
  const placed: Placement[] = [...memories]
  const candidates = Array.from({ length: 180 }, (_, i) => ({
    y: 0.93 + (i % 13) * 0.274,
    angle: (i * 2.399963 + 0.54) % turn,
  }))
  return items.map((item, index) => {
    const scale = 0.83 + index % 3 * 0.09
    let bestIndex = 0
    let bestScore = -1
    candidates.forEach((slot, i) => {
      const radius = treeRadius(slot.y)
      const distance = placed.reduce((nearest, other) => {
        const arc = Math.atan2(Math.sin(slot.angle - other.angle), Math.cos(slot.angle - other.angle)) * radius
        return Math.min(nearest, Math.hypot(arc, slot.y - other.y) / other.scale)
      }, 3)
      if (distance > bestScore) { bestScore = distance; bestIndex = i }
    })
    const slot = candidates.splice(bestIndex, 1)[0] ?? { angle: index * 2.399963, y: 0.95 + index % 12 * 0.28 }
    const result = { ...item, ...slot, scale, turn: Math.sin(index * 8.1) * 0.14 }
    placed.push(result)
    return result
  })
}

export const treeRadius = (y: number) => 0.145 + 1.62 * Math.pow(Math.max(0, (4.83 - y) / 3.99), 0.98)
export const ordered = (items: Memory[], sort: Settings['sort']) =>
  sort === 'manual' ? items : [...items].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))

const db = () => openDB('hang-the-year-on-the-tree:' + new URL('.', document.baseURI).pathname, 1, { upgrade(database) { database.createObjectStore('projects') } })
export async function loadProject(): Promise<Project | undefined> {
  const database = await db()
  try { return await database.get('projects', 'current') }
  finally { database.close() }
}
let writeQueue: Promise<void> = Promise.resolve()
export function saveProject(project: Project) {
  const write = writeQueue.catch(() => {}).then(async () => {
    const database = await db()
    try { await database.put('projects', project, 'current') }
    finally { database.close() }
  })
  writeQueue = write
  return write
}

function encodeImage(canvas: HTMLCanvasElement, width: number, height: number, source: CanvasImageSource, maxSize: number, quality: number) {
  const ratio = Math.min(1, maxSize / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * ratio))
  canvas.height = Math.max(1, Math.round(height * ratio))
  const context = canvas.getContext('2d')!
  context.fillStyle = '#f3eadb'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

export const supportedPhoto = (file: File) => /\.(jpe?g|png|webp)$/i.test(file.name)
export async function photoData(file: File) {
  if (!supportedPhoto(file)) throw new Error('请选择 JPG、PNG 或 WebP 照片')
  let source: ImageBitmap | HTMLImageElement
  let objectUrl: string | undefined
  try {
    try { source = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
    catch {
      objectUrl = URL.createObjectURL(file)
      source = new Image()
      source.src = objectUrl
      await source.decode()
    }
    try {
      const canvas = document.createElement('canvas')
      return {
        image: encodeImage(canvas, source.width, source.height, source, 2400, 0.91),
        thumb: encodeImage(canvas, source.width, source.height, source, 384, 0.85),
      }
    } finally { if ('close' in source) source.close() }
  } finally { if (objectUrl) URL.revokeObjectURL(objectUrl) }
}

export function download(data: string | Blob, filename: string) {
  const href = typeof data === 'string' ? data : URL.createObjectURL(data)
  const element = document.createElement('a')
  element.href = href
  element.download = filename
  element.click()
  if (typeof data !== 'string') setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

function toData(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
export async function exportProject(project: Project) {
  const memories = await Promise.all(project.memories.map(async memory => {
    if (memory.image.startsWith('data:')) return memory
    const response = await fetch(memory.image)
    if (!response.ok) throw new Error('示例照片读取失败')
    const image = await toData(await response.blob())
    return { ...memory, image, thumb: image }
  }))
  download(new Blob([JSON.stringify({ ...project, memories })], { type: 'application/json' }), '回忆树-2026.haytree.json')
}

const isImage = (value: unknown): value is string =>
  typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
function placement(item: Placement): Placement {
  if (![item.y, item.angle, item.scale, item.turn].every(Number.isFinite)) throw new Error('档案中的挂饰位置无效')
  return { y: clamp(item.y, 0.8, 4.35), angle: item.angle % turn, scale: clamp(item.scale, 0.55, 1.65), turn: item.turn % turn }
}

export async function importProject(file: File): Promise<Project> {
  const project: Project = JSON.parse(await file.text())
  if (project?.version !== 1 || !Array.isArray(project.memories) || !Array.isArray(project.ornaments) ||
      !Array.isArray(project.gifts) || project.gifts.length !== 5 || !isText(project.letter) || !project.settings) {
    throw new Error('无法识别此回忆树备份')
  }
  if (project.title !== undefined && (!isText(project.title) || project.title.length > 64)) throw new Error('年度标题无效')
  const ids = new Set<string>()
  const checkId = (id: string) => {
    if (!isText(id) || !id || ids.has(id)) throw new Error('档案包含无效或重复的标识')
    ids.add(id)
  }
  for (const memory of project.memories) {
    checkId(memory.id)
    if (!isImage(memory.image) || !isImage(memory.thumb) || !Object.hasOwn(frameNames, memory.frame) ||
        ![memory.title, memory.note, memory.date, memory.place].every(isText)) throw new Error('档案中的照片或资料无效')
    Object.assign(memory, placement(memory))
  }
  for (const item of project.ornaments) {
    checkId(item.id)
    if (!Object.hasOwn(ornamentNames, item.kind)) throw new Error('档案中存在未知挂饰')
    Object.assign(item, placement(item))
  }
  if (project.gifts.some(gift => !Object.hasOwn(giftModes, gift.mode) || !isText(gift.text))) throw new Error('档案中的礼物内容无效')
  const defaults = newProject().settings
  const { settings } = project
  for (const key of ['day', 'globe', 'rotate', 'music', 'muted', 'ambient'] as const) {
    if (typeof settings[key] !== 'boolean') settings[key] = defaults[key]
  }
  if (![0, 1, 2, 3].includes(settings.snow)) settings.snow = defaults.snow
  settings.volume = Number.isFinite(settings.volume) ? clamp(settings.volume, 0, 1) : defaults.volume
  settings.sort = settings.sort === 'manual' ? 'manual' : 'date'
  return project
}
