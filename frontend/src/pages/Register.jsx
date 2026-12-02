import React, { useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Button from '../components/Button'
import Icon from '../components/Icon'
import { useAuth } from '../context/AuthContext'
import { clearKeycloakCookies, startFreshKeycloakFlow } from '../utils/keycloak'

export default function Register() {
    const auth = useAuth()

    useEffect(() => {
        clearKeycloakCookies()
    }, [])

    if (auth.user || auth.token) {
        return <Navigate to="/" replace />
    }

    return (
        <div className="auth-shell -mx-4 -my-8 flex min-h-[calc(100vh-15rem)] items-center justify-center px-4 py-12 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <div className="grid w-full max-w-4xl overflow-hidden rounded-[1.75rem] border border-white/80 bg-white shadow-2xl shadow-slate-900/10 md:grid-cols-[0.95fr_1.05fr]">
                <div className="relative hidden min-h-[28rem] flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-950 via-indigo-900 to-violet-800 p-9 text-white md:flex">
                    <div className="hero-grid absolute inset-0 opacity-70" />
                    <div className="absolute -bottom-16 -right-16 h-64 w-64 rounded-full border border-white/10 bg-white/5" />
                    <div className="relative z-10 inline-flex items-center gap-2 text-sm font-bold"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><Icon name="compass" size={20} /></span>CampusTrack</div>
                    <div className="relative z-10">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-300/15 text-blue-200"><Icon name="users" size={27} /></div>
                        <h1 className="text-3xl font-extrabold leading-tight">Good things happen when we look out for each other.</h1>
                        <p className="mt-4 text-sm leading-6 text-blue-100/75">Join your campus community and help lost belongings find their way back.</p>
                    </div>
                    <div className="relative z-10 flex items-center gap-2 text-xs font-medium text-blue-100/70"><Icon name="shield" size={16} /> Verified community members</div>
                </div>

                <div className="flex flex-col justify-center p-6 sm:p-10">
                    <div className="mx-auto w-full max-w-sm">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Icon name="users" size={22} /></span>
                        <p className="page-eyebrow mt-6 text-blue-700">Find your people</p>
                        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Join your campus</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">Create your account with secure campus authentication. It only takes a moment.</p>

                        <div className="mt-6 space-y-3">
                            {[
                                ['search', 'Browse lost and found reports'],
                                ['message', 'Connect with item owners'],
                                ['shield', 'Keep your campus community safe'],
                            ].map(([icon, text]) => <div key={text} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-600"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-emerald-700 shadow-sm"><Icon name={icon} size={16} /></span>{text}</div>)}
                        </div>

                        <Button onClick={() => {
                            clearKeycloakCookies()
                            startFreshKeycloakFlow('register')
                        }} className="mt-7 w-full py-3">
                            <Icon name="plus" size={18} /> Continue to secure registration <Icon name="arrow-right" size={16} />
                        </Button>

                        <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="font-bold text-emerald-700 hover:text-emerald-800">Sign in</Link></p>
                    </div>
                </div>
            </div>
        </div>
    )
}
