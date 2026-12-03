import fs from 'node:fs'
import path from 'node:path'

export const TEXT_MODEL_OPTIONS = [
  { value: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash' },
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
  { value: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
  { value: 'gpt-6.1-sol', label: 'GPT-6.1 Sol' },
  { value: 'gpt-6.1-terra', label: 'GPT-6.1 Terra' },
  { value: 'gpt-5.6-terra', label: 'GPT-5.6 Terra' },
]
export function readTextModelHealth({ dataDir, readMarket }) {
  let saved
  try {
    saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'text-model-health.json'), 'utf8'))
  } catch { /* The first scheduled report may still be pending. */ }

  return () => {
    const report = readMarket().reports[0]
    const results = report?.results.filter(result => result.category === 'text')
    const available = new Set(results?.length
      ? results.filter(result => result.status === 'available').map(result => result.model)
      : saved?.available?.length ? saved.available : [TEXT_MODEL_OPTIONS[0].value])
    return {
      models: TEXT_MODEL_OPTIONS.filter(model => available.has(model.value)),
      allModels: TEXT_MODEL_OPTIONS.map(model => ({
        ...model,
        disabled: !available.has(model.value),
        status: available.has(model.value) ? '' : '维护中',
      })),
      checkedAt: results?.length ? report.checkedAt : saved?.checkedAt || null,
    }
  }
}
