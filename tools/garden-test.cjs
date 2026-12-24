// Capture the production build in an isolated offline browser. Do not modify player saves.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { target } = require('./guide-test.cjs')
const fs = require('node:fs')
const assert = require('node:assert/strict')
process.chdir(__dirname + '/..')
const output = 'release/Garden/'
fs.mkdirSync(output, { recursive: true })
async function test() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const p = await browser.newPage({ viewport: { width: 540, height: 1170 }, hasTouch: true, offline: true })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('requestfailed', (r) => errors.push(r.url().slice(0, 100)))
    const init = async () => {
      await p.waitForFunction(() => window.yarnMain?.game?.playReady)
      await p.evaluate(() => {
        window.game = yarnMain.game
      })
    }
    const shot = async (name) => {
      await p.screenshot({ path: output + name + '.png' })
      console.log(name, await p.evaluate(() => [game.phase, game.level.id, game.knit.total, game.level.goal]))
    }
    const coord = (x, y, shift = false) =>
      p.evaluate(
        ([x, y, shift]) => {
          const { root, journey } = game,
            stage = window.Laya?.stage || game.host
          return [
            ((root.x + root.scaleX * x) * innerWidth) / stage.width,
            ((root.y + root.scaleY * (y + (shift ? journey.node.y : 0))) * innerHeight) / stage.height,
          ]
        },
        [x, y, shift],
      )
    const tap = async (x, y) => p.touchscreen.tap(...(await coord(x, y, true)).map(Math.round))
    const phase = (name) => p.waitForFunction((name) => game.phase === name, name, { timeout: 25000 })
    const ready = async () => {
      await phase('ready')
      await p.waitForTimeout(210)
    }
    const play = async () => tap(375, await p.evaluate(() => game.journey.playY))
    await p.goto(pathToFileURL('release/Yarn-Avalanche-campaign.html').href)
    await init()
    assert.equal(await p.evaluate(() => !!game.debug), false)
    await p.waitForTimeout(380)
    await shot('01-home')
    await tap(81, await p.evaluate(() => game.journey.barY))
    await tap(565, 610)
    await p.waitForFunction(() => game.profile?.loaded)
    await p.waitForTimeout(640)
    await shot('02-skins')
    await tap(651, 172)
    await play()
    await ready()
    const checkCollection = async (count) => {
      const state = await p.evaluate(() => {
        const { hud, knit, level } = game
        const parent = hud.base.parent
        const labels = []
        for (let i = 0; i < parent.numChildren; i++) {
          const child = parent.getChildAt(i)
          if (child instanceof Laya.Text) labels.push(child.text)
        }
        return [knit.total, level.goal, labels.some((text) => /^\d+\s*\/\s*\d+$/.test(text))]
      })
      assert.deepEqual(state, [count, 24, false])
    }
    await checkCollection(0)
    await shot('03-tutorial')
    const [tray, by] = await p.evaluate(() => [
      game.hud.base.graphics.cmds[0].y + game.hud.base.graphics.cmds[0].height / 2,
      game.frame.graphics.cmds[0].y + 40,
    ])
    for (let step = 0; step < 2; step++) {
      const { from, toX, toY } = target(1, step, by)
      await p.mouse.move(...(await coord(from, tray)))
      await p.mouse.down()
      await p.mouse.move(...(await coord(toX, toY)), { steps: 5 })
      assert(await p.evaluate(() => game.drag?.valid))
      await p.mouse.up()
      if (!step) {
        await ready()
        await checkCollection(8)
      }
    }
    await phase('knit')
    await checkCollection(24)
    await p.waitForFunction(() => game.elapsed >= 2170)
    await shot('04-knitting')
    await phase('ranking')
    await p.waitForFunction(() => game.elapsed >= 3270)
    await shot('05-rank')
    await tap(375, 1134)
    await phase('win')
    await p.waitForTimeout(920)
    await shot('06-win')
    await tap(375, 948)
    await ready()
    assert.equal(await p.evaluate(() => game.level.id), 2)
    // Skip to the first free-play level to check the tool row without tutorial overlays.
    await p.evaluate(() =>
      localStorage.setItem('YarnAvalanche.v1', JSON.stringify({ guide: true, cleared: 3, rankScore: 9000 })),
    )
    await p.reload()
    await init()
    await play()
    await ready()
    assert.equal(await p.evaluate(() => game.level.id), 4)
    await p.waitForFunction(() => !game.gravityCue && game.elapsed > 3000)
    await shot('07-play')
    await p.touchscreen.tap(...(await coord(80, await p.evaluate(() => game.hud.pauseY))).map(Math.round))
    await p.waitForFunction(() => game.hud.panelAge === 570)
    await shot('08-pause')
    if (process.argv.includes('--fabrics')) {
      // Identical board and tray, so the screenshots only differ in their material.
      const state = () =>
        p.evaluate(() => [game.board, game.hand, game.moves, game.knit.total, game.history.length])
      const before = await state()
      for (let id = 1; id <= 10; id++) {
        if (!(await p.evaluate(() => game.paused))) {
          await p.touchscreen.tap(
            ...(await coord(80, await p.evaluate(() => game.hud.pauseY))).map(Math.round),
          )
        }
        await tap(375, 898)
        await p.waitForFunction(() => !!game.hud.picker)
        await tap(375 + ((id % 4) - (id < 8 ? 1.5 : 1)) * 151, 508 + Math.floor(id / 4) * 192)
        await tap(375, 1100)
        assert.equal(await p.evaluate(() => game.save.data.skin), id)
        await tap(375, 780)
        await ready()
        assert.deepEqual(await state(), before)
        await shot('Fabrics/' + String(id).padStart(2, '0'))
      }
    }
    assert.deepEqual(errors, [])
    console.log('Offline campaign passed')
  } finally {
    await browser.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
