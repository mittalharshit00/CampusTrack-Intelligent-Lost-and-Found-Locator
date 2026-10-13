import api from './api'

const base = '/api/auth'

export default {
    login: async (payload) => await api.post(`${base}/login`, payload),
    register: async (payload) => await api.post(`${base}/register`, payload),
    syncUser: async (payload, token = null) => {
        const config = token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
        return api.post(`${base}/sync`, payload, config)
    }
}
