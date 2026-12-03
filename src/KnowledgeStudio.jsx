import { readWorkspaceStorage, writeWorkspaceStorage, removeWorkspaceStorage } from './workspaceStorage.js'
import { userError } from './userErrors.js'
import { KNOWLEDGE_MAX_FILE_BYTES, KNOWLEDGE_FILE_EXTENSIONS, KNOWLEDGE_FILE_FORMATS } from '../shared/knowledgeUpload.js'
import { useEffect, useRef, useState } from 'react'
import { knowledgeDownload, knowledgeKey, knowledgeRequest, readKnowledgeSearch, startKnowledgeSearch } from './knowledgeApi.js'
import { Icon } from './icons.jsx'
import './knowledge.css'
import KnowledgeVision from './KnowledgeVision.jsx'
import KnowledgeProgress from './KnowledgeProgress.jsx'
import KnowledgeMaterials from './KnowledgeMaterials.jsx'
import { MATERIAL_ASSETS } from '../shared/materialCatalog.js'
const BASE_KINDS = { document: '品牌资料', rule: '强制规则', logo: 'Logo', palette: '色板', original: '原始素材', style: '风格参考' }
const STATUS = { queued: '等待处理', processing: '解析 / 向量化中', ready: '待发布', failed: '处理失败' }
const empty = { title: '', content: '', category: '', keywords: '', kind: 'document', ipType: '' }
const MARKETING_SPACE_ID = 'marketing-activities'
function initial(spaceName) { try { return JSON.parse(readWorkspaceStorage(knowledgeKey(spaceName ? `workspace:${spaceName}` : 'workspace'))) || {} } catch { return {} } }
function readCache(name) { try { const entry = JSON.parse(readWorkspaceStorage(knowledgeKey(`cache:${name}`))); return entry?.data ?? null } catch { return null } }
function writeCache(name, data) { try { writeWorkspaceStorage(knowledgeKey(`cache:${name}`), JSON.stringify({ data })) } catch { /* Storage limits must not interrupt server updates. */ } }
const imageVersion = (v) => ['.png', '.jpg', '.jpeg', '.webp'].includes(v?.ext)
function AssetImage({ documentId, version, onError }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let live = true, current; const controller = new AbortController(); knowledgeDownload(`/documents/${documentId}/files/${version.id}`, version.originalName, true, { signal: controller.signal }).then((value) => { current = value; if (live) setUrl(value); else URL.revokeObjectURL(value) }).catch((e) => { if (live) onError(userError(e.message)) }); return () => { live = false; controller.abort(); if (current) URL.revokeObjectURL(current) } }, [documentId, version.id, version.originalName, onError])
  return url ? <img className="kb-asset-preview" src={url} alt={version.title}/> : <p>正在读取图片…</p>
}
function KnowledgeDropZone({ busy, onUpload, onChoose, spaceName = '' }) {
  const [dragging, setDragging] = useState(false)
  const depth = useRef(0)
  const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes('Files')
  return <div className={`kb-empty kb-dropzone${dragging ? ' is-dragging' : ''}${busy ? ' is-busy' : ''}`} role="button" tabIndex={busy ? -1 : 0} aria-label={spaceName ? '点击或拖入文件上传营销活动资料' : '点击或拖入文件上传品牌资料'} aria-disabled={busy} onClick={() => { if (!busy) onChoose() }} onKeyDown={(event) => { if (!busy && ['Enter', ' '].includes(event.key)) { event.preventDefault(); onChoose() } }} onDragEnter={(event) => { if (!hasFiles(event)) return; event.preventDefault(); depth.current++; if (!busy) setDragging(true) }} onDragOver={(event) => { if (hasFiles(event)) { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy' } }} onDragLeave={(event) => { if (!hasFiles(event)) return; event.preventDefault(); depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false) }} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); depth.current = 0; setDragging(false); if (!busy && event.dataTransfer.files.length) void onUpload(Array.from(event.dataTransfer.files)) }}>
    <Icon name="upload" size={38}/><h2>{busy ? '正在上传文件…' : dragging ? `松开以上传到${spaceName || '当前品牌'}` : `拖入文件，添加${spaceName ? '营销活动' : '品牌'}资料`}</h2><p>也可以点击此处选择文件，或直接新建文字。</p><small>支持 PDF、PPTX（100 页内）、DOCX、TXT、Markdown 与图片，单个文件 ≤ 100MB。上传后自动提取文字并识别整份图文，后台持续处理；完成后核对发布。图文识别会使用平台已配置的 AI 服务。</small>
  </div>
}
export default function KnowledgeStudio({ user, onLogin, spaceName = '', spaceId = '' }) {
  const KINDS = spaceName ? { ...BASE_KINDS, document: '活动资料' } : BASE_KINDS
  const [saved] = useState(() => initial(spaceName))
  const [linkMaterials, setLinkMaterials] = useState(false)
  const initialMaterial = useRef(new URLSearchParams(window.location.search).get('material'))
  const [bootstrap, setBootstrap] = useState(() => readCache('bootstrap')), [brandId, setBrandId] = useState(() => saved.brandId || (spaceId && readCache('bootstrap')?.brands.some((b) => b.id === spaceId) ? spaceId : '')), [tab, setTab] = useState(saved.tab || 'documents')
  const [listing, setListing] = useState(null), [selected, setSelected] = useState(null), [versionId, setVersionId] = useState(saved.versionId || '')
  const [draft, setDraft] = useState(saved.draft || null), [draftDoc, setDraftDoc] = useState(saved.draftDoc || null), [query, setQuery] = useState(saved.query || ''), [mode, setMode] = useState(saved.mode || 'hybrid'), [results, setResults] = useState(saved.results || null)
  const [traces, setTraces] = useState([]), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(() => !readCache('bootstrap'))
  const [searchBusy, setSearchBusy] = useState(false)
  const [deleteBrand, setDeleteBrand] = useState(null)
  const [brandName, setBrandName] = useState(''), [filter, setFilter] = useState('all'), [confirmAction, setConfirmAction] = useState(null)
  const uploadRef = useRef(null), currentBrand = useRef(brandId)
  const listingCache = useRef(new Map())
  const listingRevision = useRef(0)
  const visibleListing = listing?.brandId === brandId ? listing : listingCache.current.get(brandId) || readCache(`listing:${brandId}`)
  const documents = visibleListing?.documents || [], jobs = visibleListing?.jobs || []
  const documentsLoading = !visibleListing
  currentBrand.current = brandId
  const brand = bootstrap?.brands.find((b) => b.id === brandId), canEdit = brand?.permission >= 2, canPublish = brand?.permission >= 3
  const version = selected?.versions.find((v) => v.id === versionId) || selected?.versions.at(-1)
  useEffect(() => {
    const restore = () => { const cached = readKnowledgeSearch(); if (!cached || cached.request.brandId !== brandId) { setSearchBusy(false); return }; setSearchBusy(cached.status === 'running'); if (cached.result) setResults(cached.result); if (cached.error) setError(cached.error) }
    window.addEventListener('dgen-knowledge-search', restore)
    const cached = readKnowledgeSearch()
    if (cached?.status === 'running' && cached.request.brandId === brandId) startKnowledgeSearch(cached.request, true)
    restore()
    return () => window.removeEventListener('dgen-knowledge-search', restore)
  }, [brandId])
  useEffect(() => {
    if (!bootstrap || !initialMaterial.current) return
    const asset = MATERIAL_ASSETS.find((a) => a.id === initialMaterial.current)
    const target = asset?.brand ? bootstrap.brands.find((b) => b.name === asset.brand && b.permission >= 2) : null
    if (asset?.type === 'logo' && !target) {
      setLinkMaterials(false)
      setError('当前账号没有该品牌知识库的维护权限，无法关联此Logo。')
      return
    }
    if (target) setBrandId(target.id)
    setSelected(null)
    setTab('documents'); setLinkMaterials(true)
  }, [bootstrap])
  // An explicit material-link entry takes priority over previously opened documents.
  const linkedDocument = useRef(initialMaterial.current ? null : new URLSearchParams(window.location.search).get('document') || saved.selectedDocumentId)
  const [restoringDocument, setRestoringDocument] = useState(Boolean(linkedDocument.current))
  useEffect(() => {
    if (!bootstrap || !linkedDocument.current) return
    let live = true
    const documentId = linkedDocument.current
    const controller = new AbortController()
    knowledgeRequest(`/documents/${documentId}`, undefined, 'GET', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) }).then((d) => {
      if (!live) return
      if (!bootstrap.brands.some((b) => b.id === d.document.brandId && (!spaceId || b.id === spaceId))) return
      const params = new URLSearchParams(window.location.search)
      const preferred = params.get('version') || (saved.selectedDocumentId === documentId ? saved.versionId : '')
      const targetVersion = d.versions.some((v) => v.id === preferred) ? preferred : d.permission >= 2 ? d.document.latestVersionId : d.document.publishedVersionId
      setBrandId(d.document.brandId); setTab('documents'); setSelected(d); setVersionId(targetVersion)
    }).catch((e) => { if (live) setError(userError(e.message)) }).finally(() => { if (live) { linkedDocument.current = null; setRestoringDocument(false) } })
    return () => { live = false; controller.abort() }
  }, [bootstrap, saved.selectedDocumentId, saved.versionId, spaceId])
  const selectedId = selected?.document.id
  const selectedProcessing = Boolean(selected && (selected.versions.some((v) => ['queued', 'processing'].includes(v.status)) || selected.analyses?.some((a) => ['queued', 'running'].includes(a.status))))
  useEffect(() => {
    if (!selectedId || !selectedProcessing) return
    let live = true
    let timer
    const controller = new AbortController()
    const load = async () => {
      try { const d = await knowledgeRequest(`/documents/${selectedId}`, undefined, 'GET', { signal: controller.signal }); if (live) setSelected(d) } catch { /* The list retains the server task status. */ }
      finally { if (live) timer = setTimeout(load, 2500) }
    }
    timer = setTimeout(load, 2500)
    return () => { live = false; controller.abort(); clearTimeout(timer) }
  }, [selectedId, selectedProcessing])
  async function loadBootstrap(signal) { const d = await knowledgeRequest('/bootstrap', undefined, 'GET', { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) }); if (signal?.aborted) return; writeCache('bootstrap', d); setBootstrap(d); setBrandId((value) => { if (spaceId) return d.brands.some((b) => b.id === spaceId) ? spaceId : ''; const linked = new URLSearchParams(window.location.search).get('brand'); return d.brands.some((b) => b.id === linked) ? linked : d.brands.some((b) => b.id === value) ? value : d.brands[0]?.id || '' }) }
  useEffect(() => { if (!user) return; const controller = new AbortController(); loadBootstrap(controller.signal).catch((e) => { if (!controller.signal.aborted) setError(e.name === 'TimeoutError' ? '品牌空间加载超时，请重试。' : e.message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) }); return () => controller.abort() }, [user])
  useEffect(() => {
    if (restoringDocument) return
    writeWorkspaceStorage(knowledgeKey(spaceName ? `workspace:${spaceName}` : 'workspace'), JSON.stringify({ brandId, tab, draft, draftDoc, query, mode, results, selectedDocumentId: selected?.document.id || '', versionId }))
  }, [brandId, tab, draft, draftDoc, query, mode, results, selected, versionId, restoringDocument, spaceName])
  useEffect(() => {
    if (!bootstrap || restoringDocument || !brandId) return
    const url = new URL(window.location.href)
    url.searchParams.set('module', spaceName ? 'marketing-activities' : 'brand-knowledge'); url.searchParams.set('brand', brandId)
    if (selected) { url.searchParams.set('document', selected.document.id); url.searchParams.set('version', versionId || selected.document.latestVersionId) }
    else { url.searchParams.delete('document'); url.searchParams.delete('version') }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [bootstrap, brandId, selected, versionId, restoringDocument, spaceName])
  useEffect(() => {
    if (!brandId || !user) return
    let live = true
    let timer
    const controller = new AbortController()
    const load = async () => {
      const revision = listingRevision.current
      try {
        const data = await knowledgeRequest(`/documents?brandId=${brandId}`, undefined, 'GET', { signal: controller.signal })
        if (live && currentBrand.current === brandId && revision === listingRevision.current) {
          const next = { brandId, documents: data.documents, jobs: data.jobs }
          writeCache(`listing:${brandId}`, next); listingCache.current.set(brandId, next); setListing(next)
        }
      } catch (e) { if (live && currentBrand.current === brandId) setError(userError(e.message)) }
      finally { if (live) timer = setTimeout(load, 3000) }
    }
    void load()
    return () => { live = false; controller.abort(); clearTimeout(timer) }
  }, [brandId, user])
  useEffect(() => { if (!brandId || tab !== 'traces') return; let live = true; knowledgeRequest(`/traces?brandId=${brandId}`).then((d) => { if (live && currentBrand.current === brandId) setTraces(d.traces) }).catch((e) => { if (live && currentBrand.current === brandId) setError(userError(e.message)) }); return () => { live = false } }, [brandId, tab])
  async function refresh() {
    const b = currentBrand.current
    if (!b) return
    const revision = listingRevision.current
    const d = await knowledgeRequest(`/documents?brandId=${b}`)
    if (b !== currentBrand.current || revision !== listingRevision.current) return
    const next = { brandId: b, documents: d.documents, jobs: d.jobs }
    writeCache(`listing:${b}`, next)
    listingCache.current.set(b, next)
    setListing(next)
  }
  function invalidateDeletedDocument(document) {
    listingRevision.current++
    const b = document.brandId
    listingCache.current.delete(b)
    setListing((current) => current?.brandId === b ? null : current)
    try {
      removeWorkspaceStorage(knowledgeKey(`cache:listing:${b}`))
      if (readKnowledgeSearch()?.request.brandId === b) removeWorkspaceStorage(knowledgeKey('search'))
    } catch { /* The in-memory listing still reloads from the server. */ }
    if (currentBrand.current === b) {
      setResults(null)
      setSearchBusy(false)
    }
    if (draftDoc?.id === document.id) {
      setDraft(null)
      setDraftDoc(null)
    }
  }
  async function act(fn, message) { setError(''); setNotice(''); setBusy(true); try { await fn(); if (message) setNotice(message); await refresh() } catch (e) { setError(userError(e.message)) } finally { setBusy(false) } }
  async function open(doc) { const b = brandId; await act(async () => { const d = await knowledgeRequest(`/documents/${doc.id}`); if (currentBrand.current !== b || d.document.brandId !== b) return; setSelected(d); setVersionId(d.document.latestVersionId) }) }
  function edit() { setDraft({ ...empty, ...version, chunks: version.chunks.length ? version.chunks.map((c) => ({ ...c })) : undefined }); setDraftDoc({ id: selected.document.id, baseVersionId: selected.document.latestVersionId, brandId }); setSelected(null) }
  async function save(e) {
    e.preventDefault()
    await act(async () => { const payload = { ...draft, brandId: draftDoc?.brandId || draft.brandId || brandId, baseVersionId: draftDoc?.baseVersionId }; const d = await knowledgeRequest(draftDoc ? `/documents/${draftDoc.id}/versions` : '/documents', payload); setDraft(null); setDraftDoc(null); setSelected(d); setVersionId(d.document.latestVersionId) }, '已保存。后台将继续处理，离开页面不会中断。')
  }
  async function upload(files) {
    const batch = Array.from(files); if (!batch.length || busy) return
    const invalid = batch.find((file) => !KNOWLEDGE_FILE_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext)))
    if (invalid) { setError(`${invalid.name}：不支持此格式，请上传 ${KNOWLEDGE_FILE_FORMATS}`); return }
    const oversized = batch.find((file) => file.size > KNOWLEDGE_MAX_FILE_BYTES)
    if (oversized) { setError(`${oversized.name}：单个文件最多 100MB`); return }
    const b = brandId
    await act(async () => {
      for (const file of batch) {
        const base64 = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = () => reject(new Error('文件读取失败')); reader.readAsDataURL(file) })
        await knowledgeRequest('/documents', { brandId: b, title: file.name.replace(/\.[^.]+$/, ''), kind: /^image\//.test(file.type) ? 'original' : 'document', file: { name: file.name, base64 } })
      }
    }, `已上传 ${batch.length} 个文件，正在后台解析和向量化。含图片的文档可打开详情，使用 Gemini 3.1 Pro 图文解析后确认发布。`)
  }

  function updateChunk(index, patch) { setDraft((d) => ({ ...d, chunks: d.chunks.map((c, i) => i === index ? { ...c, ...patch } : c) })) }
  if (!user) return <section className="kb-page"><div className="kb-empty"><Icon name="lock" size={36}/><h1>{spaceName || '品牌规范'}</h1><p>登录后查阅和维护已授权资料，只有已发布内容参与检索。</p><button className="kb-primary" onClick={onLogin}>登录知识库</button></div></section>
  return <section className={spaceId ? "kb-page kb-single-space" : "kb-page"}>
    <header className="kb-heading"><div><h1>{spaceName || '品牌知识库'}</h1></div>{canEdit && <div className="kb-actions">{!spaceId && <button disabled={busy} onClick={() => { setLinkMaterials(true); setSelected(null) }}><Icon name="library" size={16}/>关联素材库</button>}<button disabled={busy} onClick={() => uploadRef.current.click()}><Icon name="upload" size={16}/>上传文件</button><button className="kb-primary" onClick={() => { setDraft({ ...empty, brandId }); setDraftDoc(null); setSelected(null) }}><Icon name="plus" size={16}/>新建文字</button><input ref={uploadRef} type="file" multiple hidden accept={KNOWLEDGE_FILE_EXTENSIONS.join(',')} onChange={(e) => { void upload(e.target.files); e.target.value = '' }}/></div>}</header>
    {error && <div className="kb-alert" role="alert">{error}<button aria-label="关闭提示" onClick={() => setError('')}>×</button></div>}{notice && <div className="kb-notice" role="status">{notice}</div>}
    {loading || (bootstrap && restoringDocument) ? <div className="kb-empty">{restoringDocument ? '正在恢复资料与解析进度…' : '正在加载品牌空间…'}</div> : <div className="kb-layout">{!spaceId && <aside className="kb-brands"><h2>{spaceId ? '资料空间' : '品牌空间'}</h2>{bootstrap?.brands.filter((b) => spaceId ? b.id === spaceId : b.id !== MARKETING_SPACE_ID && b.name !== '营销知识库' && b.name !== '营销活动').map((b) => <button className={brandId === b.id ? 'active' : ''} title={b.name} aria-current={brandId === b.id ? 'true' : undefined} key={b.id} onClick={() => { currentBrand.current = b.id; setBrandId(b.id); setSelected(null); setVersionId(''); setResults(null); setTraces([]); setError(''); setNotice(''); setConfirmAction(null); setLinkMaterials(false) }}><Icon name="book" size={17}/><span>{b.name}</span></button>)}{bootstrap?.isAdmin && !spaceId && <form onSubmit={(e) => { e.preventDefault(); void act(async () => { await knowledgeRequest('/brands', { name: brandName, grants: {} }); setBrandName(''); await loadBootstrap() }) }}><label htmlFor="kb-brand-name">新增品牌</label><input id="kb-brand-name" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="品牌名称" maxLength={60} required/><button disabled={busy}>创建品牌</button></form>}<p>仅已发布资料参与检索和 AI 调用。原件与历史版本保留。</p></aside>}
    <div className="kb-main"><nav className="kb-tabs" aria-label="知识库视图">{[['documents', '资料'], ['search', '检索测试'], ['traces', '调用记录'], ...(bootstrap?.isAdmin ? [['access', '团队权限']] : [])].map(([key, name]) => <button className={tab === key ? 'active' : ''} key={key} onClick={() => { setTab(key); setSelected(null) }}>{name}</button>)}{bootstrap?.isAdmin && !spaceId && brand && <button className="kb-danger" disabled={busy} onClick={() => setDeleteBrand({ id: brand.id, name: brand.name })}>删除</button>}</nav>
    {deleteBrand && <div className="kb-confirm" role="alertdialog" aria-label="删除知识库"><p>确认删除「{deleteBrand.name}」知识库及其中全部资料？删除后将停止检索和调用。</p><button className="kb-danger" disabled={busy} onClick={() => act(async () => {
      const deletedId = deleteBrand.id
      await knowledgeRequest(`/brands/${deletedId}`, {}, 'DELETE')
      listingRevision.current++
      listingCache.current.delete(deletedId)
      removeWorkspaceStorage(knowledgeKey(`listing:${deletedId}`))
      currentBrand.current = ''
      setBrandId(''); setListing(null); setSelected(null); setVersionId('')
      setResults(null); setTraces([]); setDraft(null); setDraftDoc(null)
      setLinkMaterials(false); setTab('documents'); setDeleteBrand(null)
      await loadBootstrap()
    }, '知识库已删除')}>确认删除</button><button disabled={busy} onClick={() => setDeleteBrand(null)}>取消</button></div>}

    {!bootstrap && !loading && <div className="kb-empty"><p>品牌空间未能加载。</p><button onClick={() => { setError(''); setLoading(true); loadBootstrap().catch((e) => setError(e.name === 'TimeoutError' ? '品牌空间加载超时，请重试。' : e.message)).finally(() => setLoading(false)) }}>重新加载</button></div>}{bootstrap && !brandId && <div className="kb-empty"><h2>暂无可访问的品牌</h2><p>请管理员将你加入组，并为组授予品牌权限。</p></div>}
    {brand && canEdit && linkMaterials && <KnowledgeMaterials key={brand.id} brand={brand} canPublish={canPublish} initialAssetId={initialMaterial.current} onClose={() => { setLinkMaterials(false); initialMaterial.current = null }} onComplete={async (r, publish) => { setLinkMaterials(false); initialMaterial.current = null; setSelected(null); await refresh(); setNotice(`已关联 ${r.results.length} 项素材。${publish ? '后台完成处理后自动发布，切换页面不会中断。' : '已保存为草稿，核对后可发布。'}`) }}/>}
    {canEdit && draft && <form className="kb-editor" onSubmit={save}><header><h2>{draftDoc ? '编辑资料 · 保存为新版本' : '新建文字资料'}</h2><button type="button" onClick={() => { setDraft(null); setDraftDoc(null) }}>收起编辑</button></header><p className="kb-caption">草稿自动保存在当前浏览器，保存后后台处理；发布前不会影响现有资料。{draftDoc && draftDoc.brandId !== brandId ? '请切回原品牌后保存此草稿。' : ''}</p><div className="kb-fields"><label>标题<input value={draft.title} maxLength={160} required onChange={(e) => setDraft({ ...draft, title: e.target.value })}/></label><label>资料类型<select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>{draft.kind === 'original' && <label>IP类型<select value={draft.ipType || ''} onChange={(e) => setDraft({ ...draft, ipType: e.target.value })}><option value="">普通素材（非IP）</option><option value="cartoon">卡通IP</option><option value="real">真人IP</option></select></label>}<label>分类<input value={draft.category} maxLength={60} onChange={(e) => setDraft({ ...draft, category: e.target.value })}/></label><label>关键词<input value={draft.keywords} maxLength={300} onChange={(e) => setDraft({ ...draft, keywords: e.target.value })} placeholder="用逗号分隔"/></label></div><label>{draft.file ? '图片说明 / 补充说明' : '正文'}<textarea rows={7} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value, chunks: undefined })} placeholder="输入品牌资料；图片请描述用途、主体与使用限制"/></label>{draft.chunks && <div className="kb-chunks"><h3>解析分段</h3>{draft.chunks.map((c, i) => <div className="kb-chunk" key={i}><header><span>{i + 1} · {c.source}</span><label><input type="checkbox" checked={c.enabled !== false} onChange={(e) => updateChunk(i, { enabled: e.target.checked })}/>参与检索</label></header><textarea rows={4} maxLength={400} value={c.text} onChange={(e) => updateChunk(i, { text: e.target.value })}/><div className="kb-actions"><button type="button" onClick={() => { const mid = Math.floor(c.text.length / 2); if (mid < 1) return; setDraft({ ...draft, chunks: draft.chunks.flatMap((part, j) => j === i ? [{ ...part, text: part.text.slice(0, mid) }, { ...part, text: part.text.slice(mid) }] : [part]) }) }}>拆分</button>{i > 0 && <button type="button" onClick={() => setDraft({ ...draft, chunks: draft.chunks.filter((_, j) => j !== i).map((part, j) => j === i - 1 ? { ...part, text: `${part.text}\n${c.text}` } : part) })}>合并到上一段</button>}<button type="button" onClick={() => setDraft({ ...draft, chunks: draft.chunks.filter((_, j) => j !== i) })}>删除分段</button></div></div>)}</div>}<button className="kb-primary" disabled={busy || !canEdit || (draftDoc && draftDoc.brandId !== brandId)}>保存并处理</button></form>}
    {brandId && tab === 'documents' && !selected && <><div className="kb-list-heading"><div>{!spaceId && <h2>{brand?.name}</h2>}<p>{documentsLoading ? '正在加载资料…' : `${documents.length} 份资料`}</p></div><label>筛选类型<select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">全部类型</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>{documentsLoading && <div className="kb-empty" role="status" aria-live="polite">正在加载{brand?.name}资料…</div>}{!documentsLoading && !documents.length && (canEdit ? <KnowledgeDropZone spaceName={spaceName} busy={busy} onUpload={upload} onChoose={() => uploadRef.current?.click()}/> : <div className="kb-empty"><Icon name="library" size={38}/><h2>暂无已发布资料</h2><p>品牌发布资料后将在这里显示。</p></div>)}<div className="kb-documents">{documents.filter((d) => filter === 'all' || d.version?.kind === filter).map((d) => <button className="kb-doc-row" key={d.id} onClick={() => open(d)}><span className={`kb-kind ${d.version?.kind === 'rule' ? 'rule' : ''}`}><Icon name={['logo', 'style', 'original'].includes(d.version?.kind) ? 'image' : d.version?.kind === 'rule' ? 'shield' : 'book'} size={21}/></span><span><b>{d.version?.title}</b><small>{KINDS[d.version?.kind]}{d.version?.category ? ` / ${d.version.category}` : ''} · v{d.version?.number} · {d.version?.chunkCount || 0} 段</small></span><span className={`kb-status ${d.version?.status === 'failed' ? 'failed' : ''}`}>{d.version?.progress && d.version?.id !== d.publishedVersionId && <strong className="kb-overall-percentage">整体 {d.version.progress.overall}%</strong>}{d.automaticAnalysis && d.automaticAnalysis.status !== 'succeeded' ? (d.automaticAnalysis.status === 'failed' ? '图文识别待重试' : `图文 ${d.automaticAnalysis.completed}/${d.automaticAnalysis.total || '—'}`) : d.version?.id === d.publishedVersionId ? '已发布' : STATUS[d.version?.status]}{d.publishedVersionId && d.version?.id !== d.publishedVersionId ? ' · 旧版生效' : ''}</span><Icon name="chevron" size={16}/></button>)}</div>{jobs.some((j) => ['queued', 'running', 'failed'].includes(j.status)) && <details className="kb-job-list"><summary>后台处理任务</summary>{jobs.filter((j) => j.status !== 'succeeded').map((j) => <p key={j.id}><span>{j.title ? `${j.title} · v${j.versionNumber} · ` : ''}{j.stage}{j.total ? ` ${j.completed}/${j.total}` : ''}</span><small>{j.status === 'failed' ? j.error : '离开页面后继续处理'}</small>{j.status === 'failed' && j.documentId && <button type="button" onClick={() => open({ id: j.documentId })}>查看资料 / 处理</button>}</p>)}</details>}</>}
    {selected && version && <article className="kb-detail"><header><button onClick={() => setSelected(null)}>返回资料</button><select aria-label="资料版本" value={version.id} onChange={(e) => setVersionId(e.target.value)}>{selected.versions.map((v) => <option key={v.id} value={v.id}>v{v.number}{v.id === selected.document.publishedVersionId ? ' · 当前发布' : ''}{v.publishedAt ? ' · 曾发布' : ''}</option>)}</select></header><h2>{version.title}</h2><p>{KINDS[version.kind]} · {version.category || '未分类'} · {new Date(version.createdAt).toLocaleString('zh-CN')}</p><p>{version.keywords}</p><KnowledgeProgress progress={version.progress}/>{version.provenance && <p className="kb-caption">来源：{version.provenance.title} · {version.provenance.source} · {version.provenance.model || '素材库文件快照'}；{version.provenance.type === 'marketing-import' ? '原文文字层已入库，保留页码及原文件校验值；原始PDF/PPTX未上传。' : '原文件与来源记录保留。'}</p>}{version.error && <div className="kb-alert">{version.error}</div>}{imageVersion(version) && <AssetImage documentId={selected.document.id} version={version} onError={setError}/>}<div className="kb-actions">{version.file && <button onClick={() => act(() => knowledgeDownload(`/documents/${selected.document.id}/files/${version.id}`, version.originalName))}>下载原文件</button>}{canEdit && <button disabled={busy || version.id !== selected.document.latestVersionId || ['processing', 'queued'].includes(version.status)} onClick={edit}>编辑 / 修改分段</button>}{canEdit && version.status === 'failed' && <button onClick={() => act(() => knowledgeRequest(`/documents/${selected.document.id}/retry`, {}), '已重新加入处理队列')}>失败重试</button>}{canPublish && version.status === 'ready' && !selected.analyses?.some((a) => a.versionId === version.id && a.automatic && a.status !== 'succeeded') && <button className="kb-primary" disabled={busy} onClick={() => act(async () => { await knowledgeRequest(`/documents/${selected.document.id}/publish`, { versionId: version.id }); setSelected(await knowledgeRequest(`/documents/${selected.document.id}`)) }, '已发布，新任务将使用此版本')}>发布此版本</button>}{canPublish && selected.document.publishedVersionId && <button onClick={() => setConfirmAction('unpublish')}>停用</button>}{canPublish && <button className="kb-danger" onClick={() => setConfirmAction('delete')}>删除资料</button>}</div>{confirmAction && <div className="kb-confirm" role="alert"><p>{confirmAction === 'delete' ? '删除后立即停止检索，历史版本与调用记录仍保留。' : '停用后新任务将不再调用此资料。'}</p><button onClick={() => act(async () => { const document = selected.document; const p = `/documents/${document.id}`; await knowledgeRequest(confirmAction === 'delete' ? p : `${p}/unpublish`, {}, confirmAction === 'delete' ? 'DELETE' : 'POST'); if (confirmAction === 'delete') invalidateDeletedDocument(document); setSelected(null); setConfirmAction(null) }, '已更新检索范围')}>确认{confirmAction === 'delete' ? '删除' : '停用'}</button><button onClick={() => setConfirmAction(null)}>取消</button></div>}<KnowledgeVision key={version.id} selected={selected} version={version} canEdit={canEdit} onError={setError} onChanged={async () => { const d = await knowledgeRequest(`/documents/${selected.document.id}`); setSelected(d); setVersionId(d.document.latestVersionId); await refresh() }} onOpen={(d) => { setSelected(d); setVersionId(d.document.latestVersionId); setNotice("已保存为草稿，请检查文字或裁切图，确认无误后发布。") }}/><h3>解析分段</h3>{version.chunks.map((c, i) => <section className={`kb-chunk ${c.enabled ? '' : 'disabled'}`} key={c.id}><header><span>{i + 1} · {c.source}</span><small>{c.enabled ? '已启用' : '已禁用'}</small></header><p>{c.text}</p></section>)}{!version.chunks.length && <p>处理尚未完成，返回资料列表可查看后台进度。</p>}</article>}
    {brandId && tab === 'search' && !selected && <div className="kb-search"><h2>检索测试</h2><p>{spaceName ? '检索营销活动已发布资料，可按活动主题、历史同期、业务身份或执行范围查找。' : '只检索当前品牌已发布内容，试试用不同说法查找同一条规范。'}</p><form onSubmit={(e) => { e.preventDefault(); setError(''); startKnowledgeSearch({ brandId, query, mode }) }}><label className="kb-query">搜索内容<input value={query} maxLength={1000} onChange={(e) => setQuery(e.target.value)} placeholder={spaceName ? '例如：去年跨年营销的幸福社执行动作与时间节奏' : '例如：品牌标志周围需要留多大空间？'} required/></label><label>检索方式<select value={mode} onChange={(e) => setMode(e.target.value)}><option value="hybrid">混合检索</option><option value="keyword">关键词</option><option value="semantic">语义检索</option></select></label><button className="kb-primary" disabled={searchBusy}>{searchBusy ? '检索中…' : '检索'}</button></form>{results?.results.length === 0 && <div className="kb-empty">没有找到相关已发布资料。可调整措辞，或检查资料是否已发布。</div>}{results?.results.map((r) => <article className="kb-search-result" key={r.id}><header><button onClick={() => open({ id: r.documentId })}>{r.title}</button><small>v{r.version} / {r.source}</small></header><p>{r.text}</p><small>关键词命中 {r.keyword} · 语义相似度 {r.semantic.toFixed(3)}</small></article>)}</div>}
    {brandId && tab === 'traces' && !selected && <div className="kb-traces"><h2>AI 调用记录</h2><p>查看本次生成实际加载的规则、资料片段和图片版本。成员可查看自己的调用，管理员可查看全部。</p>{!traces.length && <div className="kb-empty">在文案、审核或生图工具选择品牌知识库后，调用记录会出现在这里。</div>}{traces.map((t) => <details key={t.id}><summary>{new Date(t.createdAt).toLocaleString('zh-CN')} · {({ image: '生图', text: '文案', compliance: '审核' })[t.tool]} · {t.status} <small>{t.model || ''}</small></summary><p>记录 ID：{t.id}{t.taskId ? ` / 任务：${t.taskId}` : ''}</p>{[...t.rules, ...t.retrieved, ...t.assets].map((r, i) => <div className="kb-chunk" key={i}><header><b>{r.title} · v{r.version}</b><small>{KINDS[r.kind]}</small></header>{r.text && <p>{r.text}</p>}{t.assets.includes(r) && <button onClick={() => act(() => knowledgeDownload(`/traces/${t.id}/files/${r.versionId}`, r.title))}>下载使用的原图</button>}</div>)}</details>)}</div>}
    {tab === 'access' && bootstrap?.isAdmin && <div className="kb-access"><h2>知识库权限</h2><p>当前仅 zhangwj159 可新增、编辑、发布和删除资料，其他账号只能查看已发布资料。</p></div>}
    </div></div>}
  </section>
}
