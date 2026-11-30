import assert from 'node:assert/strict'
import test from 'node:test'
import { chatImagePrompt, isChatImageRequest } from '../src/chatImageIntent.js'

test('a short poster request uses image generation and carries forward the brief', () => {
  assert.equal(isChatImageRequest('我要海报'), true)
  assert.equal(isChatImageRequest('海报'), true)
  assert.equal(isChatImageRequest('给我一张海报。'), true)
  const prompt = chatImagePrompt('海报', [
    { role: 'user', content: '主标题不要加个人百万、门店百万、片区千万' },
    { role: 'assistant', content: '方案一和方案二共六张海报' },
  ])
  assert.match(prompt, /主标题不要加个人百万/)
  assert.match(prompt, /方案一和方案二共六张海报/)
})

test('poster questions and copy requests keep the text path', () => {
  for (const text of ['我要海报文案', '我要海报设计思路', '我要海报吗？', '怎么做海报？']) {
    assert.equal(isChatImageRequest(text), false)
  }
})
