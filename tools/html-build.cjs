const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const sharp = require('sharp')
const { root, engine, libs, bundle } = require('./web-bundle.cjs')

const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ls': 'application/json' }
const unused = new Set([
  'CatHappy.mp3',
  'GameOver.mp3',
  'Icon_Trophy_Gold_l.png',
  'RankingPodium_1.png',
  'RankingPodium_2.png',
  'RankingPodium_3.png',
])

async function build() {
  // When testing difficulty offline, use the same booster stock as the mini game.
  const campaign = process.argv.includes('--campaign')
  const scripts = libs.map((name) => fs.readFileSync(path.join(engine, 'laya.' + name + '.js'), 'utf8'))
  const runtime = esbuild.transformSync(fs.readFileSync(__dirname + '/canvas-runtime.js', 'utf8'), {
    minify: true,
    target: 'es2018',
  }).code
  const code = [
    runtime,
    'function loadEngine(){',
    ...scripts,
    '}',
    'function loadGame(Laya){',
    bundle(!campaign, true),
    'return Yarn}',
  ]
    .join('\n;\n')
    .replace(/<\/script/gi, '<\\/script')
  const files = ['Scene.ls']
  for (const folder of ['resources/yarn/', 'resources/audio/']) {
    for (const file of fs.readdirSync(root + '/assets/' + folder).sort()) {
      if (mime[path.extname(file)] && !unused.has(file)) files.push(folder + file)
    }
  }
  const assets = {}
  let saved = 0
  for (const file of files) {
    let data = fs.readFileSync(root + '/assets/' + file)
    let type = mime[path.extname(file)]
    if (type === 'image/png') {
      const webp = await sharp(data).webp({ lossless: true, effort: 6 }).toBuffer()
      if (webp.length < data.length) {
        saved += data.length - webp.length
        type = 'image/webp'
        data = webp
      }
    }
    assets[file] = 'data:' + type + ';base64,' + data.toString('base64')
  }
  const html = fs
    .readFileSync(__dirname + '/standalone.html.in', 'utf8')
    .replace('/*CODE*/', () => code)
    .replace('/*ASSETS*/', () => JSON.stringify(assets))
  const output = root + (campaign ? '/release/Yarn-Avalanche-campaign.html' : '/release/Yarn-Avalanche.html')
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, html)
  console.log(output, Buffer.byteLength(html), 'bytes,', files.length, 'resources')
  console.log('Lossless image savings:', saved, 'bytes')
}
build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
