export const ACCENT_THEMES = [
  { id: 'blue', label: '蓝色', brand: '万物云', swatch: '#007fff' },
  { id: 'yellow', label: '黄绿色', brand: '万科物业', swatch: '#8fc31f' },
  { id: 'green', label: '青绿色', brand: '研选家', swatch: '#00b398' },
  { id: 'orange', label: '橙色', brand: '朴邻', swatch: '#f18e2c' },
  { id: 'forest', label: '深绿色', brand: '万芊荟', swatch: '#002a20' },
]

const BRAND_ACCENTS = new Map([
  ['vanke', 'yellow'], ['万科物业', 'yellow'],
  ['yanxuanjia', 'green'], ['研选家', 'green'],
  ['pulin', 'orange'], ['朴邻', 'orange'],
  ['wanqianhui', 'forest'], ['万芊荟', 'forest'],
])

export function defaultAccentTheme(identity) {
  return BRAND_ACCENTS.get(identity) ?? 'blue'
}

export function readAccentTheme(user) {
  return defaultAccentTheme(user?.brand || user?.identity)
}

export function applyAccentTheme(id) {
  const theme = ACCENT_THEMES.find((entry) => entry.id === id) ?? ACCENT_THEMES[0]
  const root = document.documentElement
  root.dataset.accent = theme.id
  root.dataset.accentBrand = theme.brand
  root.style.setProperty('--user-message-fill', theme.swatch)
}
