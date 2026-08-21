export default function Logo({ size = 22, apenasIcone = false }) {
  const gid = 'lg-' + size
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.42 }}>
      {!apenasIcone && (
        <span
          style={{
            fontFamily: "'Sora', sans-serif",
            fontWeight: 800,
            fontSize: size,
            letterSpacing: '-0.04em',
            fontStyle: 'italic',
            lineHeight: 1,
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: 'var(--text)' }}>Estoque</span>
          <span
            style={{
              background: 'linear-gradient(100deg, #8b5cf6, #a855f7 60%, #c084fc)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            Pro
          </span>
        </span>
      )}
      <svg width={size * 1.22} height={size * 1.22} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#c084fc" />
          </linearGradient>
        </defs>
        <g
          stroke={`url(#${gid})`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M16 4 28 10v12l-12 6-12-6V10z" />
          <path d="M4 10l12 6 12-6" />
          <path d="M16 16v12" />
          <path d="M10 7l12 6" />
        </g>
        {/* traços de movimento da caixa, como no logo original */}
        <g stroke={`url(#${gid})`} strokeWidth="1.6" strokeLinecap="round" opacity=".85">
          <path d="M6.4 16.6l3.2 1.6" />
          <path d="M6.4 19.3l3.2 1.6" />
          <path d="M6.4 22l3.2 1.6" />
        </g>
      </svg>
    </div>
  )
}
