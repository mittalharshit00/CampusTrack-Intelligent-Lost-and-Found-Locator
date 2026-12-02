import React, { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Input from '../components/Input'
import Button from '../components/Button'
import { useAuth } from '../context/AuthContext'
import itemService from '../services/itemService'
import Icon from '../components/Icon'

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
        <div className="mx-auto max-w-5xl">
            <div className="mb-7">
                <p className="page-eyebrow">Help it find its way home</p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Report an item</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">A few thoughtful details can make all the difference. Share what you know and we&apos;ll help connect the dots.</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <form onSubmit={handleSubmit} className="surface-card p-5 sm:p-8">
                    <div className="mb-7 flex items-start gap-3 border-b border-slate-100 pb-5">
                        <span className="icon-tile"><Icon name="file" size={21} /></span>
                        <div>
                            <h2 className="font-extrabold text-slate-900">Item details</h2>
                            <p className="mt-0.5 text-xs text-slate-500">Fields marked with * are required.</p>
                        </div>
                    </div>

                    <div className="space-y-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-bold text-slate-700">What are you reporting? <span className="text-rose-500">*</span></span>
                                <Input name="title" value={form.title} onChange={handleChange} placeholder="e.g. Blue water bottle" required />
                            </label>
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-bold text-slate-700">Report type <span className="text-rose-500">*</span></span>
                                <span className="relative block">
                                    <Icon name={form.type === 'FOUND' ? 'check-circle' : 'search'} size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-700" />
                                    <select
                                        name="type"
                                        value={form.type}
                                        onChange={handleChange}
                                        className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm font-medium text-slate-800 shadow-sm transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                    >
                                        <option value="LOST">I lost this</option>
                                        <option value="FOUND">I found this</option>
                                    </select>
                                    <Icon name="chevron-down" size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                </span>
                            </label>
                        </div>

                        <label className="block">
                            <span className="mb-1.5 block text-xs font-bold text-slate-700">Description <span className="text-rose-500">*</span></span>
                            <textarea
                                name="description"
                                value={form.description}
                                onChange={handleChange}
                                placeholder="Describe any details that could help identify the item…"
                                rows="4"
                                required
                                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 shadow-sm placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                            />
                        </label>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-bold text-slate-700">Category</span>
                                <span className="relative block"><Icon name="tag" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><Input name="category" value={form.category} onChange={handleChange} placeholder="Accessories, books…" className="pl-10" /></span>
                            </label>
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-bold text-slate-700">Tags</span>
                                <span className="relative block"><Icon name="sparkles" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><Input name="tags" value={form.tags} onChange={handleChange} placeholder="blue, metal, initials…" className="pl-10" /></span>
                            </label>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-bold text-slate-700">Where was it seen? <span className="text-rose-500">*</span></span>
                                <span className="relative block"><Icon name="location" size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><Input name="location" value={form.location} onChange={handleChange} placeholder="Library, north quad…" required className="pl-10" /></span>
                            </label>
                            <label className="block">
                                <span className="mb-1.5 block text-xs font-bold text-slate-700">Main color</span>
                                <Input name="color" value={form.color} onChange={handleChange} placeholder="e.g. Navy blue" />
                            </label>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-xs font-bold text-slate-700">Add a photo <span className="text-rose-500">*</span></label>
                            <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 px-4 py-7 text-center transition hover:border-emerald-400 hover:bg-emerald-50">
                                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm transition group-hover:-translate-y-0.5"><Icon name="image" size={21} /></span>
                                <span className="mt-3 text-sm font-bold text-slate-800">{image?.name || 'Choose a clear item photo'}</span>
                                <span className="mt-1 text-xs text-slate-500">JPG or JPEG · Max 5 MB</span>
                                <input
                                    type="file"
                                    accept=".jpg,.jpeg,image/jpeg,image/jpg"
                                    onChange={(event) => setImage(event.target.files?.[0] || null)}
                                    className="sr-only"
                                />
                            </label>
                        </div>

                        {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"><Icon name="flag" size={17} className="mt-0.5" /><span>{error}</span></div>}

                        <div className="flex flex-col-reverse justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
                            <p className="inline-flex items-center gap-1.5 text-xs text-slate-400"><Icon name="lock" size={14} /> Shared with your campus community</p>
                            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                                <Icon name={loading ? 'clock' : 'send'} size={17} /> {loading ? 'Submitting report…' : 'Submit report'}
                            </Button>
                        </div>
                    </div>
                </form>

                <aside className="space-y-4">
                    <div className="rounded-2xl bg-gradient-to-br from-emerald-950 to-teal-800 p-5 text-white shadow-lg shadow-emerald-950/10">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-200"><Icon name="sparkles" size={21} /></span>
                        <h3 className="mt-4 font-extrabold">Help the right person spot it</h3>
                        <p className="mt-2 text-sm leading-6 text-emerald-100/75">A good photo and specific location make reports easier to recognize and match.</p>
                    </div>
                    <div className="surface-card p-5">
                        <p className="text-xs font-extrabold uppercase tracking-[0.13em] text-slate-400">A quick checklist</p>
                        <ul className="mt-4 space-y-3">
                            {[
                                ['image', 'Add a clear photo'],
                                ['location', 'Pinpoint the location'],
                                ['tag', 'Mention unique details'],
                            ].map(([icon, text]) => (
                                <li key={text} className="flex items-center gap-2.5 text-sm font-medium text-slate-600"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Icon name={icon} size={16} /></span>{text}</li>
                            ))}
                        </ul>
                    </div>
                    <div className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-blue-800">
                        <Icon name="shield" size={19} className="mt-0.5 shrink-0" />
                        <p className="text-xs leading-5 text-blue-800/75"><span className="font-bold text-blue-900">Privacy matters.</span> Keep personal contact information and sensitive details out of your public description.</p>
                    </div>
                </aside>
            </div>
        </div>
    )
}
