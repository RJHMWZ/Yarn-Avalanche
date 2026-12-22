const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const root = path.resolve(__dirname, '..')
const exported = root + '/release/bytedancegame/libs'
const engine =
  process.env.LAYA_LIBS ||
  (fs.existsSync(exported + '/laya.core.js') ? exported : 'F:/softwares/LayaAirIDE/resources/engine/libs')
const libs = ['core', 'webgl_2D']

function bundle(standalone = false, minify = false) {
  const uuid = JSON.parse(fs.readFileSync(root + '/src/Main.ts.meta')).uuid
  const src = fs.readFileSync(root + '/src/Main.ts', 'utf8')
  if (
    !uuid ||
    !src.includes('@regClass()') ||
    JSON.parse(fs.readFileSync(root + '/assets/Scene.ls'))._$comp[0]._$type !== uuid
  )
    throw Error('Main.ts and Scene.ls do not match')
  const contents = src.replace('@regClass()', '@regClass(' + JSON.stringify(uuid) + ')')
  return esbuild.buildSync({
    stdin: { contents, loader: 'ts', resolveDir: root + '/src' },
    tsconfig: root + '/tsconfig.json',
    target: 'es2018',
    bundle: true,
    format: 'iife',
    globalName: 'Yarn',
    minify,
    define: { YARN_STANDALONE: String(standalone) },
    write: false,
  }).outputFiles[0].text
}
module.exports = { root, engine, libs, bundle }
