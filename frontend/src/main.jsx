import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

try {
    const rootEl = document.getElementById('root')
    if (!rootEl) throw new Error('Root element not found')
    createRoot(rootEl).render(
        <React.StrictMode>
            <AuthProvider>
                <BrowserRouter>
                    <App />
                </BrowserRouter>
            </AuthProvider>
        </React.StrictMode>
    )
} catch (err) {
    console.error('App bootstrap error', err)
    const el = document.getElementById('root') || document.body
    el.innerHTML = `<pre style="white-space: pre-wrap; color: red">App bootstrap error:\n${String(err)}</pre>`
}
