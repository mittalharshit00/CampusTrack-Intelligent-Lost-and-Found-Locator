import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Icon from '../components/Icon'
import itemService from '../services/itemService'

const statusOrder = { OPEN: 0, PENDING: 1, MATCHED: 2, CLOSED: 3, RESOLVED: 4, CLAIMED: 5 }

const statCards = [
    { key: 'total', label: 'Items reported', hint: 'Campus community', icon: 'box', color: 'bg-blue-50 text-blue-700', accent: 'bg-blue-100' },
    { key: 'open', label: 'Still looking', hint: 'Open reports', icon: 'search', color: 'bg-amber-50 text-amber-700', accent: 'bg-amber-100' },
    { key: 'recovered', label: 'Reunited', hint: 'Resolved matches', icon: 'package-check', color: 'bg-emerald-50 text-emerald-700', accent: 'bg-emerald-100' },
    { key: 'flagged', label: 'Needs review', hint: 'Community flagged', icon: 'flag', color: 'bg-rose-50 text-rose-700', accent: 'bg-rose-100' },
]

const getTypeStyle = (type) => String(type || '').toUpperCase() === 'FOUND'
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/10'
    : 'bg-rose-50 text-rose-700 ring-rose-600/10'

export default function Home() {
    const auth = useAuth()
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        itemService
            .getItems()
            .then((data) => setItems(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Unable to load dashboard items', error))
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
    const firstName = auth?.user?.name?.split(' ')[0] || auth?.user?.username?.split(' ')[0] || 'there'

    return (
        <div className="space-y-8">
            <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 px-6 py-9 text-white shadow-xl shadow-emerald-950/10 sm:px-10 sm:py-12 lg:px-14">
                <div className="hero-grid pointer-events-none absolute inset-0 opacity-40" />
                <div className="pointer-events-none absolute -right-20 -top-28 -z-10 h-96 w-96 rounded-full border border-white/10 bg-emerald-300/10" />
                <div className="pointer-events-none absolute -right-2 top-12 -z-10 h-52 w-52 rounded-full border border-white/10" />
                <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.25fr_0.75fr]">
                    <div className="relative z-10 max-w-2xl">
                        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-100 backdrop-blur">
                            <Icon name="sparkles" size={15} /> A little help goes a long way
                        </div>
                        <p className="mb-3 text-sm font-semibold tracking-wide text-emerald-200">Welcome back, {firstName}</p>
                        <h1 className="max-w-xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[3.2rem]">
                            Lost something? Let&apos;s bring it <span className="text-emerald-300">back to you.</span>
                        </h1>
                        <p className="mt-4 max-w-xl text-sm font-medium leading-7 text-white/95 sm:text-base">
                            Browse recent finds, share what you&apos;re missing, and help your campus community get things back where they belong.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link to="/items" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-emerald-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-50">
                                <Icon name="search" size={18} /> Browse items <Icon name="arrow-right" size={16} />
                            </Link>
                            {isAuthenticated ? (
                                <Link to="/items/new" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15">
                                    <Icon name="plus" size={18} /> Report an item
                                </Link>
                            ) : (
                                <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15">
                                    <Icon name="key" size={17} /> Sign in
                                </Link>
                            )}
                        </div>
                    </div>
                    <div className="hidden justify-self-center lg:block">
                        <div className="relative flex h-60 w-60 items-center justify-center rounded-full border border-white/15 bg-white/[0.06]">
                            <div className="absolute inset-5 rounded-full border border-dashed border-emerald-200/30" />
                            <div className="absolute inset-10 rounded-full bg-emerald-300/10 blur-xl" />
                            <div className="relative flex h-28 w-28 items-center justify-center rounded-[2rem] bg-gradient-to-br from-emerald-300 to-teal-400 text-emerald-950 shadow-2xl shadow-black/20">
                                <Icon name="compass" size={58} strokeWidth={1.4} />
                            </div>
                            <span className="absolute right-4 top-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-xl"><Icon name="key" size={21} /></span>
                            <span className="absolute bottom-8 left-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-300 text-amber-950 shadow-xl"><Icon name="sparkles" size={21} /></span>
                        </div>
                    </div>
                </div>
            </section>

            <section aria-label="Campus lost and found statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((stat) => (
                    <div key={stat.key} className="surface-card flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${stat.accent} ${stat.color.split(' ').at(-1)}`}>
                            <Icon name={stat.icon} size={22} />
                        </span>
                        <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-500">{stat.label}</p>
                            <div className="mt-0.5 flex items-baseline gap-2">
                                <span className="text-2xl font-extrabold tracking-tight text-slate-900">{loading ? '—' : stats[stat.key]}</span>
                                <span className="truncate text-[11px] font-medium text-slate-400">{stat.hint}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </section>

            <section className="grid gap-6 lg:grid-cols-[1fr_19rem]">
                <div className="surface-card overflow-hidden">
                    <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
                        <div>
                            <p className="page-eyebrow">Fresh from campus</p>
                            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">Recently reported</h2>
                        </div>
                        <Link to="/items" className="quiet-link inline-flex items-center gap-1.5 text-sm">View all <Icon name="arrow-right" size={16} /></Link>
                    </div>

                    {loading ? (
                        <div className="space-y-3 p-5 sm:p-6">
                            {[1, 2, 3].map((row) => <div key={row} className="h-[4.5rem] animate-pulse rounded-xl bg-slate-100" />)}
                        </div>
                    ) : recentItems.length === 0 ? (
                        <div className="px-6 py-14 text-center">
                            <span className="icon-tile mx-auto h-14 w-14 rounded-2xl"><Icon name="box" size={25} /></span>
                            <p className="mt-4 font-bold text-slate-800">Nothing reported just yet</p>
                            <p className="mt-1 text-sm text-slate-500">Be the first to help someone find what they lost.</p>
                            <Link to="/items/new" className="quiet-link mt-4 inline-flex items-center gap-2 text-sm"><Icon name="plus" size={16} /> Create a report</Link>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 px-5 sm:px-6">
                            {recentItems.map((item) => (
                                <Link key={item.id} to={`/items/${item.id}`} className="group flex items-center gap-3 py-4 transition sm:gap-4">
                                    {item.imageUrl || item.image ? (
                                        <img src={item.imageUrl || item.image} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-100 object-cover" />
                                    ) : (
                                        <span className="item-card-image flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-emerald-700"><Icon name="image" size={21} /></span>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate font-bold text-slate-800 transition group-hover:text-emerald-800">{item.title || 'Untitled item'}</div>
                                        <div className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500"><Icon name="location" size={14} /> {item.location || 'Location not specified'}</div>
                                    </div>
                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ring-1 ring-inset ${getTypeStyle(item.type)}`}>
                                        {String(item.type || 'LOST').toUpperCase() === 'FOUND' ? 'Found' : 'Lost'}
                                    </span>
                                    <Icon name="chevron-right" size={17} className="hidden text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-600 sm:block" />
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                <aside className="space-y-4">
                    <div className="surface-card p-5">
                        <span className="icon-tile"><Icon name="sparkles" size={21} /></span>
                        <h3 className="mt-4 text-base font-extrabold text-slate-900">Small details matter</h3>
                        <p className="mt-2 text-sm leading-6 text-slate-500">Add the location, color, and a clear photo to make a report easier to match.</p>
                        <Link to="/items/new" className="quiet-link mt-4 inline-flex items-center gap-2 text-sm">Create a detailed report <Icon name="arrow-right" size={16} /></Link>
                    </div>
                    <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-5">
                        <div className="flex items-center gap-2 text-blue-800"><Icon name="shield" size={19} /><span className="text-sm font-extrabold">Community first</span></div>
                        <p className="mt-2 text-sm leading-6 text-blue-800/70">Your campus community can help reconnect found items with their owners.</p>
                    </div>
                </aside>
            </section>
        </div>
    )
}
