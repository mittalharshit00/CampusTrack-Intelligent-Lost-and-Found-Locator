import React from 'react'

export default function Input({ className = '', ...props }) {
    return (
        <input
            {...props}
            className={`h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 shadow-sm shadow-slate-900/[0.02] placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 ${className}`}
        />
    )
}
