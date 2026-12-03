const normalize = (value) => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export function automaticChatSkill(skills, request, target = 'chat') {
  const text = normalize(request)
  const matches = skills.filter(skill => {
    if (!skill.targets?.includes(target) || skill.builtIn) return false
    const name = normalize(skill.title)
    const phrase = name.replace(/(?:风格|排版|skill)$/u, '')
    return name.length >= 4 && (text.includes(name) || (phrase.length >= 4 && text.includes(phrase)))
  })
  return matches.length === 1 ? matches[0] : null
}
