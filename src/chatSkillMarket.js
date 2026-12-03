import { externalOwner, externalRequest } from './externalSkillClient.js'
import { writeLocalSkill } from './localSkillFiles.js'

export function marketSkillQuery(input) {
  const text = input.trim()
  if (!/(?:找|搜|推荐|推荐一下)[^。！？\n]{0,80}(?:skill|技能)/iu.test(text)) return ''
  const subject = text.match(/(?:找|搜(?:索)?|推荐)(?:一下)?\s*(?:一个|一款|几个|合适的)?\s*([^。！？\n]*?)(?:的)?\s*(?:skill|技能)/iu)?.[1]?.trim()
  if (/海报/u.test(subject || text)) return 'poster design'
  return (subject || text).trim().slice(0, 120)
}

export async function recommendMarketSkill(query, token) {
  const { skills } = await externalRequest(`/search?q=${encodeURIComponent(query)}`, undefined, 'GET', token)
  for (let i = 0; i < Math.min(6, skills.length); i += 3) {
    const results = await Promise.allSettled(skills.slice(i, i + 3).map(async ({ source, name }) => {
      const { preview } = await externalRequest('/preview', { source, name }, 'POST', token)
      return preview
    }))
    const match = results.find(result => result.status === 'fulfilled' && result.value.compatibility?.usable && result.value.fit?.targets?.some(target => target === 'chat' || target === 'image'))
    if (match) {
      const { title, source, name, commit } = match.value
      return { title, source, name, commit }
    }
    if (results.every(result => result.status === 'rejected')) throw results[0].reason
  }
  return null
}

export async function installRecommendedSkill(skill, token) {
  const owner = await externalOwner(token)
  const { preview } = await externalRequest('/preview', { source: skill.source, name: skill.name, commit: skill.commit }, 'POST', token)
  if (!preview.compatibility?.usable) throw new Error('这个 Skill 暂不可在 D-Gen 使用')
  const { skill: installed, markdown } = await externalRequest('/installed', { previewId: preview.previewId }, 'POST', token)
  await writeLocalSkill(owner, installed, markdown)
  return installed
}
