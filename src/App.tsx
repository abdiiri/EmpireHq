import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { Sidebar, TopBar, QuickActionButton } from './components/Layout'
import { AppStateProvider } from './state/AppState'
import { ToastHost, AddItemModal, CommentsPanel } from './components/GlobalUI'
import { EmpireAIChat } from './components/EmpireAIChat'
import HomePage from './pages/HomePage'
import InboxPage from './pages/InboxPage'
import ContentPage from './pages/ContentPage'
import ProjectsPage from './pages/ProjectsPage'
import CalendarPage from './pages/CalendarPage'
import AnalyticsPage from './pages/AnalyticsPage'
import TasksPage from './pages/TasksPage'
import AutomationsPage from './pages/AutomationsPage'
import SettingsPage from './pages/SettingsPage'

const App: React.FC = () => {
  return (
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
}

export default App
