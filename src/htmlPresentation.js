export function extractPresentation(content) {
  const text = String(content || '')
  const fenced = text.match(/```(?:html)?[ \t]*\n([\s\S]*?)```/i)?.[1]?.trim()
  const html = fenced && /<html\b/i.test(fenced) ? fenced : text.match(/(?:<!doctype\s+html[^>]*>\s*)?<html\b[\s\S]*?<\/html\s*>/i)?.[0]
  return html && /<html\b/i.test(html) && /<\/html\s*>/i.test(html) ? html : ''
}

export function presentationPreview(html) {
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">`
  return '<!doctype html>' + csp + html.replace(/^\s*<!doctype\s+html[^>]*>/i, '')
}

const genericPresentationTitles = /^(?:(?:HTML|杂志风)\s*)?(?:长页|网页|演示稿|活动方案|报告|文档)$/i
const titleEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function cleanPresentationFilename(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, key) => {
    if (!key.startsWith('#')) return titleEntities[key.toLowerCase()]
    const code = key[1].toLowerCase() === 'x' ? Number.parseInt(key.slice(2), 16) : Number(key.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' '
  }).replace(/\p{Cc}/gu, ' ').replace(/[<>:"/\\|?*]/g, ' ').replace(/\.html?\s*$/i, '').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '')
}

export function presentationFilename(html, fallback = 'HTML 文档') {
  const text = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  const candidates = [
    text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i)?.[1],
    text.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1],
  ]
  const title = candidates.filter(Boolean).map(cleanPresentationFilename).find(value =>
    value && !genericPresentationTitles.test(value) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value))
  const stem = Array.from(title || cleanPresentationFilename(fallback) || 'HTML 文档').slice(0, 80).join('').replace(/[. ]+$/, '')
  return `${stem}.html`
}
