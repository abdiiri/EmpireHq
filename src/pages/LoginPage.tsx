import React, { useState } from 'react'
import { CrownIcon } from '../components/Icons'
import { useAuth } from '../state/AuthContext'

const GoogleGlyph: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.85.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
    <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z" />
    <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.59-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
  </svg>
)

const LoginPage: React.FC = () => {
  const { signInWithGoogle, error, isBackendConfigured } = useAuth()
  const [submitting, setSubmitting] = useState(false)

  const handleClick = async () => {
    setSubmitting(true)
    await signInWithGoogle()
    setSubmitting(false)
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-empire-bg relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-empire-green/[0.06] via-transparent to-transparent pointer-events-none" />

      <div className="relative z-10 w-full max-w-sm px-6">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-empire-bg-tertiary border border-empire-border-green flex items-center justify-center mb-4 shadow-[0_0_20px_rgba(34,197,94,0.15)]">
            <CrownIcon size={30} className="text-empire-green drop-shadow-[0_0_6px_rgba(34,197,94,0.6)]" />
          </div>
          <span className="text-lg font-extrabold tracking-[1.5px] text-white">EMPIRE HQ</span>
          <p className="text-sm text-empire-text-muted mt-2 text-center">Sign in to get back to your empire</p>
        </div>

        <div className="card p-6 space-y-4">
          <button
            onClick={handleClick}
            disabled={submitting || !isBackendConfigured}
            className="w-full h-11 rounded-xl bg-white text-[#1f1f1f] text-sm font-semibold flex items-center justify-center gap-3 hover:bg-white/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <GoogleGlyph />
            {submitting ? 'Redirecting to Google…' : 'Continue with Google'}
          </button>

          {!isBackendConfigured && (
            <p className="text-xs text-empire-amber text-center">
              Supabase isn't configured yet — see .env.example. Google sign-in needs a Supabase project with the Google provider enabled.
            </p>
          )}

          {error && (
            <p className="text-xs text-empire-red text-center">{error}</p>
          )}

          <p className="text-[11px] text-empire-text-dim text-center leading-relaxed">
            Empire HQ only supports signing in with Google — no passwords to manage or leak.
          </p>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
