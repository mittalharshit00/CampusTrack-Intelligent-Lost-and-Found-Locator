import React from 'react'

export default function Button({ variant = 'primary', className = '', ...props }) {
    const base = 'px-4 py-2 rounded-md font-medium focus:outline-none transition'
    const variants = {
        primary: 'bg-blue-600 text-white hover:bg-blue-700',
        secondary: 'bg-gray-200 text-gray-800 hover:bg-gray-300',
        outline: 'border border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
    }
    return <button className={`${base} ${variants[variant]} ${className}`} {...props} />
}
