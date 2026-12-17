import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { SiteShell } from '@/components/layout/SiteShell';
import { LandingPage } from '@/pages/LandingPage';
import { PlaygroundPage } from '@/pages/PlaygroundPage';
import { VisualizerPage } from '@/pages/VisualizerPage';
import {
  AlgorithmsPage,
  ContestsPage,
  LeaderboardsPage,
  PublicProfilePage,
} from '@/pages/CatalogPages';
import { LearnPage } from '@/pages/LearnPage';
import { CommunityPage, ExplorePage, SharedProjectPage } from '@/pages/ShareAndExplorePages';
import { ProblemsPage, ProblemDetailPage } from '@/pages/ProblemsPage';
import { ActiveRoomPage, FriendsPage, RoomsPage } from '@/pages/MultiplayerPages';
import {
  DashboardPage,
  MatchesPage,
  NotificationsPage,
  ProfilePage,
  ProjectsPage,
  SettingsPage,
} from '@/pages/AccountPages';
import { DocsPage, PrivacyPage, TermsPage } from '@/pages/DocsAndLegalPages';

export function AppRoutes() {
  return (
    <Routes>
      {/* Full-bleed IDE route without footer */}
      <Route element={<SiteShell fullBleed />}>
        <Route path="/playground" element={<PlaygroundPage />} />
      </Route>

      {/* Standard public & authenticated routes */}
      <Route element={<SiteShell />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/visualizer" element={<VisualizerPage />} />
        <Route path="/algorithms" element={<AlgorithmsPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/:pathSlug" element={<LearnPage />} />
        <Route path="/problems" element={<ProblemsPage />} />
        <Route path="/problems/:slug" element={<ProblemDetailPage />} />
        <Route path="/contests" element={<ContestsPage />} />
        <Route path="/leaderboards" element={<LeaderboardsPage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/u/:username" element={<PublicProfilePage />} />
        <Route path="/p/:projectId" element={<SharedProjectPage />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        {/* Authenticated Routes */}
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/rooms/:roomId" element={<ActiveRoomPage />} />
        <Route path="/matches" element={<MatchesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
