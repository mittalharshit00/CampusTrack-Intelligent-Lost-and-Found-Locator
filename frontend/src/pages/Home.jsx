import React, { useEffect, useMemo, useState } from 'react'
import Card from '../components/Card'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import itemService from '../services/itemService'

const statusOrder = { OPEN: 0, PENDING: 1, MATCHED: 2, CLOSED: 3, RESOLVED: 4, CLAIMED: 5 }
const typeBadgeClass = (type) => {
    if (String(type || '').toUpperCase() === 'FOUND') {
        return 'bg-emerald-100 text-emerald-700'
    }
    return 'bg-red-100 text-red-700'
}

export default function Home() {
    const auth = useAuth()
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        itemService
            .getItems()
            .then((data) => setItems(Array.isArray(data) ? data : []))
            .catch(() => setItems([]))
            .finally(() => setLoading(false))
    }, [])

    const stats = useMemo(() => {
        const open = items.filter((item) => ['OPEN', 'PENDING'].includes(String(item.status || 'OPEN').toUpperCase())).length
        const recovered = items.filter((item) => ['RESOLVED', 'CLAIMED', 'MATCHED', 'CLOSED'].includes(String(item.status || 'OPEN').toUpperCase())).length
        const flagged = items.filter((item) => Boolean(item.flagged)).length
        return { total: items.length, open, recovered, flagged }
    }, [items])

    const recentItems = [...items]
        .sort((a, b) => (statusOrder[String(a.status || 'OPEN').toUpperCase()] ?? 99) - (statusOrder[String(b.status || 'OPEN').toUpperCase()] ?? 99))
        .slice(0, 5)
    const isAuthenticated = Boolean(auth?.isAuthenticated || auth?.user || auth?.token)

    return (
        <div className="space-y-10">
            <section className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg p-10">
                <div className="container mx-auto grid md:grid-cols-2 gap-8 items-center">
                    <div>
                        <h1 className="text-3xl md:text-4xl font-bold mb-4">Find lost items or report found ones on campus</h1>
                        <p className="mb-6 text-blue-100">A simple, secure portal to list, search and manage lost & found items across campus locations.</p>
                        <div className="flex gap-3 flex-wrap">
                            <Link to="/items" className="bg-white text-blue-700 px-4 py-2 rounded-md font-semibold">Browse Items</Link>
                            {isAuthenticated ? (
                                <button
                                    onClick={() => auth.logout()}
                                    className="bg-transparent border border-white text-white px-4 py-2 rounded-md"
                                >
                                    Logout
                                </button>
                            ) : (
                                <>
                                    <Link to="/login" className="bg-transparent border border-white text-white px-4 py-2 rounded-md">Login</Link>
                                    <Link to="/register" className="bg-transparent border border-white text-white px-4 py-2 rounded-md">Register</Link>
                                </>
                            )}
                        </div>
                    </div>
                    <div className="hidden md:block">
                        <img src="/favicon.svg" alt="illustration" className="w-64 h-64 mx-auto opacity-90" />
                    </div>
                </div>
            </section>

            <section className="grid md:grid-cols-4 gap-4">
                <Card title="Reported Items"><p className="text-3xl font-bold text-slate-900">{stats.total}</p></Card>
                <Card title="Open Cases"><p className="text-3xl font-bold text-slate-900">{stats.open}</p></Card>
                <Card title="Recovered / Claimed"><p className="text-3xl font-bold text-slate-900">{stats.recovered}</p></Card>
                <Card title="Flagged"><p className="text-3xl font-bold text-slate-900">{stats.flagged}</p></Card>
            </section>

            <section className="grid md:grid-cols-3 gap-6">
                <Card title="Quick Search">
                    <p className="text-sm text-gray-600">Search by name, location, or category to quickly find matching items.</p>
                </Card>
                <Card title="Secure Reporting">
                    <p className="text-sm text-gray-600">Submit verified reports and track status as items are claimed or returned.</p>
                </Card>
                {auth.isAdmin && (
                    <Card title="Admin Tools">
                        <p className="text-sm text-gray-600">Easy-to-use dashboard for campus administrators to manage inventories.</p>
                    </Card>
                )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-slate-800">Recently reported items</h2>
                    <Link to="/items" className="text-sm text-blue-600 hover:text-blue-700">View all</Link>
                </div>

                {loading ? (
                    <div className="text-sm text-slate-500">Loading reported items...</div>
                ) : recentItems.length === 0 ? (
                    <div className="text-sm text-slate-500">No items reported yet.</div>
                ) : (
                    <div className="space-y-3">
                        {recentItems.map((item) => (
                            <Link key={item.id} to={`/items/${item.id}`} className="block rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                                <div className="flex items-start gap-4">
                                    {item.imageUrl || item.image ? (
                                        <img
                                            src={item.imageUrl || item.image}
                                            alt={item.title || 'Item'}
                                            className="h-16 w-16 rounded-md object-cover border border-slate-200"
                                        />
                                    ) : null}
                                    <div className="flex-1 flex items-center justify-between gap-4">
                                        <div>
                                            <div className="font-medium text-slate-800">{item.title || 'Untitled item'}</div>
                                            <div className="text-sm text-slate-500">{item.location || 'Location not specified'}</div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${typeBadgeClass(item.type)}`}>
                                                {String(item.type || 'LOST').toUpperCase() === 'FOUND' ? 'Found' : 'Lost'}
                                            </span>
                                            <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700">{item.status || 'OPEN'}</span>
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>
        </div>
    )
}
