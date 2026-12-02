import React, { useEffect, useMemo, useState } from 'react'
import Card from '../components/Card'
import { useAuth } from '../context/AuthContext'
import { Link, Navigate } from 'react-router-dom'
import adminService from '../services/adminService'
import itemService from '../services/itemService'
import Icon from '../components/Icon'

const statusOrder = { OPEN: 0, MATCHED: 1, CLOSED: 2 }

const valueOf = (value) => String(value ?? 'OPEN').toUpperCase()
const getReporterLabel = (item) => {
    const reporter = item?.postedBy || item?.reporter || item?.owner
    const reporterName = item?.reporterName || item?.postedByName || item?.ownerName || reporter?.name || reporter?.username || reporter?.email
    if (!reporterName) return 'Unknown reporter'
    return reporterName
}

const actionStyles = {
    primary: 'border-transparent bg-emerald-700 text-white shadow-sm hover:bg-emerald-800',
    secondary: 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
    warning: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
    danger: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
    info: 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100',
}

function ActionButton({ icon, tone = 'secondary', className = '', children, ...props }) {
    return (
        <button
            {...props}
            className={`inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-50 ${actionStyles[tone]} ${className}`}
        >
            <Icon name={icon} size={15} />
            {children}
        </button>
    )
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
    const [dashboardError, setDashboardError] = useState('')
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
            setDashboardError('')
        } catch (error) {
            console.error('Unable to load admin dashboard', error)
            setDashboardError(error?.response?.data?.message || 'Unable to refresh admin data. Please try again.')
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
            setDashboardError(error?.response?.data?.message || 'Unable to update this item. Please try again.')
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
            setDashboardError(error?.response?.data?.message || 'Unable to update this user. Please try again.')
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
            setDashboardError(error?.response?.data?.message || 'Unable to approve this user. Please try again.')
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
            setDashboardError(error?.response?.data?.message || 'Unable to update this request. Please try again.')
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
            setDashboardError(error?.response?.data?.message || 'Unable to save these changes. Please try again.')
        } finally {
            setSavingEdit(false)
        }
    }

    const flaggedItems = useMemo(() => items.filter((item) => Boolean(item.flagged)), [items])

    const featureNav = [
        { id: 'overview', label: 'Overview', icon: 'compass' },
        { id: 'users', label: 'Users', icon: 'users' },
        { id: 'flagged', label: 'Flagged items', icon: 'flag' },
        { id: 'reported', label: 'Reported items', icon: 'box' }
    ]

    const renderFeatureContent = () => {
        if (selectedFeature === 'users') {
            return (
                <Card title="User management">
                    <div className="grid gap-5 md:grid-cols-2">
                        <section className="rounded-2xl border border-amber-100 bg-amber-50/40 p-4 sm:p-5">
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800"><Icon name="clock" size={16} /></span>
                                Pending approval
                                <span className="ml-auto rounded-full bg-white px-2.5 py-1 text-[10px] font-extrabold text-amber-800 shadow-sm">{pendingUsers.length}</span>
                            </h3>
                            {pendingUsers.length === 0 ? (
                                <div className="rounded-xl bg-white/70 px-3 py-5 text-center text-xs text-slate-500"><Icon name="check-circle" size={18} className="mx-auto mb-2 text-emerald-600" />No pending requests.</div>
                            ) : (
                                <div className="space-y-2.5">
                                    {pendingUsers.map((userRecord) => (
                                        <div key={userRecord.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/[0.02]">
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-extrabold text-amber-800">{(userRecord.name || userRecord.email || 'U').charAt(0).toUpperCase()}</span>
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-bold text-slate-800">{userRecord.name || userRecord.email}</div>
                                                    <div className="truncate text-xs text-slate-500">{userRecord.email}</div>
                                                </div>
                                            </div>
                                            <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                                                <ActionButton
                                                    type="button"
                                                    disabled={Boolean(userBusyIds[userRecord.id])}
                                                    onClick={() => approveUser(userRecord.id)}
                                                    icon={userBusyIds[userRecord.id] ? 'clock' : 'user-check'}
                                                    tone="primary"
                                                    className="flex-1"
                                                >
                                                    {userBusyIds[userRecord.id] ? 'Approving…' : 'Approve'}
                                                </ActionButton>
                                                <ActionButton
                                                    type="button"
                                                    disabled={Boolean(userBusyIds[userRecord.id])}
                                                    onClick={() => ignoreUser(userRecord.id)}
                                                    icon="x-circle"
                                                    tone="secondary"
                                                    className="flex-1"
                                                >
                                                    Ignore
                                                </ActionButton>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-200 text-slate-600"><Icon name="archive" size={16} /></span>
                                Ignored requests
                                <span className="ml-auto rounded-full bg-white px-2.5 py-1 text-[10px] font-extrabold text-slate-600 shadow-sm">{ignoredUsers.length}</span>
                            </h3>
                            {ignoredUsers.length === 0 ? (
                                <div className="rounded-xl bg-white/70 px-3 py-5 text-center text-xs text-slate-500">No ignored requests.</div>
                            ) : (
                                <div className="space-y-2.5">
                                    {ignoredUsers.map((userRecord) => (
                                        <div key={userRecord.id} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/[0.02]">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-extrabold text-slate-600">{(userRecord.name || userRecord.email || 'U').charAt(0).toUpperCase()}</span>
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate text-sm font-bold text-slate-800">{userRecord.name || userRecord.email}</div>
                                                <div className="truncate text-xs text-slate-500">{userRecord.email}</div>
                                            </div>
                                            <ActionButton
                                                type="button"
                                                disabled={Boolean(userBusyIds[userRecord.id])}
                                                onClick={() => approveUser(userRecord.id)}
                                                icon={userBusyIds[userRecord.id] ? 'clock' : 'rotate'}
                                                tone="info"
                                                className="shrink-0"
                                            >
                                                Restore
                                            </ActionButton>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="rounded-2xl border border-slate-200 p-4 md:col-span-2 sm:p-5">
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><Icon name="users" size={16} /></span>
                                All users
                                <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold text-slate-600">{users.length}</span>
                            </h3>
                            {users.length === 0 ? (
                                <div className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">No users found.</div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {users.map((userRecord) => (
                                        <div key={userRecord.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${userRecord.blocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}`}>{(userRecord.name || userRecord.email || 'U').charAt(0).toUpperCase()}</span>
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-bold text-slate-800">{userRecord.name || userRecord.email}</div>
                                                    <div className="truncate text-xs text-slate-500">{userRecord.email}</div>
                                                </div>
                                                <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500 sm:inline-flex">{userRecord.role || 'ROLE_STUDENT'}</span>
                                            </div>
                                            <ActionButton
                                                type="button"
                                                disabled={Boolean(userBusyIds[userRecord.id])}
                                                onClick={() => toggleUserBlock(userRecord)}
                                                icon={userBusyIds[userRecord.id] ? 'clock' : userRecord.blocked ? 'user-check' : 'user-x'}
                                                tone={userRecord.blocked ? 'success' : 'danger'}
                                            >
                                                {userBusyIds[userRecord.id] ? 'Updating…' : userRecord.blocked ? 'Unblock user' : 'Block user'}
                                            </ActionButton>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </Card>
            )
        }

        if (selectedFeature === 'flagged') {
            return (
                <Card title="Flagged items">
                    {flaggedItems.length === 0 ? (
                        <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500"><Icon name="check-circle" size={20} className="mx-auto mb-2 text-emerald-600" />No flagged items at the moment.</div>
                    ) : (
                        <div className="space-y-3">
                            {flaggedItems.map((item) => (
                                <Link key={item.id} to={`/items/${item.id}`} className="block">
                                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/30 p-3.5 transition hover:border-amber-300 hover:bg-amber-50 md:flex-row md:items-center">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800"><Icon name="flag" size={19} /></span>
                                            <div className="min-w-0">
                                                <div className="truncate text-sm font-bold text-slate-800">{item.title || 'Untitled item'}</div>
                                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Icon name="location" size={13} />{item.location || 'Location unavailable'}</span><span>{valueOf(item.status)}</span></div>
                                                <div className="mt-1 text-[11px] text-slate-500">Reported by: <span className="font-semibold text-slate-700">{getReporterLabel(item)}</span></div>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <ActionButton
                                                type="button"
                                                onClick={(event) => {
                                                    event.preventDefault()
                                                    event.stopPropagation()
                                                    startEditItem(item)
                                                }}
                                                icon="edit"
                                                tone="secondary"
                                            >
                                                Edit details
                                            </ActionButton>
                                            <ActionButton
                                                type="button"
                                                disabled={Boolean(busyIds[item.id])}
                                                onClick={(event) => {
                                                    event.preventDefault()
                                                    event.stopPropagation()
                                                    updateItem(item, valueOf(item.status), false, Boolean(item.matched))
                                                }}
                                                icon={busyIds[item.id] ? 'clock' : 'check'}
                                                tone="success"
                                            >
                                                {busyIds[item.id] ? 'Updating…' : 'Clear flag'}
                                            </ActionButton>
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
                        <div className="space-y-3">
                            {sortedItems.map((item) => (
                                <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-900/[0.02] transition hover:border-slate-300 sm:p-4">
                                    {editingItemId === item.id ? (
                                        <div className="space-y-4 rounded-xl bg-slate-50/80 p-3 sm:p-4">
                                            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800"><Icon name="edit" size={16} className="text-emerald-700" /> Edit report details</div>
                                            <div className="grid gap-3 md:grid-cols-2">
                                                <input
                                                    name="title"
                                                    value={editForm.title}
                                                    onChange={handleEditField}
                                                    placeholder="Title"
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                                />
                                                <select
                                                    name="type"
                                                    value={editForm.type}
                                                    onChange={handleEditField}
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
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
                                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                            />

                                            <div className="grid gap-3 md:grid-cols-2">
                                                <input
                                                    name="category"
                                                    value={editForm.category}
                                                    onChange={handleEditField}
                                                    placeholder="Category"
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                                />
                                                <input
                                                    name="tags"
                                                    value={editForm.tags}
                                                    onChange={handleEditField}
                                                    placeholder="Tags"
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                                />
                                            </div>

                                            <div className="grid gap-3 md:grid-cols-3">
                                                <input
                                                    name="location"
                                                    value={editForm.location}
                                                    onChange={handleEditField}
                                                    placeholder="Location"
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                                />
                                                <input
                                                    name="color"
                                                    value={editForm.color}
                                                    onChange={handleEditField}
                                                    placeholder="Color"
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                                />
                                                <select
                                                    name="status"
                                                    value={editForm.status}
                                                    onChange={handleEditField}
                                                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                                                >
                                                    <option value="OPEN">Open</option>
                                                    <option value="MATCHED">Matched</option>
                                                    <option value="CLOSED">Closed</option>
                                                </select>
                                            </div>

                                            <div className="flex flex-col-reverse justify-between gap-3 border-t border-slate-200 pt-3 sm:flex-row">
                                                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400"><Icon name="lock" size={13} /> Changes are saved to the item report</span>
                                                <div className="flex justify-end gap-2">
                                                <ActionButton
                                                    type="button"
                                                    onClick={() => setEditingItemId(null)}
                                                    icon="x"
                                                    tone="secondary"
                                                >
                                                    Cancel
                                                </ActionButton>
                                                <ActionButton
                                                    type="button"
                                                    disabled={savingEdit}
                                                    onClick={saveEditedItem}
                                                    icon={savingEdit ? 'clock' : 'check'}
                                                    tone="primary"
                                                >
                                                    {savingEdit ? 'Saving…' : 'Save changes'}
                                                </ActionButton>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="flex min-w-0 items-center gap-3">
                                                {item.imageUrl ? (
                                                    <img src={item.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-100 object-cover" />
                                                ) : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400"><Icon name="image" size={20} /></span>}
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-extrabold text-slate-900">{item.title || 'Untitled item'}</div>
                                                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                                        <span className="inline-flex items-center gap-1"><Icon name="location" size={13} />{item.location || 'No location'}</span>
                                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">{valueOf(item.status)}</span>
                                                        {item.flagged && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800"><Icon name="flag" size={12} /> Flagged</span>}
                                                    </div>
                                                    <div className="mt-1 text-[11px] text-slate-400">Reported by <span className="font-semibold text-slate-600">{getReporterLabel(item)}</span></div>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                                                <ActionButton
                                                    type="button"
                                                    onClick={() => startEditItem(item)}
                                                    icon="edit"
                                                    tone="secondary"
                                                >
                                                    Edit
                                                </ActionButton>
                                                {valueOf(item.status) !== 'OPEN' && <ActionButton
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, 'OPEN', item.flagged, false)}
                                                    icon={busyIds[item.id] ? 'clock' : 'rotate'}
                                                    tone="secondary"
                                                >
                                                    Reopen
                                                </ActionButton>}
                                                {valueOf(item.status) !== 'MATCHED' && <ActionButton
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, 'MATCHED', item.flagged, true)}
                                                    icon={busyIds[item.id] ? 'clock' : 'check-circle'}
                                                    tone="info"
                                                >
                                                    Match
                                                </ActionButton>}
                                                {valueOf(item.status) !== 'CLOSED' && <ActionButton
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, 'CLOSED', item.flagged, false)}
                                                    icon={busyIds[item.id] ? 'clock' : 'archive'}
                                                    tone="success"
                                                >
                                                    Close
                                                </ActionButton>}
                                                <ActionButton
                                                    type="button"
                                                    disabled={Boolean(busyIds[item.id])}
                                                    onClick={() => updateItem(item, valueOf(item.status), !Boolean(item.flagged), Boolean(item.matched))}
                                                    icon={busyIds[item.id] ? 'clock' : 'flag'}
                                                    tone={item.flagged ? 'warning' : 'secondary'}
                                                >
                                                    {item.flagged ? 'Clear flag' : 'Flag'}
                                                </ActionButton>
                                            </div>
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
                <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                    {[
                        { label: 'Open items', value: metrics.open, icon: 'search', style: 'bg-blue-50 text-blue-700' },
                        { label: 'Flagged reports', value: metrics.flagged, icon: 'flag', style: 'bg-amber-50 text-amber-800' },
                        { label: 'Successful matches', value: metrics.matched, icon: 'check-circle', style: 'bg-emerald-50 text-emerald-800' },
                        { label: 'Pending approvals', value: metrics.pendingApprovals, icon: 'clock', style: 'bg-violet-50 text-violet-700' },
                    ].map((stat) => (
                        <div key={stat.label} className="surface-card flex items-center gap-3.5 p-4">
                            <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.style}`}><Icon name={stat.icon} size={20} /></span>
                            <div><p className="text-xs font-semibold text-slate-500">{stat.label}</p><p className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">{loading ? '—' : stat.value}</p></div>
                        </div>
                    ))}
                </div>

                <div className="surface-card flex items-start gap-3 p-5">
                    <span className="icon-tile"><Icon name="sparkles" size={19} /></span>
                    <div><h2 className="font-extrabold text-slate-900">Your campus at a glance</h2><p className="mt-1 text-sm leading-6 text-slate-500">Manage item cases, pending approvals, and community reports from one workspace. Use the sections to jump into the work that needs attention.</p></div>
                </div>
            </>
        )
    }

    if (!auth.isAdmin) return <Navigate to="/login" replace />

    return (
        <div className="space-y-7">
        <section className="flex flex-col justify-between gap-4 rounded-[1.5rem] bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-7 text-white sm:flex-row sm:items-center sm:px-8">
            <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">Campus operations</p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Admin workspace</h1>
                <p className="mt-1 text-sm text-slate-300">Keep reports organized and the community running smoothly.</p>
            </div>
            <Link to="/items/new" className="inline-flex items-center gap-2 self-start rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 sm:self-auto"><Icon name="plus" size={17} /> Report item</Link>
        </section>

        {dashboardError && (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <Icon name="flag" size={17} className="mt-0.5 shrink-0" />
                <span className="flex-1">{dashboardError}</span>
                <button type="button" aria-label="Dismiss error" onClick={() => setDashboardError('')} className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-800"><Icon name="x" size={16} /></button>
            </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="surface-card h-fit p-3">
                <div className="mb-2 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">Workspace</div>
                <nav className="space-y-1">
                    {featureNav.map((feature) => (
                        <button
                            key={feature.id}
                            type="button"
                            onClick={() => setSelectedFeature(feature.id)}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${selectedFeature === feature.id ? 'bg-emerald-700 text-white shadow-sm shadow-emerald-900/10' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
                        >
                            <Icon name={feature.icon} size={17} /><span>{feature.label}</span>
                            {selectedFeature === feature.id && <Icon name="chevron-right" size={15} className="ml-auto" />}
                        </button>
                    ))}
                </nav>
            </aside>

            <div className="min-w-0 space-y-5">
                {renderFeatureContent()}
            </div>
        </div>
        </div>
    )
}
