import { Config, Random } from '../core/GameConfig'
export type Piece = { shape: string; color: number }
export type Shape = { id: string; w: number; h: number; offsets: number[]; group: number }
export const shapes: Record<string, Shape> = {}
function add(group: number, id: string, pattern: string, turns = 1) {
  let rows = pattern.split('/')
  for (let i = 0; i < turns; i++) {
    const h = rows.length,
      w = rows[0].length,
      offsets: number[] = []
    rows.forEach((row, y) =>
      row.split('').forEach((a, x) => {
        if (a === '1') offsets.push(y * 8 + x)
      }),
    )
    const key = id + (i || '')
    shapes[key] = { id: key, w, h, offsets, group }
    rows = Array.from({ length: w }, (_, x) =>
      rows
        .map((row) => row[x])
        .reverse()
        .join(''),
    )
  }
}
add(0, 'one', '1')
for (let n = 2; n <= 5; n++) add(n === 2 ? 0 : n === 5 ? 3 : 1, 'bar' + n, '1'.repeat(n), 2)
add(1, 'box', '11/11')
add(3, 'big', '111/111/111')
add(0, 'corner', '10/11', 4)
add(1, 'L4', '10/10/11', 4)
add(2, 'largeL', '100/100/111', 4)
add(2, 'T', '111/010', 4)
add(2, 'S', '011/110', 2)
add(2, 'Z', '110/011', 2)
add(2, 'cross', '010/111/010')
export function generate(r: Random, distribution = Config.weights): Piece[] {
  const pool = Object.keys(shapes).map((k) => shapes[k]),
    colors = Config.colors.map((_, i) => i),
    out: Piece[] = []
  while (out.length < 3) {
    const weights = distribution.map((v, i) => (pool.some((p) => p.group === i) ? v : 0))
    let a = r.next() * weights.reduce((x, y) => x + y)
    const g = weights.findIndex((v) => (a -= v) < 0)
    const s = r.pick(pool.filter((p) => p.group === g))
    pool.splice(pool.indexOf(s), 1)
    out.push({ shape: s.id, color: colors.splice(Math.floor(r.next() * colors.length), 1)[0] })
  }
  return out
}
