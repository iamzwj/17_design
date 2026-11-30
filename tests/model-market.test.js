import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createModelMarket, modelMarketSlot } from '../server/modelMarket.js'

test('uses the two Beijing time slots across the UTC date boundary', () => {
  assert.equal(modelMarketSlot(new Date('2026-11-30T01:00:19Z')), '2026-11-30 09:00')
  assert.equal(modelMarketSlot(new Date('2026-11-30T05:30:00Z')), '2026-11-30 13:30')
  assert.equal(modelMarketSlot(new Date('2026-11-30T05:31:00Z')), null)
})

test('publishes each round once, preserving results and timeout status across restarts', async (t) => {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'model-market-'))
  t.after(() => fs.rm(dataDir, { recursive: true, force: true }))
  let time = new Date('2026-11-30T01:00:00Z')
  let calls = 0
  const options = {
    dataDir,
    models: ['success', 'failed', 'timeout'].map((model) => ({ provider: 'GRSAI', category: 'image', model })),
    now: () => time,
    async probe({ model }) {
      calls++
      if (model === 'failed') throw Error('upstream error')
      if (model === 'timeout') throw new DOMException('timeout', 'TimeoutError')
    },
  }
  const market = createModelMarket(options)
  await Promise.all([market.check(), market.check()])
  const reopened = createModelMarket(options)
  await reopened.check()
  assert.equal(calls, 3)
  assert.deepEqual(reopened.read().reports[0].results.map((result) => result.status), ['available', 'failed', 'timeout'])
  time = new Date('2026-11-30T05:30:00Z')
  await reopened.check()
  assert.equal(calls, 6)
  assert.deepEqual(reopened.read().reports.map((report) => report.slot), ['2026-11-30 13:30', '2026-11-30 09:00'])
})
