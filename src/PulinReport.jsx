import { imageCreditCost, UNIFORM_IMAGE_MODEL } from '../shared/modelCredits.js'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import ComposerSelect from './ComposerSelect.jsx'
import WorkspaceLoading from './WorkspaceLoading.jsx'
import {maleUniformAccessory} from './pulinUniformRules.js';
import { Fragment, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createConversationImageTask, downloadGeneratedImage, fileToDataUrl, waitForConversationImageTask } from './api.js'
import { imageDropProps } from './imageDropUpload.js'
import ImagePreview from './ImagePreview.jsx'
import './pulinReport.css'

const seasons = [
  { id: 'summer', name: '夏季', clothes: '白色短袖衬衫，深色西裤，黑色皮鞋' },
  { id: 'spring', name: '春秋', clothes: '白色长袖衬衫，深色西裤，黑色皮鞋，深色合身西装外套' },
  { id: 'winter', name: '冬季', clothes: '白色长袖衬衫，深色西装和西裤，黑色皮鞋，外穿深色长款大衣' },
]
const halfSeasons = seasons.map(season => ({ ...season, id: `${season.id}-half`, half: true }))
const pulinStyles = [
  { ...seasons[0], name: '款式1' },
  { id: 'pulin-long', name: '款式2', clothes: '白色长袖衬衫，深色西裤，黑色皮鞋，单穿衬衫，不搭配外套' },
  { ...seasons[1], name: '款式3' },
  { ...seasons[2], name: '款式4' },
]
const pulinHalfStyles = pulinStyles.map(style => ({ ...style, id: `${style.id}-half`, half: true }))
const genericStyles = [
  { ...seasons[0], name: '款式1' },
  { id: 'generic-long', name: '款式2', clothes: '白色长袖衬衫，深色西裤，黑色皮鞋' },
  { ...seasons[1], name: '款式3' },
  { ...seasons[2], name: '款式4' },
]
const genericHalfStyles = genericStyles.map(style => ({ ...style, id: `${style.id}-half`, half: true }))
function vankeExampleUrl(id, gender) {
  const file = gender === 'male' ? id.replace('vanke-', 'vanke-male-') : id
  const ext = gender === 'male' ? 'webp' : 'jpg'
  return `/uniform-examples/${file}.${ext}?v=badge-8`
}
const vankeNameplate = 'vanke-nameplate.png'
const yanxuanFullBadge = { file: 'yanxuan-logo.png', x: 0.585, y: 0.292, width: 0.085 }

const poloUniforms = [
  { business: '研选家POLO衫', brand: '研选家', prefix: 'yanxuan', logo: 'yanxuan-logo.png' },
  { business: '万物云POLO衫', brand: '万物云', prefix: 'onewo', logo: 'onewo-logo.png' },
  { business: '万科物业小黄衫', brand: '万科物业', prefix: 'vanke', logo: vankeNameplate },
]
const poloStyles = [
  { id: 'short', name: '短袖' },
  { id: 'long', name: '长袖' },
]
function poloSeasons(uniform, half) {
  return poloStyles.map(({ id, name }) => ({
    id: `${uniform.prefix}-${id}${half ? '-half' : ''}`,
    name,
    half,
    clothes: uniform.prefix === 'vanke'
      ? `浅暖黄色${name}翻领小黄衫，同色小纽扣，下摆自然垂在裤腰外并完整盖住裤腰，禁止将任何一侧衣摆扎进裤子；搭配黑色直筒长裤、黑色皮鞋`
      : `深海军蓝${name} POLO 衫，下摆自然垂在裤腰外并完整盖住裤腰，禁止将任何一侧衣摆扎进裤子；搭配黑色直筒长裤、纯白运动鞋`,
  }))
}
const allSeasons = [...pulinStyles, ...pulinHalfStyles, genericStyles[1], genericHalfStyles[1], ...poloUniforms.flatMap(uniform => [...poloSeasons(uniform, false), ...poloSeasons(uniform, true)])]
const initial = { portrait: '', uniformBusiness: '', uniformColor: '', gender: '', framing: 'full', cards: {}, wardrobeHistory: [], selectedWardrobe: [], mode: 'multiple', people: [], selected: '', title: '业绩战报', subtitle: '', data: '', report: '', region: '', performance: '', team: '', perPerson: '', inventory: '', rentals: '', newHomes: '' }
function wardrobePhotos(draft) {
  const photos = [...(draft.wardrobeHistory || [])];
  for (const [seasonId, card] of Object.entries(draft.cards || {})) {
    if (card.url && !photos.some(photo => photo.url === card.url)) photos.push({id:card.url,url:card.url,seasonId});
  }
  return photos;
}
function uniformStyleName(season) {
  if (season.name.startsWith('款式')) return season.name
  const sleeve = poloStyles.findIndex(style => style.name === season.name)
  return `款式${sleeve >= 0 ? sleeve + 1 : seasons.findIndex(style => style.name === season.name) + 1}`
}
function wardrobeName(photo) {
  const season=allSeasons.find(item=>item.id===photo.seasonId);
  return season ? `${uniformStyleName(season)}${season.half ? '半身' : '全身'}` : '人物着装照';
}
const listeners = new Set()
let state = initial
let loadedKey = ''
let loadPromise
const taskStates = new Map()
const active = new Set()
const submittingUniformCards = new Set()
const uniformCardKey = (owner, season) => `${owner}:${season}`
function key(taskId) { return 'pulin-report:' + taskId }
function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('dgen-pulin-report', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('drafts')
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}
async function readDraft(id) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readonly')
    const req = tx.objectStore('drafts').get(id)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => db.close()
  })
}
let writes = Promise.resolve()
function update(change, id = loadedKey) {
  const current = taskStates.get(id) || (id === loadedKey ? state : initial)
  const next = typeof change === 'function' ? change(current) : { ...current, ...change }
  taskStates.set(id, next)
  const wasRunning = (current.reportStatus === 'running' || Object.values(current.cards || {}).some(card => card.status === 'running'))
  const isRunning = (next.reportStatus === 'running' || Object.values(next.cards || {}).some(card => card.status === 'running'))
  if (wasRunning !== isRunning) window.dispatchEvent(new CustomEvent('pulin-report-status', { detail: { id: id.slice('pulin-report:'.length), status: isRunning ? 'running' : 'idle' } }))
  if (id === loadedKey) state = next
  const snapshot = structuredClone(next)
  writes = writes.catch(() => {}).then(async () => {
    const db = await database()
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite')
      tx.objectStore('drafts').put(snapshot, id)
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); reject(tx.error) }
    })
  }).catch(() => { state = { ...state, storageError: '本地保存失败，刷新后草稿可能丢失。' }; listeners.forEach(fn => fn(state)) })
  if (id === loadedKey) listeners.forEach(fn => fn(state))
}
async function initialize(taskId) {
  const id = key(taskId)
  if (loadedKey === id) return
  if (loadPromise) await loadPromise
  loadPromise = (async () => {
    const draft = taskStates.get(id) || await readDraft(id).catch(() => null)
    state = draft && draft !== initial ? { ...initial, ...draft } : initial
    if (state.uniformBusiness === 'generic' && state.uniformColor === 'white') {
      state = { ...state, uniformColor: 'black', wardrobeHistory: wardrobePhotos(state), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' }
    }
    taskStates.set(id, state)
    loadedKey = id
    listeners.forEach(fn => fn(state))
    if (state.reportStatus === 'running') {
      if (state.teamPipeline && !state.reportTaskId) void runTeamPipeline(id)
      else if (state.reportTaskId) void finishTeamReport(state.reportTaskId, id)
      else update({ reportStatus: 'error', reportError: '提交状态未确认，请先检查生成记录再重试。' }, id)
    }
    for (const [season, card] of Object.entries(state.cards)) {
      if (card.status === 'running' && card.taskId) void finish(season, card.taskId, id)
      else if (card.status === 'running' && !submittingUniformCards.has(uniformCardKey(id, season))) update(current => ({ ...current, cards: { ...current.cards, [season]: { status: 'error', error: '任务提交状态未确认，请检查生成记录后重试。' } } }), id)
    }
  })()
  await loadPromise
  loadPromise = null
}
export async function resumePulinReportTasks(taskId) {
  const owner = key(taskId)
  const draft = taskStates.get(owner) || await readDraft(owner).catch(() => null)
  if (!draft) return
  taskStates.set(owner, draft)
  if (draft.reportStatus === 'running' && draft.teamPipeline && !draft.reportTaskId) void runTeamPipeline(owner)
  else if (draft.reportStatus === 'running' && draft.reportTaskId) void finishTeamReport(draft.reportTaskId, owner)
  const cards = Object.entries(draft.cards || {})
  for (const [season, card] of cards) {
    if (card.status === 'running' && card.taskId) void finish(season, card.taskId, owner)
    else if (card.status === 'running' && !submittingUniformCards.has(uniformCardKey(owner, season))) update(current => ({ ...current, cards: { ...current.cards, [season]: { status: 'error', error: '任务提交状态未确认，请检查生成记录后重试。' } } }), owner)
  }
  const current = taskStates.get(owner)
  window.dispatchEvent(new CustomEvent('pulin-report-status', { detail: { id: taskId, status: (current.reportStatus === 'running' || Object.values(current.cards || {}).some(card => card.status === 'running')) ? 'running' : 'idle' } }))
}
const uniformVersion = (id, pulin, generic) => generic && /^(summer|generic-long|spring)(-half)?$/.test(id) ? 5 : pulin && id.startsWith('summer') ? 6 : id.startsWith('vanke-') ? 6 : id.startsWith('yanxuan-long') ? 4 : 3

async function finish(id, taskId, owner) {
  if (active.has(taskId)) return
  active.add(taskId)
  try {
    const result = await waitForConversationImageTask(taskId)
    const card = taskStates.get(owner)?.cards[id]
    const url = card?.cropToFraming
      ? await cropPortraitPhoto(result.urls[0], id.endsWith('-half'), card.poloLogo || (card.applyYanxuanLogo ? poloUniforms[0].logo : undefined))
      : result.urls[0]
    update(current => ({ ...current, wardrobeHistory: [...wardrobePhotos(current), {id:url,url,seasonId:id,batchId:current.wardrobeBatchId || 'legacy'}], cards: { ...current.cards, [id]: { status: 'done', url, uniformVersion: uniformVersion(id, card?.pulin, card?.generic), gender: current.cards[id]?.gender || current.gender } } }), owner)
  } catch (error) {
    update(current => ({ ...current, cards: { ...current.cards, [id]: { ...current.cards[id], status: 'error', error: error.message } } }), owner)
  } finally { active.delete(taskId) }
}
const uniformColors = [
  { value: 'black', label: '黑' },
  { value: 'gray', label: '灰' },
]
const resolveUniformColor = value => uniformColors.find(option => option.value === value) ?? uniformColors[0]

async function buildUniformPromptPayload({ portrait, uniformBusiness, uniformColor, gender, season }) {
  const generic = uniformBusiness === 'generic'
  const polo = poloUniforms.find(uniform => uniform.business === uniformBusiness)
  const { value: colorId } = resolveUniformColor(uniformColor)
  const images = [await compressReference(portrait)]
  const female = !generic && !polo && gender === 'female'
  if (female) {
    const collarReferences = await Promise.all([
      `/uniform-examples/pulin-female-${season.id}.webp`,
      '/pulin-collar-emblem-reference.png',
    ].map(async path => {
      const response = await fetch(path)
      if (!response.ok) throw new Error('着装参考图加载失败，请重试')
      return fileToDataUrl(await response.blob())
    }))
    images.push(...collarReferences)
  }
  const isVanke = polo?.prefix === 'vanke'
  if (isVanke) {
    const response = await fetch(vankeExampleUrl(season.id, gender))
    if (!response.ok) throw new Error('着装示意图加载失败，请重试')
    images.push(await fileToDataUrl(await response.blob()))
  }
  const accessory = isVanke
    ? `第二张参考图是本次着装、发型、正面姿势和取景的模板。只使用第一张图还原人物身份，不继承第一张图的转头、拍摄角度、服装或背景。严格复现第二张图的平视正脸，鼻梁居中，双眼直视镜头，双肩水平并正对镜头；禁止侧脸、三分之二侧面、歪头或转肩。${gender === 'male' ? '发型以本人照片为准，禁止丸子发髻、黑色发网和头花。' : '两款女装都必须将全部长发收起梳成丸子发髻，严格复现第二张参考图头顶的黑色网状发网及紧贴发髻两侧的黄绿色黑边缎带发饰（发饰样式必须与第二张图完全一致，禁止画成大蝴蝶结或带花瓣的植物花朵），正面清晰可见。禁止披发、散发、低马尾以及肩部垂发，不沿用原照发型。'}保留浅灰背景。衣服为图中的浅暖黄色针织 ${season.name} POLO 衫，套头结构，同色三扣短门襟止于上胸；第三颗扣子下方直到裤腰必须是连续无缝的整片针织面料，没有纽扣、开口、门襟缝线或纵向压线；袖口使用针织收口。上衣下摆必须自然垂在裤腰外并完整盖住裤腰，禁止将任何一侧衣摆扎进裤子。匹配模板的头肩大小和胸口高度；两枚胸标由系统合成，对应位置保留平整纯色布面，不画标识、胸牌或文字。严格匹配模板领尖、腋下及胸部在画面中的位置，确保徽章落在胸前而非袖笼附近。`
    : polo
    ? `使用深海军蓝翻领 POLO 衫，正面白色小纽扣。整件衣服保持纯色，禁止任何标志、刺绣、文字、胸牌、领花或领带。人物正面居中、双肩水平，头发、手臂不得遮挡左胸。给后期胸标预留平整布面，佩戴者左胸中心约在画面横向 ${season.half ? '67%、纵向 61%' : '58.5%、纵向 29%'}（从左上角算起）。`
    : generic ? `佩戴暗蓝色领带。服装不带品牌标识或工牌。` : female
    ? '第二张参考图是本次女款着装与领花的唯一标准示范（只使用第一张图还原人物五官、发型与身份，不继承第二张图的人脸，也不继承第一张图的服装）。领口必须佩戴与第二张参考图完全一致的柔和浅蜜桃橙色（浅橙粉色）素面双尖领花：纯色细密织纹、无任何杂色条纹或斑驳纹理，禁止卡其褐色、土黄色或粗麻质感；版型、宽度、长度及在衬衫领口下的垂坠位置完全复现第二张图（穿西装外套时领花位于西装领口内侧，两侧边缘被西装翻领自然遮住一部分，禁止压在西装翻领外面）。第三张图是同一枚领花圆徽的近照，仅作为圆徽的轮廓、底色与图案依据：徽面为哑光浅米色，中央为深灰色向右飞鸟剪影，保留鸟喙、展开双翼和尖尾，不改画为圆点、眼形、空心圆或其他图案，圆徽保持小巧、不放大，位置固定于双尖领花的顶部中央。禁止长领带和横向蝴蝶结。'
    : maleUniformAccessory(season.id)
  const femaleSpring = female && (season.id === 'spring' || season.id === 'spring-half')
  const clothingColor = colorId === 'gray' ? '中灰' : '黑'
  const shortShirtOnly = season.id.startsWith('summer')
  const longShirtOnly = season.id.startsWith('generic-long')
  const genericJacket = shortShirtOnly
    ? '款式1，上身最外层只能是短袖衬衫。衬衫袖口、肩部和胸前完整可见。禁止穿西装外套、马甲、开衫、大衣或其他外搭。'
    : longShirtOnly
      ? '款式2，上身最外层只能是长袖衬衫，单穿长袖衬衫，不搭配外套。衬衫长袖、袖口、肩部和胸前完整可见。禁止穿西装外套、马甲、开衫、大衣或其他外搭。'
      : `款式3，必须在长袖衬衫外穿${clothingColor}色西装外套，清楚显示西装翻领、外套肩线及袖子。`
  const clothes = generic
    ? `${genericJacket}${colorId === 'black' ? '白色' : '浅蓝色'}衬衫，${clothingColor}色西裤，黑色皮鞋`
    : femaleSpring ? '黑色合身西装外套，内搭白色长袖衬衫，黑色西裤和黑色皮鞋。' : season.clothes
  const vankeFullFraming = '保持人物真实自然的约7头身比例和自然腿长，禁止头小腿长或拉长躯干腿部，镜头比示意图稍拉远。完整保留头顶到鞋底，人物高度约占画面高度的 86%，头顶及鞋底各留约 7% 的背景，人物居中。'
  const framing = season.half
    ? '5:7 竖版半身职业照。镜头拉远，完整拍到头顶、发髻、双肩、胸部和腹部，画面下缘落在腹部，不出现裤腿。以最终裁切后为准，最高发丝或发饰与画面上缘之间留出约 8% 画高的背景，两侧肩部也留出裁切余量。禁止头贴边、裁掉头发或拍成大头特写，领口配饰完整可见。参考图的取景和人物大小如与此规则冲突，以此规则为准。'
    : isVanke
      ? vankeFullFraming
      : '9:16 竖版全身构图，完整头部到鞋子，左右各留边，四肢和衣物远离画面边缘。'
  const badgeClearance = polo
    ? `${isVanke && gender !== 'male' ? '' : '保留原有发型，长发自然拨到肩后。'}预留的${isVanke ? '左右两处胸标布面' : '左胸胸标布面'}必须完整露出，头发、手臂和配饰不得遮挡。`
    : ''
  const prompt = `第一张参考图仅用于还原人物。生成同一个人的真人写实职业肖像，保持五官、年龄、肤色和身份特征，不换脸，不卡通。${generic ? '必须严格按以下服装换装，不继承人物参考图里的衣服：' : `${season.name}着装：`}${clothes}。${accessory}${badgeClearance}${generic || polo ? '' : '西装和大衣的翻领及胸前保持纯色面料，不添加胸徽、胸牌、别针或胸针。'}正面站立，自然姿态，浅灰背景。均匀柔光，眼睛和领口清晰对焦，保留自然肤质，避免脸部色带和过度磨皮。${framing}不加文字。`
  return { images, prompt, pulin: !generic && !polo, generic }
}

async function generate(season, owner = loadedKey) {
  const draft = taskStates.get(owner) || state
  const reference = draft.portrait
  const generic = draft.uniformBusiness === 'generic'
  const polo = poloUniforms.find(uniform => uniform.business === draft.uniformBusiness)
  if (!reference || (!generic && !polo && !['female', 'male'].includes(draft.gender)) || draft.cards[season.id]?.status === 'running') return
  const submissionKey = uniformCardKey(owner, season.id)
  submittingUniformCards.add(submissionKey)
  update(current => ({ ...current, cards: { ...current.cards, [season.id]: { status: 'running', cropToFraming: true, ...(polo && { poloLogo: polo.logo }), gender: draft.gender } } }), owner)
  try {
    const { images, prompt, pulin } = await buildUniformPromptPayload({
      portrait: reference,
      uniformBusiness: draft.uniformBusiness,
      uniformColor: draft.uniformColor,
      gender: draft.gender,
      season,
    })
    const result = await createConversationImageTask({
      prompt, images, model: UNIFORM_IMAGE_MODEL, resolution: '1k', quality: 'high', aspectRatio: season.half ? '3:4' : '9:16', knowledge: {},
    })
    const taskId = result.task.id
    update(current => ({ ...current, cards: { ...current.cards, [season.id]: { ...current.cards[season.id], status: 'running', taskId, pulin, generic } } }), owner)
    submittingUniformCards.delete(submissionKey)
    await finish(season.id, taskId, owner)
  } catch (error) {
    update(current => ({ ...current, cards: { ...current.cards, [season.id]: { ...current.cards[season.id], status: 'error', error: error.message } } }), owner)
  } finally { submittingUniformCards.delete(submissionKey) }
}
function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片读取失败，请重新选择'))
    image.src = source
  })
}
async function compressReference(source, maxEdge = 1600) {
  const image = await loadImage(source)
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('无法处理人物参考图，请重新选择照片')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  try {
    return canvas.toDataURL('image/jpeg', 0.86)
  } catch {
    throw new Error('无法处理人物参考图，请重新选择照片')
  }
}
async function teamIdentityReference(source, index) {
  const image = await loadImage(source)
  const canvas = document.createElement('canvas')
  canvas.width = 1400; canvas.height = 1600
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1400, 1600)
  const scale = Math.min(850 / image.width, 1450 / image.height)
  ctx.drawImage(image, (850-image.width*scale)/2, 110, image.width*scale, image.height*scale)
  // Portrait uploads are centered: retain the complete source and add a larger
  // upper-body detail, so full-length references do not reduce faces to pixels.
  const cropWidth = Math.min(image.width, image.height * .65)
  const cropHeight = Math.min(image.height, cropWidth * 1.3)
  ctx.drawImage(image, (image.width-cropWidth)/2, 0, cropWidth, cropHeight, 870, 110, 510, 663)
  ctx.fillStyle = '#111'; ctx.font = 'bold 38px sans-serif'
  ctx.fillText(`人物 ${index + 1} / 同一人的原图与上半身细节`, 35, 65)
  return canvas.toDataURL('image/jpeg', .95)
}
function isShirtFabricPixel(red, green, blue, alpha, yellowShirt) {
  if (alpha !== 255) return false
  return yellowShirt
    ? red >= 165 && green >= 145 && red >= green && red - green <= 38 && green - blue >= 28
    : blue >= red + 7 && blue >= green + 4 && blue <= 150
}

function isUniformBadgeFabric(data, yellowShirt) {
  for (let pixel = 0; pixel < data.length; pixel += 4) {
    const red = data[pixel]
    const green = data[pixel + 1]
    const blue = data[pixel + 2]
    const matchesFabric = yellowShirt
      ? red >= 165 && green >= 145 && red >= green && red - green <= 48 && green >= blue + 8
      : blue >= red + 7 && blue >= green + 4 && blue <= 150
    if (!matchesFabric || data[pixel + 3] !== 255) return false
  }
  return true
}

function detectShirtChest(context, width, height, yellowShirt) {
  const yStart = Math.floor(height * 0.14)
  const yEnd = Math.floor(height * 0.62)
  const xBandStart = Math.floor(width * 0.42)
  const xBandEnd = Math.ceil(width * 0.58)
  const bandData = context.getImageData(xBandStart, yStart, xBandEnd - xBandStart, yEnd - yStart).data
  const bandWidth = xBandEnd - xBandStart
  const rowHasShirt = []
  for (let row = 0; row < yEnd - yStart; row++) {
    let hits = 0
    for (let col = 0; col < bandWidth; col++) {
      const idx = (row * bandWidth + col) * 4
      if (isShirtFabricPixel(bandData[idx], bandData[idx + 1], bandData[idx + 2], bandData[idx + 3], yellowShirt)) hits++
    }
    rowHasShirt.push(hits >= bandWidth * 0.45)
  }
  let bestTop = -1, bestBot = -1, curTop = -1, gap = 0
  for (let row = 0; row < rowHasShirt.length; row++) {
    if (rowHasShirt[row]) {
      if (curTop === -1) curTop = row
      gap = 0
      if (row - curTop > bestBot - bestTop) { bestTop = curTop; bestBot = row }
    } else if (curTop !== -1) {
      gap++
      if (gap > 4) { curTop = -1; gap = 0 }
    }
  }
  if (bestTop < 0 || (bestBot - bestTop) < height * 0.16) return null
  const shirtH = bestBot - bestTop
  const chestY = yStart + bestTop + Math.round(shirtH * (yellowShirt ? 0.24 : 0.225))
  const xScanStart = Math.floor(width * 0.20)
  const xScanEnd = Math.ceil(width * 0.80)
  const rowData = context.getImageData(xScanStart, chestY, xScanEnd - xScanStart, 1).data
  let spanLeft = -1, spanRight = -1, curLeft = -1, xGap = 0
  for (let col = 0; col < xScanEnd - xScanStart; col++) {
    const idx = col * 4
    const hit = isShirtFabricPixel(rowData[idx], rowData[idx + 1], rowData[idx + 2], rowData[idx + 3], yellowShirt)
    if (hit) {
      if (curLeft === -1) curLeft = col
      xGap = 0
      if (col - curLeft > spanRight - spanLeft) { spanLeft = curLeft; spanRight = col }
    } else if (curLeft !== -1) {
      xGap++
      if (xGap > Math.max(6, Math.round(width * 0.015))) { curLeft = -1; xGap = 0 }
    }
  }
  if (spanLeft < 0 || (spanRight - spanLeft) < width * 0.25) return null
  const xLeft = (xScanStart + spanLeft) / width
  const xRight = (xScanStart + spanRight) / width
  const upperChestY = yStart + bestTop + Math.round(shirtH * 0.205)
  let minTorsoSpan = Infinity, torsoCenter = (xLeft + xRight) / 2
  for (const frac of [0.50, 0.54, 0.58, 0.62]) {
    const wy = Math.min(height - 1, yStart + bestTop + Math.round(shirtH * frac))
    const wData = context.getImageData(xScanStart, wy, xScanEnd - xScanStart, 1).data
    let wLeft = -1, wRight = -1, wCur = -1, wGap = 0
    for (let col = 0; col < xScanEnd - xScanStart; col++) {
      const idx = col * 4
      if (isShirtFabricPixel(wData[idx], wData[idx + 1], wData[idx + 2], wData[idx + 3], yellowShirt)) {
        if (wCur === -1) wCur = col
        wGap = 0
        if (col - wCur > wRight - wLeft) { wLeft = wCur; wRight = col }
      } else if (wCur !== -1) {
        wGap++
        if (wGap > 4) { wCur = -1; wGap = 0 }
      }
    }
    if (wLeft >= 0 && (wRight - wLeft) >= width * 0.18) {
      const spanRatio = (wRight - wLeft) / width
      if (spanRatio < minTorsoSpan) {
        minTorsoSpan = spanRatio
        torsoCenter = ((xScanStart + wLeft) / width + (xScanStart + wRight) / width) / 2
      }
    }
  }
  const chestSpan = xRight - xLeft
  const torsoSpan = minTorsoSpan < 0.36 ? minTorsoSpan : (Number.isFinite(minTorsoSpan) ? minTorsoSpan : chestSpan) * 0.64
  return { center: (xLeft + xRight) / 2, span: chestSpan, chestY: chestY / height, upperChestY: upperChestY / height, torsoCenter, torsoSpan }
}

async function cropPortraitPhoto(url, half, poloLogo) {
  const image = await loadImage(url)
  const { naturalWidth, naturalHeight } = image
  const ratio = half ? 5 / 7 : 9 / 16
  const width = Math.min(naturalWidth, naturalHeight * ratio)
  const height = width / ratio
  if (!poloLogo && Math.abs(naturalWidth - width) < 1 && Math.abs(naturalHeight - height) < 1) return url

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const x = (naturalWidth - width) / 2
  const y = half ? 0 : (naturalHeight - height) / 2
  const context = canvas.getContext('2d')
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height)
  if (poloLogo) {
    const isYellow = poloLogo === vankeNameplate
    const chest = !half ? detectShirtChest(context, canvas.width, canvas.height, isYellow) : null
    const badges = isYellow
      ? [
          {
            file: 'vanke-shield.png',
            x: half ? 0.36 : chest ? chest.center - 0.185 * chest.span : 0.432,
            y: half ? 0.65 : chest ? chest.chestY : 0.285,
            width: half ? 0.093 : chest ? Math.min(0.062, Math.max(0.048, chest.span * 0.132)) : 0.055,
          },
          {
            file: poloLogo,
            x: half ? 0.64 : chest ? chest.center + 0.16 * chest.span : 0.562,
            y: half ? 0.63 : chest ? chest.chestY - 0.004 : 0.281,
            width: half ? 0.12 : chest ? Math.min(0.08, Math.max(0.062, chest.span * 0.17)) : 0.072,
          },
        ]
      : !half && poloLogo === yanxuanFullBadge.file
        ? [{
            ...yanxuanFullBadge,
            x: chest ? chest.torsoCenter + 0.28 * chest.torsoSpan : yanxuanFullBadge.x,
            y: chest ? chest.upperChestY : yanxuanFullBadge.y,
            width: chest ? Math.min(0.082, Math.max(0.060, chest.torsoSpan * 0.27)) : yanxuanFullBadge.width,
          }]
        : [{
            file: poloLogo,
            x: half ? 0.67 : chest ? chest.center + 0.19 * chest.span : 0.585,
            y: half ? 0.61 : chest ? chest.chestY : 0.292,
            width: half ? 0.135 : chest ? Math.min(0.092, Math.max(0.072, chest.span * 0.19)) : 0.085,
          }]
    const logos = await Promise.all(badges.map(({ file }) => loadImage(`/uniform-examples/${file}${file === vankeNameplate ? '?v=5' : ''}`)))
    context.imageSmoothingQuality = 'high'
    const placements = badges.map((badge, i) => {
      const logo = logos[i]
      const logoWidth = canvas.width * badge.width
      const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth
      const left = canvas.width * badge.x - logoWidth / 2
      const top = canvas.height * badge.y - logoHeight / 2
      const sampleX = Math.floor(left)
      const sampleY = Math.floor(top)
      const { data } = context.getImageData(sampleX, sampleY, Math.ceil(left + logoWidth) - sampleX, Math.ceil(top + logoHeight) - sampleY)
      if (!isUniformBadgeFabric(data, poloLogo === vankeNameplate)) {
        throw new Error('胸标区域未完整露出，请重试生成。')
      }
      return [logo, left, top, logoWidth, logoHeight]
    })
    for (const placement of placements) context.drawImage(...placement)
  }
  return canvas.toDataURL('image/png')
}
async function runTeamPipeline(owner) {
  const runtime = 'team-pipeline:' + owner
  if (active.has(runtime)) return
  active.add(runtime)
  try {
    let job = taskStates.get(owner).teamPipeline
    const outcomes = await Promise.allSettled(job.sources.map(async (_, index) => {
      if (job.people[index]?.url) return
      let taskId=job.people[index]?.taskId
      if (!taskId) {
        const result=await createConversationImageTask({prompt:'严格以参考图还原这一个人，不换脸、不美化、不调整五官，保留独有脸型、眼睛、鼻子、嘴、年龄、肤色和发型。仅更换为春秋着装：深色合身西装、白衬衫、黑皮鞋。默认佩戴橙色行政长领带，领带必须有清晰细长的垂直形状，禁止领花、蝴蝶结和短飘带；只有长发且女性特征明显时才佩戴橙色领花，无法确定时一律使用橙色领带。完整头到鞋，浅灰背景，不加文字。',images:[await compressReference(job.sources[index])],model:UNIFORM_IMAGE_MODEL,resolution:'1k',quality:'high',aspectRatio:'9:16',knowledge:{}})
        taskId=result.task.id
        job.people[index]={taskId}
        update({teamPipeline:structuredClone(job)},owner)
      }
      const result=await waitForConversationImageTask(taskId)
      if (!result.urls?.[0]) throw new Error(`第${index+1}个人物形象没有返回图片`)
      job.people[index]={taskId,url:result.urls[0]}
      update(current=>({...current,teamPipeline:structuredClone(job),wardrobeHistory:[...wardrobePhotos(current),{id:result.urls[0],url:result.urls[0],seasonId:'spring'}]}),owner)
    }))
    const failed = outcomes.find(result => result.status === 'rejected')
    if (failed) throw failed.reason

    if (!job.groupTaskId) {
      const images=await Promise.all(job.people.map((person,index)=>teamIdentityReference(job.sources[index],index)))
      const result=await createConversationImageTask({prompt:`每张参考板是对应人物的原始照片与面部细节，逐一严格对照原图保留不同人物的真实身份，不得混合、平均或复制五官。为各人生成春秋着装后组合为合照，恰好${images.length}人，不新增、不重复，逐一保持编号对应的真实面貌、年龄、肤色与发型；深色西装白衬衫，默认每人佩戴清晰细长的橙色行政领带，只有长发且女性特征明显的人使用橙色领花，不确定一律领带。禁止把领带画成领花或蝴蝶结。部分站立部分坐在黑色椅子，头到鞋完整。纯#00ff00背景，无阴影无文字。`,images,model:UNIFORM_IMAGE_MODEL,resolution:'2k',quality:'high',aspectRatio:'1:1',knowledge:{},removeBackground:true,backgroundColor:'#00ff00'})
      job.groupTaskId=result.task.id
      update({teamPipeline:structuredClone(job),reportTaskId:result.task.id},owner)
    }
    await finishTeamReport(job.groupTaskId,owner)
  } catch(error) {update({reportStatus:'error',reportError:error.message},owner)}
  finally {active.delete(runtime)}
}
async function makeReport() {
  const owner = loadedKey
  const draft = state
  if (draft.reportStatus === 'running') return
  const chosen = wardrobePhotos(draft).filter(photo => (draft.selectedWardrobe || []).includes(photo.id)).map(photo=>photo.url)
  const sources = draft.mode === 'single' ? (chosen.length ? chosen.slice(0,1) : draft.people.slice(0,1)) : [...chosen, ...draft.people].slice(0,10)
  if (!sources.length) throw new Error('请先选择人物形象照')
  if (draft.mode === 'multiple' && sources.length > 8) throw new Error('团队战报最多支持 8 张人物参考照，请减少形象照后重试')
  if (draft.mode === 'single' && (!draft.title.trim() || !draft.data.trim())) throw new Error('请填写战报标题和数据')
  if (draft.mode === 'multiple' && (!draft.region?.trim() || !draft.performance?.trim())) throw new Error('请填写片区和累计业绩')
  update({ reportStatus: 'running', reportError: '', report: '', reportDraft: { ...draft, portrait: '', people: [], cards: {}, wardrobeHistory: [], report: '', teamCutout: draft.mode === 'multiple' } }, owner)
  if (draft.mode === 'multiple') {
    update({teamPipeline:{sources,people:[]},reportTaskId:null},owner)
    await runTeamPipeline(owner)
    return
  }
  if (draft.mode === 'multiple' || draft.people.length) {
    try {
      const background = await fetch(draft.mode === 'multiple' ? '/pulin-team-background.jpg' : '/pulin-report-background.png').then(r => r.blob()).then(fileToDataUrl)
      const compressedSources = await Promise.all(sources.map((source,index) => draft.mode === 'multiple' ? teamIdentityReference(source,index) : compressReference(source)))
      const collarResponse = await fetch('/pulin-collar-reference.png')
      if (!collarResponse.ok) throw new Error('领花规范参考图加载失败，请重试')
      const collarReference = await fileToDataUrl(await collarResponse.blob())
      const teamPrompt = `只生成一组真人摄影风格团队人物抠图。参考图共有 ${compressedSources.length} 张，每张参考板编号对应一个不同的人；同一板中的原图和放大细节是同一个人，不能算成两个人。人物按编号从后排左至右、再前排左至右排列，面部必须严格对应同编号原图，不得平均五官、套用同一张脸或以相似人物替代。画面必须恰好出现 ${compressedSources.length} 人，每人仅出现一次，禁止新增人物或复制人物。逐一保持每人的五官、年龄、肤色、发型与身份特征，不要美化或替换面貌。穿深色正式西装、白色衬衫。最后一张是领花规范参考图，不是人物，不计入人数。女性领口必须使用该参考图的橙色领花：顶部圆形扣饰、两片交叠向下的尖角，尺寸适中、对称贴合领口，禁止长领带、横向蝴蝶结、丝巾和任意飘带。人物参考图只用于还原面貌身份，不作为服装配饰依据。服装与配饰统一按朴邻品牌BI执行，不按长短发判断性别。男性使用橙色行政领带，外套扣好，领带下半段和尖端必须被前襟遮住。部分站立、部分坐在简洁的黑色椅子上，人物完整，从头到鞋无遮挡，构图紧凑，边缘留白。背景必须是纯色 #00ff00 绿色，无渐变、无阴影、无舞台、无文字、无装饰，不能穿绿色。`
      const result = await createConversationImageTask({
        prompt: draft.mode === 'single'
          ? '参考第二张人物照片生成同一人的春秋着装全身形象，保持面貌身份，白色衬衫和深色合身西装，人物照片仅用于保持面貌身份，不沿用原照片服装配饰，统一按朴邻品牌BI穿着；男性橙色行政领带下半段收于扣好的西装内，女性领花必须参照最后一张领花规范图的顶部圆扣和两片交叠下垂尖角，禁止长领带、横向蝴蝶结或丝巾，不按头发长短判断性别。背景简洁，不添加文字。'
          : teamPrompt,
        images: draft.mode === 'single' ? [background, ...compressedSources, collarReference] : [...compressedSources, collarReference],
        model: UNIFORM_IMAGE_MODEL, resolution: draft.mode === 'multiple' ? '2k' : '1k', quality: 'high',
        aspectRatio: draft.mode === 'single' ? '9:16' : '1:1', knowledge: {},
        ...(draft.mode === 'multiple' ? { removeBackground: true, backgroundColor: '#00ff00' } : {}),
      })
      update({ reportTaskId: result.task.id }, owner)
      await finishTeamReport(result.task.id, owner)
    } catch (error) { update({ reportStatus: 'error', reportError: error.message }, owner); throw error }
    return
  }
  try { await renderSingleReport(sources[0], draft, owner) }
  catch (error) { update({ reportStatus: 'error', reportError: error.message }, owner); throw error }
}
async function renderSingleReport(source, draft, owner) {
  const sources = [source]
  const lines = draft.data.split('\n').filter(line => line.trim())
  if (!draft.title.trim() || !lines.length) throw new Error('请填写战报标题和数据')
  if (lines.length > 6 || lines.some(line => line.length > 28)) throw new Error('战报数据最多 6 行，每行最多 28 个字')
  const images = await Promise.all(['/pulin-report-background.png', ...sources].map(loadImage))
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1440
  const ctx = canvas.getContext('2d')
  ctx.drawImage(images[0], 0, 0, 1080, 1440)
  ctx.fillStyle = '#bd4a17'
  ctx.font = 'bold 76px sans-serif'
  ctx.fillText(draft.title.slice(0, 12), 76, 140, 920)
  ctx.font = 'bold 28px sans-serif'
  ctx.fillText('朴邻', 930, 140)
  ctx.fillStyle = '#593e33'
  ctx.font = '30px sans-serif'
  ctx.fillText(draft.subtitle.slice(0, 24), 80, 200)
  const portraits = images.slice(1)
  const columns = Math.min(portraits.length, portraits.length > 6 ? 4 : 3)
  const rows = Math.ceil(portraits.length / columns)
  const width = Math.min(430, 900 / columns)
  const height = rows === 1 ? Math.min(620, width * 1.4) : Math.min(315, (700 - (rows - 1) * 12) / rows)
  const start = (1080 - width * columns) / 2
  portraits.forEach((image, i) => {
    const x = start + (i % columns) * width
    const y = 250 + Math.floor(i / columns) * (height + 12)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x + 8, y, width - 16, height, 24)
    ctx.clip()
    const scale = Math.max((width - 16) / image.width, height / image.height)
    ctx.drawImage(image, x + 8 + (width - 16 - image.width * scale) / 2, y + (height - image.height * scale) / 2, image.width * scale, image.height * scale)
    ctx.restore()
  })
  ctx.fillStyle = '#4e3027'
  ctx.font = 'bold 40px sans-serif'
  lines.forEach((line, i) => ctx.fillText(line, 100, 1000 + i * 58, 880))
  update(current => ({ ...current, report: canvas.toDataURL('image/png'), reportStatus: 'done', reportTaskId: null }), owner)
}
async function finishTeamReport(taskId, owner) {
  const runtimeKey = `report:${taskId}`
  if (active.has(runtimeKey)) return
  active.add(runtimeKey)
  try {
    const output = await waitForConversationImageTask(taskId)
    const draft = taskStates.get(owner)?.reportDraft
    if (!draft) throw new Error('无法恢复战报数据，请重新生成')
    if (draft.mode === 'single') await renderSingleReport(output.urls[0], draft, owner)
    else await renderTeamReport(output.urls[0], draft, owner)

  } catch (error) { update({ reportStatus: 'error', reportError: error.message, reportTaskId: null }, owner) }
  finally { active.delete(runtimeKey) }
}
async function renderTeamReport(url, draft, owner) {
  const [image, background] = await Promise.all([loadImage(url), loadImage('/pulin-team-background.jpg')])
  const canvas = document.createElement('canvas')
  canvas.width = 826; canvas.height = 1903
  const ctx = canvas.getContext('2d')
  ctx.drawImage(background, 0, 0, canvas.width, canvas.height)
  if (draft.teamCutout) {
    const scratch = document.createElement('canvas')
    scratch.width = image.naturalWidth
    scratch.height = image.naturalHeight
    const scan = scratch.getContext('2d', { willReadFrequently: true })
    scan.drawImage(image, 0, 0)
    const pixels = scan.getImageData(0, 0, scratch.width, scratch.height).data
    let left = scratch.width, right = -1, top = scratch.height, bottom = -1
    for (let y = 0; y < scratch.height; y++) {
      for (let x = 0; x < scratch.width; x++) {
        if (pixels[(y * scratch.width + x) * 4 + 3] < 32) continue
        left = Math.min(left, x); right = Math.max(right, x)
        top = Math.min(top, y); bottom = Math.max(bottom, y)
      }
    }
    if (right < left || left === 0 && top === 0 && right === scratch.width - 1 && bottom === scratch.height - 1) {
      throw new Error('人物背景未能去除，请重新生成')
    }
    const sourceWidth = right - left + 1
    const sourceHeight = bottom - top + 1
    const scale = Math.min(760 / sourceWidth, 610 / sourceHeight)
    const width = sourceWidth * scale, height = sourceHeight * scale
    ctx.drawImage(image, left, top, sourceWidth, sourceHeight, (826 - width) / 2, 960 - height, width, height)
  } else {
    // Existing in-flight tasks use the previous full-poster generation format.
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height)
    const width = image.width * scale, height = image.height * scale
    ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
    const headerHeight = 335, boundary = 985
    ctx.drawImage(background, 0, 0, background.width, background.height * headerHeight / canvas.height, 0, 0, canvas.width, headerHeight)
    const sourceY = background.height * boundary / canvas.height
    ctx.drawImage(background, 0, sourceY, background.width, background.height - sourceY, 0, boundary, canvas.width, canvas.height - boundary)
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = '#f2c893'
  ctx.font = 'bold 42px sans-serif'
  ctx.fillText(draft.region, 413, 1050, 650)
  ctx.strokeStyle = '#d6a76f'
  ctx.beginPath()
  ctx.moveTo(28, 1031); ctx.lineTo(100, 1031)
  ctx.moveTo(726, 1031); ctx.lineTo(798, 1031)
  ctx.stroke()
  ctx.fillStyle = '#fff'
  ctx.font = '36px sans-serif'
  ctx.fillText('全年累计业绩突破', 413, 1157, 740)
  const rawPerformance = String(draft.performance || '').trim()
  const compact = rawPerformance.replace(/,/g, '')
  const performance = /^\d+(?:\.\d+)?$/.test(compact)
    ? compact.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : rawPerformance
  const headlineGold = ctx.createLinearGradient(0, 1200, 0, 1325)
  headlineGold.addColorStop(0, '#fff2d4')
  headlineGold.addColorStop(0.55, '#e9b778')
  headlineGold.addColorStop(1, '#fff1d2')
  ctx.fillStyle = headlineGold
  ctx.font = 'bold 106px sans-serif'
  ctx.fillText(performance + ' 元', 413, 1315, 700)
  ctx.fillStyle = '#f5d0a2'
  ctx.font = '30px sans-serif'
  ctx.fillText('团队效率成绩单', 413, 1415, 700)
  ctx.strokeStyle = '#9d764c'
  ctx.beginPath()
  ctx.moveTo(90, 1404); ctx.lineTo(260, 1404)
  ctx.moveTo(566, 1404); ctx.lineTo(736, 1404)
  ctx.stroke()
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText(draft.team || '', 413, 1475, 740)
  const items = [['人均业绩', draft.perPerson], ['累计存量单量', draft.inventory], ['累计租赁单量', draft.rentals], ['累计新房单量', draft.newHomes]]
  items.forEach(([label, value], i) => {
    const x = 27 + i * 198
    ctx.strokeStyle = '#d6a76f'
    ctx.strokeRect(x, 1525, 180, 150)
    ctx.fillStyle = '#f5d0a2'
    ctx.font = '21px sans-serif'
    ctx.fillText(label, x + 90, 1570, 168)
    ctx.font = 'bold 31px sans-serif'
    ctx.fillText(value || '—', x + 90, 1644, 168)
  })
  update({report: canvas.toDataURL('image/png'), reportStatus:'done', reportTaskId:null, reportReview:''}, owner)
}
const uniformOptions = [
  { value: 'generic', label: '通用职业装' },
  { value: 'pulin', label: '朴邻职业装' },
  ...poloUniforms.map(({ business }) => ({ value: business, label: business })),
]

const uniformCropOptions = [
  { label: '胸像', height: 0.35 },
  { label: '齐腰半身', height: 0.51 },
]

function useUniformCrops(photo) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    let current = true
    loadImage(photo).then(image => {
      const crops = uniformCropOptions.map(({ label, height }) => {
        const cropHeight = Math.round(image.naturalHeight * height)
        const cropWidth = Math.min(image.naturalWidth, Math.round(cropHeight * 5 / 7))
        const canvas = document.createElement('canvas')
        canvas.width = cropWidth
        canvas.height = cropHeight
        canvas.getContext('2d').drawImage(image, Math.round((image.naturalWidth - cropWidth) / 2), 0, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight)
        return { label, url: canvas.toDataURL('image/png') }
      })
      if (current) setResult({ photo, crops })
    }).catch(() => {
      if (current) setResult({ photo, error: true })
    })
    return () => { current = false }
  }, [photo])

  return result?.photo === photo ? result : null
}

function UniformCrops({ photo, title, onPreview }) {
  const result = useUniformCrops(photo)
  if (!result) return null
  if (result.error) return <p role="status">半身裁切未完成，可下载全身照。</p>
  return <div className="pr-uniform-crops">
    {result.crops.map(({ label, url }) => {
      const name = `${title} · ${label}`
      return <div key={label}>
        <button type="button" className="pr-photo-preview" aria-label={`预览${name}`} onClick={() => onPreview({ url, title: name })}>
          <img src={url} alt={name}/>
        </button>
        <button type="button" onClick={() => void downloadGeneratedImage(url, name)}>下载{label}</button>
      </div>
    })}
  </div>
}

function UniformHistoryCrops({ photo, onPreview }) {
  const result = useUniformCrops(photo.url)
  if (!result) return <small role="status">正在裁切…</small>
  if (result.error) return <small role="status">无法读取原图进行裁切</small>
  return result.crops.map(({ label, url }) => {
    const title = wardrobeName(photo).replace(/全身$/, '') + ' · ' + label
    return <button type="button" key={label} onClick={() => onPreview({ url, title })}>
      <img src={url} alt={title}/><span>{title}</span>
    </button>
  })
}

const uniformInitial = {
  composer: { portrait: '', uniformBusiness: '', uniformColor: 'black', gender: '' },
  tasks: [],
}
const uniformListeners = new Set()
let uniformState = uniformInitial
let uniformLoadedKey = ''
let uniformLoadPromise
const uniformStates = new Map()
const uniformActive = new Set()
let uniformWrites = Promise.resolve()

function uniformKey(user) {
  return 'uniform-waterfall:' + (user?.email || user?.id || 'default')
}

function updateUniform(change, id = uniformLoadedKey) {
  const current = uniformStates.get(id) || (id === uniformLoadedKey ? uniformState : uniformInitial)
  const next = typeof change === 'function' ? change(current) : { ...current, ...change }
  uniformStates.set(id, next)
  if (id === uniformLoadedKey) uniformState = next
  const snapshot = structuredClone(next)
  uniformWrites = uniformWrites.catch(() => {}).then(async () => {
    const db = await database()
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite')
      tx.objectStore('drafts').put(snapshot, id)
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); reject(tx.error) }
    })
  }).catch(() => {
    if (id === uniformLoadedKey) {
      uniformState = { ...uniformState, storageError: '本地保存失败，刷新后记录可能丢失。' }
      uniformListeners.forEach(fn => fn(uniformState))
    }
  })
  if (id === uniformLoadedKey) uniformListeners.forEach(fn => fn(uniformState))
}

function patchUniformTaskCard(taskId, seasonId, updater, owner = uniformLoadedKey) {
  updateUniform(current => ({
    ...current,
    tasks: (current.tasks || []).map(task => {
      if (task.id !== taskId) return task
      const prevCard = task.cards?.[seasonId] || {}
      const nextCard = typeof updater === 'function' ? updater(prevCard, task) : { ...prevCard, ...updater }
      return { ...task, cards: { ...task.cards, [seasonId]: nextCard } }
    }),
  }), owner)
}

async function finishUniformSlot(taskId, seasonId, imageTaskId, owner) {
  const runtimeKey = `${taskId}:${seasonId}:${imageTaskId}`
  if (uniformActive.has(runtimeKey)) return
  uniformActive.add(runtimeKey)
  try {
    const result = await waitForConversationImageTask(imageTaskId)
    const task = (uniformStates.get(owner)?.tasks || []).find(item => item.id === taskId)
    const card = task?.cards?.[seasonId]
    if (!task || !card) return
    const url = card.cropToFraming
      ? await cropPortraitPhoto(result.urls[0], seasonId.endsWith('-half'), card.poloLogo || (card.applyYanxuanLogo ? poloUniforms[0].logo : undefined))
      : result.urls[0]
    patchUniformTaskCard(taskId, seasonId, prev => ({
      status: 'done',
      url,
      uniformVersion: uniformVersion(seasonId, card.pulin, card.generic),
      gender: prev.gender || task.gender,
    }), owner)
  } catch (error) {
    patchUniformTaskCard(taskId, seasonId, prev => ({
      ...prev,
      status: 'error',
      error: error.message,
    }), owner)
  } finally {
    uniformActive.delete(runtimeKey)
  }
}

async function generateUniformSlot(taskId, season, owner = uniformLoadedKey) {
  const task = (uniformStates.get(owner)?.tasks || []).find(item => item.id === taskId)
  if (!task) return
  const existing = task.cards?.[season.id]
  if (existing?.status === 'running' && existing?.taskId) return
  const polo = poloUniforms.find(uniform => uniform.business === task.uniformBusiness)
  const submissionKey = uniformCardKey(`${owner}:${taskId}`, season.id)
  submittingUniformCards.add(submissionKey)
  patchUniformTaskCard(taskId, season.id, {
    status: 'running',
    cropToFraming: true,
    ...(polo && { poloLogo: polo.logo }),
    gender: task.gender,
    error: '',
  }, owner)
  try {
    const { images, prompt, pulin, generic } = await buildUniformPromptPayload({
      portrait: task.portrait,
      uniformBusiness: task.uniformBusiness,
      uniformColor: task.uniformColor,
      gender: task.gender,
      season,
    })
    const result = await createConversationImageTask({
      prompt, images, model: UNIFORM_IMAGE_MODEL, resolution: '1k', quality: 'high', aspectRatio: season.half ? '3:4' : '9:16', knowledge: {},
    })
    const imageTaskId = result.task.id
    patchUniformTaskCard(taskId, season.id, {
      status: 'running',
      taskId: imageTaskId,
      pulin,
      generic,
    }, owner)
    submittingUniformCards.delete(submissionKey)
    await finishUniformSlot(taskId, season.id, imageTaskId, owner)
  } catch (error) {
    patchUniformTaskCard(taskId, season.id, prev => ({
      ...prev,
      status: 'error',
      error: error.message,
    }), owner)
  } finally {
    submittingUniformCards.delete(submissionKey)
  }
}

async function initializeUniform(user) {
  const id = uniformKey(user)
  if (uniformLoadedKey === id) return
  if (uniformLoadPromise) await uniformLoadPromise
  uniformLoadPromise = (async () => {
    const draft = uniformStates.get(id) || await readDraft(id).catch(() => null)
    const composer = { ...uniformInitial.composer, ...(draft?.composer || {}) }
    if (composer.uniformBusiness === 'generic' && composer.uniformColor === 'white') {
      composer.uniformColor = 'black'
    }
    const tasks = Array.isArray(draft?.tasks) ? draft.tasks : []
    uniformState = { composer, tasks }
    uniformStates.set(id, uniformState)
    uniformLoadedKey = id
    uniformListeners.forEach(fn => fn(uniformState))
    for (const task of tasks) {
      for (const [seasonId, card] of Object.entries(task.cards || {})) {
        if (card.status === 'running' && card.taskId) {
          void finishUniformSlot(task.id, seasonId, card.taskId, id)
        } else if (card.status === 'running' && !submittingUniformCards.has(uniformCardKey(`${id}:${task.id}`, seasonId))) {
          patchUniformTaskCard(task.id, seasonId, {
            status: 'error',
            error: '任务提交状态未确认，请检查生成记录后重试。',
          }, id)
        }
      }
    }
  })()
  await uniformLoadPromise
  uniformLoadPromise = null
}

function formatTaskTime(timestamp) {
  const d = new Date(timestamp || Date.now())
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function UniformWaterfallWorkspace({ user, onLogin }) {
  const [view, setView] = useState(uniformState)
  const [ready, setReady] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('all')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    uniformListeners.add(setView)
    let mounted = true
    setReady(false)
    if (user) {
      const owner = uniformKey(user)
      setView(uniformLoadedKey === owner ? uniformState : uniformInitial)
      void initializeUniform(user).then(() => {
        if (!mounted || uniformLoadedKey !== owner) return
        setView(uniformState)
        setReady(true)
      })
    }
    return () => { mounted = false; uniformListeners.delete(setView) }
  }, [user])

  async function uploadPortrait(event) {
    const owner = uniformLoadedKey
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (files.some(file => !isSupportedImageFile(file))) { setError('请选择图片文件'); return }
    try {
      const url = await fileToDataUrl(await compressImageForUpload(files[0]))
      updateUniform(current => ({ ...current, composer: { ...current.composer, portrait: url } }), owner)
      setError('')
    } catch (uploadError) {
      setError(uploadError?.message || '图片读取失败，请重试')
    }
  }

  if (!user) return <section className="pulin-report"><h1>工装照制作</h1><p>登录后即可制作工装照。</p><button onClick={onLogin}>登录</button></section>
  if (!ready) return <WorkspaceLoading>正在读取工装照记录…</WorkspaceLoading>

  const composer = view.composer || uniformInitial.composer
  const selectedPolo = poloUniforms.find(uniform => uniform.business === composer.uniformBusiness)
  const availableSeasons = selectedPolo
    ? poloSeasons(selectedPolo, false)
    : composer.uniformBusiness === 'generic' ? genericStyles : pulinStyles
  const visibleSeasons = availableSeasons.filter(({ id }) => id !== 'winter' && id !== 'winter-half')
  const showGender = composer.uniformBusiness === 'pulin' || selectedPolo?.prefix === 'vanke'
  const showColor = composer.uniformBusiness === 'generic'
  const uniformColor = resolveUniformColor(composer.uniformColor).value
  const hasBusiness = uniformOptions.some(option => option.value === composer.uniformBusiness && !option.disabled)
  const exampleVariant = showColor
    ? `generic-${uniformColor}`
    : composer.gender === 'female' && showGender ? 'pulin-female' : 'pulin-male'
  const maleVanke = selectedPolo?.prefix === 'vanke' && composer.gender === 'male'
  const showExample = hasBusiness && (!showGender || Boolean(composer.gender)) && !maleVanke
  const canGenerate = Boolean(composer.portrait && (!showGender || composer.gender) && hasBusiness)
  const wardrobeCredits = imageCreditCost(UNIFORM_IMAGE_MODEL, visibleSeasons.length)
  const photoCredits = imageCreditCost(UNIFORM_IMAGE_MODEL)

  function spawnTask() {
    if (!hasBusiness) { setError('请选择业务后生成'); return }
    if (!composer.portrait) { setError('请先上传人物形象照'); return }
    if (showGender && !composer.gender) { setError('请选择男款或女款着装后生成'); return }
    if (user.credits < wardrobeCredits) { setError(`积分不足，本次需要 ${wardrobeCredits} 分`); return }
    setError('')
    const owner = uniformLoadedKey
    const taskId = crypto.randomUUID()
    const genderSnapshot = showGender ? composer.gender : ''
    const initialCards = Object.fromEntries(visibleSeasons.map(season => [
      season.id,
      { status: 'running', cropToFraming: true, ...(selectedPolo && { poloLogo: selectedPolo.logo }), gender: genderSnapshot },
    ]))
    const newTask = {
      id: taskId,
      createdAt: Date.now(),
      portrait: composer.portrait,
      uniformBusiness: composer.uniformBusiness,
      uniformColor,
      gender: genderSnapshot,
      seasons: visibleSeasons,
      cards: initialCards,
    }
    updateUniform(current => ({
      ...current,
      tasks: [newTask, ...(current.tasks || [])],
    }), owner)
    visibleSeasons.forEach(season => { void generateUniformSlot(taskId, season, owner) })
  }

  const tasks = view.tasks || []
  const allPhotos = tasks.flatMap(task =>
    task.seasons.map(season => {
      const card = task.cards?.[season.id]
      return card?.url ? { id: `${task.id}:${season.id}`, url: card.url, seasonId: season.id } : null
    }).filter(Boolean)
  )
  const history = allPhotos.filter(photo => historyFilter === 'all' || (photo.seasonId?.endsWith('-half') ? 'half' : 'full') === historyFilter || (historyFilter === 'half' && photo.seasonId && !photo.seasonId.endsWith('-half')))

  return <section className="pulin-report pr-uniform-workspace">
    <header className="pr-intro">
      <h1>工装照制作</h1>
      <p>上传正面形象照，选择业务后生成，支持连续提交多组任务。</p>
      <button type="button" className="pr-history-trigger" onClick={() => setHistoryOpen(true)}>历史记录</button>
    </header>
    <div className="pr-scroll-content">
      {(error || view.storageError) && <p role="alert" className="pr-error">{error || view.storageError}</p>}
      <div className="pr-section">
        <div {...imageDropProps} className={`pr-composer-card${hasBusiness ? ' pr-composer-card-has-demo' : ''}`}>
          <div className="pr-composer-main">
            <div className="pr-composer-group">
              {composer.portrait
                ? <div className="pr-portrait-pill">
                  <input type="file" accept="image/*" hidden onChange={uploadPortrait}/>
                  <button type="button" className="pr-upload pr-portrait-upload" aria-label="预览已上传的形象照" onClick={() => setPreview({ url: composer.portrait, title: '人物形象照' })}><img src={composer.portrait} alt="已上传的形象照"/></button>
                  <div className="pr-portrait-meta">
                    <strong>已上传正面形象照</strong>
                    <small>点击预览 · 支持拖拽更换</small>
                  </div>
                  <button type="button" className="pr-portrait-remove" aria-label="移除形象照" title="移除形象照" onClick={() => {
                    updateUniform(current => ({ ...current, composer: { ...current.composer, portrait: '' } }))
                    setError('')
                  }}>×</button>
                </div>
                : <label {...imageDropProps} className="pr-portrait-dropzone">
                  <span className="pr-upload pr-portrait-upload" aria-hidden="true">＋</span>
                  <span className="pr-portrait-meta">
                    <strong>上传人物形象照</strong>
                    <small>点击选择或拖拽正面照</small>
                  </span>
                  <input type="file" accept="image/*" aria-label="上传人物形象照" onChange={uploadPortrait}/>
                </label>}
            </div>

            <div className="pr-composer-group">
              <span className="pr-composer-label">选择业务与着装</span>
              <div className="pr-portrait-business">
                <ComposerSelect label="选择业务（必选）" placeholder="请选择业务" value={composer.uniformBusiness || ''} options={uniformOptions} onChange={value => {
                  if (value === composer.uniformBusiness || !uniformOptions.some(option => option.value === value && !option.disabled)) return
                  updateUniform(current => ({
                    ...current,
                    composer: {
                      ...current.composer,
                      uniformBusiness: value,
                      gender: value === 'pulin' || value === '万科物业小黄衫' ? 'female' : '',
                      uniformColor: 'black',
                    },
                  }))
                  setError('')
                }} portal/>
              </div>
              {showColor ? <fieldset className="pr-segments pr-segments-full" aria-label="职业装颜色">
                {uniformColors.map(({ value, label }) => <label key={value}><input type="radio" name="uniform-photo-color" checked={uniformColor === value} onChange={() => {
                  updateUniform(current => ({ ...current, composer: { ...current.composer, uniformColor: value } }))
                  setError('')
                }}/>{label}</label>)}
              </fieldset> : showGender && <fieldset className="pr-segments pr-segments-full" aria-label="款式">
                <label><input type="radio" name="pulin-uniform-gender" checked={composer.gender === 'male'} onChange={() => { setError(''); updateUniform(current => ({ ...current, composer: { ...current.composer, gender: 'male' } })) }}/>男款</label>
                <label><input type="radio" name="pulin-uniform-gender" checked={composer.gender === 'female'} onChange={() => { setError(''); updateUniform(current => ({ ...current, composer: { ...current.composer, gender: 'female' } })) }}/>女款</label>
              </fieldset>}
            </div>

            <div className="pr-composer-footer">
              {hasBusiness ? <>
                <p className="pr-composer-summary" id="uniform-credit-cost">将生成 <b>{visibleSeasons.length}</b> 款全身照 · 消耗 <b>{wardrobeCredits}</b> 分</p>
                <button type="button" className="pr-generate-all" aria-describedby="uniform-credit-cost" disabled={!canGenerate} onClick={spawnTask}>生成</button>
              </> : <p className="pr-composer-summary" role="status">请选择业务及相应信息。</p>}
            </div>
          </div>

          {hasBusiness && (
            <div className="pr-example-tray-wrap">
              <div className="pr-example-tray-head">
                <span>着装示例</span>
              </div>
              <div className={`pr-example-strip-list${visibleSeasons.length === 2 ? ' pr-example-strip-two' : ''}`}>
                {(() => {
                  const exampleItems = visibleSeasons.map(season => {
                    const maleExample = maleVanke ? vankeExampleUrl(season.id, 'male') : null
                    const styleName = uniformStyleName(season)
                    const title = (selectedPolo ? selectedPolo.brand : composer.uniformBusiness === 'generic' ? '通用' : '朴邻') + styleName + (season.half ? '半身' : '全身') + '着装'
                    const exampleSrc = maleExample
                      ? maleExample
                      : showExample
                        ? (selectedPolo
                          ? (selectedPolo.prefix === 'vanke' ? vankeExampleUrl(season.id, composer.gender) : `/uniform-examples/${season.id}.webp?v=untucked-3`)
                          : `/uniform-examples/${exampleVariant}-${season.id}.webp?v=10`)
                        : ''
                    return { season, maleExample, styleName, title, exampleSrc }
                  })
                  const exampleUrls = exampleItems.map(item => item.exampleSrc).filter(Boolean)
                  return exampleItems.map(({ season, maleExample, styleName, title, exampleSrc }) => (
                    <div className="pr-example-card" key={season.id}>
                      <div className="pr-image">
                        {exampleSrc && (
                          <button
                            type="button"
                            className="pr-photo-preview"
                            aria-label={`预览${title}示意图`}
                            onClick={() => setPreview({ url: exampleSrc, urls: exampleUrls, title: `${title}（示意图）` })}
                          >
                            <img src={exampleSrc} alt={maleExample ? `${title}男款示意图` : `${title}示意图`}/>
                          </button>
                        )}
                      </div>
                      <span>{styleName}</span>
                    </div>
                  ))
                })()}
              </div>
            </div>
          )}
        </div>

        {tasks.length > 0 && (
          <div className="pr-uniform-waterfall">
            {tasks.map(task => {
              const taskPolo = poloUniforms.find(uniform => uniform.business === task.uniformBusiness)
              const businessLabel = uniformOptions.find(option => option.value === task.uniformBusiness)?.label || task.uniformBusiness
              const taskShowColor = task.uniformBusiness === 'generic'
              const taskColorLabel = resolveUniformColor(task.uniformColor).label
              const idleSeasons = task.seasons.filter(season => task.cards?.[season.id]?.status !== 'running')
              const taskRunning = idleSeasons.length === 0
              return <section key={task.id} className="pr-task-card" aria-label={`${businessLabel}任务卡`}>
                <header className="pr-task-header">
                  <div className="pr-task-identity">
                    <button type="button" className="pr-task-portrait" aria-label="预览原图" onClick={() => setPreview({ url: task.portrait, title: '原始形象照' })}>
                      <img src={task.portrait} alt="原始形象照"/>
                    </button>
                    <div className="pr-task-meta">
                      <strong>{businessLabel}</strong>
                      <div className="pr-task-tags">
                        {taskShowColor && <span>{taskColorLabel}色</span>}
                        {task.gender && <span>{task.gender === 'female' ? '女款' : '男款'}</span>}
                        <span>{formatTaskTime(task.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="pr-task-actions">
                    <button type="button" disabled={taskRunning} onClick={() => {
                      const batchCost = imageCreditCost(UNIFORM_IMAGE_MODEL, idleSeasons.length)
                      if (user.credits < batchCost) { setError(`积分不足，本次需要 ${batchCost} 分`); return }
                      setError('')
                      idleSeasons.forEach(season => { void generateUniformSlot(task.id, season, uniformLoadedKey) })
                    }}>整组重新生成</button>
                    <button type="button" onClick={() => {
                      updateUniform(current => ({ ...current, tasks: (current.tasks || []).filter(item => item.id !== task.id) }))
                    }}>删除</button>
                  </div>
                </header>
                <div className={`pr-cards pr-uniform-results${task.seasons.length === 2 ? ' pr-yanxuan-results' : ''}`}>
                  {task.seasons.map(season => {
                    const styleName = uniformStyleName(season)
                    const card = task.cards?.[season.id]
                    const slotRunning = card?.status === 'running'
                    const photo = !slotRunning && card?.uniformVersion === uniformVersion(season.id, !taskPolo && task.uniformBusiness !== 'generic', task.uniformBusiness === 'generic') ? card.url : ''
                    const title = (taskPolo ? taskPolo.brand : task.uniformBusiness === 'generic' ? '通用' : '朴邻') + styleName + (season.half ? '半身' : '全身') + '着装'
                    return <div className="pr-uniform-result" key={season.id}>
                      <article>
                        <h3>{styleName}</h3>
                        <div className="pr-image">
                          {photo
                            ? <button type="button" className="pr-photo-preview" aria-label={'预览' + title} onClick={() => setPreview({ url: photo, title })}><img src={photo} alt={styleName + '真人着装'}/></button>
                            : slotRunning ? <span>正在生成…</span>
                            : <span>等待生成</span>}
                        </div>
                        {card?.url && !photo && <p>着装规范已更新，请重新生成</p>}
                        {card?.error && <p role="alert">{card.error}</p>}
                        <div className="pr-card-actions">
                          {photo && <button type="button" onClick={() => void downloadGeneratedImage(photo, title)}>下载</button>}
                          {!slotRunning && (photo || card?.error || card?.url) && <button type="button" onClick={() => {
                            if (user.credits < photoCredits) { setError(`积分不足，本次需要 ${photoCredits} 分`); return }
                            setError('')
                            void generateUniformSlot(task.id, season, uniformLoadedKey)
                          }}>{photo ? '重新生成' : '重试'} · {photoCredits} 分</button>}
                        </div>
                      </article>
                      {photo && <UniformCrops photo={photo} title={styleName} onPreview={setPreview}/>}
                    </div>
                  })}
                </div>
              </section>
            })}
          </div>
        )}
      </div>
    </div>
    {historyOpen && <div className="pr-overlay" onClick={() => setHistoryOpen(false)}><div className="pr-modal pr-history-modal" role="dialog" aria-modal="true" aria-label="着装照历史记录" onClick={e => e.stopPropagation()}><header><h2>着装照历史记录</h2><button type="button" onClick={() => setHistoryOpen(false)}>关闭</button></header><div className="pr-history-filters" aria-label="筛选构图">{[['all','全部'],['half','半身'],['full','全身']].map(([value,label]) => <button key={value} type="button" aria-pressed={historyFilter === value} onClick={() => setHistoryFilter(value)}>{label}</button>)}</div><div className="pr-history-grid">{history.map(photo => {
      const derivesCrops = photo.seasonId && !photo.seasonId.endsWith('-half')
      return <Fragment key={photo.id}>
        {(!derivesCrops || historyFilter !== 'half') && <button type="button" onClick={() => setPreview({ url: photo.url, title: wardrobeName(photo) })}><img src={photo.url} alt={wardrobeName(photo)}/><span>{wardrobeName(photo)}</span></button>}
        {derivesCrops && historyFilter !== 'full' && <UniformHistoryCrops photo={photo} onPreview={setPreview}/>}
      </Fragment>
    })}</div>{!history.length && <p>{allPhotos.length ? '当前筛选没有照片，请切换“全部”查看' : '尚无已保存的工装照，生成完成后会自动出现在这里'}</p>}</div></div>}
    {preview && createPortal(<ImagePreview url={preview.url} urls={preview.urls} prompt={preview.title} onClose={() => setPreview(null)}/>, document.body)}
  </section>
}

export default function PulinReport({ user, onLogin, taskId, onSave, portraitOnly = false }) {
  if (portraitOnly) return <UniformWaterfallWorkspace user={user} onLogin={onLogin}/>
  const title = portraitOnly ? '工装照制作' : '朴邻战报制作'
  const toolType = portraitOnly ? 'uniform-photo' : 'pulin-report'
  const [view, setView] = useState(state)
  const [ready, setReady] = useState(false)
  const [picker, setPicker] = useState(false)
  const [activeTab, setActiveTab] = useState('report')
  const [sourcePicker, setSourcePicker] = useState(false)
  const reportFileRef = useRef(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('all')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [reportError, setReportError] = useState('')
  useEffect(() => {
    listeners.add(setView)
    let mounted = true
    setReady(false)
    if (user) {
      const owner = key(taskId)
      setView(loadedKey === owner ? state : initial)
      void initialize(taskId).then(() => {
        if (!mounted || loadedKey !== owner) return
        setView(state)
        setReady(true)
        if (state !== initial && state.reportStatus !== 'running' && !Object.values(state.cards).some(card => card.status === 'running')) {
          window.dispatchEvent(new CustomEvent('pulin-report-status', { detail: { id: taskId, status: 'idle' } }))
        }
      })
    }
    return () => { mounted = false; listeners.delete(setView) }
  }, [user, taskId])
  async function upload(event, multiple) {
    const owner = loadedKey
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (multiple && state.mode === 'multiple' && files.length > 8) { setError('一次最多上传 8 张人物照片'); return }
    if (files.some(file => !isSupportedImageFile(file))) { setError('请选择图片文件'); return }
    try {
      const urls = await Promise.all(files.map(async file => fileToDataUrl(await compressImageForUpload(file))))
      update(current => multiple ? { ...current, people: urls, ...(current.mode === 'single' || urls.length + (current.selectedWardrobe || []).length > 8 ? { selectedWardrobe: [] } : {}) } : { ...current, portrait: urls[0], wardrobeHistory: wardrobePhotos(current), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' }, owner)
      setError('')
      if (!portraitOnly) registerDraft()
    } catch (uploadError) { setError(userError(uploadError.message) || '图片读取失败，请重试') }
  }
  function registerDraft() { onSave({ id: taskId, type: toolType, title, messages: [], activate: true }) }
  if (!user) return <section className="pulin-report"><h1>{title}</h1><p>{portraitOnly ? '登录后即可制作工装照。' : '登录后即可生成着装照和战报。'}</p><button onClick={onLogin}>登录</button></section>
  if (!ready) return <WorkspaceLoading>{portraitOnly ? '正在读取工装照草稿…' : '正在读取战报草稿…'}</WorkspaceLoading>
  const anyGenerating = allSeasons.some(season => view.cards[season.id]?.status === 'running')
  const selectedPolo = portraitOnly && poloUniforms.find(uniform => uniform.business === view.uniformBusiness)
  const half = !portraitOnly && view.framing === 'half'
  const availableSeasons = selectedPolo
    ? poloSeasons(selectedPolo, half)
    : view.uniformBusiness === 'generic' ? (half ? genericHalfStyles : genericStyles) : (half ? pulinHalfStyles : pulinStyles)
  const visibleSeasons = portraitOnly ? availableSeasons.filter(({ id }) => id !== 'winter' && id !== 'winter-half') : availableSeasons
  const generating = visibleSeasons.some(season => view.cards[season.id]?.status === 'running')
  const showGender = !portraitOnly || view.uniformBusiness === 'pulin' || selectedPolo?.prefix === 'vanke'
  const pendingSeasons = visibleSeasons.filter(season => view.cards[season.id]?.uniformVersion !== uniformVersion(season.id, !selectedPolo && view.uniformBusiness !== 'generic', view.uniformBusiness === 'generic') || (showGender && view.cards[season.id]?.gender && view.cards[season.id].gender !== view.gender))
  const wardrobeCredits = imageCreditCost(UNIFORM_IMAGE_MODEL, pendingSeasons.length)
  const photoCredits = imageCreditCost(UNIFORM_IMAGE_MODEL)
  const showColor = portraitOnly && view.uniformBusiness === 'generic'
  const uniformColor = resolveUniformColor(view.uniformColor).value
  const hasBusiness = !portraitOnly || uniformOptions.some(option => option.value === view.uniformBusiness && !option.disabled)
  const exampleVariant = showColor
    ? `generic-${uniformColor}`
    : view.gender === 'female' && showGender ? 'pulin-female' : 'pulin-male'
  const maleVanke = selectedPolo?.prefix === 'vanke' && view.gender === 'male'
  const showExample = !portraitOnly || (hasBusiness && (!showGender || Boolean(view.gender)) && !maleVanke)
  const canGenerate = Boolean(view.portrait && (!showGender || view.gender) && hasBusiness)
  function generateWardrobe() {
    if (!hasBusiness) { setError('请选择业务后生成'); return }
    if (!view.portrait) { setError('请先上传人物形象照'); return }
    if (showGender && !view.gender) { setError('请选择男款或女款着装后生成'); return }
    setError('')
    if (user.credits < wardrobeCredits) { setError(`积分不足，本次需要 ${wardrobeCredits} 分`); return }
    if (portraitOnly) registerDraft()
    pendingSeasons.forEach(season => void generate(season))
  }
  const selectedPhotos = wardrobePhotos(view).filter(photo => photo.url && (view.selectedWardrobe || []).includes(photo.id))
  const reportImageCount = view.mode === 'multiple' ? selectedPhotos.length + view.people.length : view.people.length ? 1 : 0
  const reportCredits = imageCreditCost(UNIFORM_IMAGE_MODEL, view.mode === 'multiple' && reportImageCount ? reportImageCount + 1 : reportImageCount)
  const history = wardrobePhotos(view).filter(photo => photo.url).filter(photo => historyFilter === 'all' || (photo.seasonId?.endsWith('-half') ? 'half' : 'full') === historyFilter || (portraitOnly && historyFilter === 'half' && photo.seasonId && !photo.seasonId.endsWith('-half')))
  return <section className={portraitOnly ? "pulin-report pr-uniform-workspace" : "pulin-report"}>
    <header className="pr-intro"><h1>{title}</h1><p>{portraitOnly ? '上传正面形象照，选择业务后生成。' : '生成标准着装照，或直接制作个人及团队战报。'}</p>{!portraitOnly && <div className="pr-tabs" role="tablist" aria-label="战报工具"><button type="button" role="tab" aria-selected={activeTab === "portrait"} onClick={() => setActiveTab("portrait")}>生成着装照</button><button type="button" role="tab" aria-selected={activeTab === "report"} onClick={() => setActiveTab("report")}>制作战报</button></div>}{portraitOnly && <button type="button" className="pr-history-trigger" onClick={() => setHistoryOpen(true)}>历史记录</button>}</header>
    <div className="pr-scroll-content">
    {(error || view.storageError) && <p role="alert" className="pr-error">{error || view.storageError}</p>}
    <div className="pr-section" hidden={!portraitOnly && activeTab !== "portrait"}>{!portraitOnly && <div className="pr-portrait-heading"><h2>生成着装照</h2><button type="button" className="pr-history-trigger" onClick={() => setHistoryOpen(true)}>历史记录</button></div>}
      <div {...(portraitOnly ? imageDropProps : {})} className={portraitOnly ? "pr-portrait-row pr-portrait-row-compact" : "pr-portrait-row"}>
        {view.portrait
          ? <div className="pr-portrait-reference">
            {portraitOnly && <input type="file" accept="image/*" hidden disabled={anyGenerating} onChange={e => upload(e, false)}/>}
            <button type="button" className="pr-upload pr-portrait-upload" aria-label="预览已上传的形象照" onClick={() => setPreview({ url: view.portrait, title: '人物形象照' })}><img src={view.portrait} alt="已上传的形象照"/></button>
            <button type="button" className="pr-portrait-remove" aria-label="移除形象照" title="移除形象照" disabled={anyGenerating} onClick={() => {
              update(current => ({ ...current, portrait: '', wardrobeHistory: wardrobePhotos(current), wardrobeBatchId: '', cards: {}, selected: '' }))
              setError('')
            }}>×</button>
          </div>
          : <label {...imageDropProps} className="pr-upload pr-portrait-upload"><span aria-hidden="true">＋</span><input type="file" accept="image/*" aria-label="上传人物形象照" disabled={anyGenerating} onChange={e => upload(e, false)}/></label>}
        {!portraitOnly && <div className="pr-portrait-info">
          <strong>个人形象照</strong>
          {!portraitOnly && <small>建议使用光线均匀的正面照片</small>}
          {(view.portrait || !portraitOnly) && <label {...imageDropProps} className="pr-file-button">{view.portrait ? '更换照片' : '选择照片'}<input type="file" accept="image/*" disabled={anyGenerating} onChange={e => upload(e, false)}/></label>}
        </div>}
        {portraitOnly && <div className="pr-portrait-field pr-portrait-business"><ComposerSelect label="选择业务（必选）" placeholder="请选择业务" value={view.uniformBusiness || ''} options={uniformOptions} onChange={value => {
          if (value === view.uniformBusiness || !uniformOptions.some(option => option.value === value && !option.disabled)) return
          update(current => ({ ...current, uniformBusiness: value, gender: value === 'pulin' || value === '万科物业小黄衫' ? 'female' : '', uniformColor: '', wardrobeHistory: wardrobePhotos(current), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' }))
          setError('')
        }} disabled={anyGenerating} portal/></div>}
        <div className={selectedPolo ? "pr-portrait-actions pr-yanxuan-actions" : "pr-portrait-actions"}>
          {showColor ? <div className="pr-portrait-field pr-portrait-style"><fieldset className="pr-segments" aria-label="职业装颜色" disabled={anyGenerating}>
            {uniformColors.map(({ value, label }) => <label key={value}><input type="radio" name="uniform-photo-color" checked={uniformColor === value} onChange={() => {
              update(current => ({ ...current, uniformColor: value, wardrobeHistory: wardrobePhotos(current), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' }))
              setError('')
            }}/>{label}</label>)}
          </fieldset></div> : showGender && <div className={showGender ? "pr-portrait-field pr-portrait-style" : "pr-portrait-field pr-portrait-style pr-portrait-style-hidden"}>{!portraitOnly && <span>款式</span>}<fieldset className="pr-segments" aria-label="款式" disabled={anyGenerating || !showGender}>
            <label><input type="radio" name="pulin-uniform-gender" checked={view.gender === 'male'} onChange={() => { setError(''); update(current => ({ ...current, gender: 'male', ...(portraitOnly ? { wardrobeHistory: wardrobePhotos(current), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' } : {}) })) }}/>男款</label>
            <label><input type="radio" name="pulin-uniform-gender" checked={view.gender === 'female'} onChange={() => { setError(''); update(current => ({ ...current, gender: 'female', ...(portraitOnly ? { wardrobeHistory: wardrobePhotos(current), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' } : {}) })) }}/>女款</label>
          </fieldset></div>}
          {!portraitOnly && <div className="pr-portrait-field pr-portrait-framing"><span>构图</span><fieldset className="pr-segments" aria-label="构图">
            <label><input type="radio" name="pulin-uniform-framing" checked={view.framing === 'full'} onChange={() => update({ framing: 'full' })}/>全身</label>
            <label><input type="radio" name="pulin-uniform-framing" checked={view.framing === 'half'} onChange={() => update({ framing: 'half' })}/>半身</label>
          </fieldset></div>}
          {hasBusiness && pendingSeasons.length > 0 && <div className="generation-submit pr-generation-submit">
            <span id="uniform-credit-cost" className="generation-credit-cost">消耗 <b>{wardrobeCredits}</b> 分</span>
            <button className="pr-generate-all" aria-describedby="uniform-credit-cost" disabled={generating || !canGenerate} onClick={generateWardrobe}>{generating ? '生成中…' : '生成'}</button>
          </div>}
        </div>
      </div>
      {portraitOnly && !hasBusiness ? <p className="pr-photo-help" role="status" style={{ margin: 0, padding: "32px 16px", textAlign: "center" }}>请选择业务及相应信息。</p> : <div className={`pr-cards pr-uniform-results${selectedPolo ? " pr-yanxuan-results" : ""}${half ? ' pr-half-results' : ''}`}>{visibleSeasons.map(season => {
        const maleExample = maleVanke ? vankeExampleUrl(season.id, 'male') : null
        const styleName = uniformStyleName(season)
        const card = view.cards[season.id]
        const photo = card?.uniformVersion === uniformVersion(season.id, !selectedPolo && view.uniformBusiness !== 'generic', view.uniformBusiness === 'generic') ? card.url : ''
        const title = (selectedPolo ? selectedPolo.brand : portraitOnly && view.uniformBusiness === 'generic' ? '通用' : '朴邻') + styleName + (season.half ? '半身' : '全身') + '着装'
        return <div className="pr-uniform-result" key={season.id}>
          <article>
          <h3>{styleName}</h3>
          <div className="pr-image">{photo
            ? <button type="button" className="pr-photo-preview" aria-label={'预览' + title} onClick={() => setPreview({ url: photo, title })}><img src={photo} alt={styleName + '真人着装'}/></button>
            : card?.status === 'running' ? <span>正在生成…</span>
              : maleExample ? <img src={maleExample} alt={title + '男款示意图'}/> : showExample && <img src={selectedPolo ? (selectedPolo.prefix === 'vanke' ? vankeExampleUrl(season.id, view.gender) : `/uniform-examples/${season.id}.webp?v=untucked-3`) : `/uniform-examples/${exampleVariant}-${season.id}.webp?v=10`} alt={title + '示意图'} />}
          </div>
          {(maleExample || (showExample)) && !photo && card?.status !== 'running' && <small className="pr-example-label">示意图</small>}
          {card?.url && !photo && <p>着装规范已更新，请重新生成</p>}
          {card?.error && <p role="alert">{card.error}</p>}
          <div className="pr-card-actions">
            {photo && <button onClick={() => void downloadGeneratedImage(photo, title)}>下载</button>}
            {(photo || card?.error) && <button disabled={!canGenerate || generating} onClick={() => void generate(season)}>{photo ? '重新生成' : '重试'} · {photoCredits} 分</button>}
          </div>
          </article>
          {portraitOnly && photo && <UniformCrops photo={photo} title={styleName} onPreview={setPreview}/>}
        </div>
      })}</div>}
    </div>
    {!portraitOnly && <div className="pr-section pr-report-section" hidden={activeTab !== "report"}><div className="pr-report-layout"><div className="pr-report-form"><div className="pr-mode"><button aria-pressed={view.mode === 'single'} onClick={() => update({ ...state, mode: 'single', selectedWardrobe: (state.selectedWardrobe || []).slice(0,1), people: (state.selectedWardrobe || []).length ? [] : (state.people || []).slice(0,1) })}>单人战报</button><button aria-pressed={view.mode === 'multiple'} onClick={() => update({ ...state, mode: 'multiple' })}>多人战报</button></div>
      <button type="button" className="pr-upload pr-team-upload" onClick={() => setSourcePicker(true)}><span className="pr-team-upload-icon" aria-hidden="true">＋</span><span className="pr-team-upload-copy"><strong>上传人物形象照</strong><small>{view.mode === 'single' ? '选择 1 张照片' : '最多 8 人，支持多选'}</small></span></button><input ref={reportFileRef} type="file" accept="image/*" multiple={view.mode === 'multiple'} hidden onChange={e => upload(e, true)}/>
      <div className="pr-people">{selectedPhotos.map(photo => <div className="pr-selected-person" key={photo.id}><img src={photo.url} alt={wardrobeName(photo)}/><button type="button" aria-label={`移除${wardrobeName(photo)}`} onClick={() => update(current => ({...current, selectedWardrobe: (current.selectedWardrobe || []).filter(id => id !== photo.id)}))}>×</button></div>)}{view.people.map((src, i) => <div className="pr-selected-person" key={`${i}-${src.slice(-24)}`}><img src={src} alt={`本地照片${i + 1}`}/><button type="button" aria-label={`移除本地照片${i + 1}`} onClick={() => update(current => ({...current, people: current.people.filter((_, index) => index !== i)}))}>×</button></div>)}</div><small className="pr-photo-help">再次上传会替换已上传的本地照片；超过总数时，已选着装照会自动清空。</small>
      {view.mode === 'multiple' && <div className="pr-team-fields">
        <div className="pr-team-primary"><div className="pr-team-heading"><h3>片区与累计业绩</h3></div><div className="pr-team-primary-grid">{[['region','片区','请输入片区名称'],['performance','累计业绩（元）','请输入累计业绩金额']].map(([key,label,placeholder]) => <label key={key}>{label}<input value={view[key] || ''} placeholder={placeholder} onChange={e => { update({[key]:e.target.value}); registerDraft() }}/></label>)}</div></div>
        <div className="pr-team-score"><div className="pr-team-heading"><h3>团队效率成绩单</h3></div><label className="pr-team-composition">团队构成<input value={view.team || ''} placeholder="请输入团队人员构成" onChange={e => { update({team:e.target.value}); registerDraft() }}/></label><div className="pr-team-metrics">{[['perPerson','人均业绩','请输入人均业绩'],['inventory','累计存量单量','请输入累计存量单量'],['rentals','累计租赁单量','请输入累计租赁单量'],['newHomes','累计新房单量','请输入累计新房单量']].map(([key,label,placeholder]) => <label key={key}>{label}<input value={view[key] || ''} placeholder={placeholder} onChange={e => { update({[key]:e.target.value}); registerDraft() }}/></label>)}</div></div>
      </div>}
      {view.mode === 'single' && <><label>战报标题<input maxLength={12} value={view.title} onChange={e => { update({ ...state, title: e.target.value }); registerDraft() }}/></label>
      <label>副标题<input maxLength={24} value={view.subtitle} onChange={e => { update({ ...state, subtitle: e.target.value }); registerDraft() }}/></label>
      <label>战报数据<textarea maxLength={180} rows={5} value={view.data} placeholder={'每行填写一项，例如：\n本月成交 36 单\n目标完成率 120%'} onChange={e => { update({ ...state, data: e.target.value }); registerDraft() }}/></label>
      </>}<div className="pr-report-submit"><button disabled={view.reportStatus === 'running'} onClick={() => { setReportError(''); makeReport().catch(e => setReportError(e.message)) }}>{view.reportStatus === 'running' ? '生成中……' : `生成战报 · ${reportCredits} 分`}</button>{reportError && <p role="alert" className="pr-error">{reportError}</p>}</div>
      {view.reportError && <p role="alert">{view.reportError}</p>}
      </div><aside className="pr-report-preview">{view.reportStatus === 'running' ? <div className="pr-result-pending" role="status">正在生成战报…</div> : view.report && <div className="pr-result"><button type="button" className="pr-report-image" aria-label="预览生成的战报" onClick={() => setPreview({url:view.report,title:'朴邻战报'})}><img src={view.report} alt="生成的朴邻战报"/></button><div className="pr-result-actions"><a href={view.report} download="朴邻战报.png">下载战报</a><button type="button" onClick={() => { setReportError(''); makeReport().catch(e => setReportError(e.message)) }}>重新生成 · {reportCredits} 分</button></div>{reportError && <p role="alert" className="pr-error">{reportError}</p>}</div>}</aside></div>
    </div>}
    </div>
    {historyOpen && <div className="pr-overlay" onClick={() => setHistoryOpen(false)}><div className="pr-modal pr-history-modal" role="dialog" aria-modal="true" aria-label="着装照历史记录" onClick={e => e.stopPropagation()}><header><h2>着装照历史记录</h2><button type="button" onClick={() => setHistoryOpen(false)}>关闭</button></header><div className="pr-history-filters" aria-label="筛选构图">{[['all','全部'],['half','半身'],['full','全身']].map(([value,label]) => <button key={value} type="button" aria-pressed={historyFilter === value} onClick={() => setHistoryFilter(value)}>{label}</button>)}</div><div className="pr-history-grid">{history.map(photo => {
      const derivesCrops = portraitOnly && photo.seasonId && !photo.seasonId.endsWith('-half')
      return <Fragment key={photo.id}>
        {(!derivesCrops || historyFilter !== 'half') && <button type="button" onClick={() => setPreview({ url: photo.url, title: wardrobeName(photo) })}><img src={photo.url} alt={wardrobeName(photo)}/><span>{wardrobeName(photo)}</span></button>}
        {derivesCrops && historyFilter !== 'full' && <UniformHistoryCrops photo={photo} onPreview={setPreview}/>}
      </Fragment>
    })}</div>{!history.length && <p>{wardrobePhotos(view).length ? '当前筛选没有照片，请切换“全部”查看' : '当前对话尚无已保存的着装照，生成完成后会自动出现在这里'}</p>}</div></div>}
    {preview && createPortal(<ImagePreview url={preview.url} urls={preview.urls} prompt={preview.title} onClose={() => setPreview(null)}/>, document.body)}
    {sourcePicker && <div className="pr-overlay" onClick={() => setSourcePicker(false)}><div className="pr-modal pr-source-modal" role="dialog" aria-modal="true" aria-label="选择照片来源" onClick={e => e.stopPropagation()}><header><h2>选择照片来源</h2><button type="button" onClick={() => setSourcePicker(false)}>关闭</button></header><div className="pr-source-options"><button type="button" onClick={() => { setSourcePicker(false); reportFileRef.current?.click() }}>上传本地照片</button><button type="button" onClick={() => { setSourcePicker(false); setPicker(true) }}>选择已生成照片</button></div></div></div>}
    {picker && <div className="pr-overlay" onClick={() => setPicker(false)}><div className="pr-modal" role="dialog" aria-modal="true" aria-label="选择着装照" onClick={e => e.stopPropagation()}><header><h2>选择着装照</h2><button onClick={() => setPicker(false)}>完成</button></header><p>{view.mode === 'single' ? '单人模式：选择一张' : '多人模式：最多选择八张（含上传形象照）'}</p><div className="pr-cards">{wardrobePhotos(view).map(photo => <button key={photo.id} aria-pressed={(view.selectedWardrobe || []).includes(photo.id)} onClick={() => { update(current => { const chosen=(current.selectedWardrobe || []).filter(id => wardrobePhotos(current).some(photo => photo.id === id && photo.url)); const next=current.mode==='single' ? [photo.id] : chosen.includes(photo.id) ? chosen.filter(id=>id!==photo.id) : chosen.length + current.people.length < 8 ? [...chosen,photo.id] : chosen; return {...current,selected:'',selectedWardrobe:next,...(current.mode==='single'?{people:[]}:{})}; }); if(view.mode==='single')setPicker(false); }}><img src={photo.url} alt={wardrobeName(photo)}/><b>{(view.selectedWardrobe || []).includes(photo.id) ? '✓ ' : ''}{wardrobeName(photo)}</b></button>)}</div>{!wardrobePhotos(view).length && <p>当前对话还没有生成的人物着装照。</p>}</div></div>}
  </section>
}
