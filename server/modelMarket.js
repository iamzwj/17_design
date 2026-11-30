import fs from 'node:fs'
import path from 'node:path'

const schedule = ['09:00', '13:30']
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function modelMarketSlot(now) {
  const parts = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value]))
  const time = parts.hour + ':' + parts.minute
  return schedule.includes(time) ? parts.year + '-' + parts.month + '-' + parts.day + ' ' + time : null
}

export function createModelMarket({ dataDir, models, probe, now = () => new Date() }) {
  const file = path.join(dataDir, 'model-market.json')
  let state = {}
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')) || {} } catch (error) {
    if (error.code !== 'ENOENT') console.error('读取模型巡检记录失败', error.message)
  }
  let running = false

  function save(next) {
    fs.mkdirSync(dataDir, { recursive: true })
    fs.writeFileSync(file + '.next', JSON.stringify(next), { mode: 0o600 })
    fs.renameSync(file + '.next', file)
    state = next
  }

  async function check() {
    const started = now()
    const slot = modelMarketSlot(started)
    if (!slot || running || state.slot === slot) return
    running = true
    try {
      // Record the attempt before sending any billable request.
      save({ ...state, slot })
      const pending = models.entries()
      const results = []
      await Promise.all(Array.from({ length: 3 }, async () => {
        for (const [index, model] of pending) {
          const start = Date.now()
          let status
          try {
            await probe(model)
            status = 'available'
          } catch (error) {
            status = error?.name === 'TimeoutError' || error?.cause?.name === 'TimeoutError' ? 'timeout' : 'failed'
          }
          results[index] = { ...model, status, elapsedMs: Date.now() - start }
        }
      }))
      save({ slot, reports: [{ slot, checkedAt: now().toISOString(), results }, ...(state.reports || [])].slice(0, 2) })
    } finally {
      running = false
    }
  }

  return {
    check,
    read: () => ({ schedule, models, reports: state.reports || [], running, interrupted: !running && Boolean(state.slot && state.slot !== state.reports?.[0]?.slot) }),
  }
}
