import test from 'node:test'
import assert from 'node:assert/strict'
import { Config } from '../index.js'

test('Sillage Config exposes the expected defaults', () => {
  const config = Config({})
  assert.equal(config.memorySource.get(), 'auto')
  assert.equal(config.hindsightGraph.get(), true)
  assert.equal(typeof config.hindsightPanelId.get(), 'string')
  assert.ok(config.hindsightPanelId.get().length > 0)
})

test('Sillage Config accepts every memory source', () => {
  for (const memorySource of ['auto', 'dsh', 'hindsight', 'none']) {
    assert.doesNotThrow(() => Config({ memorySource, hindsightGraph: false, hindsightPanelId: 'panel-id' }))
  }
})

test('Sillage Config rejects an unknown memory source', () => {
  assert.throws(() => Config({ memorySource: 'other' }), /memorySource/)
})

test('Sillage Config validates the Hindsight graph toggle', () => {
  assert.throws(() => Config({ hindsightGraph: 'yes' }), /hindsightGraph/)
})

test('Sillage Config validates the Hindsight panel id', () => {
  assert.doesNotThrow(() => Config({ hindsightPanelId: 'another-panel' }))
  assert.throws(() => Config({ hindsightPanelId: 7 }), /hindsightPanelId/)
})
