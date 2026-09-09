import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { Sidebar, TopBar, QuickActionButton } from './components/Layout'
import { AppStateProvider } from './state/AppState'
import { AuthProvider, useAuth } from './state/AuthContext'
import { ToastHost, AddItemModal, CommentsPanel } from './components/GlobalUI'
import { EmpireAIChat } from './components/EmpireAIChat'
import LoginPage from './pages/LoginPage'
import HomePage from './pages/HomePage'
import InboxPage from './pages/InboxPage'
import ContentPage from './pages/ContentPage'
import ProjectsPage from './pages/ProjectsPage'
import CalendarPage from './pages/CalendarPage'
import AnalyticsPage from './pages/AnalyticsPage'
import TasksPage from './pages/TasksPage'
import AutomationsPage from './pages/AutomationsPage'
import SettingsPage from './pages/SettingsPage'
import { CrownIcon } from './components/Icons'

const SplashLoader: React.FC = () => (
  <div className="flex h-screen w-screen items-center justify-center bg-empire-bg">
    <CrownIcon size={36} className="text-empire-green animate-pulse-glow drop-shadow-[0_0_6px_rgba(34,197,94,0.6)]" />
  </div>
)

const EmpireApp: React.FC = () => (
  <AppStateProvider>
    <div className="flex h-screen w-screen overflow-hidden bg-empire-bg">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/inbox" element={<InboxPage />} />
            <Route path="/content" element={<ContentPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/automations" element={<AutomationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
      <QuickActionButton />
      <ToastHost />
      <AddItemModal />
      <EmpireAIChat />
      <CommentsPanel />
    </div>
  </AppStateProvider>
)

// Gate: while Supabase is configured, only a signed-in Google session gets
// past this point. When Supabase isn't configured at all, auth is skipped
// entirely and the app runs in the same offline/demo mode it always has.
const AuthGate: React.FC = () => {
  const { isBackendConfigured, loading, session } = useAuth()

  if (isBackendConfigured && loading) return <SplashLoader />
  if (isBackendConfigured && !session) return <LoginPage />

  return <EmpireApp />
}

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  )
}

export default App
