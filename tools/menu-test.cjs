// Run the production HTML in disposable offline profiles. The second profile simulates an old muted save.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
process.chdir(__dirname + '/..')
const canvas = process.argv.includes('--canvas')
const url = pathToFileURL('release/Yarn-Avalanche-campaign.html').href
const output = canvas ? 'temp/compact-' : 'release/Garden/'
fs.mkdirSync('release/Garden', { recursive: true })
// Play a verified daily route with the same pointer input as a normal level.
async function checkDaily({ p, ready, tap, xy, snap, esc, progress }) {
  const { aim, demoRoutes } = require('./guide-test.cjs')
  const before = await progress()
  const credited = { ...before, rankScore: 3000, lastWin: { level: 4, before: 0 } }
  const homeScore = () => p.evaluate(() => game.journey.score.text)
  assert.equal(await homeScore(), '0')
  // Control calendar reads only. Frame timers and Date.now() keep running normally.
  await p.addInitScript(() => {
    const Clock = Date
    window.Date = class extends Clock {
      constructor(...args) {
        super(...(args.length ? args : [2026, 11, window.testDate || 24, 12]))
      }
    }
  })
  await p.reload()
  await ready()
  await tap(77, 635)
  await p.waitForFunction(() => game.dailyPanel?.day === 20811)
  await snap('14-daily')
  await tap(651, 172)
  assert(await p.evaluate(() => !game.dailyPanel && game.phase === 'home'))
  await tap(77, 635)
  await p.evaluate(() => {
    window.testDate = 34
  }) // January 3 is the level 4 rotation.
  await p.waitForFunction(() => game.dailyPanel?.day === 20821)
  await tap(375, 1085)
  const dailyReady = async () => {
    await p.waitForFunction(() => game.phase === 'ready' && !game.paused)
    assert.deepEqual(await p.evaluate(() => [game.level.id, game.dailyDay, game.hud.levelText.text]), [
      4,
      20821,
      'Daily',
    ])
  }
  await dailyReady()
  await esc()
  await tap(270, 990)
  await dailyReady()
  assert.deepEqual(await progress(), before)
  const [tray, top] = await p.evaluate(() => {
    const t = game.hud.base.graphics.cmds[0]
    const b = game.frame.graphics.cmds[0]
    return t.args ? [t.args[2] + t.args[4] / 2, b.args[2] + 40] : [t.y + t.height / 2, b.y + 40]
  })
  const winDaily = async (points) => {
    for (const [step, code] of demoRoutes[3].entries()) {
      await dailyReady()
      const move = { slot: code >> 6, x: code & 7, y: (code >> 3) & 7 }
      const { from, toX, toY } = aim(4, move, top, step)
      await p.mouse.move(...(await xy(from, tray, false)))
      await p.mouse.down()
      await p.mouse.move(...(await xy(toX, toY, false)), { steps: 6 })
      assert(await p.evaluate(() => game.drag?.valid), 'daily placement ' + step)
      await p.mouse.up()
    }
    await p.waitForFunction(() => game.phase === 'win' && game.elapsed > 570)
    assert.deepEqual(await progress(), credited)
    assert.deepEqual(
      await p.evaluate(() => [game.score, game.hud.score.text, game.save.data.dailyRewardDay]),
      [points, '3,000', 20821],
    )
    await snap(points ? '16-daily-reward' : '17-daily-replay')
    await tap(375, 948)
    assert(await p.evaluate(() => game.phase === 'home' && game.dailyDay == null))
    assert.equal(await homeScore(), '3,000')
  }
  // A win after midnight still belongs to the date the player started.
  await p.evaluate(() => { window.testDate = 35 })
  await winDaily(3000)
  assert.deepEqual(await p.evaluate(() => game.save.data.dailyClears), { 20821: true })
  await p.reload()
  await ready()
  assert.equal(await homeScore(), '3,000')
  await p.evaluate(() => {
    window.testDate = 34
  })
  assert.equal(await p.evaluate(() => game.save.data.dailyClears[20821]), true)
  await tap(77, 635)
  await snap('15-daily-complete')
  await tap(375, 1085)
  await dailyReady()
  await winDaily(0)
  await tap(77, 635)
  await tap(375, 1085)
  await dailyReady()
  await esc()
  await tap(490, 990)
  assert.deepEqual(await progress(), credited)
  await tap(77, 635)
  await esc()
  assert(await p.evaluate(() => !game.dailyPanel && game.phase === 'home' && game.level.id === 1))
}

async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const p = await browser.newPage({
      hasTouch: true,
      offline: true,
      reducedMotion: canvas ? 'reduce' : 'no-preference',
      viewport: canvas ? { width: 293, height: 521 } : { width: 540, height: 1170 },
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('requestfailed', (r) => errors.push(r.url().slice(0, 80)))
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 160))
    })
    p.setDefaultTimeout(15000)
    const ready = async () => {
      await p.waitForFunction(() => window.yarnMain?.game?.playReady)
      await p.evaluate(() => {
        window.game = yarnMain.game
      })
      assert.equal(await p.evaluate(() => !!game.debug), false)
      assert.equal(await p.locator('#yarnCanvas').count(), Number(canvas))
    }
    const xy = (x, y, menu = true) =>
      p.evaluate(
        ([x, y, menu]) => {
          const { root, journey } = game,
            stage = window.Laya?.stage || game.host
          return [
            ((root.x + root.scaleX * x) * innerWidth) / stage.width,
            ((root.y + root.scaleY * (y + (menu ? journey.node.y : 0))) * innerHeight) / stage.height,
          ]
        },
        [x, y, menu],
      )
    const tap = async (x, y, menu) => p.touchscreen.tap(...(await xy(x, y, menu)).map(Math.round))

    const open = async () => {
      await tap(81, await p.evaluate(() => game.journey.barY))
      await p.waitForFunction(() => !!game.profile)
    }
    const snap = async (name) => {
      await p.waitForTimeout(420)
      await p.screenshot({ path: output + name + '.png' })
    }
    const field = p.getByRole('textbox', { name: 'Username' })
    const edit = async (name) => {
      await tap(346, 483)
      await field.waitFor({ state: 'visible' })
      assert(await field.evaluate((el) => document.activeElement === el))
      await field.fill(name)
    }
    const draft = () => p.evaluate(() => game.profile.draft)
    const data = () => p.evaluate(() => game.save.data.profile)
    const settings = () =>
      p.evaluate(() => [game.save.data.music, game.save.data.effects, game.save.data.shake])
    const progress = () =>
      p.evaluate(() => {
        const { cleared, rankScore, best, lastWin, skin } = game.save.data
        return { cleared, rankScore, best, lastWin, skin, guide: game.save.data.guide }
      })
    const esc = () => p.keyboard.press('Escape')
    const original = { name: 'Player', avatar: 2, frame: 0 }
    const selected = { name: '小织 Yuki', avatar: 26, frame: 1 }
    await p.goto(url)
    await ready()
    await snap('01-home')
    await checkDaily({ p, ready, tap, xy, snap, esc, progress })
    const before = await progress()
    assert.deepEqual(await data(), original)
    await open()
    await snap('09-profile')
    await tap(302, 753)
    await tap(375, 610)
    await tap(302, 753)
    await tap(565, 610)
    await p.waitForFunction(() => game.profile?.loaded)
    await tap(447, 831)
    await tap(375, 610)
    assert.equal(await p.evaluate(() => game.profile.skin), 6)
    await edit('  小织 Yuki  ')
    await field.press('Enter')
    await snap('10-frames')
    assert.deepEqual(await draft(), selected)
    await tap(651, 172)
    assert.deepEqual(await data(), original)
    assert.deepEqual(await progress(), before)
    await open()
    await edit('    ')
    await tap(375, 1081)
    assert.equal((await draft()).name, '')
    await edit('1234567890123456')
    assert.equal(await field.inputValue(), '123456789012')
    await field.press('Escape')
    assert.equal((await draft()).name, '')
    await edit('小织 Yuki')
    await tap(302, 753)
    await tap(375, 610)
    for (let i = 0; i < 8; i++) {
      await tap(375 + ((i % 4) - 1.5) * 146, 753 + Math.floor(i / 4) * 157)
      assert.equal((await draft()).frame, i)
    }
    await tap(302, 753)
    await tap(375, 1081)
    assert.deepEqual(await data(), selected)
    assert.equal(await field.count(), 0)
    await snap('11-avatar-home')
    await p.reload()
    await ready()
    assert.deepEqual(await data(), selected)
    assert.deepEqual(await progress(), before)
    await tap(673, 635)
    await p.waitForFunction(() => game.phase === 'ranking' && game.elapsed > 1650)
    await snap('12-profile-rank')
    assert.equal(await p.evaluate(() => game.ranking.player.lastScore), 3000)
    assert.equal(await p.evaluate(() => game.ranking.player.name.text), selected.name)
    assert.deepEqual(await p.evaluate(() => game.ranking.player.avatar), selected)
    await esc()
    await open()
    await edit('Do not save')
    await field.press('Enter')
    await esc()
    assert.deepEqual(await data(), selected)
    await tap(669, await p.evaluate(() => game.journey.barY))
    await snap('13-settings')
    await tap(510, 535)
    assert.deepEqual(await settings(), [true, false, true])
    await tap(510, 639)
    await tap(510, 535)
    assert.deepEqual(await settings(), [false, true, true])
    await tap(624, 433)
    await p.reload()
    await ready()
    assert.deepEqual(await settings(), [false, true, true])
    await p.evaluate(() =>
      localStorage.setItem(
        'YarnAvalanche.v1',
        JSON.stringify({
          guide: true,
          cleared: 26,
          stars: Array(26).fill(3),
          dailyStars: { 20810: 2, 20811: 1 },
          dailyRewardDay: 20811,
          rankScore: 144000,
          best: 6000,
          music: false,
          lastWin: { level: 26, before: 141000 },
        }),
      ),
    )
    await p.reload()
    await ready()
    assert.deepEqual(await data(), original)
    assert.deepEqual(await settings(), [false, false, true])
    assert.equal(await p.evaluate(() => game.journey.score.text), '144,000')
    assert.deepEqual(await p.evaluate(() => game.save.data.dailyClears), { 20810: true, 20811: true })
    await snap('18-home-score')
    const loaded = await progress()
    await open()
    await edit('玩家十二字测试测试甲乙丙丁')
    await field.press('Enter')
    await tap(375, 610)
    await tap(448, 910)
    await tap(375, 1081)
    await p.reload()
    await ready()
    assert.deepEqual(await progress(), loaded)
    assert.equal((await data()).frame, 6)
    const migrated = await p.evaluate(() => JSON.parse(localStorage.getItem('YarnAvalanche.v1')))
    assert(!('stars' in migrated || 'dailyStars' in migrated))
    assert.deepEqual(migrated.dailyClears, { 20810: true, 20811: true })
    assert.equal(migrated.dailyRewardDay, 20811)
    assert.equal(migrated.cleared, 26)
    await p.setViewportSize({ width: 1024, height: 600 })
    await p.waitForTimeout(420)
    await open()
    await p.waitForTimeout(360)
    await p.screenshot({ path: 'temp/profile-wide-' + canvas + '.png' })
    await edit('Luna')
    await tap(375, 1081)
    assert.equal((await data()).name, 'Luna')
    await tap(375, await p.evaluate(() => game.journey.playY))
    await p.waitForFunction(() => game.phase === 'ready')
    assert.equal(await p.evaluate(() => game.level.id), 27)
    await esc()
    await tap(375, 898)
    await p.waitForFunction(() => !!game.hud.picker)
    await esc()
    assert(await p.evaluate(() => !game.hud.picker && game.paused))
    await esc()
    assert(await p.evaluate(() => !game.paused && game.phase === 'ready'))
    assert.deepEqual(errors, [])
    console.log(
      canvas ? 'Canvas reduced motion' : 'WebGL',
      'daily rollover, restart, play, replay, profile, IME, save, cancel, frame selection, leaderboard, migration and landscape passed',
    )
  } catch (err) {
    console.error(errors)
    await browser
      .contexts()[0]
      .pages()[0]
      .screenshot({ path: 'temp/profile-error-' + canvas + '.png' })
    throw err
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
