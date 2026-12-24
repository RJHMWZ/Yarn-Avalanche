// Stable texture IDs. Avatars are cosmetics, independent of progress and the current level.
export const avatarIds = [2, 26, 28, 5, 40, 32, 33, 50]
export const frameCount = 8
export const nameLimit = 12
export type PlayerProfile = { name: string; avatar: number; frame: number }

export function playerName(value: string) {
  const clean = value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
  return Array.from(clean).slice(0, nameLimit).join('').trim()
}
export function readProfile(raw?: Partial<PlayerProfile>): PlayerProfile {
  const name = typeof raw?.name === 'string' ? playerName(raw.name) : ''
  return {
    name: name || 'Player',
    avatar: avatarIds.indexOf(raw?.avatar) >= 0 ? raw.avatar : avatarIds[0],
    frame: Number.isInteger(raw?.frame) && raw.frame >= 0 && raw.frame < frameCount ? raw.frame : 0,
  }
}

// Keep names inside their column on both renderers without cutting a Unicode character in half.
export function fitName(name: string, width: number, maxSize: number) {
  const units = Array.from(name).reduce(
    (n, c) => n + (/[ilIjt .]/.test(c) ? 0.35 : /[a-z0-9]/.test(c) ? 0.62 : 1),
    0,
  )
  return Math.min(maxSize, Math.floor(width / Math.max(units, 1)))
}
