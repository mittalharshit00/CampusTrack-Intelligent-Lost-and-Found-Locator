import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import itemService from '../services/itemService'
import Card from '../components/Card'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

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

    if (loading) return <div className="animate-pulse h-48 bg-white rounded-md" />
    if (error) return <div className="text-red-600">{error}</div>
    if (!item) return <div>No item found</div>

    return (
        <div className="space-y-6">
            <Card title={item.title} img={item.imageUrl || item.image}>
                <p>{item.description}</p>
                <div className="mt-4 text-sm text-gray-600">Found at: {item.location}</div>
                <div className="mt-2 text-sm text-gray-600">Status: {item.status}</div>
                <div className="mt-2 text-sm text-gray-600">Type: {item.type}</div>
                <div className="mt-4 flex gap-3">
                    {item.flagged ? (
                        <button
                            type="button"
                            onClick={handleFlagToggle}
                            disabled={flagging || !auth?.isAdmin}
                            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 disabled:opacity-50"
                        >
                            {auth?.isAdmin ? (flagging ? 'Unflagging...' : 'Unflag item') : 'Flagged by community'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleFlagToggle}
                            disabled={flagging}
                            className="rounded-md bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
                        >
                            {flagging ? 'Flagging...' : 'Flag item'}
                        </button>
                    )}
                </div>
            </Card>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-lg font-semibold text-slate-800">Possible matches</h3>
                {currentMatches.length === 0 ? (
                    <p className="text-sm text-slate-500">No likely matches found for this item right now.</p>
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
                                    className="block rounded-lg border border-slate-200 bg-slate-50 p-3 transition hover:border-blue-200 hover:bg-slate-100"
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
                                                <div>
                                                    <span className="font-medium text-slate-500">Location:</span> {location}
                                                </div>
                                                <div>
                                                    <span className="font-medium text-slate-500">Category:</span> {category}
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
                                                    className="rounded-md bg-green-600 px-3 py-2 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-60"
                                                >
                                                    Chat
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
