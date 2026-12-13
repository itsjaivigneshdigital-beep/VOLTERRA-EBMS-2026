import React, { useEffect, useState } from 'react';
import { Info, Save, User } from 'lucide-react';
import { ConnectionStatusLabel } from '../../components/StatusIndicator';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { Consumer } from '../../types/models';
import { formatDateShort } from '../../utils/formatters';

interface ConsumerProfilePageProps {
  consumer: Consumer;
}

export function ConsumerProfilePage({ consumer }: ConsumerProfilePageProps) {
  const { session, updateConsumer } = useVolterraStore();
  const isSupabaseConsumer = session?.authSource === 'supabase';
  const [phone, setPhone] = useState(consumer.phone);
  const [address, setAddress] = useState(consumer.address);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPhone(consumer.phone);
    setAddress(consumer.address);
  }, [consumer.id, consumer.phone, consumer.address]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSupabaseConsumer || saving) return;

    setSaving(true);
    try {
      await updateConsumer(consumer.id, {
        phone: phone.trim(),
        address: address.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">My Consumer Profile</h2>
        <p className="text-sm text-[#718096] mt-0.5">
          Electricity service connection details and registered contact information
        </p>
      </div>

      <div className="bg-white border border-[#E5EAF0] rounded-xl p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-4 pb-5 border-b border-[#E5EAF0]">
          <div className="w-12 h-12 rounded-xl bg-[#101C2C] text-[#A3E635] flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#172B3A]">{consumer.fullName}</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#718096] mt-0.5">
              <span className="font-mono-tabular text-[#101C2C] font-semibold">
                {consumer.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>{consumer.category} Connection</span>
              <span aria-hidden="true">·</span>
              <ConnectionStatusLabel status={consumer.status} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="text-[#718096]">Registered Email</p>
            <p className="font-medium text-[#172B3A] mt-1">{consumer.email}</p>
          </div>
          <div>
            <p className="text-[#718096]">Meter Serial Number</p>
            <p className="font-mono-tabular font-semibold text-[#172B3A] mt-1">
              {consumer.meterNumber}
            </p>
          </div>
          <div>
            <p className="text-[#718096]">Registration Date</p>
            <p className="font-mono-tabular font-medium text-[#172B3A] mt-1">
              {formatDateShort(consumer.registrationDate)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="pt-5 border-t border-[#E5EAF0] space-y-4">
          <h4 className="text-xs font-semibold text-[#718096]">
            {isSupabaseConsumer
              ? 'Registered Contact Details'
              : 'Update Contact Details (Demo Local Persistence)'}
          </h4>

          {isSupabaseConsumer && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] text-xs text-[#718096]">
              <Info className="w-4 h-4 text-[#101C2C] shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                Self-service contact updates are disabled for Supabase accounts until a restricted database update policy is configured. Contact your board administrator to update your phone number or service address.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Phone Number
            </label>
            <input
              type="text"
              required
              disabled={isSupabaseConsumer}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full sm:w-80 px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Service Address
            </label>
            <textarea
              rows={2}
              required
              disabled={isSupabaseConsumer}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
            />
          </div>

          {!isSupabaseConsumer && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5 text-[#A3E635]" />
                {saving ? 'Saving...' : 'Save Profile Updates'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
