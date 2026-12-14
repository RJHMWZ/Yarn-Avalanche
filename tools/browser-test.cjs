const assert = require('node:assert/strict'),
  { chromium } = require('playwright-core'),
  start = require('./preview.cjs')
require('fs').mkdirSync(__dirname + '/../temp', { recursive: true })
const server = start(0),
  errors = [],
  audio = new Set()
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
      if (r.url().endsWith('.mp3')) audio.add(r.url().split('/').pop())
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    await page.evaluate(() => (window.game = window.scene.getComponent(Yarn.Main).game))
    const state = () =>
      page.evaluate(() => [game.phase, game.score, game.knit.total, game.hand.filter(Boolean).length])
    const wait = (phase) => page.waitForFunction((p) => game.phase === p, phase, { timeout: 10000 })
    const snap = (n) => page.screenshot({ path: __dirname + '/../temp/' + n + '.png' })
    async function coord(x, y) {
      return page.evaluate(
        ([x, y]) => {
          const g = game.root,
            s = Laya.stage
          return [
            ((g.x + x * g.scaleX) * innerWidth) / s.width,
            ((g.y + y * g.scaleY) * innerHeight) / s.height,
          ]
        },
        [x, y],
      )
    }
    let ty, by, hy
    async function layout() {
      ;[ty, by, hy] = await page.evaluate(() => [
        game.hud.base.graphics.cmds[0].y + 86,
        game.frame.graphics.cmds[0].y + 40,
        game.hud.score.y + 19,
      ])
    }
    const click = async (x, y) => page.mouse.click(...(await coord(x, y)))
    const drop = async (slot, x, y, w, h, release = true) => {
      await page.mouse.move(...(await coord(145 + 230 * slot, ty)))
      await page.mouse.down()
      await page.mouse.move(...(await coord(47 + (x + w / 2) * 82, by + (y + h / 2) * 82 + 104)), {
        steps: 4,
      })
      assert.equal((await state())[0], 'drag')
      if (release) await page.mouse.up()
    }
    const restart = async () => {
      await click(670, hy)
      assert(await page.evaluate(() => game.paused))
      await click(270, 985)
      await wait('ready')
      assert.deepEqual(await state(), ['ready', 0, 0, 3])
    }
    await wait('home')
    const mid = await page.evaluate(() => game.journey.node.y)
    await click(375, 989 + mid)
    await wait('album')
    await click(550, 285 + mid)
    assert.equal((await state())[0], 'album')
    await click(570, 1224 + mid)
    assert.equal(await page.evaluate(() => game.journey.page), 1)
    await click(84, 83 + mid)
    await wait('home')
    await click(375, 838 + mid)
    await wait('ready')
    await layout()
    await snap('tall')
    const cdp = await page.context().newCDPSession(page)
    const touch = async (type, positions) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: positions.map(([x, y], id) => ({ x, y, id })),
      })
    const p = await coord(375, ty),
      q = await coord(375, by + 432)
    await touch('touchStart', [p])
    await touch('touchMove', [q])
    await touch('touchStart', [q, await coord(145, ty)])
    await touch('touchCancel', [])
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    await touch('touchStart', [p])
    await touch('touchMove', [q])
    await page.waitForTimeout(200)
    await snap('touch')
    await touch('touchEnd', [])
    await wait('knit')
    await page.waitForTimeout(285)
    await snap('sew')
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 605, 31, 2])
    assert.deepEqual(
      await page.evaluate(() => [
        game.world.scaleX,
        game.world.scaleY,
        game.world.x - game.world.pivotX,
        game.world.y - game.world.pivotY,
      ]),
      [1, 1, 0, 0],
    )
    console.log('touch cancel, multi touch, first cascade', await state())
    await page.waitForTimeout(100)
    for (const size of [
      [375, 667],
      [360, 740],
      [768, 1024],
      [450, 800],
    ]) {
      await page.setViewportSize({ width: size[0], height: size[1] })
      await page.waitForTimeout(340)
      await layout()
      await snap('size' + size[0])
      const [x, y] = await coord(726, (await page.evaluate(() => game.tools.badges[0].y)) + 76)
      assert(x <= size[0] + 1 && y <= size[1] + 1 && ty - by >= 846)
    }
    await drop(0, 1, 0, 2, 3, false)
    await page.evaluate(() => Laya.stage.event(Laya.Event.BLUR))
    await page.mouse.up()
    await wait('ready')
    await drop(0, 2, 4, 2, 3)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 605, 31, 2])
    await drop(0, 0, 0, 2, 3)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 625, 31, 1])
    assert.deepEqual(
      await page.evaluate(() => [game.board[0], game.board[8], game.board[16], game.board[17]]),
      [0, 0, 0, 0],
    )
    await drop(2, 3, 0, 3, 2)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 645, 31, 3])
    console.log('resize, blur, invalid, floating L and T, new hand OK')
    await click(670, hy)
    await snap('paused')
    await click(488, 769)
    await click(488, 541)
    await click(375, 897)
    assert.deepEqual(await page.evaluate(() => [game.save.data.quality, game.save.data.sound]), [0, false])
    await restart()
    const toolbar = await page.evaluate(() => game.tools.badges[0].y)
    await click(641, toolbar)
    assert.equal(await page.evaluate(() => game.moves), 25)
    await drop(1, 3, 3, 2, 2)
    await wait('ready')
    await click(464, toolbar)
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    assert.equal(await page.evaluate(() => game.moves), 25)
    await click(110, toolbar)
    await click(287, toolbar)
    await click(375, by + 4 * 82 + 41)
    await wait('ready')
    assert.deepEqual(await page.evaluate(() => game.uses), [1, 1, 1, 1])
    assert(await page.evaluate(() => game.knit.total >= 6))
    const best = await page.evaluate(() => game.save.data.best)
    assert(best >= 645)
    console.log('All four boosters OK')
    await restart()
    // Place the last single in a checkerboard. The remaining square has no valid move.
    await page.evaluate(() => {
      game.board = game.board.map((_, i) => (((i % 8) + (i >> 3)) % 2 ? -1 : i % 6))
      game.hand = [{ shape: 'one', color: 4 }, null, { shape: 'box', color: 1 }]
    })
    await drop(0, 1, 0, 1, 1)
    await wait('over')
    await page.waitForTimeout(660)
    await snap('over')
    assert.deepEqual(await state(), ['over', 5, 0, 1])
    await click(375, 948)
    await wait('ready')
    await restart()
    await restart()
    await drop(1, 3, 3, 2, 2)
    await wait('unravel')
    await restart()
    assert.deepEqual(
      await page.evaluate(() => [
        game.save.data.best,
        game.save.data.guide,
        game.save.data.sound,
        game.save.data.quality,
        game.fx.pool.some((p) => p.life > 0),
      ]),
      [best, true, false, 0, false],
    )
    console.log('game over, settings, repeated restart including during clear OK')
    // True board clear with two stitches left in the first kitten.
    await page.evaluate(() => {
      game.board = game.board.map((_, i) => (i >= 56 && i !== 63 ? i % 6 : -1))
      game.hand = [{ shape: 'one', color: 3 }, null, { shape: 'box', color: 1 }]
      game.knit.total = game.knit.shown = 31
      game.moves = 1
    })
    await drop(0, 7, 7, 1, 1)
    await wait('unravel')
    await page.waitForTimeout(290)
    await snap('clear')
    await wait('celebrate')
    await page.waitForTimeout(310)
    await snap('complete')
    await wait('win')
    await page.waitForTimeout(1170)
    await snap('win')
    assert.deepEqual(await state(), ['win', 585, 39, 1])
    assert.deepEqual(
      await page.evaluate(() => [game.save.data.cleared, game.moves, game.board.every((v) => v < 0)]),
      [1, 0, true],
    )
    await click(375, 948)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.level.id), 2)
    await snap('bunny')
    await page.evaluate(() => (game.moves = 1))
    await drop(0, 3, 0, 2, 1)
    await wait('over')
    await page.waitForTimeout(750)
    await snap('outofmoves')
    await click(375, 948)
    await wait('ready')
    await click(670, hy)
    await click(487, 985)
    await wait('home')
    await click(375, 989)
    await wait('album')
    await snap('unlocked')
    await click(201, 285)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.level.id), 1)
    await page.reload()
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    assert.deepEqual(
      await page.evaluate(() => {
        const d = scene.getComponent(Yarn.Main).game.save.data
        return [d.best, d.guide, d.sound, d.quality, d.cleared]
      }),
      [best, true, false, 0, 1],
    )
    console.log('last move clear, win, replay, reload OK', Array.from(audio))
    assert(audio.has('Unravel.mp3') && audio.has('Knit.mp3'))
  } finally {
    console.log('errors', errors)
    await browser.close()
  }
  assert.equal(errors.length, 0)
}
run().finally(() => server.close())
