import {Routes, Route} from 'react-router-dom'
import AppLayout from './components/AppLayout.tsx'
import ProtectedRoute from './components/ProtectedRoute.tsx'
import HomePage from './pages/HomePage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import ResetPasswordPage from './pages/ResetPasswordPage.tsx'
import RegisterPage from './pages/RegisterPage.tsx'
import GamesPage from './pages/GamesPage.tsx'
import GameDetailPage from './pages/GameDetailPage.tsx'
import PlayGamePage from './pages/PlayGamePage.tsx'
import ProfilePage from './pages/ProfilePage.tsx'
import AdminPage from './pages/AdminPage.tsx'
import ModerationPage from './pages/ModerationPage.tsx'
import LeaderboardPage from './pages/LeaderboardPage.tsx'
import PersonalLeaderboardPage from './pages/PersonalLeaderboardPage.tsx'
import PrivacyPage from './pages/PrivacyPage.tsx'
import LegalPage from './pages/LegalPage.tsx'
import RulesPage from './pages/RulesPage.tsx'
import AssociationsPage from './pages/AssociationsPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import ProgrammePage from "./pages/ProgrammePage.tsx";
import EventDetailPage from './pages/EventDetailPage.tsx'
import NotificationBell from './components/NotificationBell.tsx'

export default function App() {

    return (
      <>
        <Routes>
            <Route element={<AppLayout/>}>
                {/* Public routes */}
                <Route path="/" element={<HomePage/>}/>
                <Route path="/login" element={<LoginPage/>}/>
                <Route path="/reset-password" element={<ResetPasswordPage/>}/>
                <Route path="/register" element={<RegisterPage/>}/>
                <Route path="/jeux" element={<GamesPage/>}/>
                <Route path="/jeux/:id" element={<GameDetailPage/>}/>
                <Route path="/classement" element={<LeaderboardPage/>}/>
                <Route path="/programme" element={<ProgrammePage/>}/>
                <Route path="/programme/:id" element={<EventDetailPage/>}/>
                <Route path="/associations" element={<AssociationsPage/>}/>
                <Route path="/politique-de-confidentialite" element={<PrivacyPage/>}/>
                <Route path="/mentions-legales" element={<LegalPage/>}/>
                <Route path="/reglement" element={<RulesPage/>}/>

                {/* Protected routes — any authenticated user */}
                <Route element={<ProtectedRoute/>}>
                    <Route path="/jeux/:id/jouer" element={<PlayGamePage/>}/>
                    <Route path="/declarer" element={<PlayGamePage/>}/>
                    <Route path="/declarations/:sessionId/modifier" element={<PlayGamePage/>}/>
                    <Route path="/profil" element={<ProfilePage/>}/>
                    <Route path="/classement/me" element={<PersonalLeaderboardPage/>}/>
                </Route>

                {/* Protected routes — moderator + admin */}
                <Route element={<ProtectedRoute requiredRole="moderator"/>}>
                    <Route path="/moderation" element={<ModerationPage/>}/>
                </Route>

                {/* Protected routes — admin only */}
                <Route element={<ProtectedRoute requiredRole="admin"/>}>
                    <Route path="/admin" element={<AdminPage/>}/>
                </Route>

                {/* 404 */}
                <Route path="*" element={<NotFoundPage/>}/>
            </Route>
        </Routes>
        <NotificationBell/>
      </>
    )
}
