import React, { useEffect } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Button from '../components/Button'
import Icon from '../components/Icon'
import { useAuth } from '../context/AuthContext'
import { clearKeycloakCookies, decodeJwtPayload, startFreshKeycloakFlow } from '../utils/keycloak'

const LOGIN_NOTICE_KEY = 'campuslfp_login_notice'
const LOGOUT_FLAG_KEY = 'campuslfp_logout_requested'
const AUTH_STORAGE_KEYS = ['auth', 'campuslfp_auth', 'campuslfp:auth']

const clearLoginNotice = () => {
    try {
        sessionStorage.removeItem(LOGIN_NOTICE_KEY)
    } catch (error) {
        // Ignore storage restrictions.
    }
}

const readStoredAuth = () => {
    let fallback = null

    for (const key of AUTH_STORAGE_KEYS) {
        try {
            const raw = localStorage.getItem(key)
            if (!raw) continue
            const parsed = JSON.parse(raw)
            const token = parsed?.token || parsed?.access_token || null
            const refreshToken = parsed?.refresh_token || null
            const user = parsed?.user || null

            if (!token || typeof token !== 'string' || (isTokenExpired(token) && !refreshToken)) {
                try {
                    localStorage.removeItem(key)
                } catch (error) {
                    // Ignore storage restrictions.
                }
                continue
            }

            if (user) {
                return user
            }

            if (!fallback) {
                fallback = user
            }
        } catch (error) {
            // Ignore malformed local state.
        }
    }

    return fallback
}

const readLogoutFlag = () => {
    try {
        const flag = localStorage.getItem(LOGOUT_FLAG_KEY) || sessionStorage.getItem(LOGOUT_FLAG_KEY)
        return flag === '1' || Boolean(flag)
    } catch (error) {
        return false
    }
}

const clearAllAppSession = () => {
    try {
        localStorage.clear()
        sessionStorage.clear()
    } catch (error) {
        // Ignore storage restrictions.
    }
}

const isTokenExpired = (token) => {
    if (!token || typeof token !== 'string') return true

    const payload = decodeJwtPayload(token)
    if (!payload?.exp) return false

    return Number(payload.exp) * 1000 <= Date.now()
}

export default function Login() {
    const auth = useAuth()
    const location = useLocation()
    const wasLoggedOut = readLogoutFlag()
    const storedUser = readStoredAuth()
    const storedNotice = (() => {
        try {
            return sessionStorage.getItem(LOGIN_NOTICE_KEY)
        } catch (error) {
            return null
        }
    })()
    const activeUser = auth?.user || storedUser
    const rejectedUser = Boolean((activeUser || storedUser) && ((activeUser || storedUser).blocked || (activeUser || storedUser).approved === false))
    const loginNotice = wasLoggedOut ? null : (rejectedUser ? (location.state?.loginMessage || storedNotice) : null)
    const hasStoredSession = Boolean(storedUser || auth?.user || auth?.token || rejectedUser)

    useEffect(() => {
        if (!rejectedUser) {
            clearLoginNotice()
        }

        if (wasLoggedOut) {
            clearAllAppSession()
            try {
                localStorage.removeItem(LOGOUT_FLAG_KEY)
                sessionStorage.removeItem(LOGOUT_FLAG_KEY)
                sessionStorage.removeItem(LOGIN_NOTICE_KEY)
            } catch (error) {
                // Ignore storage restrictions.
            }
        }
    }, [loginNotice, rejectedUser, wasLoggedOut])

    if (hasStoredSession) {
        if (!rejectedUser) {
            return <Navigate to="/" replace />
        }
    }

    return (
        <div className="auth-shell -mx-4 -my-8 flex min-h-[calc(100vh-15rem)] items-center justify-center px-4 py-12 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <div className="grid w-full max-w-4xl overflow-hidden rounded-[1.75rem] border border-white/80 bg-white shadow-2xl shadow-slate-900/10 md:grid-cols-[1.05fr_0.95fr]">
                <div className="relative hidden min-h-[28rem] flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 p-9 text-white md:flex">
                    <div className="hero-grid absolute inset-0 opacity-70" />
                    <div className="absolute -right-20 top-20 h-64 w-64 rounded-full border border-white/10 bg-white/5" />
                    <div className="relative z-10 inline-flex items-center gap-2 text-sm font-bold"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><Icon name="compass" size={20} /></span>CampusTrack</div>
                    <div className="relative z-10">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-300/15 text-emerald-200"><Icon name="heart" size={27} /></div>
                        <h1 className="text-3xl font-extrabold leading-tight">The things we lose can find their way home.</h1>
                        <p className="mt-4 text-sm leading-6 text-emerald-100/75">A thoughtful campus community makes all the difference. Sign in to get started.</p>
                    </div>
                    <div className="relative z-10 flex items-center gap-2 text-xs font-medium text-emerald-100/70"><Icon name="shield" size={16} /> Private, verified campus access</div>
                </div>

                <div className="flex flex-col justify-center p-6 sm:p-10">
                    <div className="mx-auto w-full max-w-sm">
                        <span className="icon-tile h-12 w-12 rounded-2xl"><Icon name="key" size={22} /></span>
                        <p className="page-eyebrow mt-6">Welcome back</p>
                        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Sign in to your campus</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">Continue securely with your campus account.</p>
                        {new URLSearchParams(location.search).get('signedOut') === '1' && (
                            <p role="status" className="mt-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-800">
                                <Icon name="check-circle" size={17} className="mt-0.5 shrink-0" /> You have been signed out successfully.
                            </p>
                        )}
                        {loginNotice && (
                            <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-800">
                                <Icon name="bell" size={17} className="mt-0.5 shrink-0" /> {loginNotice}
                            </p>
                        )}

                        <Button onClick={() => {
                            clearAllAppSession()
                            try {
                                localStorage.removeItem(LOGOUT_FLAG_KEY)
                            } catch (error) {
                                // Ignore storage restrictions.
                            }
                            clearLoginNotice()
                            clearKeycloakCookies()
                            startFreshKeycloakFlow('login')
                        }} className="mt-7 w-full py-3">
                            <Icon name="lock" size={17} /> Continue with campus sign-in <Icon name="arrow-right" size={16} />
                        </Button>

                        <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-400"><Icon name="shield" size={14} /> Your account stays protected</div>
                        <div className="my-7 flex items-center gap-3"><span className="h-px flex-1 bg-slate-100" /><span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">New around here?</span><span className="h-px flex-1 bg-slate-100" /></div>
                        <Link to="/register" className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800">
                            Create a campus account <Icon name="arrow-right" size={16} />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
