import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import { installKnowledge } from '../server/knowledge/index.js'
import { activityWebSearch, cleanActivityCitations } from '../server/activityText.js'
import { rankMarketingDocuments } from '../server/knowledge/marketing.js'

test('cross-year retrieval keeps winter campaign separate from Spring Festival and summer', () => {
  const docs = ['2025年11月-2026年1月年终福利节执行方案', '2026年2-3月春节万马奔腾迎新春策划案', '2026年7-8月社区冰爽节策划案'].map(title => ({ title }))
  const ranked = rankMarketingDocuments(docs, '武汉幸福社跨年营销，参考去年同期', new Date('2026-11-12T00:00:00Z'))
  assert.match(ranked[0].title, /年终福利节/)
  assert.equal(ranked.filter(d => d.topic).length, 1)
})

test('activity generation loads marketing evidence AND identity rules, keeps page citations and empty-library truth', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dgen-activity-test-'))
  const app = express(); app.use(express.json())
  const user = { id: 'admin', email: 'zhangwj159@onewo.com' }
  const auth = (req, res, next) => { req.user = user; next() }
  const kb = installKnowledge(app, { dataDir, requireAuth: auth, requireAdmin: auth, listUsers: () => [user], automaticVision: false, embed: async rows => rows.map(() => [1, 0]) })
  app.use((e, req, res, _next) => res.status(e.status || 500).json({ error: e.message }))
  const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}/api/knowledge`
  async function call(url, body) { const r = await fetch(base + url, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); const data = await r.json(); assert.ok(r.ok, JSON.stringify(data)); return data }
  async function publish(brandId, title, content, kind = 'document') {
    const d = await call('/documents', { brandId, title, content, kind })
    for (let i = 0; i < 100; i++) { const ready = await call(`/documents/${d.document.id}`); if (ready.versions[0].status === 'ready') { await call(`/documents/${d.document.id}/publish`, { versionId: ready.versions[0].id }); return d.document.id }; await new Promise(r => setTimeout(r, 10)) }
    throw Error('ingestion timed out')
  }
  try {
    const { brands } = await call('/bootstrap')
    const yanxuan = brands.find(b => b.name === '研选家')
    const marketing = brands.find(b => b.name === '营销活动')
    const winterId = await publish(marketing.id, '2025年11月-2026年1月年终福利节执行方案', '活动目标：围绕冬季居住需求。幸福社动作：暖冬展销会、市集、服务日。研选家营销必选动作与整体营销节奏。')
    await publish(marketing.id, '2026年2-3月春节营销执行案', '春节年货市集、春节不打烊，迎新春。')
    await publish(yanxuan.id, '研选家现行表达规范', '不承诺无法证实的装修效果，表达贴近日常生活。', 'rule')
    const input = { messages: [{ role: 'user', content: '写武汉幸福社跨年营销方案，参考去年同期' }], activityContext: { enabled: true, identity: '研选家', scope: '武汉幸福社', format: 'strategy' } }
    const result = await kb.prepare(user, input, 'text')
    assert.ok(result.sources.some(r => r.documentId === winterId))
    assert.ok(result.sources.some(r => /现行表达规范/.test(r.title)))
    assert.ok(!result.sources.some(r => /春节营销/.test(r.title)))
    assert.match(result.prompt, /不承诺无法证实的装修效果/)
    assert.match(result.prompt, /武汉幸福社/)
    const trace = JSON.parse(kb.db.prepare('SELECT json FROM traces WHERE id=?').get(result.id).json)
    assert.ok(trace.contextBrandIds.includes(marketing.id))
    assert.ok(trace.contextBrandIds.includes(yanxuan.id))
    const springId = await publish(marketing.id, '2025年3月春季时节GO', '社区活动：风筝和春游。')
    const summerId = await publish(marketing.id, '2026年7-8月冰爽节', '社区活动：夏日清凉。')
    const neutralId = await publish(marketing.id, '社区活动执行清单', '社区活动：签到、物料和现场秩序。')
    const seasonPlan = (prompt) => kb.prepare(user, { messages: [{ role: 'user', content: prompt }], activityContext: { enabled: true } }, 'text')
    const spring = await seasonPlan('春季踏青社区活动')
    assert.ok(spring.sources.some(source => source.documentId === springId))
    assert.ok(spring.sources.some(source => source.documentId === neutralId))
    assert.ok(!spring.sources.some(source => source.documentId === summerId))
    const summer = await seasonPlan('暑期冰爽节社区活动')
    assert.ok(summer.sources.some(source => source.documentId === summerId))
    assert.ok(!summer.sources.some(source => source.documentId === winterId))

    const noIdentity = await kb.prepare(user, { ...input, activityContext: { enabled: true, identity: '朴邻' } }, 'text')
    assert.match(noIdentity.prompt, /未检索到朴邻的已发布规范/)
    const disabled = await kb.prepare(user, { ...input, activityContext: { enabled: false } }, 'text')
    assert.equal(disabled.sources.length, 0)
    assert.match(disabled.prompt, /用户未启用/)
    await assert.rejects(kb.prepare(null, input, 'text'), /请先登录/)
  } finally { await kb.close(); await new Promise(r => server.close(r)); fs.rmSync(dataDir, { recursive: true, force: true }) }
})


test('activity context retains a large brand rule set and trims optional marketing references', async () => {
  const { prepareActivityContext } = await import('../server/knowledge/marketing.js')
  const brand = { id: 'brand', name: '研选家' }, marketing = { id: 'marketing', name: '营销活动' }
  const doc = { id: 'doc', brandId: 'marketing', publishedVersionId: 'v' }
  const version = { id: 'v', title: '活动方案', number: 1, kind: 'document' }
  const chunks = Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, enabled: true, source: `p${i}`, text: '参考资料'.repeat(500) }))
  let trace
  const result = await prepareActivityContext({ user: { id: 'user' }, input: { prompt: '卫浴翻新咨询活动' }, tool: 'text', activity: { identity: '研选家', enabled: true },
    all: (type) => type === 'brands' ? [brand, marketing] : type === 'documents' ? [doc] : [],
    get: (type, id) => type === 'versions' ? version : type === 'traces' ? { rules: [], retrieved: [] } : null,
    access: () => {}, chunksFor: () => chunks, search: async () => ({ results: chunks.map((c) => ({ ...c, documentId: 'doc' })) }),
    prepare: async () => ({ id: 'trace', prompt: '品牌规范'.repeat(3400), sources: [{ kind: 'rule', title: '品牌规范' }] }),
    tracePut: (value) => { trace = value; return value }, finish: () => {}, id: () => 'new', now: () => 0, clean: (v, n) => String(v || '').slice(0, n), fail: (message) => { throw Error(message) } })
  assert.ok(result.prompt.length <= 24000)
  assert.ok(result.prompt.includes('品牌规范'.repeat(3400)))
  assert.ok(result.prompt.includes('研选家服务营销方法'))
  assert.ok(trace.retrieved.length > 0, 'available capacity should retain relevant marketing evidence')
  assert.ok(trace.retrieved.length < chunks.length)
  assert.match(result.prompt, /本次选用1份/)
})

test('activity recall ranks spring, renewal and B2B cooperation above unrelated summer campaigns', () => {
  const titles = ['2026年社区冰爽节', '2025年3月春季时节GO', '2024年智能焕新节', '2025年B端早餐联名试点', '2026年春节年货节']
  for (const [query, expected] of [
    ['写春季踏青方案，参考春季时节GO', titles[1]],
    ['策划智能焕新和家政获客', titles[2]],
    ['设计B端联名和社商合作', titles[3]],
  ]) {
    const ranked = rankMarketingDocuments(titles.map(title => ({ title })), query, new Date('2026-01-01'))
    assert.equal(ranked[0].title, expected)
    assert.equal(ranked[0].topic, true)
    assert.equal(ranked.find(doc => doc.title === titles[0]).topic, false)
  }
})

test('summer activity search narrows the query and drops winter sports sources', async () => {
  const cool = { title: '社区夏夜纳凉服务', content: '冰饮和遮阳', url: 'https://example.test/cool' }
  const winter = { title: '社区冰雪嘉年华', content: '', url: 'https://example.test/winter' }
  const buried = { title: '社区活动', content: '包含旱地冰壶和冬奥体验', url: 'https://example.test/sports' }
  const search = async query => {
    assert.match(query, /^社区活动 夏季消暑 社区纳凉$/)
    return { available: true, sources: [winter, cool, buried] }
  }
  assert.deepEqual(await activityWebSearch(search, '社区活动', '暑期社区冰爽节'), { available: true, sources: [cool] })
  assert.deepEqual(await activityWebSearch(async query => {
    assert.equal(query, '冬奥社区活动')
    return { available: true, sources: [winter] }
  }, '冬奥社区活动'), { available: true, sources: [winter] })
})

test('activity citation cleanup preserves Markdown syntax and machine-readable content', () => {
  const markup = [
    '| 数量 | [1](https://example.test/guide) |',
    '1. 保留清单编号和 [文档名 v1][guide]',
    '参考 [4]，详见 `items[1]`。',
    '[guide]: https://example.test/guide',
    '[4]: https://example.test/numbered',
    '~~~json',
    '{"data":[1, 2, 4, 5],"label":"[文档名 v1]"}',
    '~~~',
    '```html',
    '<span>[1] [文档名 v1]</span>',
    '```',
    '<!-- dgen-deck:{"slides":[1, 2, 4, 5]} -->',
  ].join('\n')
  const result = cleanActivityCitations('按要求执行 [1, 2, 4, 5] [文档名 v1]。\n保留动作[1，2、5] [1, 2, 文档名 v1] [执行案 v2 / 第4页]。\n' + markup)
  assert.equal(result, '按要求执行。\n保留动作。\n' + markup)
  assert.equal(cleanActivityCitations('文字[1]\n| 数据 [2] | [5](https://example.test) |'), '文字\n| 数据 | [5](https://example.test) |')
})
