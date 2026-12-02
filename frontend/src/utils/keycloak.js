const KEYCLOAK_BASE_URL = 'http://localhost:9090'
const REALM = 'campuslfp'
const CLIENT_ID = 'campuslfp-client'

export const getKeycloakRedirectUri = () => `${window.location.origin}/auth/callback`

export const getKeycloakAuthUrl = (action = 'login') => {
    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: getKeycloakRedirectUri(),
        response_type: 'code',
        scope: 'openid',
    })

    if (action === 'register') {
        params.set('kc_action', 'register')
    }

    return `${KEYCLOAK_BASE_URL}/realms/${REALM}/protocol/openid-connect/auth?${params.toString()}`
}

export const getKeycloakLogoutUrl = (idToken = null) => {
    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        post_logout_redirect_uri: `${window.location.origin}/login?signedOut=1`,
    })

    if (idToken && typeof idToken === 'string' && idToken.includes('.')) {
        params.set('id_token_hint', idToken)
    }

    return `${KEYCLOAK_BASE_URL}/realms/${REALM}/protocol/openid-connect/logout?${params.toString()}`
}

export const clearKeycloakCookies = () => {
    try {
        const cookieNames = [
            'KC_RESTART',
            'KEYCLOAK_IDENTITY',
            'KEYCLOAK_IDENTITY_LEGACY',
            'KEYCLOAK_SESSION',
            'KEYCLOAK_SESSION_LEGACY',
            'KEYCLOAK_REMEMBER_ME',
            'AUTH_SESSION_ID',
            'AUTH_SESSION_ID_LEGACY',
            'KEYCLOAK_LOCALE'
        ]

        const hosts = [window.location.hostname, `.${window.location.hostname}`]
        const uniqueHosts = [...new Set(hosts.filter(Boolean))]

        document.cookie.split(';').forEach((cookie) => {
            const rawName = cookie.split('=')[0]?.trim()
            if (!rawName) return
            if (!cookieNames.some((name) => rawName.includes(name) || rawName.startsWith(name))) {
                return
            }

            uniqueHosts.forEach((host) => {
                document.cookie = `${rawName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${host}; SameSite=Lax`
            })
            document.cookie = `${rawName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`
        })
    } catch (error) {
        // Ignore cookie cleanup failures in restricted browser contexts.
    }
}

export const decodeJwtPayload = (token) => {
    if (!token || typeof token !== 'string') return {}

    const payloadPart = token.split('.')[1]
    if (!payloadPart) return {}

    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')

    try {
        return JSON.parse(atob(padded))
    } catch (error) {
        console.warn('Unable to decode JWT payload', error)
        return {}
    }
}

export const startFreshKeycloakFlow = (action = 'login') => {
    clearKeycloakCookies()
    window.location.assign(getKeycloakAuthUrl(action))
}

export const extractUserFromToken = (token) => {
    const payload = decodeJwtPayload(token)
    const realmRoles = Array.isArray(payload?.realm_access?.roles) ? payload.realm_access.roles : []
    const clientRoles = Array.isArray(payload?.resource_access?.[CLIENT_ID]?.roles)
        ? payload.resource_access[CLIENT_ID].roles
        : []
    const roles = [...new Set([...realmRoles, ...clientRoles])]
    const firstRole = roles.find((role) => String(role).length > 0) || 'user'
    const rawRole = String(firstRole).toUpperCase()
    const normalizedRole = rawRole === 'ROLE_USER' || rawRole === 'USER' || rawRole === 'STUDENT'
        ? 'ROLE_STUDENT'
        : rawRole.startsWith('ROLE_') ? rawRole : `ROLE_${rawRole}`

    return {
        username: payload.preferred_username || payload.name || payload.email || 'Campus User',
        name: payload.name || payload.preferred_username || 'Campus User',
        email: payload.email || '',
        role: normalizedRole,
        isAdmin: normalizedRole.toUpperCase().includes('ADMIN'),
    }
}

export const exchangeCodeForToken = async (code) => {
    const response = await fetch(`${KEYCLOAK_BASE_URL}/realms/${REALM}/protocol/openid-connect/token`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: CLIENT_ID,
            code,
            redirect_uri: getKeycloakRedirectUri(),
        }),
    })

    if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'Unable to exchange Keycloak authorization code')
    }

    return response.json()
}

export const refreshKeycloakToken = async (refreshToken) => {
    const response = await fetch(`${KEYCLOAK_BASE_URL}/realms/${REALM}/protocol/openid-connect/token`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            client_id: CLIENT_ID,
            refresh_token: refreshToken,
        }),
    })

    const responseText = await response.text()
    let tokenResponse
    try {
        tokenResponse = JSON.parse(responseText)
    } catch (error) {
        throw new Error('Keycloak returned an invalid token refresh response.')
    }

    if (!response.ok) {
        throw new Error(tokenResponse?.error_description || 'Your sign-in session expired. Please sign in again.')
    }

    if (!tokenResponse?.access_token) {
        throw new Error('Keycloak did not return an access token when refreshing your session.')
    }

    return tokenResponse
}
