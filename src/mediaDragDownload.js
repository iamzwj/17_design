const generatedImageDragType = 'application/x-diefa-generated-image'

const mediaTypes = {
  avif: 'image/avif',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  m4v: 'video/x-m4v',
}

function fileName(pathname) {
  const segment = pathname.split('/').at(-1) || ''
  try { return decodeURIComponent(segment) } catch { return segment }
}

export function mediaDownloadPayload(source, base, kind) {
  let url
  try { url = new URL(source, base) } catch { return null }
  if (!source || !['https:', 'http:', 'data:', 'blob:'].includes(url.protocol)) return null

  const name = ['https:', 'http:'].includes(url.protocol) ? fileName(url.pathname) : ''
  const extension = name.split('.').at(-1)?.toLowerCase()
  const mime = url.protocol === 'data:' ? url.pathname.match(/^([^;,]+)/)?.[1] : mediaTypes[extension]
  if (mime && !mime.startsWith(kind + '/')) return null
  const suffix = Object.keys(mediaTypes).find(key => mediaTypes[key] === mime)
  const fallback = kind === 'video' ? 'D-Gen 视频' : 'D-Gen 图片'
  const safeName = suffix && name ? name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') : fallback + (suffix ? '.' + suffix : '')
  return `${mime || 'application/octet-stream'}:${safeName}:${url.href}`
}

export function installMediaDragDownload(document) {
  function enableVideoDrag(event) {
    const video = event.target.closest?.('video')
    if (video && !video.hasAttribute('draggable')) video.draggable = true
  }

  function offerDownload(event) {
    const media = event.target
    const transfer = event.dataTransfer
    if (event.defaultPrevented || !transfer || !media.matches?.('img, video')) return
    const kind = media.localName === 'video' ? 'video' : 'image'
    if (kind === 'image' && (!media.complete || !media.naturalWidth)) return

    // The existing in-app drop payload points to the original, even when the
    // visible waterfall image uses a small thumbnail.
    const source = transfer.getData(generatedImageDragType) || media.currentSrc || media.src
    const payload = mediaDownloadPayload(source, document.baseURI, kind)
    if (!payload) return
    transfer.setData('DownloadURL', payload)
    transfer.effectAllowed = 'copy'
  }

  document.addEventListener('pointerdown', enableVideoDrag, true)
  document.addEventListener('dragstart', offerDownload)
}
