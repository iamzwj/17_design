import {imageDropProps} from './imageDropUpload.js';
import { userError } from './userErrors.js'
import { useEffect, useRef, useState } from 'react'
import { Icon } from './icons.jsx'
import ToolPageHeader from './ToolPageHeader.jsx'
import './pleaseDayAvatar.css'

const OUTPUT_SIZE = 850
const FRAME_OPTIONS = [
  { id: 'please-day', label: '朴里节', url: '/please-day-avatar-frame.png', downloadName: '朴里节头像.png' },
  { id: 'research', label: '研选家', url: '/please-day-avatar-frame-research.png', downloadName: '研选家头像.png' },
]

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片无法读取，请换一张图片重试'))
    image.src = source
  })
}

export default function PleaseDayAvatarStudio() {
  const canvasRef = useRef(null)
  const uploadRef = useRef(null)
  const frameUploadRef = useRef(null)
  const [customFrame, setCustomFrame] = useState(null)
  const dragRef = useRef(null)
  const avatarUrlRef = useRef('')
  const [frameId, setFrameId] = useState('please-day')
  const [frameOverlay, setFrameOverlay] = useState(null)
  const [avatar, setAvatar] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [error, setError] = useState('')
  const activeFrame = FRAME_OPTIONS.find((frame) => frame.id === frameId) || FRAME_OPTIONS[0]

  useEffect(() => {
    let available = true
    setFrameOverlay(null)
    if (frameId === 'custom') { setFrameOverlay(customFrame); return }
    loadImage(activeFrame.url).then((image) => {
      if (available) { setFrameOverlay(image); setError('') }
    }).catch((loadError) => available && setError(userError(loadError.message)))
    return () => { available = false }
  }, [activeFrame.url, frameId, customFrame])

  useEffect(() => () => {
    if (avatarUrlRef.current) URL.revokeObjectURL(avatarUrlRef.current)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !frameOverlay) return
    canvas.width = OUTPUT_SIZE
    canvas.height = OUTPUT_SIZE
    const context = canvas.getContext('2d')
    context.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
    if (avatar) {
      const baseScale = Math.max(OUTPUT_SIZE / avatar.naturalWidth, OUTPUT_SIZE / avatar.naturalHeight)
      const drawWidth = avatar.naturalWidth * baseScale * zoom
      const drawHeight = avatar.naturalHeight * baseScale * zoom
      const x = (OUTPUT_SIZE - drawWidth) / 2 + offset.x
      const y = (OUTPUT_SIZE - drawHeight) / 2 + offset.y
      context.drawImage(avatar, x, y, drawWidth, drawHeight)
    }
    if (frameId === 'custom') {
      const scale = Math.min(OUTPUT_SIZE / frameOverlay.naturalWidth, OUTPUT_SIZE / frameOverlay.naturalHeight)
      const width = frameOverlay.naturalWidth * scale
      const height = frameOverlay.naturalHeight * scale
      context.drawImage(frameOverlay, (OUTPUT_SIZE - width) / 2, (OUTPUT_SIZE - height) / 2, width, height)
    } else context.drawImage(frameOverlay, 0, 0)
  }, [avatar, frameOverlay, frameId, offset, zoom])

  async function selectAvatar(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('请上传 PNG、JPG、WebP 等图片文件')
      return
    }
    try {
      const url = URL.createObjectURL(file)
      const image = await loadImage(url)
      if (avatarUrlRef.current) URL.revokeObjectURL(avatarUrlRef.current)
      avatarUrlRef.current = url
      setAvatar(image)
      setZoom(1)
      setOffset({ x: 0, y: 0 })
      setError('')
    } catch (loadError) { setError(userError(loadError.message)) }
  }

  async function selectCustomFrame(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.type !== 'image/png' && !/\.png$/i.test(file.name)) {
      setError('请上传带透明区域的 PNG 头像框')
      return
    }
    const url = URL.createObjectURL(file)
    try {
      setCustomFrame(await loadImage(url))
      setFrameId('custom')
      setError('')
    } catch (loadError) {
      setError(userError(loadError.message))
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  function beginDrag(event) {
    if (!avatar || !canvasRef.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, offset }
  }

  function moveAvatar(event) {
    const drag = dragRef.current
    const canvas = canvasRef.current
    if (!drag || !canvas) return
    const bounds = canvas.getBoundingClientRect()
    const scale = OUTPUT_SIZE / bounds.width
    setOffset({ x: drag.offset.x + (event.clientX - drag.x) * scale, y: drag.offset.y + (event.clientY - drag.y) * scale })
  }

  function stopDrag(event) {
    if (!dragRef.current) return
    try { event.currentTarget.releasePointerCapture(dragRef.current.pointerId) } catch { /* Pointer can end outside the browser. */ }
    dragRef.current = null
  }

  function adjustZoom(nextZoom) {
    setZoom(Math.max(.7, Math.min(3.5, nextZoom)))
  }

  function download() {
    const canvas = canvasRef.current
    if (!canvas || !avatar) return
    canvas.toBlob((blob) => {
      if (!blob) return setError('图片导出失败，请重试')
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = frameId === 'custom' ? '自定义头像.png' : activeFrame.downloadName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    }, 'image/png')
  }

  return <section className="workspace please-day-workspace">
    <div className="please-day-page more-tool-page">
      <ToolPageHeader eyebrow="AVATAR FRAME" title="头像框制作" description="选择模板或上传透明 PNG 头像框，调整头像后下载。"/>
      <div className="please-day-frame-tabs" role="tablist" aria-label="选择头像框版本">
        {FRAME_OPTIONS.map((frame) => <button key={frame.id} type="button" role="tab" aria-selected={frame.id === frameId} className={frame.id === frameId ? 'active' : ''} onClick={() => setFrameId(frame.id)}>{frame.label}</button>)}
        {customFrame && <button type="button" role="tab" aria-selected={frameId === 'custom'} className={frameId === 'custom' ? 'active' : ''} onClick={() => setFrameId('custom')}>自定义</button>}
        <button type="button" onClick={() => frameUploadRef.current?.click()}>{customFrame ? '更换自定义头像框' : '上传自定义头像框'}</button>
        <input ref={frameUploadRef} type="file" accept="image/png,.png" hidden onChange={selectCustomFrame}/>
      </div>
      <main {...imageDropProps} className="please-day-preview glass-strong">
          <div className={`please-day-canvas-wrap ${avatar ? 'has-avatar' : ''}`}>
            <canvas ref={canvasRef} aria-label="头像预览" onPointerDown={beginDrag} onPointerMove={moveAvatar} onPointerUp={stopDrag} onPointerCancel={stopDrag} onWheel={(event) => { if (!avatar) return; event.preventDefault(); adjustZoom(zoom - event.deltaY * .001) }}/>
            {!avatar && <button className="please-day-empty" type="button" onClick={() => uploadRef.current?.click()}><Icon name="upload" size={20}/><b>上传头像</b></button>}
          </div>
          {avatar && <div className="please-day-editor-bar">
              <div><b>缩放与定位</b><small>拖动图片调整位置，滑动调节大小</small></div>
              <div className="please-day-zoom">
                <button type="button" aria-label="缩小头像" onClick={() => adjustZoom(zoom - .1)}>−</button>
                <input aria-label="头像缩放" type="range" min="0.7" max="3.5" step="0.01" value={zoom} onChange={(event) => adjustZoom(Number(event.target.value))}/>
                <button type="button" aria-label="放大头像" onClick={() => adjustZoom(zoom + .1)}>＋</button>
              </div>
              <div className="please-day-reset-row"><span>{Math.round(zoom * 100)}%</span><button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }) }}>还原位置</button></div>
            </div>
          }
          {error && <div className="please-day-error">{error}</div>}
          <input ref={uploadRef} className="please-day-file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={selectAvatar}/>
          <button className="please-day-download" type="button" disabled={!avatar || !frameOverlay} onClick={download}><Icon name="download" size={17}/>下载头像</button>
      </main>
    </div>
  </section>
}
