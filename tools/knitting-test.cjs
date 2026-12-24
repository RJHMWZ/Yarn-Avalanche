const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const sharp = require('sharp')
process.chdir(__dirname + '/..')
fs.mkdirSync('temp', { recursive: true })
const prefix = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || 'knitting'
const canvas = process.argv.includes('--canvas')
const reduced = process.argv.includes('--reduced')
const record = process.argv.includes('--record')
const level = Number(process.argv.find((arg) => arg.startsWith('--level='))?.slice(8) || 1)
assert(Number.isInteger(level) && level >= 1 && level <= 50)
assert(!record || !canvas, 'The frame-stepped recording requires WebGL')
const frames = []
async function test() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const page = await browser.newPage({
      viewport: { width: 450, height: 800 },
      offline: true,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 155))
    })
    await page.goto(pathToFileURL('release/Yarn-Avalanche.html').href)
    await page.waitForFunction(() => window.yarnMain?.game?.playReady)
    await page.evaluate(() => {
      window.game = yarnMain.game
    })
    const tap = (x, y) => page.mouse.click(x * 0.6, y * 0.6)
    await tap(await page.evaluate(() => game.debug.button.x), 83)
    await page.waitForFunction(() => game.debug.opened)
    assert.equal(await page.evaluate(() => game.debug.hits.length), 55)
    await tap(143 + 116 * ((level - 1) % 5), 294 + 68 * Math.floor((level - 1) / 5))
    await tap(229, 1084)
    await page.waitForFunction(() => game.phase === 'flip')
    assert.equal(await page.evaluate(() => game.level.id), level)
    assert.equal(await page.evaluate(() => game.save.data.reduced), reduced)
    assert.equal(await page.locator('#yarnCanvas').count(), Number(canvas))
    await page.evaluate(() => {
      const g = game.dynamic[0].graphics
      const draw = g.drawTriangles,
        play = game.audio.play
      let last
      const stats = (window.knitStats = { frames: 0, beats: [], receded: false, remaining: 1 })
      g.drawTriangles = function (tex, x, y, vertices, uv, ...rest) {
        if (game.phase === 'knit' && tex.width === 200 && tex.height === 200) {
          stats.frames++
          stats.remaining = 0
          for (let i = 1; i < vertices.length; i += 4) {
            if (!Number.isFinite(vertices[i]) || (last && vertices[i] > last[i] + 0.001)) stats.receded = true
            stats.remaining = Math.max(stats.remaining, Math.abs(uv[i] - tex.uv[1]))
          }
          last = vertices.slice()
        }
        return draw.call(this, tex, x, y, vertices, uv, ...rest)
      }
      game.audio.play = function (key, ...args) {
        if (game.phase === 'knit' && (key === 'Knit' || key === 'Pull')) stats.beats.push(key)
        return play.call(this, key, ...args)
      }
    })
    const snap = async (key) => {
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      const bytes = await page.screenshot({ path: 'temp/' + prefix + '-' + key + '.png' })
      if (record && key !== 'toy') frames.push(bytes)
    }
    if (canvas) {
      await page.waitForFunction(() => game.phase === 'knit' && game.elapsed >= 930)
      await snap('mid')
      await page.waitForFunction(() => game.phase === 'knit' && game.elapsed >= 2050)
      await snap('late')
    } else {
      await page.evaluate(() => {
        Laya.timer.clear(game, game.tick)
        game.budget.sample = () => 2
        window.step = () => {
          game.acc = 1000 / 60 - Math.min(64, Laya.timer.delta)
          game.tick()
        }
      })
      let index = 0
      if (record) {
        while (await page.evaluate(() => game.phase !== 'ranking')) {
          await snap(index++)
          const stop = await page.evaluate(() => {
            for (let i = 0; i < 3; i++) step()
            return game.phase === 'ranking' || (game.phase === 'celebrate' && game.elapsed > 1100)
          })
          if (stop) break
          assert(index < 160)
        }
      } else {
        await page.evaluate(() => {
          for (let n = 0; n < 100 && game.phase === 'flip'; n++) step()
        })
        for (const t of [210, 490, 870, 1180, 1450, 1750, 2070, 2360, 2610, 2820, 3020, 3250]) {
          const state = await page.evaluate((ms) => {
            for (let n = 0; n < 40 && game.phase === 'knit' && game.elapsed < ms; n++) step()
            return game.phase
          }, t)
          if (state !== 'knit') break
          await snap(t)
        }
      }
      await page.evaluate(() => Laya.timer.frameLoop(1, game, game.tick))
    }
    await page.waitForFunction(() => game.phase === 'celebrate')
    const stats = await page.evaluate(() => knitStats)
    assert.ok(stats.frames > 20)
    assert(!stats.receded && stats.remaining < 0.00001)
    // The original 3340 ms sequence alternates cues every 142 ms.
    assert.deepEqual(stats.beats, Array.from({ length: 23 }, (_, i) => (i % 2 ? 'Pull' : 'Knit')))
    assert(await page.evaluate(() => game.spools.every((s) => s.wraps === 0 && s.thickness === 0)))
    await snap('toy')
    await page.waitForFunction(() => game.phase === 'ranking')
    assert.equal(await page.evaluate(() => game.save.data.rankScore), level % 5 === 0 ? 6000 : 3000)
    assert.deepEqual(errors, [])
    console.log(prefix, 'level', level, 'completed with no errors')
  } finally {
    await browser.close()
  }
  if (record) {
    const pixels = []
    for (const shot of frames) pixels.push(await sharp(shot).removeAlpha().raw().toBuffer())
    await sharp(Buffer.concat(pixels), {
      raw: { width: 450, height: 800 * frames.length, channels: 3, pageHeight: 800 },
    })
      .webp({ loop: 0, quality: 84, effort: 3, delay: frames.map(() => 50) })
      .toFile('release/Yarn-Avalanche-knit.webp')
  }
}
test()
