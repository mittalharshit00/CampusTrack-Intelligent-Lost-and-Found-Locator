import React from 'react'

export default function Footer() {
    return (
        <footer className="bg-gray-50 border-t mt-8">
            <div className="container mx-auto px-6 py-10 grid md:grid-cols-3 gap-8">
                <div>
                    <img src="/favicon.svg" alt="logo" className="w-10 h-10 mb-3" />
                    <p className="text-sm text-gray-600">Campus Lost & Found Portal — locate and manage items on campus.</p>
                </div>
                <div>
                    <h4 className="font-semibold text-gray-800 mb-2">Links</h4>
                    <ul className="text-sm text-gray-600 space-y-1">
                        <li>About</li>
                        <li>Contact</li>
                        <li>Privacy</li>
                    </ul>
                </div>
                <div>
                    <h4 className="font-semibold text-gray-800 mb-2">Contact</h4>
                    <p className="text-sm text-gray-600">admin@campuslfp.example</p>
                </div>
            </div>
            <div className="bg-white text-center text-xs text-gray-500 py-3">© {new Date().getFullYear()} Campus LFP. All rights reserved.</div>
        </footer>
    )
}
