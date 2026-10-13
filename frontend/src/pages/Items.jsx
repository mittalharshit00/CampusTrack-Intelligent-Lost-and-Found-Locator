import React, { useEffect, useMemo, useState } from 'react'
import itemService from '../services/itemService'
import Card from '../components/Card'
import { Link } from 'react-router-dom'
import Input from '../components/Input'
import { useAuth } from '../context/AuthContext'

const statusOrder = { OPEN: 0, PENDING: 1, MATCHED: 2, RESOLVED: 3, CLOSED: 4, CLAIMED: 5 }
const pageSize = 10

const typeBadgeClass = (type) => {
    if (String(type || '').toUpperCase() === 'FOUND') {
        return 'bg-emerald-100 text-emerald-700'
    }
    return 'bg-red-100 text-red-700'
}

const getReporterLabel = (item) => {
    const reporter = item?.postedBy || item?.reporter || item?.owner
    const reporterName = item?.reporterName || item?.postedByName || item?.ownerName || reporter?.name || reporter?.username || reporter?.email
    if (!reporterName) return 'Unknown reporter'
    return reporterName
}

export default function Items() {
    const auth = useAuth()
    const [items, setItems] = useState([])
    const [query, setQuery] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [page, setPage] = useState(1)
    const [flaggingIds, setFlaggingIds] = useState({})

    useEffect(() => {
        setLoading(true)
        itemService
            .getItems()
            .then((data) => setItems(Array.isArray(data) ? data : []))
            .catch((err) => setError(String(err)))
            .finally(() => setLoading(false))
    }, [])

    const sortedItems = useMemo(
        () =>
            [...items].sort((a, b) => {
                const statusA = statusOrder[String(a.status || 'OPEN').toUpperCase()] ?? 99
                const statusB = statusOrder[String(b.status || 'OPEN').toUpperCase()] ?? 99
                if (statusA !== statusB) return statusA - statusB
                return new Date(b.dateReported || b.createdAt || 0) - new Date(a.dateReported || a.createdAt || 0)
            }),
        [items]
    )

    const filtered = sortedItems.filter((it) => {
        const searchText = `${it.title || ''} ${it.description || ''} ${it.location || ''}`.toLowerCase()
        return searchText.includes(query.toLowerCase())
    })

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
    const safePage = Math.min(page, totalPages)
    const visibleItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

    useEffect(() => {
        setPage(1)
    }, [query])

    const handleFlagItem = async (event, itemId) => {
        event.preventDefault()
        event.stopPropagation()
        if (!itemId) return

        setFlaggingIds((current) => ({ ...current, [itemId]: true }))
        try {
            await itemService.flagItem(itemId)
            const refreshed = await itemService.getItems()
            setItems(Array.isArray(refreshed) ? refreshed : [])
        } catch (err) {
            console.error('Unable to flag item', err)
        } finally {
            setFlaggingIds((current) => ({ ...current, [itemId]: false }))
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold">Available Items</h2>
                <div className="w-64">
                    <Input placeholder="Search items" value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
            </div>

            {error && <div className="text-red-600">Error loading items: {error}</div>}

            {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="animate-pulse bg-white rounded-lg h-40" />
                    ))}
                </div>
            ) : items.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">No item reported yet.</div>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {visibleItems.map((it) => (
                            <Link to={`/items/${it.id}`} key={it.id}>
                                <Card
                                    title={it.title || 'Untitled item'}
                                    img={it.imageUrl || it.image || ''}
                                    className="hover:shadow-lg transition"
                                >
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                        <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${typeBadgeClass(it.type)}`}>
                                            {String(it.type || 'LOST').toUpperCase() === 'FOUND' ? 'Found' : 'Lost'}
                                        </span>
                                        <span className="text-[11px] font-medium text-gray-500">{it.status || 'OPEN'}</span>
                                    </div>
                                    <p className="text-sm text-gray-600">{it.description || 'No description provided.'}</p>
                                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-gray-500">
                                        <span>{it.location || 'Unspecified location'}</span>
                                        <button
                                            type="button"
                                            onClick={(event) => handleFlagItem(event, it.id)}
                                            disabled={Boolean(flaggingIds[it.id]) || Boolean(it.flagged)}
                                            className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {Boolean(it.flagged) ? 'Flagged' : (flaggingIds[it.id] ? 'Flagging...' : 'Flag')}
                                        </button>
                                    </div>
                                    <div className="mt-2 text-[11px] text-slate-500">
                                        Reported by: <span className="font-medium text-slate-700">{getReporterLabel(it)}</span>
                                    </div>
                                </Card>
                            </Link>
                        ))}
                    </div>

                    {filtered.length > pageSize && (
                        <div className="flex items-center justify-center gap-3 pt-4">
                            <button
                                type="button"
                                onClick={() => setPage((current) => Math.max(1, current - 1))}
                                disabled={safePage === 1}
                                className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
                            >
                                Previous
                            </button>
                            <span className="text-sm text-slate-600">Page {safePage} of {totalPages}</span>
                            <button
                                type="button"
                                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                                disabled={safePage === totalPages}
                                className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
