function tableCells(line) {
  const cells = line.trim().split(/(?<!\\)\|/)
  if (cells.length < 2) return null
  if (cells[0] === '') cells.shift()
  if (cells.at(-1) === '') cells.pop()
  return cells.length > 1 ? cells.map(cell => cell.trim().replace(/\\\|/g, '|')) : null
}

export function answerBlocks(text) {
  const lines = text.split('\n')
  const blocks = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const fence = /^\s*(`{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      const close = new RegExp('^\\s*' + fence[1][0] + '{' + fence[1].length + ',}\\s*$')
      const code = []
      while (++index < lines.length && !close.test(lines[index])) code.push(lines[index])
      blocks.push({ type: 'code', text: code.join('\n') })
      continue
    }
    const header = tableCells(line)
    const separator = header && tableCells(lines[index + 1] || '')
    if (separator?.length === header?.length && separator?.every(cell => /^:?-{3,}:?$/.test(cell))) {
      const rows = []
      index++
      while (index + 1 < lines.length) {
        const row = tableCells(lines[index + 1])
        if (!row || row.length !== header.length) break
        rows.push(row)
        index++
      }
      blocks.push({ type: 'table', header, rows })
    } else if (/^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(line)) {
      blocks.push({ type: 'rule' })
    } else {
      blocks.push({ type: 'line', text: line.trim() })
    }
  }
  return blocks
}
