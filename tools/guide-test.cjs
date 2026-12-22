// Drive the production guide targets with real pointer events, including in offline builds.
// Read the authored coordinates independently of the running tutorial and its drag snapping.
// Audio, canvas and WebGL checks may start at the same time.
const file = __dirname + '/../temp/guide-test-' + process.pid + '.cjs'
require('esbuild').buildSync({
  stdin: {
    resolveDir: __dirname + '/../src',
    contents: `
      export { freeOpenings } from '../tools/free-openings'
      export { campaign } from './core/Campaign'
      export { demoRoutes } from './core/DemoRoutes'
      export { Config } from './core/GameConfig'
      export { shapes } from './board/PieceGenerator'
    `,
  },
  bundle: true,
  platform: 'node',
  outfile: file,
})
const { campaign, demoRoutes, Config, shapes, freeOpenings } = require(file)
require('node:fs').unlinkSync(file)

function aim(level, { slot, x, y }, top = 252, step = 0) {
  const stage = campaign[level - 1]
  const tray = step < stage.hand.filter(Boolean).length ? stage.hand : stage.next
  const { w, h } = shapes[tray[slot]]
  return {
    slot, x, y, w, h,
    from: 145 + 230 * slot,
    toX: 47 + 82 * (x + w / 2),
    toY: top + 82 * (y + h / 2) + Config.anim.lift,
  }
}

function target(level, step = 0, top = 252) {
  const code = demoRoutes[level - 1][step]
  const move = campaign[level - 1].guide?.[step] || (step === 0 && freeOpenings[level]) || {
    slot: code >> 6, x: code & 7, y: (code >> 3) & 7,
  }
  return aim(level, move, top, step)
}

module.exports = { aim, campaign, Config, demoRoutes, shapes, target }
