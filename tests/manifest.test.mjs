import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))

test('package is published under the Sillage technical name', () => {
  assert.equal(pkg.name, 'dsh-sillage')
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.main, 'index.js')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
})

test('package declares the running DSH version and required client UI settings', () => {
  assert.equal(pkg.engines.dsh, '^0.4.0-alpha.1')
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings'))
  assert.equal(pkg.dependencies['@deepseek-ai/schemastery'], '~3.20.2-alpha.3')
})

test('bundle patch inserts the sillage row', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /- insert:/)
  assert.match(patch, /- id: sillage/)
  assert.match(patch, /name: dsh-sillage/)
})

test('client module and settings use the renamed identifiers', () => {
  const client = read('client.js')
  assert.match(client, /id: 'dsh-sillage'/)
  assert.match(client, /const SILLAGE_ENTRY_ID = 'sillage'/)
  assert.match(client, /const TRAJECTORY_CHAT_KIND = 'sillage'/)
  assert.match(client, /const baseKey = 'dsh\.sillage\.'/)
  assert.match(client, /style\.dataset\.plugin = 'dsh-sillage'/)
  assert.doesNotMatch(client, /live-trajectory-dock/)
})

test('locale, icon, README and detail document are present', () => {
  for (const locale of ['en', 'fr']) {
    const meta = JSON.parse(read(`locale/${locale}.json`))
    assert.equal(meta.meta.title, 'Sillage')
    assert.ok(meta.meta.description.length > 0)
  }
  assert.match(read('README.md'), /^# Sillage/)
  assert.match(read('README.md'), /dsh-sillage/)
  assert.match(read('docs/DETAIL.md'), /Sillage/)
  assert.ok(read('icon.svg').includes('<svg'))
})

test('published files include the manifest, client and documentation', () => {
  for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'README.md', 'LICENSE', 'docs', 'icon.svg']) {
    assert.ok(pkg.files.includes(file), `missing publish file: ${file}`)
  }
  assert.ok(pkg.scripts && pkg.scripts.test)
})
