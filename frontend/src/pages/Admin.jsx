import React, { useEffect, useMemo, useState } from 'react'
import Card from '../components/Card'
import { useAuth } from '../context/AuthContext'
import { Link, Navigate } from 'react-router-dom'
import adminService from '../services/adminService'
import itemService from '../services/itemService'

const statusOrder = { OPEN: 0, MATCHED: 1, CLOSED: 2 }

const valueOf = (value) => String(value ?? 'OPEN').toUpperCase()
const getReporterLabel = (item) => {
    const reporter = item?.postedBy || item?.reporter || item?.owner
    const reporterName = item?.reporterName || item?.postedByName || item?.ownerName || reporter?.name || reporter?.username || reporter?.email
    if (!reporterName) return 'Unknown reporter'
    return reporterName
}
export default function Admin() {
    const auth = useAuth()
    const [items, setItems] = useState([])
    const [users, setUsers] = useState([])
    const [pendingUsers, setPendingUsers] = useState([])
    const [ignoredUsers, setIgnoredUsers] = useState([])
    const [loading, setLoading] = useState(true)
    const [busyIds, setBusyIds] = useState({})
    const [userBusyIds, setUserBusyIds] = useState({})
    const [selectedFeature, setSelectedFeature] = useState('reported')
    const [editingItemId, setEditingItemId] = useState(null)
    const [editForm, setEditForm] = useState({
        title: '',
        description: '',
        type: 'LOST',
        category: '',
        tags: '',
        location: '',
        color: '',
        status: 'OPEN'
    })
    const [savingEdit, setSavingEdit] = useState(false)

    const loadDashboard = async () => {
        try {
            const [allItems, allUsers, pending, ignored] = await Promise.all([
                itemService.getItems(),
                adminService.getUsers(),
                adminService.getPendingUsers(),
                adminService.getIgnoredUsers()
            ])

            setItems(Array.isArray(allItems) ? allItems : [])
            setUsers(Array.isArray(allUsers) ? allUsers : [])
            setPendingUsers(Array.isArray(pending) ? pending : [])
            setIgnoredUsers(Array.isArray(ignored) ? ignored : [])
        } catch (error) {
            console.error('Unable to load admin dashboard', error)
            setItems([])
            setUsers([])
            setPendingUsers([])
            setIgnoredUsers([])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (!auth.isAdmin) return
        loadDashboard()
    }, [auth.isAdmin])

    const metrics = useMemo(() => {
        const open = items.filter((item) => valueOf(item.status) === 'OPEN').length
        const flagged = items.filter((item) => Boolean(item.flagged)).length
        const matched = items.filter((item) => valueOf(item.status) === 'MATCHED').length
        const pendingApprovals = pendingUsers.length
        return { open, flagged, matched, pendingApprovals }
    }, [items, pendingUsers])

    const sortedItems = useMemo(
        () =>
            [...items].sort((a, b) => {
                const statusA = statusOrder[valueOf(a.status)] ?? 99
                const statusB = statusOrder[valueOf(b.status)] ?? 99
                if (statusA !== statusB) return statusA - statusB
                return new Date(b.dateReported || b.createdAt || 0) - new Date(a.dateReported || a.createdAt || 0)
            }),
        [items]
    )

    const updateItem = async (item, nextStatus, nextFlagged = item.flagged, nextMatched = Boolean(item.matched)) => {
        const payload = {
            title: item.title || '',
            description: item.description || '',
            type: item.type,
            category: item.category || '',
            tags: item.tags || '',
            location: item.location || '',
            color: item.color || '',
            status: nextStatus,
            matched: nextMatched,
            flagged: nextFlagged === undefined ? Boolean(item.flagged) : Boolean(nextFlagged)
        }

        setBusyIds((current) => ({ ...current, [item.id]: true }))
        try {
            await itemService.updateItem(item.id, payload)
            await loadDashboard()
        } catch (error) {
            console.error('Unable to update item', error)
        } finally {
            setBusyIds((current) => ({ ...current, [item.id]: false }))
        }
    }

    const toggleUserBlock = async (userRecord) => {
        const userId = userRecord.id
        const action = userRecord.blocked ? adminService.unblockUser(userId) : adminService.blockUser(userId)

        setUserBusyIds((current) => ({ ...current, [userId]: true }))
        try {
            await action
            await loadDashboard()
        } catch (error) {
            console.error('Unable to update user status', error)
        } finally {
            setUserBusyIds((current) => ({ ...current, [userId]: false }))
        }
    }

    const approveUser = async (userId) => {
        setUserBusyIds((current) => ({ ...current, [userId]: true }))
        try {
            await adminService.approveUser(userId)
            await loadDashboard()
        } catch (error) {
            console.error('Unable to approve user', error)
        } finally {
            setUserBusyIds((current) => ({ ...current, [userId]: false }))
        }
    }

    const ignoreUser = async (userId) => {
        setUserBusyIds((current) => ({ ...current, [userId]: true }))
        try {
            await adminService.ignoreUser(userId)
            await loadDashboard()
        } catch (error) {
            console.error('Unable to ignore user', error)
        } finally {
            setUserBusyIds((current) => ({ ...current, [userId]: false }))
        }
    }

    const startEditItem = (item) => {
        setEditingItemId(item.id)
        setEditForm({
            title: item.title || '',
            description: item.description || '',
            type: String(item.type || 'LOST').toUpperCase(),
            category: item.category || '',
            tags: item.tags || '',
            location: item.location || '',
            color: item.color || '',
            status: valueOf(item.status)
        })
    }

    const handleEditField = (event) => {
        const { name, value } = event.target
        setEditForm((current) => ({ ...current, [name]: value }))
    }

    const saveEditedItem = async () => {
        if (!editingItemId) return

        const originalItem = items.find((item) => item.id === editingItemId) || null

        setSavingEdit(true)
        try {
            const payload = {
                title: editForm.title || '',
                description: editForm.description || '',
                type: String(editForm.type || 'LOST').toUpperCase(),
                category: editForm.category || '',
                tags: editForm.tags || '',
                location: editForm.location || '',
                color: editForm.color || '',
                status: valueOf(editForm.status),
                matched: Boolean(originalItem?.matched),
                flagged: Boolean(originalItem?.flagged)
            }

            await itemService.updateItem(editingItemId, payload)
            setEditingItemId(null)
            setEditForm({
                title: '',
                description: '',
                type: 'LOST',
                category: '',
                tags: '',
                location: '',
                color: '',
                status: 'OPEN'
            })
            await loadDashboard()
        } catch (error) {
            console.error('Unable to edit item', error)
        } finally {
            setSavingEdit(false)
        }
    }

    const flaggedItems = useMemo(() => items.filter((item) => Boolean(item.flagged)), [items])

    const featureNav = [
        { id: 'overview', label: 'Overview' },
        { id: 'users', label: 'Users' },
        { id: 'flagged', label: 'Flagged items' },
        { id: 'reported', label: 'Reported items' }
    ]

    const renderFeatureContent = () => {
        if (selectedFeature === 'users') {
            return (
                <Card title="User management">
                    <div className="grid gap-5 md:grid-cols-2">
                        <div>
                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">Pending approval</h3>
                            {pendingUsers.length === 0 ? (
                                <p className="text-sm text-slate-500">No pending approval requests.</p>
                            ) : (
                                <div className="space-y-3">
                                    {pendingUsers.map((userRecord) => (
                                        <div key={userRecord.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                                            <div>
                                                <div className="font-medium text-slate-800">{userRecord.name || userRecord.email}</div>
                                                <div className="text-xs text-slate-500">{userRecord.email}</div>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    disabled={Boolean(userBusyIds[userRecord.id])}
                                                    onClick={() => approveUser(userRecord.id)}
                                                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={Boolean(userBusyIds[userRecord.id])}
                                                    onClick={() => ignoreUser(userRecord.id)}
                                                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-60"
                                                >
                                                    Ignore
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div>
                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">Ignored requests</h3>
                            {ignoredUsers.length === 0 ? (
                                <p className="text-sm text-slate-500">No ignored requests.</p>
                            ) : (
                                <div className="space-y-3">
                                    {ignoredUsers.map((userRecord) => (
                                        <div key={userRecord.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                                            <div>
                                                <div className="font-medium text-slate-800">{userRecord.name || userRecord.email}</div>
                                                <div className="text-xs text-slate-500">{userRecord.email}</div>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={Boolean(userBusyIds[userRecord.id])}
                                                onClick={() => approveUser(userRecord.id)}
                                                className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                                            >
                                                Approve later
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="md:col-span-2">
                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">All users</h3>
                            {users.length === 0 ? (
                                <p className="text-sm text-slate-500">No users found.</p>
                            ) : (
                                <div className="space-y-3">
                                    {users.map((userRecord) => (
                                        <div key={userRecord.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                                            <div>
                                                <div className="font-medium text-slate-800">{userRecord.name || userRecord.email}</div>
                                                <div className="text-xs text-slate-500">{userRecord.email} · {userRecord.role || 'ROLE_STUDENT'}</div>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={Boolean(userBusyIds[userRecord.id])}
                                                onClick={() => toggleUserBlock(userRecord)}
                                                className={`rounded-md px-3 py-1.5 text-xs font-medium text-white ${userRecord.blocked ? 'bg-amber-500 hover:bg-amber-600' : 'bg-slate-700 hover:bg-slate-800'}`}
                                            >
                                                {userRecord.blocked ? 'Unblock' : 'Block'}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </Card>
            )
        }

        if (selectedFeature === 'flagged') {
            return (
                <Card title="Flagged items">
                    {flaggedItems.length === 0 ? (
                        <p className="text-sm text-slate-500">No flagged items at the moment.</p>
                    ) : (
                        <div className="space-y-3">
                            {flaggedItems.map((item) => (
                                <Link key={item.id} to={`/items/${item.id}`} className="block">
                                    <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-3 md:flex-row md:items-center transition hover:border-amber-300 hover:bg-amber-50">
                                        <div>
                                            <div className="font-medium text-slate-800">{item.title || 'Untitled item'}</div>
                                            <div className="text-xs text-slate-500">{item.location || 'Location unavailable'} · {valueOf(item.status)}</div>
                                            <div className="mt-1 text-[11px] text-slate-500">Reported by: <span className="font-medium text-slate-700">{getReporterLabel(item)}</span></div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={(event) => {
                                                    event.preventDefault()
                                                    event.stopPropagation()
                                                    startEditItem(item)
                                                }}
                                                className="rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                disabled={Boolean(busyIds[item.id])}
                                                onClick={(event) => {
                                                    event.preventDefault()
                                                    event.stopPropagation()
                                                    updateItem(item, valueOf(item.status), false, Boolean(item.matched))
                                                }}
                                                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 disabled:opacity-60"
                                            >
                                                Unflag
                                            </button>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </Card>
            )
        }

        if (selectedFeature === 'reported') {
            return (
                <Card title="Reported items">
                    {loading ? (
                        <p className="text-sm text-slate-500">Loading reported items...</p>
                    ) : sortedItems.length === 0 ? (
                        <p className="text-sm text-slate-500">No item reported yet.</p>
                    ) : (
                        <div className="space-y-4">
                            {sortedItems.map((item) => (
                                <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                                    {editingItemId === item.id ? (
                                        <div className="space-y-4">
                                            <div className="grid gap-3 md:grid-cols-2">
                                                <input
                                                    name="title"
                                                    value={editForm.title}
                                                    onChange={handleEditField}
                                                    placeholder="Title"
                                                    className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                />
                                                <select
                                                    name="type"
                                                    value={editForm.type}
                                                    onChange={handleEditField}
                                                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                >
                                                    <option value="LOST">Lost</option>
                                                    <option value="FOUND">Found</option>
                                                </select>
                                            </div>

                                            <textarea
                                                name="description"
                                                value={editForm.description}
                                                onChange={handleEditField}
                                                rows="3"
                                                placeholder="Description"
                                                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                            />

                                            <div className="grid gap-3 md:grid-cols-2">
                                                <input
                                                    name="category"
                                                    value={editForm.category}
                                                    onChange={handleEditField}
                                                    placeholder="Category"
                                                    className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                />
                                                <input
                                                    name="tags"
                                                    value={editForm.tags}
                                                    onChange={handleEditField}
                                                    placeholder="Tags"
                                                    className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                />
                                            </div>

                                            <div className="grid gap-3 md:grid-cols-3">
                                                <input
                                                    name="location"
                                                    value={editForm.location}
                                                    onChange={handleEditField}
                                                    placeholder="Location"
                                                    className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                />
                                                <input
                                                    name="color"
                                                    value={editForm.color}
                                                    onChange={handleEditField}
                                                    placeholder="Color"
                                                    className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                />
                                                <select
                                                    name="status"
                                                    value={editForm.status}
                                                    onChange={handleEditField}
                                                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                                                >
                                                    <option value="OPEN">Open</option>
                                                    <option value="MATCHED">Matched</option>
                                                    <option value="CLOSED">Closed</option>
                                                </select>
                                            </div>

                                            <div className="flex justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingItemId(null)}
                                                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={savingEdit}
                                                    onClick={saveEditedItem}
                                                    className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                                                >
                                                    {savingEdit ? 'Saving...' : 'Save changes'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                            <div className="flex items-center gap-3">
                                                {item.imageUrl ? (
                                                    <img src={item.imageUrl} alt={item.title || 'Item'} className="h-16 w-16 rounded-md object-cover border border-slate-200" />
                                                ) : null}
                                                <div>
                                                    <div className="font-medium text-slate-800">{item.title || 'Untitled item'}</div>
                                                    <div className="text-xs text-slate-500">{item.location || 'No location'} · {valueOf(item.status)}</div>
                                                    <div className="mt-1 text-[11px] text-slate-500">Reported by: <span className="font-medium text-slate-700">{getReporterLabel(item)}</span></div>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => startEditItem(item)}
                                                    className="rounded-md border border-blue-300 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, 'OPEN', item.flagged, false)}
                                                    className="rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 disabled:opacity-60"
                                                >
                                                    Reopen
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, 'MATCHED', item.flagged, true)}
                                                    className="rounded-md border border-blue-300 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 disabled:opacity-60"
                                                >
                                                    Match
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, 'CLOSED', item.flagged, false)}
                                                    className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 disabled:opacity-60"
                                                >
                                                    Close
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, valueOf(item.status), !Boolean(item.flagged), Boolean(item.matched))}
                                                    className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 disabled:opacity-60"
                                                >
                                                    {item.flagged ? 'Unflag' : 'Flag'}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            )
        }

        return (
            <>
                <div className="grid gap-4 md:grid-cols-4">
                    <Card title="Open items"><p className="text-3xl font-bold text-slate-900">{metrics.open}</p></Card>
                    <Card title="Flagged items"><p className="text-3xl font-bold text-slate-900">{metrics.flagged}</p></Card>
                    <Card title="Matched items"><p className="text-3xl font-bold text-slate-900">{metrics.matched}</p></Card>
                    <Card title="Pending approvals"><p className="text-3xl font-bold text-slate-900">{metrics.pendingApprovals}</p></Card>
                </div>

                <Card title="Quick overview">
                    <div className="text-sm text-slate-600">
                        Manage item cases, pending approvals, and flagged reports from one place.
                    </div>
                </Card>
            </>
        )
    }

    if (!auth.isAdmin) return <Navigate to="/login" replace />

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <h1 className="text-2xl font-bold text-slate-800">Admin Panel</h1>
                <Link to="/items/new" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Report Item</Link>
            </div>

            <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
                <aside className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-3 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Navigation</div>
                    <nav className="space-y-2">
                        {featureNav.map((feature) => (
                            <button
                                key={feature.id}
                                type="button"
                                onClick={() => setSelectedFeature(feature.id)}
                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition ${selectedFeature === feature.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-200'}`}
                            >
                                <span>{feature.label}</span>
                            </button>
                        ))}
                    </nav>
                </aside>

                <div className="space-y-6">
                    {renderFeatureContent()}
                </div>
            </div>
        </div>
    )
}
