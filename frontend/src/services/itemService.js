import api from './api'

const base = '/api/items'

export default {
    getItems: async () => await api.get(base),
    getItem: async (id) => await api.get(`${base}/${id}`),
    getPossibleMatches: async () => await api.get(`${base}/matches`),
    getItemMatches: async (id) => await api.get(`${base}/${id}/matches`),
    createItem: async (payload) => {
        if (payload instanceof FormData) {
            return await api.post(base, payload, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            })
        }

        return await api.post(base, payload)
    },
    updateItem: async (id, payload) => await api.put(`${base}/${id}`, payload),
    deleteItem: async (id) => await api.delete(`${base}/${id}`),
    flagItem: async (id) => await api.post(`${base}/${id}/flag`),
    unflagItem: async (id) => await api.delete(`${base}/${id}/flag`)
}
