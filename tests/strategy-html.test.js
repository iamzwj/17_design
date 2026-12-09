import test from 'node:test'
import assert from 'node:assert/strict'
import { canWriteStrategyHtml, strategyHtmlRequest, STRATEGY_HTML_SKILL } from '../src/strategyHtml.js'
import { htmlPresentationPhase } from '../server/htmlDeck.js'

test('offers HTML conversion on strategy answers and strategy-like chat replies only', () => {
  const response = { role: 'assistant', content: '按周排期并确认责任人。' }
  assert.equal(canWriteStrategyHtml('strategy', response), true)
  assert.equal(canWriteStrategyHtml('chat', response, '给我一份增长策略'), true)
  assert.equal(canWriteStrategyHtml('chat', { ...response, content: '## 社区活动方案\n安排预热。' }, '继续完善'), true)
  assert.equal(canWriteStrategyHtml('chat', { ...response, skillSnapshot: { id: 'community-proposal-generator' } }, '继续'), true)
  assert.equal(canWriteStrategyHtml('chat', response, '深圳今天多少度'), false)
  assert.equal(canWriteStrategyHtml('compliance', response, '给我一份营销策略'), false)
  for (const output of [
    { ...response, role: 'error' },
    { ...response, pptTaskId: 'ppt' },
    { ...response, urls: ['/image.png'] },
    { ...response, content: '[HTML演示稿规划]\n已规划' },
    { ...response, content: '<html><body>已有成稿</body></html>' },
  ]) assert.equal(canWriteStrategyHtml('strategy', output), false)
})

test('converts just the selected answer through the direct magazine HTML path', () => {
  const answer = '# 较早版本的活动计划\n预算 2,000 元，仍待确认。\n| 履约 | 岗位 |'
  const payload = strategyHtmlRequest(answer, 'gemini-3.7-flash')
  assert.equal(payload.messages.length, 2)
  assert.deepEqual(payload.messages[0], { role: 'user', content: answer })
  assert.equal(payload.skillId, STRATEGY_HTML_SKILL)
  assert.equal(payload.textModel, 'gemini-3.7-flash')
  assert.equal(payload.webSearch, false)
  assert.deepEqual(payload.knowledge, {})
  assert.equal(htmlPresentationPhase(payload.messages, payload.messages[1].content, payload.activityContext?.format, true).directHtml, true)
})
