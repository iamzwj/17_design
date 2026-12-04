// Keep each multiline field at its existing height until its content needs more room.
const fields = new WeakMap()
const pending = new Set()
let frame = 0

function schedule(field) {
  if (!(field instanceof HTMLTextAreaElement) || field.readOnly || field.disabled || !field.isConnected) return
  pending.add(field)
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    for (const textarea of pending) {
      if (!textarea.isConnected || !textarea.getClientRects().length) continue
      let baseline = fields.get(textarea)
      if (!baseline) {
        baseline = textarea.getBoundingClientRect().height
        if (!baseline) continue
        fields.set(textarea, baseline)
      }
      const style = getComputedStyle(textarea)
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
      textarea.style.height = `${baseline}px`
      const height = Math.min(baseline * 2, Math.max(baseline, textarea.scrollHeight + border))
      textarea.style.height = `${height}px`
      textarea.style.maxHeight = `${baseline * 2}px`
      textarea.style.overflowY = textarea.scrollHeight + border > height + 1 ? 'auto' : 'hidden'
    }
    pending.clear()
  })
}

function scan(node) {
  if (!(node instanceof Element)) return
  if (node.matches('textarea')) schedule(node)
  node.querySelectorAll('textarea').forEach(schedule)
}

document.addEventListener('input', event => schedule(event.target), true)
new MutationObserver(records => {
  for (const record of records) {
    if (record.target instanceof HTMLTextAreaElement) schedule(record.target)
    for (const node of record.addedNodes) scan(node)
  }
}).observe(document.documentElement, { childList: true, subtree: true, characterData: true })
window.addEventListener('resize', () => document.querySelectorAll('textarea').forEach(schedule))
document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('textarea').forEach(schedule))
