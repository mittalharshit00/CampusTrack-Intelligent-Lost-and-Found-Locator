
import axios from 'axios'
import { decodeJwtPayload } from '../utils/keycloak'

const envBase = import.meta.env.VITE_API_BASE_URL || ''

const api = axios.create({
    baseURL: envBase || '',
    headers: {
        'Content-Type': 'application/json'
    },
    withCredentials: false,
})

const clearStoredAuth = () => {
    try {
        localStorage.removeItem('auth')
    } catch (error) {
        // Ignore storage access issues in restricted environments.
    }
}

const getStoredToken = () => {
    try {
        const saved = JSON.parse(localStorage.getItem('auth') || '{}')
        const token = saved?.token || saved?.access_token || null

        if (!token || typeof token !== 'string') {
            clearStoredAuth()
            return null
        }

        const payload = decodeJwtPayload(token)
        if (payload?.exp && Number(payload.exp) * 1000 <= Date.now()) {
            clearStoredAuth()
            return null
        }

        return token
    } catch (error) {
        clearStoredAuth()
        return null
    }
}

api.interceptors.request.use((config) => {
    const token = getStoredToken()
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
