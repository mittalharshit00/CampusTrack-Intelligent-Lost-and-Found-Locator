import React from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { decodeJwtPayload } from '../utils/keycloak'
import Icon from './Icon'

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

            if (!token || (isTokenExpired(token) && !parsed?.refresh_token)) {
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
        <header className="app-header">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
                <Link to="/" className="group flex shrink-0 items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm shadow-emerald-900/15 transition group-hover:-rotate-3 group-hover:bg-emerald-800">
                        <Icon name="compass" size={22} />
                    </span>
                    <span>
                        <span className="block text-[1.05rem] font-extrabold tracking-tight text-slate-900">Campus<span className="text-emerald-700">Track</span></span>
                        <span className="hidden text-[10px] font-semibold uppercase tracking-[0.17em] text-slate-400 sm:block">Lost &amp; found</span>
                    </span>
                </Link>

                <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                    <nav className="flex items-center gap-0.5 sm:gap-1">
                        <NavLink to="/" end aria-label="Dashboard" className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
                            <Icon name="compass" size={17} /><span className="hidden sm:inline">Overview</span>
                        </NavLink>
                        <NavLink to="/items" aria-label="Items" className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
                            <Icon name="box" size={17} /><span className="hidden sm:inline">Items</span>
                        </NavLink>
                        <NavLink to="/chat" aria-label="Messages" className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
                            <Icon name="message" size={17} /><span className="hidden sm:inline">Messages</span>
                        </NavLink>
                        {isAdmin && (
                            <NavLink to="/admin" aria-label="Admin" className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}>
                                <Icon name="shield" size={17} /><span className="hidden sm:inline">Admin</span>
                            </NavLink>
                        )}
                    </nav>

                    {isAuthenticated ? (
                        <div className="flex items-center gap-2 border-l border-slate-200 pl-3 sm:gap-3 sm:pl-4">
                            <div className="hidden items-center gap-2.5 md:flex">
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                                    {(username || 'U').charAt(0).toUpperCase()}
                                </span>
                                <span className="max-w-32 truncate text-sm font-semibold text-slate-700">{username || 'Campus user'}</span>
                            </div>
                            <button onClick={handleLogout} aria-label="Log out" title="Log out" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600">
                                <Icon name="log-out" size={18} />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Link to="/login" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 sm:block">Log in</Link>
                            <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 sm:px-4 sm:text-sm">
                                <Icon name="plus" size={16} /><span>Join campus</span>
                            </Link>
                        </div>
                    )}

                    {isAuthenticated && (
                        <Link to="/items/new" aria-label="Report item" className="hidden items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-800 sm:inline-flex sm:px-4 sm:text-sm">
                            <Icon name="plus" size={17} /><span className="hidden sm:inline">Report item</span><span className="sm:hidden">Report</span>
                        </Link>
                    )}
                </div>
            </div>
        </header>
    )
}
