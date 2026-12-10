import { parseCustomImageSize, validateCustomImageSize } from '../shared/customImageSize.js'
import { VIBBIT_IMAGE_MODELS, VIBBIT_SUNBURST_MODEL, canonicalImageModel } from '../shared/vibbitImageModels.js'
import { BANANA_IMAGE_MODEL, BANANA_IMAGE_MODELS, BANANA_RATIOS, NANO_BANANA_3_MODEL } from '../shared/bananaImageModels.js'
export { BANANA_IMAGE_MODEL } from '../shared/bananaImageModels.js'

export const MAIZI_SUNBURST_MODEL = 'gpt-image-2.6-sunburst-t'
export const MAIZI_SR_MODEL = 'gpt-image-2.6-sunburst-sr'
export const MAIZI_GROK_MODEL = 'grok-imagine-2.0-t'
const MAIZI_SUNBURST_MODELS = [MAIZI_SUNBURST_MODEL, MAIZI_SR_MODEL]
const GROK_RATIOS = new Set(['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9'])
export const STANDARD_IMAGE_MODEL = 'gpt-image-2'
export const VIP_IMAGE_MODEL = 'gpt-image-2-vip'
export const DEFAULT_IMAGE_MODEL = 'gpt-image-2.5'
export const DEFAULT_IMAGE_RESOLUTION = '1k'
export const DEFAULT_IMAGE_QUALITY = 'high'
export const IMAGE_QUALITY_OPTIONS = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
  { value: 'xhigh', label: 'xhigh' },
  { value: 'max', label: 'max' },
]

export function supportsImageResolution(model) {
  return VIBBIT_IMAGE_MODELS.has(canonicalImageModel(model)) || [...BANANA_IMAGE_MODELS, VIP_IMAGE_MODEL, ...MAIZI_SUNBURST_MODELS].includes(model)
}

// The upstream accepts the two 3:1 canvases only from the 2K tier onward.
// Keeping this rule alongside the model metadata prevents the picker from
// advertising a size that would be silently substituted by the provider.
export function supportsImageRatio(model, resolution, ratio) {
  if (parseCustomImageSize(ratio)) return !validateCustomImageSize(model, ratio)
  if (model === MAIZI_GROK_MODEL) return GROK_RATIOS.has(ratio)
  if ([...BANANA_IMAGE_MODELS, ...MAIZI_SUNBURST_MODELS].includes(model)) return BANANA_RATIOS.has(ratio)
  if (!['1:3', '3:1'].includes(ratio)) return true
  return [VIP_IMAGE_MODEL, VIBBIT_SUNBURST_MODEL].includes(canonicalImageModel(model)) && ['2k', '4k'].includes(String(resolution).toLowerCase())
}

export function imageQualityOptions(model) {
  if ([...BANANA_IMAGE_MODELS, MAIZI_GROK_MODEL, MAIZI_SR_MODEL].includes(model) || VIBBIT_IMAGE_MODELS.has(canonicalImageModel(model))) return []
  if (model === MAIZI_SUNBURST_MODEL) return [...IMAGE_QUALITY_OPTIONS, { value: 'auto', label: 'auto' }]
  return IMAGE_QUALITY_OPTIONS.slice(0, 3)
}

export function imageQualityForModel(model, quality) {
  if (VIBBIT_IMAGE_MODELS.has(canonicalImageModel(model))) return 'auto'
  const available = imageQualityOptions(model)
  return available.some((item) => item.value === quality) ? quality : available.some((item) => item.value === DEFAULT_IMAGE_QUALITY) ? DEFAULT_IMAGE_QUALITY : available[0]?.value || DEFAULT_IMAGE_QUALITY
}

export function imageCreditCost(_model, count = 1) {
  return Math.max(1, Number(count) || 1)
}

export const IMAGE_MODEL_OPTIONS = [
  { value: STANDARD_IMAGE_MODEL, label: 'GPT Image 2' },
  { value: VIP_IMAGE_MODEL, label: 'GPT Image 2 VIP' },
  { value: 'gpt-image-2.5', label: 'GPT Image 2.5' },
  { value: 'gpt-image-2.6', label: 'GPT Image 2.6' },
  { value: BANANA_IMAGE_MODEL, label: 'nano-banana-2.1' },
  { value: NANO_BANANA_3_MODEL, label: 'Nano Banana 3' },
  ...[...VIBBIT_IMAGE_MODELS].map((value) => ({ value, label: value })),
]

export const VIP_IMAGE_RESOLUTION_OPTIONS = [
  { value: '1k', label: '1K' },
  { value: '2k', label: '2K' },
  { value: '4k', label: '4K' },
]

export function imageResolutionForModel(model, resolution) {
  if (!supportsImageResolution(model)) return '1k'
  return VIP_IMAGE_RESOLUTION_OPTIONS.some((item) => item.value === resolution) ? resolution : '2k'
}

export function availableImageModel(model) {
  const canonical = canonicalImageModel(model)
  return IMAGE_MODEL_OPTIONS.some((item) => item.value === canonical) ? canonical : DEFAULT_IMAGE_MODEL
}
