import React from 'react'

export default function Card({ title, children, className = '', img }) {
    return (
        <div className={`bg-white shadow-sm rounded-lg overflow-hidden ${className}`}>
            {img ? (
                <div className="h-40 bg-gray-100 flex items-center justify-center">
                    <img src={img} alt={title} className="object-contain h-full" />
                </div>
            ) : null}
            <div className="p-4">
                {title && <h3 className="text-lg font-semibold mb-2 text-gray-800">{title}</h3>}
                <div className="text-sm text-gray-600">{children}</div>
            </div>
        </div>
    )
}
