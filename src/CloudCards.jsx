import { useEffect, useRef, useState } from 'react'
import { getCloudCards, importCloudCards, previewCloudCard, redeemCloudCard } from './api.js'
import './cloudCards.css'

export function CloudCardRedemption({ onClose, onUserUpdate }) {
  const dialog = useRef(null)
  const [code, setCode] = useState('')
  const [preview, setPreview] = useState(null)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [complete, setComplete] = useState(false)
  useEffect(() => { dialog.current.showModal() }, [])

  async function submit(event) {
    event.preventDefault()
    if (pending || complete) return
    setPending(true)
    setMessage('')
    try {
      if (!preview) setPreview(await previewCloudCard(code))
      else {
        const result = await redeemCloudCard(code, preview.credits)
        onUserUpdate(result.user)
        setComplete(true)
        setMessage(`兑换成功，已到账 ${result.credits} D-Gen 积分。`)
      }
    } catch (error) {
      setPreview(null)
      setMessage(error.message)
    } finally {
      setPending(false)
    }
  }

  return <dialog ref={dialog} className="cloud-card-dialog" aria-labelledby="cloud-card-title" onCancel={(event) => { event.preventDefault(); if (!pending) onClose() }}>
    <h2 id="cloud-card-title">云朵卡密兑换</h2>
    <form className="cloud-card-form" onSubmit={submit}>
      <div className="cloud-card-body">
        <label>充值卡卡密
          <input value={code} placeholder="输入充值卡卡密" autoComplete="off" spellCheck={false} maxLength={128} disabled={pending || complete} onChange={(event) => { setCode(event.target.value); setPreview(null); setMessage('') }}/>
        </label>
        {preview && <strong className="cloud-card-preview">{preview.cloudPoints} 云朵积分 = {preview.credits} D-Gen 积分</strong>}
        {message && <p className={complete ? 'cloud-card-success' : 'cloud-card-error'} role="status">{message}</p>}
        <div className="cloud-card-note">
          <p>兑换后不可撤销，也不能退回云朵积分。</p>
          <p>到账的 D-Gen 积分永久有效。</p>
        </div>
      </div>
      <footer className="cloud-card-footer">
        <p className="cloud-card-contact">如需购买积分请联系<wbr/><span>zhangwj159。</span></p>
        <div className="cloud-card-actions">
          <button type="button" disabled={pending} onClick={onClose}>{complete ? '完成' : '关闭'}</button>
          {!complete && <button type="submit" disabled={pending || !code.trim()}>{pending ? '处理中…' : preview ? '确认兑换' : '查询卡密'}</button>}
        </div>
      </footer>
    </form>
  </dialog>
}

export function CloudCardAdmin() {
  const [cards, setCards] = useState([])
  const [input, setInput] = useState('')
  const [generated, setGenerated] = useState([])
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function refresh() { setCards((await getCloudCards()).cards) }
  useEffect(() => { refresh().catch((err) => setError(err.message)) }, [])
  async function run(payload) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (payload) {
        const result = await importCloudCards(payload)
        if (result.generated) setGenerated(result.generated)
        else setInput('')
        setNotice(`已保存 ${result.count} 张卡密，可以查询兑换。`)
      }
      await refresh()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  function importRows(event) {
    event.preventDefault()
    const rows = input.trim().split(/\r?\n/).map((line) => line.trim().split(/[,，\t]/))
    if (rows[0]?.[0] === '卡密') rows.shift()
    setNotice('')
    if (!rows.length || rows.some(([code, points, ...extra]) => !code?.trim() || !points?.trim() || extra.length)) {
      setError('导入未完成：每行须填写卡密和云朵面额，以逗号或制表符分隔。')
      return
    }
    void run({ cards: rows.map(([code, points]) => ({ code, cloudPoints: Number(points) })) })
  }

  return <section className="cloud-card-admin">
    <h2>卡密管理</h2>
    <form className="cloud-card-form" onSubmit={importRows}>
      <label>批量导入卡密<textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="每行填写卡密,云朵面额"/></label>
      <div className="cloud-card-actions">
        <button disabled={busy || !input.trim()} type="submit">导入</button>
        <button disabled={busy} type="button" onClick={() => void run({ generateDemo: true })}>生成 20 张测试卡</button>
        <button disabled={busy} type="button" onClick={() => void run()}>刷新状态</button>
      </div>
    </form>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {generated.length > 0 && <div className="cloud-card-form">
      <label>测试卡表（每张 50 云朵积分，完整卡密仅此次显示）
        <textarea readOnly rows={8} value={['卡密,云朵积分', ...generated.map((item) => `${item.code},${item.cloudPoints}`)].join('\n')}/>
      </label>
      <div className="cloud-card-actions">
        <select aria-label="选择要复制的测试卡" id="cloud-card-copy-choice">
          {generated.map(({ code }, index) => <option key={code} value={code}>第 {index + 1} 张 · 尾号 {code.slice(-6)}</option>)}
        </select>
        <button type="button" onClick={async (event) => {
          const select = event.currentTarget.previousElementSibling
          try { await navigator.clipboard.writeText(select.value); setNotice('已复制单张卡密。') }
          catch { setError('无法访问剪贴板，请从测试卡表手动复制卡密。') }
        }}>复制卡密</button>
      </div>
    </div>}
    <div className="cloud-card-table"><table>
      <thead><tr><th>卡密后六位</th><th>云朵面额</th><th>状态</th><th>到账积分</th><th>兑换账号</th><th>兑换时间</th></tr></thead>
      <tbody>{cards.map((card) => <tr key={card.id}><td>{card.suffix}</td><td>{card.cloudPoints}</td><td>{card.redeemedAt ? '已兑换' : '未兑换'}</td><td>{card.credited ?? '—'}</td><td>{card.account || '—'}</td><td>{card.redeemedAt ? new Date(card.redeemedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '—'}</td></tr>)}</tbody>
    </table>{!cards.length && <p>暂无卡密</p>}</div>
  </section>
}
