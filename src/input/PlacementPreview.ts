import { Lines } from '../board/BoardModel'
import { G, pic, layout, X, Y } from '../ui/Art'
import { Config, clamp, wave } from '../core/GameConfig'
import { DragController } from './DragController'
import { shapes } from '../board/PieceGenerator'
export function preview(g: G, d: DragController, time: number) {
  const p = d.piece
  for (const i of shapes[p.shape].offsets) {
    const x = d.x + (i % 8),
      y = d.y + (i >> 3)
    if (x < 0 || y < 0 || x >= 8 || y >= 8) continue
    const j = x + y * 8
    if (d.valid) {
      pic(g, 'halo', X(j), Y(j), 115, 115, 0.75, Config.colors[p.color])
      pic(g, 'b' + p.color, X(j), Y(j), 82, 82, 0.58 + 0.1 * Math.cos(time * 0.012))
    } else pic(g, 'halo', X(j), Y(j), 112, 112, 0.85, '#ff5d4c')
  }
}
export function tension(g: G, hit: Lines, time: number) {
  if (hit.cells.length === 64) {
    g.drawRoundRect(47, layout.top, 656, 656, 24, 24, 24, 24, null, '#ffe579', 6)
    return
  }
  const sag = 18 * (1 - clamp(time / 170)) - 3 * wave((time - 170) / 120)
  function line(id: number, h: boolean) {
    const base = h ? Y(id * 8) : X(id),
      start = h ? 47 : layout.top
    const steps = Math.abs(sag) < 0.01 ? 1 : 16
    // Keep all strokes together, then draw the frame stitches and glows from one atlas.
    for (let j = 0; j < steps; j++) {
      const step = 656 / steps,
        x = start + j * step,
        y = base + sag * Math.sin((j * Math.PI) / steps),
        ny = base + sag * Math.sin(((j + 1) * Math.PI) / steps)
      g.drawLine(h ? x : y, h ? y : x, h ? x + step : ny, h ? ny : x + step, '#ffae28', 6)
      g.drawLine(h ? x : y, h ? y : x, h ? x + step : ny, h ? ny : x + step, '#fffacc', 2)
    }
    g.save()
    g.translate(h ? 375 : base, h ? base : layout.top + 328)
    if (!h) g.rotate(Math.PI / 2)
    pic(g, 'stitches', 0, -40, 656, 8)
    pic(g, 'stitches', 0, 40, 656, 8)
    g.restore()
    if (steps > 1)
      for (let j = 0; j < steps; j++) {
        const x = start + j * 41 + 20,
          y = base + sag * Math.sin((j * Math.PI) / steps)
        pic(g, 'halo', h ? x : y, h ? y : x, h ? 103 : 36, h ? 36 : 103, 0.64, '#ffeb63')
      }
    for (let j = 0; j < 8; j++) {
      const d = (time * 0.66 + j * 82) % 656,
        y = base + sag * Math.sin((d * Math.PI) / 656),
        z = start + ((time * 0.29 + j * 82) % 656)
      pic(g, 'halo', h ? start + d : y, h ? y : start + d, h ? 49 : 16, h ? 16 : 49, 0.96, '#fff4ac')
      for (let b = base - 40; b <= base + 40; b += 80)
        pic(g, 'halo', h ? z : b, h ? b : z, 48, 48, 0.65, '#ffda44')
    }
  }
  for (const row of hit.rows) line(row, true)
  for (const col of hit.cols) line(col, false)
  for (const row of hit.rows)
    for (const col of hit.cols) {
      const x = X(col),
        y = Y(row * 8)
      pic(g, 'halo', x, y, 165, 165, 1, '#ffdf44')
      pic(g, 'shine', x, y, 86)
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2,
          d = (time * 0.45) % 210
        pic(g, 'shine', x + d * Math.cos(a), y + d * Math.sin(a), 20)
      }
    }
}

// Run four golden threads around the stitched frame while the light travels
// from the proposed placement to the outside of the board.
export function clearPreview(g: G, cx: number, cy: number, age: number, reduced: boolean) {
  const t = reduced ? 390 : age
  const top = layout.top
  const pulse = 0.5 + 0.5 * Math.cos(t / 145)
  g.drawRoundRect(42, top - 5, 666, 666, 26, 26, 26, 26, null, '#e68821', 11)
  g.drawRoundRect(42, top - 5, 666, 666, 26, 26, 26, 26, null, '#fff6ae', 5)
  const radius = ((t + 110) % 1320) * 0.86
  for (let i = 0; i < 64; i++) {
    const x = X(i),
      y = Y(i)
    const dist = Math.hypot(x - cx, y - cy)
    const light = clamp(1 - Math.abs(dist - radius) / 147)
    if (light > 0) {
      pic(g, 'halo', x, y, 145, 145, light * 0.84, '#fff2a0')
      if ((i + (i >> 3)) % 2 === 0) pic(g, 'shine', x - 18, y - 19, light * 42, light * 51, light)
    }
  }
  for (let side = 0; side < 4; side++) {
    g.save()
    g.translate(375, top + 328)
    g.rotate((side * Math.PI) / 2)
    for (let j = 0; j < 22; j++) {
      const x = -310 + j * 29
      const u = (t / 1200 + 1 - j / 22) % 1
      g.drawLine(x, -317, x + 17, -324, u < 0.26 ? '#ffffff' : '#ffeb93', 4)
    }
    // Keep the stitches together so every highlight can use the same texture batch.
    for (let j = 0; j < 22; j++) {
      const u = (t / 1200 + 1 - j / 22) % 1
      if (u < 0.38) pic(g, 'halo', -310 + j * 29, -330, 92, 85, 0.88 * (1 - u / 0.38), '#ffcf36')
    }
    const x = -317 + 634 * ((t % 1200) / 1200)
    g.save()
    g.translate(x, -331)
    g.rotate(t / 86)
    pic(g, 'ball' + [1, 0, 3, 2][side], 0, 0, 43)
    g.restore()
    pic(g, 'shine', x - 11, -345, 31, 37)
    pic(g, 'halo', -321, -320, 124, 124, 0.96, '#ffb329')
    pic(g, 'star', -321, -320, 45 + pulse * 10)
    for (let j = 0; j < 8; j++) {
      const u = (t / 1030 + j * 0.382 + side * 0.27) % 1
      const px = -285 + j * 81 + Math.sin(u * 5 + j) * 17
      const y = -290 - 83 * u
      const size = wave(u) * (j % 3 === 0 ? 32 : 17)
      pic(g, 'shine', px, y, size, size * 1.32, 1, '#fffad5')
    }
    g.restore()
  }
}
