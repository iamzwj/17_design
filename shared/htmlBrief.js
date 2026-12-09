export const HTML_PRESENTATION_SHORTCUT = '帮我做 HTML 演示文稿'
export const HTML_BRIEF_PROMPT = '请先输入主题、粘贴正文或上传材料。'

const genericHtmlRequest = /^(?:请帮我|帮我|请你|请)?\s*(?:做|制作|生成|创建)\s*(?:一份|一个)?\s*HTML\s*(?:演示(?:文)?稿|幻灯片|汇报|报告|长页)[。！？.!?\s]*$/i

export function needsHtmlBrief(content, history = []) {
  const text = String(content ?? '').normalize('NFKC').trim()
  return (text === HTML_PRESENTATION_SHORTCUT || genericHtmlRequest.test(text))
    && !history.some(message => message.role === 'user' && (
      message.attachments?.length
      || (Array.isArray(message.content) && message.content.some(part => part.type === 'image_url'))
      || (typeof message.content === 'string' && message.content.trim()
        && !genericHtmlRequest.test(message.content.normalize('NFKC').trim()))
      || (Array.isArray(message.content) && message.content.some(part => part.type === 'text' && part.text?.trim()
        && !genericHtmlRequest.test(part.text.normalize('NFKC').trim())))
    ))
}
