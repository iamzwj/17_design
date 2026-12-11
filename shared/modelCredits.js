import { canonicalImageModel } from './vibbitImageModels.js'

export const DEFAULT_DAILY_CREDITS = 30

const GRS_CREDITS_PER_POINT = 600
const imageRates = new Map([
  ['gpt-image-2-vip', 2600],
  ['nano-banana-2.1', 1200],
  ['nano-banana-3', 1400],
])
const videoRates = {
  'minimax-h3': { '480p': 1000, '768p': 1400, '1080p': 3000 },
  'wan-3.0': { '480p': 2700, '720p': 5400, '1080p': 10800 },
}

export function imageCreditCost(model, count = 1) {
  // Standard GRSAI images and existing flat-rate routes cost one point.
  const rate = imageRates.get(canonicalImageModel(model)) ?? GRS_CREDITS_PER_POINT
  return Math.ceil(rate / GRS_CREDITS_PER_POINT) * count
}

export function videoCreditsPerSecond(model, resolution) {
  const rate = videoRates[model]?.[resolution]
  if (rate) return Math.ceil(rate / GRS_CREDITS_PER_POINT)
  if (model === 'doubao-seedance-2-5-260628') return 30
  // Preserve the existing Seedance rates until their provider prices are known.
  return 2
}

export function videoCreditCost(model, resolution, billableSeconds) {
  return videoCreditsPerSecond(model, resolution) * billableSeconds
}

export const UNIFORM_IMAGE_MODEL = 'gpt-image-2.5'
export const FESTIVAL_POSTER_COUNT = 2
