import { cloneElement, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type ReactElement, type ReactNode } from 'react'
import {
  Aperture, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, AudioLines, BookOpen, Camera, Check, ChevronDown,
  CircleHelp, CloudSnow, Download, Eye, FolderOpen, Gift as GiftIcon, Images, ImagePlus, LockKeyhole, Mail,
  Maximize, Minus, Moon, Pause, Play, Plus, RotateCcw, RotateCw, Save, Settings2, Snowflake,
  Sparkles, Star, Sun, Trash2, TreePine, Upload, Volume2, VolumeX, X,
} from 'lucide-react'
import {
  autoDecorate, defaultOrnaments, download, exportProject, frameNames, giftModes, giftNames, importProject,
  loadProject, media, memorySlots, newProject, ordered, ornamentNames, photoData, saveProject, supportedPhoto,
  type Frame, type Gift, type Memory, type Ornament, type OrnamentType, type Placement, type Settings,
} from './data'
import { WinterAudio } from './audio'
import type { WinterStage } from './stage'

type Panel = 'upload' | 'decor' | 'journal' | 'gift' | 'letter' | 'archive' | 'help'
type Menu = 'weather' | 'sound'
const PAGE = 12
const initial = newProject()
const flags = { title: true, year: true, greeting: '' }
const dateLabel = (date: string) => {
  if (!date) return '日期未填写'
  const parsed = new Date(date + 'T12:00:00')
  return Number.isNaN(+parsed) ? date : new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long' }).format(parsed)
}

function IconButton({ label, children, active, onClick }: { label: string; children: ReactNode; active?: boolean; onClick: () => void }) {
  return <button className={'icon-button' + (active ? ' active' : '')} title={label} aria-label={label} aria-pressed={active} onClick={onClick}>{children}</button>
}
function Action({ children, onClick, primary = false, disabled = false }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return <button className={primary ? 'action primary' : 'action'} onClick={onClick} disabled={disabled}>{children}</button>
}
function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId()
  return <div className="field"><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>
}
function PlacementControls({ item, change }: { item: Placement; change: (patch: Partial<Placement>) => void }) {
  const degrees = ((item.angle * 180 / Math.PI % 360) + 360) % 360
  return <div className="placement-grid">
    <Field label="尺寸"><input type="range" min=".55" max="1.65" step=".01" value={item.scale} onChange={e => change({ scale: +e.target.value })} /></Field>
    <Field label="朝向"><input type="range" min={-Math.PI} max={Math.PI} step=".01" value={item.turn} onChange={e => change({ turn: +e.target.value })} /></Field>
    <Field label="枝条高度"><input type="range" min=".84" max="4.29" step=".01" value={item.y} onChange={e => change({ y: +e.target.value })} /></Field>
    <Field label="环绕位置"><input type="range" min="0" max="360" step="1" value={degrees} onChange={e => change({ angle: +e.target.value * Math.PI / 180 })} /></Field>
  </div>
}

export function App() {
  const [project, setProject] = useState(initial)
  const [ready, setReady] = useState(false)
  const [saved, setSaved] = useState('仅存于此浏览器')
  const [panel, setPanel] = useState<Panel>()
  const [drawerPeek, setDrawerPeek] = useState(false)
  const [menu, setMenu] = useState<Menu>()
  const [activeOrnament, setOrnament] = useState('front-bow')
  const [activeMemory, setMemory] = useState('')
  const [newKind, setNewKind] = useState<OrnamentType>('bow')
  const [month, setMonth] = useState('all')
  const [page, setPage] = useState(0)
  const [viewing, setViewing] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [gift, setGift] = useState(-1)
  const [giftPhoto, setGiftPhoto] = useState('')
  const [focus, setFocus] = useState<string>()
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [ritual, setRitual] = useState<number>()
  const [ritualEnd, setRitualEnd] = useState(false)
  const [tip, setTip] = useState<{ name: string; x: number; y: number }>()
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [drop, setDrop] = useState(false)
  const [snapshot, setSnapshot] = useState(flags)
  const [sceneStatus, setSceneStatus] = useState<'loading' | 'live' | 'failed'>('loading')
  const stage = useRef<WinterStage | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const folderInput = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<number>(0)
  const audio = useRef(new WinterAudio())
  const recent = useRef(project)
  recent.current = project
  const settings = project.settings
  const userPhotos = useMemo(() => project.memories.filter(m => !m.sample), [project.memories])
  const memories = useMemo(() => ordered(project.memories, settings.sort), [project.memories, settings.sort])
  const collection = useMemo(() => userPhotos.length ? memories.filter(m => !m.sample) : memories, [userPhotos.length, memories])
  const filtered = useMemo(() => memories.filter(memory => month === 'all' || (month === 'none' ? !memory.date : memory.date.slice(5, 7) === month)), [memories, month])
  const lastPage = Math.max(0, Math.ceil(filtered.length / PAGE) - 1)
  const pageIndex = Math.min(page, lastPage)
  const visibleMemories = useMemo(() => filtered.slice(pageIndex * PAGE, (pageIndex + 1) * PAGE), [filtered, pageIndex])
  const shownItems = useMemo(() => {
    const items = [...visibleMemories]
    const add = (id?: string) => {
      const extra = id && memories.find(memory => memory.id === id)
      if (extra && !items.some(memory => memory.id === id)) items.push(extra)
    }
    add(focus)
    if (panel === 'journal') add(activeMemory)
    const used = new Set(items.filter(item => item.positionEdited).map(item => item.y + ':' + item.angle))
    return items.map(item => {
      if (item.positionEdited) return item
      const stamp = item.y + ':' + item.angle
      if (!used.has(stamp)) { used.add(stamp); return item }
      const freeSlot = memorySlots.find(slot => !used.has(slot.y + ':' + slot.angle))
      if (!freeSlot) return item
      used.add(freeSlot.y + ':' + freeSlot.angle)
      return { ...item, y: freeSlot.y, angle: freeSlot.angle }
    })
  }, [visibleMemories, memories, focus, activeMemory, panel])
  const photo = memories.find(memory => memory.id === focus)
  const editedMemory = shownItems.find(memory => memory.id === activeMemory) ?? memories.find(memory => memory.id === activeMemory)
  const editedOrnament = project.ornaments.find(item => item.id === activeOrnament)
  const giftContent = project.gifts[gift]
  const selectedGiftPhoto = memories.find(memory => memory.id === giftPhoto)
  const notify = (message: string) => {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(''), 3200)
  }
  const changeSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setProject(current => ({ ...current, settings: { ...current.settings, [key]: value } }))
  const updateOrnament = (id: string, patch: Partial<Ornament>) =>
    setProject(current => ({ ...current, ornaments: current.ornaments.map(item => item.id === id ? { ...item, ...patch } : item) }))
  const updateMemory = (id: string, patch: Partial<Memory>) => {
    const shown = shownItems.find(item => item.id === id)
    const moved = patch.y !== undefined || patch.angle !== undefined
    setProject(current => ({
      ...current,
      memories: current.memories.map(item => item.id !== id ? item : {
        ...item,
        ...(moved ? { y: shown?.y ?? item.y, angle: shown?.angle ?? item.angle, positionEdited: true } : {}),
        ...patch,
      }),
    }))
  }

  function closePanel() {
    setPanel(undefined)
    setGift(-1)
  }

  function openPanel(destination: Panel) {
    setMenu(undefined)
    setTip(undefined)
    setViewing(false)
    setDrawerPeek(false)
    if (destination !== 'gift') setGift(-1)
    if (destination === 'journal' && !project.memories.some(item => item.id === activeMemory)) {
      setMemory(filtered[0]?.id ?? project.memories[0]?.id ?? '')
    }
    if (destination === 'decor' && !project.ornaments.some(item => item.id === activeOrnament)) {
      setOrnament(project.ornaments[0]?.id ?? '')
    }
    setPanel(destination)
  }

  function startRitual() {
    closePanel()
    setMenu(undefined)
    setFocus(undefined)
    setPlaying(false)
    setTip(undefined)
    void audio.current.unlock().catch(() => {})
    audio.current.effect('bell')
    setRitual(performance.now())
    setRitualEnd(false)
  }

  function stopRitual() {
    setRitual(undefined)
    setRitualEnd(false)
  }

  function openPhoto(id: string) {
    closePanel()
    setTip(undefined)
    setFocus(id)
    audio.current.effect('touch')
  }

  function openGift(index: number) {
    const chosen = collection.length ? collection[Math.floor(Math.random() * collection.length)].id : ''
    setGiftPhoto(chosen)
    setGift(index)
    openPanel('gift')
    audio.current.effect('gift')
  }

  function startPlayback() {
    if (!collection.length) return notify('先挂上一张照片，就能重温这一年。')
    setPaused(false)
    setPlaying(true)
    void audio.current.unlock().catch(() => {})
    openPhoto(collection[0].id)
  }

  function closePhoto() {
    setFocus(undefined)
    setPlaying(false)
    setPaused(false)
  }

  function navigatePhoto(direction: number) {
    const photos = playing ? collection : filtered.some(memory => memory.id === focus) ? filtered : memories
    if (!photos.length) return closePhoto()
    const current = photos.findIndex(item => item.id === focus)
    setFocus(photos[(current + direction + photos.length) % photos.length]?.id)
  }

  const eventRef = useRef({
    select: (_hit: { kind: string; id: string }) => {},
    hover: (_hit: { kind: string; id: string } | undefined, _x: number, _y: number) => {},
    move: (_id: string, _placement: Pick<Placement, 'y' | 'angle'>) => {},
  })
  eventRef.current = {
    select: hit => {
      if (hit.kind === 'memory') {
        if (panel === 'journal') setMemory(hit.id)
        else openPhoto(hit.id)
      }
      if (hit.kind === 'ornament') { setOrnament(hit.id); audio.current.effect('touch') }
      if (hit.kind === 'star') startRitual()
      if (hit.kind === 'gift') openGift(Number(hit.id))
      if (hit.kind === 'letter') openPanel('letter')
    },
    hover: (hit, x, y) => {
      if (!hit) { setTip(undefined); return }
      const memory = memories.find(item => item.id === hit.id)
      const decoration = project.ornaments.find(item => item.id === hit.id)
      const name = hit.kind === 'memory' ? (memory?.sample ? '示例 · ' : '') + (memory?.title || '未命名的回忆') :
        hit.kind === 'gift' ? giftNames[Number(hit.id)] : hit.kind === 'letter' ? '写给 2027 年的自己' :
          hit.kind === 'star' ? '点亮今年' : decoration ? ornamentNames[decoration.kind] : ''
      setTip(name ? { name, x, y } : undefined)
    },
    move: (id, placement) => {
      if (panel === 'decor') updateOrnament(id, placement)
      if (panel === 'journal') updateMemory(id, placement)
    },
  }

  useEffect(() => {
    let live = true
    loadProject().then(data => { if (live && data) setProject(data) })
      .catch(() => { if (live) setSaved('浏览器存储不可用') })
      .finally(() => { if (live) setReady(true) })
    import('./stage').then(({ WinterStage }) => {
      if (!canvas.current || !live) return
      stage.current = new WinterStage(canvas.current, {
        select: hit => eventRef.current.select(hit),
        hover: (hit, x, y) => eventRef.current.hover(hit, x, y),
        move: (id, placement) => eventRef.current.move(id, placement),
        unavailable: () => setSceneStatus('failed'),
      })
      setSceneStatus('live')
    }).catch(error => {
      console.error('3D 场景初始化失败', error)
      if (live) setSceneStatus('failed')
    })
    return () => {
      live = false
      stage.current?.dispose()
      stage.current = null
      audio.current.dispose()
      clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    const persist = () => {
      void saveProject(recent.current).then(() => setSaved('已保存在此浏览器')).catch(() => setSaved('保存失败，请导出备份'))
    }
    const id = setTimeout(persist, 260)
    const hidden = () => { if (document.hidden) persist() }
    document.addEventListener('visibilitychange', hidden)
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', hidden) }
  }, [project, ready])

  useEffect(() => { stage.current?.setSettings(settings) }, [settings, sceneStatus])
  useEffect(() => { stage.current?.setItems(shownItems, project.ornaments) }, [shownItems, project.ornaments, sceneStatus])
  useEffect(() => {
    stage.current?.setGiftPhoto(gift, giftContent?.mode === 'photo' ? selectedGiftPhoto?.thumb : undefined)
  }, [gift, giftContent?.mode, selectedGiftPhoto?.thumb, sceneStatus])
  useEffect(() => {
    stage.current?.setView({
      panel: Boolean(panel),
      editing: panel === 'decor' ? 'ornament' : panel === 'journal' ? 'memory' : undefined,
      blocked: Boolean(panel && !['decor', 'journal', 'gift'].includes(panel)),
      viewing, gift, focus, ritual,
    })
  }, [panel, viewing, gift, focus, ritual, sceneStatus])
  useEffect(() => { audio.current.update(settings, ritual !== undefined || playing) }, [settings, ritual, playing])
  useEffect(() => {
    if (!settings.music && !settings.ambient) return
    const unlock = () => { void audio.current.unlock().catch(() => {}) }
    document.addEventListener('pointerup', unlock, { once: true })
    return () => document.removeEventListener('pointerup', unlock)
  }, [settings.music, settings.ambient])
  useEffect(() => {
    if (ritual === undefined) return
    const final = window.setTimeout(() => setRitualEnd(true), 9400)
    return () => clearTimeout(final)
  }, [ritual])
  useEffect(() => {
    if (!playing || paused || !focus) return
    const timer = window.setTimeout(() => {
      const index = collection.findIndex(memory => memory.id === focus)
      if (index >= collection.length - 1) setPaused(true)
      else setFocus(collection[index + 1]?.id)
    }, 5700)
    return () => clearTimeout(timer)
  }, [playing, paused, focus, collection])
  useEffect(() => {
    const change = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return
      if (event.key === 'Escape') {
        if (ritual !== undefined) stopRitual()
        else if (focus) closePhoto()
        else if (menu) setMenu(undefined)
        else if (panel) closePanel()
        else if (viewing) setViewing(false)
      }
      if (focus && event.key === 'ArrowLeft') navigatePhoto(-1)
      if (focus && event.key === 'ArrowRight') navigatePhoto(1)
      if (!focus && !panel && ritual === undefined && event.key === 'ArrowLeft') stage.current?.nudge(-0.33)
      if (!focus && !panel && ritual === undefined && event.key === 'ArrowRight') stage.current?.nudge(0.33)
      if (playing && event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); setPaused(value => !value) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  async function addPhotos(files: File[]) {
    if (busy || !ready) return
    const valid = files.filter(supportedPhoto)
    if (!valid.length) return notify('请选择 JPG、PNG 或 WebP 照片。')
    setBusy(true)
    const added: Memory[] = []
    try {
      for (const file of valid) {
        try {
          const images = await photoData(file)
          added.push({
            ...memorySlots[(userPhotos.length + added.length) % PAGE], ...images,
            id: crypto.randomUUID(),
            title: file.name.replace(/\.[^.]+$/, ''),
            date: '', place: '', note: '', frame: 'paper',
          })
        } catch { /* Continue importing the remaining readable files. */ }
      }
      if (!added.length) return notify('所选照片无法读取。')
      const next = { ...recent.current, memories: [...recent.current.memories.filter(memory => !memory.sample), ...added] }
      setProject(next)
      setMonth('all')
      setPage(Math.floor(userPhotos.length / PAGE))
      setMemory(added[0].id)
      setPanel('journal')
      setDrawerPeek(false)
      try {
        await saveProject(next)
        notify(added.length === files.length ? `已挂上 ${added.length} 张回忆` : `已导入 ${added.length} 张，跳过 ${files.length - added.length} 张`)
      } catch { notify('照片已载入。浏览器保存失败，可导出备份。') }
    } finally { setBusy(false) }
  }

  function inputPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (files.length) void addPhotos(files)
  }

  async function replacePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || !activeMemory) return
    try { updateMemory(activeMemory, { ...await photoData(file), sample: false }); notify('照片已替换') }
    catch (error) { notify((error as Error).message || '无法替换照片') }
  }

  function addOrnament() {
    const item: Ornament = { id: crypto.randomUUID(), kind: newKind, ...memorySlots[project.ornaments.length % memorySlots.length] }
    const arranged = autoDecorate([item], [...shownItems, ...project.ornaments])[0]
    setProject(current => ({ ...current, ornaments: [...current.ornaments, arranged] }))
    setOrnament(item.id)
  }

  function rearrangePhotos() {
    setProject(current => {
      const order = ordered(current.memories, current.settings.sort)
      const byId = new Map(order.map((memory, index) => [memory.id, memorySlots[index % PAGE]]))
      const next = current.memories.map(memory => ({ ...memory, ...byId.get(memory.id), positionEdited: false }))
      return { ...current, memories: next }
    })
    notify('已按当前顺序布置照片')
  }

  function shiftMemory(direction: number) {
    setProject(current => {
      const items = ordered(current.memories, current.settings.sort)
      const index = items.findIndex(item => item.id === activeMemory)
      if (index < 0 || index + direction < 0 || index + direction >= items.length) return current
      ;[items[index], items[index + direction]] = [items[index + direction], items[index]]
      return { ...current, memories: items, settings: { ...current.settings, sort: 'manual' } }
    })
  }

  function editGift(patch: Partial<Gift>) {
    setProject(current => ({ ...current, gifts: current.gifts.map((item, i) => i === gift ? { ...item, ...patch } : item) }))
  }

  async function toggleFull() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => setViewing(false))
    else if (document.documentElement.requestFullscreen) {
      try { await document.documentElement.requestFullscreen(); setViewing(true) }
      catch { setViewing(value => !value) }
    } else setViewing(value => !value)
  }

  async function restoreBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    try {
      const imported = await importProject(file)
      if (!window.confirm('用这份备份替换当前回忆树？')) return
      await saveProject(imported)
      setProject(imported)
      setMonth('all')
      setPage(0)
      setMemory('')
      setOrnament('')
      notify('回忆树已恢复')
    } catch (error) { notify(error instanceof Error ? error.message : '无法读取备份') }
  }

  async function resetProject(clear: boolean) {
    if (!window.confirm(clear ? '清除本机保存的个人照片、装饰和文字？' : '恢复示例树并替换当前资料？')) return
    const defaults = newProject()
    if (clear) defaults.memories = []
    try {
      await saveProject(defaults)
      setProject(defaults)
      setMonth('all')
      setPage(0)
      setMemory('')
      setOrnament('front-bow')
      notify(clear ? '个人资料已清除' : '已恢复初始回忆树')
    } catch { notify('浏览器存储不可用，清除未完成') }
  }

  const hiddenUI = viewing || Boolean(focus) || ritual !== undefined
  const isDay = settings.day && ritual === undefined
  const defaultOrnament = editedOrnament ?? project.ornaments[0]
  const canEdit = Boolean(editedMemory)
  const panelTitles = {
    upload: ['添加回忆', 'ADD A MEMORY'], decor: ['装饰圣诞树', 'TREE ATELIER'],
    journal: ['回忆手记', 'MEMORY JOURNAL'], gift: [giftNames[gift] ?? '树下的礼物', 'UNDER THE TREE'],
    letter: ['写给 2027 年的自己', 'A LETTER TO THE FUTURE'], archive: ['收藏与备份', 'THE ARCHIVE'],
    help: ['如何游览', 'EXPLORE THE TREE'],
  }

  return <main className={`experience ${isDay ? 'morning' : 'night'} ${hiddenUI ? 'quiet' : ''} ${focus ? 'in-focus' : ''} ${ritual !== undefined ? 'in-ritual' : ''} ${panel ? 'with-drawer' : ''}`}>
    <input className="sr-only" aria-label="上传照片文件" type="file" ref={photoInput} accept=".jpg,.jpeg,.png,.webp" multiple onChange={inputPhotos} tabIndex={-1} />
    <input className="sr-only" aria-label="上传本地照片文件夹" type="file" ref={element => {
      folderInput.current = element
      element?.setAttribute('webkitdirectory', '')
    }} multiple onChange={inputPhotos} tabIndex={-1} />
    <input className="sr-only" aria-label="替换照片文件" type="file" ref={replaceInput} accept=".jpg,.jpeg,.png,.webp" onChange={replacePhoto} tabIndex={-1} />
    <input className="sr-only" aria-label="选择回忆树备份" type="file" ref={backupInput} accept=".json" onChange={restoreBackup} tabIndex={-1} />

    <header className="topbar chrome">
      <div className="brand"><span className="brand-mark"><TreePine size={23} strokeWidth={1.25} /></span><div><strong>把今年挂在树上</strong><small>A CHRISTMAS KEEPSAKE</small></div></div>
      <div className="tools" aria-label="场景控制">
        <button className="tool-label" aria-label={isDay ? '切换到夜间' : '切换到日间'} onClick={() => changeSetting('day', !settings.day)}>{isDay ? <Sun size={16} /> : <Moon size={16} />}<span>{isDay ? '日间' : '夜间'}</span></button>
        <div className={'split-tool' + (settings.snow ? ' on' : '')}>
          <button aria-label={settings.snow ? '关闭下雪' : '开启下雪'} aria-pressed={!!settings.snow} onClick={() => changeSetting('snow', settings.snow ? 0 : 2)}><Snowflake size={17} /><span>下雪</span></button>
          <button className="split-arrow" aria-label="天气设置" aria-expanded={menu === 'weather'} onClick={() => setMenu(value => value === 'weather' ? undefined : 'weather')}><ChevronDown size={13} /></button>
        </div>
        <IconButton label="声音设置" active={menu === 'sound'} onClick={() => setMenu(value => value === 'sound' ? undefined : 'sound')}>{settings.muted || (!settings.music && !settings.ambient) ? <VolumeX size={17} /> : <Volume2 size={17} />}</IconButton>
        <IconButton label="全屏观赏" onClick={() => void toggleFull()}><Maximize size={16} /></IconButton>
        <IconButton label="收藏与备份" onClick={() => openPanel('archive')}><Settings2 size={17} /></IconButton>
      </div>
      {menu && <div className="popover" aria-label={menu === 'weather' ? '天气设置' : '声音设置'}>
        <div className="popover-title">{menu === 'weather' ? <CloudSnow size={19} /> : <AudioLines size={19} />}{menu === 'weather' ? '冬日天气' : '声音'}<IconButton label="关闭设置" onClick={() => setMenu(undefined)}><X size={14} /></IconButton></div>
        {menu === 'weather' ? <>
          <Field label="雪量"><select value={settings.snow} onChange={e => changeSetting('snow', +e.target.value as Settings['snow'])}>{['停雪', '小雪', '中雪', '大雪'].map((label, i) => <option key={label} value={i}>{label}</option>)}</select></Field>
          <label className="check-row"><input type="checkbox" checked={settings.globe} onChange={e => {
            const globe = e.target.checked
            setProject(current => ({ ...current, settings: { ...current.settings, globe, snow: globe && !current.settings.snow ? 2 : current.settings.snow } }))
          }} />水晶球模式</label>
        </> : <>
          <Field label="音量"><input type="range" min="0" max="1" step=".01" value={settings.volume} onChange={e => changeSetting('volume', +e.target.value)} /></Field>
          {([['music', '音乐盒旋律'], ['ambient', '环境音与铃声'], ['muted', '静音']] as const).map(([key, label]) => <label className="check-row" key={key}><input type="checkbox" checked={settings[key]} onChange={e => {
            void audio.current.unlock().catch(() => {})
            changeSetting(key, e.target.checked)
          }} />{label}</label>)}
        </>}
      </div>}
    </header>

    <section className="stage" aria-label="互动圣诞树">
      <div className="set set-night" style={{ backgroundImage: 'url(' + media('room-night.jpg') + ')' }} />
      <div className="set set-day" style={{ backgroundImage: 'url(' + media('room-day.jpg') + ')' }} />
      <div className="vignette" />
      <canvas ref={canvas} aria-label="3D 圣诞树。拖动转动，滚动缩放。" />
      <div className="stage-border chrome" aria-hidden="true"><i /><i /><i /><i /></div>
      {sceneStatus === 'loading' && <div className="loading-scene"><Sparkles size={20} /> 正在点亮橱窗</div>}
      {sceneStatus === 'failed' && <div className="loading-scene">此浏览器暂时无法渲染 3D 场景。你仍可打开回忆手记和礼物。</div>}

      <article className="intro chrome">
        <div className="edition"><span /> THE CHRISTMAS EDITION <b>2026</b></div>
        <h1 className={project.title?.trim() ? 'custom-title' : undefined}>{project.title?.trim() || <>把今年<br />挂在树上</>}<span className="title-period">.</span></h1>
        <p className="english-title">Hang the Year on the Tree<span>.</span></p>
        <span className="intro-rule" aria-hidden="true"><i /><Star size={12} strokeWidth={1.3} /><i /></span>
        <p className="intro-description">那些想带进新一年的瞬间，<br />就挂在这棵树上吧。</p>
        <button className="hero-button" onClick={() => openPanel('upload')}><Plus size={18} strokeWidth={1.5} /> {userPhotos.length ? '添加一份回忆' : '制作我的年度圣诞树'} <span aria-hidden="true"><ArrowRight size={15} /></span></button>
        {project.memories.length > 0 && !userPhotos.length && <button className="sample-entry" onClick={() => setViewing(true)}>欣赏示例圣诞树</button>}
        <div className="privacy"><LockKeyhole size={12} /> 照片仅保存在此设备</div>
      </article>

      {sceneStatus === 'live' && <div className="scene-controls chrome" aria-label="视角控制">
        <IconButton label={settings.rotate ? '暂停自动旋转' : '开启自动旋转'} active={!settings.rotate} onClick={() => changeSetting('rotate', !settings.rotate)}>{settings.rotate ? <Pause size={15} /> : <Play size={15} />}</IconButton>
        <IconButton label="放大" onClick={() => stage.current?.changeZoom(-0.10)}><Plus size={17} /></IconButton>
        <IconButton label="缩小" onClick={() => stage.current?.changeZoom(0.10)}><Minus size={17} /></IconButton>
        <IconButton label="重置视角" onClick={() => stage.current?.resetView()}><RotateCcw size={15} /></IconButton>
      </div>}
      <div className="stage-caption chrome"><span className="caption-rule" /> <span>{isDay ? 'CHRISTMAS MORNING' : 'CHRISTMAS NIGHT'}</span><span className="caption-label">{isDay ? '圣诞清晨' : '圣诞夜晚'}</span></div>
      <button className="scene-hint chrome" onClick={() => openPanel('help')}><Aperture size={15} /><span>拖动旋转 <b>·</b> 滚动缩放</span></button>
    </section>

    <footer className="dock chrome">
      <button className="dock-meta" onClick={() => openPanel('journal')}><Images size={18} /><span>{userPhotos.length} 份回忆{!userPhotos.length && project.memories.some(memory => memory.sample) ? <small> · 示例已挂上</small> : null}</span></button>
      <nav aria-label="回忆树功能">
        <button className={panel === 'upload' ? 'current' : ''} onClick={() => openPanel('upload')}><ImagePlus /><span>添加回忆</span></button>
        <button className={panel === 'decor' ? 'current' : ''} onClick={() => openPanel('decor')}><TreePine /><span>装饰圣诞树</span></button>
        <button className={panel === 'journal' ? 'current' : ''} onClick={() => openPanel('journal')}><BookOpen /><span>回忆手记</span></button>
        <button onClick={startPlayback}><Play /><span>重温 2026</span></button>
        <button className="ritual-button" onClick={startRitual}><Sparkles /><span>点亮今年</span></button>
      </nav>
      <button className="dock-view" onClick={() => { closePanel(); setMenu(undefined); setViewing(true) }}><Eye size={17} /> <span>纯观赏</span></button>
    </footer>

    {tip && !hiddenUI && <div className="tooltip" style={{ left: Math.max(5, Math.min(tip.x + 15, window.innerWidth - 175)), top: Math.max(10, tip.y - 36) }}><Star size={12} />{tip.name}</div>}
    {viewing && !focus && ritual === undefined && <button className="return-view floating" onClick={() => {
      setViewing(false)
      if (fullscreen) void document.exitFullscreen()
    }}><Eye size={16} /> 退出观赏</button>}

    {panel && !hiddenUI && <aside className={`drawer drawer-${panel} ${drawerPeek ? 'drawer-peek' : ''}`} aria-label={panelTitles[panel][0]}>
      <div className="drawer-header"><div><small>{panelTitles[panel][1]}</small><h2>{panelTitles[panel][0]}</h2></div><div className="drawer-tools">
        {(panel === 'journal' || panel === 'decor') && <IconButton label={drawerPeek ? '展开编辑面板' : '收起编辑面板'} active={drawerPeek} onClick={() => setDrawerPeek(value => !value)}>{drawerPeek ? <ChevronDown size={18} style={{ rotate: '180deg' }} /> : <ChevronDown size={18} />}</IconButton>}
        <IconButton label="关闭面板" onClick={closePanel}><X size={20} /></IconButton>
      </div></div>
      <div className="drawer-body">
        {panel === 'upload' && <>
          <p>把 2026 年的照片选出来，给每个瞬间留一根枝条。</p>
          <div className={'dropzone' + (drop ? ' dragging' : '')} onDragOver={event => { event.preventDefault(); setDrop(true) }} onDragLeave={() => setDrop(false)} onDrop={event => { event.preventDefault(); setDrop(false); void addPhotos(Array.from(event.dataTransfer.files)) }}>
            <ImagePlus size={30} strokeWidth={1.15} />
            <strong>将照片拖到这里</strong>
            <small>JPG、JPEG、PNG、WebP · 支持多选</small>
            <Action primary disabled={busy || !ready} onClick={() => photoInput.current?.click()}><Upload size={16} />{busy ? '正在整理照片…' : '选择照片'}</Action>
          </div>
          <Action disabled={busy || !ready} onClick={() => folderInput.current?.click()}><FolderOpen size={17} /> 导入整个文件夹</Action>
          <p className="fine"><LockKeyhole size={14} /> 图片会在此浏览器内校正、压缩和保存。</p>
        </>}
        {panel === 'decor' && <>
          <p>在树上选中挂饰后拖动它，也可以在这里调整枝条、尺寸和朝向。</p>
          <div className="row">
            <Field label="添加挂饰"><select value={newKind} onChange={e => setNewKind(e.target.value as OrnamentType)}>
              {Object.entries(ornamentNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></Field>
            <Action primary onClick={addOrnament}><Plus size={16} /> 添加</Action>
          </div>
          {defaultOrnament && <div className="section-line">
            <Field label="树上的挂饰"><select value={defaultOrnament.id} onChange={e => setOrnament(e.target.value)}>
              {project.ornaments.map((item, i) => <option value={item.id} key={item.id}>{ornamentNames[item.kind]} · {String(i + 1).padStart(2, '0')}</option>)}
            </select></Field>
            <Field label="样式"><select value={defaultOrnament.kind} onChange={e => updateOrnament(defaultOrnament.id, { kind: e.target.value as OrnamentType })}>
              {Object.entries(ornamentNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></Field>
            <PlacementControls item={defaultOrnament} change={patch => updateOrnament(defaultOrnament.id, patch)} />
            <Action onClick={() => { setProject(current => ({ ...current, ornaments: current.ornaments.filter(item => item.id !== defaultOrnament.id) })); notify('挂饰已取下') }}><Trash2 size={15} /> 取下挂饰</Action>
          </div>}
          <div className="action-row">
            <Action primary onClick={() => { setProject(current => ({ ...current, ornaments: autoDecorate(current.ornaments, shownItems) })); notify('已重新布置圣诞树') }}><Sparkles size={15} /> 智能布置</Action>
            <Action onClick={() => { setProject(current => ({ ...current, ornaments: defaultOrnaments() })); setOrnament('front-bow'); notify('已恢复默认挂饰') }}><RotateCcw size={15} /> 恢复默认挂饰</Action>
          </div>
        </>}
        {panel === 'journal' && <>
          <div className="action-row compact">
            <Action primary disabled={busy || !ready} onClick={() => photoInput.current?.click()}><Plus size={16} /> 添加照片</Action>
            <Action disabled={!memories.length} onClick={rearrangePhotos}><Sparkles size={15} /> 自动布置</Action>
          </div>
          <div className="placement-grid">
            <Field label="按月份整理"><select value={month} onChange={e => {
              const filter = e.target.value
              const match = memories.find(memory => filter === 'all' || (filter === 'none' ? !memory.date : memory.date.slice(5, 7) === filter))
              setMonth(filter); setPage(0); setMemory(match?.id ?? '')
            }}>
              <option value="all">所有月份</option>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{i + 1} 月</option>)}
              <option value="none">日期待填写</option>
            </select></Field>
            <Field label="放映顺序"><select value={settings.sort} onChange={e => changeSetting('sort', e.target.value as Settings['sort'])}><option value="date">按日期</option><option value="manual">手动顺序</option></select></Field>
          </div>
          <div className="memory-grid" aria-label="照片列表">
            {visibleMemories.map(memory => <button key={memory.id} className={activeMemory === memory.id ? 'selected' : ''} onClick={() => setMemory(memory.id)}>
              <img src={memory.thumb} alt="" loading="lazy" /><span>{memory.title || '未命名'}</span>{memory.sample && <small>示例</small>}
            </button>)}
            {!visibleMemories.length && <p className="fine">这里还没有照片。</p>}
          </div>
          {lastPage > 0 && <div className="pager"><IconButton label="上一批照片" onClick={() => {
            const index = Math.max(0, pageIndex - 1)
            setPage(index); setMemory(filtered[index * PAGE]?.id ?? '')
          }}><ArrowLeft size={15} /></IconButton><span>{pageIndex + 1} / {lastPage + 1} 批 · {filtered.length} 张</span><IconButton label="下一批照片" onClick={() => {
            const index = Math.min(lastPage, pageIndex + 1)
            setPage(index); setMemory(filtered[index * PAGE]?.id ?? '')
          }}><ArrowRight size={15} /></IconButton></div>}
          {canEdit && editedMemory && <div className="section-line memory-form">
            <div className="action-row compact">
              <Action onClick={() => openPhoto(editedMemory.id)}><Eye size={15} /> 查看照片</Action>
              <Action onClick={() => replaceInput.current?.click()}><ImagePlus size={15} /> 替换</Action>
            </div>
            <Field label="回忆标题"><input value={editedMemory.title} maxLength={96} onChange={e => updateMemory(editedMemory.id, { title: e.target.value })} /></Field>
            <Field label="拍摄日期"><input type="date" value={editedMemory.date} onChange={e => updateMemory(editedMemory.id, { date: e.target.value })} /></Field>
            <Field label="地点"><input value={editedMemory.place} placeholder="在哪里" onChange={e => updateMemory(editedMemory.id, { place: e.target.value })} /></Field>
            <Field label="心情与回忆"><textarea rows={3} value={editedMemory.note} placeholder="那天发生了什么？" onChange={e => updateMemory(editedMemory.id, { note: e.target.value })} /></Field>
            <Field label="相框样式"><select value={editedMemory.frame} onChange={e => updateMemory(editedMemory.id, { frame: e.target.value as Frame })}>
              {Object.entries(frameNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select></Field>
            <PlacementControls item={editedMemory} change={patch => updateMemory(editedMemory.id, patch)} />
            <div className="action-row compact">
              <Action onClick={() => shiftMemory(-1)}><ArrowUp size={15} /> 提前</Action>
              <Action onClick={() => shiftMemory(1)}><ArrowDown size={15} /> 延后</Action>
              <Action onClick={() => {
                setProject(current => ({ ...current, memories: current.memories.filter(item => item.id !== editedMemory.id) }))
                setMemory(filtered.find(item => item.id !== editedMemory.id)?.id ?? '')
                notify('已取下这份回忆')
              }}><Trash2 size={15} /> 删除照片</Action>
            </div>
          </div>}
        </>}
        {panel === 'gift' && giftContent && <>
          <div className="gift-switch" aria-label="选择礼盒">{giftNames.map((name, index) => <IconButton key={name} label={name} active={index === gift} onClick={() => openGift(index)}><GiftIcon size={20} /></IconButton>)}</div>
          {giftContent.mode === 'photo' && selectedGiftPhoto ? <button className="gift-image" onClick={() => openPhoto(selectedGiftPhoto.id)}>
            <img src={selectedGiftPhoto.image} alt={selectedGiftPhoto.title} /><span>{selectedGiftPhoto.sample ? '示例 · ' : ''}{selectedGiftPhoto.title || '一份回忆'}</span>
          </button> : giftContent.mode === 'photo' ? <p>盒子里还没有照片。</p> : <div className="gift-note"><Mail size={26} strokeWidth={1.2} /><p>{giftContent.text || '这是一张留给你的空白纸。'}</p></div>}
          <Field label="盒子里装什么"><select value={giftContent.mode} onChange={e => editGift({ mode: e.target.value as Gift['mode'] })}>
            {Object.entries(giftModes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></Field>
          {giftContent.mode !== 'photo' && <Field label="想放进盒子的话"><textarea value={giftContent.text} rows={5} onChange={e => editGift({ text: e.target.value })} /></Field>}
          <Action onClick={() => openPanel('letter')}><Mail size={16} /> 写给 2027 年的自己</Action>
        </>}
        {panel === 'letter' && <>
          <p>亲爱的 2027 年的我，</p>
          <Field label="信纸"><textarea className="letter-paper" value={project.letter} rows={10} placeholder="过去的一年，有什么想继续带着走？" onChange={e => {
            const letter = e.target.value
            setProject(current => ({ ...current, letter }))
          }} /></Field>
          <Action primary disabled={!ready} onClick={() => saveProject(recent.current).then(() => { notify('信已收入树下的信封'); closePanel() }).catch(() => notify('保存失败，请导出备份'))}><Mail size={16} /> 封存来信</Action>
        </>}
        {panel === 'archive' && <>
          <Field label="年度标题"><input value={project.title ?? ''} maxLength={64} placeholder="把今年挂在树上" onChange={e => { const title = e.target.value; setProject(current => ({ ...current, title })) }} /></Field>
          <p className="fine"><LockKeyhole size={15} /> {saved}</p>
          <div className="action-row">
            <Action disabled={!ready} onClick={() => saveProject(recent.current).then(() => notify('回忆树已保存')).catch(() => notify('保存失败，请导出备份'))}><Save size={16} /> 手动保存</Action>
            <Action onClick={() => openGift(0)}><GiftIcon size={16} /> 打开树下礼物</Action>
          </div>
          <div className="section-line">
            <h3>完整备份</h3>
            <p>备份包含照片、手记、装饰、礼物和场景设置。</p>
            <div className="action-row">
              <Action primary disabled={!ready} onClick={() => exportProject(recent.current).then(() => notify('完整回忆备份已导出')).catch(() => notify('备份导出失败'))}><Download size={16} /> 导出备份</Action>
              <Action disabled={!ready} onClick={() => backupInput.current?.click()}><Upload size={16} /> 导入备份</Action>
            </div>
          </div>
          <div className="section-line">
            <h3>高清场景截图</h3>
            <div className="check-line">
              <label className="check-row"><input type="checkbox" checked={snapshot.title} onChange={e => setSnapshot(value => ({ ...value, title: e.target.checked }))} />显示标题</label>
              <label className="check-row"><input type="checkbox" checked={snapshot.year} onChange={e => setSnapshot(value => ({ ...value, year: e.target.checked }))} />显示年份</label>
            </div>
            <Field label="祝福文字（选填）"><input value={snapshot.greeting} maxLength={100} onChange={e => setSnapshot(value => ({ ...value, greeting: e.target.value }))} /></Field>
            <Action disabled={sceneStatus !== 'live'} onClick={() => stage.current?.snapshot({ ...snapshot, caption: project.title?.trim() }).then(blob => { download(blob, '圣诞回忆树-2026.png'); notify('高清截图已导出') }).catch(() => notify('无法生成截图'))}><Camera size={17} /> 导出 PNG</Action>
          </div>
          <div className="section-line action-row">
            <Action disabled={!ready} onClick={() => void resetProject(false)}><RotateCcw size={16} /> 恢复初始回忆树</Action>
            <Action disabled={!ready} onClick={() => void resetProject(true)}><Trash2 size={16} /> 清除个人数据</Action>
          </div>
        </>}
        {panel === 'help' && <>
          <div className="help-list"><p><RotateCw size={20} /> 拖动树身，从任意方向欣赏。用滚轮或双指调整远近。</p><p><Images size={20} /> 点击照片查看回忆。在手记里可以筛选月份、调整相框和位置。</p><p><GiftIcon size={20} /> 点击树下的礼盒或信封，打开你藏在里面的话。</p><p><Sparkles size={20} /> 点击树顶的星星，开启「点亮今年」。</p></div>
          <div className="action-row"><Action onClick={() => openGift(0)}><GiftIcon size={16} /> 树下礼物</Action><Action onClick={() => openPanel('letter')}><Mail size={16} /> 写给 2027</Action></div>
          <Action onClick={() => { closePanel(); setViewing(true) }}><Eye size={16} /> 进入纯观赏</Action>
        </>}
      </div>
    </aside>}

    {photo && <section className={'photo-overlay' + (playing ? ' playback' : '')} aria-label={playing ? '重温我的 2026' : '查看回忆'}>
      <button className="floating photo-close" onClick={closePhoto}><X size={17} /> {playing ? '退出放映' : '归还照片'}</button>
      <article className="photo-card">
        <figure key={photo.id}><img src={photo.image} alt={photo.title || '回忆照片'} /></figure>
        <div className="photo-copy" key={photo.id + '-text'}>
          <small>{playing ? '重温我的 2026' : photo.sample ? '示例风景' : '树上的回忆'} <span> · </span> {dateLabel(photo.date)}</small>
          <h2>{photo.title || '未命名的回忆'}</h2>
          {photo.place && <p className="photo-place">{photo.place}</p>}
          {photo.note && <p className="photo-note">{photo.note}</p>}
        </div>
        <div className="photo-nav">
          <IconButton label="上一张照片" onClick={() => navigatePhoto(-1)}><ArrowLeft size={17} /></IconButton>
          {playing && <IconButton label={paused ? '继续放映' : '暂停放映'} onClick={() => {
            if (paused && collection.at(-1)?.id === focus) setFocus(collection[0]?.id)
            setPaused(value => !value)
          }}>{paused ? <Play size={16} /> : <Pause size={16} />}</IconButton>}
          <IconButton label="下一张照片" onClick={() => navigatePhoto(1)}><ArrowRight size={17} /></IconButton>
        </div>
      </article>
    </section>}

    {ritual !== undefined && <section className={'ritual-overlay' + (ritualEnd ? ' finale' : '')} aria-label="点亮今年">
      <button className="floating photo-close" onClick={stopRitual}><X size={16} /> {ritualEnd ? '回到树前' : '跳过仪式'}</button>
      {!ritualEnd && <div className="ritual-progress"><Star size={13} /><span /></div>}
      {ritualEnd && <div className="ritual-message"><Star size={21} strokeWidth={1.2} /><h2>原来这一年，<br className="mobile-break" />也有这么多值得记住的瞬间。</h2><p>A year worth remembering.</p><button onClick={startRitual}><RotateCcw size={14} /> 再点亮一次</button></div>}
    </section>}
    {toast && <div className="toast" role="status"><Check size={15} /> {toast}</div>}
    {!hiddenUI && <button className="mobile-help" title="如何游览" aria-label="如何游览" onClick={() => openPanel('help')}><CircleHelp size={19} /></button>}
  </main>
}
