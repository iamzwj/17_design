import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readTextModelHealth } from '../server/textModelHealth.js'

test('reuses completed scheduled text results and falls back to the last saved availability before the first report', (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'text-health-'))
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(dataDir, 'text-model-health.json'), JSON.stringify({ available: ['gemini-3.7-flash'] }))
  let reports = []
  const health = readTextModelHealth({ dataDir, readMarket: () => ({ reports }) })
  assert.deepEqual(health().models.map(model => model.value), ['gemini-3.7-flash'])
  reports = [{ checkedAt: '2026-12-03T05:30:00Z', results: [
    { category: 'text', model: 'gemini-3.7-flash', status: 'available' },
    { category: 'text', model: 'gemini-4-hydrogen', status: 'failed' },
    { category: 'text', model: 'gemini-4-carbon', status: 'available' },
  ] }]
  assert.deepEqual(health().models.map(model => model.value), ['gemini-3.7-flash', 'gemini-4-carbon'])
  assert.equal(health().allModels.find(model => model.value === 'gemini-4-hydrogen').status, '维护中')
  assert.equal(health().checkedAt, reports[0].checkedAt)
})
