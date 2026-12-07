import { CloudCardAdmin } from './CloudCards.jsx'
import { ACCOUNT_IDENTITY_LABELS } from '../shared/accountIdentity.js'
import { userError } from './userErrors.js'
import { useEffect, useMemo, useState } from 'react'
import { getAdminOverview, getModelMarket } from './api.js'
import { Icon } from './icons.jsx'
import './adminStudio.css'

function displayTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(date)
}

function ImageDetails({ item, onClose }) {
  if (!item) return null
  return <div className="admin-image-modal-scrim" role="presentation" onMouseDown={onClose}>
    <section className="admin-image-modal glass-strong" role="dialog" aria-modal="true" aria-label="图片详细信息" onMouseDown={(event) => event.stopPropagation()}>
      <button className="admin-modal-close" type="button" onClick={onClose} aria-label="关闭"><Icon name="x" size={18}/></button>
      <img src={item.url} alt="生成图片"/>
      <div className="admin-image-details">
        <div><span>生成时间</span><b>{displayTime(item.createdAt)}</b></div>
        <div><span>模型</span><b>{item.model || '—'}</b></div>
        <div><span>分辨率</span><b>{item.resolution || '—'}</b></div>
        <div><span>画面比例</span><b>{item.aspectRatio || '—'}</b></div>
        <label><span>提示词</span><p>{item.prompt || '—'}</p></label>
      </div>
    </section>
  </div>
}

const modelCategories = [['image', '图片'], ['video', '视频'], ['text', '大语言']]
const modelStatuses = { available: '可用', failed: '巡检失败', timeout: '等待超时' }

function ModelMarket() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [previous, setPrevious] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function refresh() {
      try {
        setData(await getModelMarket(controller.signal))
        setError('')
      } catch (requestError) {
        if (!controller.signal.aborted) setError(userError(requestError.message) || '模型巡检加载失败')
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 30_000)
      }
    }
    void refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [])

  const report = data?.reports[previous ? 1 : 0]
  return <section className="model-market" aria-labelledby="model-market-title">
    <header>
      <div><h2 id="model-market-title">模型广场</h2><p>每天 {data?.schedule.join('、') || '09:00、13:30'}（北京时间）巡检并发布结果</p></div>
      {data?.reports.length > 1 && <button type="button" onClick={() => setPrevious(!previous)}>{previous ? '查看最新结果' : '查看上次结果'}</button>}
    </header>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <p role="status">{[data?.running ? '本轮巡检中' : data?.interrupted ? '最近一轮巡检中断' : '', report ? `${report.slot} 批次 · ${displayTime(report.checkedAt)} 发布` : data ? '等待首轮巡检结果' : '加载巡检记录…'].filter(Boolean).join(' · ')}</p>
    {data && <div className="model-market-grid">{['GRSAI', 'MAIzi'].map((provider) => (
      <section className="model-market-provider" key={provider}>
        <h3>{provider}</h3>
        {modelCategories.map(([category, label]) => {
          const models = data.models.filter((item) => item.provider === provider && item.category === category)
          return <div className="model-market-category" key={category}>
            <h4>{label}</h4>
            {models.length ? <ul>{models.map(({ model, label: name }) => {
              const result = report?.results.find((item) => item.model === model && item.provider === provider)
              return <li key={model}>
                <span>{name || model}{name && name !== model && <small>{model}</small>}</span>
                <span className={`model-market-status ${result?.status || ''}`}>{modelStatuses[result?.status] || '待检测'}</span>
              </li>
            })}</ul> : <p>当前无接入模型</p>}
          </div>
        })}
      </section>
    ))}</div>}
  </section>
}

export default function AdminStudio() {
  const [section, setSection] = useState('accounts')
  const [overview, setOverview] = useState(null)
  const [selectedImage, setSelectedImage] = useState(null)
  const [expandedUsers, setExpandedUsers] = useState(() => new Set())
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true); setError('')
    try { setOverview(await getAdminOverview()) } catch (requestError) { setError(userError(requestError.message) || '后台数据加载失败') }
    finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [])

  const imagesByUser = useMemo(() => {
    const grouped = new Map()
    for (const image of overview?.images || []) {
      const list = grouped.get(image.userId) || []
      list.push(image)
      grouped.set(image.userId, list)
    }
    return grouped
  }, [overview])

  const users = overview?.users || []
  const metrics = overview?.metrics || {}
  const number = (value) => value == null ? '—' : new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(value)
  const percent = (value) => value == null ? '—' : `${value.toFixed(2)}%`
  const metricGroups = [
    { title: '用户活跃', metrics: [
      ['今日活跃', number(metrics.dailyActive)], ['本月活跃', number(metrics.monthlyActive)],
      ['累计活跃', number(metrics.totalActive)], ['近 7 天日均', number(metrics.weeklyAverage)],
    ], note: '生成过图片的用户计为活跃，按北京时间统计。' },
    { title: '账号注册', metrics: [
      ['注册用户', number(metrics.registeredUsers ?? users.length)], ['白名单人数', number(metrics.whitelistCount)],
      ['白名单注册率', percent(metrics.registrationRate)],
    ] },
    { title: '图片生成', metrics: [
      ['累计生图', number(metrics.totalImages)], ['注册用户使用率', percent(metrics.usageRate)],
    ], note: '使用率为活跃用户占注册用户的比例。' },
  ]

  return <section className="workspace admin-workspace">
    <div className="admin-page">
      <header className="admin-heading"><div><span>ADMINISTRATION</span><h1>后台管理</h1></div></header>
      <nav className="admin-sections" aria-label="后台管理功能">
        <button type="button" aria-pressed={section === 'accounts'} onClick={() => setSection('accounts')}>账号概览</button>
        <button type="button" aria-pressed={section === 'models'} onClick={() => setSection('models')}>模型广场</button>
        <button type="button" aria-pressed={section === 'cloud-cards'} onClick={() => setSection('cloud-cards')}>卡密管理</button>
      </nav>
      {section === 'accounts' && <div className="admin-account-actions"><button type="button" onClick={() => void refresh()} disabled={loading}>{loading ? '加载中…' : '刷新数据'}</button></div>}
      {section === 'models' ? <ModelMarket/> : section === 'cloud-cards' ? <CloudCardAdmin/> : error ? <div className="admin-error" role="alert">{error}</div> : loading && !overview ? <div className="admin-loading"><i/><span>正在加载后台数据…</span></div> : <>
        <div className="admin-metrics">
          {metricGroups.map(({ title, metrics, note }) => <section className="admin-metrics-group" key={title}>
            <h2>{title}</h2>
            <dl>{metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {note && <p>{note}</p>}
          </section>)}
        </div>
        <h2 className="admin-users-heading">账号身份</h2>
        <div className="admin-identity-list glass-strong">
          <table><thead><tr><th scope="col">邮箱</th><th scope="col">身份</th><th scope="col">账号类型</th></tr></thead>
            <tbody>{overview.accountIdentities?.map(({ email, identity, test, enabled }) => <tr key={email}><td>{email}</td><td>{ACCOUNT_IDENTITY_LABELS[identity]}</td><td>{test ? (enabled ? '测试账号' : '测试环境专用') : '白名单'}</td></tr>)}</tbody>
          </table>
        </div>
        <h2 className="admin-users-heading">用户与生成记录 <span>{users.length} 位用户</span></h2>
        <section className="admin-user-list">{users.map((user) => {
          const images = imagesByUser.get(user.id) || []
          const expanded = expandedUsers.has(user.id)
          return <article className="admin-user-card glass-strong" key={user.id}>
            <header><div><button className="admin-user-toggle" type="button" aria-expanded={expanded} aria-controls={`admin-images-${user.id}`} onClick={() => setExpandedUsers((current) => { const next = new Set(current); if (next.has(user.id)) next.delete(user.id); else next.add(user.id); return next })}><b>{user.email}</b><span aria-hidden="true">{expanded ? '⌄' : '›'}</span></button><small>注册于 {displayTime(user.createdAt)}</small></div><span><small>剩余积分</small><strong>{user.credits ?? 0}</strong></span></header>
            <div id={`admin-images-${user.id}`} hidden={!expanded}>{expanded && (images.length ? <div className="admin-image-grid">{images.map((image) => <button type="button" key={image.id} onClick={() => setSelectedImage(image)} title="查看图片详细信息"><img src={image.thumbnailUrl || image.url} alt="生成图片" loading="lazy"/></button>)}</div> : <div className="admin-images-empty">该账户暂未生成图片</div>)}</div>
          </article>
        })}</section>
      </>}
    </div>
    <ImageDetails item={selectedImage} onClose={() => setSelectedImage(null)}/>
  </section>
}
