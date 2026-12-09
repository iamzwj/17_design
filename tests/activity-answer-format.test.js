import test from 'node:test'
import assert from 'node:assert/strict'
import { activityFormalMarkdown, splitActivityAnswer } from '../src/activityAnswer.js'

test('only formal answer is passed to HTML, with execution conditions retained', () => {
  const source = '## 分析与建议\n参考了旧手册。\n\n## 正式答案\n# 便民服务日执行方案\n## 一、活动目标\n场地需审批。\n## 建议与说明\n历史权益勿照搬。'
  assert.equal(activityFormalMarkdown(source), '# 便民服务日执行方案\n\n## 一、活动目标\n场地需审批。')
  assert.equal(splitActivityAnswer(source).before, '参考了旧手册。')
})

test('strips and renumbers old auxiliary chapters without discarding the actual plan', () => {
  const source = '# 便民服务日执行方案\n\n## 一、参考借鉴与沿用说明\n旧方案。\n\n## 二、业务身份与品牌规范声明\n尚未检索到规范。\n\n## 三、活动目标\n服务业主。\n\n## 四、现场执行\n按预约分流。'
  assert.equal(activityFormalMarkdown(source), '# 便民服务日执行方案\n\n## 一、活动目标\n服务业主。\n\n## 二、现场执行\n按预约分流。')
  assert.equal(activityFormalMarkdown('## 一、活动目标\n直接立项。'), '## 一、活动目标\n直接立项。')
})
