import React, { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Input from '../components/Input'
import Button from '../components/Button'
import { useAuth } from '../context/AuthContext'
import itemService from '../services/itemService'

const initialForm = {
    title: '',
    description: '',
    type: 'LOST',
    category: '',
    tags: '',
    location: '',
    color: ''
}

export default function ReportItem() {
    const auth = useAuth()
    const navigate = useNavigate()
    const [form, setForm] = useState(initialForm)
    const [image, setImage] = useState(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    if (!auth.token) {
        return <Navigate to="/login" replace />
    }

    const handleChange = (event) => {
        const { name, value } = event.target
        setForm((current) => ({ ...current, [name]: value }))
    }

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (!image) {
            setError('Please upload an image of the item.')
            return
        }

        const fileType = String(image.type || '').toLowerCase()
        if (!['image/jpeg', 'image/jpg'].includes(fileType)) {
            setError('Please upload a JPG or JPEG image.')
            return
        }

        setLoading(true)
        setError('')

        try {
            const itemPayload = {
                ...form,
                type: String(form.type).toUpperCase(),
                tags: form.tags || '',
                category: form.category || ''
            }

            const payload = new FormData()
            payload.append('item', new Blob([JSON.stringify(itemPayload)], { type: 'application/json' }))
            payload.append('image', image)

            await itemService.createItem(payload)
            navigate('/items')
        } catch (err) {
            console.error(err)
            const responseData = err?.response?.data
            const serverMessage = typeof responseData === 'string'
                ? responseData
                : responseData?.message || responseData?.error || responseData?.detail || err?.message
            setError(serverMessage || 'Unable to report item. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-800">Report an item</h2>
                <p className="mt-2 text-sm text-slate-600">Submit a new lost or found item with a clear image and location.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                    <Input name="title" value={form.title} onChange={handleChange} placeholder="Item title" />
                    <select
                        name="type"
                        value={form.type}
                        onChange={handleChange}
                        className="h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                    >
                        <option value="LOST">Lost item</option>
                        <option value="FOUND">Found item</option>
                    </select>
                </div>

                <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Description"
                    rows="4"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                />

                <div className="grid md:grid-cols-2 gap-4">
                    <Input name="category" value={form.category} onChange={handleChange} placeholder="Category" />
                    <Input name="tags" value={form.tags} onChange={handleChange} placeholder="Tags (comma separated)" />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                    <Input name="location" value={form.location} onChange={handleChange} placeholder="Location" />
                    <Input name="color" value={form.color} onChange={handleChange} placeholder="Color" />
                </div>

                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Item image</label>
                    <input
                        type="file"
                        accept=".jpg,.jpeg,image/jpeg,image/jpg"
                        onChange={(event) => setImage(event.target.files?.[0] || null)}
                        className="block w-full text-sm text-slate-500 file:mr-4 file:rounded-md file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
                    />
                </div>

                {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>}

                <Button type="submit" disabled={loading}>{loading ? 'Reporting...' : 'Submit report'}</Button>
            </form>
        </div>
    )
}
