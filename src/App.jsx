import { DEFAULT_DAILY_CREDITS } from '../shared/modelCredits.js'
import { answerBlocks } from './answerFormatting.js'
import { HTML_BRIEF_PROMPT, HTML_PRESENTATION_SHORTCUT, needsHtmlBrief } from '../shared/htmlBrief.js'
import { canWriteStrategyHtml, strategyHtmlRequest, STRATEGY_HTML_SKILL } from './strategyHtml.js'
import { extractPresentation } from './htmlPresentation.js'
import { useImageDownload } from './useImageDownload.js'
import { CloudCardRedemption } from './CloudCards.jsx'
import { installRecommendedSkill, marketSkillQuery, recommendMarketSkill } from './chatSkillMarket.js'
import { automaticChatSkill } from './automaticChatSkill.js'
import { MAX_CHAT_HTML_CHARACTERS } from '../shared/chatTextLimits.js'
import { chatImagePrompt, isChatImageRequest } from './chatImageIntent.js'
import AnswerDiagram from './AnswerDiagram.jsx'
import WorkspaceLoading from './WorkspaceLoading.jsx'
import useToolZoomLock from './useToolZoomLock.js'
import { activityFormatDraft } from './activityDraft.js'
import { skillDisplayName } from './skillDisplayName.js'
import { readWorkspaceStorage, writeWorkspaceStorage, workspaceStorageUnavailable } from './workspaceStorage.js'
import { ACCOUNT_IDENTITY_LABELS, scopedBrand, testAccountIdentity } from '../shared/accountIdentity.js'
import { ACTIVITY_ANSWER_INSTRUCTIONS, activityFormalMarkdown, splitActivityAnswer } from './activityAnswer.js'
import { readActivityHistory, readConversationSnapshot, restoreConversationRecords, saveConversationSnapshot } from './activityConversations.js'
import { conversationHistoryRequest } from './api.js'
import { ActivityHtmlResult, downloadActivityHtml, ActivityImageResults, groupActivityImages, useActivityImages, activityContentPages, activityVisibleText } from './ActivityOutputs.jsx'
import ActivityStrategy, { ActivityKnowledgePicker, DEFAULT_ACTIVITY } from './ActivityStrategy.jsx'
import { canonicalImageModel } from '../shared/vibbitImageModels.js'
import AccentTheme from './AccentTheme.jsx'
import { applyAccentTheme, readAccentTheme } from './accentThemes.js'
import { userError } from './userErrors.js'
import ToolPageHeader from './ToolPageHeader.jsx'
import dgenWordmark from './dgen-wordmark.svg?raw'
import FilmStudio, { filmRequest } from './FilmStudio.jsx'
import { formatComplianceReport } from './complianceReport.js'
import ComplianceReport from './ComplianceReport.jsx'
import { runComplianceConversation } from './complianceConversation.js'
import { generatePersistentText, textTaskRuntime, waitForTextTask } from './textTasks.js'
import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cancelWaterfallTask, clearAuthToken, createConversationImageTask, createWaterfallTask, fileToDataUrl, getAuthToken, getCurrentAccount, listWaterfallTasks, loginAccount, logoutAccount, reconnectGoogleDrive, requestLoginCode, saveAuthToken, uploadComplianceImage, uploadChatImage, uploadGoogleDriveImage, waitForConversationImageTask, waterfallReferenceForRequest } from './api.js'
import { buildComplianceSystemPrompt, COMPLIANCE_BRANDS } from './complianceRules.js'
import { Icon } from './icons.jsx'
import PleaseDayAvatarStudio from './PleaseDayAvatarStudio.jsx'
import WeeklyReports from './WeeklyReports.jsx'
import AdminStudio from './AdminStudio.jsx'
import VideoStudio from './VideoStudio.jsx'
import GenerationWelcome from './GenerationWelcome.jsx'
import ImagePreview from './ImagePreview.jsx'
import FestivalPosterStudio from './FestivalPosterStudio.jsx'
import MaterialLibrary from './MaterialLibrary.jsx'
import KnowledgeStudio from './KnowledgeStudio.jsx'
import SkillLibrary from './SkillLibrary.jsx'
import DiscoverSkills from './DiscoverSkills.jsx'
import { resumeLocalSkillTask } from './externalSkillClient.js'
import GenerationSkillPicker from './GenerationSkillPicker.jsx'
import { selectGenerationSkill, useGenerationSkill } from './generationSkills.js'
import KnowledgeContext from './KnowledgeContext.jsx'
import ComposerSelect from './ComposerSelect.jsx'
import { fetchTextModels } from './api.js'
import './complianceBrand.css'
import { retryWaterfallLogo } from './logoRepair.js'
import ImageSettings from './ImageSettings.jsx'
import { MAIZI_GROK_MODEL, MAIZI_SR_MODEL, MAIZI_SUNBURST_MODEL, DEFAULT_IMAGE_MODEL, DEFAULT_IMAGE_QUALITY, DEFAULT_IMAGE_RESOLUTION, IMAGE_MODEL_OPTIONS, availableImageModel, imageQualityForModel, supportsImageRatio, supportsImageResolution, imageCreditCost, imageResolutionForModel } from './imageModels.js'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'

const MODULES = [
  { id: 'chat', label: '新聊天', caption: '提问与日常创作', icon: 'chat' },
  { id: 'strategy', label: '活动策划', caption: '洞察与方案生成', icon: 'plan' },
  { id: 'image', label: '图片创作', caption: '灵感变成画面', icon: 'image' },
  { id: 'video', label: '视频创作', caption: '从脚本到成片', icon: 'video' },
  { id: 'compliance', label: '合规审核', caption: '内容风险预检', icon: 'shield' },
  { id: 'skills', label: 'Skill 库', caption: '把经验变成可复用的方法', icon: 'spark' },
  { id: 'knowledge', label: '知识库', caption: '素材、品牌与营销知识', icon: 'library' },
  { id: 'more', label: '实用工具', caption: '头像与批量套图', icon: 'blocks' },
]

const canViewBrandStandards = user => user?.email?.toLowerCase() === 'zhangwj159@onewo.com'

const KNOWLEDGE_SECTIONS = [
  { id: 'brand-knowledge', label: '品牌规范' },
  { id: 'assets', label: '品牌素材' },
  { id: 'marketing-activities', label: '营销知识库' },
]

const WORKSPACE_TITLES = {
  film: ['AI FILM STUDIO', '故事成片'],
  content: ['CONTENT CREATION', '朴邻节日节气海报'],
  skills: ['SKILL LIBRARY', '团队 Skill'],
  'discover-skills': ['SKILL LIBRARY', '发现 Skill'],
  'brand-knowledge': ['KNOWLEDGE BASE', '品牌规范'],
  'marketing-activities': ['KNOWLEDGE BASE', '营销知识库'],
  assets: ['ASSET LIBRARY', '品牌素材'],
  'brand-manual': ['KNOWLEDGE BASE', '品牌手册'],
  'marketing-strategy': ['KNOWLEDGE BASE', '营销策略'],
  'weekly-reports': ['WEEKLY REPORT', '版本迭代'],
  admin: ['ADMINISTRATION', '后台管理'],
  archive: ['ARCHIVE', '已归档对话'],
}
const MORE_WORKSPACE_TITLES = {
  'please-day': ['AVATAR FRAME', '头像框制作'],
  qr: ['BATCH COMPOSER', '二维码批量制作'],
  'pulin-report': ['PULIN REPORT', '朴邻战报制作'],
  'uniform-photo': ['UNIFORM PHOTO', '工装照制作'],
}

const RATIO_OPTIONS = [
  { value: '1:3', label: '1:3' },
  { value: '9:16', label: '9:16' },
  { value: '9:21', label: '9:21' },
  { value: '2:3', label: '2:3' },
  { value: '3:4', label: '3:4' },
  { value: '1:1', label: '1:1' },
  { value: '4:3', label: '4:3' },
  { value: '3:2', label: '3:2' },
  { value: '16:9', label: '16:9' },
  { value: '21:9', label: '21:9' },
  { value: '3:1', label: '3:1' },
]
const DEFAULT_IMAGE_ASPECT_RATIO = '9:16'

const MODULE_COPY = {
  chat: { eyebrow: 'NEW CHAT', title: '有什么可以帮你的吗？', subtitle: '告诉我你的想法、任务或问题。', placeholder: '告诉我你想做什么…', systemPrompt: '用清晰的中文回答，基于已有信息，缺少依据时明确说明。' },
  strategy: {
    eyebrow: 'ACTIVITY STRATEGY',
    title: '让策略，落到每一次行动。',
    subtitle: '选择活动方向与业务身份，结合营销知识库和属地条件完成创作。',
    placeholder: '告诉我你想做什么…',
    systemPrompt: '用清晰的中文回答。先直接给出核心结论，用 **粗体** 标出最重要的事实或数字。内容较多时使用简短小标题和列表分组；简单问题保持简洁。不要为了格式补充未经证实的信息。',
  },
  compliance: {
    eyebrow: 'COMPLIANCE REVIEW',
    title: '让每一份内容，都更安心地发布。',
    subtitle: '粘贴营销文案、活动规则或对外材料，快速识别潜在风险并获得修改建议。',
    placeholder: '粘贴需要审核的内容，并说明行业与投放渠道…',
    systemPrompt: '你是一名严谨的中文内容合规审核助手。请识别潜在的广告法、知识产权、隐私、平台规则和误导性表达风险。按风险等级列出原文、原因和可直接替换的修改建议。你提供的是风险预检，不替代执业律师意见。',
  },
}

const STORAGE_KEY = 'diefa-conversations-v1'
const THEME_KEY = 'diefa-display-mode-v1'
const THEME_SELECTION_ENABLED = document.documentElement.dataset.themeSelection === 'enabled'
const IMAGE_MODE_KEY = 'diefa-image-mode-v1'
const LOCAL_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const WATERFALL_CACHE_PREFIX = 'diefa-waterfall-cache-v1:'
const WATERFALL_HISTORY_PAGE_SIZE = 8
const GENERATED_IMAGE_DRAG_TYPE = 'application/x-diefa-generated-image'
const COMPLIANCE_FILE_EXTENSIONS = /\.(txt|md|csv|json|html|xml|pdf|doc|docx|xlsx|xls|ppt|pptx)$/i
const MAX_COMPLIANCE_TEXT_LENGTH = 60_000
const FAILURE_MESSAGE_TTL_MS = 5 * 60 * 1000
const FAILED_TASK_STATUSES = new Set(['failed', 'timeout'])


const QrBatchStudio = lazy(() => import('./QrBatchStudio.jsx'))
const MoreTools = lazy(() => import('./MoreTools.jsx'))

function hasSupportedDrag(dataTransfer) {
  const types = Array.from(dataTransfer?.types || []).map((type) => type.toLowerCase())
  const hasFileItem = Array.from(dataTransfer?.items || []).some((item) => item.kind === 'file')
  return hasFileItem || types.some((type) => type === 'files' || type.includes('file')) || types.includes(GENERATED_IMAGE_DRAG_TYPE)
}

function droppedFiles(dataTransfer) {
  const files = Array.from(dataTransfer?.files || [])
  if (files.length) return files
  return Array.from(dataTransfer?.items || []).filter((item) => item.kind === 'file').map((item) => item.getAsFile()).filter(Boolean)
}

function imageRatioOptions(model, resolution) {
  return RATIO_OPTIONS.filter((option) => supportsImageRatio(model, resolution, option.value))
}

function normalizedImageRatio(model, resolution, ratio) {
  return supportsImageRatio(model, resolution, ratio) ? ratio : DEFAULT_IMAGE_ASPECT_RATIO
}

function createOptimisticWaterfallTask({ prompt, images = [], aspectRatio = DEFAULT_IMAGE_ASPECT_RATIO, count = 2, model = DEFAULT_IMAGE_MODEL, resolution = DEFAULT_IMAGE_RESOLUTION, quality = DEFAULT_IMAGE_QUALITY, resolvedAspectRatio, clientRequestId, skillId }) {
  const now = new Date().toISOString()
  return {
    id: clientRequestId || `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    prompt: prompt.trim(),
    skillId: skillId || '',
    aspectRatio,
    resolvedAspectRatio: resolvedAspectRatio || aspectRatio,
    model,
    resolution: imageResolutionForModel(model, resolution),
    quality: imageQualityForModel(model, quality),
    count,
    referenceCount: images.length,
    referenceImages: images,
    // The API accepts waterfall jobs asynchronously, so the task is generating as
    // soon as it appears in the UI.  Keeping a separate "submitting" status here
    // made regenerated tasks visibly stall at "正在提交" and could leave that stale
    // state in localStorage after a refresh.
    status: 'running',
    optimistic: true,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    slots: Array.from({ length: count }, (_, index) => ({ index, status: 'running', url: null, error: null })),
  }
}

function failedWaterfallTask(task, error) {
  const now = new Date().toISOString()
  const message = String(error || '请求未完成，请稍后重试')
  return {
    ...task,
    status: 'failed',
    error: message,
    optimistic: false,
    updatedAt: now,
    completedAt: now,
    slots: (task.slots || []).map((slot) => ({ ...slot, status: 'failed', phase: 'failed', error: message })),
  }
}

function loadWaterfallCache(storageKey) {
  try {
    const entry = JSON.parse(readWorkspaceStorage(storageKey) || 'null')
    if (!entry) return []
    if (!Array.isArray(entry) && !(Date.now() - entry.savedAt < LOCAL_CACHE_TTL_MS)) {
      localStorage.removeItem(storageKey)
      return []
    }
    const saved = Array.isArray(entry) ? entry : entry.tasks
    // Optimistic tasks exist only while their POST request is in flight.  Never
    // restore them after a reload: the server response/history is the source of
    // truth, and restoring them can otherwise create an orphaned loading card.
    return Array.isArray(saved)
      ? saved.filter((task) => !task?.optimistic && task?.status !== 'submitting')
      : []
  } catch { return [] }
}

function compactWaterfallCache(tasks) {
  // Never synchronously write full data-URL reference files, hundreds of old
  // tasks, or any optimistic card into localStorage.  Those writes run on the
  // main thread and were a major source of stutter while tasks were polling.
  return tasks
    .filter((task) => !task?.optimistic)
    .slice(-48)
    .map((task) => ({
      ...task,
      referenceImages: (task.referenceImages || []).filter((source) => !String(source || '').startsWith('data:')),
    }))
}

function plainText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim()
}

function validTextMessages(value) {
  return Array.isArray(value)
    ? value.filter((message) => ['user', 'assistant', 'error'].includes(message?.role) && typeof message.content === 'string')
    : []
}

function complianceFileKind(file) {
  if (file.type.startsWith('image/')) return 'image'
  return COMPLIANCE_FILE_EXTENSIONS.test(file.name) || file.type.startsWith('text/') ? 'text' : ''
}

async function extractComplianceText(file) {
  const name = file.name.toLowerCase()
  if (file.type.startsWith('text/') || /\.(txt|md|csv|json|html|xml)$/i.test(name)) return (await file.text()).slice(0, MAX_COMPLIANCE_TEXT_LENGTH)
  if (/\.doc$/i.test(name)) throw new Error('暂不支持旧版 .doc，请在 Word 中另存为 .docx 后上传')
  if (/\.ppt$/i.test(name)) throw new Error('暂不支持旧版 .ppt，请在 PowerPoint 中另存为 .pptx 后上传')
  if (/\.docx$/i.test(name)) {
    const { default: mammoth } = await import('mammoth')
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return result.value.slice(0, MAX_COMPLIANCE_TEXT_LENGTH)
  }
  if (/\.pdf$/i.test(name)) {
    const [{ getDocument, GlobalWorkerOptions }, { default: pdfWorkerUrl }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.mjs?url')])
    GlobalWorkerOptions.workerSrc = pdfWorkerUrl
    const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
    const pages = []
    for (let pageNumber = 1; pageNumber <= Math.min(pdf.numPages, 30); pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()
      pages.push(content.items.map((item) => item.str || '').join(' '))
    }
    await pdf.destroy()
    return pages.join('\n\n').slice(0, MAX_COMPLIANCE_TEXT_LENGTH)
  }
  if (/\.(xlsx|xls)$/i.test(name)) {
    const XLSX = await import('xlsx')
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    return workbook.SheetNames.slice(0, 12).map((sheetName) => `--- 工作表：${sheetName} ---\n${XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]).slice(0, 12_000)}`).join('\n\n').slice(0, MAX_COMPLIANCE_TEXT_LENGTH)
  }
  if (/\.pptx$/i.test(name)) {
    const { default: JSZip } = await import('jszip')
    const archive = await JSZip.loadAsync(await file.arrayBuffer())
    const slides = Object.keys(archive.files).filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path)).sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]))
    const text = await Promise.all(slides.slice(0, 30).map(async (path, index) => {
      const xml = await archive.file(path)?.async('text')
      const document = new DOMParser().parseFromString(xml || '', 'application/xml')
      return `--- 幻灯片 ${index + 1} ---\n${[...document.getElementsByTagName('a:t')].map((node) => node.textContent || '').join(' ')}`
    }))
    return text.join('\n\n').slice(0, MAX_COMPLIANCE_TEXT_LENGTH)
  }
  throw new Error('暂不支持此文件格式')
}

function loadConversations(storageKey = STORAGE_KEY) {
  try {
    const saved = JSON.parse(readWorkspaceStorage(storageKey) || '[]')
    if (Array.isArray(saved)) return { records: saved, savedAt: 0 }
    if (Array.isArray(saved?.records) && Number.isFinite(saved.savedAt)) return saved
  } catch { /* The IndexedDB copy can still be restored. */ }
  return { records: [], savedAt: 0 }
}

function persistConversations(key, records) {
  const snapshot = { records, savedAt: Date.now() }
  void saveConversationSnapshot(key, snapshot).catch(() => {})
  writeWorkspaceStorage(key, JSON.stringify(snapshot))
}

function isFailureMessage(message) {
  return message?.role === 'error'
}

function failureDeadline(message) {
  const failedAt = new Date(message?.failedAt || '').getTime()
  return Number.isFinite(failedAt) ? failedAt + FAILURE_MESSAGE_TTL_MS : 0
}

function withoutFailureMessages(messages) {
  return (messages || []).filter((message) => !isFailureMessage(message))
}

function isFailedWaterfallTask(task) {
  return FAILED_TASK_STATUSES.has(task?.status)
}

function waterfallPixelSize(task) {
  if ([MAIZI_SUNBURST_MODEL, MAIZI_SR_MODEL].includes(task?.model)) return task?.actualGenerationSize || `${String(task?.resolution || '').toUpperCase()} · 实际尺寸待生成`
  return task?.actualGenerationSize || task?.generationSize || '尺寸未记录'
}

function imageModelLabel(model) {
  return IMAGE_MODEL_OPTIONS.find((item) => item.value === model)?.label || model || IMAGE_MODEL_OPTIONS.find((item) => item.value === DEFAULT_IMAGE_MODEL)?.label || DEFAULT_IMAGE_MODEL
}

function waterfallThumbnailUrl(value) {
  const url = String(value || '')
  // Use one canonical URL wherever a saved server image is rendered. A prior
  // 404 must not leave thumbnails working while the preview still opens the
  // browser's stale, unversioned URL.
  return url.startsWith('/api/waterfall/assets/') ? `${url}${url.includes('?') ? '&' : '?'}v=3` : url
}

function waterfallDisplayUrl(slot) {
  if (slot?.thumbnailUrl) return waterfallThumbnailUrl(slot.thumbnailUrl)
  const originalUrl = String(slot?.url || '')
  // Older tasks predate generated thumbnails. Ask the server for a cached,
  // on-demand thumbnail instead of pulling their 2K/4K source into the list.
  if (originalUrl.startsWith('/api/waterfall/assets/')) return waterfallThumbnailUrl(originalUrl.replace('/api/waterfall/assets/', '/api/waterfall/thumbnails/'))
  return waterfallThumbnailUrl(originalUrl)
}

function QuietReferenceImage({ src }) {
  const [loadedSource, setLoadedSource] = useState(null)
  const [privateSource, setPrivateSource] = useState('')
  useEffect(() => { if (!src?.startsWith('/api/chat-images/')) return; let url = ''; const controller = new AbortController(); fetch(src, { headers: { Authorization: `Bearer ${getAuthToken()}` }, signal: controller.signal }).then((r) => { if (!r.ok) throw new Error('image unavailable'); return r.blob() }).then((blob) => { url = URL.createObjectURL(blob); setPrivateSource(url) }).catch(() => {}); return () => { controller.abort(); if (url) URL.revokeObjectURL(url) } }, [src])
  return <img className={`quiet-reference-image${loadedSource === src ? ' is-ready' : ''}`} src={src?.startsWith('/api/chat-images/') ? privateSource : src} alt="" loading="lazy" decoding="async" onLoad={() => setLoadedSource(src)} onError={() => setLoadedSource(null)}/>
}

function WaterfallResultImage({ slot, prompt, urls, thumbnails, onPreview, onRetryLogo }) {
  const [imageState, setImageState] = useState('loading')
  const download = useImageDownload()
  const previewUrl = waterfallThumbnailUrl(slot.url)
  const thumbnailUrl = waterfallDisplayUrl(slot)
  if (imageState === 'failed') return <div className="waterfall-asset-unavailable" role="status"><b>加载失败</b></div>
  return <>
    <button type="button" disabled={imageState !== 'ready'} onClick={() => onPreview({ url: previewUrl, urls, thumbnails, prompt })}>
      <img className={imageState === 'loading' ? 'is-loading' : ''} src={thumbnailUrl} alt="" loading="lazy" decoding="async" draggable={imageState === 'ready'} onLoad={() => setImageState('ready')} onError={() => setImageState('failed')} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'copy'; event.dataTransfer.setData(GENERATED_IMAGE_DRAG_TYPE, previewUrl); event.dataTransfer.setData('text/uri-list', previewUrl) }}/>
    </button>
    {imageState === 'loading' && <div className="waterfall-asset-loading" role="status" aria-label="图片加载中"><i/><i/><i/></div>}
    {(slot.brandWarning || ['queued', 'running'].includes(slot.logoRepairStatus)) && <div className="waterfall-brand-warning" role="status" title={slot.brandWarning}><span>{['queued', 'running'].includes(slot.logoRepairStatus) ? '正在重新合成Logo…' : 'Logo尚未合成'}</span><button type="button" disabled={['queued', 'running'].includes(slot.logoRepairStatus)} onClick={onRetryLogo}>重试Logo</button></div>}
    {slot.logoApplied && !slot.brandWarning && !['queued', 'running'].includes(slot.logoRepairStatus) && imageState === 'ready' && <button className="waterfall-logo-recompose" type="button" onClick={onRetryLogo} title="使用保留的底图重新排放Logo，不重新生图">重排Logo</button>}
    {imageState === 'ready' && <button className="waterfall-download" type="button" disabled={download.status === 'loading'} aria-busy={download.status === 'loading'} onClick={() => void download.download(previewUrl, prompt)} title={download.error || download.label} aria-label={download.label}><Icon name="download" size={15}/>{download.status && <span role="status">{download.label}</span>}</button>}
  </>
}

function mergeFilmHistory(conversations, projects) {
  const records = new Map(conversations.map((conversation) => [conversation.id, conversation]))
  let changed = false
  for (const project of projects) {
    const id = `film:${project.id}`
    const existing = records.get(id)
    if (existing?.deleted) continue
    const title = project.named ? project.title : '一键成片 · 导演命名中'
    const status = ['running', 'queued', 'pausing'].includes(project.status) ? 'running' : project.status
    const archived = Boolean(project.archived ?? existing?.archived)
    if (existing?.filmTitle === title && existing?.status === status && Boolean(existing.archived) === archived) continue
    const createdAt = new Date(project.createdAt).toISOString()
    records.set(id, {
      id, type: 'film', projectId: project.id, messages: [], createdAt, updatedAt: createdAt,
      ...existing,
      title: existing && existing.title !== existing.filmTitle ? existing.title : title,
      filmTitle: title, status,
      archived,
    })
    changed = true
  }
  return changed ? [...records.values()].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)) : conversations
}

function safeConversation(conversation) {
  return {
    ...conversation,
    messages: (conversation.messages || []).map((message) => ({
      ...message,
      references: message.references?.filter((item) => item.src && !item.src.startsWith('data:') && !item.src.startsWith('blob:')),
      attachments: message.attachments?.map((item) => item.kind === 'image' ? { ...item, src: item.src && !item.src.startsWith('data:') && !item.src.startsWith('blob:') ? item.src : '' } : item),
    })),
  }
}

function conversationTitle(conversation) {
  if (conversation.title?.trim()) return conversation.title.trim()
  const firstUserMessage = conversation.messages?.find((message) => message.role === 'user')
  return firstUserMessage?.content?.trim().slice(0, 22) || '未命名对话'
}

const cloudConversation = record => ['chat', 'strategy', 'image', 'compliance', 'pulin-report', 'uniform-photo'].includes(record?.type)

function useConversationFocus() {
  return useRef(null)
}

function useOpenConversationLatest(conversationId) {
  const scrollRef = useRef(null)
  useLayoutEffect(() => {
    const node = scrollRef.current
    if (conversationId && node) node.scrollTop = node.scrollHeight
  }, [conversationId])
  return scrollRef
}

function formatElapsed(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  const minutes = Math.floor(seconds / 60)
  const remaining = seconds % 60
  return minutes > 0 ? `${minutes} 分 ${String(remaining).padStart(2, '0')} 秒` : `${seconds} 秒`
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.append(textarea)
  textarea.select()
  document.execCommand('copy')
  textarea.remove()
}

function MessageCopyButton({ content, label = false, copyLabel = '复制全文' }) {
  const [copied, setCopied] = useState(false)

  async function copyMessage() {
    try {
      await copyToClipboard(content || '')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { /* Clipboard permission can be unavailable in embedded browsers. */ }
  }

  return <button className={`message-copy-button ${label ? 'with-label' : ''} ${copied ? 'is-copied' : ''}`} type="button" onClick={copyMessage} aria-label={copied ? '已复制' : copyLabel} title={copied ? '已复制' : copyLabel}>
    <Icon name={copied ? 'check' : 'copy'} size={14}/>{label && <span>{copied ? '已复制' : copyLabel}</span>}
  </button>
}

function LiveElapsed({ startedAt }) {
  const [elapsed, setElapsed] = useState(() => startedAt ? Date.now() - new Date(startedAt).getTime() : 0)
  useEffect(() => {
    const update = () => setElapsed(startedAt ? Date.now() - new Date(startedAt).getTime() : 0)
    update()
    const timer = window.setInterval(update, 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])
  return <span>已用时 {formatElapsed(elapsed)}</span>
}

function LiveTaskStatus({ startedAt, label = '思考中' }) {
  return <div className="task-elapsed live" role="status"><span className="task-thinking"><i/>{label}</span><LiveElapsed startedAt={startedAt}/></div>
}

function AnswerText({ content, trailing, diagrams = true }) {
  const text = String(content || '').replace(/\r/g, '')
  if (diagrams) {
    const blocks = text.split(/^[\t ]*```mermaid[\t ]*\n([\s\S]*?)^[\t ]*```[\t ]*$/gim)
    if (blocks.length > 1) return <div className="answer-plain">{blocks.map((block, index) =>
      index % 2 ? <AnswerDiagram key={index} source={block.trim()}/> :
        block.trim() ? <AnswerText key={index} content={block} diagrams={false}/> : null
    )}{trailing}</div>
  }
  const blocks = answerBlocks(text)
  const lastBlock = blocks.findLastIndex(block => block.type !== 'line' || block.text)

  function inline(value) {
    const clean = String(value).replace(/\s*\[\d+\]/g, '').trim()
    return clean.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) => part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part.replace(/`([^`]+)`/g, '$1'))
  }

  return <div className="answer-plain">{blocks.map((block, index) => {
    const suffix = index === lastBlock ? trailing : null
    if (block.type === 'table') return <div key={index}>
      <div className="answer-table-scroll" role="region" aria-label="答案表格" tabIndex={0}>
        <table><thead><tr>{block.header.map((cell, column) => <th key={column} scope="col">{inline(cell)}</th>)}</tr></thead>
          <tbody>{block.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, column) => <td key={column}>{inline(cell)}</td>)}</tr>)}</tbody>
        </table>
      </div>{suffix}
    </div>
    if (block.type === 'rule') return <div key={index}><hr className="answer-rule"/>{suffix}</div>
    if (block.type === 'code') return <div key={index}><pre className="answer-code"><code>{block.text}</code></pre>{suffix}</div>
    const line = block.text
    if (!line) return <div className="answer-gap" key={`gap-${index}`}/>
    const heading = line.match(/^#{1,4}\s+(.+)$/)
    if (heading) return <h3 key={index}>{inline(heading[1])}</h3>
    const bullet = line.match(/^(?:[-*•]|\d+[.、])\s+(.+)$/)
    if (bullet) return <p className="answer-bullet" key={index}><i>•</i><span>{inline(bullet[1])}</span></p>
    return <p key={index}>{inline(line)}{suffix}</p>
  })}</div>
}

export function ActivityAnswer({ content, sources, htmlAction }) {
  const { before, title, answer, after } = splitActivityAnswer(activityVisibleText(content))
  const copyContent = [title, answer].filter(Boolean).join('\n\n')
  return <div className="activity-answer">
    {(title || answer) && <div className="activity-answer-layout">
      <section className="activity-answer-card" aria-label={title || '正式答案'}>
        {title && <h3 className="activity-answer-header">{title}</h3>}
        {answer && <AnswerText content={answer}/>}
      </section>
      {!htmlAction && <MessageCopyButton content={copyContent} copyLabel="复制正式答案"/>}
    </div>}

    <ActivityHtmlResult content={content}/>
    <TextSources sources={sources}/>
    {(after || before) && <details className="activity-answer-notes activity-brief"><summary>补充说明</summary><AnswerText content={[before, after].filter(Boolean).join('\n\n')}/></details>}
    {htmlAction && <div className="chat-reply-actions">
      {htmlAction}
      {copyContent && <MessageCopyButton content={copyContent} label copyLabel="复制正式答案"/>}
    </div>}
  </div>
}

function TextSources({ sources }) {
  const [expanded, setExpanded] = useState(false)
  const items = (sources || []).filter((source) => source?.url)
  if (!items.length) return null
  const visibleItems = expanded ? items : items.slice(0, 2)
  return <div className="text-sources" aria-label="引用依据">
    <span>引用依据</span>
    {visibleItems.map((source, index) => <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noreferrer">{source.title || source.url}</a>)}
    {items.length > 2 && <button type="button" className="text-sources-toggle" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? '收起' : `展开其余 ${items.length - 2} 条`}</button>}
  </div>
}

function ConversationRow({ conversation, activeConversationId, onSelect, onPin, onArchive, onRename }) {
  const module = MODULES.find((item) => item.id === (conversation.type === 'film' ? 'video' : conversation.type))
  const [editing, setEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const title = conversationTitle(conversation)

  function startRename(event) {
    event.preventDefault()
    event.stopPropagation()
    setDraftTitle(conversation.title?.trim() || title)
    setEditing(true)
  }

  function finishRename() {
    const nextTitle = draftTitle.trim()
    if (nextTitle && nextTitle !== conversation.title?.trim()) onRename(conversation.id, nextTitle)
    setEditing(false)
  }

  return <div className={`history-row ${activeConversationId === conversation.id ? 'active' : ''}`}>
    <button className="history-open" onClick={(event) => { if (!editing && !event.target.closest('.history-title-editor')) onSelect(conversation) }}>
      <span className={`history-icon ${conversation.status === 'running' ? 'is-running' : ''} ${conversation.unreadComplete ? 'is-complete' : ''}`}>
        {conversation.status === 'running' ? <i className="history-spinner" role="status" aria-label="任务进行中"/> : conversation.unreadComplete ? <span className="completion-lights"><i/></span> : <Icon name={module?.icon || 'spark'} size={15}/>} 
      </span>
      <span className="history-title">{editing
        ? <input className="history-title-editor" aria-label="对话标题" autoFocus value={draftTitle} onClick={(event) => event.stopPropagation()} onChange={(event) => setDraftTitle(event.target.value)} onBlur={finishRename} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } if (event.key === 'Escape') { event.preventDefault(); setEditing(false) } }}/>
        : <b title="双击改名" onDoubleClick={startRename}>{title}</b>
      }</span>
    </button>
    <div className="history-actions">
      <button title={conversation.pinned ? '取消置顶' : '置顶'} aria-label={conversation.pinned ? '取消置顶' : '置顶'} onClick={() => onPin(conversation.id)}><Icon name="pin" size={13}/></button>
      <button title="归档" aria-label="归档" onClick={() => onArchive(conversation.id)}><Icon name="database" size={13}/></button>
    </div>
  </div>
}

function BrandIcon({ alt = '' }) {
  return <span className="brand-icon-static" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}/>
}

function Sidebar({ active, onChange, imageMode, onSelectImageMode, moreTool, onSelectMoreTool, conversations, activeConversationId, onSelectConversation, onPinConversation, onArchiveConversation, onRenameConversation, onOpenArchive, onOpenAdmin, onOpenWeeklyReports, theme, onThemeChange, open, onClose, user, onUserUpdate, onLogout, onLogin }) {
  const [redeemCard, setRedeemCard] = useState(false)
  function openRedemption() { setAccountExpanded(false); setRedeemCard(true) }
  const byRecent = (a, b) => (Date.parse(b.updatedAt || b.createdAt) || 0) - (Date.parse(a.updatedAt || a.createdAt) || 0)
  const pinned = conversations.filter((conversation) => conversation.pinned).sort(byRecent)
  const regular = conversations.filter((conversation) => !conversation.pinned).sort(byRecent)
  const [pinnedOpen, setPinnedOpen] = useState(() => readWorkspaceStorage("dgen-sidebar-pinned-open") !== "false")
  const [historyOpen, setHistoryOpen] = useState(() => readWorkspaceStorage("dgen-sidebar-history-open") !== "false")
  const toggleHistory = (open, setOpen, key) => { const next = !open; setOpen(next); writeWorkspaceStorage(key, String(next)) }
  const [accountExpanded, setAccountExpanded] = useState(false)
  const knowledgeActive = KNOWLEDGE_SECTIONS.some((item) => item.id === active)
  const [expandedMenu, setExpandedMenu] = useState(() => ['video', 'film'].includes(active) ? 'video' : knowledgeActive ? 'knowledge' : ['skills', 'discover-skills'].includes(active) ? 'skills' : active === 'content' ? 'content' : null)
  const toggleMenu = (menu) => setExpandedMenu((current) => current === menu ? null : menu)
  const accountCloseTimer = useRef(null)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const logoutTrigger = useRef(null)
  const logoutCancel = useRef(null)
  useEffect(() => {
    if (!accountExpanded || !user) setConfirmLogout(false)
    else if (confirmLogout) logoutCancel.current?.focus()
  }, [accountExpanded, confirmLogout, user])

  function cancelLogout() {
    setConfirmLogout(false)
    logoutTrigger.current?.focus()
  }

  function keepAccountMenuOpen() {
    window.clearTimeout(accountCloseTimer.current)
  }

  function scheduleAccountMenuClose() {
    window.clearTimeout(accountCloseTimer.current)
    if (!confirmLogout) accountCloseTimer.current = window.setTimeout(() => setAccountExpanded(false), 520)
  }

  useEffect(() => () => window.clearTimeout(accountCloseTimer.current), [])

  return <>
    {open && <button className="sidebar-scrim" aria-label="关闭菜单" onClick={onClose} />}
    <aside className={`sidebar glass-strong ${open ? 'is-open' : ''}`}>
      <div className="brand">
        <span className="sidebar-wordmark" role="img" aria-label="D-Gen" dangerouslySetInnerHTML={{ __html: dgenWordmark.replace('<defs><style>.cls-1{fill:#05ffe7;}.cls-2{fill:#fff;}</style></defs>', '').replaceAll('class="cls-1"', 'fill="var(--theme-blue)"').replaceAll('class="cls-2"', 'fill="var(--dp-ink)"') }}/>
        <span className="sidebar-brand-caption" aria-label="蝶发AI工作台">{[...'蝶发AI工作台'].map((character, index) => <span key={index} aria-hidden="true">{character}</span>)}</span>
      </div>
      <nav className="module-nav primary-tools">
        {MODULES.map((item) => item.id === 'image' ? <div className="more-tool-nav" key={item.id}>
          <button disabled={item.disabled} className={active === item.id ? 'active' : ''} aria-expanded={expandedMenu === 'image'} onClick={() => { if (item.disabled) return; toggleMenu('image'); onChange(item.id) }}><Icon name={item.icon} size={17}/><b>{item.label}</b><Icon name="chevron" size={14}/></button>
          {expandedMenu === 'image' && <div className="module-submenu" role="menu" aria-label="图片创作方式">
            <button type="button" role="menuitem" aria-current={active === 'image' && imageMode === 'dialogue' ? 'true' : undefined} className={active === 'image' && imageMode === 'dialogue' ? 'active' : ''} onClick={() => { onSelectImageMode('dialogue'); onClose() }}>对话生图</button>
            <button type="button" role="menuitem" aria-current={active === 'image' && imageMode === 'waterfall' ? 'true' : undefined} className={active === 'image' && imageMode === 'waterfall' ? 'active' : ''} onClick={() => { onSelectImageMode('waterfall'); onClose() }}>批量生图</button>
          </div>}
        </div> : item.id === 'video' ? <div className="more-tool-nav" key={item.id}>
          <button disabled={item.disabled} className={['video', 'film'].includes(active) ? 'active' : ''} aria-expanded={expandedMenu === 'video'} onClick={() => { if (item.disabled) return; toggleMenu('video'); onChange(item.id) }}><Icon name={item.icon} size={17}/><b>{item.label}</b><Icon name="chevron" size={14}/></button>
          {expandedMenu === 'video' && <div className="module-submenu" role="menu" aria-label="视频生成模式">
            <button type="button" role="menuitem" aria-current={active === 'video' ? 'true' : undefined} className={active === 'video' ? 'active' : ''} onClick={() => { onChange('video'); onClose() }}>生成视频</button>
            <button type="button" role="menuitem" aria-current={active === 'film' ? 'true' : undefined} className={active === 'film' ? 'active' : ''} onClick={() => { onChange('film'); onClose() }}>故事成片</button>
          </div>}
        </div> : item.id === 'content' ? <div className="more-tool-nav" key={item.id}>
          <button disabled={item.disabled} className={active === item.id ? 'active' : ''} aria-expanded={expandedMenu === 'content'} onClick={() => { if (item.disabled) return; toggleMenu('content'); onChange(item.id) }}><Icon name={item.icon} size={17}/><b>{item.label}</b><Icon name="chevron" size={14}/></button>
          {expandedMenu === 'content' && <div className="module-submenu" role="menu" aria-label="内容创作工具列表">
            <button type="button" role="menuitem" aria-current="true" className="active" onClick={() => onClose()}>朴邻节日节气海报</button>
          </div>}
        </div> : item.id === 'skills' ? <div className="more-tool-nav" key={item.id}>
          <button className={['skills', 'discover-skills'].includes(active) ? 'active' : ''} aria-expanded={expandedMenu === 'skills'} aria-controls="skills-submenu" onClick={() => { toggleMenu('skills'); onChange('skills') }}><Icon name={item.icon} size={17}/><b>{item.label}</b><Icon name="chevron" size={14}/></button>
          {expandedMenu === 'skills' && <div id="skills-submenu" className="module-submenu" role="menu" aria-label="Skill 库目录">
            {[['skills', '团队 Skill'], ['discover-skills', '发现 Skill']].map(([id, label]) => <button key={id} type="button" role="menuitem" aria-current={active === id ? 'page' : undefined} className={active === id ? 'active' : ''} onClick={() => { onChange(id); onClose() }}>{label}</button>)}
          </div>}
        </div> : item.id === 'knowledge' ? <div className="more-tool-nav" key={item.id}>
          <button className={knowledgeActive ? 'active' : ''} aria-expanded={expandedMenu === 'knowledge'} aria-controls="knowledge-submenu" onClick={() => { toggleMenu('knowledge'); onChange(canViewBrandStandards(user) ? 'brand-knowledge' : 'assets') }}><Icon name={item.icon} size={17}/><b>{item.label}</b><Icon name="chevron" size={14}/></button>
          {expandedMenu === 'knowledge' && <div id="knowledge-submenu" className="module-submenu" role="menu" aria-label="知识库目录">
            {KNOWLEDGE_SECTIONS.filter(section => section.id !== 'brand-knowledge' || canViewBrandStandards(user)).filter(section => user?.identity !== 'pulin' || section.id !== 'marketing-activities').map((section) => <button key={section.id} type="button" role="menuitem" aria-current={active === section.id ? 'page' : undefined} className={active === section.id ? 'active' : ''} onClick={() => { onChange(section.id); onClose() }}>{section.label}</button>)}
          </div>}
        </div> : item.id === 'more' ? <div className="more-tool-nav" key={item.id}>
          <button disabled={item.disabled} className={active === item.id ? 'active' : ''} aria-expanded={expandedMenu === 'more'} onClick={() => { if (item.disabled) return; toggleMenu('more'); onChange(item.id) }}><Icon name={item.icon} size={17}/><b>{item.label}</b><Icon name="chevron" size={14}/></button>
          {expandedMenu === 'more' && <div className="module-submenu" role="menu" aria-label="实用工具列表">
            <button type="button" role="menuitem" aria-current={active === 'more' && moreTool === 'pulin-report' ? 'true' : undefined} className={active === 'more' && moreTool === 'pulin-report' ? 'active' : ''} onClick={() => { onSelectMoreTool('pulin-report'); onClose() }}>朴邻战报制作</button>
            <button type="button" role="menuitem" aria-current={active === 'more' && moreTool === 'uniform-photo' ? 'true' : undefined} className={active === 'more' && moreTool === 'uniform-photo' ? 'active' : ''} onClick={() => { onSelectMoreTool('uniform-photo'); onClose() }}>工装照制作</button>
            <button type="button" role="menuitem" aria-current={active === 'more' && moreTool === 'please-day' ? 'true' : undefined} className={active === 'more' && moreTool === 'please-day' ? 'active' : ''} onClick={() => { onSelectMoreTool('please-day'); onClose() }}>头像框制作</button>
          </div>}
        </div> : <button key={item.id} disabled={item.disabled} className={active === item.id ? 'active' : ''} onClick={() => { if (item.disabled) return; setExpandedMenu(null); onChange(item.id); onClose() }}><Icon name={item.icon} size={17}/><b>{item.label}</b></button>)}
      </nav>
      <button type="button" className="nav-label nav-label-secondary history-heading history-toggle" aria-expanded={pinnedOpen} aria-controls="sidebar-pinned-history" onClick={() => toggleHistory(pinnedOpen, setPinnedOpen, "dgen-sidebar-pinned-open")}><span>置顶</span><Icon name="chevron" size={13}/></button>
      {pinnedOpen && <div id="sidebar-pinned-history" className="conversation-history pinned-history">
        {pinned.length === 0 ? <div className="history-empty compact"><Icon name="pin" size={15}/><span>暂无置顶对话</span></div> : pinned.map((conversation) => <ConversationRow key={conversation.id} conversation={conversation} activeConversationId={activeConversationId} onSelect={(item) => { onSelectConversation(item); onClose() }} onPin={onPinConversation} onArchive={onArchiveConversation} onRename={onRenameConversation}/>)}
      </div>}
      <button type="button" className="nav-label history-heading conversation-heading history-toggle" aria-expanded={historyOpen} aria-controls="sidebar-conversation-history" onClick={() => toggleHistory(historyOpen, setHistoryOpen, "dgen-sidebar-history-open")}><span>对话记录</span><Icon name="chevron" size={13}/></button>
      {historyOpen && <div id="sidebar-conversation-history" className="conversation-history">
        {regular.length === 0 ? <div className="history-empty"><Icon name="history" size={18}/><span>还没有历史对话</span></div> : regular.slice(0, 20).map((conversation) => <ConversationRow key={conversation.id} conversation={conversation} activeConversationId={activeConversationId} onSelect={(item) => { onSelectConversation(item); onClose() }} onPin={onPinConversation} onArchive={onArchiveConversation} onRename={onRenameConversation}/>)}
      </div>}
      {user && redeemCard && <CloudCardRedemption key={user.id} onClose={() => setRedeemCard(false)} onUserUpdate={onUserUpdate}/>}
      <div className="sidebar-bottom" onMouseEnter={keepAccountMenuOpen} onMouseLeave={scheduleAccountMenuClose}>
        {user && accountExpanded && <div className="account-dropdown" onMouseEnter={keepAccountMenuOpen}>
          <div className="account-menu-email"><Icon name="mail" size={15}/><span>{user.email}{user.identity && <small> · {ACCOUNT_IDENTITY_LABELS[user.identity]}</small>}</span></div>
          <div className="account-credit-summary"><Icon name="spark" size={16}/><span>当前积分</span><b>{user.credits ?? DEFAULT_DAILY_CREDITS}</b></div>
          <button type="button" onClick={openRedemption}><Icon name="spark" size={16}/><span>云朵兑换积分</span></button>
          <button onClick={() => { onOpenArchive(); setAccountExpanded(false); onClose() }}><Icon name="database" size={16}/><span>已归档对话</span><Icon name="chevron" size={14}/></button>
          {user.email.toLowerCase() === 'zhangwj159@onewo.com' && <button onClick={() => { onOpenAdmin(); setAccountExpanded(false); onClose() }}><Icon name="gear" size={16}/><span>后台管理</span><Icon name="chevron" size={14}/></button>}
          {user.email.toLowerCase() === 'zhangwj159@onewo.com' && <button onClick={() => { onOpenWeeklyReports(); setAccountExpanded(false); onClose() }}><Icon name="book" size={16}/><span>版本迭代</span><Icon name="chevron" size={14}/></button>}
          <AccentTheme user={user}/>
          {THEME_SELECTION_ENABLED && <div className="theme-menu-row">
            <span className="theme-menu-label"><Icon name="sun" size={16}/><span>显示模式</span></span>
            <div className="theme-mode-options" role="group" aria-label="显示模式">
              <button type="button" aria-pressed={theme === 'light'} className={theme === 'light' ? 'active' : ''} onClick={() => onThemeChange('light')}>LIGHT</button>
              <button type="button" aria-pressed={theme === 'dark'} className={theme === 'dark' ? 'active' : ''} onClick={() => onThemeChange('dark')}>DARK</button>
            </div>
          </div>}
          {confirmLogout && <div className="account-logout-confirm" id="account-logout-confirm" role="dialog" aria-label="确认退出登录" onKeyDown={event => {
            if (event.key === 'Escape') { event.stopPropagation(); cancelLogout() }
          }}>
            <p>确定退出登录吗？</p>
            <div className="account-logout-actions">
              <button type="button" ref={logoutCancel} onClick={cancelLogout}>取消</button>
              <button type="button" onClick={() => { setConfirmLogout(false); setAccountExpanded(false); onLogout() }}>退出登录</button>
            </div>
          </div>}
          <button type="button" ref={logoutTrigger} className="account-logout" aria-expanded={confirmLogout} aria-controls={confirmLogout ? 'account-logout-confirm' : undefined} onClick={() => {
            keepAccountMenuOpen()
            setConfirmLogout(value => !value)
          }}><Icon name="logout" size={16}/><span>退出登录</span><Icon name="chevron" size={14}/></button>
        </div>}
        {user ? <div className="account-credit-row"><button className="account" onMouseEnter={keepAccountMenuOpen} onClick={() => { keepAccountMenuOpen(); setAccountExpanded((value) => !value) }}><span>{user.email.slice(0, 2).toUpperCase()}</span><b>{user.email.split('@')[0]}<small>积分 {user.credits ?? DEFAULT_DAILY_CREDITS}</small></b></button><button className="account-redeem" type="button" onClick={openRedemption}>兑积分</button></div> : <button className="guest-account" onClick={onLogin}><Icon name="lock" size={16}/><span>登录使用完整功能</span></button>}
      </div>
    </aside>
  </>
}

const EMAIL_LOCAL_PATTERN = /^[^\s@]+$/
function AuthScreen({ onAuthenticated, onClose }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const testIdentity = testAccountIdentity(email)

  function updateEmailLocal(value) {
    setEmail(value.trim().toLowerCase())
    setCode('')
    setError('')
    setNotice('')
  }

  async function run(action) {
    if (loading) return
    setError('')
    setNotice('')
    if (!testIdentity && !EMAIL_LOCAL_PATTERN.test(email.replace(/@onewo\.com$/i, ''))) { setError('请输入企业邮箱账号'); return }
    setLoading(true)
    try { await action(testIdentity || email.endsWith('@onewo.com') ? email : email + '@onewo.com') }
    catch (requestError) { setError(userError(requestError.message)) }
    finally { setLoading(false) }
  }

  async function submit(event) {
    event.preventDefault()
    await run(async normalizedEmail => {
      if (!/^\d{6}$/.test(code)) throw new Error('请输入 6 位验证码')
      const result = await loginAccount({ email: normalizedEmail, code, remember })
      saveAuthToken(result.token, remember)
      onAuthenticated(result.user)
    })
  }

  return <div className="modal-scrim auth-modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><section className="auth-card auth-modal-card glass-strong" role="dialog" aria-modal="true" aria-label="邮箱验证码登录">
    <button className="modal-close" onClick={onClose} aria-label="关闭"><Icon name="x"/></button>
  <div className="auth-brand"><div className="auth-brand-lockup"><img src="/dgen-login-hd.webp" alt="D-Gen 蝶发 AI 工作台" width={960} height={458}/></div></div>
    <form className="auth-form" onSubmit={submit}>
      <label><span>企业邮箱</span><div className="email-local-field"><Icon name="mail" size={17}/><input type="text" inputMode="email" autoComplete="username" value={email} onChange={(e) => updateEmailLocal(e.target.value)} placeholder="邮箱账号" disabled={loading}/>{!email.includes('@') && <b>@onewo.com</b>}</div></label>
      <div className="auth-code-field"><label htmlFor="auth-login-code">{testIdentity ? '测试验证码' : '邮箱验证码'}</label><div><Icon name="shield" size={17}/><input id="auth-login-code" inputMode={testIdentity ? 'text' : 'numeric'} autoComplete="one-time-code" maxLength={testIdentity ? 64 : 6} value={code} onChange={event => setCode(testIdentity ? event.target.value : event.target.value.replace(/\D/g, ''))} placeholder="6 位验证码" disabled={loading}/>
      {!testIdentity && <button type="button" className="auth-send-code" disabled={loading} onClick={() => run(async normalizedEmail => {
        await requestLoginCode(normalizedEmail)
        setNotice('验证码已发送，请查收邮件')
      })}>发送验证码</button>}</div></div>
      <label className="remember-check"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)}/><span>记住登录状态，30 天内免登录</span></label>
      {notice && <div className="auth-notice" role="status">{notice}</div>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="auth-submit" disabled={loading}>{loading ? '请稍候…' : '登录'}</button>
    </form>
  </section></div>
}

function ArchiveWorkspace({ archived, onRestore, onDelete, onDeleteAll }) {
  function deleteOne(id) {
    if (window.confirm('确定永久删除这条已归档对话吗？此操作无法撤销。')) onDelete(id)
  }

  function deleteAll() {
    if (archived.length > 0 && window.confirm(`确定永久删除全部 ${archived.length} 条已归档对话吗？此操作无法撤销。`)) onDeleteAll()
  }

  return <section className="workspace archive-workspace">
    <div className="archive-panel glass-strong">
      <div className="archive-panel-header"><div><span>ARCHIVE</span><h1>已归档对话</h1></div>{archived.length > 0 && <button className="delete-all" onClick={deleteAll}><Icon name="trash" size={16}/>全部删除</button>}</div>
      <div className="archive-view">
        <div className="archive-list">
          {archived.length === 0 ? <div className="archive-empty"><Icon name="database" size={25}/><b>暂无已归档对话</b><small>归档后的对话会显示在这里</small></div> : archived.map((conversation) => {
            const module = MODULES.find((item) => item.id === (conversation.type === 'film' ? 'video' : conversation.type))
            return <div className="archive-row" key={conversation.id}>
              <span className="archive-row-icon"><Icon name={module?.icon || 'spark'} size={16}/></span>
              <span><b>{conversationTitle(conversation)}</b></span>
              <div>
                <button title="恢复" aria-label="恢复" onClick={() => onRestore(conversation.id)}><Icon name="restore" size={15}/>恢复</button>
                <button className="delete" title="删除" aria-label="删除" onClick={() => deleteOne(conversation.id)}><Icon name="trash" size={15}/>删除</button>
              </div>
            </div>
          })}
        </div>
      </div>
    </div>
  </section>
}

function Topbar({ onMenu }) {
  return <header className="topbar">
    <button className="mobile-menu" onClick={onMenu}><Icon name="menu"/></button>
  </header>
}

const imageConversationRuns = new Map()

function ImageStudio({ conversation, onSave, imageMode, waterfallStorageKey, onUserUpdate, onRequireLogin }) {
  const skillState = useGenerationSkill('image')
  const conversationId = useRef(conversation?.id || crypto.randomUUID())
  const lastGeneratedImage = [...(conversation?.messages || [])].reverse().find((message) => message.role === 'assistant' && message.urls?.length)?.urls?.[0] || null
  const restoredEditImage = conversation && Object.hasOwn(conversation, 'editImage') ? conversation.editImage : lastGeneratedImage
  const [messages, setMessages] = useState(conversation?.messages || [])
  const [prompt, setPrompt] = useState('')
  const [ratio, setRatio] = useState(conversation?.ratio || DEFAULT_IMAGE_ASPECT_RATIO)
  const [model, setModel] = useState(() => availableImageModel(conversation?.imageModel))
  const [resolution, setResolution] = useState(() => imageResolutionForModel(conversation?.imageModel || DEFAULT_IMAGE_MODEL, conversation?.imageResolution || DEFAULT_IMAGE_RESOLUTION))
  const [quality, setQuality] = useState(() => imageQualityForModel(conversation?.imageModel || DEFAULT_IMAGE_MODEL, conversation?.imageQuality || DEFAULT_IMAGE_QUALITY))
  const [references, setReferences] = useState([])
  const [editImage, setEditImage] = useState(restoredEditImage)
  const [previewImage, setPreviewImage] = useState(null)
  const [loading, setLoading] = useState(conversation?.status === 'running')
  const [runningStartedAt, setRunningStartedAt] = useState(conversation?.runningStartedAt || null)
  const activeRequestRef = useRef(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const focusRef = useConversationFocus()
  const conversationScrollRef = useOpenConversationLatest(conversation?.id)
  const followLatestResult = useRef(false)

  function scrollToLatestResult() {
    followLatestResult.current = true
  }

  useLayoutEffect(() => {
    if (!followLatestResult.current || !conversationScrollRef.current) return
    conversationScrollRef.current.scrollTop = conversationScrollRef.current.scrollHeight
    followLatestResult.current = false
  }, [messages])

  useEffect(() => {
    if (!conversation || conversation.id !== conversationId.current) return
    if (conversation.status === 'running' && !activeRequestRef.current) {
      if (!conversation.imageTaskId && imageConversationRuns.has(conversationId.current)) {
        setMessages(conversation.messages || [])
        setLoading(true)
        setRunningStartedAt(conversation.runningStartedAt || null)
        return
      }
      if (conversation.imageTaskId) {
        activeRequestRef.current = true
        const run = imageConversationRuns.get(conversationId.current) || { taskId: conversation.imageTaskId }
        imageConversationRuns.set(conversationId.current, run)
        const isCurrent = () => imageConversationRuns.get(conversationId.current) === run
        setMessages(conversation.messages || [])
        setLoading(true)
        setRunningStartedAt(conversation.runningStartedAt || null)
        void waitForConversationImageTask(conversation.imageTaskId).then((result) => {
          if (!isCurrent()) return
          if (result.user) onUserUpdate(result.user)
          const urls = result.urls || []
          const nextEditImage = urls[0] || conversation.editImage || null
          const completedMessages = [...(conversation.messages || []), { role: 'assistant', urls, brandWarning: result.task?.slots?.find((s) => s.brandWarning)?.brandWarning, elapsedMs: Date.now() - new Date(conversation.runningStartedAt || Date.now()).getTime(), prompt: conversation.messages?.at(-1)?.content || '' }]
          setMessages(completedMessages)
          setEditImage(nextEditImage)
          onSave({ id: conversationId.current, type: 'image', messages: completedMessages, ratio: conversation.ratio || DEFAULT_IMAGE_ASPECT_RATIO, imageModel: conversation.imageModel || DEFAULT_IMAGE_MODEL, imageResolution: conversation.imageResolution || DEFAULT_IMAGE_RESOLUTION, imageQuality: imageQualityForModel(conversation.imageModel || DEFAULT_IMAGE_MODEL, conversation.imageQuality || DEFAULT_IMAGE_QUALITY), editImage: nextEditImage, status: 'idle', imageTaskId: null, runningStartedAt: null, unreadComplete: true })
        }).catch((err) => {
          if (!isCurrent()) return
          const failedMessages = [...(conversation.messages || []), { role: 'error', content: userError(err.message), elapsedMs: Date.now() - new Date(conversation.runningStartedAt || Date.now()).getTime(), failedAt: new Date().toISOString() }]
          setMessages(failedMessages)
          setError(userError(err.message))
          onSave({ id: conversationId.current, type: 'image', messages: failedMessages, ratio: conversation.ratio || DEFAULT_IMAGE_ASPECT_RATIO, imageModel: conversation.imageModel || DEFAULT_IMAGE_MODEL, imageResolution: conversation.imageResolution || DEFAULT_IMAGE_RESOLUTION, imageQuality: imageQualityForModel(conversation.imageModel || DEFAULT_IMAGE_MODEL, conversation.imageQuality || DEFAULT_IMAGE_QUALITY), editImage: conversation.editImage || null, status: 'idle', imageTaskId: null, runningStartedAt: null, unreadComplete: false })
        }).finally(() => { if (isCurrent()) { imageConversationRuns.delete(conversationId.current); activeRequestRef.current = false; setLoading(false); setRunningStartedAt(null) } })
        return
      }
      const failedAt = new Date().toISOString()
      const interruptedMessages = [...(conversation.messages || []), { role: 'error', content: '上次生成请求已中断，请重新发起。', failedAt }]
      setMessages(interruptedMessages)
      setLoading(false)
      setRunningStartedAt(null)
      setError('上次生成请求已中断，请重新发起。')
      onSave({ id: conversationId.current, type: 'image', messages: interruptedMessages, ratio: conversation.ratio || DEFAULT_IMAGE_ASPECT_RATIO, imageModel: conversation.imageModel || DEFAULT_IMAGE_MODEL, imageResolution: conversation.imageResolution || DEFAULT_IMAGE_RESOLUTION, imageQuality: imageQualityForModel(conversation.imageModel || DEFAULT_IMAGE_MODEL, conversation.imageQuality || DEFAULT_IMAGE_QUALITY), editImage: conversation.editImage || null, status: 'idle', runningStartedAt: null, unreadComplete: false })
      return
    }
    setMessages(conversation.messages || [])
    setLoading(conversation.status === 'running')
    setRunningStartedAt(conversation.runningStartedAt || null)
    const nextModel = availableImageModel(conversation.imageModel)
    setModel(nextModel)
    setResolution(imageResolutionForModel(nextModel, conversation.imageResolution))
    setQuality(imageQualityForModel(nextModel, conversation.imageQuality || DEFAULT_IMAGE_QUALITY))
    if (Object.hasOwn(conversation, 'editImage')) setEditImage(conversation.editImage)
  }, [conversation])

  useEffect(() => {
    if (loading) return undefined
    const failedMessages = messages.filter(isFailureMessage)
    if (!failedMessages.length) return undefined
    const cleanUp = () => {
      const nextMessages = withoutFailureMessages(messages)
      if (nextMessages.length === messages.length) return
      setMessages(nextMessages)
      onSave({ id: conversationId.current, type: 'image', messages: nextMessages, ratio, imageModel: model, imageResolution: resolution, imageQuality: quality, editImage, status: 'idle', runningStartedAt: null, unreadComplete: false })
    }
    const nextDeadline = Math.min(...failedMessages.map(failureDeadline))
    if (!nextDeadline || nextDeadline <= Date.now()) { cleanUp(); return undefined }
    const timer = window.setTimeout(cleanUp, nextDeadline - Date.now())
    return () => window.clearTimeout(timer)
  }, [editImage, loading, messages, model, onSave, quality, ratio, resolution])

  async function appendFiles(fileList) {
    const referenceLimit = (editImage ? 3 : 4) - (skillState.selected?.referenceCount || 0)
    const files = Array.from(fileList || []).slice(0, referenceLimit - references.length)
    const valid = files.filter(isSupportedImageFile)
    if (files.length && !valid.length) {
      setError('没有识别到可上传的图片，请使用 PNG、JPG、WebP 等格式')
      return
    }
    try {
      const encoded = await Promise.all(valid.map(async (file) => {
        const prepared = await compressImageForUpload(file)
        const source = await fileToDataUrl(prepared)
        return { name: prepared.name, src: source, backupSrc: source }
      }))
      setReferences((current) => [...current, ...encoded].slice(0, referenceLimit))
      if (encoded.length) setError('')
      void Promise.allSettled(encoded.map(async (reference) => ({ source: reference.src, url: (await uploadGoogleDriveImage({ source: reference.src, name: reference.name })).url }))).then((results) => {
        const replacements = new Map(results.filter((result) => result.status === 'fulfilled').map((result) => [result.value.source, result.value.url]))
        if (replacements.size) setReferences((current) => current.map((reference) => replacements.has(reference.src) ? { ...reference, src: replacements.get(reference.src) } : reference))
      })
    } catch (error) { setError(userError(error.message) || '图片读取失败') }
  }

  async function addFiles(event) {
    await appendFiles(event.target.files)
    event.target.value = ''
  }

  async function submit(customPrompt) {
    const text = (customPrompt || prompt).trim()
    if (!text) return
    if (references.length + (editImage ? 1 : 0) + (skillState.selected?.referenceCount || 0) > 4) { setError('所选 Skill 需要一张参考图位置，请先减少上传参考图'); return }
    const selectedRatio = normalizedImageRatio(model, resolution, ratio)
    const selectedQuality = imageQualityForModel(model, quality)
    if (selectedRatio !== ratio) setRatio(selectedRatio)
    if (selectedQuality !== quality) setQuality(selectedQuality)
    const previousRun = imageConversationRuns.get(conversationId.current)
    const run = { taskId: null }
    imageConversationRuns.set(conversationId.current, run)
    const isCurrent = () => imageConversationRuns.get(conversationId.current) === run
    if (previousRun?.taskId) void cancelWaterfallTask(previousRun.taskId).catch(() => {})
    const referenceSnapshot = references
    const editSnapshot = editImage
    const startedAt = new Date().toISOString()
    const userMessages = [...messages, { role: 'user', content: text, references: referenceSnapshot, editImage: editSnapshot }]
    activeRequestRef.current = true
    setMessages(userMessages)
    scrollToLatestResult()
    onSave({ id: conversationId.current, type: 'image', messages: userMessages, ratio: selectedRatio, imageModel: model, imageResolution: resolution, imageQuality: selectedQuality, editImage: editSnapshot, status: 'running', imageTaskId: null, runningStartedAt: startedAt, unreadComplete: false, activate: true })
    setPrompt(''); setReferences([]); setLoading(true); setRunningStartedAt(startedAt); setError('')
    const creditCost = imageCreditCost(model)
    onUserUpdate((current) => current ? { ...current, credits: Math.max(0, (current.credits ?? DEFAULT_DAILY_CREDITS) - creditCost) } : current)
    try {
      const requestPrompt = editSnapshot
        ? `请基于提供的第一张图片继续编辑。保持用户没有要求改变的主体、构图、风格、光影与细节，只执行这项修改：${text}`
        : text
      const created = await createConversationImageTask({
        prompt: requestPrompt, skillId: skillState.id,
        images: [...new Set([editSnapshot, ...referenceSnapshot.map((item) => item.src)].filter(Boolean))],
        aspectRatio: selectedRatio,
        model,
        resolution,
        quality: selectedQuality,
      })
      run.taskId = created.task.id
      if (!isCurrent()) { void cancelWaterfallTask(created.task.id).catch(() => {}); return }
      if (created.user) onUserUpdate(created.user)
      onSave({ id: conversationId.current, type: 'image', messages: userMessages, ratio: selectedRatio, imageModel: model, imageResolution: resolution, imageQuality: selectedQuality, editImage: editSnapshot, status: 'running', imageTaskId: created.task.id, runningStartedAt: startedAt, unreadComplete: false })
      const result = await waitForConversationImageTask(created.task.id)
      if (!isCurrent()) return
      if (result.user) onUserUpdate(result.user)
      const nextEditImage = result.urls[0] || null
      const elapsedMs = Date.now() - new Date(startedAt).getTime()
      const completedMessages = [...userMessages, { role: 'assistant', urls: result.urls, brandWarning: result.task?.slots?.find((s) => s.brandWarning)?.brandWarning, elapsedMs, prompt: text }]
      setMessages(completedMessages)
      scrollToLatestResult()
      setEditImage(nextEditImage)
      onSave({ id: conversationId.current, type: 'image', messages: completedMessages, ratio: selectedRatio, imageModel: model, imageResolution: resolution, imageQuality: selectedQuality, editImage: nextEditImage, status: 'idle', imageTaskId: null, runningStartedAt: null, unreadComplete: true })
    } catch (err) {
      if (!isCurrent()) return
      try {
        const { user: refreshedUser } = await getCurrentAccount()
        onUserUpdate(refreshedUser)
      } catch {
        onUserUpdate((current) => current ? { ...current, credits: (current.credits ?? DEFAULT_DAILY_CREDITS) + creditCost } : current)
      }
      if (!isCurrent()) return
      setError(userError(err.message))
      const failedMessages = [...userMessages, { role: 'error', content: userError(err.message), elapsedMs: Date.now() - new Date(startedAt).getTime(), failedAt: new Date().toISOString() }]
      setMessages(failedMessages)
      scrollToLatestResult()
      onSave({ id: conversationId.current, type: 'image', messages: failedMessages, ratio: selectedRatio, imageModel: model, imageResolution: resolution, imageQuality: selectedQuality, editImage: editSnapshot, status: 'idle', imageTaskId: null, runningStartedAt: null, unreadComplete: false })
    } finally { if (isCurrent()) { imageConversationRuns.delete(conversationId.current); activeRequestRef.current = false; setLoading(false); setRunningStartedAt(null) } }
  }

  const empty = messages.length === 0
  return <>
    {imageMode === 'waterfall' ? <WaterfallStudio skillState={skillState} storageKey={waterfallStorageKey} onUserUpdate={onUserUpdate} onRequireLogin={onRequireLogin}/> : <section className={`workspace with-image-mode ${empty ? 'empty' : ''}`}>
    <div className="conversation" ref={conversationScrollRef}>
      {empty ? <GenerationWelcome/> : <div className="message-list">
        {messages.map((message, index) => <ImageMessage key={index} message={message} focusRef={!loading && index === messages.length - 1 ? focusRef : null} onPreview={setPreviewImage}/>) }
        {loading && <div ref={focusRef}><LiveTaskStatus startedAt={runningStartedAt}/></div>}
        <div className="conversation-tail-space" aria-hidden="true"/>
      </div>}
    </div>
    <ImageComposer focusOnOpen={Boolean(conversation?.id)} skillState={skillState} prompt={prompt} setPrompt={setPrompt} ratio={ratio} setRatio={setRatio} model={model} setModel={setModel} resolution={resolution} setResolution={setResolution} quality={quality} setQuality={setQuality} references={references} setReferences={setReferences} editImage={editImage} fileRef={fileRef} addFiles={addFiles} appendFiles={appendFiles} submit={submit} loading={loading} error={error} onPreview={setPreviewImage}/>
    {previewImage && <ImagePreview url={previewImage.url || previewImage} urls={previewImage.urls} prompt={previewImage.prompt} onClose={() => setPreviewImage(null)}/>} 
    </section>}
  </>
}

function WaterfallStudio({ skillState, storageKey, onUserUpdate, onRequireLogin }) {
  const localSkillResumeAttempts = useRef(new Set())
  const dismissedFailureTaskIds = useRef(new Set())
  const sessionTaskIds = useRef(new Set())
  const isInitialTaskLoad = useRef(true)
  const [tasks, setTasks] = useState(() => loadWaterfallCache(storageKey).filter((task) => {
    if (!isFailedWaterfallTask(task)) return true
    dismissedFailureTaskIds.current.add(task.id)
    return false
  }))
  const [initialLoading, setInitialLoading] = useState(true)
  const [serverLoaded, setServerLoaded] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [total, setTotal] = useState(0)
  // Start with the latest history, then fetch earlier records in predictable
  // batches as the user scrolls upward.
  const [visibleLimit, setVisibleLimit] = useState(WATERFALL_HISTORY_PAGE_SIZE)
  const [prompt, setPrompt] = useState('')
  const [ratio, setRatio] = useState(DEFAULT_IMAGE_ASPECT_RATIO)
  const [model, setModel] = useState(DEFAULT_IMAGE_MODEL)
  const [resolution, setResolution] = useState(DEFAULT_IMAGE_RESOLUTION)
  const [quality, setQuality] = useState(DEFAULT_IMAGE_QUALITY)
  const [count, setCount] = useState(2)
  const [references, setReferences] = useState([])
  const selectedSkill = skillState.id
  const setSelectedSkill = skillState.select
  const [draggingFiles, setDraggingFiles] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [previewImage, setPreviewImage] = useState(null)
  const [expandedReferenceTaskIds, setExpandedReferenceTaskIds] = useState(() => new Set())
  const [refreshToken, setRefreshToken] = useState(0)
  const fileRef = useRef(null)
  const promptRef = useRef(null)
  const dragDepth = useRef(0)
  const historyLoadingMore = useRef(false)
  const resultsRef = useRef(null)
  const historyHeight = useRef(0)
  const sessionReferenceImages = useRef(new Map())
  const tasksRef = useRef(tasks)
  const openAtLatest = useRef(true)
  const followLatestTask = useRef(false)
  const selectedSkillDefinition = skillState.selected
  const referenceLimit = (model === MAIZI_GROK_MODEL ? 0 : [MAIZI_SUNBURST_MODEL, MAIZI_SR_MODEL].includes(model) ? 16 : 9) - (selectedSkillDefinition?.referenceCount || 0)

  useEffect(() => {
    tasksRef.current = tasks
    try {
      const next = compactWaterfallCache(tasks)
      const previous = JSON.parse(readWorkspaceStorage(storageKey) || 'null')
      if (JSON.stringify(previous?.tasks) !== JSON.stringify(next)) {
        writeWorkspaceStorage(storageKey, JSON.stringify({ savedAt: Date.now(), tasks: next }))
      }
    } catch { /* Keep in-memory history if local storage is unavailable. */ }
  }, [storageKey, tasks])

  useEffect(() => {
    if (!getAuthToken()) { setInitialLoading(false); return undefined }
    let active = true
    let timer
    const refresh = async () => {
      try {
        const result = await listWaterfallTasks(0, Math.min(300, visibleLimit))
        for (let offset = 300; active && offset < Math.min(visibleLimit, result.total); offset += 300) {
          const page = await listWaterfallTasks(offset, Math.min(300, visibleLimit - offset))
          result.tasks.push(...page.tasks)
        }
        if (!active) return
        setHistoryError('')
        setServerLoaded(true)
        if (result.user) onUserUpdate(result.user)
        const fetchedTasks = [...(result.tasks || [])].reverse().filter((task) => {
          const belongsToCurrentSession = sessionTaskIds.current.has(task.id) || sessionTaskIds.current.has(task.clientRequestId)
          if (belongsToCurrentSession) {
            sessionTaskIds.current.add(task.id)
            const retrySources = sessionReferenceImages.current.get(task.id) || sessionReferenceImages.current.get(task.clientRequestId)
            if (retrySources?.length) sessionReferenceImages.current.set(task.id, retrySources)
          }
          if (dismissedFailureTaskIds.current.has(task.id)) return false
          if (!isInitialTaskLoad.current || belongsToCurrentSession || !isFailedWaterfallTask(task)) return true
          dismissedFailureTaskIds.current.add(task.id)
          return false
        })
        for (const task of fetchedTasks) {
          if (task.slots?.some((slot) => slot.phase === 'needs-local-skill') && !localSkillResumeAttempts.current.has(task.id)) {
            localSkillResumeAttempts.current.add(task.id)
            void resumeLocalSkillTask(task).catch((error) => { if (active) setError(userError(error.message)) })
          }
        }
        setTasks((current) => {
          const currentById = new Map(current.map((task) => [task.id, task]))
          const freshestFetched = fetchedTasks.map((task) => {
            const local = currentById.get(task.id)
            if (local && (local.optimistic || local.status === 'running') && new Date(local.updatedAt || local.createdAt) > new Date(task.updatedAt || task.createdAt)) return local
            const fallbackReferences = task.referenceImages?.length ? task.referenceImages : local?.referenceImages?.length ? local.referenceImages : sessionReferenceImages.current.get(task.id)
            return fallbackReferences?.length ? { ...task, referenceImages: fallbackReferences } : task
          })
          const fetchedIds = new Set(freshestFetched.map((task) => task.id))
          const fetchedClientRequestIds = new Set(freshestFetched.map((task) => task.clientRequestId).filter(Boolean))
          // A task absent from the server is no longer running. Keeping it here
          // made expired records loop forever and made the Stop action return 404.
          const locallyActive = current.filter((task) => task.optimistic && !fetchedIds.has(task.id) && !fetchedClientRequestIds.has(task.id))
          const merged = [...freshestFetched, ...locallyActive].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
          const unchanged = merged.length === current.length && merged.every((task, index) => {
            const previous = current[index]
            if (!previous || task.id !== previous.id || task.updatedAt !== previous.updatedAt || task.status !== previous.status) return false
            return task.slots?.length === previous.slots?.length && task.slots.every((slot, slotIndex) => {
              const oldSlot = previous.slots[slotIndex]
              return oldSlot && slot.status === oldSlot.status && slot.url === oldSlot.url && slot.error === oldSlot.error && slot.logoRepairStatus === oldSlot.logoRepairStatus && slot.logoApplied === oldSlot.logoApplied && slot.brandWarning === oldSlot.brandWarning && slot.thumbnailUrl === oldSlot.thumbnailUrl
            })
          })
          return unchanged ? current : merged
        })
        isInitialTaskLoad.current = false
        setTotal(result.total || 0)
        // A waterfall task is asynchronous, so the result endpoint is the
        // source of truth.  Check active work frequently so a completed
        // upstream image replaces its loading card without a noticeable wait.
        if (active && (result.tasks || []).some((task) => task.status === 'running' || task.slots?.some((s) => ['queued', 'running'].includes(s.logoRepairStatus)))) timer = window.setTimeout(refresh, 1_000)
      } catch (err) {
        if (!active) return
        // A transient network failure must not stop polling an in-flight Logo
        // repair and leave its button disabled until the module is reopened.
        console.warn('瀑布流历史刷新失败', err)
        setHistoryError(userError(err.message) || '加载失败')
        timer = window.setTimeout(refresh, 3_000)
    } finally {
      historyLoadingMore.current = false
      if (active) setInitialLoading(false)
    }
    }
    refresh()
    return () => { active = false; window.clearTimeout(timer) }
  }, [onUserUpdate, refreshToken, storageKey, visibleLimit])

  useEffect(() => {
    const node = resultsRef.current
    if (!node) return
    if (!historyHeight.current) return
    node.scrollTop = node.scrollHeight - historyHeight.current
    historyHeight.current = 0
  }, [tasks.length])

  useLayoutEffect(() => {
    const shouldOpenAtLatest = openAtLatest.current && serverLoaded && tasks.length
    if ((!shouldOpenAtLatest && !followLatestTask.current) || !resultsRef.current) return
    resultsRef.current.scrollTop = resultsRef.current.scrollHeight
    if (shouldOpenAtLatest) openAtLatest.current = false
    followLatestTask.current = false
  }, [serverLoaded, tasks])


  useEffect(() => {
    const closeReferences = (event) => {
      if (event.target instanceof Element && !event.target.closest('.waterfall-reference-summary')) setExpandedReferenceTaskIds(new Set())
    }
    document.addEventListener('pointerdown', closeReferences)
    return () => document.removeEventListener('pointerdown', closeReferences)
  }, [])

  function scrollToLatestTask() {
    followLatestTask.current = true
  }

  function toggleTaskReferences(taskId) {
    setExpandedReferenceTaskIds((current) => {
      const next = new Set(current)
      if (next.has(taskId)) next.delete(taskId)
      else next.add(taskId)
      return next
    })
  }

  async function appendReferences(fileList) {
    const files = Array.from(fileList || []).slice(0, referenceLimit - references.length)
    const valid = files.filter(isSupportedImageFile)
    if (files.length && !valid.length) return setError('请选择 PNG、JPG、WebP 等图片文件')
    try {
      const encoded = await Promise.all(valid.map(async (file) => {
        const prepared = await compressImageForUpload(file)
        const source = await fileToDataUrl(prepared)
        return { name: prepared.name, src: source, backupSrc: source }
      }))
      setReferences((current) => [...current, ...encoded].slice(0, referenceLimit))
      if (encoded.length) setError('')
      void Promise.allSettled(encoded.map(async (reference) => ({ source: reference.src, url: (await uploadGoogleDriveImage({ source: reference.src, name: reference.name })).url }))).then((results) => {
        const replacements = new Map(results.filter((result) => result.status === 'fulfilled').map((result) => [result.value.source, result.value.url]))
        if (replacements.size) setReferences((current) => current.map((reference) => replacements.has(reference.src) ? { ...reference, src: replacements.get(reference.src) } : reference))
      })
    } catch (error) { setError(userError(error.message) || '图片读取失败') }
  }

  function appendGeneratedReference(source) {
    if (!source) return
    setReferences((current) => current.some((item) => item.src === source) ? current : [...current, { name: '已生成图片', src: source }].slice(0, referenceLimit))
    setError('')
  }

  async function submitTask() {
    if (!prompt.trim() || submitting) return
    if (!getAuthToken()) { onRequireLogin(); return }
    if (model === MAIZI_GROK_MODEL && (references.length || selectedSkillDefinition?.referenceCount)) { setError('Grok Imagine 2.0 T 仅支持文生图，请移除参考图或更换模型'); return }
    if (references.length > referenceLimit) { setError('已选 Skill 会占用 1 张参考图位置，请先移除一张参考图'); return }
    setSubmitting(true); setError(''); setInitialLoading(false)
    const referenceSnapshot = references.map((item) => item.src)
    const retryReferenceSnapshot = references.map((item) => item.backupSrc || item.src)
    const clientRequestId = `local-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const selectedRatio = normalizedImageRatio(model, resolution, ratio)
    if (selectedRatio !== ratio) setRatio(selectedRatio)
    const selectedQuality = imageQualityForModel(model, quality)
    if (selectedQuality !== quality) setQuality(selectedQuality)
    const request = { prompt: prompt.trim(), skillId: selectedSkill, images: referenceSnapshot, aspectRatio: selectedRatio, count, model, resolution, quality: selectedQuality, clientRequestId }
    const optimisticTask = createOptimisticWaterfallTask(request)
    sessionTaskIds.current.add(optimisticTask.id)
    if (retryReferenceSnapshot.length) sessionReferenceImages.current.set(optimisticTask.id, retryReferenceSnapshot)
    setTasks((current) => [...current, optimisticTask])
    scrollToLatestTask()
    setPrompt(''); setReferences([])
    try {
      const result = await createWaterfallTask(request)
      if (result.user) onUserUpdate(result.user)
      sessionTaskIds.current.add(result.task.id)
      if (retryReferenceSnapshot.length) sessionReferenceImages.current.set(result.task.id, retryReferenceSnapshot)
      const task = result.task.referenceImages?.length || !referenceSnapshot.length ? result.task : { ...result.task, referenceImages: referenceSnapshot }
      setTasks((current) => current.map((item) => item.id === optimisticTask.id ? task : item).filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index))
      setTotal((current) => current + 1)
      setRefreshToken((current) => current + 1)
    } catch (err) {
      // The Worker may have durably created the task before a gateway closes
      // the response. Keep its local card and reconcile it by client ID on
      // the next history refresh instead of reporting a false request error.
      if ([502, 503, 504].includes(err.status)) {
        setRefreshToken((current) => current + 1)
        return
      }
      setTasks((current) => current.map((item) => item.id === optimisticTask.id ? failedWaterfallTask(item, userError(err.message)) : item))
    }
    finally { setSubmitting(false) }
  }

  async function stopTask(id) {
    try {
      const result = await cancelWaterfallTask(id)
      if (result.user) onUserUpdate(result.user)
      setTasks((current) => current.map((task) => task.id === id ? result.task : task))
    } catch (err) {
      if (err.status === 404) {
        dismissedFailureTaskIds.current.add(id)
        setTasks((current) => current.filter((task) => task.id !== id))
        setError('该任务已失效，已从列表移除。')
        return
      }
      setError(userError(err.message))
    }
  }

  function editTask(task) {
    setPrompt(task.prompt || '')
    setRatio(normalizedImageRatio(task.model || DEFAULT_IMAGE_MODEL, task.resolution || DEFAULT_IMAGE_RESOLUTION, task.resolvedAspectRatio || task.aspectRatio || DEFAULT_IMAGE_ASPECT_RATIO))
    const nextModel = availableImageModel(task.model)
    setModel(nextModel)
    setResolution(imageResolutionForModel(nextModel, task.resolution))
    setQuality(imageQualityForModel(nextModel, task.quality || DEFAULT_IMAGE_QUALITY))
    setCount(task.count || 2)
    setSelectedSkill(task.skillSnapshot?.id || task.skillId || '')
    const editableReferences = task.skillSnapshot?.referenceCount ? (task.referenceImages || []).slice(0, -task.skillSnapshot.referenceCount) : task.referenceImages || []
    setReferences(editableReferences.map((src, index) => ({ name: `参考图 ${index + 1}`, src })))
    setError('')
    window.requestAnimationFrame(() => promptRef.current?.focus())
  }

  function generateAgain(task) {
    if (task.model && !IMAGE_MODEL_OPTIONS.some((item) => item.value === canonicalImageModel(task.model))) { editTask(task); setError('原模型已移除，请选择可用模型后重新生成'); return }
    if (!getAuthToken()) { onRequireLogin(); return }
    const retrySources = sessionReferenceImages.current.get(task.id) || task.referenceImages || []
    const request = {
      prompt: task.prompt,
      skillId: task.skillSnapshot?.id || task.skillId || '', retryOf: /^[a-f0-9-]{36}$/i.test(task.id) ? task.id : undefined,
      knowledge: task.knowledgeSelection || null,
      images: retrySources.map(waterfallReferenceForRequest),
      aspectRatio: task.resolvedAspectRatio || task.aspectRatio || DEFAULT_IMAGE_ASPECT_RATIO,
      count: task.count || 2,
      model: availableImageModel(task.model),
      resolution: imageResolutionForModel(task.model || DEFAULT_IMAGE_MODEL, task.resolution || DEFAULT_IMAGE_RESOLUTION),
      quality: imageQualityForModel(task.model || DEFAULT_IMAGE_MODEL, task.quality || DEFAULT_IMAGE_QUALITY),
    }
    const optimisticTask = createOptimisticWaterfallTask({ ...request, resolvedAspectRatio: task.resolvedAspectRatio })
    sessionTaskIds.current.add(optimisticTask.id)
    if (retrySources.length) sessionReferenceImages.current.set(optimisticTask.id, retrySources)
    setError(''); setInitialLoading(false)
    setTasks((current) => [...current, optimisticTask])
    scrollToLatestTask()
    // Submitting is deliberately detached from this button.  The new task is
    // already visible and the user may immediately submit another one.
    void createWaterfallTask({ ...request, clientRequestId: optimisticTask.id }).then((result) => {
      if (result.user) onUserUpdate(result.user)
      sessionTaskIds.current.add(result.task.id)
      if (retrySources.length) sessionReferenceImages.current.set(result.task.id, retrySources)
      setTasks((current) => current.map((item) => item.id === optimisticTask.id ? result.task : item).filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index))
      setTotal((current) => current + 1)
      setRefreshToken((current) => current + 1)
    }).catch((err) => {
      // A gateway timeout can occur after the Worker has already accepted the
      // task and started its upstream jobs.  Do not turn that into a false
      // red failure or remove the new card; the next task refresh resolves it
      // from the server's source of truth.
      if ([502, 503, 504].includes(err.status)) {
        setRefreshToken((current) => current + 1)
        return
      }
      setTasks((current) => current.map((item) => item.id === optimisticTask.id ? failedWaterfallTask(item, `再次生成失败：${userError(err.message) || '请求未完成，请稍后重试'}`) : item))
    })
  }

  function handleScroll(event) {
    const top = event.currentTarget.scrollTop
    if (top > 240 || visibleLimit >= total || historyLoadingMore.current) return
    historyLoadingMore.current = true
    historyHeight.current = event.currentTarget.scrollHeight
    setVisibleLimit((current) => Math.min(current + WATERFALL_HISTORY_PAGE_SIZE, total))
  }

  async function handleDrop(event) {
    event.preventDefault(); dragDepth.current = 0; setDraggingFiles(false)
    const generatedImage = event.dataTransfer?.getData(GENERATED_IMAGE_DRAG_TYPE)
    if (generatedImage) {
      appendGeneratedReference(generatedImage)
      return
    }
    await appendReferences(droppedFiles(event.dataTransfer))
  }

  const visibleTasks = tasks.filter((task) => task.status === 'running' || task.status === 'cancelled' || isFailedWaterfallTask(task) || (task.slots || []).some((slot) => slot.status === 'succeeded'))
  const showWelcome = !initialLoading && !historyError && visibleTasks.length === 0 && total === 0
  return <section className={`workspace waterfall-workspace${showWelcome ? ' empty' : ''}`}>
    <div className="conversation waterfall-results" ref={resultsRef} onScroll={handleScroll}>
      {historyError && <p role="status" className="composer-note error">批量生图历史暂时无法加载，正在重试。{historyError}</p>}
      {initialLoading && !visibleTasks.length ? <div className="waterfall-initial-loading" aria-label="加载任务"><i/><i/><i/></div> : showWelcome ? <div className="welcome text-welcome">
        <div className="text-orb" aria-hidden="true"><Icon name="image" size={38}/></div>
        <div className="eyebrow">BATCH IMAGE CREATION</div><h1>批量生图</h1>
        <p>描述或上传参考图，一次生成多张图片，也可以连续提交多组任务。</p>
      </div> : <div className="waterfall-task-list">
        {visibleTasks.length === 0 && visibleLimit < total && <button className="secondary-button" type="button" onClick={() => setVisibleLimit((count) => Math.min(count + WATERFALL_HISTORY_PAGE_SIZE, total))}>加载更早的生图记录</button>}
        {visibleTasks.map((task) => {
          const referenceImages = task.referenceImages || []
          const referencesExpanded = expandedReferenceTaskIds.has(task.id)
          const visibleSlots = (task.slots || []).filter((slot) => slot.status === 'running' || slot.status === 'succeeded')
          const referenceThumbnails = referenceImages.map(waterfallThumbnailUrl)
          return <article className="waterfall-task" key={task.id}>
          <header><div className="waterfall-task-leading">{referenceImages.length > 0 && <div className="waterfall-reference-summary"><button type="button" onClick={() => toggleTaskReferences(task.id)} aria-expanded={referencesExpanded} aria-label={`${referencesExpanded ? '收起' : '展开'}参考图`} title={`${referencesExpanded ? '收起' : '展开'}参考图`}><span className="waterfall-reference-stack" aria-hidden="true">{referenceThumbnails.slice(0, 3).map((url, index) => <QuietReferenceImage src={url} key={`${url}-${index}`}/>)}</span></button>{referencesExpanded && <div className="waterfall-reference-list">{referenceImages.map((url, index) => <button type="button" key={`${url}-${index}`} onClick={() => setPreviewImage({ url: referenceThumbnails[index], prompt: task.prompt })} aria-label={`预览参考图 ${index + 1}`}><QuietReferenceImage src={referenceThumbnails[index]}/></button>)}</div>}</div>}<div className="waterfall-task-info"><div className="waterfall-prompt-line"><b>{task.restoredHistory ? "已恢复的生图记录" : task.prompt}</b>{!task.restoredHistory && <button type="button" aria-label="复制提示词" title="复制提示词" onClick={() => navigator.clipboard.writeText(task.prompt)}><Icon name="copy" size={14}/></button>}</div><small>{task.skillSnapshot?.title && `${task.skillSnapshot.title} · `}{new Date(task.createdAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {task.restoredHistory ? "原提示词和生成参数缺失" : `${imageModelLabel(task.model)} · ${task.resolvedAspectRatio || task.aspectRatio || DEFAULT_IMAGE_ASPECT_RATIO} · ${waterfallPixelSize(task)}`}</small></div></div>{task.restoredHistory ? null : task.status === 'running' ? !task.optimistic && <div className="waterfall-task-actions"><button type="button" onClick={() => editTask(task)}>编辑</button><button className="stop" type="button" onClick={() => stopTask(task.id)}>停止</button></div> : <div className="waterfall-task-actions">{isFailedWaterfallTask(task) && <span className="waterfall-task-status failed" title={task.error || task.slots?.find((slot) => slot.error)?.error || '生成失败'}>生图失败</span>}{task.status === 'cancelled' && <span className="waterfall-task-status cancelled">已取消任务</span>}<button type="button" onClick={() => editTask(task)}>重新编辑</button><button type="button" onClick={() => generateAgain(task)}>再次生成{IMAGE_MODEL_OPTIONS.some(({ value }) => value === canonicalImageModel(task.model || DEFAULT_IMAGE_MODEL)) ? ` · ${imageCreditCost(task.model || DEFAULT_IMAGE_MODEL, task.count || 2)} 分` : ''}</button></div>}</header>
          {visibleSlots.length > 0 && <div className={`waterfall-grid count-${visibleSlots.length}`}>{visibleSlots.map((slot) => <div className={`waterfall-slot ${slot.status}`} style={{ aspectRatio: (task.resolvedAspectRatio || task.aspectRatio || DEFAULT_IMAGE_ASPECT_RATIO).replace(/[:x]/, ' / ') }} key={slot.index}>
            {slot.status === 'running' && slot.phase === 'needs-local-skill' && <div className="waterfall-brand-progress" role="status">等待本机 Skill 文件，请在发现 Skill → 已安装中重新下载</div>}{slot.status === 'running' && slot.phase === 'brand-logo' && <div className="waterfall-brand-progress" role="status">检查Logo并合成原图…</div>}{slot.status === 'succeeded' && slot.url ? <WaterfallResultImage slot={slot} prompt={task.prompt} urls={visibleSlots.filter((item) => item.status === 'succeeded' && item.url).map((item) => waterfallThumbnailUrl(item.url))} thumbnails={Object.fromEntries(visibleSlots.filter(item => item.status === 'succeeded' && item.url).map(item => [waterfallThumbnailUrl(item.url), waterfallDisplayUrl(item)]))} onPreview={setPreviewImage} onRetryLogo={async () => { try { await retryWaterfallLogo(task.id, slot.index); setRefreshToken((v) => v + 1) } catch (err) { setError(userError(err.message)) } }}/> : <div className="bubble-loader" aria-label="生成中"><i/><i/><i/></div>}
          </div>)}</div>}
        </article>})}
      </div>}
    </div>
    <div className="waterfall-composer-wrap">
      <div className={`composer waterfall-composer glass-strong ${draggingFiles ? 'is-dragging-files' : ''}`} onDragEnter={(event) => { if (hasSupportedDrag(event.dataTransfer)) { event.preventDefault(); dragDepth.current += 1; setDraggingFiles(true) } }} onDragOver={(event) => { if (hasSupportedDrag(event.dataTransfer)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' } }} onDragLeave={(event) => { event.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDraggingFiles(false) }} onDrop={handleDrop}>
        {draggingFiles && <div className="image-drop-zone" aria-hidden="true"><b>松开以上传参考图</b><small>最多 {referenceLimit} 张</small></div>}
        {references.length > 0 && <ReferenceStrip references={references} setReferences={setReferences} onPreview={setPreviewImage} thumbnail={waterfallThumbnailUrl}/>}
        {selectedSkillDefinition && <div className="waterfall-selected-skill"><Icon name="spark" size={14}/><b>{selectedSkillDefinition.title}</b><span>{selectedSkillDefinition.summary}</span><button type="button" onClick={() => setSelectedSkill('')} aria-label="移除已选 Skill"><Icon name="x" size={13}/></button></div>}
        <textarea ref={promptRef} value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.nativeEvent.isComposing) { event.preventDefault(); submitTask() } }} placeholder="描述这一组图片…" rows="2"/>
        <div className="composer-tools"><div className="tool-group">
          <button className="tool-button reference-add" type="button" onClick={() => fileRef.current?.click()} disabled={references.length >= referenceLimit}><Icon name="plus" size={18}/></button><input ref={fileRef} type="file" hidden multiple accept="image/*" onChange={async (event) => { await appendReferences(event.target.files); event.target.value = '' }}/>
          <ComposerSelect label="生图模型" value={model} options={IMAGE_MODEL_OPTIONS} onChange={(nextModel) => { const nextResolution = supportsImageResolution(nextModel) ? '2k' : '1k'; setModel(nextModel); setResolution(nextResolution); setQuality((current) => imageQualityForModel(nextModel, current)); setRatio((current) => normalizedImageRatio(nextModel, nextResolution, current)) }}/>
          <ImageSettings model={model} ratio={ratio} ratios={imageRatioOptions(model, resolution)} onRatio={setRatio} resolution={resolution} onResolution={(nextResolution) => { setResolution(nextResolution); setRatio((current) => normalizedImageRatio(model, nextResolution, current)) }} quality={quality} onQuality={setQuality} count={count} onCount={setCount}/>
          <GenerationSkillPicker target="image" state={skillState}/>
          <KnowledgeContext tool="image"/>
        </div><div className="generation-submit"><span className="generation-credit-cost">消耗 <b>{imageCreditCost(model, count)}</b> 分</span><button className="send-button" type="button" aria-label={submitting ? '提交中' : `生成，消耗 ${imageCreditCost(model, count)} 积分`} onClick={submitTask} disabled={!prompt.trim() || submitting}><Icon name="arrowUp" size={18}/></button></div></div>
      </div>
      {error && <small className="composer-note error">{error}{error.includes('Google Drive 授权已失效') && <button className="drive-reconnect" type="button" onClick={() => { void reconnectGoogleDrive().catch((err) => setError(userError(err.message) || '无法打开 Google Drive 授权页面')) }}>重新连接 Google Drive</button>}</small>}
    </div>
    {previewImage && <ImagePreview url={previewImage.url || previewImage} urls={previewImage.urls} thumbnails={previewImage.thumbnails} prompt={previewImage.prompt} onClose={() => setPreviewImage(null)}/>}
  </section>
}

function UserMessage({ content, images = [], files = [], messageRef, onPreview, protectedImages = false }) {
  return <div ref={messageRef} className="user-message-group">
    {images.length > 0 && <div className="message-refs">{images.map((item, index) => <button type="button" onClick={() => onPreview(item.src)} aria-label={`预览图片 ${index + 1}`} key={`${item.name || item.src}-${index}`}>{protectedImages ? <QuietReferenceImage src={item.src}/> : <img src={item.src} alt={item.name || '参考图'}/>}</button>)}</div>}
    {(content || files.length > 0) && <div className="user-message">
      {files.length > 0 && <div className="text-attachment-list">{files.map((file, index) => <span key={file.name + index}><Icon name="book" size={14}/>{file.name}</span>)}</div>}
      {content && <div className="user-message-content">{content}</div>}
    </div>}
    {content && <div className="user-message-actions"><MessageCopyButton content={content}/></div>}
  </div>
}

function ImageMessage({ message, focusRef, onPreview }) {
  if (message.role === 'user') return <UserMessage messageRef={focusRef} content={message.content} images={(message.references || []).filter(item => item.src)} onPreview={onPreview}/>
  if (message.role === 'error') return <div ref={focusRef} className="error-message"><span><b>生成失败{message.elapsedMs != null ? ` · 耗时 ${formatElapsed(message.elapsedMs)}` : ''}</b>{message.content}</span></div>
  return <div ref={focusRef} className="assistant-turn">{message.elapsedMs != null && <div className="task-elapsed">耗时 {formatElapsed(message.elapsedMs)}</div>}
    <div className={`generated-grid ${message.urls.length === 1 ? 'single' : ''}`}>{message.urls.map((url, index) => <figure key={url}><button className="image-preview-trigger" onClick={() => onPreview({ url, urls: message.urls, prompt: message.prompt })} aria-label={`预览生成图片 ${index + 1}`}><img src={url} alt={`AI 生成结果 ${index + 1}`} loading="lazy" decoding="async" draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = 'copy'; event.dataTransfer.setData(GENERATED_IMAGE_DRAG_TYPE, url); event.dataTransfer.setData('text/uri-list', url) }}/></button></figure>)}</div>
    {message.brandWarning && <div className="image-brand-warning" role="status">{message.brandWarning}</div>}
  </div>
}

function TextUserMessage({ message, messageRef, onPreview }) {
  const images = (message.attachments || []).filter((file) => file.kind === 'image' && file.src)
  const files = (message.attachments || []).filter((file) => file.kind !== 'image')
  return <UserMessage messageRef={messageRef} content={message.content} images={images} files={files} onPreview={onPreview} protectedImages/>
}

function ReferenceStrip({ references, setReferences, onPreview, thumbnail = (src) => src }) {
  const draggedIndex = useRef(null)
  const [draggingIndex, setDraggingIndex] = useState(null)
  const [targetIndex, setTargetIndex] = useState(null)

  function resetDrag() {
    draggedIndex.current = null
    setDraggingIndex(null)
    setTargetIndex(null)
  }

  function moveReference(from, to) {
    setReferences((current) => {
      if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length) return current
      const next = [...current]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }

  return <div className="reference-strip sortable-reference-strip" aria-label="参考图，拖动可调整顺序">
    {references.map((item, index) => <div key={item.name + index} className={`${draggingIndex === index ? 'is-sorting' : ''} ${targetIndex === index && draggingIndex !== index ? 'is-sort-target' : ''}`}
      draggable
      onDragStart={(event) => {
        event.stopPropagation()
        draggedIndex.current = index
        setDraggingIndex(index)
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('application/x-dgen-reference-order', String(index))
      }}
      onDragEnter={(event) => {
        if (draggedIndex.current === null) return
        event.preventDefault()
        event.stopPropagation()
        setTargetIndex(index)
      }}
      onDragOver={(event) => {
        if (draggedIndex.current === null) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'move'
      }}
      onDrop={(event) => {
        if (draggedIndex.current === null) return
        event.preventDefault()
        event.stopPropagation()
        moveReference(draggedIndex.current, index)
        resetDrag()
      }}
      onDragEnd={resetDrag}>
      <button type="button" className="reference-preview" title={`参考图 ${index + 1} · 拖动排序，点击预览；Alt + 方向键移动`} onClick={() => onPreview(thumbnail(item.src))} aria-label={`预览参考图 ${index + 1}，可拖动排序`} onKeyDown={(event) => {
        if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
        event.preventDefault()
        const nextIndex = index + (event.key === 'ArrowLeft' ? -1 : 1)
        if (nextIndex < 0 || nextIndex >= references.length) return
        const strip = event.currentTarget.closest('.reference-strip')
        moveReference(index, nextIndex)
        strip?.querySelectorAll('.reference-preview')[nextIndex]?.focus()
      }}><QuietReferenceImage src={thumbnail(item.src)}/></button>
      <span className="reference-order" aria-hidden="true">{index + 1}</span>
      <button type="button" className="reference-remove" draggable={false} onDragStart={(event) => event.preventDefault()} onClick={() => setReferences((current) => current.filter((_, i) => i !== index))} aria-label={`移除参考图 ${index + 1}`}><Icon name="x" size={13}/></button>
    </div>)}
  </div>
}

function ImageComposer({ focusOnOpen, skillState, prompt, setPrompt, ratio, setRatio, model, setModel, resolution, setResolution, quality, setQuality, references, setReferences, editImage, fileRef, addFiles, appendFiles, submit, loading, error, onPreview }) {
  const [draggingFiles, setDraggingFiles] = useState(false)
  const dragDepth = useRef(0)

  function handleDragEnter(event) {
    if (!hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    dragDepth.current += 1
    setDraggingFiles(true)
  }

  function handleDragOver(event) {
    if (!hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event) {
    if (!hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDraggingFiles(false)
  }

  async function handleDrop(event) {
    event.preventDefault()
    dragDepth.current = 0
    setDraggingFiles(false)
    const generatedImage = event.dataTransfer?.getData(GENERATED_IMAGE_DRAG_TYPE)
    if (generatedImage) {
      const referenceLimit = (editImage ? 3 : 4) - (skillState.selected?.referenceCount || 0)
      setReferences((current) => current.some((item) => item.src === generatedImage) ? current : [...current, { name: '已生成图片', src: generatedImage }].slice(0, referenceLimit))
      return
    }
    await appendFiles(droppedFiles(event.dataTransfer))
  }

  return <div className="composer-wrap">
    <div className={`composer glass-strong ${draggingFiles ? 'is-dragging-files' : ''}`} onDragEnter={handleDragEnter} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
      {draggingFiles && <div className="image-drop-zone" aria-hidden="true"><span><Icon name="plus" size={16}/></span><b>松开以上传图片</b><small>支持多张</small></div>}
        {references.length > 0 && <ReferenceStrip references={references} setReferences={setReferences} onPreview={onPreview}/>}
      <textarea autoFocus={focusOnOpen} value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }} placeholder="描述你想生成的画面…" rows="2" />
      <div className="composer-tools">
        <div className="tool-group">
          <button className="tool-button reference-add" title="添加参考图" aria-label="添加参考图" onClick={() => fileRef.current?.click()} disabled={references.length >= (editImage ? 3 : 4) - (skillState.selected?.referenceCount || 0)}><Icon name="plus" size={18}/></button>
          <input ref={fileRef} type="file" hidden accept="image/*" multiple onChange={addFiles}/>
          <ComposerSelect label="生图模型" value={model} options={[...IMAGE_MODEL_OPTIONS, { value: MAIZI_SUNBURST_MODEL, label: 'Image 2.6 Sunburst' }, { value: MAIZI_SR_MODEL, label: 'Image 2.6 Sunburst SR' }]} onChange={(nextModel) => { const nextResolution = supportsImageResolution(nextModel) ? '2k' : '1k'; setModel(nextModel); setResolution(nextResolution); setQuality((current) => imageQualityForModel(nextModel, current)); setRatio((current) => normalizedImageRatio(nextModel, nextResolution, current)) }}/>
          <ImageSettings model={model} ratio={ratio} ratios={imageRatioOptions(model, resolution)} onRatio={setRatio} resolution={resolution} onResolution={(nextResolution) => { setResolution(nextResolution); setRatio((current) => normalizedImageRatio(model, nextResolution, current)) }} quality={quality} onQuality={setQuality}/>
          <GenerationSkillPicker target="image" state={skillState}/><KnowledgeContext tool="image"/>
        </div>
        <div className="generation-submit"><span className="generation-credit-cost">消耗 <b>{imageCreditCost(model)}</b> 分</span><button className="send-button" aria-label={loading ? `重新生成，消耗 ${imageCreditCost(model)} 积分` : `生成，消耗 ${imageCreditCost(model)} 积分`} onClick={() => submit()} disabled={!prompt.trim()}><Icon name="arrowUp" size={18}/></button></div>
      </div>
    </div>
    {error && <small className="composer-note error">{error}</small>}
  </div>
}

function extractChatHtmlBody(source) {
  // Template contents are inert: attachments are never mounted or executed.
  const template = document.createElement('template')
  template.innerHTML = source
  const fragment = template.content
  fragment.querySelectorAll('head, title, style, script, template, svg, [aria-hidden="true"]').forEach(node => node.remove())
  fragment.querySelectorAll('br').forEach(node => node.replaceWith('\n'))
  fragment.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, tr, div, section, article, pre, blockquote').forEach(node => node.append('\n'))
  fragment.querySelectorAll('th, td').forEach(node => node.append('\t'))
  const text = fragment.textContent.split('\n').map(line => line.trim()).filter(Boolean).join('\n')
  return text
}

const isChatHtmlFile = (file) => /\.html?$/i.test(file.name) || file.type === 'text/html'

const NEW_CHAT_SHORTCUTS = [
  { prompt: HTML_PRESENTATION_SHORTCUT, detail: '输入主题或上传材料' },
  { prompt: '帮我生成品牌社区营销方案', detail: '按品牌和社区场景策划', skillId: 'community-proposal-generator' },
  { prompt: '帮我把图片转成可编辑 PPT', detail: '接着上传一张参考图片', skillId: 'image-to-editable-ppt' },
]

function TextStudio({ type, conversation, onSave, user, onUserUpdate }) {
  const chatInputRef = useRef(null)
  const brandScope = scopedBrand(user)
  const chatSkill = useGenerationSkill('chat')
  const [activitySkillId, setActivitySkillId] = useState('')
  const activitySkills = chatSkill.skills.filter(skill => skill.targets?.includes('chat') && skill.id !== 'image-to-editable-ppt')
  const activitySkill = { ...chatSkill, id: activitySkillId, skills: activitySkills, selected: activitySkills.find(skill => skill.id === activitySkillId), select: setActivitySkillId }
  const [chatKnowledge, setChatKnowledge] = useState({})
  const copy = MODULE_COPY[type]
  const conversationId = useRef(conversation?.id || crypto.randomUUID())
  const activityImages = useActivityImages(conversationId.current, type === 'strategy')
  const [runtime] = useState(() => textTaskRuntime(conversationId.current, validTextMessages(conversation?.messages)))
  const [messages, setMessages] = useState(() => runtime.messages.current)
  const [activityContext, setActivityContext] = useState(() => { try { return { ...DEFAULT_ACTIVITY, ...(conversation?.activityContext || JSON.parse(readWorkspaceStorage(`dgen-activity:${getAuthToken().slice(-12)}:${conversation?.id || "new"}`)) || {}) } } catch { return DEFAULT_ACTIVITY } })
  const [textModels, setTextModels] = useState(null)
  const [selectedTextModel, setSelectedTextModel] = useState('gemini-3.7-flash')
  const usesTextModel = type !== 'compliance' && !(type === 'strategy' && activityContext.format === 'image')
  useEffect(() => {
    if (!usesTextModel) return
    const controller = new AbortController()
    const refresh = async () => {
      try {
        const result = await fetchTextModels(controller.signal)
        if (!controller.signal.aborted) setTextModels(result.allModels || result.models)
      } catch {
        if (!controller.signal.aborted) setTextModels(current => current ?? [])
      }
    }
    void refresh()
    const timer = setInterval(refresh, 60_000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [usesTextModel])
  const allTextModels = textModels || []
  const availableTextModels = allTextModels.filter(model => !model.disabled)
  const textModel = availableTextModels.some(({ value }) => value === selectedTextModel)
    ? selectedTextModel
    : availableTextModels[0]?.value || ''
  useEffect(() => {
    if (type !== 'strategy') return
    try {
      writeWorkspaceStorage(`dgen-activity:${getAuthToken().slice(-12)}:${conversation?.id || "new"}`, JSON.stringify(activityContext))
    } catch { /* Conversation history persists the context separately. */ }
  }, [activityContext, type])
  const activityDraftKey = `dgen-activity-draft:${getAuthToken().slice(-12)}:${brandScope || "all"}:${conversation?.id || "new"}`
  const [input, setInput] = useState(() => type === 'strategy' ? readWorkspaceStorage(activityDraftKey) || '' : '')
  useEffect(() => {
    if (type === 'strategy') writeWorkspaceStorage(activityDraftKey, input)
  }, [activityDraftKey, input, type])
  const [attachments, setAttachments] = useState([])
  const hasChatHtml = type === 'chat' && attachments.some((file) => file.mime === 'text/html')
  const [attachmentError, setAttachmentError] = useState('')
  const [brand, setBrand] = useState(conversation?.brand === 'general' ? '' : conversation?.brand || '')
  const webSearch = type === 'strategy'
  const [draggingComplianceFiles, setDraggingComplianceFiles] = useState(false)
  const [previewImage, setPreviewImage] = useState(null)
  const [runningRequests, setRunningRequests] = useState(() => [...runtime.active.entries()].map(([id, task]) => ({ id, ...(typeof task === 'string' ? { startedAt: task } : task) })))
  const messagesRef = runtime.messages
  const activeRequestsRef = useRef(runtime.active)
  const uploadingImageAttachmentsRef = useRef(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const complianceFileRef = useRef(null)
  const complianceDragDepth = useRef(0)
  const focusRef = useConversationFocus()
  const conversationScrollRef = useOpenConversationLatest(conversation?.id)
  const followLatestResult = useRef(false)

  function scrollToLatestResult() {
    followLatestResult.current = true
  }

  function updateMessages(nextMessages) {
    messagesRef.current = nextMessages
    setMessages(nextMessages)
  }

  function activeTaskSnapshot() {
    return [...activeRequestsRef.current.entries()].map(([id, task]) => ({ id, ...(typeof task === 'string' ? { startedAt: task } : task) }))
  }

  function startTask(id, startedAt, details = {}) {
    activeRequestsRef.current.set(id, { startedAt, ...details })
    setRunningRequests(activeTaskSnapshot())
  }

  async function imageReply(id) {
    const result = await waitForConversationImageTask(id)
    if (result.user) onUserUpdate(result.user)
    return { urls: result.urls }
  }

  function finishTask(id) {
    activeRequestsRef.current.delete(id)
    const nextTasks = activeTaskSnapshot()
    setRunningRequests(nextTasks)
    return nextTasks
  }

  function saveTaskState(nextMessages, { unreadComplete = false, activate = false } = {}) {
    const activeTasks = activeTaskSnapshot()
    onSave({
      id: conversationId.current,
      type,
      messages: nextMessages,
      brand,
      webSearch,
      ...(type === 'strategy' ? { activityContext } : {}),
      status: activeTasks.length ? 'running' : 'idle',
      runningStartedAt: activeTasks[0]?.startedAt || null,
      textTasks: activeTasks,
      unreadComplete,
      activate,
    })
  }

  useLayoutEffect(() => {
    if (!followLatestResult.current || !conversationScrollRef.current) return
    conversationScrollRef.current.scrollTop = conversationScrollRef.current.scrollHeight
    followLatestResult.current = false
  }, [messages])

  useEffect(() => {
    if (!conversation || conversation.id !== conversationId.current) return
    if (conversation.status === 'running' && activeRequestsRef.current.size === 0 && conversation.textTasks?.length) {
      updateMessages(validTextMessages(conversation.messages))
      for (const task of conversation.textTasks) {
        if (task.marketSkill) {
          updateMessages([...messagesRef.current, { role: 'error', content: 'Skill 操作已中断，请重试', failedAt: new Date().toISOString() }])
          continue
        }
        startTask(task.id, task.startedAt, { activityContext: task.activityContext, imageTaskId: task.imageTaskId, layoutSkillId: task.layoutSkillId, htmlConversion: task.htmlConversion })
        void (task.imageTaskId ? imageReply(task.imageTaskId) : waitForTextTask(type === 'compliance' ? 'compliance' : 'text', task.id)).then(async (result) => {
          if (task.htmlConversion && !extractPresentation(result.content)) throw new Error('HTML 生成不完整，请重新生成')
          if (!messagesRef.current.some((message) => message.taskId === task.id)) {
            updateMessages([...messagesRef.current, { role: 'assistant', taskId: task.id, htmlConversion: task.htmlConversion, complianceBrand: conversation.brand, content: result.content, urls: result.urls, layoutSkillId: task.layoutSkillId, pptTaskId: result.pptTaskId, skillSnapshot: result.skillSnapshot, sources: result.sources || [], elapsedMs: Date.now() - new Date(task.startedAt).getTime() }])
          }
          if (!task.htmlConversion && type === 'strategy' && (task.activityContext || conversation.activityContext)?.format === 'content') {
            const pages = activityContentPages(result.content)
            if (!pages.length) setAttachmentError('文案已生成，但配图脚本未返回有效结构。请让 AI 补充逐页配图脚本后重试。')
            await Promise.all(pages.map((page, index) => activityImages.create(page.prompt, { ...(task.activityContext || conversation.activityContext), format: 'image', pageTitle: `图文第${index + 1}页 · ${page.title}` }, `${task.id}-page-${index + 1}`)))
          }
        }).catch((error) => {
          if (!messagesRef.current.some((message) => message.taskId === task.id)) updateMessages([...messagesRef.current, { role: 'error', taskId: task.id, content: userError(error.message), failedAt: new Date().toISOString() }])
        }).finally(() => {
          finishTask(task.id)
          saveTaskState(messagesRef.current, { unreadComplete: true })
        })
      }
      if (conversation.textTasks.some(task => task.marketSkill)) saveTaskState(messagesRef.current)
      return
    }
    if (conversation.status === 'running' && activeRequestsRef.current.size === 0 && !conversation.textTasks?.length) {
      const legacyMessages = [...validTextMessages(conversation.messages), { role: 'error', content: '此旧任务未保存可恢复的任务编号，无法继续查询。请重新发送原消息。', failedAt: new Date().toISOString() }]
      updateMessages(legacyMessages)
      saveTaskState(legacyMessages)
      return
    }
    // While this browser is running requests, parent persistence updates can
    // arrive out of order. Keep the live message list as the source of truth.
    if (activeRequestsRef.current.size > 0) {
      setMessages(messagesRef.current)
      setRunningRequests(activeTaskSnapshot())
      if (conversation.brand) setBrand(conversation.brand === 'general' ? '' : conversation.brand)
      return
    }
    updateMessages(validTextMessages(conversation.messages))
    setRunningRequests([])
    if (conversation.brand) setBrand(conversation.brand === 'general' ? '' : conversation.brand)
  }, [conversation])

  useEffect(() => {
    const failedMessages = messages.filter(isFailureMessage)
    if (!failedMessages.length) return undefined
    const cleanUp = () => {
      const nextMessages = withoutFailureMessages(messages)
      if (nextMessages.length === messages.length) return
      updateMessages(nextMessages)
      saveTaskState(nextMessages)
    }
    const nextDeadline = Math.min(...failedMessages.map(failureDeadline))
    if (!nextDeadline || nextDeadline <= Date.now()) { cleanUp(); return undefined }
    const timer = window.setTimeout(cleanUp, nextDeadline - Date.now())
    return () => window.clearTimeout(timer)
  }, [brand, messages, onSave, type, webSearch])

  async function appendComplianceFiles(fileList) {
    const limit = type === 'chat' ? 6 : 4
    const files = Array.from(fileList || []).slice(0, limit - attachments.length)
    if (!files.length && fileList?.length) { setAttachmentError(`最多上传 ${limit} 张图片或文件`); return }
    if (type === 'chat' && files.some((file) => (file.type.startsWith('image/') && !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) || (!isChatHtmlFile(file) && file.size > 10 * 1024 * 1024))) { setAttachmentError('请选择 10MB 以内的图片或非 HTML 文件'); return }
    const invalid = files.find(file => !(type === 'chat' && isChatHtmlFile(file)) && (file.size > 12 * 1024 * 1024 || !complianceFileKind(file)))
    if (invalid) { setAttachmentError(`${invalid.name} 不支持或超过 12MB`); return }
    try {
      const encoded = await Promise.all(files.map(async (file) => {
        if (type === 'chat' && isChatHtmlFile(file)) {
          const source = await file.text()
          const content = source.length > MAX_CHAT_HTML_CHARACTERS ? extractChatHtmlBody(source) : source
          if (!content.trim()) throw new Error(`${file.name} 没有可读取的文字内容`)
          if (content.length > MAX_CHAT_HTML_CHARACTERS) throw new Error(`${file.name} 的正文超过 200,000 字符，请拆分后上传`)
          return { name: file.name, kind: 'text', mime: 'text/html', content }
        }
        if (file.type.startsWith('image/')) {
          const prepared = type === 'chat' ? await compressImageForUpload(file) : file
          return { name: file.name, kind: 'image', mime: prepared.type, src: await fileToDataUrl(prepared) }
        }
        const content = await extractComplianceText(file)
        if (!plainText(content)) throw new Error(`${file.name} 未提取到可审核的文字内容`)
        return { name: file.name, kind: 'text', mime: file.type || 'application/octet-stream', content }
      }))
      setAttachments((current) => [...current, ...encoded].slice(0, limit))
      setAttachmentError('')
    } catch (error) { setAttachmentError(userError(error.message) || '文件解析失败') }
  }

  async function addComplianceFiles(event) {
    await appendComplianceFiles(event.target.files)
    event.target.value = ''
  }

  function handleChatImagePaste(event) {
    if (type !== 'chat') return
    const images = Array.from(event.clipboardData?.files || []).filter(file => file.type.startsWith('image/'))
    if (!images.length) return
    event.preventDefault()
    void appendComplianceFiles(images)
  }

  function handleComplianceDragEnter(event) {
    if (!['compliance', 'chat'].includes(type) || !hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    complianceDragDepth.current += 1
    setDraggingComplianceFiles(true)
  }

  function handleComplianceDragOver(event) {
    if (!['compliance', 'chat'].includes(type) || !hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleComplianceDragLeave(event) {
    if (!['compliance', 'chat'].includes(type) || !hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    complianceDragDepth.current = Math.max(0, complianceDragDepth.current - 1)
    if (complianceDragDepth.current === 0) setDraggingComplianceFiles(false)
  }

  async function handleComplianceDrop(event) {
    if (!['compliance', 'chat'].includes(type) || !hasSupportedDrag(event.dataTransfer)) return
    event.preventDefault()
    complianceDragDepth.current = 0
    setDraggingComplianceFiles(false)
    const generatedImage = event.dataTransfer?.getData(GENERATED_IMAGE_DRAG_TYPE)
    if (generatedImage) {
      setAttachments((current) => current.some((item) => item.src === generatedImage) ? current : [...current, { name: '已生成图片', kind: 'image', mime: 'image/*', src: generatedImage }].slice(0, type === 'chat' ? 6 : 4))
      return
    }
    await appendComplianceFiles(droppedFiles(event.dataTransfer))
  }

  async function runMarketSkillAction(content, query, candidate) {
    if ([...activeRequestsRef.current.values()].some(task => task.marketSkill)) return
    const token = getAuthToken()
    const requestId = crypto.randomUUID()
    startTask(requestId, new Date().toISOString(), { marketSkill: true })
    const nextMessages = [...messagesRef.current, { role: 'user', content }]
    updateMessages(nextMessages)
    setInput('')
    setAttachmentError('')
    saveTaskState(nextMessages, { activate: true })
    try {
      const result = candidate ? await installRecommendedSkill(candidate, token) : await recommendMarketSkill(query, token)
      if (token !== getAuthToken()) return
      if (candidate) chatSkill.select(result.id)
      updateMessages([...messagesRef.current, {
        role: 'assistant',
        content: candidate ? `已启用 ${skillDisplayName(result.title)}` : result ? '推荐 Skill' : '没找到可用的 Skill，换个关键词试试。',
        ...(!candidate && result ? { marketSkillCandidate: result } : {}),
      }])
    } catch (error) {
      if (token === getAuthToken()) updateMessages([...messagesRef.current, { role: 'error', content: userError(error.message), failedAt: new Date().toISOString() }])
    } finally {
      finishTask(requestId)
      if (token === getAuthToken()) {
        scrollToLatestResult()
        saveTaskState(messagesRef.current)
      }
    }
  }

  async function writeStrategyHtml(message) {
    if (!textModel || activeRequestsRef.current.size) return
    const answer = activityFormalMarkdown(activityVisibleText(message.content))
    if (!answer) return
    const requestId = crypto.randomUUID()
    const startedAt = new Date().toISOString()
    const token = getAuthToken()
    startTask(requestId, startedAt, { htmlConversion: true, layoutSkillId: STRATEGY_HTML_SKILL })
    saveTaskState(messagesRef.current)
    scrollToLatestResult()
    let completed = false
    try {
      const result = await generatePersistentText('text', requestId, strategyHtmlRequest(answer, textModel))
      if (token !== getAuthToken()) return
      if (!extractPresentation(result.content)) throw new Error('HTML 生成不完整，请重新生成')
      if (!messagesRef.current.some(item => item.taskId === requestId)) {
        updateMessages([...messagesRef.current, { role: 'assistant', taskId: requestId, htmlConversion: true, content: result.content, layoutSkillId: STRATEGY_HTML_SKILL, elapsedMs: Date.now() - new Date(startedAt).getTime() }])
      }
      completed = true
    } catch (error) {
      if (token === getAuthToken()) updateMessages([...messagesRef.current, { role: 'error', taskId: requestId, content: userError(error.message), failedAt: new Date().toISOString() }])
    } finally {
      finishTask(requestId)
      if (token === getAuthToken()) {
        scrollToLatestResult()
        saveTaskState(messagesRef.current, { unreadComplete: completed })
      }
    }
  }

  function redoReply(index) {
    const context = messagesRef.current.slice(0, index)
    const original = context.findLast(message => message.role === 'user')
    if (!original || runningRequests.length) return
    const reply = messagesRef.current[index]
    void submit(original.content, { original, context, skillId: reply.layoutSkillId || reply.skillSnapshot?.id })
  }

  async function submit(customInput, redo) {
    if (type === 'compliance' && !COMPLIANCE_BRANDS.some((item) => item.value === brand)) {
      setAttachmentError('请先选择品牌，再发送审核')
      return
    }
    const submittedAttachments = redo ? redo.original.attachments || [] : attachments
    const submittedInput = customInput || input
    const content = submittedInput.trim() || (submittedAttachments.length ? (hasChatHtml ? '请分析我上传的 HTML 文件。' : type === 'chat' ? '请分析我上传的文件。' : '请审核我上传的文件。') : '')
    const needsImageUpload = submittedAttachments.some((file) => file.kind === 'image' && file.src?.startsWith('data:image/'))
    if (!content || (needsImageUpload && uploadingImageAttachmentsRef.current)) return
    if (type === 'chat' && !submittedAttachments.length && needsHtmlBrief(content, redo?.context || messagesRef.current)) {
      setAttachmentError(HTML_BRIEF_PROMPT)
      return
    }
    if (type === 'chat') {
      const query = marketSkillQuery(content)
      const candidate = /^(?:就)?(?:用|使用|选)(?:这个|它)(?:吧)?[。！!\s]*$/u.test(content)
        ? messagesRef.current.findLast(message => message.role === 'assistant')?.marketSkillCandidate : null
      if (query || candidate) return runMarketSkillAction(content, query, candidate)
    }
    if (!redo && type === 'chat' && chatSkill.id && !chatSkill.selected) { setAttachmentError('所选 Skill 不可用，请重新选择或重新下载'); return }
    const generateImage = type === 'chat' && isChatImageRequest(content, submittedAttachments.filter(file => file.kind === 'image').length)
    if (!generateImage && usesTextModel && !textModel) return
    const imagePrompt = generateImage ? [
      chatImagePrompt(content, messagesRef.current),
      ...submittedAttachments.filter(file => file.kind === 'text').map(file => `参考文件：${file.name}\n${file.content.slice(0, 6000)}`),
    ].join('\n\n') : content
    const previousReply = (redo ? redo.context.slice(0, redo.context.lastIndexOf(redo.original)) : messagesRef.current).at(-1)
    const confirmingPlan = /^(?:确认(?:规划|方案|生成)?|按(?:此|这个|以上)(?:规划|方案)?(?:生成|制作)?|开始生成)[。！!\s]*$/.test(content)
    const pendingSkillId = confirmingPlan && previousReply?.content?.startsWith('[HTML演示稿规划]') ? previousReply.layoutSkillId : null
    const selectedChatSkill = type === 'strategy'
      ? (pendingSkillId ? activitySkills.find(skill => skill.id === pendingSkillId) : activitySkill.selected)
      : type === 'chat' && (redo?.skillId ? chatSkill.skills.find(skill => skill.id === redo.skillId) : chatSkill.selected
        || (pendingSkillId ? chatSkill.skills.find(skill => skill.id === pendingSkillId) : automaticChatSkill(chatSkill.skills, content, generateImage ? 'image' : 'chat')))
    if ((pendingSkillId || redo?.skillId) && ['chat', 'strategy'].includes(type) && !selectedChatSkill) {
      setAttachmentError('原规划所用 Skill 暂不可用，请重新选择 Skill 后确认')
      return
    }
    const imageSkill = generateImage && selectedChatSkill?.targets?.includes('image') ? selectedChatSkill : null
    if (generateImage && submittedAttachments.filter(file => file.kind === 'image').length + (imageSkill?.referenceCount || 0) > 4) {
      setAttachmentError('生图最多使用 4 张参考图（含 Skill 自带参考图）')
      return
    }
    if (type === 'strategy' && activityContext.format === 'image') {
      setInput(''); setAttachmentError('')
      const activityImageId = crypto.randomUUID()
      const nextMessages = [...messagesRef.current, { role: 'user', content, activityImageId }]
      updateMessages(nextMessages); saveTaskState(nextMessages, { activate: true }); scrollToLatestResult()
      const priorPlan = [...messagesRef.current].reverse().find(m => m.role === 'assistant')
      const imageBrief = [content, priorPlan ? `当前对话方案参考：${activityVisibleText(priorPlan.content).slice(0, 6000)}` : ''].filter(Boolean).join('\n\n')
      await activityImages.create(imageBrief, activityContext, activityImageId)
      return
    }
    const startedAt = new Date().toISOString()
    const requestId = crypto.randomUUID()
    startTask(requestId, startedAt, type === 'strategy' ? { activityContext: { ...activityContext } } : generateImage ? { generatingImage: true } : { layoutSkillId: selectedChatSkill?.id })
    // Clear the composer at submission time so a second task can be composed
    // while this request uploads and is being reviewed.
    if (!redo) { setInput(''); setAttachments([]) }
    setAttachmentError('')
    if (needsImageUpload) {
      uploadingImageAttachmentsRef.current = true
      setUploadingImages(true)
    }
    if (type === 'compliance') {
      let uploadedAttachments
      try {
        uploadedAttachments = await Promise.all(submittedAttachments.map(async (file) => {
          if (file.kind !== 'image' || !file.src?.startsWith('data:image/')) return file
          const { url } = await uploadComplianceImage({ source: file.src, name: file.name })
          return { ...file, src: url }
        }))
      } catch (error) {
        setAttachmentError(userError(error.message) || '图片保存失败，请重试')
        setInput((current) => current || submittedInput)
        setAttachments((current) => current.length ? current : submittedAttachments)
      } finally {
        uploadingImageAttachmentsRef.current = false
        setUploadingImages(false)
        finishTask(requestId)
      }
      // New material starts a separate review. Text follow-ups stay with the selected review.
      if (uploadedAttachments) await runComplianceConversation(
        {
          brand, content, attachments: uploadedAttachments, startedAt, requestId,
          ...(!redo && !uploadedAttachments.length && conversation?.id && conversation.brand === brand && {
            conversationId: conversation.id, history: messagesRef.current,
          }),
        },
        { onSave, createRuntime: textTaskRuntime, generate: generatePersistentText, basePrompt: copy.systemPrompt },
      )
      return
    }
    let completed = false
    let uploadComplete = false
    try {
      const uploadedAttachments = await Promise.all(submittedAttachments.map(async (file) => {
        if (file.kind !== 'image' || !file.src?.startsWith('data:image/')) return file
        const { url } = await uploadChatImage({ source: file.src, name: file.name })
        return { ...file, src: url }
      }))
      uploadComplete = true
      uploadingImageAttachmentsRef.current = false; setUploadingImages(false)
      const submittedMessage = { role: 'user', content, ...(uploadedAttachments.length ? { attachments: uploadedAttachments } : {}) }
      const nextMessages = [...messagesRef.current, submittedMessage]
      updateMessages(nextMessages)
      scrollToLatestResult()
      saveTaskState(nextMessages, { activate: true })
      if (generateImage) {
        const created = await createConversationImageTask({
          prompt: imagePrompt, clientRequestId: requestId,
          images: uploadedAttachments.filter(file => file.kind === 'image').map(file => file.src),
          aspectRatio: normalizedImageRatio(DEFAULT_IMAGE_MODEL, DEFAULT_IMAGE_RESOLUTION, content.match(/(?:^|[^\d])(\d{1,2}[:：]\d{1,2})(?!\d)/u)?.[1]?.replace('：', ':') || '1:1'),
          model: DEFAULT_IMAGE_MODEL, resolution: DEFAULT_IMAGE_RESOLUTION,
          quality: imageQualityForModel(DEFAULT_IMAGE_MODEL, DEFAULT_IMAGE_QUALITY),
          ...(imageSkill ? { skillId: imageSkill.id } : {}),
        })
        if (created.user) onUserUpdate(created.user)
        startTask(requestId, startedAt, { generatingImage: true, imageTaskId: created.task.id })
        saveTaskState(messagesRef.current)
        const reply = await imageReply(created.task.id)
        if (!messagesRef.current.some(message => message.taskId === requestId)) {
          updateMessages([...messagesRef.current, { role: 'assistant', taskId: requestId, ...reply, elapsedMs: Date.now() - new Date(startedAt).getTime() }])
        }
        scrollToLatestResult()
        completed = true
        return
      }
      const modelMessages = redo ? [...redo.context.slice(0, redo.context.lastIndexOf(redo.original)), submittedMessage] : nextMessages
      const requestMessages = modelMessages.filter((item) => item.role !== 'error').map((item) => {
        if (item.role !== 'user' || !item.attachments?.length) return { role: item.role, content: item.content }
        const textFiles = item.attachments.filter((file) => file.kind === 'text')
        // Keep prior answers as conversation context, but only send the
        // images attached to this submission. A stale historical thumbnail
        // must never prevent the current review from running.
        const imageFiles = item === submittedMessage ? item.attachments.filter((file) => file.kind === 'image' && file.src) : []
        const imageInstruction = imageFiles.length ? `\n\n当前消息附带 ${imageFiles.length} 张图片。请根据用户要求查看并处理图片。` : ''
        const text = [item.content, imageInstruction, ...textFiles.map((file) => `\n\n--- 文件：${file.name} ---\n${file.content}`)].join('')
        return { role: 'user', content: [{ type: 'text', text }, ...imageFiles.map((file) => ({ type: 'image_url', image_url: { url: file.src, detail: 'high' } }))] }
      })
      const systemPrompt = type === 'compliance' ? buildComplianceSystemPrompt(brand, copy.systemPrompt) : [copy.systemPrompt, type === 'strategy' && ACTIVITY_ANSWER_INSTRUCTIONS].filter(Boolean).join('\n\n')
      const result = await generatePersistentText(type === 'compliance' ? 'compliance' : 'text', requestId, { messages: requestMessages, systemPrompt, webSearch, ...(usesTextModel ? { textModel } : {}), ...(type === 'chat' ? { imageAnalysisMode: 'general', knowledge: chatKnowledge } : {}), ...(selectedChatSkill ? { skillId: selectedChatSkill.id } : {}), searchQuery: type === 'strategy' ? [content, activityContext.identity, activityContext.scope, activityContext.campaign].filter(Boolean).join(' ') : content, ...(type === 'strategy' ? { activityContext, knowledge: {} } : {}), ...(type === 'compliance' ? { complianceBrand: brand } : {}) })
      const completedMessages = messagesRef.current.some((message) => message.taskId === requestId) ? messagesRef.current : [...messagesRef.current, { role: 'assistant', taskId: requestId, content: result.content, layoutSkillId: selectedChatSkill?.id, pptTaskId: result.pptTaskId, skillSnapshot: result.skillSnapshot, sources: result.sources || [], elapsedMs: Date.now() - new Date(startedAt).getTime() }]
      updateMessages(completedMessages)
      scrollToLatestResult()
      if (type === 'strategy') saveTaskState(completedMessages)
      if (type === 'strategy' && activityContext.format === 'content' && !result.content?.startsWith('[HTML演示稿规划]')) {
        const pages = activityContentPages(result.content)
        if (!pages.length) setAttachmentError('文案已生成，但配图脚本未返回有效结构。请让 AI 补充逐页配图脚本后重试。')
        await Promise.all(pages.map((page, index) => activityImages.create(page.prompt, { ...activityContext, format: 'image', pageTitle: `图文第${index + 1}页 · ${page.title}` }, `${requestId}-page-${index + 1}`)))
      }
      completed = true
    } catch (err) {
      if (needsImageUpload && !uploadComplete) {
        setAttachmentError(userError(err.message) || '图片保存失败，请重试')
        setInput((current) => current || submittedInput)
        setAttachments((current) => current.length ? current : submittedAttachments)
      } else {
        const failedMessages = [...messagesRef.current, { role: 'error', content: userError(err.message), elapsedMs: Date.now() - new Date(startedAt).getTime(), failedAt: new Date().toISOString() }]
        updateMessages(failedMessages)
        scrollToLatestResult()
      }
    } finally {
      uploadingImageAttachmentsRef.current = false
      setUploadingImages(false)
      finishTask(requestId)
      saveTaskState(messagesRef.current, { unreadComplete: completed })
    }
  }

  const composerImagePricing = type === 'strategy' && activityContext.format === 'content'
    ? `配图 ${imageCreditCost(DEFAULT_IMAGE_MODEL)} 分/张`
    : ((type === 'strategy' && activityContext.format === 'image') || (type === 'chat' && isChatImageRequest(input, attachments.filter(file => file.kind === 'image').length)))
      ? `消耗 ${imageCreditCost(DEFAULT_IMAGE_MODEL)} 分` : ''
  const activityImageGroups = type === 'strategy' ? groupActivityImages(messages, activityImages.records) : null

  return <section className={`workspace text-workspace ${type === 'strategy' ? 'activity-workspace' : ''} ${messages.length === 0 ? 'empty' : ''}`} onDragEnter={handleComplianceDragEnter} onDragOver={handleComplianceDragOver} onDragLeave={handleComplianceDragLeave} onDrop={handleComplianceDrop}>
    <div className="conversation" ref={conversationScrollRef}>
      {messages.length === 0 && runningRequests.length === 0 && !activityImageGroups?.unmatched.length ? <div className="welcome text-welcome">
        <div className={`text-orb ${type}`}><Icon name={type === 'compliance' ? 'shield' : 'spark'} size={38}/></div>
        <div className="eyebrow">{copy.eyebrow}</div><h1>{copy.title}</h1><p>{copy.subtitle}</p>{type === 'strategy' && <ActivityStrategy brandScope={brandScope} value={activityContext} onChange={setActivityContext} onPrompt={(prompt, append) => setInput(current => activityFormatDraft(current, prompt, append))}/>}
        {type === 'chat' && <div className="new-chat-shortcuts" aria-label="聊天快捷卡片">
          {NEW_CHAT_SHORTCUTS.map(({ prompt, detail, skillId }) => <button type="button" key={prompt} onClick={() => {
            setInput(prompt)
            chatSkill.select(skillId || '')
            setAttachmentError(!attachments.length && needsHtmlBrief(prompt) ? HTML_BRIEF_PROMPT : '')
            chatInputRef.current?.focus()
          }}>
            <strong>{prompt}</strong>
            <small>{detail}</small>
          </button>)}
        </div>}
      </div> : <div className="message-list text-list">{messages.map((message, index) => {
        const messageRef = runningRequests.length === 0 && index === messages.length - 1 ? focusRef : null
        const imageRecords = activityImageGroups?.byMessage.get(index)
        if (message.role === 'user') return <Fragment key={index}>
          <TextUserMessage message={message} messageRef={messageRef} onPreview={setPreviewImage}/>
          {imageRecords && <ActivityImageResults records={imageRecords} onRetry={activityImages.retry}/>}
        </Fragment>
        if (message.role === 'error') return <div ref={messageRef} className="error-message" key={index}><span><b>请求失败{message.elapsedMs != null ? ` · 耗时 ${formatElapsed(message.elapsedMs)}` : ''}</b>{message.content}</span></div>
        if (message.marketSkillCandidate) {
          const candidate = message.marketSkillCandidate
          return <div ref={messageRef} className="assistant-turn text-answer" key={index}>
            <div className="ppt-result-actions">
              <strong>{skillDisplayName(candidate.title)}</strong>
              <span>{candidate.source}</span>
              <button type="button" className="ppt-download-button" onClick={() => void runMarketSkillAction('用这个', '', candidate)}>用这个</button>
            </div>
          </div>
        }
        if (message.urls?.length) return <div ref={messageRef} className="text-answer chat-image-answer" key={message.taskId || index}>
          <ImageMessage message={message} onPreview={setPreviewImage}/>
          {message.content && message.content !== '如果需要更专业的生图体验请用左侧功能区的【图片创作】功能' && <AnswerText content={message.content}/>}
        </div>
        const replyHtml = type === 'chat' ? extractPresentation(message.content) : ''
        const presentationPlan = typeof message.content === 'string' && message.content.startsWith('[HTML演示稿规划]')
        const displayContent = presentationPlan ? message.content.replace(/^\[HTML演示稿规划\]\s*/, '').replace(/<!-- dgen-deck:[A-Za-z0-9+/=]+ -->\s*$/, '').trimEnd() : message.content
        const priorRequest = type === 'chat' ? messages.slice(0, index).findLast(item => item.role === 'user')?.content : ''
        const htmlAction = canWriteStrategyHtml(type, message, priorRequest)
          ? <button type="button" className="ppt-download-button generate-answer-html" disabled={!textModel || runningRequests.length > 0} onClick={() => void writeStrategyHtml(message)}>生成 HTML</button>
          : null
        const answerBody = htmlAction ? activityFormalMarkdown(activityVisibleText(displayContent)) : activityVisibleText(displayContent)
        return <div ref={messageRef} className="assistant-turn text-answer has-copy-control" key={index}>
          {message.skillSnapshot?.title && message.skillSnapshot.id !== 'magazine-editorial-layout' && <div className="task-elapsed">使用 Skill · {skillDisplayName(message.skillSnapshot.title)}</div>}
          {message.elapsedMs != null && <div className="task-elapsed">耗时 {formatElapsed(message.elapsedMs)}</div>}
          {type === 'strategy' ? <ActivityAnswer content={displayContent} sources={message.sources} htmlAction={htmlAction}/> : <>
            {type === 'compliance' ? <ComplianceReport content={message.content} brand={message.complianceBrand || conversation?.brand || brand}/> : <AnswerText content={answerBody} trailing={message.pptTaskId ? <span className="ppt-copy-action"><MessageCopyButton content={displayContent}/></span> : null}/>}
            <ActivityHtmlResult content={message.content}/>
            <TextSources sources={message.sources}/>
            {type === 'chat' && !message.pptTaskId ? <div className="chat-reply-actions">
              {htmlAction}
              {replyHtml ? <button className="message-copy-button with-label" type="button" onClick={() => downloadActivityHtml(replyHtml)}><Icon name="download" size={16}/>下载 HTML</button> : <MessageCopyButton content={htmlAction ? answerBody : message.content} label copyLabel="复制"/>}
              {!message.htmlConversion && messages.slice(0, index).some(item => item.role === 'user') && <button className="message-copy-button with-label" type="button" disabled={runningRequests.length > 0} onClick={() => redoReply(index)}>重做</button>}
            </div> : !message.pptTaskId && <MessageCopyButton content={type === 'compliance' ? formatComplianceReport(message.content) : message.content} label={type !== 'compliance'} copyLabel={type === 'chat' ? '复制' : undefined}/>}
          </>}
          {presentationPlan && index === messages.length - 1 && <div className="ppt-result-actions"><button type="button" className="ppt-download-button" onClick={() => submit('确认规划')} disabled={runningRequests.length > 0}>确认规划，生成 HTML</button><span>也可以直接输入修改意见</span></div>}
          {message.pptTaskId && <div className="ppt-result-actions"><button type="button" className="ppt-download-button" onClick={async () => { try { const base = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, ''); const response = await fetch(`${base}/api/ppt-tasks/${encodeURIComponent(message.pptTaskId)}/download`, { headers: { Authorization: `Bearer ${getAuthToken()}` } }); if (!response.ok) throw new Error('下载失败，请重新登录后重试'); const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = 'editable.pptx'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) } catch (error) { setAttachmentError(userError(error.message)) } }}><Icon name="file" size={18}/><span>下载 PPT</span></button></div>}
          {imageRecords && <ActivityImageResults records={imageRecords} onRetry={activityImages.retry}/>}
        </div>
      })}
        {runningRequests.map((task, index) => <div ref={index === runningRequests.length - 1 ? focusRef : null} key={task.id}><LiveTaskStatus startedAt={task.startedAt} label={task.htmlConversion ? '正在生成 HTML' : task.generatingImage || task.imageTaskId ? '正在生成图片' : type === 'compliance' ? (uploadingImages ? '正在上传图片' : '正在审核图片与内容') : '思考中'}/></div>)}
        {activityImageGroups?.unmatched.length > 0 && <ActivityImageResults records={activityImageGroups.unmatched} onRetry={activityImages.retry}/>}
        <div className="conversation-tail-space" aria-hidden="true"/>
      </div>}
    </div>
    <div className="composer-wrap text-composer-wrap">{type === 'strategy' && messages.length > 0 && <ActivityStrategy compact brandScope={brandScope} value={activityContext} onChange={setActivityContext} onPrompt={(prompt, append) => setInput(current => activityFormatDraft(current, prompt, append))}/>}<div className={`composer glass-strong ${draggingComplianceFiles ? 'is-dragging-files' : ''}`}>
      {['compliance', 'chat'].includes(type) && draggingComplianceFiles && <div className="image-drop-zone" aria-hidden="true"><span><Icon name="plus" size={16}/></span><b>{type === 'chat' ? '松开以上传图片或文件' : '松开以上传图片'}</b><small>支持多张</small></div>}
      {['compliance', 'chat'].includes(type) && attachments.some((file) => file.kind === 'image' && file.src) && <div className="reference-strip">{attachments.filter((file) => file.kind === 'image' && file.src).map((file, index) => <div key={file.name + index}><button type="button" className="reference-preview" onClick={() => setPreviewImage(file.src)} aria-label={`预览上传图片 ${index + 1}`}><QuietReferenceImage src={file.src}/></button><button type="button" className="reference-remove" onClick={() => setAttachments((current) => current.filter((item) => item !== file))} aria-label={`移除图片 ${index + 1}`}><Icon name="x" size={13}/></button></div>)}</div>}
      {['compliance', 'chat'].includes(type) && attachments.some((file) => file.kind !== 'image') && <div className="compliance-file-strip">{attachments.filter((file) => file.kind !== 'image').map((file, index) => <span key={file.name + index}><Icon name="book" size={14}/><b>{file.name}</b><button type="button" onClick={() => setAttachments((current) => current.filter((item) => item !== file))} aria-label={`移除文件 ${index + 1}`}><Icon name="x" size={12}/></button></span>)}</div>}
      <textarea ref={chatInputRef} autoFocus={Boolean(conversation?.id)} rows="3" value={input} onPaste={handleChatImagePaste} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }} placeholder={type === 'chat' ? '告诉我你想做什么，或拖入文件…' : copy.placeholder}/><div className="composer-tools">
        {type === 'compliance' ? <div className="tool-group">
          <button className="tool-button reference-add" type="button" title="上传文件" aria-label="上传文件" onClick={() => complianceFileRef.current?.click()} disabled={attachments.length >= 4}><Icon name="plus" size={18}/></button>
          <input ref={complianceFileRef} type="file" hidden multiple accept="image/*,.txt,.md,.csv,.json,.html,.xml,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,text/*" onChange={addComplianceFiles}/>
          <ComposerSelect className="compliance-brand-select" label="选择审核品牌" placeholder="请选择审核品牌或项目" value={brand} options={COMPLIANCE_BRANDS} onChange={(value) => { setBrand(value); setAttachmentError('') }}/>
        </div> : <div className="text-tools">{type === 'chat' && <><button className="tool-button reference-add" type="button" title="上传图片或文件" aria-label="上传图片或文件" onClick={() => complianceFileRef.current?.click()} disabled={attachments.length >= 6}><Icon name="plus" size={18}/></button><input ref={complianceFileRef} type="file" hidden multiple accept="image/*,.txt,.md,.csv,.json,.html,.htm,.xml,.pdf,.docx,.xls,.xlsx,.pptx,text/*" onChange={addComplianceFiles}/></>}{usesTextModel ? <ComposerSelect label="模型选择" placeholder={textModels === null && type === 'chat' ? 'Gemini 3.7 Flash' : textModels === null || textModels.length ? '模型选择' : '暂无可用模型'} value={textModel} options={allTextModels} onChange={setSelectedTextModel} disabled={!allTextModels.length} portal/> : <span className="model-chip">Image 2.5</span>}{type === 'strategy' ? <ActivityKnowledgePicker brandScope={brandScope} value={activityContext} onChange={setActivityContext}/> : <KnowledgeContext tool="text" localSelection={type === 'chat' ? chatKnowledge : undefined} onLocalSelectionChange={setChatKnowledge}/>}{type === 'chat' && <GenerationSkillPicker target="chat" state={chatSkill}/>}{type === 'strategy' && <GenerationSkillPicker target="chat" label="活动策划 Skill" state={activitySkill}/>}</div>}
        {composerImagePricing && <span className="generation-credit-cost">{composerImagePricing}</span>}
        <button className={`send-button${type === 'compliance' ? ' compliance-start-button' : ''}`} aria-label={uploadingImages ? '正在上传图片' : type === 'compliance' ? '开始审核' : '发送'} onClick={() => submit()} disabled={uploadingImages || (usesTextModel && !textModel && !(type === 'chat' && (marketSkillQuery(input) || /^(?:就)?(?:用|使用|选)(?:这个|它)/u.test(input.trim()) || isChatImageRequest(input, attachments.filter(file => file.kind === 'image').length)))) || (!input.trim() && attachments.length === 0)}>{type === 'compliance' ? '开始审核' : <Icon name="arrowUp" size={18}/>}</button>
      </div></div>{attachmentError && <small className="composer-note error">{attachmentError}</small>}</div>
    {previewImage && <ImagePreview url={previewImage.url || previewImage} urls={previewImage.urls} prompt={previewImage.prompt} onClose={() => setPreviewImage(null)}/>}
  </section>
}

export default function App() {
  const [storageWarning, setStorageWarning] = useState(workspaceStorageUnavailable)
  useEffect(() => {
    const warn = () => setStorageWarning(true)
    window.addEventListener('dgen-storage-unavailable', warn)
    if (workspaceStorageUnavailable()) warn()
    return () => window.removeEventListener('dgen-storage-unavailable', warn)
  }, [])
  const localPreviewParams = new URLSearchParams(window.location.search)
  const directPulinReport = ['pulin-report', 'uniform-photo'].includes(localPreviewParams.get('module'))
  const directAvatarTool = localPreviewParams.get('tool') === 'avatar'
  const directCompliance = localPreviewParams.get('module') === 'compliance'
  const directContent = localPreviewParams.get('module') === 'content'
  const directSkills = ['skills', 'discover-skills'].includes(localPreviewParams.get('module')) ? localPreviewParams.get('module') : ''
  const directKnowledgeSection = KNOWLEDGE_SECTIONS.find((item) => item.id === localPreviewParams.get('module'))?.id
  const localBatchPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname) && localPreviewParams.get('preview') === 'batch'
  const localAvatarPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname) && localPreviewParams.get('preview') === 'avatar'
  const localPreviewTheme = localPreviewParams.get('theme')
  const [authState, setAuthState] = useState(() => getAuthToken() ? 'checking' : 'guest')
  const [user, setUser] = useState(null)
  useEffect(() => { if (authState !== 'checking') applyAccentTheme(readAccentTheme(user)) }, [authState, user?.id, user?.identity])
  const [loginPromptModule, setLoginPromptModule] = useState(null)
  const [active, setActive] = useState(() => localPreviewParams.get('module') === 'strategy' ? 'strategy' : localPreviewParams.get('module') === 'film' ? 'film' : directSkills ? directSkills : directKnowledgeSection ? directKnowledgeSection : directContent ? 'content' : directCompliance ? 'compliance' : (directAvatarTool || directPulinReport) ? 'more' : 'image')
  useEffect(() => {
    if (active === 'brand-knowledge' && authState !== 'checking' && !canViewBrandStandards(user)) setActive('assets')
  }, [active, authState, user])
  useEffect(() => {
    const url = new URL(window.location.href)
    if (active !== 'film') url.searchParams.delete('filmProject')
    if (active === 'strategy' || active === 'film' || KNOWLEDGE_SECTIONS.some((item) => item.id === active)) url.searchParams.set('module', active)
    else if (url.searchParams.get('module') === 'strategy' || url.searchParams.get('module') === 'film' || (['pulin-report', 'uniform-photo'].includes(url.searchParams.get('module')) && active !== 'more') || KNOWLEDGE_SECTIONS.some((item) => item.id === url.searchParams.get('module'))) {
      for (const key of ['module', 'brand', 'document', 'version', 'material', 'filmProject', 'conversation']) url.searchParams.delete(key)
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [active])
  const [moreTool, setMoreTool] = useState(() => directPulinReport ? localPreviewParams.get('module') : 'please-day')
  const [imageMode, setImageMode] = useState(() => readWorkspaceStorage(IMAGE_MODE_KEY) === 'dialogue' ? 'dialogue' : 'waterfall')
  const [pendingImageMode, setPendingImageMode] = useState(null)
  const [theme, setTheme] = useState(() => {
    if (!THEME_SELECTION_ENABLED) return 'dark'
    if (['light', 'dark'].includes(localPreviewTheme)) return localPreviewTheme
    return readWorkspaceStorage(THEME_KEY) === 'light' ? 'light' : 'dark'
  })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [conversations, setConversations] = useState([])
  const cloudQueue = useRef(new Map())
  const openingConversation = useRef(0)
  const [historyReady, setHistoryReady] = useState(null)
  useToolZoomLock(active === 'more')
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [workspaceToken, setWorkspaceToken] = useState(0)
  const [filmDeepLink, setFilmDeepLink] = useState(() => localPreviewParams.get('module') === 'film' ? localPreviewParams.get('filmProject') : null)
  const activeWorkspace = useRef(workspaceToken)
  activeWorkspace.current = workspaceToken
  const [archiveViewOpen, setArchiveViewOpen] = useState(false)
  const pendingArchives = useRef(new Map())
  const archiveRevision = useRef(0)
  const accountScope = useRef(user?.id)
  accountScope.current = user?.id
  const conversationStorageKey = user ? `${STORAGE_KEY}:${user.email}` : STORAGE_KEY
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId) || null
  const activeConversations = conversations.filter((conversation) => !conversation.archived && !conversation.deleted && pendingArchives.current.get(conversation.id) !== conversationStorageKey)
  const archivedConversations = conversations.filter((conversation) => conversation.archived && !conversation.deleted)
  const latestConversations = useRef(conversations)
  latestConversations.current = conversations

  useEffect(() => {
    if (authState !== 'checking') return
    getCurrentAccount().then(({ user: account }) => { setUser(account); setAuthState('authenticated') }).catch(() => { clearAuthToken(); setAuthState('guest') })
  }, [authState])

  useEffect(() => {
    if (authState === 'checking') return
    // Video generation is a persistent waterfall workspace, not a chat.
    // Remove records left by the earlier node-based video workspace so they
    // no longer appear alongside actual conversations.
    const savedKey = conversationStorageKey
    const loaded = loadConversations(savedKey)
    let current = true
    Promise.all([
      readConversationSnapshot(savedKey).catch(() => undefined),
      readActivityHistory(savedKey).catch(() => undefined),
    ]).then(async ([backup, savedActivity]) => {
      if (!current) return
      const restored = restoreConversationRecords(loaded, backup, savedActivity).filter(item => item.type !== 'video')
      const url = new URL(window.location.href)
      const linkedId = url.searchParams.get('conversation')
      const linkedType = url.searchParams.get('module')
      let record = ['strategy', 'pulin-report'].includes(linkedType) &&
        restored.find(c => c.id === linkedId && c.type === linkedType && !c.archived && !c.deleted)
      if (record?.cloudSummary) {
        try {
          const result = await conversationHistoryRequest(record.id, { signal: AbortSignal.timeout(6000) })
          const index = restored.indexOf(record)
          record = { ...result.record, cloudRevision: result.cloudRevision }
          restored[index] = record
        } catch { record = null }
      }
      if (!current) return
      setConversations(restored.sort((a,b) => new Date(b.updatedAt) - new Date(a.updatedAt)))
      setActiveConversationId(record ? record.id : null)
      if (record) setWorkspaceToken(value => value + 1)
      setHistoryReady(savedKey)
    })
    return () => { current = false }
  }, [conversationStorageKey, authState])

  useEffect(() => {
    if (!THEME_SELECTION_ENABLED) return
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try { writeWorkspaceStorage(THEME_KEY, theme) } catch { /* Keep the theme applied for this session. */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#16191f' : '#fcfcfd')
  }, [theme])

  function queueCloudConversation(record, importOnly = false) {
    if (!user || !cloudConversation(record) || record.serverArchived || accountScope.current !== user.id) return
    const { cloudSummary, cloudRevision, cloudDirty, ...clean } = record
    const entry = { userId: user.id, record: { ...clean, title: conversationTitle(record) }, importOnly, metadataOnly: Boolean(cloudSummary) }
    if (importOnly && (cloudSummary || cloudQueue.current.has(record.id))) return
    cloudQueue.current.set(record.id, entry)
  }

  useEffect(() => {
    if (!user || authState !== 'authenticated' || historyReady !== conversationStorageKey) return
    const userId = user.id
    let busy = false
    const controller = new AbortController()
    const sync = async () => {
      if (busy || controller.signal.aborted) return
      busy = true
      try {
        const token = getAuthToken()
        const { records } = await conversationHistoryRequest(null, { signal: controller.signal, token })
        if (controller.signal.aborted || accountScope.current !== userId) return
        const remote = new Map(records.map(record => [record.id, record]))
        for (const record of latestConversations.current) {
          if (!remote.has(record.id) && !record.cloudRevision) queueCloudConversation(record, true)
          else if (record.cloudDirty && !remote.get(record.id)?.deleted && !cloudQueue.current.has(record.id)) queueCloudConversation(record)
        }
        const pending = new Set(cloudQueue.current.keys())
        setConversations(current => {
          const local = new Map(current.map(record => [record.id, record]))
          for (const record of records) {
            if (pendingArchives.current.has(record.id)) continue
            const cached = local.get(record.id)
            if (record.deleted) local.delete(record.id)
            else if (!pending.has(record.id) && (!cached || (cached.cloudRevision || 0) < record.cloudRevision)) {
              if (cached && (cached.id === activeConversationId || cached.serverArchived)) continue
              local.set(record.id, { ...record, cloudSummary: true })
            }
          }
          const next = [...local.values()]
          if (next.length === current.length && next.every((record, index) => record === current[index])) return current
          persistConversations(conversationStorageKey, next.filter(record => !record.serverArchived))
          return next
        })
        for (const [id, entry] of cloudQueue.current) {
          if (controller.signal.aborted) break
          if (entry.userId !== userId) continue
          if (remote.get(id)?.deleted) { cloudQueue.current.delete(id); continue }
          try {
            const { record, importOnly, metadataOnly } = entry
            const result = await conversationHistoryRequest(id, { method: 'PUT', body: { record, importOnly, metadataOnly }, token, signal: controller.signal })
            if (controller.signal.aborted || cloudQueue.current.get(id) !== entry) continue
            cloudQueue.current.delete(id)
            setConversations(current => {
              const next = current.map(record => record.id === id ? { ...record, cloudDirty: false, cloudRevision: result.cloudRevision } : record)
              persistConversations(conversationStorageKey, next.filter(record => !record.serverArchived))
              return next
            })
          } catch (error) {
            if (error.status === 410) cloudQueue.current.delete(id)
          }
        }
      } catch { /* Keep the local copy available while offline. */ }
      finally { busy = false }
    }
    void sync()
    const timer = setInterval(sync, 5000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [conversationStorageKey, historyReady, authState, user?.id, activeConversationId])

  function updateConversations(transform, syncCloud = false) {
    setConversations((current) => {
      let next = transform(current)
      if (next === current) return current
      if (syncCloud && user) {
        const previous = new Map(current.map(record => [record.id, record]))
        next = next.map(record => {
          if (record === previous.get(record.id) || !cloudConversation(record) || record.serverArchived) return record
          queueCloudConversation(record)
          return { ...record, cloudDirty: true }
        })
      }
      persistConversations(conversationStorageKey, next.filter(item => !(item.archived && item.serverArchived && item.type !== 'film')))
      return next
    })
  }

  useEffect(() => {
    if (!user || authState !== 'authenticated' || historyReady !== conversationStorageKey) return
    let live = true
    const pending = id => pendingArchives.current.get(id) === conversationStorageKey
    const sync = () => {
      const revision = archiveRevision.current
      return filmRequest('/history').then(({ projects }) => {
        if (!live || revision !== archiveRevision.current) return
        const confirmed = projects.filter(project => !pending(`film:${project.id}`))
        for (const project of confirmed.filter(item => item.archived)) clearFilmCache(user.id, project.id)
        updateConversations(current => mergeFilmHistory(current, confirmed))
      }).catch(() => {})
    }
    const syncArchives = () => {
      const revision = archiveRevision.current
      return filmRequest('/archive-records').then(({ records }) => {
        if (!live || revision !== archiveRevision.current) return
        updateConversations(current => {
          const cloudIds = new Set(current.filter(record => record.cloudRevision || record.cloudDirty).map(record => record.id))
          const confirmed = records.filter(record => !pending(record.id) && !cloudIds.has(record.id))
          const remoteIds = new Set(confirmed.map(record => record.id))
          return [...current.filter(item => pending(item.id) || (!remoteIds.has(item.id) && !item.serverArchived)), ...confirmed.map(record => ({ ...record, serverArchived: Boolean(record.archived) }))]
        })
      }).catch(() => {})
    }
    sync()
    syncArchives()
    const timer = setInterval(() => { sync(); syncArchives() }, 15000)
    return () => { live = false; clearInterval(timer) }
  }, [user, authState, conversationStorageKey, historyReady]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user || historyReady !== conversationStorageKey) return
    const statusChanged = event => {
      const { id, status } = event.detail || {}
      if (!id) return
      updateConversations(current => {
        const item = current.find(record => record.id === id && ['pulin-report', 'uniform-photo'].includes(record.type))
        if (!item || (item.status || 'idle') === status) return current
        return current.map(record => record.id === id ? { ...record, status, ...(status === 'running' ? { updatedAt: new Date().toISOString() } : {}) } : record)
      }, true)
    }
    window.addEventListener('pulin-report-status', statusChanged)
    let active = true
    const ids = conversations.filter(item => ['pulin-report', 'uniform-photo'].includes(item.type) && item.status === 'running').map(item => item.id)
    if (ids.length) void import('./PulinReport.jsx').then(({ resumePulinReportTasks }) => { if (active) ids.forEach(id => void resumePulinReportTasks(id)) })
    return () => { active = false; window.removeEventListener('pulin-report-status', statusChanged) }
  }, [user, historyReady, conversationStorageKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let latest = 0
    function refreshCredits() {
      const request = ++latest
      if (!getAuthToken()) return
      getCurrentAccount().then(({ user: account }) => {
        if (request === latest) setUser(current => current?.id === account.id ? account : current)
      }).catch(() => {})
    }
    window.addEventListener('dgen-image-credits-updated', refreshCredits)
    return () => { latest++; window.removeEventListener('dgen-image-credits-updated', refreshCredits) }
  }, [])

  function recordFilm(project) {
    updateConversations((current) => mergeFilmHistory(current, [{
      ...project, named: Boolean(project.plan || project.directorPlan || project.script),
    }]))
    if (activeWorkspace.current === workspaceToken) setActiveConversationId(`film:${project.id}`)
  }

  function saveConversation(update) {
    const now = new Date().toISOString()
    const { activate, openNew, ...conversationUpdate } = update
    if (activate && activeWorkspace.current === workspaceToken) {
      setActiveConversationId(update.id)
      if (['strategy', 'pulin-report'].includes(update.type)) { const url = new URL(window.location.href); url.searchParams.set('module', update.type); url.searchParams.set('conversation', update.id); window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`) }
    }
    if (openNew) setWorkspaceToken((value) => value + 1)
    setConversations((current) => {
      const existing = current.find((conversation) => conversation.id === update.id)
      const record = safeConversation({ ...existing, ...conversationUpdate, createdAt: existing?.createdAt || now, updatedAt: now })
      if (user && cloudConversation(record)) {
        delete record.cloudSummary
        record.cloudDirty = true
        queueCloudConversation(record)
      }
      const next = [record, ...current.filter((conversation) => conversation.id !== update.id)].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      persistConversations(conversationStorageKey, next)
      return next
    })
  }

  function startNew(type = active, { keepSkill = false } = {}) {
    openingConversation.current++
    if (type === 'chat' && !keepSkill) selectGenerationSkill('chat', '')
    const url = new URL(window.location.href); url.searchParams.delete('conversation'); window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    setFilmDeepLink(null)
    setArchiveViewOpen(false)
    setActive(type)
    setActiveConversationId(null)
    setWorkspaceToken((value) => value + 1)
  }

  function changeModule(type) {
    if (!user && type !== 'more' && type !== 'skills' && type !== 'discover-skills' && type !== 'compliance' && !KNOWLEDGE_SECTIONS.some((item) => item.id === type)) { setPendingImageMode(null); openLogin(type); return }
    startNew(type)
  }

  function selectMoreTool(tool) {
    if (!user && !['please-day', 'qr', 'uniform-photo'].includes(tool)) { setLoginPromptModule('more-qr'); return }
    const url = new URL(window.location.href)
    if (tool === 'please-day') url.searchParams.set('tool', 'avatar')
    else url.searchParams.delete('tool')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    setMoreTool(tool)
    startNew('more')
  }

  function selectImageMode(mode) {
    if (!user) { setPendingImageMode(mode); openLogin('image'); return }
    setImageMode(mode)
    writeWorkspaceStorage(IMAGE_MODE_KEY, mode)
    setArchiveViewOpen(false)
    setActive('image')
    setWorkspaceToken((value) => value + 1)
  }

  function openArchiveView() {
    setArchiveViewOpen(true)
    setWorkspaceToken((value) => value + 1)
  }

  function openAdmin(module = 'admin') {
    if (user?.email?.toLowerCase() !== 'zhangwj159@onewo.com') return
    setArchiveViewOpen(false)
    setActive(module)
    setActiveConversationId(null)
    setWorkspaceToken((value) => value + 1)
  }

  function openLogin(module = 'general') {
    setLoginPromptModule(module)
  }

  function completeLogin(account) {
    const requestedModule = loginPromptModule
    setUser(account); setAuthState('authenticated'); setLoginPromptModule(null)
    if (requestedModule === 'more-qr') { setMoreTool('qr'); startNew('more') }
    else if (requestedModule === 'image') {
      if (pendingImageMode) {
        setImageMode(pendingImageMode)
        writeWorkspaceStorage(IMAGE_MODE_KEY, pendingImageMode)
        setPendingImageMode(null)
      }
      startNew('image')
    } else if (requestedModule && requestedModule !== 'general') startNew(requestedModule)
  }

  async function selectConversation(conversation) {
    const request = ++openingConversation.current
    if (conversation.cloudSummary) {
      try {
        const { record, cloudRevision } = await conversationHistoryRequest(conversation.id)
        if (openingConversation.current !== request || accountScope.current !== user?.id) return
        conversation = { ...record, cloudRevision }
        const opened = conversation
        updateConversations(current => current.map(item => item.id === opened.id ? opened : item))
      } catch {
        if (openingConversation.current === request) window.alert('暂时无法读取对话，请稍后重试。')
        return
      }
    }
    if (['strategy', 'pulin-report', 'uniform-photo'].includes(conversation.type)) { const url = new URL(window.location.href); url.searchParams.set('module', conversation.type); url.searchParams.set('conversation', conversation.id); window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`) }
    setFilmDeepLink(null)
    setArchiveViewOpen(false)
    if (conversation.unreadComplete || conversation.messages?.some(isFailureMessage)) {
      updateConversations((current) => current.map((item) => item.id === conversation.id
        ? { ...item, unreadComplete: false, messages: withoutFailureMessages(item.messages) }
        : item))
    }
    if (conversation.type === 'image') {
      setImageMode('dialogue')
      writeWorkspaceStorage(IMAGE_MODE_KEY, 'dialogue')
    }
    if (['pulin-report', 'uniform-photo'].includes(conversation.type)) { setMoreTool(conversation.type); setActive('more') }
    else setActive(conversation.type)
    setActiveConversationId(conversation.id)
    setWorkspaceToken((value) => value + 1)
  }

  function togglePinConversation(id) {
    updateConversations((current) => current.map((conversation) => conversation.id === id ? { ...conversation, pinned: !conversation.pinned, pinnedAt: conversation.pinned ? null : new Date().toISOString() } : conversation), true)
  }

  function renameConversation(id, title) {
    const nextTitle = title.trim().slice(0, 80)
    if (!nextTitle) return
    updateConversations((current) => current.map((conversation) => conversation.id === id
      ? { ...conversation, title: nextTitle, updatedAt: new Date().toISOString() }
      : conversation), true)
  }

  function clearFilmCache(userId, projectId) {
    try {
      localStorage.removeItem(`dgen-film-project-${userId}-${projectId}`)
      for (const suffix of ['stage', 'selected', 'message', 'panel']) localStorage.removeItem(`film-workbench:${projectId}:${suffix}`)
    } catch { /* Storage may be unavailable. */ }
  }

  async function archiveConversation(id) {
    const item = conversations.find(conversation => conversation.id === id)
    if (!item || item.archived || pendingArchives.current.get(id) === conversationStorageKey) return
    if (user && cloudConversation(item) && !item.serverArchived) {
      updateConversations(current => current.map(record => record.id === id
        ? { ...record, archived: true, pinned: false, pinnedAt: null }
        : record), true)
      if (activeConversationId === id) startNew()
      return
    }
    pendingArchives.current.set(id, conversationStorageKey)
    archiveRevision.current++
    updateConversations(current => current.map(conversation => conversation.id === id
      ? { ...conversation, archived: true, pinned: false, pinnedAt: null }
      : conversation))
    if (activeConversationId === id) startNew()

    try {
      const signal = AbortSignal.timeout(20000)
      if (item.type === 'film' && item.projectId) {
        await filmRequest(`/${encodeURIComponent(item.projectId)}/archive`, { archived: true }, { signal })
        clearFilmCache(user.id, item.projectId)
      } else if (user) {
        await filmRequest('/archive-records', { id, record: item }, { signal })
      }
      if (accountScope.current === user?.id) {
        updateConversations(current => current.map(conversation => conversation.id === id
          ? { ...conversation, serverArchived: Boolean(user && item.type !== 'film') }
          : conversation))
      }
    } catch (error) {
      if (accountScope.current !== user?.id) return
      updateConversations(current => current.map(conversation => conversation.id === id
        ? { ...conversation, archived: item.archived, pinned: item.pinned, pinnedAt: item.pinnedAt }
        : conversation))
      window.alert(`归档失败：${error.message}`)
    } finally {
      if (pendingArchives.current.get(id) === conversationStorageKey) pendingArchives.current.delete(id)
      archiveRevision.current++
    }
  }

  async function restoreConversation(id) {
    const item = conversations.find((conversation) => conversation.id === id)
    if (item?.type === 'film' && item.projectId) {
      try { await filmRequest(`/${encodeURIComponent(item.projectId)}/archive`, { archived: false }) }
      catch (error) { window.alert(`恢复失败：${error.message}`); return }
    } else if (item?.serverArchived && user) {
      try {
        const restored = { ...item, archived: false, updatedAt: new Date().toISOString() }
        await filmRequest('/archive-records', { id, record: restored, restore: true })
      } catch (error) { window.alert(`恢复失败：${error.message}`); return }
    }
    updateConversations((current) => current.map((conversation) => conversation.id === id ? { ...conversation, archived: false, serverArchived: false, updatedAt: new Date().toISOString() } : conversation), true)
  }

  async function deleteConversation(id) {
    const item = conversations.find(conversation => conversation.id === id)
    if (user && item?.type !== 'film') {
      try {
        if (item?.serverArchived) await filmRequest('/archive-records', { id, restore: true })
        if (cloudConversation(item)) await conversationHistoryRequest(id, { method: 'DELETE' })
        cloudQueue.current.delete(id)
      }
      catch (error) { window.alert(`删除失败：${error.message}`); return }
    }
    updateConversations((current) => current.flatMap((conversation) => conversation.id !== id ? [conversation] : conversation.type === 'film' ? [{ id, type: 'film', deleted: true }] : []))
  }

  async function deleteAllArchived() {
    for (const item of archivedConversations) await deleteConversation(item.id)
  }

  const pageTitle = archiveViewOpen ? WORKSPACE_TITLES.archive
    : active === 'more' ? MORE_WORKSPACE_TITLES[moreTool]
    : WORKSPACE_TITLES[active]

  const content = archiveViewOpen
    ? <ArchiveWorkspace key={workspaceToken} archived={archivedConversations} onRestore={restoreConversation} onDelete={deleteConversation} onDeleteAll={deleteAllArchived}/>
    : active === 'weekly-reports' && user?.email?.toLowerCase() === 'zhangwj159@onewo.com'
      ? <WeeklyReports key={workspaceToken} copyLink={copyToClipboard}/>
    : active === 'admin'
      ? <AdminStudio key={workspaceToken}/>
    : active === 'more' && moreTool === 'pulin-report' && user && historyReady !== conversationStorageKey
      ? <WorkspaceLoading>正在恢复对话…</WorkspaceLoading>
    : active === 'more'
      ? <MoreTools key={workspaceToken} tool={moreTool} user={user} conversation={activeConversation} onSave={saveConversation} onLogin={() => openLogin('more')}/>
    : active === 'image'
      ? <ImageStudio key={workspaceToken} conversation={activeConversation} onSave={saveConversation} imageMode={imageMode} waterfallStorageKey={`${WATERFALL_CACHE_PREFIX}${user?.email || 'guest'}`} onUserUpdate={setUser} onRequireLogin={() => openLogin('image')}/>
      : active === 'content'
        ? <FestivalPosterStudio key={workspaceToken} onUserUpdate={setUser} onRequireLogin={() => openLogin('content')}/>
      : active === 'skills'
        ? <SkillLibrary key={user?.id || 'guest'} user={user} onLogin={() => openLogin('skills')} onUse={(skill, target) => { selectGenerationSkill(target, skill.id); if (target === 'image') { setImageMode('waterfall'); writeWorkspaceStorage(IMAGE_MODE_KEY, 'waterfall') }; startNew(target, { keepSkill: true }) }}/>
      : active === 'discover-skills'
        ? <DiscoverSkills key={user?.id || 'guest'} user={user} onLogin={() => openLogin('discover-skills')} onUse={(skill, target) => { selectGenerationSkill(target, skill.id); if (target === 'image') { setImageMode('waterfall'); writeWorkspaceStorage(IMAGE_MODE_KEY, 'waterfall') }; startNew(target, { keepSkill: true }) }}/>
      : active === 'marketing-activities'
        ? <KnowledgeStudio key={`marketing:${user?.id || 'guest'}`} user={user} spaceName="营销知识库" spaceId="marketing-activities" onLogin={() => openLogin('marketing-activities')}/>
      : active === 'brand-knowledge'
        ? canViewBrandStandards(user) ? <KnowledgeStudio key={user.id} user={user} onLogin={() => openLogin('brand-knowledge')}/> : <WorkspaceLoading>正在加载知识库…</WorkspaceLoading>
      : active === 'assets'
        ? <MaterialLibrary key={user?.id || 'guest'} user={user} onLogin={() => openLogin('assets')}/>
      : ['brand-manual', 'marketing-strategy'].includes(active)
        ? <section className="material-library-workspace"><div className="material-library-page"><header className="material-library-header"><div><span>KNOWLEDGE BASE</span><h1>{KNOWLEDGE_SECTIONS.find((item) => item.id === active)?.label}</h1><p>{active === 'brand-manual' ? '集中查阅品牌规范与使用指引。' : '集中查阅营销策略与策划参考。'}</p></div></header><div className="knowledge-empty glass-strong"><Icon name="book" size={32}/><h2>暂无{active === 'brand-manual' ? '品牌手册' : '营销策略'}</h2><p>相关内容待补充</p></div></div></section>
      : active === 'video'
        ? <VideoStudio key={workspaceToken} onUserUpdate={setUser}/>
      : active === 'film' ? <FilmStudio key={`film:${user?.id || 'guest'}:${workspaceToken}`} user={user} projectId={activeConversation?.projectId || filmDeepLink} onCreated={recordFilm} onNew={() => startNew('film')} onLogin={() => openLogin('film')}/> : (authState === 'checking' || historyReady !== conversationStorageKey) ? <WorkspaceLoading>正在恢复对话…</WorkspaceLoading> : <TextStudio key={`${user?.id || 'guest'}:${workspaceToken}`} user={user} type={active} conversation={activeConversation} onSave={saveConversation} onUserUpdate={setUser}/>

  async function logout() {
    try { await logoutAccount() } catch { /* Clear local login even if the server is unavailable. */ }
    clearAuthToken(); setUser(null); setConversations([]); setAuthState('guest')
  }

  if (localBatchPreview) return <div className="app-shell batch-preview-shell"><div className="atmosphere"/><main className="main"><Suspense fallback={<WorkspaceLoading fluid={active === 'film'}>正在加载工具…</WorkspaceLoading>}><QrBatchStudio/></Suspense></main></div>
  if (localAvatarPreview) return <div className="app-shell batch-preview-shell"><div className="atmosphere"/><main className="main"><PleaseDayAvatarStudio/></main></div>
  if (authState === 'checking') return <div className="auth-loading"><span className="brand-avatar"><BrandIcon alt="D-Gen"/></span><i/></div>
  return <div className="app-shell"><div className="atmosphere"/><Sidebar active={active} onChange={changeModule} imageMode={imageMode} onSelectImageMode={selectImageMode} moreTool={moreTool} onSelectMoreTool={selectMoreTool} onNew={() => user || active === 'compliance' || active === 'more' ? startNew(active, { createHistory: true }) : openLogin('image')} conversations={activeConversations} activeConversationId={activeConversationId} onSelectConversation={selectConversation} onPinConversation={togglePinConversation} onArchiveConversation={archiveConversation} onRenameConversation={renameConversation} onOpenArchive={openArchiveView} onOpenAdmin={openAdmin} onOpenWeeklyReports={() => openAdmin('weekly-reports')} theme={theme} onThemeChange={setTheme} open={sidebarOpen} onClose={() => setSidebarOpen(false)} user={user} onUserUpdate={setUser} onLogout={logout} onLogin={() => openLogin('general')}/><main className={`main${pageTitle ? " has-workspace-title" : ""}`}><Topbar onMenu={() => setSidebarOpen(true)}/>{storageWarning && <p role="alert" style={{padding: "10px 18px", margin: 0}}>浏览器本地空间已满，未提交的草稿在刷新或关闭后可能丢失，请及时保存。</p>}{pageTitle && <div className="workspace-title-slot"><ToolPageHeader eyebrow={pageTitle[0]} title={pageTitle[1]}/></div>}<Suspense fallback={<WorkspaceLoading fluid={active === 'film'}>正在加载工具…</WorkspaceLoading>}>{content}</Suspense></main>{loginPromptModule && <AuthScreen onClose={() => { setLoginPromptModule(null); setPendingImageMode(null) }} onAuthenticated={completeLogin}/>}</div>
}
