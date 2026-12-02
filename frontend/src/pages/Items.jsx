import React, { useEffect, useMemo, useState } from 'react'
import itemService from '../services/itemService'
import Card from '../components/Card'
import { Link } from 'react-router-dom'
import Input from '../components/Input'
import Icon from '../components/Icon'

const statusOrder = { OPEN: 0, PENDING: 1, MATCHED: 2, RESOLVED: 3, CLOSED: 4, CLAIMED: 5 }
const pageSize = 10

const typeBadgeClass = (type) => String(type || '').toUpperCase() === 'FOUND'
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/10'
    : 'bg-rose-50 text-rose-700 ring-rose-600/10'

const getReporterLabel = (item) => {
    const reporter = item?.postedBy || item?.reporter || item?.owner
    const reporterName = item?.reporterName || item?.postedByName || item?.ownerName || reporter?.name || reporter?.username || reporter?.email
    if (!reporterName) return 'Unknown reporter'
    return reporterName
}

export default function Items() {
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
        <div className="space-y-7">
            <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                    <p className="page-eyebrow">Campus lost &amp; found</p>
                    <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Explore items</h1>
                    <p className="mt-2 text-sm text-slate-500">A familiar face, a favorite thing — let&apos;s find what belongs to you.</p>
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                    <label className="relative min-w-0 flex-1 sm:w-72">
                        <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input aria-label="Search items" placeholder="Search name or location" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
                    </label>
                    <Link to="/items/new" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 sm:px-4">
                        <Icon name="plus" size={18} /><span className="hidden sm:inline">Report item</span><span className="sm:hidden">Report</span>
                    </Link>
                </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm shadow-slate-900/[0.02]">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <Icon name="filter" size={17} className="text-emerald-700" />
                    {loading ? 'Loading campus reports…' : `${filtered.length} ${filtered.length === 1 ? 'report' : 'reports'} to explore`}
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400"><Icon name="sparkles" size={15} /> Newest finds, first</span>
            </div>

            {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"><Icon name="flag" size={17} /> Error loading items: {error}</div>}

            {loading ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="surface-card h-72 animate-pulse bg-white p-3"><div className="h-40 rounded-xl bg-slate-100" /><div className="mt-4 h-4 w-2/3 rounded bg-slate-100" /><div className="mt-3 h-3 w-full rounded bg-slate-100" /></div>
                    ))}
                </div>
            ) : items.length === 0 ? (
                <div className="surface-card px-6 py-16 text-center">
                    <span className="icon-tile mx-auto h-14 w-14 rounded-2xl"><Icon name="box" size={25} /></span>
                    <h2 className="mt-4 text-lg font-extrabold text-slate-900">No reports yet</h2>
                    <p className="mt-1 text-sm text-slate-500">Help someone find their belongings by sharing the first report.</p>
                    <Link to="/items/new" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"><Icon name="plus" size={17} /> Report an item</Link>
                </div>
            ) : filtered.length === 0 ? (
                <div className="surface-card px-6 py-16 text-center">
                    <span className="icon-tile mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-600"><Icon name="search" size={25} /></span>
                    <h2 className="mt-4 text-lg font-extrabold text-slate-900">No matches found</h2>
                    <p className="mt-1 text-sm text-slate-500">Try another name, category, or location.</p>
                    <button type="button" onClick={() => setQuery('')} className="quiet-link mt-4 text-sm">Clear search</button>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {visibleItems.map((it) => (
                            <Link to={`/items/${it.id}`} key={it.id} className="group">
                                <Card
                                    title={it.title || 'Untitled item'}
                                    img={it.imageUrl || it.image || ''}
                                    className="h-full hover:-translate-y-1 hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-950/[0.06]"
                                >
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ring-1 ring-inset ${typeBadgeClass(it.type)}`}>
                                            <Icon name={String(it.type || '').toUpperCase() === 'FOUND' ? 'check-circle' : 'search'} size={13} />
                                            {String(it.type || 'LOST').toUpperCase() === 'FOUND' ? 'Found' : 'Lost'}
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400"><Icon name="clock" size={13} />{it.status || 'OPEN'}</span>
                                    </div>
                                    <p className="line-clamp-2 text-[13px] leading-5 text-slate-500">{it.description || 'No description provided.'}</p>
                                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium"><Icon name="location" size={15} className="shrink-0 text-emerald-700" />{it.location || 'Unspecified location'}</span>
                                        <button
                                            type="button"
                                            onClick={(event) => handleFlagItem(event, it.id)}
                                            disabled={Boolean(flaggingIds[it.id]) || Boolean(it.flagged)}
                                            aria-label={Boolean(it.flagged) ? 'Item is flagged' : 'Flag item for review'}
                                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <Icon name="flag" size={13} />{Boolean(it.flagged) ? 'Flagged' : (flaggingIds[it.id] ? 'Saving' : 'Flag')}
                                        </button>
                                    </div>
                                    <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Icon name="users" size={13} /></span>
                                        <span className="truncate">Shared by <span className="font-semibold text-slate-600">{getReporterLabel(it)}</span></span>
                                        <Icon name="arrow-right" size={15} className="ml-auto text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-700" />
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
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
                            >
                                <Icon name="chevron-left" size={16} /> Previous
                            </button>
                            <span className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-500">Page {safePage} of {totalPages}</span>
                            <button
                                type="button"
                                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                                disabled={safePage === totalPages}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
                            >
                                Next <Icon name="chevron-right" size={16} />
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
