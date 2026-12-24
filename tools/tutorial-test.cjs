// Real touch gestures, deliberately faster than the hand demonstration.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const sharp = require('sharp')
const { aim, campaign, demoRoutes, target } = require('./guide-test.cjs')

const directions = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }
// Sample the rendered board, including the camera push. A short cluster of blue
// tiles or a mirror glint must not qualify as the continuous turquoise edge.
async function checkEdge(image, expected, checkFooter = true) {
  const pixels = await sharp(image).removeAlpha().raw().toBuffer()
  const lit = []
  for (const [name, [dx, dy]] of Object.entries(directions)) {
    for (let depth = 190; depth <= 216; depth++) {
      let count = 0
      for (let offset = -130; offset <= 130; offset++) {
        const x = 225 + dx * depth - dy * offset
        const y = 348 + dy * depth + dx * offset
        const i = 3 * (450 * y + x)
        if (pixels[i] < 145 && pixels[i + 1] > 185 && pixels[i + 2] > 190) count++
      }
      if (count > 175) {
        lit.push(name)
        break
      }
    }
  }
  assert.deepEqual(lit, expected ? [expected] : [])
  if (!checkFooter) return
  // The bottom strip of the first three lessons contains only the fur background.
  let bright = 0
  for (let i = 742 * 450 * 3; i < pixels.length; i += 3)
    if (pixels[i] > 200 && pixels[i + 1] > 175) bright++
  assert(bright < 50, 'Unexpected footer below the tray')
}

// Measure the same stripe before and after aligning a clear. The vacated pocket
// must stay dark all the way through the drag, including on a diagonal board.
async function dragLight(image, dir, slot) {
  const pixels = await sharp(image).removeAlpha().raw().toBuffer()
  const green = (x, y) => pixels[3 * (450 * y + x) + 1]
  for (let x = -24; x <= 24; x++) {
    for (let y = -21; y <= 21; y++)
      assert(green(87 + slot * 138 + x, 667 + y) < 110, 'Graphic in the lifted piece’s pocket')
  }
  const [dx, dy] = directions[dir]
  let light = 0
  for (let depth = 197; depth <= 203; depth++) {
    for (let i = -125; i <= 125; i++)
      light += green(225 + dx * depth - dy * i, 348 + dy * depth + dx * i)
  }
  return light / (251 * 7)
}

async function play(canvas) {
  const name = canvas ? 'canvas' : 'webgl'
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      offline: true, viewport: { width: 450, height: 800 }, hasTouch: true,
      reducedMotion: canvas ? 'reduce' : 'no-preference',
    })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
    page.on('requestfailed', r => errors.push(r.url().slice(0, 120)))
    await page.goto(pathToFileURL(__dirname + '/../release/Yarn-Avalanche.html').href)
    await page.waitForFunction(() => window.yarnMain?.game?.playReady)
    await page.evaluate(() => { window.game = yarnMain.game })
    assert.equal(await page.locator('#yarnCanvas').count(), Number(canvas))
    const tap = (x, y) => page.touchscreen.tap(Math.round(x * 0.6), Math.round(y * 0.6))
    const client = await page.context().newCDPSession(page)
    const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: x ? [{ x: x * 0.6, y: y * 0.6, id: 1 }] : [],
    })
    const drag = async ({ from, toX, toY }, end = 'touchEnd') => {
      await touch('touchStart', from, 1117)
      await touch('touchMove', toX, toY)
      await touch(end)
    }
    const wait = phase => page.waitForFunction(s => game.phase === s, phase, { timeout: 10000 })
    const shot = id => page.screenshot({ path: __dirname + '/../temp/guide-' + name + '-' + id + '.png' })
    for (const level of [1, 2, 3, 4, 5, 6, 25, 27]) {
      await tap(await page.evaluate(() => game.debug.button.x), 78)
      await tap(143 + ((level - 1) % 5) * 116, 294 + Math.floor((level - 1) / 5) * 68)
      await tap(229, 991)
      await page.waitForFunction(id => game.level.id === id && game.phase === 'ready', level)
      if (level >= 4) {
        const dir = ({ 4: 'up', 5: 'up', 6: 'left', 25: 'left', 27: 'right' })[level]
        await page.waitForFunction(() => game.elapsed >= 280)
        assert.deepEqual(await page.evaluate(() => [game.gravityCue, game.tutorial.time]), ['point', 0])
        await checkEdge(await shot('start-' + level), dir, false)
        if (level >= 25) {
          // Grab before the sweep finishes. Moving away and cancelling cannot restart it.
          const point = target(level)
          await touch('touchStart', point.from, 1117)
          await touch('touchMove', 375, 300)
          await page.waitForFunction(() => game.drag?.age >= 240)
          assert(await page.evaluate(() => !game.gravityCue && !game.drag.hit?.count))
          const dim = await dragLight(await shot('aim-' + level), dir, point.slot)
          await touch('touchMove', point.toX, point.toY)
          await page.waitForFunction(() => game.drag?.hit?.count && game.drag.age - game.drag.changed > 180)
          const bright = await dragLight(await shot('clear-' + level), dir, point.slot)
          assert(dim > 115 && bright > dim + 25, name + ' ' + dir + ' edge ' + dim + ' -> ' + bright)
          await touch('touchCancel')
          await page.waitForFunction(() => game.phase === 'ready' && game.elapsed > 220)
          assert.equal(await page.evaluate(() => game.gravityCue), null)
          await checkEdge(await shot('cancel-' + level), null, false)
          continue
        }
        // A new mechanic no longer locks the tray or supplies a solution while idle.
        if (level === 4) await page.waitForFunction(() => game.elapsed >= 8000)
        assert(await page.evaluate(() => game.tools.node.visible && game.tools.node.alpha === 1 &&
          !game.tutorial.scripted && !game.tutorial.target && !game.tutorial.demonstration &&
          !game.tutorial.suggestion && game.hand.every(Boolean)))
        await shot('free-' + level)
        for (let i = 0; i < 3; i++) {
          await touch('touchStart', 145 + i * 230, 1117)
          assert(await page.evaluate(slot => game.drag?.slot === slot, i))
          await touch('touchCancel')
          await wait('ready')
        }
        if (level !== 4) continue
        // Follow a real solution, starting with a placement outside the old tutorial hole.
        const route = demoRoutes[3]
        for (const [i, code] of route.entries()) {
          const point = aim(4, { slot: code >> 6, x: code & 7, y: (code >> 3) & 7 }, 252, i)
          await wait('ready')
          assert.deepEqual(await page.evaluate(() => [game.moves, game.weave.direction, game.tutorial.target]),
            [7 - i, i < 3 ? 'up' : 'right', null])
          await drag(point)
          assert.equal(await page.evaluate(() => game.moves), 6 - i)
          if (i === 2) {
            await page.waitForFunction(() => game.phase === 'ready' && game.weave.deal === 1 && game.elapsed >= 750)
            assert.equal(await page.evaluate(() => game.gravityCue), 'up')
            await checkEdge(await shot('free-turn'), 'right', false)
          }
        }
        await wait('flip')
        assert(await page.evaluate(() => game.knit.total >= game.level.goal && game.moves === 2))
        continue
      }
      const guide = campaign[level - 1].guide
      for (let i = 0; i < guide.length; i++) {
        await wait('ready')
        await page.waitForFunction(() => game.tutorial.scripted && game.tutorial.time > 0, null, {timeout: 1500})
        const before = await page.evaluate(() => ({
          target: game.tutorial.target, time: game.tutorial.time, moves: game.moves,
          direction: game.weave.direction, mirror: game.weave.mirror, tray: game.weave.deal,
          camera: game.world.scaleX, turning: game.gravityCue, tools: game.tools.node.visible,
        }))
        assert.deepEqual(before.target, guide[i])
        assert.equal(before.camera, 1)
        assert.equal(before.turning, null)
        assert.equal(before.tools, false)
        assert.equal(before.tray, 0)
        assert.equal(before.mirror, ({ 1: 'x', 2: 'y', 3: 'diagonal' })[level])
        assert.equal(before.direction, level === 2 ? 'right' : level === 3 ? 'up' : 'down')
        assert(before.time < 1200, 'Missed the first gesture')
        console.log(name, level, i + 1, before.direction, guide[i].showGravity ? 'gravity' : 'placement')
        const ready = await shot(level + '-' + i)
        await checkEdge(ready)
        const point = target(level, i)
        if (level === 1 && i === 1) {
          await drag({ ...point, toX: 375 })
          await wait('ready')
          await drag(point, 'touchCancel')
          await wait('ready')
          assert.deepEqual(await page.evaluate(() => [game.moves, game.tutorial.target]), [before.moves, guide[i]])
        }
        await drag(point)
        assert.equal(await page.evaluate(() => game.moves), before.moves - 1)
        if (i + 1 < guide.length && !(level === 2 && i === 0)) {
          await wait('unravel')
          // The next valid landing would otherwise be queued invisibly during the clear.
          await drag(target(level, i + 1))
          assert(await page.evaluate(() => !game.drag && !game.released))
          if (guide[i].showGravity) {
            await page.waitForFunction(() => game.phase === 'drop' && game.elapsed >= game.drop.slide + 260)
            const cue = await page.evaluate(() => ({
              direction: game.drop.focus, camera: game.world.scaleX, reduced: game.save.data.reduced,
              active: game.elapsed < game.drop.fallAt,
            }))
            assert.equal(cue.direction, before.direction)
            assert.equal(cue.reduced, canvas)
            assert(cue.active)
            assert(canvas ? cue.camera === 1 : cue.camera > 1 && cue.camera < 1.04)
            await checkEdge(await shot(level + '-' + cue.direction), cue.direction)
            await drag(target(level, i + 1))
            assert.deepEqual(await page.evaluate(() => [!!game.drag, game.released, game.moves]),
              [false, false, before.moves - 1])
          }
        }
      }
      await wait('flip')
      assert.deepEqual(await page.evaluate(() => [game.moves, game.knit.total, game.tutorial.target]),
        [0, campaign[level - 1].goal, null])
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
play(false).then(() => play(true))
