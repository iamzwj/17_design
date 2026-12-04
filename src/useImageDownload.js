import { useRef, useState } from 'react'
import { downloadGeneratedImage } from './api.js'
import { userError } from './userErrors.js'

export function useImageDownload() {
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const pending = useRef(false)

  async function download(url, prompt) {
    if (!url || pending.current) return
    pending.current = true
    setStatus('loading')
    setError('')
    try {
      await downloadGeneratedImage(url, prompt)
      setStatus('started')
    } catch (failure) {
      setError(userError(failure.message) || '请稍后重试')
      setStatus('error')
    } finally {
      pending.current = false
    }
  }

  const label = { loading: '下载中…', started: '已发起下载', error: '下载失败，重试' }[status] || '下载'
  return { download, status, label, error }
}
