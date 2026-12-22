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
              // Older openings depend on their own defaults, first tray and tutorial coordinates.
              const filter = /(Levels|LevelSeeds|GameConfig|BoardModel|FirstExperienceController)\.ts$/
              build.onLoad({ filter }, ({ path }) => {
                const file = require('path').relative(process.cwd(), path).replaceAll('\\', '/')
                const revision = process.argv[process.argv.indexOf('--baseline') + 1] || 'HEAD'
                let contents = execFileSync('git', ['show', revision + ':' + file], { encoding: 'utf8' })
                if (file === 'src/core/Levels.ts' && !contents.includes('export const lessons ')) {
                  contents += '\nexport const lessons = 2'
                }
                if (file === 'src/core/Levels.ts' && !contents.includes('function nextHand(')) {
                  contents += '\nexport function nextHand(level, rng) { return generate(rng, level.weights) }'
                }
                return { loader: 'ts', contents }
              })
            },
          },
        ]
      : [],
  })
  .then(() => require('../' + outfile))
