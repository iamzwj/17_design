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
  const month = new Date().getMonth() + 1
  const SEASONAL_SHORTCUTS = [
    {
      name: '跨年营销', months: [11, 12, 1], tag: '当期筹备 · 跨年档', campaign: '跨年营销', format: 'strategy',
      note: brandScope ? `提前筹备${brandScope}跨年/年终福利活动` : '参考去年年终福利节，提前筹备跨年营销',
      prompt: `请结合${brandScope || '往年年终福利节/跨年营销'}资料，为【项目名称】筹划一场跨年迎新活动：时间【12月底/元旦】，预计到场【50组】，总预算【5000元】以内，输出活动主题、核心玩法、管家分工与物料清单。`,
    },
    {
      name: '春节社区营销', months: [12, 1, 2], tag: '当期筹备 · 春节档', campaign: '春节营销', format: 'strategy',
      note: brandScope ? `提前筹备${brandScope}春节年味与便民活动` : '结合春节档期资料，策划年味市集与邻里互动',
      prompt: `请结合${brandScope || '往年春节营销'}资料，为【项目名称】策划一场春节社区活动：时间【腊月/正月初五前】，目标人群【留守/返乡家庭】，预算【5000元】以内，重点设计有年味且易执行的互动环节。`,
    },
    {
      name: '春季时节GO', months: [1, 2, 3], tag: '当期筹备 · 春季档', campaign: '春季时节GO', format: 'strategy',
      note: brandScope ? `提前筹备${brandScope}春季踏青与焕新活动` : '参考春季时节GO执行方案，策划踏青市集与春季互动',
      prompt: `请结合${brandScope || '春季时节GO'}资料，为【项目名称】策划一场春季社区活动：时间【3月周末】，人数【50组】，预算【5000元】以内，包含主题玩法、宣传节奏与执行分工。`,
    },
    {
      name: '健康居住节', months: [3, 4, 5], tag: '当期筹备 · 居住节', campaign: '健康居住节', format: 'strategy',
      note: '参考往期健康居住节策划与复盘，优化居住焕新与服务体验',
      prompt: `请结合${brandScope || '健康居住节'}策划及复盘资料，为【项目名称】制定一场健康居住主题活动，重点突出服务承诺落地与有效咨询转化，并控制单项目执行成本。`,
    },
    {
      name: '社区冰爽节', months: [5, 6, 7, 8], tag: '当期筹备 · 暑期档', campaign: '社区冰爽节', format: 'strategy',
      note: brandScope ? `提前筹备${brandScope}暑期清凉主题活动` : '参考暑期社区冰爽节资料，策划夏夜纳凉与亲子互动',
      prompt: `请结合${brandScope || '社区冰爽节'}资料，为【项目名称】策划一场暑期纳凉活动：时间【7-8月傍晚】，预计【50组】家庭，预算【5000元】以内，含物料预算与防暑安全预案。`,
    },
    {
      name: '朴里节', months: [7, 8, 9], tag: '当期筹备 · 9月朴里节', campaign: '朴里节', format: 'strategy',
      note: brandScope ? `提前筹备${brandScope}9月朴里节联动方案` : '提前2个月筹备9月朴里节，参考历届策划与复盘经验',
      prompt: `请结合${brandScope || '历届朴里节策划与复盘'}资料，为【项目名称】制定9月朴里节落地方案：说明今年保留的高效动作、需规避的往期问题，以及邻里互动与传播安排。`,
    },
    {
      name: '智能焕新节', months: [9, 10], tag: '当期筹备 · 焕新档', campaign: '智能焕新节', format: 'strategy',
      note: '参考智能焕新节资料，策划社区局改/智能服务体验与引流',
      prompt: `请结合${brandScope || '智能焕新节'}资料，为【项目名称】策划一场秋季焕新引流活动，明确到场体验动线与后续跟进转化动作。`,
    },
  ]
  const EVERGREEN_SHORTCUTS = [
    {
      name: '小预算落地策划', campaign: '小预算节点活动', format: 'strategy',
      tag: brandScope ? `常驻 · ${brandScope}控预算` : '常驻场景 · 控预算',
      note: '单项目 3000–5000 元内，含排期、管家分工与物料明细',
      prompt: `请结合${brandScope || '营销活动'}资料，为【项目名称】做一份单项目小预算落地方案：时间【本周末】，预计到场【50组】，总预算严格控制在【5000元】以内，包含筹备排期、管家分工、物料预算明细和应急预案。`,
    },
    {
      name: '复盘优化与迭代', campaign: '复盘优化与迭代', format: 'strategy',
      tag: brandScope ? `常驻 · ${brandScope}提产效` : '常驻场景 · 提产效',
      note: '结合往期复盘与产效数据，梳理保留动作、废止项与积分闭环',
      prompt: `请结合往期${brandScope ? brandScope + '活动' : '健康居住节/朴里节'}结案复盘经验，分析当前【活动名称/方向】哪些动作值得保留、哪些高耗低效动作建议废止，并设计一套可落地的积分/转化闭环方案。`,
    },
    {
      name: '引流转化与合规', campaign: '服务引流与合规', format: 'strategy',
      tag: brandScope ? `常驻 · ${brandScope}防踩线` : '常驻场景 · 防踩线',
      note: '便民/市集带咨询、勘查或租售转化，自动加载广告与品牌规范',
      prompt: `请为${brandScope || '【研选家/朴邻/万科物业】'}策划一场社区便民引流活动，核心目标是把现场人流转化为【有效咨询/上门勘查/租售留资】，请同时按品牌与社区广告规范列出物料及宣传红线自查表。`,
    },
  ]
  const shortcuts = [
    ...SEASONAL_SHORTCUTS.filter(card => card.months.includes(month)).slice(0, 2),
    ...EVERGREEN_SHORTCUTS,
  ].slice(0, 4)

  function selectShortcut({ campaign, format, prompt }) {
    if (value.campaign === campaign) {
      change({ campaign: '' })
      return
    }
    change({ campaign, format, enabled: true })
    onPrompt(prompt)
  }

  return <div className={`activity-strategy ${compact ? 'compact' : ''}`}>
    {!compact && <>
      <div className="activity-section-heading">
        <b>常用策划场景</b>
        <span>{brandScope
          ? `当期档期提前2个月自动推荐，常驻场景自动检索${brandScope}知识库`
          : '当期档期提前2个月自动推荐，常驻场景随时可用；也可直接描述需求'}</span>
      </div>
      <div className="activity-shortcuts">
        {shortcuts.map(card => {
          const selected = value.campaign === card.campaign
          return <button type="button" key={card.campaign} aria-pressed={selected} onClick={() => selectShortcut(card)}>
            <span>{card.tag}</span>
            <h3>{card.name}</h3>
            <p>{card.note}</p>
            <span className="activity-shortcut-action" aria-hidden="true">
              {selected ? '已选 · 点击取消' : '使用模板'}
              <Icon name={selected ? 'check' : 'chevron'} size={14}/>
            </span>
          </button>
        })}
      </div>
    </>}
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
