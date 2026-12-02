
import axios from 'axios'
import { decodeJwtPayload, refreshKeycloakToken } from '../utils/keycloak'

const envBase = import.meta.env.VITE_API_BASE_URL || ''
const AUTH_STORAGE_KEYS = ['auth', 'campuslfp_auth', 'campuslfp:auth']

const api = axios.create({
    baseURL: envBase || '',
    headers: {
        'Content-Type': 'application/json'
    },
    withCredentials: false,
})

let refreshPromise = null

const clearStoredAuth = () => {
    AUTH_STORAGE_KEYS.forEach((key) => {
        try {
            localStorage.removeItem(key)
        } catch (error) {
            // Ignore storage access issues in restricted environments.
        }
    })
}

const redirectToLogin = () => {
    if (window.location.pathname !== '/login' && window.location.pathname !== '/auth/callback') {
        window.location.href = '/login'
    }
}

const refreshStoredToken = (saved) => {
    if (!refreshPromise) {
        refreshPromise = refreshKeycloakToken(saved.refresh_token)
            .then((tokens) => {
                const nextToken = tokens.access_token
                const nextSession = {
                    ...saved,
                    token: nextToken,
                    access_token: nextToken,
                    id_token: tokens.id_token || saved.id_token || null,
                    refresh_token: tokens.refresh_token || saved.refresh_token,
                }
                const serialized = JSON.stringify(nextSession)
                AUTH_STORAGE_KEYS.forEach((key) => {
                    try {
                        localStorage.setItem(key, serialized)
                    } catch (error) {
                        // Ignore storage access issues in restricted environments.
                    }
                })
                return nextToken
            })
            .finally(() => {
                refreshPromise = null
            })
    }

    return refreshPromise
}

const getStoredToken = async () => {
    let saved
    try {
        for (const key of AUTH_STORAGE_KEYS) {
            const raw = localStorage.getItem(key)
            if (raw) {
                saved = JSON.parse(raw)
                break
            }
        }
    } catch (error) {
        clearStoredAuth()
        return null
    }

    const token = saved?.token || saved?.access_token || null
    if (!token || typeof token !== 'string') {
        clearStoredAuth()
        return null
    }

    const payload = decodeJwtPayload(token)
    if (payload?.exp && Number(payload.exp) * 1000 <= Date.now() + 30_000) {
        if (!saved.refresh_token) {
            clearStoredAuth()
            return null
        }

        try {
            return await refreshStoredToken(saved)
        } catch (error) {
            clearStoredAuth()
            redirectToLogin()
            throw error
        }
    }

    return token
}

api.interceptors.request.use(async (config) => {
    const token = await getStoredToken()
    if (token) {
        config.headers = config.headers || {}
        config.headers.Authorization = `Bearer ${token}`
    } else {
        delete config.headers?.Authorization
    }
    return config
})

api.interceptors.response.use(
    (res) => res.data,
    (err) => {
        if (err?.response?.status === 401) {
            clearStoredAuth()
            redirectToLogin()
        }

        const data = err?.response?.data
        const message = typeof data === 'string' ? data : data?.message || data?.error || ''
        if (err?.response?.status === 403 && String(message).toLowerCase().includes('blocked')) {
            clearStoredAuth()
            if (window.location.pathname !== '/login' && window.location.pathname !== '/auth/callback') {
                window.location.href = '/login'
            }
        }

        return Promise.reject(err)
    }
)

export default api
