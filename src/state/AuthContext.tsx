import React, { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isBackendConfigured } from '../lib/supabaseClient'

export type AuthUser = {
  name: string
  email: string
  avatarUrl?: string
  initials: string
}

type AuthContextValue = {
  // Whether Supabase is configured at all — see .env.example. When it's
  // false the whole auth gate is skipped and the app runs in offline/demo
  // mode exactly like before, so the app is never bricked just because
  // nobody's wired up Google sign-in yet.
  isBackendConfigured: boolean
  // True only while we're checking for an existing session on first load.
  loading: boolean
  session: Session | null
  authUser: AuthUser | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  error: string | null
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const deriveAuthUser = (session: Session | null): AuthUser | null => {
  if (!session?.user) return null
  const meta = session.user.user_metadata || {}
  const name: string = meta.full_name || meta.name || session.user.email?.split('@')[0] || 'Account'
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase())
    .join('') || 'U'
  return {
    name,
    email: session.user.email || '',
    avatarUrl: meta.avatar_url || meta.picture,
    initials,
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isBackendConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isBackendConfigured || !supabase) {
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setLoading(false)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  const signInWithGoogle = async () => {
    if (!isBackendConfigured || !supabase) {
      setError('Supabase is not configured — see .env.example')
      return
    }
    setError(null)
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (signInError) setError(signInError.message)
  }

  const signOut = async () => {
    if (!isBackendConfigured || !supabase) return
    await supabase.auth.signOut()
  }

  const value: AuthContextValue = {
    isBackendConfigured,
    loading,
    session,
    authUser: deriveAuthUser(session),
    signInWithGoogle,
    signOut,
    error,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
