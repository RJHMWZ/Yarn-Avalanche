import { last, lessons } from './Levels'

export const dayMs = 86400000
export type DailyStars = Record<number, number>

// Use the device calendar, then count whole calendar dates so DST changes cannot skip a puzzle.
export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs
}
export function dailyLevel(day: number) {
  // A stride of 13 visits all 47 verified free-play openings once before repeating.
  const count = last - lessons
  return lessons + 1 + ((((day * 13) % count) + count) % count)
}
export function finishDaily(stars: DailyStars, day: number, earned: number) {
  stars[day] = Math.max(stars[day] || 0, earned)
  for (const key of Object.keys(stars)) if (Number(key) < day - 7) delete stars[Number(key)]
}
