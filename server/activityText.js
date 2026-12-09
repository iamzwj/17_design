const summerActivity = /暑期|夏季|冰爽节/
const winterSports = /冰雪嘉年华|冰雪(?:节|运动|项目)|滑雪|冰壶|冬奥|冰上保龄球|冰上运动/

export async function activityWebSearch(search, query, requestContext = '') {
  if (!query || !summerActivity.test(`${query} ${requestContext}`)) return search(query)
  const result = await search(`${query.slice(0, 570)} 夏季消暑 社区纳凉`)
  return {
    ...result,
    sources: result.sources.filter(({ title, content }) => !winterSports.test(`${title}\n${content}`)),
  }
}

const protectedMarkdown = /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[\t ]*(?=\r?$)|(?![\s\S]))|<!--\s*dgen-deck:[\s\S]*?-->|(?:<!doctype\s+html[^>]*>\s*)?<html\b[\s\S]*?<\/html\s*>|(`+)[^\n]*?\2|!?\[(?:[^\]\n[]|\[[^\]\n]*\])*\](?:\((?:[^()\n]|\([^()\n]*\))*\)|\[[^\]\n]*\])|^\s*\[[^\]\n]+\]:[^\n]*$/gim
const citation = /[\t ]*(?<![!\\])\[((?:\d+(?:[\t ]*[,，、][\t ]*\d+)*|[^\]\n[]+[\t ]+v\d+(?:[\t ]*\/[\t ]*第\d+页)?))\](?![\t ]*[:(])/gi

export function cleanActivityCitations(text) {
  const definitions = new Set(Array.from(text.matchAll(/^ {0,3}\[([^\]\n]+)\]:/gm), match => match[1].toLowerCase()))
  const clean = prose => prose.replace(citation, (match, label) => definitions.has(label.toLowerCase()) ? match : '')
  let cleaned = '', offset = 0
  for (const match of text.matchAll(protectedMarkdown)) {
    cleaned += clean(text.slice(offset, match.index)) + match[0]
    offset = match.index + match[0].length
  }
  return cleaned + clean(text.slice(offset))
}
