import React, { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import authService from '../services/authService'
import { exchangeCodeForToken, extractUserFromToken } from '../utils/keycloak'

export default function AuthCallback() {
    const location = useLocation()
    const navigate = useNavigate()
    const { setSession } = useAuth()
    const [message, setMessage] = useState('Completing sign-in...')
    const processedCodeRef = useRef(null)

    const redirectToLoginWithMessage = (loginMessage, accessToken, tokenUser, blocked = false, approved = true, idToken = null, refreshToken = null) => {
        try {
            sessionStorage.setItem('campuslfp_login_notice', loginMessage)
        } catch (error) {
            // Ignore storage limits.
        }

        if (accessToken && tokenUser) {
            setSession(accessToken, {
                ...tokenUser,
                approved: Boolean(approved),
                blocked: Boolean(blocked),
                email: tokenUser.email || '',
                name: tokenUser.name || tokenUser.username || 'Campus User'
            }, idToken, refreshToken)
        }

        navigate('/login', {
            replace: true,
            state: { loginMessage }
        })
    }

    useEffect(() => {
        const params = new URLSearchParams(location.search)
        const code = params.get('code')

        if (!code) {
            try {
                sessionStorage.removeItem('campuslfp_login_notice')
                localStorage.removeItem('campuslfp_logout_requested')
            } catch (error) {
                // Ignore storage restrictions.
            }

            setMessage('No authorization code received. Redirecting back to login...')
            const timeoutId = window.setTimeout(() => navigate('/login', { replace: true }), 1200)
            return () => window.clearTimeout(timeoutId)
        }

        if (processedCodeRef.current === code) {
            return undefined
        }

        processedCodeRef.current = code

        let isMounted = true

        exchangeCodeForToken(code)
            .then(async (tokenResponse) => {
                if (!isMounted) return
                const accessToken = tokenResponse?.access_token
                const idToken = tokenResponse?.id_token || null
                const refreshToken = tokenResponse?.refresh_token || null
                if (!accessToken) {
                    throw new Error('No access token returned by Keycloak.')
                }

                const tokenUser = extractUserFromToken(accessToken)
                const authSession = {
                    token: accessToken,
                    access_token: accessToken,
                    id_token: idToken,
                    refresh_token: refreshToken,
                    user: {
                        email: tokenUser.email || '',
                        name: tokenUser.name || tokenUser.username || 'Campus User',
                        role: tokenUser.role || 'ROLE_STUDENT'
                    }
                }
                try {
                    localStorage.setItem('auth', JSON.stringify(authSession))
                } catch (error) {
                    console.warn('Unable to persist auth session before sync', error)
                }

                let syncedProfile = null
                if (tokenUser?.email) {
                    try {
                        syncedProfile = await authService.syncUser({
                            email: tokenUser.email,
                            name: tokenUser.name || tokenUser.username,
                            role: tokenUser.role || 'ROLE_STUDENT'
                        }, accessToken)
                    } catch (syncError) {
                        const errorMessage = typeof syncError?.response?.data === 'string'
                            ? syncError.response.data
                            : syncError?.response?.data?.message || syncError?.response?.data?.error || syncError?.message || ''
                        const normalized = String(errorMessage).toLowerCase()

                        if (normalized.includes('blocked')) {
                            const loginMessage = 'This account has been blocked by an administrator.'
                            setMessage(loginMessage)
                            const timeoutId = window.setTimeout(() => redirectToLoginWithMessage(loginMessage, accessToken, tokenUser, true, false, idToken, refreshToken), 1800)
                            return () => window.clearTimeout(timeoutId)
                        }

                        if (normalized.includes('pending')) {
                            const loginMessage = 'Your account is still pending admin approval.'
                            setMessage(loginMessage)
                            const timeoutId = window.setTimeout(() => redirectToLoginWithMessage(loginMessage, accessToken, tokenUser, false, false, idToken, refreshToken), 1800)
                            return () => window.clearTimeout(timeoutId)
                        }

                        console.warn('Failed to sync local user profile', syncError)
                        localStorage.removeItem('auth')
                        setMessage('Sign-in failed. Please try again.')
                        const timeoutId = window.setTimeout(() => navigate('/login', { replace: true }), 1800)
                        return () => window.clearTimeout(timeoutId)
                    }
                }

                if (syncedProfile?.blocked) {
                    const loginMessage = 'This account has been blocked by an administrator.'
                    setMessage(loginMessage)
                    const timeoutId = window.setTimeout(() => redirectToLoginWithMessage(loginMessage, accessToken, tokenUser, true, false, idToken, refreshToken), 1800)
                    return () => window.clearTimeout(timeoutId)
                }

                if (syncedProfile && syncedProfile.approved === false) {
                    const loginMessage = 'Your account is still pending admin approval.'
                    setMessage(loginMessage)
                    const timeoutId = window.setTimeout(() => redirectToLoginWithMessage(loginMessage, accessToken, tokenUser, false, false, idToken, refreshToken), 1800)
                    return () => window.clearTimeout(timeoutId)
                }

                setSession(accessToken, { ...tokenUser, approved: syncedProfile?.approved ?? true, blocked: syncedProfile?.blocked ?? false }, idToken, refreshToken)
                navigate('/', { replace: true })
            })
            .catch((error) => {
                if (!isMounted) return
                console.error('Unable to complete Keycloak sign-in', error)
                setMessage('Sign-in failed. Please try again.')
                const timeoutId = window.setTimeout(() => navigate('/login', { replace: true }), 1800)
                return () => window.clearTimeout(timeoutId)
            })

        return () => {
            isMounted = false
        }
    }, [location.search, navigate, setSession])

    return (
        <div className="flex min-h-[40vh] items-center justify-center">
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-center shadow-sm">
                <p className="text-lg font-semibold text-slate-800">Campus LFP</p>
                <p className="mt-2 text-sm text-slate-600">{message}</p>
            </div>
        </div>
    )
}
