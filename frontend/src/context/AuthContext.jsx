import React, { createContext, useContext, useEffect, useState } from 'react'
import { decodeJwtPayload, extractUserFromToken, getKeycloakLogoutUrl } from '../utils/keycloak'
import authService from '../services/authService'

const AuthContext = createContext(undefined)

const normalizeRole = (value) => {
    const raw = String(value || 'ROLE_STUDENT').trim()
    return raw.startsWith('ROLE_') ? raw.toUpperCase() : `ROLE_${raw.toUpperCase()}`
}

const AUTH_STORAGE_KEYS = ['auth', 'campuslfp_auth', 'campuslfp:auth']
const LOGOUT_FLAG_KEY = 'campuslfp_logout_requested'

const clearLoginNotice = () => {
    try {
        sessionStorage.removeItem('campuslfp_login_notice')
    } catch (error) {
        // Ignore storage access failures.
    }
}

const clearStoredAuth = () => {
    AUTH_STORAGE_KEYS.forEach((key) => {
        try {
            localStorage.removeItem(key)
        } catch (error) {
            // Ignore storage access failures.
        }
    })
    clearLoginNotice()
}

const isRejectedUserState = (user) => Boolean(user && (user.blocked || user.approved === false))

const hasRejectedStoredUser = () => {
    for (const key of AUTH_STORAGE_KEYS) {
        try {
            const raw = localStorage.getItem(key)
            if (!raw) continue
            const parsed = JSON.parse(raw)
            const user = parsed?.user || null
            if (isRejectedUserState(user)) {
                return true
            }
        } catch (error) {
            // Ignore malformed local state.
        }
    }
    return false
}

const readStoredAuth = () => {
    let fallback = { token: null, idToken: null, user: null }

    for (const key of AUTH_STORAGE_KEYS) {
        try {
            const raw = localStorage.getItem(key)
            if (!raw) continue

            const saved = JSON.parse(raw)
            const token = saved?.token || saved?.access_token || null
            const idToken = saved?.id_token || saved?.idToken || null
            const refreshToken = saved?.refresh_token || null
            const user = saved?.user || null

            if (!token || typeof token !== 'string') {
                continue
            }

            if (isTokenExpired(token) && !refreshToken) {
                continue
            }

            if (user) {
                return { token, idToken, user }
            }

            if (!fallback.token) {
                fallback = { token, idToken, user }
            }
        } catch (error) {
            continue
        }
    }

    return fallback
}

const isTokenExpired = (token) => {
    if (!token || typeof token !== 'string') return true

    const payload = decodeJwtPayload(token)
    if (!payload?.exp) return false

    return Number(payload.exp) * 1000 <= Date.now()
}

const normalizeUser = (payload) => {
    const rawUser = payload?.user || payload || {}
    const role = normalizeRole(rawUser.role || payload?.role || 'ROLE_STUDENT')
    const username = rawUser.username || rawUser.name || rawUser.email || 'Campus User'
    const approved = rawUser.approved ?? payload?.approved ?? true
    const blocked = rawUser.blocked ?? payload?.blocked ?? false
    return {
        username,
        name: rawUser.name || username,
        email: rawUser.email || payload?.email || '',
        role,
        approved: Boolean(approved),
        blocked: Boolean(blocked),
        isAdmin: role.toUpperCase().includes('ADMIN')
    }
}

const isAdminRole = (value) => String(value || '').toLowerCase().replace(/^role_/, '').includes('admin')

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [token, setToken] = useState(null)
    const [idToken, setIdToken] = useState(null)

    useEffect(() => {
        try {
            const { token: nextToken, idToken: nextIdToken, user: savedUser } = readStoredAuth()
            const nextUser = savedUser ? normalizeUser(savedUser) : null
            setToken(nextToken)
            setIdToken(nextIdToken)
            setUser(nextUser)
        } catch (error) {
            console.warn('Could not restore auth session', error)
            localStorage.removeItem('auth')
        }
    }, [])

    const save = (nextToken, nextUser, nextIdToken = null, nextRefreshToken = null) => {
        const isExpired = isTokenExpired(nextToken)
        const safeToken = !nextToken || isExpired ? null : nextToken
        const safeIdToken = !nextIdToken || isTokenExpired(nextIdToken) ? null : nextIdToken
        const safeUser = safeToken ? nextUser : null

        setToken(safeToken)
        setIdToken(safeIdToken)
        setUser(safeUser)

        if (safeToken && safeUser) {
            const payload = JSON.stringify({
                token: safeToken,
                access_token: safeToken,
                id_token: safeIdToken,
                refresh_token: nextRefreshToken,
                user: safeUser
            })
            AUTH_STORAGE_KEYS.forEach((key) => {
                try {
                    localStorage.setItem(key, payload)
                } catch (error) {
                    // Ignore storage access failures.
                }
            })
            return
        }

        clearStoredAuth()
    }

    const setSession = (nextToken, nextUser, nextIdToken = null, nextRefreshToken = null) => {
        const normalizedUser = nextUser ? normalizeUser(nextUser) : null
        save(nextToken, normalizedUser, nextIdToken, nextRefreshToken)
        return normalizedUser
    }

    const login = async (email, password) => {
        const data = await authService.login({ email, password })
        const nextToken = data?.token || null
        const role = String(data?.role || data?.user?.role || 'ROLE_STUDENT')

        if (!nextToken) {
            throw new Error(data?.message || 'Invalid login response from server')
        }

        const nextUser = normalizeUser({
            ...data,
            user: data?.user || { name: data?.name, email: data?.email, role }
        })

        save(nextToken, nextUser)
        return role
    }

    const logout = () => {
        const logoutHint = idToken
        save(null, null)
        clearLoginNotice()

        try {
            localStorage.clear()
            sessionStorage.clear()
            localStorage.removeItem(LOGOUT_FLAG_KEY)
            localStorage.setItem(LOGOUT_FLAG_KEY, '1')
            sessionStorage.removeItem('campuslfp_login_notice')
        } catch (error) {
            // Ignore storage access failures.
        }

        const logoutUrl = getKeycloakLogoutUrl(logoutHint)
        if (logoutUrl) {
            window.location.href = logoutUrl
            return
        }

        window.location.replace('/login')
    }

    const restoreFromToken = (nextToken, nextIdToken = null) => {
        if (!nextToken) return null
        const tokenUser = extractUserFromToken(nextToken)
        const nextUser = normalizeUser(tokenUser)
        setSession(nextToken, nextUser, nextIdToken)
        return nextUser
    }

    const isAdmin = Boolean(user?.role && isAdminRole(user.role))
    const isAuthenticated = Boolean(user || token)
    const isApproved = user ? Boolean(user.approved) : true
    const isBlocked = user ? Boolean(user.blocked) : false

    return <AuthContext.Provider value={{ user, token, idToken, login, logout, isAdmin, isAuthenticated, isApproved, isBlocked, setSession, restoreFromToken }}>{children}</AuthContext.Provider>
}

export function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth must be used within AuthProvider')
    return ctx
}

export default AuthContext
