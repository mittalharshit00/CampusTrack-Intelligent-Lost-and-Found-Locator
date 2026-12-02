import React from 'react'
import Router from './router'
import Header from './components/Header'
import Footer from './components/Footer'

export default function App() {
    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
                <Router />
            </main>
            <Footer />
        </div>
    )
}
