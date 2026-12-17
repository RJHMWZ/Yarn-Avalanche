// Local opponents. Use stable identities and progressively wider score gaps.
const names =
  'Gizmo Fang Ziggy Slush Pico Munch Boo Fizz Jinx Dot Yeti Mia Luna Milo Hazel Coco Theo Finn Ivy Nova'.split(
    ' ',
  )
const opponents = 999
export const rivals = Array.from({ length: opponents }, (_, i) => {
  const n = opponents - i
  return {
    name: names[i % names.length] + (i < names.length ? '' : String(Math.floor(i / names.length) + 10)),
    avatar: i === 1 ? 8 : i === 2 ? 31 : 1 + ((i * 13 + 3) % 50),
    score: Math.round(45 * n + 0.145 * n * n),
  }
})

export function rankOf(score: number) {
  let lo = 0,
    hi = rivals.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (rivals[mid].score > score) lo = mid + 1
    else hi = mid
  }
  return lo + 1
}
