import { useImageDownload } from './useImageDownload.js'
import { useEffect, useMemo, useState } from 'react'
import { getAuthToken } from './api.js'
import { Icon } from './icons.jsx'

/** Shared full-screen image preview used by waterfall results and Hub outputs. */
export default function ImagePreview({ url, urls, thumbnails, prompt, onClose }) {
  const images = useMemo(() => {
    const unique = [...new Set((urls || []).filter(Boolean))]
    return unique.length ? unique : url ? [url] : []
  }, [url, urls])
  const [index, setIndex] = useState(() => Math.max(0, images.indexOf(url)))
  const activeUrl = images[index] || images[0] || url
  const [privateUrl, setPrivateUrl] = useState('')
  const [status, setStatus] = useState('loading')
  const [zoom, setZoom] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const canBrowse = images.length > 1

  useEffect(() => {
    setZoom(1)
    setStatus('loading')
    setPrivateUrl('')
    if (!activeUrl?.startsWith('/api/chat-images/')) return undefined
    const controller = new AbortController()
    let objectUrl = ''
    fetch(activeUrl, { headers: { Authorization: `Bearer ${getAuthToken()}` }, signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error('图片加载失败'); return response.blob() })
      .then((blob) => { objectUrl = URL.createObjectURL(blob); setPrivateUrl(objectUrl) })
      .catch((error) => { if (error.name !== 'AbortError') setStatus('error') })
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [activeUrl, attempt])

  useEffect(() => {
    const nextIndex = images.indexOf(url)
    setIndex(nextIndex >= 0 ? nextIndex : 0)
  }, [images, url])

  function previous() { setIndex((current) => (current - 1 + images.length) % images.length) }
  function next() { setIndex((current) => (current + 1) % images.length) }

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
      if (canBrowse && event.key === 'ArrowLeft') { event.preventDefault(); previous() }
      if (canBrowse && event.key === 'ArrowRight') { event.preventDefault(); next() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [canBrowse, images, onClose])

  const download = useImageDownload()
  const thumbnail = thumbnails?.[activeUrl]
  const showThumbnail = thumbnail && thumbnail !== activeUrl && status !== 'ready'
  const downloadableUrl = activeUrl?.startsWith('/api/chat-images/') ? privateUrl : activeUrl

  return <div className="image-preview" role="dialog" aria-modal="true" aria-label="图片预览" onClick={onClose}>
    {status !== 'ready' && (!showThumbnail || status === 'error') && <div className="preview-loading-state" role={status === 'error' ? 'alert' : 'status'} onClick={(event) => event.stopPropagation()}>{status === 'loading' ? <><span className="preview-spinner" aria-hidden="true"/><b>图片加载中</b><small>请稍候…</small></> : <><b>图片加载失败</b><small>请检查网络或稍后重试</small><button type="button" onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}>重新加载</button></>}</div>}
    {showThumbnail && <img src={thumbnail} alt={`图片预览 ${index + 1}`} style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }} onClick={(event) => event.stopPropagation()}/>}
    {(activeUrl?.startsWith('/api/chat-images/') ? privateUrl : activeUrl) && <img key={`${activeUrl}-${attempt}-${privateUrl}`} style={{transform: `scale(${zoom})`, transformOrigin: 'center'}} className={status === 'ready' ? '' : 'preview-image-pending'} src={activeUrl?.startsWith('/api/chat-images/') ? privateUrl : activeUrl} alt={`图片预览 ${index + 1}`} onLoad={() => setStatus('ready')} onError={() => setStatus('error')} onClick={(event) => event.stopPropagation()}/>}
    <div className="preview-actions" onClick={(event) => event.stopPropagation()}>
      {canBrowse && <><button className="preview-nav" type="button" onClick={previous} aria-label="上一张">‹</button><span className="preview-counter">{index + 1} / {images.length}</span><button className="preview-nav" type="button" onClick={next} aria-label="下一张">›</button></>}
      <button type="button" aria-label="缩小图片" onClick={() => setZoom(value=>Math.max(1,value-.25))}>−</button>
      <button type="button" aria-label="重置图片缩放" onClick={() => setZoom(1)}>{Math.round(zoom*100)}%</button>
      <button type="button" aria-label="放大图片" onClick={() => setZoom(value=>Math.min(5,value+.25))}>＋</button>
      <button className="preview-download" type="button" disabled={!downloadableUrl || download.status === 'loading'} aria-busy={download.status === 'loading'} title={download.error || undefined} onClick={() => void download.download(downloadableUrl, prompt)}><Icon name="download" size={17}/><span role="status">{download.label}</span></button>
      <button type="button" onClick={onClose}><Icon name="chevron" size={17}/>返回</button>
    </div>
  </div>
}
