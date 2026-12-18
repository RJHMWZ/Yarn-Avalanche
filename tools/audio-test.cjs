// Test the actual embedded files, at playback gain, in an isolated offline context.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')
const loudness = require('./loudness.cjs')
const root = __dirname + '/..'

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const errors = []
  try {
    const p = await browser.newPage({ viewport: { width: 450, height: 800 }, offline: true })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200))
    })
    await p.addInitScript(() => {
      // Copy the final Web Audio signal to a recorder, never back into the speakers.
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (destination, ...args) {
        if (destination === this.context.destination && this.context.createMediaStreamDestination) {
          window.tap ||= this.context.createMediaStreamDestination()
          connect.call(this, tap)
        }
        return connect.call(this, destination, ...args)
      }
    })
    await p.goto(pathToFileURL(root + '/release/Yarn-Avalanche.html').href)
    await p.waitForFunction(() => !document.getElementById('loading'))
    await p.evaluate(() => {
      window.game = Laya.Scene.root.getChildAt(0).getComponent(Yarn.Main).game
      // Route music through Web Audio for this recording as well.
      Laya.SoundManager.useAudioMusic = false
      window.events = []
      const play = Laya.SoundManager.playSound
      Laya.SoundManager.playSound = function (url, ...args) {
        events.push(url.split('/').pop().split('.')[0])
        return play.call(this, url, ...args)
      }
    })
    const click = (x, y) => p.mouse.click(x * 0.6, y * 0.6)
    const wait = (phase) => p.waitForFunction((s) => game.phase === s, phase, { timeout: 20000 })
    await click(84, 83)
    await p.waitForFunction(() => window.tap && game.hud.panelAge === 570)
    await click(488, 559)
    await click(488, 559)
    await p.waitForTimeout(260)
    assert.deepEqual(await p.evaluate(() => events), ['Button', 'Button'])
    await click(375, 780)
    await p.waitForTimeout(250)
    await p.evaluate(() => {
      window.chunks = []
      window.rec = new MediaRecorder(tap.stream, {
        mimeType: 'audio/webm;codecs=opus',
        audioBitsPerSecond: 160000,
      })
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.start()
    })
    await click(375, 1040)
    await wait('ready')
    const [tray, target] = await p.evaluate(() => {
      const t = game.hud.base.graphics.cmds[0]
      return [(t.y + t.height / 2) * 0.6, (game.frame.graphics.cmds[0].y + 472) * 0.6]
    })
    for (const y of [tray - 70, target]) {
      await p.mouse.move(225, tray)
      await p.mouse.down()
      await p.mouse.move(225, y, { steps: 6 })
      await p.waitForTimeout(212)
      await p.mouse.up()
      if (y !== target) {
        await wait('ready')
        await p.waitForTimeout(200)
      }
    }
    await wait('ranking')
    await p.waitForTimeout(3300)
    await click(375, 1134)
    await wait('win')
    await p.waitForTimeout(2500)
    const result = await p.evaluate(async () => {
      await new Promise((resolve) => {
        rec.onstop = resolve
        rec.stop()
      })
      const blob = new Blob(chunks, { type: rec.mimeType })
      const data = await new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(blob)
      })
      return { data, events }
    })
    fs.mkdirSync(root + '/temp', { recursive: true })
    fs.writeFileSync(root + '/temp/first-level.webm', Buffer.from(result.data, 'base64'))
    for (const name of [
      'Hello',
      'Invalid',
      'Flip',
      'Place',
      'CheerPerfect',
      'Bow',
      'Knit',
      'Pull',
      'Giggle',
      'Rank0',
      'Victory',
    ])
      assert(result.events.includes(name), 'Missing ' + name)
    for (const [level, sound] of [
      [5, 'Twins'],
      [10, 'Bomb'],
      [15, 'Bolt'],
      [25, 'Chomp'],
    ]) {
      await click(655, 78)
      await click(607, 294 + (level / 5 - 1) * 68)
      await click(521, 991)
      await p.waitForFunction((name) => events.includes(name), sound, { timeout: 10000 })
      assert.equal(await p.evaluate(() => game.level.id), level)
    }
    const names = fs
      .readdirSync(root + '/assets/resources/audio')
      .filter((s) => s.endsWith('.mp3') && !['Music.mp3', 'GameOver.mp3', 'CatHappy.mp3'].includes(s))
    await p.addScriptTag({ content: 'window.meter = ' + loudness.toString() })
    const rows = await p.evaluate(async (files) => {
      const ctx = new OfflineAudioContext(1, 1, 48000)
      const list = []
      // Measure one isolated attack per file without rapid-fire attenuation.
      const manager = Laya.SoundManager,
        play = manager.playSound
      const channel = {}
      manager.playSound = () => channel
      try {
        for (const file of files) {
          const url = Laya.URL.postFormatURL(Laya.URL.formatURL('resources/audio/' + file))
          const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())
          const { level, peak } = meter(buf.getChannelData(0), buf.sampleRate)
          const audio = new game.audio.constructor(game.save)
          audio.play(file.slice(0, -4))
          const gain = 20 * Math.log10(channel.volume * manager.soundVolume)
          list.push({ file, level: level + gain, peak: peak + gain })
        }
      } finally {
        manager.playSound = play
      }
      return list.sort((a, b) => b.level - a.level)
    }, names)
    fs.writeFileSync(root + '/temp/audio-levels.json', JSON.stringify(rows, null, 2))
    console.log(result.events.join(' '), rows.length, 'clips', rows[0], rows.at(-1))
    assert(rows.every((r) => r.level >= -27 && r.level <= -21 && r.peak < -8))
    assert(rows[0].level - rows.at(-1).level < 5)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
run()
