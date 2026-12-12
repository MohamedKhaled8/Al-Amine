import { useState } from 'react'

// External imagery with a real loading state and a dignified fallback —
// never a broken image or a spinner that never ends.
export function Cover({ src, alt = '', className = '', rounded = 'rounded-xl', label = '' }) {
  const [state, setState] = useState(src ? 'loading' : 'error')
  const [seen, setSeen] = useState(src)
  // a new src (e.g. a sheikh photo uploaded after first render) restarts loading
  if (seen !== src) {
    setSeen(src)
    setState(src ? 'loading' : 'error')
  }

  return (
    <div className={`relative overflow-hidden bg-gradient-to-bl from-[#0B4F3A] to-[#04241B] ${rounded} ${className}`}>
      {src && state !== 'error' && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={`h-full w-full object-cover transition-opacity duration-500 ${
            state === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
        />
      )}
      {state !== 'loaded' && (
        <div className="absolute inset-0 flex items-center justify-center p-3">
          {state === 'error' ? (
            <span className="font-display text-center text-[12px] leading-relaxed text-[#E8D6A8]/85">
              {label || 'مجمع الأمين'}
            </span>
          ) : (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#E8D6A8]/35 border-t-[#E8D6A8]" />
          )}
        </div>
      )}
    </div>
  )
}
