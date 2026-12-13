import React, { useMemo, useState } from 'react';
import { AlertCircle, Edit2, Eye, Loader2, Plus, Power, Search, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { BillStatusLabel, ConnectionStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { ConnectionStatus, Consumer, ConsumerCategory } from '../../types/models';
import { formatDateShort, formatINR, formatNumber } from '../../utils/formatters';

export function ConsumersPage() {
  const {
    session,
    consumers,
    consumersError,
    linkableProfiles,
    profileLookupBlocked,
    profileLookupMessage,
    bills,
    readings,
    addConsumer,
    updateConsumer,
    toggleConsumerStatus,
  } = useVolterraStore();

  const isSupabaseAdmin = session?.authSource === 'supabase' && session?.role === 'admin';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ConsumerCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ConnectionStatus>('All');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingConsumer, setEditingConsumer] = useState<Consumer | null>(null);
  const [viewingConsumer, setViewingConsumer] = useState<Consumer | null>(null);
  const [confirmToggleTarget, setConfirmToggleTarget] = useState<Consumer | null>(null);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<ConsumerCategory>('Domestic');
  const [meterNumber, setMeterNumber] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredConsumers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return consumers.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.meterNumber.toLowerCase().includes(q)
      );
    });
  }, [consumers, search, categoryFilter, statusFilter]);

  const openAddModal = () => {
    setEditingConsumer(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setCategory('Domestic');
    setMeterNumber('');
    setSelectedUserId('');
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditModal = (consumer: Consumer) => {
    setEditingConsumer(consumer);
    setFullName(consumer.fullName);
    setEmail(consumer.email);
    setPhone(consumer.phone);
    setAddress(consumer.address);
    setCategory(consumer.category);
    setMeterNumber(consumer.meterNumber);
    setSelectedUserId(consumer.userId || '');
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    if (!fullName.trim() || !email.trim() || !phone.trim() || !address.trim()) {
      setFormError('Please fill in all required consumer fields.');
      return;
    }

    setSaving(true);
    try {
      const res = editingConsumer
        ? await updateConsumer(editingConsumer.id, {
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            address: address.trim(),
            category,
            meterNumber: meterNumber.trim() || editingConsumer.meterNumber,
            ...(isSupabaseAdmin ? { userId: selectedUserId || null } : {}),
          })
        : await addConsumer({
            fullName: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            address: address.trim(),
            category,
            meterNumber: meterNumber.trim() || undefined,
            ...(isSupabaseAdmin ? { userId: selectedUserId || null } : {}),
          });

      if (!res.ok) {
        setFormError(res.error || 'Unable to save consumer record.');
        return;
      }

      setFormModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const viewerStats = useMemo(() => {
    if (!viewingConsumer) return { consumerBills: [], consumerReadings: [] };
    return {
      consumerBills: bills.filter((b) => b.consumerId === viewingConsumer.id),
      consumerReadings: readings.filter((r) => r.consumerId === viewingConsumer.id),
    };
  }, [viewingConsumer, bills, readings]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Consumer Management</h2>
          <p className="text-sm text-[#718096] mt-0.5">
            Register, search, edit, and manage electricity connections ({consumers.length} total)
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#A3E635]" />
          Register Consumer
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Consumer ID, name, email, phone, or meter..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:bg-white focus:border-[#101C2C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Category Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
            {(['All', 'Domestic', 'Commercial', 'Industrial'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-[#101C2C] shadow-xs'
                    : 'text-[#718096] hover:text-[#172B3A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Status Select */}
          <select
            aria-label="Filter by connection status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | ConnectionStatus)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:border-[#101C2C]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Database Error Banner (Supabase Admin) */}
      {consumersError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{consumersError}</span>
        </div>
      )}

      {/* Consumers Table */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[840px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-xs text-[#718096]">
              <tr>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Consumer ID</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Full Name &amp; Contact</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Address</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Category</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Registered</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {filteredConsumers.map((consumer) => (
                <tr key={consumer.id} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-3 px-4 align-top">
                    <p className="font-mono-tabular font-semibold text-xs text-[#101C2C]">
                      {consumer.id}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[#718096] mt-0.5">
                      {consumer.meterNumber}
                    </p>
                  </td>
                  <td className="py-3 px-4 align-top">
                    <p className="font-medium text-[#172B3A] text-sm">{consumer.fullName}</p>
                    <p className="text-xs text-[#718096] mt-0.5">
                      {consumer.email} · {consumer.phone}
                    </p>
                  </td>
                  <td className="py-3 px-4 align-top text-xs text-[#718096] max-w-xs">
                    {consumer.address}
                  </td>
                  <td className="py-3 px-4 align-top text-xs font-medium text-[#172B3A]">
                    {consumer.category}
                  </td>
                  <td className="py-3 px-4 align-top">
                    <ConnectionStatusLabel status={consumer.status} />
                  </td>
                  <td className="py-3 px-4 align-top text-xs font-mono-tabular text-[#718096] whitespace-nowrap">
                    {formatDateShort(consumer.registrationDate)}
                  </td>
                  <td className="py-3 px-4 align-top text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingConsumer(consumer)}
                        title="View consumer details"
                        className="p-1.5 text-[#718096] hover:text-[#101C2C] hover:bg-[#F4F7F8] rounded-md transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(consumer)}
                        title="Edit consumer"
                        className="p-1.5 text-[#718096] hover:text-[#101C2C] hover:bg-[#F4F7F8] rounded-md transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmToggleTarget(consumer)}
                        title={
                          consumer.status === 'Active'
                            ? 'Deactivate connection'
                            : 'Activate connection'
                        }
                        className={`p-1.5 rounded-md transition-colors ${
                          consumer.status === 'Active'
                            ? 'text-[#718096] hover:text-[#EF4444] hover:bg-red-50'
                            : 'text-[#718096] hover:text-[#16A34A] hover:bg-green-50'
                        }`}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredConsumers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-[#718096]">
                    No consumers match your current search or filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Consumer Modal */}
      {formModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C2C]/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingConsumer ? 'Edit Consumer' : 'Register New Consumer'}
        >
          <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5EAF0]">
              <h3 className="text-base font-semibold text-[#172B3A]">
                {editingConsumer
                  ? `Edit Consumer (${editingConsumer.id})`
                  : 'Register New Consumer'}
              </h3>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="p-1 text-[#718096] hover:text-[#172B3A] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="mt-4 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#EF4444]">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#172B3A] mb-1">
                  Full Name / Organization *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Karthikeya Verma"
                  className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.in"
                    className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Tariff Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ConsumerCategory)}
                    className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg bg-white focus:outline-none focus:border-[#101C2C]"
                  >
                    <option value="Domestic">Domestic</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Industrial">Industrial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B3A] mb-1">
                    Meter Serial Number
                  </label>
                  <input
                    type="text"
                    value={meterNumber}
                    onChange={(e) => setMeterNumber(e.target.value)}
                    placeholder="Auto-assigned if blank"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172B3A] mb-1">
                  Service Address *
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House / Plot No, Street, City, PIN"
                  className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
                />
              </div>

              {isSupabaseAdmin && (
                <div className="pt-2 border-t border-[#E5EAF0] space-y-2">
                  <label className="block text-xs font-medium text-[#172B3A]">
                    Linked Portal User Account (Optional)
                  </label>
                  {profileLookupBlocked ? (
                    <div className="space-y-2">
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                        {profileLookupMessage ||
                          'Profile lookup is blocked by Row Level Security on public.profiles. Account linking is unavailable.'}
                      </div>
                      {editingConsumer?.userId && (
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] text-xs">
                          <span className="text-[#172B3A]">
                            {selectedUserId ? (
                              <>
                                Currently linked to user{' '}
                                <span className="font-mono-tabular font-semibold">
                                  {selectedUserId.slice(0, 8)}...
                                </span>
                              </>
                            ) : (
                              'User account link will be removed when saved.'
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedUserId(
                                selectedUserId ? '' : editingConsumer.userId || ''
                              )
                            }
                            className="font-semibold text-[#EF4444] hover:underline whitespace-nowrap"
                          >
                            {selectedUserId ? 'Unlink User' : 'Keep Link'}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <select
                        value={selectedUserId}
                        onChange={(e) => setSelectedUserId(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg bg-white focus:outline-none focus:border-[#101C2C]"
                      >
                        <option value="">Unlinked (No portal login)</option>
                        {editingConsumer?.userId &&
                          !linkableProfiles.some((p) => p.id === editingConsumer.userId) && (
                            <option value={editingConsumer.userId}>
                              Linked User ({editingConsumer.userId.slice(0, 8)}...)
                            </option>
                          )}
                        {linkableProfiles.map((profile) => {
                          const linkedElsewhere = consumers.find(
                            (c) =>
                              c.userId === profile.id && c.id !== editingConsumer?.id
                          );
                          const displayLabel = profile.email
                            ? `${profile.fullName} (${profile.email})`
                            : profile.fullName;
                          return (
                            <option
                              key={profile.id}
                              value={profile.id}
                              disabled={Boolean(linkedElsewhere)}
                            >
                              {displayLabel}
                              {linkedElsewhere
                                ? ` — Linked to ${linkedElsewhere.id}`
                                : ''}
                            </option>
                          );
                        })}
                      </select>
                      <p className="text-[11px] text-[#718096]">
                        {profileLookupMessage || (
                          <>
                            Links a Supabase consumer login via{' '}
                            <code className="font-mono-tabular">consumers.user_id</code>.
                          </>
                        )}
                      </p>
                    </>
                  )}
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E5EAF0]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#172B3A] bg-white border border-[#E5EAF0] rounded-lg hover:bg-[#F4F7F8] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A3E635]" />}
                  {saving
                    ? 'Saving...'
                    : editingConsumer
                      ? 'Save Changes'
                      : 'Register Consumer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Consumer Details Modal */}
      {viewingConsumer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C2C]/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Consumer Account Details"
        >
          <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xl max-w-2xl w-full p-6 space-y-5">
            <div className="flex items-start justify-between pb-4 border-b border-[#E5EAF0]">
              <div>
                <p className="text-xs font-mono-tabular text-[#718096]">
                  {viewingConsumer.id} · {viewingConsumer.meterNumber}
                </p>
                <h3 className="text-lg font-bold text-[#172B3A] mt-0.5">
                  {viewingConsumer.fullName}
                </h3>
                <div className="flex items-center gap-3 mt-1 text-xs text-[#718096]">
                  <span>{viewingConsumer.category}</span>
                  <span aria-hidden="true">·</span>
                  <ConnectionStatusLabel status={viewingConsumer.status} />
                  <span aria-hidden="true">·</span>
                  <span>Joined {formatDateShort(viewingConsumer.registrationDate)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingConsumer(null)}
                className="p-1 text-[#718096] hover:text-[#172B3A] rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#718096]">Email &amp; Phone</p>
                <p className="font-medium text-[#172B3A] mt-0.5">{viewingConsumer.email}</p>
                <p className="text-[#172B3A]">{viewingConsumer.phone}</p>
              </div>
              <div>
                <p className="text-[#718096]">Service Address</p>
                <p className="font-medium text-[#172B3A] mt-0.5 leading-relaxed">
                  {viewingConsumer.address}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#718096] mb-2">
                Recent Bills ({viewerStats.consumerBills.length})
              </h4>
              <div className="border border-[#E5EAF0] rounded-lg overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-[#718096]">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium">Bill No.</th>
                      <th className="py-2 px-3 text-left font-medium">Month</th>
                      <th className="py-2 px-3 text-right font-medium">Units</th>
                      <th className="py-2 px-3 text-left font-medium">Status</th>
                      <th className="py-2 px-3 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0]">
                    {viewerStats.consumerBills.map((b) => (
                      <tr key={b.id}>
                        <td className="py-2 px-3 font-mono-tabular">{b.billNumber}</td>
                        <td className="py-2 px-3">{b.billingMonth}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">
                          {formatNumber(b.unitsConsumed)} kWh
                        </td>
                        <td className="py-2 px-3">
                          <BillStatusLabel status={b.status} />
                        </td>
                        <td className="py-2 px-3 text-right font-semibold font-mono-tabular">
                          {formatINR(b.totalAmount)}
                        </td>
                      </tr>
                    ))}
                    {viewerStats.consumerBills.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-[#718096]">
                          No bills generated yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewingConsumer(null)}
                className="px-4 py-2 text-xs font-medium bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Deactivate / Activate Dialog */}
      <ConfirmDialog
        open={Boolean(confirmToggleTarget)}
        title={
          confirmToggleTarget?.status === 'Active'
            ? 'Deactivate Consumer Connection?'
            : 'Activate Consumer Connection?'
        }
        message={
          confirmToggleTarget?.status === 'Active'
            ? `Deactivating ${confirmToggleTarget.fullName} (${confirmToggleTarget.id}) marks the electricity supply as Inactive while preserving historical readings and bills.`
            : `Reactivate electricity connection for ${confirmToggleTarget?.fullName} (${confirmToggleTarget?.id})?`
        }
        confirmLabel={
          togglingStatus
            ? 'Updating...'
            : confirmToggleTarget?.status === 'Active'
              ? 'Deactivate'
              : 'Activate'
        }
        variant={confirmToggleTarget?.status === 'Active' ? 'danger' : 'primary'}
        disabled={togglingStatus}
        onCancel={() => {
          if (!togglingStatus) setConfirmToggleTarget(null);
        }}
        onConfirm={() => {
          if (!confirmToggleTarget || togglingStatus) return;
          setTogglingStatus(true);
          void toggleConsumerStatus(confirmToggleTarget.id).finally(() => {
            setTogglingStatus(false);
            setConfirmToggleTarget(null);
          });
        }}
      />
    </div>
  );
}
