import React from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'

export default function Footer() {
    return (
        <footer className="mt-14 border-t border-slate-200 bg-white">
            <div className="mx-auto grid max-w-7xl gap-8 px-4 py-9 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr] lg:px-8">
                <div>
                    <Link to="/" className="mb-3 inline-flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white"><Icon name="compass" size={19} /></span>
                        <span className="text-lg font-extrabold tracking-tight text-slate-900">Campus<span className="text-emerald-700">Track</span></span>
                    </Link>
                    <p className="max-w-sm text-sm leading-6 text-slate-500">A better way to reconnect campus communities with the things they thought they had lost.</p>
                </div>
                <div>
                    <h4 className="mb-3 text-xs font-extrabold uppercase tracking-[0.15em] text-slate-400">Explore</h4>
                    <ul className="space-y-2.5 text-sm font-medium text-slate-600">
                        <li><Link className="transition hover:text-emerald-700" to="/">Dashboard</Link></li>
                        <li><Link className="transition hover:text-emerald-700" to="/items">Browse items</Link></li>
                        <li><Link className="transition hover:text-emerald-700" to="/items/new">Report an item</Link></li>
                    </ul>
                </div>
                <div>
                    <h4 className="mb-3 text-xs font-extrabold uppercase tracking-[0.15em] text-slate-400">Need a hand?</h4>
                    <a href="mailto:admin@campuslfp.example" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-emerald-700">
                        <Icon name="mail" size={17} /> admin@campuslfp.example
                    </a>
                    <p className="mt-3 flex items-center gap-2 text-xs text-slate-400"><Icon name="shield" size={14} /> Safe, campus-first community</p>
                </div>
            </div>
            <div className="border-t border-slate-100">
                <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                    <span>© {new Date().getFullYear()} CampusTrack. Made to bring things back.</span>
                    <span className="inline-flex items-center gap-1.5"><Icon name="heart" size={13} className="text-emerald-600" /> Community powered</span>
                </div>
            </div>
        </footer>
    )
}
