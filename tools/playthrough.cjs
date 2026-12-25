const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
require('./campaign.cjs')
const paths = require('../temp/routes.json')
const { shapes } = require('./guide-test.cjs')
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
    // Hold gameplay textures until the first tap, including a returning player's active fabric.
    await page.addInitScript(() =>
      localStorage.setItem('YarnAvalanche.v1', JSON.stringify({ skin: 6, music: false })),
    )
    const images = []
    page.on('request', (req) => {
      if (req.url().includes('/resources/yarn/')) images.push(new URL(req.url()).pathname.split('/').pop())
    })
    let releaseImage
    const imageGate = new Promise((resolve) => {
      releaseImage = resolve
    })
    await page.route(/\/(toys|monster|board|faceSkins)\.png(?:\?|$)/, async (route) => {
      await imageGate
      await route.continue()
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    await page.evaluate(() => {
      window.game = scene.getComponent(Yarn.Main).game
    })
    assert.deepEqual(await page.evaluate(() => [game.phase, !!game.world, !!game.fx]), ['home', false, false])
    const memory = []
    const cdp = await page.context().newCDPSession(page)
    await page.mouse.click(225, 624)
    assert.equal(await page.evaluate(() => game.pendingLevel), 1)
    releaseImage()
    await page.waitForFunction(() => game.phase !== 'home')
    assert.equal(await page.evaluate(() => game.save.data.skin), 6)
    for (const file of ['board.png', 'monster.png', 'faceSkins.png', 'toys.png'])
      assert.equal(images.filter((name) => name === file).length, 1, file)
    assert(!images.includes('impFaces.png'), 'Unused skin sheet loaded before wardrobe')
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
          return [game.phase, game.save.data.cleared, game.save.data.rankScore]
        },
        { id, route: paths[id - 1], shapes },
      )
      assert.equal(outcome[0], 'win')
      assert.equal(outcome[1], id)
      assert.equal(outcome[2], 3000 * (id + Math.floor(id / 5)))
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
