process.chdir(require('path').resolve(__dirname, '..'))
const { execFileSync } = require('node:child_process')
const before = process.argv.includes('--baseline')
const outfile = before ? 'temp/base-balance.cjs' : 'temp/balance.cjs'
require('esbuild')
  .build({
    entryPoints: ['tools/balance.ts'],
    platform: 'node',
    bundle: true,
    outfile,
    plugins: before
      ? [
          {
            name: 'baseline',
            setup(build) {
              build.onLoad({ filter: /(Levels|LevelSeeds)\.ts$/ }, ({ path }) => ({
                loader: 'ts',
                contents: execFileSync(
                  'git',
                  ['show', (process.argv[4] || 'HEAD') + ':src/core/' + require('path').basename(path)],
                  { encoding: 'utf8' },
                ),
              }))
            },
          },
        ]
      : [],
  })
  .then(() => require('../' + outfile))
