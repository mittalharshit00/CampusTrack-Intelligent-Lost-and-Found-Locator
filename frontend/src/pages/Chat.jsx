import React, { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const getOtherUser = (conversation, currentEmail) => {
    if (!conversation) return null
    const userA = conversation.userA || {}
    const userB = conversation.userB || {}
    const other = userA.email && userA.email.toLowerCase() === currentEmail?.toLowerCase() ? userB : userA
    return other?.email ? other : userB
}

const getLastMessage = (messages = []) => messages[messages.length - 1]

export default function ChatPage() {
    const auth = useAuth()
    const currentEmail = auth?.user?.email || ''
    const [conversations, setConversations] = useState([])
    const [selectedConversationId, setSelectedConversationId] = useState(null)
    const [messageMap, setMessageMap] = useState({})
    const [messages, setMessages] = useState([])
    const [draft, setDraft] = useState('')
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)

    const loadConversations = async () => {
        try {
            const list = await api.get('/api/chat/conversations')
            const sorted = Array.isArray(list) ? [...list].sort((a, b) => {
                const aTime = new Date(a.createdAt || 0).getTime()
                const bTime = new Date(b.createdAt || 0).getTime()
                return bTime - aTime
            }) : []

            setConversations(sorted)
            if (!selectedConversationId && sorted[0]?.id) {
                setSelectedConversationId(sorted[0].id)
            }

            if (sorted.length) {
                const nextMessageMap = {}
                await Promise.all(sorted.map(async (conversation) => {
                    try {
                        const conversationMessages = await api.get(`/api/chat/conversations/${conversation.id}/messages`)
                        nextMessageMap[conversation.id] = Array.isArray(conversationMessages) ? conversationMessages : []
                    } catch (conversationError) {
                        nextMessageMap[conversation.id] = []
                    }
                }))
                setMessageMap(nextMessageMap)
            }
        } catch (err) {
            console.error('Unable to load chats', err)
            setError(err?.response?.data?.message || 'Unable to load chat conversations.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (!auth?.user?.email) {
            setConversations([])
            setMessages([])
            setSelectedConversationId(null)
            setLoading(false)
            return
        }

        setLoading(true)
        loadConversations()
    }, [auth?.user?.email])

    useEffect(() => {
        if (!selectedConversationId) {
            setMessages([])
            return
        }

        const fetchSelectedMessages = async () => {
            try {
                const conversationMessages = await api.get(`/api/chat/conversations/${selectedConversationId}/messages`)
                setMessages(Array.isArray(conversationMessages) ? conversationMessages : [])
            } catch (err) {
                console.error('Unable to load thread', err)
                setMessages([])
            }
        }

        fetchSelectedMessages()
    }, [selectedConversationId])

    const isCurrentUserBlockedInConversation = (conversation) => {
        if (!conversation || !currentEmail) return false
        const isUserA = conversation.userA?.email?.toLowerCase() === currentEmail.toLowerCase()
        return isUserA ? Boolean(conversation.blockedByA) : Boolean(conversation.blockedByB)
    }

    const isOtherUserBlockedCurrentUser = (conversation) => {
        if (!conversation || !currentEmail) return false
        const isUserA = conversation.userA?.email?.toLowerCase() === currentEmail.toLowerCase()
        return isUserA ? Boolean(conversation.blockedByB) : Boolean(conversation.blockedByA)
    }

    const selectedConversation = conversations.find((conversation) => conversation.id === selectedConversationId) || null
    const selectedOtherUser = useMemo(
        () => getOtherUser(selectedConversation, currentEmail),
        [selectedConversation, currentEmail]
    )
    const currentUserBlockedThisConversation = selectedConversation ? isCurrentUserBlockedInConversation(selectedConversation) : false
    const otherUserBlockedCurrentUser = selectedConversation ? isOtherUserBlockedCurrentUser(selectedConversation) : false

    const refreshMessages = async (conversationId) => {
        try {
            const conversationMessages = await api.get(`/api/chat/conversations/${conversationId}/messages`)
            const nextMessages = Array.isArray(conversationMessages) ? conversationMessages : []
            setMessages((prev) => (conversationId === selectedConversationId ? nextMessages : prev))
            setMessageMap((prev) => ({ ...prev, [conversationId]: nextMessages }))
            return nextMessages
        } catch (err) {
            console.error('Unable to refresh conversation messages', err)
            return []
        }
    }

    const handleApproveConversation = async () => {
        if (!selectedConversationId) return

        try {
            setBusy(true)
            await api.post(`/api/chat/conversations/${selectedConversationId}/approve`)
            await loadConversations()
            await refreshMessages(selectedConversationId)
            setError(null)
        } catch (err) {
            console.error('Unable to approve conversation', err)
            setError(err?.response?.data?.message || 'Unable to approve the conversation.')
        } finally {
            setBusy(false)
        }
    }

    const handleToggleBlockConversation = async () => {
        if (!selectedConversationId) return

        try {
            setBusy(true)
            const isBlocked = isCurrentUserBlockedInConversation(selectedConversation)
            await api.post(`/api/chat/conversations/${selectedConversationId}/${isBlocked ? 'unblock' : 'block'}`)
            await loadConversations()
            await refreshMessages(selectedConversationId)
            setError(null)
        } catch (err) {
            console.error('Unable to update conversation block state', err)
            setError(err?.response?.data?.message || 'Unable to update block state.')
        } finally {
            setBusy(false)
        }
    }

    const handleSendMessage = async () => {
        if (!selectedConversationId || !draft.trim()) return

        try {
            setBusy(true)
            const nextMessage = await api.post(`/api/chat/conversations/${selectedConversationId}/messages`, {
                content: draft.trim()
            })
            setDraft('')
            setMessages((prev) => [...prev, nextMessage])
            setMessageMap((prev) => ({
                ...prev,
                [selectedConversationId]: [...(prev[selectedConversationId] || []), nextMessage]
            }))
            setError(null)
        } catch (err) {
            console.error('Unable to send message', err)
            setError(err?.response?.data?.message || 'Unable to send message.')
        } finally {
            setBusy(false)
        }
    }

    if (!auth?.user?.email) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <h2 className="text-xl font-semibold text-slate-800">Chats</h2>
                <p className="mt-3 text-sm text-slate-600">Please log in to view your conversations.</p>
            </div>
        )
    }

    return (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex h-[72vh] min-h-[540px]">
                <aside className="w-full max-w-sm border-r border-slate-200 bg-slate-50">
                    <div className="border-b border-slate-200 bg-white px-4 py-4">
                        <h2 className="text-xl font-semibold text-slate-800">Chats</h2>
                    </div>

                    <div className="overflow-y-auto">
                        {loading ? (
                            <div className="space-y-3 p-4">
                                <div className="h-16 animate-pulse rounded-lg bg-slate-200" />
                                <div className="h-16 animate-pulse rounded-lg bg-slate-200" />
                            </div>
                        ) : conversations.length === 0 ? (
                            <div className="p-4 text-sm text-slate-500">No conversations yet.</div>
                        ) : (
                            conversations.map((conversation) => {
                                const otherUser = getOtherUser(conversation, currentEmail)
                                const previewMessages = messageMap[conversation.id] || []
                                const preview = getLastMessage(previewMessages)
                                const isSelected = selectedConversationId === conversation.id

                                return (
                                    <button
                                        key={conversation.id}
                                        type="button"
                                        onClick={() => setSelectedConversationId(conversation.id)}
                                        className={`flex w-full items-center gap-3 border-b border-slate-200 px-4 py-3 text-left transition ${isSelected ? 'bg-blue-50' : 'bg-transparent hover:bg-slate-100'}`}
                                    >
                                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                                            {(otherUser?.name || otherUser?.email || 'U').charAt(0).toUpperCase()}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="truncate text-sm font-semibold text-slate-800">
                                                    {otherUser?.name || otherUser?.username || otherUser?.email || 'Unknown user'}
                                                </span>
                                                {!conversation.approved && (
                                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                                                        Pending
                                                    </span>
                                                )}
                                            </div>
                                            <p className="truncate text-xs text-slate-500">
                                                {conversation.item?.title || 'Linked item'}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {preview?.content || 'No messages yet'}
                                            </p>
                                        </div>
                                    </button>
                                )
                            })
                        )}
                    </div>
                </aside>

                <main className="flex min-w-0 flex-1 flex-col bg-white">
                    {selectedConversation ? (
                        <>
                            <div className="border-b border-slate-200 bg-white px-5 py-4">
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-lg font-semibold text-slate-800">
                                            {selectedOtherUser?.name || selectedOtherUser?.username || selectedOtherUser?.email || 'Conversation'}
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            {selectedConversation.item?.title || 'Item chat'}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {!selectedConversation.approved && selectedOtherUser?.email?.toLowerCase() !== currentEmail.toLowerCase() && (
                                            <button
                                                type="button"
                                                onClick={handleApproveConversation}
                                                disabled={busy}
                                                className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                                            >
                                                {busy ? 'Processing...' : 'Approve chat'}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleToggleBlockConversation}
                                            disabled={busy}
                                            className={`rounded-md px-3 py-2 text-xs font-medium text-white ${currentUserBlockedThisConversation ? 'bg-amber-500 hover:bg-amber-600' : 'bg-slate-700 hover:bg-slate-800'} disabled:opacity-60`}
                                        >
                                            {busy ? 'Updating...' : (currentUserBlockedThisConversation ? 'Unblock' : 'Block')}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
                                {otherUserBlockedCurrentUser && (
                                    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                                        This user has blocked you. You cannot send messages until they unblock you.
                                    </div>
                                )}
                                {currentUserBlockedThisConversation && (
                                    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                                        You have blocked this user. Unblock to continue the conversation.
                                    </div>
                                )}
                                {messages.length === 0 ? (
                                    <div className="mt-8 text-center text-sm text-slate-500">No messages yet.</div>
                                ) : (
                                    messages.map((message) => {
                                        const isMine = message.sender?.email?.toLowerCase() === currentEmail.toLowerCase()
                                        return (
                                            <div
                                                key={message.id || `${message.sender?.email}-${message.sentAt}`}
                                                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                                            >
                                                <div
                                                    className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow-sm ${isMine
                                                        ? 'bg-blue-600 text-white'
                                                        : 'bg-white text-slate-700 border border-slate-200'}`}
                                                >
                                                    {message.content}
                                                </div>
                                            </div>
                                        )
                                    })
                                )}
                            </div>

                            <div className="border-t border-slate-200 bg-white p-4">
                                {error && <p className="mb-3 text-xs text-red-600">{error}</p>}

                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={draft}
                                        onChange={(event) => setDraft(event.target.value)}
                                        placeholder="Type a message..."
                                        className="flex-1 rounded-full border border-slate-300 px-4 py-3 text-sm focus:border-blue-500 focus:outline-none"
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') {
                                                event.preventDefault()
                                                handleSendMessage()
                                            }
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleSendMessage}
                                        disabled={!draft.trim() || busy || otherUserBlockedCurrentUser || currentUserBlockedThisConversation}
                                        className="rounded-full bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                                    >
                                        Send
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
                            Select a conversation to start chatting.
                        </div>
                    )}
                </main>
            </div>
        </div>
    )
}
