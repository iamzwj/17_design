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

test('visual deliverables and direct edits use the image route', () => {
  for (const [text, count] of [
    ['设计一张社区活动海报，标题为邻里节', 0],
    ['可以做一张复古杂志风的封面吗？', 0],
    ['按上面的方案出图', 0],
    ['生成一张图片，用下面这段提示词：一只猫', 0],
    ['把这张图的背景换成白色', 1],
    ['把天空调亮一点', 1],
  ]) assert.equal(isChatImageRequest(text, count), true, text)
})

test('requests for text, code or analysis keep the chat route', () => {
  for (const text of ['生成一张海报的提示词', '帮我分析这张照片', '给我找一张猫咪照片', '把这张海报做成 HTML', '如何设计一张海报？']) {
    assert.equal(isChatImageRequest(text, 1), false, text)
  }
})
