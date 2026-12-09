import test from 'node:test'
import assert from 'node:assert/strict'
import { extractPresentation, presentationFilename, presentationPreview } from '../src/htmlPresentation.js'

test('recognizes complete HTML presentations and rejects incomplete responses', () => {
  assert.equal(extractPresentation('介绍\n```html\n<html><head></head><body>内容</body></html>\n```'), '<html><head></head><body>内容</body></html>')
  assert.equal(extractPresentation('```html\n<html><body>未完成\n```'), '')
  assert.equal(extractPresentation('普通回答'), '')
})
test('restricts network and forms in presentation preview', () => {
  const value = presentationPreview('<html><head><script>1</script></head></html>')
  assert.ok(value.indexOf('Content-Security-Policy') < value.indexOf('<script>'))
  assert.match(value, /connect-src 'none'/)
  assert.match(value, /form-action 'none'/)
})

test('names HTML files after the document heading or title, with filesystem-safe characters', () => {
  assert.equal(presentationFilename('<title>杂志风长页</title><h1>春季踏青 <strong>亲子活动方案</strong></h1>'), '春季踏青 亲子活动方案.html')
  assert.equal(presentationFilename('<title>武汉 / 春季活动：执行案.html</title><h1>HTML 长页</h1>'), '武汉 春季活动：执行案.html')
  assert.equal(presentationFilename('<title>品牌 &amp; 社区</title>'), '品牌 & 社区.html')
  assert.equal(presentationFilename('<h1>CON</h1><title>杂志风长页</title>', 'HTML 长页'), 'HTML 长页.html')
})
