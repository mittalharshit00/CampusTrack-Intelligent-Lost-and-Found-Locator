import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { decodeJwtPayload } from '../utils/keycloak'

const isAdminRole = (value) => String(value || '').toLowerCase().replace(/^role_/, '').includes('admin')

const isRejectedUserState = (user) => Boolean(user && (user.blocked || user.approved === false))

const isTokenExpired = (token) => {
    if (!token || typeof token !== 'string') return true

    const payload = decodeJwtPayload(token)
    if (!payload?.exp) return false

    return Number(payload.exp) * 1000 <= Date.now()
}

const hasRejectedStoredUser = () => {
    const storageKeys = ['auth', 'campuslfp_auth', 'campuslfp:auth']

    for (const key of storageKeys) {
        try {
            const raw = localStorage.getItem(key)
            if (!raw) continue
            const parsed = JSON.parse(raw)
            const token = parsed?.token || parsed?.access_token || null
            const user = parsed?.user || null

            if (!token || isTokenExpired(token)) {
                localStorage.removeItem(key)
                continue
            }

            if (isRejectedUserState(user)) {
                return true
            }
        } catch (error) {
            // Ignore malformed local state.
        }
    }

    return false
}

export default function Header() {
    const auth = useAuth()
    const navigate = useNavigate()
    const isAdmin = Boolean(auth?.isAdmin || isAdminRole(auth?.user?.role))
    const username = auth?.user?.username || auth?.user?.name || auth?.user?.email
    const isRejectedUser = isRejectedUserState(auth?.user)
    const isAuthenticated = Boolean(auth?.isAuthenticated || auth?.user || auth?.token || isRejectedUser)

    const handleLogout = () => {
        if (auth?.logout) {
            auth.logout()
            return
        }

        try {
            sessionStorage.removeItem('campuslfp_login_notice')
            localStorage.removeItem('auth')
            localStorage.removeItem('campuslfp_auth')
            localStorage.removeItem('campuslfp:auth')
            localStorage.removeItem('campuslfp_logout_requested')
            localStorage.setItem('campuslfp_logout_requested', '1')
        } catch (error) {
            // Ignore storage restrictions.
        }

        navigate('/login')
    }

    return (
        <header className="bg-white shadow-sm">
            <div className="container mx-auto px-6 py-4 flex items-center justify-between gap-3">
                <Link to="/" className="flex items-center gap-3">
                    <img src="/favicon.svg" alt="logo" className="w-8 h-8" />
                    <span className="text-xl font-semibold text-gray-800">Campus LFP</span>
                </Link>

                <div className="flex items-center gap-3 md:gap-6">
                    <nav className="flex items-center gap-3 text-sm text-gray-600 md:gap-4">
                        <Link to="/" className="hover:text-gray-900">Dashboard</Link>
                        <Link to="/items" className="hover:text-gray-900">Items</Link>
                        <Link to="/chat" className="rounded-md bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700">Chat</Link>
                        {isAdmin && <Link to="/admin" className="rounded-md bg-slate-900 px-3 py-2 text-white hover:bg-slate-700">Admin</Link>}
                    </nav>

                    {isAuthenticated ? (
                        <>
                            <div className="hidden text-sm text-gray-700 sm:block">Hello, {username || 'User'}</div>
                            <button onClick={handleLogout} className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">Logout</button>
                        </>
                    ) : (
                        <div className="flex items-center gap-3">
                            <Link to="/login" className="text-sm text-gray-700 hover:underline">Login</Link>
                            <Link to="/register" className="text-sm text-blue-600 hover:underline">Register</Link>
                        </div>
                    )}

                    <Link to="/items/new" className="inline-block">
                        <button className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">Report Item</button>
                    </Link>
                </div>
            </div>
        </header>
    )
}
