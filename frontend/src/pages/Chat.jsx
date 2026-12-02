import React, { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import Icon from '../components/Icon'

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
            <div className="surface-card px-6 py-16 text-center">
                <span className="icon-tile mx-auto h-14 w-14 rounded-2xl"><Icon name="message" size={24} /></span>
                <h2 className="mt-4 text-xl font-extrabold text-slate-900">Your conversations</h2>
                <p className="mt-2 text-sm text-slate-500">Sign in to pick up where you left off.</p>
            </div>
        )
    }

    return (
        <div className="space-y-5">
            <div>
                <p className="page-eyebrow">Stay connected</p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">Messages</h1>
                <p className="mt-2 text-sm text-slate-500">Coordinate with your campus community and help an item find its owner.</p>
            </div>
            <div className="surface-card overflow-hidden">
                <div className="flex h-[72vh] min-h-[540px] flex-col md:flex-row">
                    <aside className="h-[42%] min-h-56 w-full shrink-0 border-b border-slate-200 bg-slate-50/70 md:h-auto md:max-h-full md:max-w-sm md:border-b-0 md:border-r">
                    <div className="border-b border-slate-200/80 bg-white px-4 py-4">
                        <div className="flex items-center justify-between">
                            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Icon name="message" size={17} className="text-emerald-700" /> Inbox</h2>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500">{conversations.length} {conversations.length === 1 ? 'chat' : 'chats'}</span>
                        </div>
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
                                        className={`flex w-full items-center gap-3 border-b border-slate-200 px-4 py-3 text-left transition ${isSelected ? 'bg-emerald-50' : 'bg-transparent hover:bg-slate-100'}`}
                                    >
                                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white shadow-sm">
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
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Icon name="users" size={19} /></span>
                                        <div className="min-w-0">
                                        <h3 className="text-lg font-semibold text-slate-800">
                                            {selectedOtherUser?.name || selectedOtherUser?.username || selectedOtherUser?.email || 'Conversation'}
                                        </h3>
                                        <p className="flex items-center gap-1.5 text-xs text-slate-500">
                                            <Icon name="box" size={13} />
                                            {selectedConversation.item?.title || 'Item chat'}
                                        </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {!selectedConversation.approved && selectedOtherUser?.email?.toLowerCase() !== currentEmail.toLowerCase() && (
                                            <button
                                                type="button"
                                                onClick={handleApproveConversation}
                                                disabled={busy}
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                                            >
                                                <Icon name="check" size={14} />{busy ? 'Processing...' : 'Approve chat'}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleToggleBlockConversation}
                                            disabled={busy}
                                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white ${currentUserBlockedThisConversation ? 'bg-amber-500 hover:bg-amber-600' : 'bg-slate-700 hover:bg-slate-800'} disabled:opacity-60`}
                                        >
                                            <Icon name="shield" size={14} />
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
                                    <div className="mx-auto mt-8 max-w-xs rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
                                        <span className="icon-tile mx-auto"><Icon name="message" size={18} /></span>
                                        <p className="mt-3 text-sm font-bold text-slate-700">Start the conversation</p>
                                        <p className="mt-1 text-xs leading-5 text-slate-400">A quick message could help an item find its owner.</p>
                                    </div>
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
                                                        ? 'bg-emerald-700 text-white'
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
                                        aria-label="Send message"
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
                                    >
                                        <Icon name="send" size={18} />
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
        </div>
    )
}
