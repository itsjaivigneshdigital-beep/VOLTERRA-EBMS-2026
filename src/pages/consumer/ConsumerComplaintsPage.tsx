import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import {
  ComplaintCategory,
  ComplaintStatus,
  Consumer,
} from '../../types/models';
import { formatDateTime } from '../../utils/formatters';

interface ConsumerComplaintsPageProps {
  consumer: Consumer;
}

const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Billing',
  'Meter',
  'Power Supply',
  'Other',
];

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

export function ConsumerComplaintsPage({ consumer }: ConsumerComplaintsPageProps) {
  const { session, complaints, submitComplaint } = useVolterraStore();
  const isSupabaseMode = session?.authSource === 'supabase';

  const [category, setCategory] = useState<ComplaintCategory>('Billing');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');

  // Strictly isolated to the authenticated consumer
  const consumerComplaints = useMemo(
    () =>
      complaints
        .filter((c) => c.consumerId === consumer.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [complaints, consumer.id]
  );

  const filteredComplaints = useMemo(
    () =>
      statusFilter === 'All'
        ? consumerComplaints
        : consumerComplaints.filter((c) => c.status === statusFilter),
    [consumerComplaints, statusFilter]
  );

  const counts = useMemo(
    () => ({
      open: consumerComplaints.filter((c) => c.status === 'Open').length,
      inProgress: consumerComplaints.filter((c) => c.status === 'In Progress').length,
      resolved: consumerComplaints.filter((c) => c.status === 'Resolved').length,
    }),
    [consumerComplaints]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isSupabaseMode) {
      setFormError(
        'Complaint submission is currently available in Demo Mode only because the existing Supabase schema does not include a complaints table.'
      );
      return;
    }

    const res = submitComplaint({
      category,
      subject,
      description,
    });

    if (!res.ok) {
      setFormError(res.error || 'Unable to submit complaint.');
      return;
    }

    setSubject('');
    setDescription('');
    setCategory('Billing');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Service Complaints</h2>
          <p className="text-sm text-[#718096] mt-0.5">
            Submit billing, meter, or power supply complaints for {consumer.id} ({consumer.fullName})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-[#B45309] font-medium">
            Open: {counts.open}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-[#1D4ED8] font-medium">
            In Progress: {counts.inProgress}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[#15803D] font-medium">
            Resolved: {counts.resolved}
          </span>
        </div>
      </div>

      {isSupabaseMode && (
        <div className="flex items-start gap-3 px-4 py-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Complaints Available in Demo Mode Only</p>
            <p className="leading-relaxed">
              Your Supabase database does not currently include a <code className="font-mono-tabular">complaints</code> table. To keep Supabase Mode strictly backed by real database records, submitting and storing complaints is disabled in Supabase Mode and active in Demo Mode.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Submit Complaint Form */}
        <div className="lg:col-span-2 bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5EAF0]">
            <div className="w-8 h-8 rounded-lg bg-[#101C2C] flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-4 h-4 text-[#A3E635]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Log a New Complaint
              </h3>
              <p className="text-xs text-[#718096]">
                Routed to VOLTERRA Consumer Support
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="flex items-start gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900">
                <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="complaint-category"
                className="block text-xs font-medium text-[#172B3A] mb-1"
              >
                Category
              </label>
              <select
                id="complaint-category"
                disabled={isSupabaseMode}
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg bg-white text-[#172B3A] focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
              >
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="complaint-subject"
                className="block text-xs font-medium text-[#172B3A] mb-1"
              >
                Subject
              </label>
              <input
                id="complaint-subject"
                type="text"
                disabled={isSupabaseMode}
                maxLength={120}
                placeholder="e.g., Meter display not illuminating"
                value={subject}
                onChange={(e) => {
                  setFormError(null);
                  setSubject(e.target.value);
                }}
                className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg text-[#172B3A] placeholder:text-[#718096]/60 focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="complaint-description"
                  className="block text-xs font-medium text-[#172B3A]"
                >
                  Description
                </label>
                <span className="text-[11px] font-mono-tabular text-[#718096]">
                  {description.trim().length}/500
                </span>
              </div>
              <textarea
                id="complaint-description"
                rows={4}
                disabled={isSupabaseMode}
                maxLength={500}
                placeholder="Provide meter number, billing cycle, or outage timing details..."
                value={description}
                onChange={(e) => {
                  setFormError(null);
                  setDescription(e.target.value);
                }}
                className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg text-[#172B3A] placeholder:text-[#718096]/60 focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8]"
              />
            </div>

            <button
              type="submit"
              disabled={isSupabaseMode}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5 text-[#A3E635]" />
              Submit Complaint
            </button>
          </form>
        </div>

        {/* Submitted Complaints List */}
        <div className="lg:col-span-3 bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#172B3A]">
                My Submitted Complaints ({consumerComplaints.length})
              </h3>
              <p className="text-xs text-[#718096]">
                Private to account {consumer.id}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F7F8] border border-[#E5EAF0] rounded-lg">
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
          </div>

          <div className="divide-y divide-[#E5EAF0]">
            {filteredComplaints.map((complaint) => (
              <div key={complaint.id} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono-tabular font-semibold text-[#101C2C]">
                      {complaint.id}
                    </span>
                    <span className="px-2 py-0.5 rounded-sm bg-[#F4F7F8] border border-[#E5EAF0] text-[11px] font-medium text-[#172B3A]">
                      {complaint.category}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${getStatusBadgeClass(
                      complaint.status
                    )}`}
                  >
                    {complaint.status === 'Resolved' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {complaint.status}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-[#172B3A]">
                    {complaint.subject}
                  </h4>
                  <p className="text-xs text-[#718096] mt-1 leading-relaxed">
                    {complaint.description}
                  </p>
                </div>

                {complaint.adminNotes && (
                  <div className="px-3 py-2 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] text-xs text-[#172B3A]">
                    <span className="font-semibold">Support Update: </span>
                    {complaint.adminNotes}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono-tabular text-[#718096]">
                  <span>Logged: {formatDateTime(complaint.createdAt)}</span>
                  <span>Updated: {formatDateTime(complaint.updatedAt)}</span>
                </div>
              </div>
            ))}

            {filteredComplaints.length === 0 && (
              <div className="px-5 py-10 text-center space-y-1">
                <p className="text-xs font-medium text-[#172B3A]">
                  {isSupabaseMode
                    ? 'No complaints available in Supabase Mode'
                    : statusFilter === 'All'
                    ? 'No complaints submitted yet'
                    : `No ${statusFilter} complaints found`}
                </p>
                <p className="text-xs text-[#718096]">
                  {isSupabaseMode
                    ? 'Switch to Demo Mode to test submitting and tracking consumer service complaints.'
                    : 'Use the form on this page whenever you need support with billing, metering, or supply.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
