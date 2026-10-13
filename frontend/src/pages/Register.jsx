import React, { useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Button from '../components/Button'
import { useAuth } from '../context/AuthContext'
import { getKeycloakAuthUrl } from '../utils/keycloak'

export default function Register() {
    const auth = useAuth()

    if (auth.user || auth.token) {
        return <Navigate to="/" replace />
    }

    useEffect(() => {
        const timer = window.setTimeout(() => {
            window.location.href = getKeycloakAuthUrl('register')
        }, 250)

        return () => window.clearTimeout(timer)
    }, [])

    return (
        <div className="max-w-xl mx-auto rounded-xl border border-slate-200 bg-white p-6 shadow-sm text-center">
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-800">Create account</h2>
                <p className="mt-2 text-sm text-slate-600">This app uses Keycloak&apos;s default registration flow for new campus accounts.</p>
            </div>

            <Button onClick={() => { window.location.href = getKeycloakAuthUrl('register') }}>
                Continue to Keycloak Register
            </Button>

            <div className="mt-6 text-sm text-slate-600">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">Login</Link>
            </div>
        </div>
    )
}
