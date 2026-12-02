import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import itemService from '../services/itemService'
import Card from '../components/Card'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import Icon from '../components/Icon'

export default function ItemDetail() {
    const { id } = useParams()
    const auth = useAuth()
    const [item, setItem] = useState(null)
    const [matches, setMatches] = useState([])
    const [itemMatches, setItemMatches] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [flagging, setFlagging] = useState(false)
    const [chatConversation, setChatConversation] = useState(null)
    const [chatMessages, setChatMessages] = useState([])
    const [chatDraft, setChatDraft] = useState('')
    const [chatBusy, setChatBusy] = useState(false)

    const resolveMatchCandidates = async (candidates) => {
        if (!Array.isArray(candidates) || candidates.length === 0) {
            return []
        }

        return await Promise.all(
            candidates.map(async (candidate) => {
                const candidateId = candidate.targetItemId ?? candidate.id
                if (!candidateId) {
                    return candidate
                }

                try {
                    const fullItem = await itemService.getItem(candidateId)
                    return {
                        ...candidate,
                        item: fullItem,
                        targetItemId: candidateId,
                        targetItemTitle: fullItem.title || candidate.targetItemTitle || candidate.title,
                        targetType: fullItem.type || candidate.targetType || candidate.type,
                        location: fullItem.location || candidate.location,
                        category: fullItem.category || candidate.category,
                        description: fullItem.description || candidate.description,
                        imageUrl: fullItem.imageUrl || candidate.imageUrl || fullItem.image || candidate.image
                    }
                } catch (err) {
                    return {
                        ...candidate,
                        item: {
                            id: candidateId,
                            title: candidate.targetItemTitle || candidate.title || `Item #${candidateId}`,
                            description: candidate.description || '',
                            location: candidate.location || 'Location not specified',
                            category: candidate.category || 'Uncategorized',
                            type: candidate.targetType || candidate.type || 'LOST',
                            imageUrl: candidate.imageUrl || candidate.image || ''
                        },
                        targetItemId: candidateId,
                        targetItemTitle: candidate.targetItemTitle || candidate.title || `Item #${candidateId}`,
                        targetType: candidate.targetType || candidate.type || 'LOST',
                        location: candidate.location || 'Location not specified',
                        category: candidate.category || 'Uncategorized',
                        description: candidate.description || '',
                        imageUrl: candidate.imageUrl || candidate.image || ''
                    }
                }
            })
        )
    }

    useEffect(() => {
        if (!id) return

        setLoading(true)
        Promise.all([
            itemService.getItem(id),
            itemService.getPossibleMatches(),
            itemService.getItemMatches(id).catch(() => [])
        ])
            .then(async ([itemData, matchGroups, directMatches]) => {
                const globalGroups = Array.isArray(matchGroups) ? matchGroups : []
                const currentGroup = globalGroups.find((entry) => String(entry.itemId) === String(id))
                const resolvedGlobalMatches = currentGroup?.matches?.length
                    ? await resolveMatchCandidates(currentGroup.matches)
                    : []
                const resolvedDirectMatches = Array.isArray(directMatches)
                    ? await resolveMatchCandidates(directMatches)
                    : []

                setItem(itemData)
                setMatches(resolvedGlobalMatches)
                setItemMatches(resolvedDirectMatches)
            })
            .catch((err) => setError(String(err)))
            .finally(() => setLoading(false))
    }, [id])

    const currentMatches = useMemo(() => {
        if (!id) return []
        if (matches.length > 0) return matches
        return itemMatches
    }, [matches, itemMatches, id])

    const handleFlagToggle = async () => {
        if (!id) return
        setFlagging(true)
        try {
            if (item?.flagged) {
                if (!auth?.isAdmin) return
                await itemService.unflagItem(id)
            } else {
                await itemService.flagItem(id)
            }
            const refreshed = await itemService.getItem(id)
            setItem(refreshed)
        } catch (err) {
            console.error('Unable to toggle flag state', err)
            setError('Unable to update flag state.')
        } finally {
            setFlagging(false)
        }
    }

    const openChatWithMatch = async (candidateItem) => {
        if (!auth?.user?.email) {
            setError('Please log in to start a chat.')
            return
        }

        const otherUserEmail = candidateItem?.postedBy?.email || candidateItem?.owner?.email || candidateItem?.postedByEmail
        if (!otherUserEmail) {
            setError('This matched item does not have an owner email available yet.')
            return
        }

        if (otherUserEmail.toLowerCase() === auth.user.email.toLowerCase()) {
            setError('You cannot chat with yourself.')
            return
        }

        try {
            setChatBusy(true)
            const conversation = await api.post('/api/chat/conversations', {
                itemId: Number(id),
                otherUserEmail
            })
            const messages = await api.get(`/api/chat/conversations/${conversation.id}/messages`)
            setChatConversation(conversation)
            setChatMessages(Array.isArray(messages) ? messages : [])
            setChatDraft('')
            setError(null)
        } catch (err) {
            console.error('Unable to start chat', err)
            setError(err?.response?.data?.message || 'Unable to start chat with this match.')
        } finally {
            setChatBusy(false)
        }
    }

    const handleSendChatMessage = async () => {
        if (!chatConversation || !chatDraft.trim()) return

        try {
            setChatBusy(true)
            const newMessage = await api.post(`/api/chat/conversations/${chatConversation.id}/messages`, {
                content: chatDraft.trim()
            })
            setChatMessages((prev) => [...prev, newMessage])
            setChatDraft('')
        } catch (err) {
            console.error('Unable to send message', err)
            setError(err?.response?.data?.message || 'Unable to send message.')
        } finally {
            setChatBusy(false)
        }
    }

    if (loading) return <div className="surface-card h-80 animate-pulse bg-white p-5"><div className="h-52 rounded-xl bg-slate-100" /><div className="mt-5 h-5 w-1/3 rounded bg-slate-100" /><div className="mt-3 h-3 w-2/3 rounded bg-slate-100" /></div>
    if (error) return <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"><Icon name="flag" size={17} />{error}</div>
    if (!item) return <div className="surface-card px-6 py-14 text-center"><Icon name="box" size={28} className="mx-auto text-slate-400" /><p className="mt-3 font-bold text-slate-700">No item found</p></div>

    return (
        <div className="space-y-6">
            <Link to="/items" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-emerald-700"><Icon name="arrow-left" size={17} /> Back to items</Link>
            <Card
                title={item.title}
                img={item.imageUrl || item.image}
                imageContainerClassName="flex h-64 items-center justify-center overflow-hidden bg-slate-100 sm:h-80 lg:h-[28rem]"
                imageClassName="h-full w-full object-contain p-3 sm:p-5"
            >
                <p className="leading-7">{item.description}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><Icon name="location" size={14} />{item.location || 'Location not specified'}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"><Icon name="clock" size={14} />{item.status || 'OPEN'}</span>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${String(item.type).toUpperCase() === 'FOUND' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}><Icon name={String(item.type).toUpperCase() === 'FOUND' ? 'check-circle' : 'search'} size={14} />{item.type}</span>
                </div>
                <div className="mt-4 flex gap-3">
                    {item.flagged ? (
                        <button
                            type="button"
                            onClick={handleFlagToggle}
                            disabled={flagging || !auth?.isAdmin}
                            className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-amber-800 disabled:opacity-50"
                        >
                            <Icon name="flag" size={16} />{auth?.isAdmin ? (flagging ? 'Unflagging...' : 'Unflag item') : 'Flagged by community'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleFlagToggle}
                            disabled={flagging}
                            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2.5 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                        >
                            <Icon name="flag" size={16} />{flagging ? 'Flagging...' : 'Flag item'}
                        </button>
                    )}
                </div>
            </Card>

            <div className="surface-card p-5 sm:p-6">
                <div className="mb-4 flex items-center gap-3">
                    <span className="icon-tile"><Icon name="sparkles" size={20} /></span>
                    <div><p className="page-eyebrow">Smart suggestions</p><h3 className="text-lg font-extrabold text-slate-900">Possible matches</h3></div>
                </div>
                {currentMatches.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500"><Icon name="search" size={17} className="mr-2 inline text-slate-400" />No likely matches found for this item right now.</div>
                ) : (
                    <div className="space-y-3">
                        {currentMatches.map((candidate) => {
                            const candidateItem = candidate.item || candidate
                            const candidateId = candidateItem.id ?? candidate.targetItemId
                            const image = candidateItem.imageUrl || candidateItem.image || ''
                            const title = candidateItem.title || candidate.targetItemTitle || `Item #${candidateId}`
                            const description = candidateItem.description || 'No description provided.'
                            const location = candidateItem.location || candidate.location || 'Location not specified'
                            const category = candidateItem.category || candidate.category || 'Uncategorized'
                            const type = candidateItem.type || candidate.targetType || 'LOST'

                            return (
                                <Link
                                    key={candidateId}
                                    to={`/items/${candidateId}`}
                                    className="block rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-emerald-200 hover:bg-emerald-50/50"
                                >
                                    <div className="flex gap-4">
                                        {image ? (
                                            <img
                                                src={image}
                                                alt={title}
                                                className="h-24 w-24 rounded-md object-cover border border-slate-200"
                                            />
                                        ) : (
                                            <div className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed border-slate-300 bg-white text-[10px] text-slate-400">
                                                No image
                                            </div>
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="font-semibold text-slate-800">{title}</div>
                                                    <div className="text-xs uppercase tracking-wide text-slate-500">{String(type).toUpperCase()}</div>
                                                </div>
                                            </div>

                                            <p className="mt-2 line-clamp-3 text-sm text-slate-600">{description}</p>

                                            <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Icon name="location" size={14} className="text-emerald-700" /><span className="font-medium text-slate-500">{location}</span>
                                                </div>
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Icon name="tag" size={14} className="text-emerald-700" /><span className="font-medium text-slate-500">{category}</span>
                                                </div>
                                            </div>

                                            {(candidate.reasons || []).length > 0 && (
                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    {(candidate.reasons || []).map((reason) => (
                                                        <span key={reason} className="rounded-full bg-slate-200 px-2 py-1 text-[11px] text-slate-700">
                                                            {reason}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}

                                            <div className="mt-4 flex justify-end">
                                                <button
                                                    type="button"
                                                    onClick={(event) => {
                                                        event.preventDefault()
                                                        event.stopPropagation()
                                                        openChatWithMatch(candidateItem)
                                                    }}
                                                    disabled={chatBusy}
                                                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                                                >
                                                    <Icon name="message" size={14} /> Chat
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            )
                        })}
                    </div>
                )}
            </div>

            {chatConversation && (
                <div className="rounded-xl border border-green-200 bg-green-50 p-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-slate-800">Chat with matched owner</h3>
                        <button
                            type="button"
                            onClick={() => setChatConversation(null)}
                            className="text-sm text-slate-600 hover:text-slate-900"
                        >
                            Close
                        </button>
                    </div>

                    <div className="mb-3 max-h-64 space-y-2 overflow-y-auto rounded-md bg-white p-3">
                        {chatMessages.length === 0 ? (
                            <p className="text-sm text-slate-500">No messages yet. Start the conversation.</p>
                        ) : (
                            chatMessages.map((message) => (
                                <div
                                    key={message.id}
                                    className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${message.sender?.email === auth?.user?.email
                                        ? 'ml-auto bg-blue-600 text-white'
                                        : 'bg-slate-100 text-slate-700'
                                        }`}
                                >
                                    {message.content}
                                </div>
                            ))
                        )}
                    </div>

                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={chatDraft}
                            onChange={(event) => setChatDraft(event.target.value)}
                            placeholder="Type a message..."
                            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault()
                                    handleSendChatMessage()
                                }
                            }}
                        />
                        <button
                            type="button"
                            onClick={handleSendChatMessage}
                            disabled={!chatDraft.trim() || chatBusy}
                            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                            Send
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
