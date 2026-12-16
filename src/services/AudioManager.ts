import { Config } from '../core/GameConfig'
const key = 'YarnAvalanche.v1'
export class SaveManager {
  data = {
    cleared: 0,
    stars: Array(50).fill(0) as number[],
    best: 0,
    music: true,
    guide: false,
    shake: true,
    reduced: false,
    quality: 2,
  }
  constructor() {
    try {
      const saved = JSON.parse(Laya.LocalStorage.getItem(key) || '{}')
      delete saved.sound
      delete saved.reduced
      delete saved.quality
      Object.assign(this.data, saved)
    } catch {}
  }
  private original: typeof this.data = null
  get testing() {
    return !!this.original
  }
  beginTest() {
    if (this.original) return
    this.original = this.data
    this.data = { ...this.data, stars: this.data.stars.slice() }
  }
  endTest() {
    if (this.original) this.data = this.original
    this.original = null
  }
  save() {
    if (this.testing) return
    try {
      Laya.LocalStorage.setItem(key, JSON.stringify(this.data))
    } catch {}
  }
}
export class AudioManager {
  private last: Record<string, number> = {}
  private playing = false
  constructor(private save: SaveManager) {
    Laya.SoundManager.musicVolume = Config.audio.music
    Laya.SoundManager.soundVolume = Config.audio.sound
  }
  music(enabled = true) {
    const on = enabled && this.save.data.music
    if (on === this.playing) return
    this.playing = on
    if (on) Laya.SoundManager.playMusic('resources/audio/Music.mp3', 0)
    else Laya.SoundManager.stopMusic()
  }
  play(id: string) {
    const now = Laya.timer.currTimer
    if (!this.save.data.music || now - this.last[id] < Config.audio.interval) return
    this.last[id] = now
    Laya.SoundManager.playSound('resources/audio/' + id + '.mp3')
  }
  reset() {
    Laya.SoundManager.stopAll()
    this.playing = false
    this.last = {}
  }
}
