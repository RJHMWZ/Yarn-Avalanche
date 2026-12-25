import { readDailyClears } from '../core/Daily'
import { skinNames } from '../core/GameConfig'
import { last } from '../core/Levels'
import { PlayerProfile, readProfile } from '../core/PlayerProfile'

const key = 'YarnAvalanche.v1'
const nonnegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

// Read each field independently so one bad value cannot discard unrelated progress.
export function readSave(raw?: unknown) {
  const saved = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const rankScore = nonnegative(saved.rankScore) ? saved.rankScore : 0
  const win = saved.lastWin as { level?: unknown; before?: unknown }
  const music = saved.music !== false
  return {
    profile: readProfile(saved.profile as Partial<PlayerProfile>),
    dailyClears: readDailyClears(saved.dailyClears ?? saved.dailyStars),
    dailyRewardDay: Number.isSafeInteger(saved.dailyRewardDay) ? (saved.dailyRewardDay as number) : null,
    cleared: nonnegative(saved.cleared) ? Math.min(last, saved.cleared) : 0,
    best: nonnegative(saved.best) ? saved.best : 0,
    rankScore,
    lastWin:
      nonnegative(win?.level) &&
      win.level >= 1 &&
      win.level <= last &&
      nonnegative(win.before) &&
      win.before <= rankScore
        ? { level: win.level, before: win.before }
        : null,
    music,
    // Music controlled all sound in older saves. Preserve that mute on upgrade.
    effects: typeof saved.effects === 'boolean' ? saved.effects : music,
    skin: nonnegative(saved.skin) && saved.skin < skinNames.length ? saved.skin : 0,
    guide: saved.guide === true,
    shake: saved.shake !== false,
    reduced:
      typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
    quality: 2,
  }
}

export class SaveManager {
  data: ReturnType<typeof readSave>
  constructor() {
    let raw: unknown
    try {
      raw = JSON.parse(Laya.LocalStorage.getItem(key) || 'null')
    } catch {}
    this.data = readSave(raw)
  }
  reset() {
    this.data = readSave()
    this.save()
  }
  setLevel(id: number) {
    this.data.cleared = id - 1
    this.data.guide = id > 1
    this.save()
  }
  save() {
    // Motion preference and adaptive rendering quality belong to this session.
    const { reduced, quality, ...saved } = this.data
    try {
      Laya.LocalStorage.setItem(key, JSON.stringify(saved))
    } catch {}
  }
}
