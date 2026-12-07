import { Icon } from './icons.jsx'
import { useEffect, useRef, useState } from 'react'
import { exportCloudCards, getCloudCardCode, getCloudCards, importCloudCards, previewCloudCard, redeemCloudCard } from './api.js'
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
        {complete ? <div className="cloud-card-result" role="status">
          <strong>{message}</strong>
          <p>到账积分永久有效。</p>
        </div> : <>
        <label>充值卡卡密
          <input value={code} placeholder="输入充值卡卡密" autoComplete="off" spellCheck={false} maxLength={128} disabled={pending || complete} onChange={(event) => { setCode(event.target.value); setPreview(null); setMessage('') }}/>
        </label>
        {preview && <strong className="cloud-card-preview">{preview.cloudPoints} 云朵积分 = {preview.credits} D-Gen 积分</strong>}
        {message && <p className="cloud-card-error" role="status">{message}</p>}
        <div className="cloud-card-note">
          <p>兑换后不可撤销，也不能退回云朵积分。</p>
          <p>到账的 D-Gen 积分永久有效。</p>
        </div>
        </>}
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
  const [exporting, setExporting] = useState(false)
  const [unusedOnly, setUnusedOnly] = useState(false)
  const [copiedCard, setCopiedCard] = useState(null)
  const copyTimer = useRef(null)
  useEffect(() => () => clearTimeout(copyTimer.current), [])
  const visibleCards = unusedOnly ? cards.filter((card) => !card.redeemedAt) : cards
  const input = useRef(null)
  const [spreadsheet, setSpreadsheet] = useState(null)
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function refresh() { setCards((await getCloudCards()).cards.sort((a, b) => (b.redeemedAt || '').localeCompare(a.redeemedAt || ''))) }
  useEffect(() => { refresh().catch((err) => setError(err.message)) }, [])
  async function run(payload) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (payload) {
        const result = await importCloudCards(payload)
        setSpreadsheet(null)
        if (input.current) input.current.value = ''
        setNotice(`${result.replaced ? '已清空旧卡并保存' : '已保存'} ${result.count} 张卡密，可以查询兑换。`)
      }
      await refresh()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function downloadSpreadsheet() {
    if (exporting) return
    setExporting(true)
    setError('')
    try {
      const [XLSX, { cards: records }] = await Promise.all([import('xlsx'), exportCloudCards()])
      const time = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
      })
      const sheet = XLSX.utils.aoa_to_sheet([
        ['卡密', '云朵积分', '兑换状态', '到账积分', '兑换账号', '兑换时间（北京时间）'],
        ...records.map((card) => [
          card.code, card.cloudPoints, card.redeemedAt ? '已兑换' : '未兑换',
          card.credited ?? '', card.account || '', card.redeemedAt ? time.format(new Date(card.redeemedAt)) : '',
        ]),
      ])
      sheet['!cols'] = [42, 12, 12, 12, 32, 25].map((wch) => ({ wch }))
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, sheet, '卡密兑换记录')
      XLSX.writeFile(workbook, '云朵卡密兑换记录.xlsx')
    } catch (err) {
      setError(err.message || '导出失败，请稍后重试。')
    } finally {
      setExporting(false)
    }
  }

  async function readSpreadsheet(file) {
    if (busy || reading) return
    setSpreadsheet(null)
    setNotice('')
    setError('')
    if (!file) return
    setReading(true)
    try {
      if (file.size > 5 * 1024 * 1024 || !/\.(xlsx|xls|csv)$/i.test(file.name)) {
        throw new Error('请选择不超过 5 MB 的 Excel 或 CSV 表格。')
      }
      const XLSX = await import('xlsx')
      const workbook = XLSX.read(await file.arrayBuffer(), { raw: true, sheetRows: 1002 })
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1, defval: '', blankrows: false })
      const [header, ...body] = rows
      const headings = (header || []).map((value) => String(value).trim())
      const codeIndex = headings.indexOf('卡密')
      const pointsIndex = headings.findIndex((value) => ['云朵积分', '云朵面额'].includes(value))
      if (codeIndex < 0 || pointsIndex < 0) throw new Error('第一张工作表须有「卡密」和「云朵积分」两列。')
      if (!body.length || body.length > 1000) throw new Error('每批须有 1 至 1000 张卡。')
      const seen = new Set()
      const imported = body.map((row, index) => {
        const code = String(row[codeIndex] ?? '').trim().toUpperCase()
        const cloudPoints = Number(row[pointsIndex])
        if (!/^[A-Z0-9_-]{8,128}$/.test(code) || !Number.isSafeInteger(cloudPoints) || cloudPoints < 1 || cloudPoints > 1000000) {
          throw new Error(`第 ${index + 2} 行的卡密或云朵面额有误。`)
        }
        if (seen.has(code)) throw new Error(`第 ${index + 2} 行的卡密重复。`)
        seen.add(code)
        return { code, cloudPoints }
      })
      setSpreadsheet({ name: file.name, cards: imported })
    } catch (err) {
      setError(err.message || '无法读取表格。')
      if (input.current) input.current.value = ''
    } finally { setReading(false) }
  }
  function importRows(event) {
    event.preventDefault()
    if (!spreadsheet || busy || reading) return
    const replace = event.nativeEvent.submitter?.value === 'replace'
    if (replace && !window.confirm(`清空全部旧卡密并导入 ${spreadsheet.cards.length} 张新卡？旧卡将不能再兑换，已到账的积分保留。`)) return
    void run({ replace, cards: spreadsheet.cards })
  }

  return <section className="cloud-card-admin">
    <form
      className={`cloud-card-import-bar${dragging ? ' is-dragging' : ''}`}
      onSubmit={importRows}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = busy || reading ? 'none' : 'copy'
        setDragging(!busy && !reading)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setDragging(false)
        if (busy || reading) return
        if (event.dataTransfer.files.length !== 1) {
          setError('请一次拖入一份表格。')
          return
        }
        if (input.current) input.current.value = ''
        void readSpreadsheet(event.dataTransfer.files[0])
      }}
    >
      <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(event) => void readSpreadsheet(event.target.files?.[0])}/>
      <div className="cloud-card-actions">
        <button className="cloud-card-pick" type="button" disabled={busy || reading} onClick={() => input.current?.click()}>{spreadsheet ? '更换表格' : '选择卡密表格'}</button>
        <span className="cloud-card-file" role="status">{reading ? '正在读取…' : spreadsheet ? `${spreadsheet.name} · ${spreadsheet.cards.length} 张卡` : '可拖入 Excel 或 CSV'}</span>
      </div>
      <div className="cloud-card-actions">
        <button disabled={busy || reading || !spreadsheet} type="submit">导入</button>
        <button disabled={busy || reading || !spreadsheet} type="submit" value="replace">清空旧卡并导入</button>
      </div>
    </form>
    <header className="cloud-card-list-heading">
      <strong>卡密列表 <small>{visibleCards.length} 张</small></strong>
      <div className="cloud-card-actions">
        <label><input type="checkbox" checked={unusedOnly} onChange={(event) => setUnusedOnly(event.target.checked)}/> 未使用</label>
        <button disabled={busy || reading} type="button" onClick={() => void run()}>刷新</button>
        <button disabled={busy || reading || exporting} type="button" onClick={() => void downloadSpreadsheet()}>{exporting ? '导出中…' : '导出 Excel'}</button>
      </div>
    </header>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="cloud-card-table" role="region" aria-label="卡密列表" tabIndex={0}><table>
      <thead><tr><th>卡密</th><th>状态</th><th>到账积分</th><th>兑换账号</th><th>兑换时间</th></tr></thead>
      <tbody>{visibleCards.map((card, index) => <tr key={card.id} className={!card.redeemedAt && visibleCards[index - 1]?.redeemedAt ? 'cloud-card-status-boundary' : undefined}><td><span className="cloud-card-identifier"><code>{card.masked || '***' + card.suffix.slice(-4)}</code>{!card.redeemedAt && card.canCopy && <button type="button" aria-label="复制完整卡密" title="复制完整卡密" onClick={async () => {
        setError('')
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'text/plain': getCloudCardCode(card.id).then(({ code }) => new Blob([code], { type: 'text/plain' })) })])
          clearTimeout(copyTimer.current)
          setCopiedCard(card.id)
          copyTimer.current = setTimeout(() => setCopiedCard(null), 1800)
        } catch { setError('复制失败，请检查剪贴板权限后重试。') }
      }}><Icon name="copy" size={15}/></button>}{!card.redeemedAt && copiedCard === card.id && <span className="cloud-card-copied" role="status">已复制</span>}</span></td><td><span className={`cloud-card-state${card.redeemedAt ? ' is-redeemed' : ' is-unused'}`}>{card.redeemedAt ? '已兑换' : '未兑换'}</span></td><td>{card.credited ?? '—'}</td><td>{card.account || '—'}</td><td>{card.redeemedAt ? new Date(card.redeemedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '—'}</td></tr>)}
        {!visibleCards.length && <tr><td colSpan={5} className="cloud-card-empty">{unusedOnly ? '暂无未使用卡密' : '暂无卡密'}</td></tr>}
      </tbody>
    </table></div>
  </section>
}
