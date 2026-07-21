const { spawnSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { runPreflight } = require('./staging-preflight')

const allowedTargets = new Set(['firestore:rules', 'firestore:indexes', 'functions', 'hosting'])
const target = process.argv[2]

try {
  const { alias } = runPreflight()
  if (!allowedTargets.has(target)) throw new Error(`Unsupported deployment target: ${target || '(missing)'}`)

  if (target === 'hosting') {
    const firebaseConfig = JSON.parse(readFileSync(resolve(__dirname, '..', 'firebase.json'), 'utf8'))
    if (!firebaseConfig.hosting) throw new Error('Hosting is not configured; deployment refused')
  }

  console.log(`Deploying only ${target} to Firebase alias ${alias}.`)
  const result = spawnSync(
    process.execPath,
    [resolve(__dirname, '..', 'node_modules', 'firebase-tools', 'lib', 'bin', 'firebase.js'), 'deploy', '--only', target, '--project', alias],
    { cwd: resolve(__dirname, '..'), stdio: 'inherit' }
  )
  if (result.status !== 0) process.exitCode = result.status || 1
} catch (error) {
  console.error(`Staging deployment refused: ${error.message}`)
  process.exitCode = 1
}
