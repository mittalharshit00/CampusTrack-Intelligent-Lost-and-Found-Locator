import api from './api'

const base = '/api/admin'

export default {
    getUsers: async () => await api.get(`${base}/users`),
    getPendingUsers: async () => await api.get(`${base}/users/pending`),
    getIgnoredUsers: async () => await api.get(`${base}/users/ignored`),
    approveUser: async (id) => await api.post(`${base}/users/${id}/approve`),
    ignoreUser: async (id) => await api.post(`${base}/users/${id}/ignore`),
    blockUser: async (id) => await api.post(`${base}/users/${id}/block`),
    unblockUser: async (id) => await api.post(`${base}/users/${id}/unblock`),
    getFlags: async () => await api.get(`${base}/flags`)
}
