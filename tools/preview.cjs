const http = require('http'),
  path = require('path'),
  fs = require('fs')
const { root, engine, libs, bundle } = require('./web-bundle.cjs')
const packaged = process.env.YARN_TT_PACKAGE ? path.resolve(process.env.YARN_TT_PACKAGE) : null
const head =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no,viewport-fit=cover"><title>Yarn Avalanche</title>' +
  '<style>:root{--yarn-top:env(safe-area-inset-top,0px);--yarn-bottom:env(safe-area-inset-bottom,0px)}</style>' +
  '<body>'
// Exercise the export's real config, scene, manifest and bundle in Chrome without the TT adapters.
function exportedHtml(dir) {
  const main = JSON.parse(fs.readFileSync(dir + '/Scene.ls'))._$comp[0]._$type
  return (
    head +
    libs.map((s) => '<script src="/libs/laya.' + s + '.js"></script>').join('') +
    '<script src="/js/bundle.js"></script><script>' +
    'window.Yarn={Main:Laya.ClassUtils.getClass(' +
    JSON.stringify(main) +
    ')};' +
    'const openScene=Laya.Scene.open; Laya.Scene.open=async function(...args){return window.scene=await openScene.apply(this,args)}' +
    '</script><script src="/js/index.js"></script>'
  )
}
const html = packaged
  ? exportedHtml(packaged)
  : head +
    libs.map((s) => '<script src="/laya.' + s + '.js"></script>').join('') +
    '<script src="/game.js"></script><script>Laya.init(750,1334).then(()=>Laya.Scene.open("Scene.ls")).then(s=>window.scene=s).catch(e=>console.error(e.stack))</script>'
function start(port = 7350) {
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname
    if (file === '/') {
      res.setHeader('Content-Type', 'text/html')
      return res.end(html)
    }
    if (file === '/favicon.ico') {
      res.statusCode = 204
      return res.end()
    }
    if (!packaged && file === '/game.js') {
      res.setHeader('Content-Type', 'application/javascript')
      return res.end(bundle())
    }
    const base = packaged || path.resolve(file.startsWith('/laya.') ? engine : root + '/assets'),
      abs = path.resolve(base, '.' + file)
    if (!abs.startsWith(base + path.sep) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      res.statusCode = 404
      return res.end()
    }
    res.setHeader(
      'Content-Type',
      {
        '.ls': 'application/json',
        '.js': 'application/javascript',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.mp3': 'audio/mpeg',
      }[path.extname(abs)] || 'application/octet-stream',
    )
    fs.createReadStream(abs).pipe(res)
  })
  return server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port))
}
module.exports = start
if (require.main === module) start()
