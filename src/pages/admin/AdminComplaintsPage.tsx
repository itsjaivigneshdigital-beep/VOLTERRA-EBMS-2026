import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Info,
  MessageSquare,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import {
  ComplaintCategory,
  ComplaintStatus,
} from '../../types/models';
import { formatDateTime } from '../../utils/formatters';

function getStatusBadgeClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'bg-emerald-50 text-[#15803D] border-emerald-200';
    case 'In Progress':
      return 'bg-blue-50 text-[#1D4ED8] border-blue-200';
    case 'Open':
    default:
      return 'bg-amber-50 text-[#B45309] border-amber-200';
  }
}

export function AdminComplaintsPage() {
  const { session, consumers, complaints, updateComplaintStatus } =
    useVolterraStore();

  const isAdmin = session?.role === 'admin';
  const isSupabaseMode = session?.authSource === 'supabase';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ComplaintCategory>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<ComplaintStatus>('Open');
  const [draftNotes, setDraftNotes] = useState('');

  const consumerMap = useMemo(
    () => new Map(consumers.map((c) => [c.id, c])),
    [consumers]
  );

  const sortedComplaints = useMemo(
    () => [...complaints].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [complaints]
  );

  const filteredComplaints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedComplaints.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.consumerName.toLowerCase().includes(q) ||
        c.consumerId.toLowerCase().includes(q)
      );
    });
  }, [sortedComplaints, search, statusFilter, categoryFilter]);

  const selectedComplaint = useMemo(() => {
    if (filteredComplaints.length === 0) return null;
    return (
      filteredComplaints.find((c) => c.id === selectedId) || filteredComplaints[0]
    );
  }, [filteredComplaints, selectedId]);

  useEffect(() => {
    if (selectedComplaint) {
      setSelectedId(selectedComplaint.id);
      setDraftStatus(selectedComplaint.status);
      setDraftNotes(selectedComplaint.adminNotes || '');
    } else {
      setSelectedId(null);
      setDraftNotes('');
    }
  }, [selectedComplaint]);

  const counts = useMemo(
    () => ({
      total: complaints.length,
      open: complaints.filter((c) => c.status === 'Open').length,
      inProgress: complaints.filter((c) => c.status === 'In Progress').length,
      resolved: complaints.filter((c) => c.status === 'Resolved').length,
    }),
    [complaints]
  );

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-[#EF4444] mx-auto" />
        <h2 className="text-base font-semibold text-[#172B3A]">
          Administrator Access Required
        </h2>
        <p className="text-xs text-[#718096]">
          Only Board Admins can review and resolve consumer complaints.
        </p>
      </div>
    );
  }

  const handleSaveStatus = () => {
    if (!selectedComplaint || isSupabaseMode) return;
    updateComplaintStatus(selectedComplaint.id, draftStatus, draftNotes);
  };

  const selectedConsumer = selectedComplaint
    ? consumerMap.get(selectedComplaint.consumerId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">
          Consumer Complaint Management
        </h2>
        <p className="text-sm text-[#718096] mt-0.5">
          Track, triage, and resolve consumer billing, meter, and power supply complaints
        </p>
      </div>

      {isSupabaseMode && (
        <div className="flex items-start gap-3 px-4 py-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Complaints Available in Demo Mode Only</p>
            <p className="leading-relaxed">
              The current Supabase database schema does not include a <code className="font-mono-tabular">complaints</code> table. No synthetic complaint rows are shown in Supabase Mode; switch to Demo Mode to test submitting and resolving consumer complaints.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Total Complaints</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#172B3A] mt-1">
            {counts.total}
          </p>
        </div>
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Open</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#D97706] mt-1">
            {counts.open}
          </p>
        </div>
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">In Progress</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#1D4ED8] mt-1">
            {counts.inProgress}
          </p>
        </div>
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-[#718096]">Resolved</p>
          <p className="text-2xl font-bold font-mono-tabular text-[#16A34A] mt-1">
            {counts.resolved}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#718096] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, subject, consumer name, or CONS-ID..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:border-[#101C2C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
            {(['All', 'Open', 'In Progress', 'Resolved'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-[#101C2C] text-white'
                    : 'text-[#718096] hover:text-[#172B3A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by complaint category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'All' | ComplaintCategory)
            }
            className="px-2.5 py-1.5 text-xs bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg text-[#172B3A]"
          >
            <option value="All">All Categories</option>
            <option value="Billing">Billing</option>
            <option value="Meter">Meter</option>
            <option value="Power Supply">Power Supply</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      {/* Master-Detail Complaints List & Resolution Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Complaint Queue */}
        <div className="lg:col-span-3 bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Complaint Queue ({filteredComplaints.length})
            </h3>
            <span className="text-xs text-[#718096]">Select an entry to manage</span>
          </div>

          <div className="divide-y divide-[#E5EAF0] max-h-[540px] overflow-y-auto">
            {filteredComplaints.map((item) => {
              const isSelected = selectedComplaint?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left px-5 py-4 transition-colors space-y-2 ${
                    isSelected ? 'bg-[#F4F7F8]' : 'bg-white hover:bg-[#F4F7F8]/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono-tabular font-semibold text-[#101C2C]">
                        {item.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-sm bg-white border border-[#E5EAF0] text-[11px] font-medium text-[#172B3A]">
                        {item.category}
                      </span>
                      <span className="text-xs text-[#718096]">
                        · {item.consumerName} ({item.consumerId})
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${getStatusBadgeClass(
                        item.status
                      )}`}
                    >
                      {item.status === 'Resolved' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {item.status}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[#172B3A]">{item.subject}</p>
                  <p className="text-xs text-[#718096] line-clamp-2">{item.description}</p>
                  <p className="text-[11px] font-mono-tabular text-[#718096]">
                    Submitted {formatDateTime(item.createdAt)}
                  </p>
                </button>
              );
            })}

            {filteredComplaints.length === 0 && (
              <div className="px-5 py-12 text-center space-y-1">
                <MessageSquare className="w-6 h-6 text-[#718096] mx-auto mb-1" />
                <p className="text-xs font-medium text-[#172B3A]">
                  {isSupabaseMode
                    ? 'No complaints available in Supabase Mode'
                    : 'No complaints match your current search or filters'}
                </p>
                <p className="text-xs text-[#718096]">
                  {isSupabaseMode
                    ? 'Complaint records are active in Demo Mode only.'
                    : 'Adjust the status filter or search query to inspect other tickets.'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Complaint Detail & Status Update */}
        <div className="lg:col-span-2 bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-4">
          {selectedComplaint ? (
            <>
              <div className="pb-3 border-b border-[#E5EAF0] flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono-tabular font-semibold text-[#101C2C]">
                      {selectedComplaint.id}
                    </span>
                    <span className="text-xs text-[#718096]">
                      · {selectedComplaint.category}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#172B3A] mt-1">
                    {selectedComplaint.subject}
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-sm border text-[11px] font-semibold shrink-0 ${getStatusBadgeClass(
                    selectedComplaint.status
                  )}`}
                >
                  {selectedComplaint.status}
                </span>
              </div>

              {/* Consumer Context */}
              <div className="p-3.5 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] space-y-1.5 text-xs">
                <p className="font-semibold text-[#172B3A]">
                  {selectedConsumer?.fullName || selectedComplaint.consumerName}
                </p>
                <p className="font-mono-tabular text-[#718096]">
                  {selectedComplaint.consumerId}
                  {selectedConsumer ? ` · ${selectedConsumer.category} · Meter ${selectedConsumer.meterNumber}` : ''}
                </p>
                {selectedConsumer && (
                  <p className="text-[#718096]">
                    {selectedConsumer.phone} · {selectedConsumer.email}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-[#718096]">Complaint Description</p>
                <p className="text-xs text-[#172B3A] leading-relaxed">
                  {selectedComplaint.description}
                </p>
                <p className="text-[11px] font-mono-tabular text-[#718096] pt-1">
                  Logged: {formatDateTime(selectedComplaint.createdAt)} · Last Updated:{' '}
                  {formatDateTime(selectedComplaint.updatedAt)}
                </p>
              </div>

              <div className="pt-3 border-t border-[#E5EAF0] space-y-3">
                <div>
                  <label
                    htmlFor="admin-complaint-status"
                    className="block text-xs font-medium text-[#172B3A] mb-1"
                  >
                    Update Status
                  </label>
                  <select
                    id="admin-complaint-status"
                    disabled={isSupabaseMode}
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as ComplaintStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg bg-white text-[#172B3A] focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8]"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-complaint-notes"
                    className="block text-xs font-medium text-[#172B3A] mb-1"
                  >
                    Resolution / Support Notes (Visible to Consumer)
                  </label>
                  <textarea
                    id="admin-complaint-notes"
                    rows={3}
                    disabled={isSupabaseMode}
                    placeholder="Add inspection findings or resolution confirmation..."
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#E5EAF0] rounded-lg text-[#172B3A] focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8]"
                  />
                </div>

                <button
                  type="button"
                  disabled={isSupabaseMode}
                  onClick={handleSaveStatus}
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save Complaint Update
                </button>
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-xs text-[#718096]">
              Select a complaint from the queue to inspect consumer details and update status.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
