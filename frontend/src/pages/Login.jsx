import React, { useEffect } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Button from '../components/Button'
import { useAuth } from '../context/AuthContext'
import { decodeJwtPayload, getKeycloakAuthUrl } from '../utils/keycloak'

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
            const user = parsed?.user || null

            if (!token || typeof token !== 'string' || isTokenExpired(token)) {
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

    if (hasStoredSession) {
        if (rejectedUser) {
            // Stay on the login page so the rejection message remains visible,
            // while route protection prevents access to the app itself.
        } else {
            clearLoginNotice()
            return <Navigate to="/" replace />
        }
    }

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

        if (rejectedUser || hasStoredSession) {
            return undefined
        }

        const timer = window.setTimeout(() => {
            window.location.replace(getKeycloakAuthUrl('login'))
        }, 150)

        return () => window.clearTimeout(timer)
    }, [loginNotice, rejectedUser, wasLoggedOut, hasStoredSession])

    return (
        <div className="max-w-md mx-auto rounded-xl border border-slate-200 bg-white p-6 shadow-sm text-center">
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-800">Login with Keycloak</h2>
                <p className="mt-2 text-sm text-slate-600">This project uses Keycloak&apos;s default login page for campus authentication.</p>
                {loginNotice && (
                    <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
                        {loginNotice}
                    </p>
                )}
            </div>

            <Button onClick={() => {
                clearAllAppSession()
                try {
                    localStorage.removeItem(LOGOUT_FLAG_KEY)
                } catch (error) {
                    // Ignore storage restrictions.
                }
                clearLoginNotice()
                window.location.href = getKeycloakAuthUrl('login')
            }}>
                Continue to Keycloak Login
            </Button>

            <div className="mt-6 text-sm text-slate-600">
                Need an account?{' '}
                <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">Register here</Link>
            </div>
        </div>
    )
}
