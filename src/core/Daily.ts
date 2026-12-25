import { Config } from './GameConfig'
import { last, lessons } from './Levels'

export const dayMs = 86400000
export type DailyProgress = { dailyClears: Record<number, boolean>; dailyRewardDay: number | null }

// Preserve completed calendar dates when loading the older numeric ratings.
export function readDailyClears(saved?: unknown) {
  const clears: Record<number, boolean> = {}
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const key of Object.keys(saved)) {
      const day = Number(key)
      const value = (saved as Record<string, unknown>)[key]
      if (Number.isSafeInteger(day) && (value === true || value === 1 || value === 2 || value === 3))
        clears[day] = true
    }
  }
  return clears
}

// Use the device calendar, then count whole calendar dates so DST changes cannot skip a puzzle.
export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs
}
export function dailyLevel(day: number) {
  // A stride of 13 visits all 47 verified free-play openings once before repeating.
  const count = last - lessons
  return lessons + 1 + ((((day * 13) % count) + count) % count)
}
// A completion can predate the introduction of first-win rewards.
export function dailyReward(progress: DailyProgress, day: number) {
  return progress.dailyRewardDay == null || day > progress.dailyRewardDay ? Config.winPoints.daily : 0
}
export function finishDaily(progress: DailyProgress, day: number) {
  const points = dailyReward(progress, day)
  if (points) progress.dailyRewardDay = day
  const clears = progress.dailyClears
  clears[day] = true
  for (const key of Object.keys(clears)) if (Number(key) < day - 7) delete clears[Number(key)]
  return points
}
