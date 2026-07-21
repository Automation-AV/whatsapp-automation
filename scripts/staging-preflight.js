const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')

const repositoryRoot = resolve(__dirname, '..')
const alias = 'staging'

function fail(message) {
  throw new Error(`Staging preflight refused: ${message}`)
}

function git(...args) {
  return execFileSync('git', args, { cwd: repositoryRoot, encoding: 'utf8' }).trim()
}

function resolveStagingProject() {
  const firebaseConfig = JSON.parse(readFileSync(resolve(repositoryRoot, '.firebaserc'), 'utf8'))
  const projectId = firebaseConfig.projects?.[alias]
  if (!projectId || typeof projectId !== 'string') fail('staging alias is missing')
  if (/prod|production/i.test(projectId)) fail('production-like project ID')
  if (/ava[-_ ]?os/i.test(projectId)) fail('AVA OS project ID')
  return projectId
}

function runPreflight() {
  if (git('symbolic-ref', '--short', 'HEAD') !== 'develop') fail('branch must be develop')
  if (git('status', '--porcelain')) fail('working tree must be clean')

  const projectId = resolveStagingProject()
  if (process.env.CONFIRM_STAGING_DEPLOY !== projectId) {
    fail(`CONFIRM_STAGING_DEPLOY must exactly equal ${projectId}`)
  }

  console.log(`Staging deployment guard passed for alias ${alias} (${projectId}) on develop.`)
  return { alias, projectId }
}

if (require.main === module) {
  try {
    runPreflight()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

module.exports = { runPreflight }
