const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
require('./campaign.cjs')
const paths = require('../temp/routes.json')
const shapeMap = require('esbuild').buildSync({
  entryPoints: ['src/board/PieceGenerator.ts'],
  bundle: true,
  platform: 'node',
  outfile: 'temp/shapes.cjs',
})
const shapes = require('../temp/shapes.cjs').shapes
const server = require('./preview.cjs')(0)
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const page = await browser.newPage({ viewport: { width: 450, height: 800 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    // Hold the largest texture until after the first tap. Home must be interactive without it.
    let releaseImage
    const imageGate = new Promise((resolve) => {
      releaseImage = resolve
    })
    await page.route('**/toys.png', async (route) => {
      await imageGate
      await route.continue()
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    await page.evaluate(() => {
      window.game = scene.getComponent(Yarn.Main).game
      game.save.data.music = false
    })
    const memory = []
    const cdp = await page.context().newCDPSession(page)
    await page.mouse.click(225, 624)
    assert.equal(await page.evaluate(() => game.pendingLevel), 1)
    releaseImage()
    await page.waitForFunction(() => game.phase !== 'home')
    for (let id = 1; id <= 50; id++) {
      const outcome = await page.evaluate(
        ({ id, route, shapes }) => {
          // Simulated stage coordinates, fast clock. No board edits or skipped game phases.
          const event = (x, y) => ({
            stageX: game.root.x + game.root.scaleX * x,
            stageY: game.root.y + game.root.scaleY * y,
            touchId: 1,
          })
          const settle = () => {
            for (let t = 0; t < 120 && !['win', 'over', 'ready'].includes(game.phase); t++) {
              game.acc = 145
              game.tick()
              if (game.phase === 'ranking' && game.elapsed >= 2500) game.down(event(375, 1134))
            }
          }
          settle()
          if (game.level.id !== id) throw Error('Level mismatch ' + id)
          const top = game.frame.graphics.cmds[0].y + 40,
            tray = game.hud.base.graphics.cmds[0].y + game.hud.base.graphics.cmds[0].height / 2
          for (const [j, index] of route) {
            if (game.phase !== 'ready') throw Error('Blocked level ' + id + ' ' + game.phase)
            const s = shapes[game.hand[j].shape],
              p = event(47 + ((index % 8) + s.w / 2) * 82, top + ((index >> 3) + s.h / 2) * 82 + 104)
            game.down(event(145 + j * 230, tray))
            game.move(p)
            if (!game.drag?.valid) throw Error('Invalid move ' + id + ' ' + index)
            game.up(p)
            settle()
          }
          for (let i = 0; i < 7; i++) {
            game.acc = 145
            game.tick()
          }
          return [game.phase, game.save.data.cleared, game.save.data.stars[id - 1], game.save.data.rankScore]
        },
        { id, route: paths[id - 1], shapes },
      )
      assert.equal(outcome[0], 'win')
      assert.equal(outcome[1], id)
      assert.equal(outcome[3], 3000 * (id + Math.floor(id / 5)))
      assert.equal(outcome[2], 3, 'Best route should earn three stars on level ' + id)
      if (id === 1 || id % 5 === 0) {
        await cdp.send('HeapProfiler.collectGarbage')
        const heap = await cdp.send('Runtime.getHeapUsage')
        memory.push({ id, bytes: heap.usedSize, buffers: heap.backingStorageSize })
      }
      if (id === 1 || id === 50) await page.screenshot({ path: 'temp/win' + id + '.png' })
      await page.mouse.click(225, 569)
    }
    await page.waitForFunction(() => game.phase === 'home')
    assert.equal(await page.evaluate(() => game.level.id), 50)
    await page.screenshot({ path: 'temp/all50.png' })
    require('fs').writeFileSync(
      'temp/' + (process.argv[2] || 'campaign') + '-memory.json',
      JSON.stringify(memory),
    )
    console.log('Passed all 50 in order,', paths.flat().length, 'drops. Errors:', errors)
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
