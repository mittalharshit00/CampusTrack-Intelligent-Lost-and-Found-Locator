import React from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Home from './pages/Home'
import Items from './pages/Items'
import ItemDetail from './pages/ItemDetail'
import Login from './pages/Login'
import Register from './pages/Register'
import Admin from './pages/Admin'
import ReportItem from './pages/ReportItem'
import AuthCallback from './pages/AuthCallback'
import Chat from './pages/Chat'

function ProtectedRoute({ children, adminOnly = false }) {
    const auth = useAuth()
    const location = useLocation()

    if (!auth?.user && !auth?.token) {
        return <Navigate to="/login" replace state={{ from: location.pathname }} />
    }

    const rejectedMessage = auth?.user?.blocked
        ? 'This account has been blocked by an administrator.'
        : auth?.user?.approved === false
            ? 'Your account is still pending admin approval.'
            : null

    if (rejectedMessage) {
        return <Navigate to="/login" replace state={{ loginMessage: rejectedMessage }} />
    }

    if (adminOnly && !auth?.isAdmin) {
        return <Navigate to="/" replace />
    }

    return children
}

export default function Router() {
    return (
        <Routes>
            <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
            <Route path="/items" element={<ProtectedRoute><Items /></ProtectedRoute>} />
            <Route path="/items/new" element={<ProtectedRoute><ReportItem /></ProtectedRoute>} />
            <Route path="/items/:id" element={<ProtectedRoute><ItemDetail /></ProtectedRoute>} />
            <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/admin" element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>} />
        </Routes>
    )
}
