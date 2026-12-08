import { useEffect, useState } from 'react'
import { ACCENT_THEMES, applyAccentTheme, readAccentTheme } from './accentThemes.js'
import './accentTheme.css'

export default function AccentTheme({ user }) {
  function activeAccent() {
    const active = document.documentElement.dataset.accent
    return ACCENT_THEMES.some(({ id }) => id === active) ? active : readAccentTheme(user)
  }

  const [accent, setAccent] = useState(activeAccent)
  useEffect(() => {
    const root = document.documentElement
    const sync = () => setAccent(activeAccent())
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['data-accent'] })
    sync()
    return () => observer.disconnect()
  }, [user?.id, user?.identity, user?.brand])

  function selectAccent(id) {
    setAccent(id)
    applyAccentTheme(id)
  }

  return <div className="theme-menu-row accent-theme-row">
    <span className="theme-menu-label">主题色</span>
    <div className="accent-theme-options" role="group" aria-label="主题色">
      {ACCENT_THEMES.map(({ id, label, brand, swatch }) => <button
        key={id}
        type="button"
        aria-label={label}
        aria-pressed={accent === id}
        title={label}
        data-brand={brand}
        style={{ '--accent-swatch': swatch }}
        onClick={() => selectAccent(id)}
      />)}
    </div>
  </div>
}
