import type { Settings } from './data'

const melody: [number, number][] = [
  [76, 0], [79, 0.5], [81, 1], [79, 2], [76, 2.5], [74, 3], [72, 4], [67, 4.5],
  [72, 5], [76, 6], [74, 6.5], [71, 7], [72, 8], [76, 8.5], [79, 9], [84, 10],
  [83, 10.5], [79, 11], [81, 12], [76, 12.5], [74, 13], [72, 14], [67, 15],
]
const bass = [48, 55, 53, 55, 48, 52, 53, 55]
const beat = 0.54
const loop = 16 * beat

export class WinterAudio {
  private context?: AudioContext
  private master?: GainNode
  private music?: GainNode
  private air?: GainNode
  private fire?: GainNode
  private timer?: number
  private start = 0
  private step = 0
  private settings?: Settings
  private ritual = false

  async unlock() {
    if (!this.context) {
      const context = new AudioContext()
      this.context = context
      this.master = context.createGain()
      this.master.gain.value = 0
      this.master.connect(context.destination)
      this.music = context.createGain()
      this.music.gain.value = 0
      this.music.connect(this.master)
      this.air = this.noise(460, 'lowpass')
      this.fire = this.noise(340, 'bandpass')
      this.timer = window.setInterval(() => this.schedule(), 100)
      this.start = context.currentTime + 0.06
    }
    if (this.context.state !== 'running') await this.context.resume()
    this.apply()
  }

  private noise(frequency: number, type: BiquadFilterType) {
    const context = this.context!
    const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate)
    const values = buffer.getChannelData(0)
    let drift = 0
    for (let i = 0; i < values.length; i++) {
      drift = drift * 0.946 + (Math.random() * 2 - 1) * 0.054
      values[i] = drift
    }
    const source = context.createBufferSource()
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    const gain = context.createGain()
    gain.gain.value = 0
    source.buffer = buffer
    source.loop = true
    source.connect(filter).connect(gain).connect(this.master!)
    source.start()
    return gain
  }

  update(settings: Settings, ritual: boolean) {
    this.settings = settings
    this.ritual = ritual
    this.apply()
  }

  private apply() {
    const context = this.context
    const settings = this.settings
    if (!context || !settings) return
    const time = context.currentTime
    this.master!.gain.setTargetAtTime(settings.muted ? 0 : settings.volume, time, 0.13)
    this.music!.gain.setTargetAtTime(settings.music || this.ritual ? 0.64 : 0, time, this.ritual ? 0.9 : 0.22)
    this.air!.gain.setTargetAtTime(settings.ambient ? (settings.snow ? 0.26 : 0.12) : 0, time, 0.5)
    this.fire!.gain.setTargetAtTime(settings.ambient && !settings.day ? 0.12 : 0, time, 0.5)
  }

  private note(midi: number, time: number, volume: number, destination: AudioNode) {
    const context = this.context!
    for (const [ratio, level, length] of [[1, 1, 1.8], [2.01, 0.26, 0.8], [3.997, 0.1, 0.39]]) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * ratio
      gain.gain.setValueAtTime(0.0001, time)
      gain.gain.exponentialRampToValueAtTime(volume * level, time + 0.013)
      gain.gain.exponentialRampToValueAtTime(0.0001, time + length)
      oscillator.connect(gain).connect(destination)
      oscillator.start(time)
      oscillator.stop(time + length + 0.01)
    }
  }

  private schedule() {
    const context = this.context!
    if (context.state !== 'running') return
    const now = context.currentTime
    if (this.start + this.step * loop < now - loop) this.step = Math.floor((now - this.start) / loop)
    const base = this.start + this.step * loop
    if (base > now + 0.22) return
    const notes = [...melody.map(([note, time]) => [note, time * beat, 0.13]),
      ...bass.flatMap((note, i) => [[note, i * 2 * beat, 0.07], [note + 7, (i * 2 + 1) * beat, 0.042]])]
    if (this.settings?.music || this.ritual) {
      for (const [note, offset, volume] of notes) {
        if (base + offset >= now - 0.04) this.note(note, Math.max(now, base + offset), volume, this.music!)
      }
    } else {
      this.start = now + 0.08
      this.step = 0
      return
    }
    this.step++
  }

  effect(kind: 'touch' | 'gift' | 'bell') {
    if (!this.context || this.context.state !== 'running' || !this.settings?.ambient) return
    const notes = kind === 'gift' ? [67, 72, 76, 84] : kind === 'bell' ? [81, 88] : [86]
    notes.forEach((note, i) => this.note(note, this.context!.currentTime + i * 0.09, 0.065, this.master!))
  }

  dispose() {
    clearInterval(this.timer)
    void this.context?.close()
    this.context = undefined
  }
}
