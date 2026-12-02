import React from 'react'

export default function Card({
    title,
    children,
    className = '',
    img,
    imageContainerClassName = 'item-card-image flex h-48 items-center justify-center overflow-hidden',
    imageClassName = 'h-full w-full object-cover transition duration-500 hover:scale-[1.03]'
}) {
    return (
        <div className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025] transition duration-200 ${className}`}>
            {img ? (
                <div className={imageContainerClassName}>
                    <img src={img} alt={title} className={imageClassName} />
                </div>
            ) : null}
            <div className="p-5">
                {title && <h3 className="mb-2 text-lg font-bold tracking-tight text-slate-900">{title}</h3>}
                <div className="text-sm leading-6 text-slate-600">{children}</div>
            </div>
        </div>
    )
}
