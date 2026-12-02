import React from 'react'

export default function Button({ variant = 'primary', className = '', ...props }) {
    const base = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition duration-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'
    const variants = {
        primary: 'bg-emerald-700 text-white shadow-sm shadow-emerald-900/10 hover:-translate-y-0.5 hover:bg-emerald-800',
        secondary: 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
        outline: 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:bg-emerald-50'
    }
    return <button className={`${base} ${variants[variant]} ${className}`} {...props} />
}
