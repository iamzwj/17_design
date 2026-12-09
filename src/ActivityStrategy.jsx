import { useEffect, useState } from 'react'
import { knowledgeRequest } from './knowledgeApi.js'
import ComposerSelect from './ComposerSelect.jsx'
import { Icon } from './icons.jsx'
import './activityStrategy.css'

const ACTIVITY_IDENTITIES = ['', '研选家', '朴邻', '万科物业', '万物云', '万芊荟']

export const DEFAULT_ACTIVITY = { enabled: true, identity: '', scope: '', campaign: '', format: 'strategy', dates: '', audience: '', budget: '', goal: '' }
export default function ActivityStrategy({ value, onChange, onPrompt, brandScope, compact = false }) {
  const change = patch => onChange({ ...value, ...patch })
  const identity = brandScope || value.identity
  const [colorReady, setColorReady] = useState(null)
  useEffect(() => {
    let active = true
    setColorReady(null)
    if (value.format === 'image' && identity) {
      knowledgeRequest('/bootstrap').then(data => {
        const brand = data.brands.find(item => item.name === identity)
        return brand ? knowledgeRequest(`/generation-assets?brandId=${encodeURIComponent(brand.id)}`) : null
      }).then(data => { if (active && data) setColorReady(Boolean(data.colorReady)) }).catch(() => {})
    }
    return () => { active = false }
  }, [identity, value.format])
  const [identityStatus, setIdentityStatus] = useState(null)
  useEffect(() => {
    if (!identity || !ACTIVITY_IDENTITIES.includes(identity)) return
    const controller = new AbortController()
    const options = { signal: controller.signal }
    knowledgeRequest('/bootstrap', undefined, 'GET', options).then(async ({ brands }) => {
      const brand = brands.find(item => item.name === identity)
      if (!brand) return 'missing'
      const { documents } = await knowledgeRequest(`/documents?brandId=${encodeURIComponent(brand.id)}`, undefined, 'GET', options)
      return documents.some(doc => doc.publishedVersion && (
        doc.publishedVersion.kind === 'rule' || /规范|手册|准则|业务口径/.test(doc.publishedVersion.title)
      )) ? 'ready' : 'missing'
    }).then(status => {
      if (!controller.signal.aborted) setIdentityStatus({ identity, status })
    }).catch(() => {})
    return () => controller.abort()
  }, [identity])
  const missingIdentity = identity && (!ACTIVITY_IDENTITIES.includes(identity) ||
    (identityStatus?.identity === identity && identityStatus.status === 'missing'))
  return <div className={`activity-strategy ${compact ? 'compact' : ''}`}>
    {!compact && <><div className="activity-section-heading"><b>历史活动参考</b><span>选择参考方向，不代表当前正在开展；也可直接描述需求，{brandScope ? `由 AI 检索${brandScope}知识库` : '由 AI 检索营销活动资料'}</span></div><div className="activity-shortcuts">
      {[['跨年营销', brandScope || '历史同期参考', brandScope ? `为${brandScope}筹划跨年营销` : '参考去年年终福利节，筹划新的跨年营销'], ['社区冰爽节', brandScope || '历史活动参考', brandScope ? `为${brandScope}筹划社区暑期活动` : '参考暑期策划，结合当前需求调整']].map(([name, tag, note]) => <button type="button" key={name} aria-pressed={value.campaign === name} onClick={() => change({ campaign: value.campaign === name ? '' : name, enabled: true })}><span>{tag}</span><h3>{name}<Icon name={value.campaign === name ? 'check' : 'chevron'} size={17}/></h3><p>{note}</p></button>)}
    </div></>}
    <div className="activity-context-row">{brandScope ? <span className="model-chip">业务身份 · {brandScope}</span> : <ComposerSelect label="业务身份" value={value.identity} placeholder="身份 · 自动识别" options={ACTIVITY_IDENTITIES.map(x => ({ value: x, label: x || '根据需求识别身份' }))} onChange={identity => change({ identity })}/>}<label className="activity-scope"><Icon name="person" size={14}/><input aria-label="属地与执行范围" value={value.scope} maxLength={100} placeholder="属地与范围，如武汉幸福社" onChange={e => change({ scope: e.target.value })}/></label>{value.campaign && <button className="activity-selected" type="button" onClick={() => change({ campaign: '' })}>{value.campaign}<Icon name="x" size={12}/></button>}</div>
    {missingIdentity && <p className="activity-color-warning" role="status">当前未找到{identity}已发布的品牌规范，生成方案时请核对品牌口径。</p>}
    <details className="activity-brief"><summary>活动要求<span>时间、人群、预算与目标 · 选填</span></summary><div className="activity-brief-fields">{[['dates', '活动时间', '如12月20日，14:00—17:00'], ['audience', '目标人群', '如本社区亲子家庭，约50组'], ['budget', '预算上限', '如总预算5000元，含物料'], ['goal', '活动目标', '如到场人数、有效咨询或预约']].map(([field, label, placeholder]) => <label key={field}><span>{label}</span><input value={value[field] || ''} maxLength={200} placeholder={placeholder} onChange={event => change({ [field]: event.target.value })}/></label>)}</div></details>
    {value.format === 'image' && colorReady === false && <p className="activity-color-warning" role="status">该品牌尚未发布标准色，生成图片前请<a href="?module=brand-knowledge">前往品牌知识库</a>发布品牌手册。</p>}
    {<div className="activity-actions">{[['strategy', '活动方案', 'spark', brandScope ? `结合${brandScope}资料，制定一份可执行的活动方案。` : '根据营销活动资料，帮我制定一份可执行的活动方案。'], ['image', '生成图片', 'image', '根据当前活动方向和身份，生成一张有清晰主题的营销海报。'], ['content', '图文内容', 'book', '帮我制作一套小红书图文，包含标题、正文和逐页配图脚本。'], ['slides', '演示稿', 'blocks', '将活动方案制作成 HTML 演示稿，先给出清晰大纲，再生成完整演示页面。']].map(([format, title, icon, prompt]) => <button type="button" key={format} onClick={() => { change({ format }); if (prompt) onPrompt(prompt) }} aria-pressed={(value.format === 'community-proposal' ? 'strategy' : value.format) === format}><Icon name={icon} size={18}/><span>{title}</span><Icon name="chevron" size={12}/></button>)}</div>}
  </div>
}
export function ActivityKnowledgePicker({ value, onChange, brandScope }) {
  if (brandScope === '朴邻') return <a className="model-chip" href="?module=brand-knowledge">{brandScope}知识库</a>
  return <ComposerSelect icon="library" label="知识库" placeholder="知识库" value={value.enabled ? 'marketing' : ''} options={[{ value: '', label: '不使用营销资料' }, { value: 'marketing', label: '营销活动' }]} onChange={id => onChange({ ...value, enabled: id === 'marketing', ...(!id ? { campaign: '' } : {}) })} footer={<><p>按活动属性、时间和业务检索已发布资料；身份规范同时加载。无需逐份选择文件。</p><a href="?module=marketing-activities">管理营销活动资料 ↗</a></>}/>
}
