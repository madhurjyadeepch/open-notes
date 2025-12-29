import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Layout/Sidebar';
import ClassDashboard from './pages/ClassDashboard';
import Home from './pages/Home';
import ClassNotes from './pages/ClassNotes';
import ClassSettings from './pages/ClassSettings';
import UploadPage from './pages/UploadPage';
import Login from './pages/Login';
import SignUp from './pages/SignUp';
import Requests from './pages/Requests';
import Profile from './pages/Profile';
import StudyDashboard from './pages/Study/StudyDashboard';

import StudySetup from './pages/Study/StudySetup';
import StudySession from './pages/Study/StudySession';
import ProgressAnalysis from './pages/ProgressAnalysis';
import { useAuth } from './context/AuthContext';
import { StudyTimerProvider } from './context/StudyTimerContext';
import { GeminiProvider } from './context/GeminiContext';
import GlobalFloatingTimer from './components/GlobalFloatingTimer';

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // If not logged in, show auth pages
  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </div>
    );
  }

  // Main app layout with sidebar
  return (
    <StudyTimerProvider>
      <GeminiProvider>
        <div className="min-h-screen bg-background flex">
          {/* Sidebar */}
          <Sidebar />

          {/* Main Content */}
          <main className="flex-1 overflow-auto pt-16 lg:pt-0">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" />} />
              <Route path="/dashboard" element={<ClassDashboard />} />
              <Route path="/c/:classId" element={<Home />} />
              <Route path="/c/:classId/settings" element={<ClassSettings />} />
              <Route path="/class/:subjectId" element={<ClassNotes />} />

              <Route path="/upload" element={<UploadPage />} />
              <Route path="/requests" element={<Requests />} />
              <Route path="/profile/:userId" element={<Profile />} />

              {/* Study Mode Routes */}
              <Route path="/study" element={<StudyDashboard />} />
              <Route path="/study/:classId" element={<StudySetup />} />
              <Route path="/study/session" element={<StudySession />} />
              <Route path="/analysis" element={<ProgressAnalysis />} />

              <Route path="*" element={<Navigate to="/dashboard" />} />
            </Routes>
          </main>

          {/* Global Floating Timer - persists across all routes */}
          <GlobalFloatingTimer />
        </div>
      </GeminiProvider>
    </StudyTimerProvider>
  );
}

export default App;

