import { BANANA_IMAGE_MODELS } from '../shared/bananaImageModels.js'
export { BANANA_IMAGE_MODEL, BANANA_RATIOS } from '../shared/bananaImageModels.js'

// Banana expects a named aspect ratio and a size tier, never GPT pixel dimensions.
export function imageModelInput({ model, resolution = '1k', ratio, size, quality }) {
  if (BANANA_IMAGE_MODELS.has(model)) return { aspectRatio: ratio, imageSize: resolution.toUpperCase() }
  return { aspectRatio: size, quality }
}
