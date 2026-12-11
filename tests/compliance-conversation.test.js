import test from 'node:test'
import assert from 'node:assert/strict'
import { complianceConversationTitle, runComplianceConversation } from '../src/complianceConversation.js'

test('review titles use selected project, input kind and Shanghai calendar date', () => {
  const date = new Date('2026-11-01T16:30:00Z')
  assert.equal(complianceConversationTitle('yanxuanjia', [{ kind: 'image' }], date), '研选家图文审核 2026/11/2')
  assert.equal(complianceConversationTitle('vanke-property', [], date), '万科物业文本审核 2026/11/2')
  assert.equal(complianceConversationTitle('pulin', [{ kind: 'text' }], date), '朴邻文件审核 2026/11/2')
})

test('parallel reviews create independent conversations and complete without stealing focus or renaming history', async () => {
  const saves = [], runtimes = new Map(), pending = []
  const deps = {
    onSave: (value) => saves.push(structuredClone(value)),
    createRuntime(id, messages) { const value = { messages: { current: messages }, active: new Map() }; runtimes.set(id, value); return value },
    generate(kind, id, payload) { return new Promise((resolve) => pending.push({ kind, id, payload, resolve })) },
    basePrompt: '审核',
  }
  const args = { brand: 'yanxuanjia', attachments: [{ kind: 'image', src: '/api/waterfall/assets/_qa.png' }], startedAt: '2026-11-02T07:00:00Z' }
  const first = runComplianceConversation({ ...args, requestId: 'one', content: 'first' }, deps)
  const second = runComplianceConversation({ ...args, requestId: 'two', content: 'second' }, deps)
  assert.equal(saves.length, 2); assert.notEqual(saves[0].id, saves[1].id)
  assert.ok(saves.every((s) => s.openNew && s.activate && s.title === '研选家图文审核 2026/11/2'))
  assert.ok(pending.every((p) => p.payload.messages.length === 1))
  pending[1].resolve({ content: 'second result' }); await second
  pending[0].resolve({ content: 'first result' }); await first
  assert.equal(saves[2].id, saves[1].id); assert.equal(saves[3].id, saves[0].id)
  assert.equal(saves[2].messages[1].content, 'second result'); assert.equal(saves[3].messages[1].content, 'first result')
  for (const save of saves.slice(2)) {
    assert.equal(save.status, 'idle'); assert.equal(save.activate, undefined); assert.equal(save.title, undefined)
    assert.equal(save.textTasks.length, 0)
  }
})

test('a follow-up reuses its review and sends earlier business context and image evidence', async () => {
  const saves = []
  const context = { role: 'user', content: '我们是非物业主体业务部门，对外营销用物业费补贴。原文是物业费赠送。', attachments: [{ kind: 'image', src: '/api/waterfall/assets/qa-review.png' }] }
  const previous = { role: 'assistant', content: '先前审核结果' }
  const runtime = { messages: { current: [context, previous] }, active: new Map() }
  await runComplianceConversation({
    brand: 'yanxuanjia', content: '那这句必须改吗？', attachments: [], startedAt: '2026-12-11T02:00:00Z',
    requestId: 'follow-up', conversationId: 'existing-review', history: [context, previous],
  }, {
    onSave: (value) => saves.push(structuredClone(value)),
    createRuntime(id) { assert.equal(id, 'existing-review'); return runtime },
    basePrompt: '审核',
    async generate(kind, id, payload) {
      assert.equal(kind, 'compliance')
      assert.equal(id, 'follow-up')
      assert.equal(payload.messages.length, 3)
      assert.equal(payload.messages[0].content[0].text.includes('非物业主体'), true)
      assert.equal(payload.messages[0].content[1].image_url.url, context.attachments[0].src)
      assert.deepEqual(payload.messages[1], previous)
      assert.match(payload.messages[2].content[0].text, /必须改吗/)
      return { content: '硬性问题：将物业费赠送改为物业费补贴。' }
    },
  })
  assert.ok(saves.every((save) => save.id === 'existing-review' && !save.openNew && !save.title))
  assert.equal(saves.at(-1).messages.length, 4)
})
