import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Consumer, MeterReading } from '../../types/models';
import {
  formatBillingMonth,
  formatDateShort,
  formatNumber,
} from '../../utils/formatters';

interface ConsumerReadingsPageProps {
  consumer: Consumer;
  readings: MeterReading[];
}

export function ConsumerReadingsPage({
  consumer,
  readings,
}: ConsumerReadingsPageProps) {
  const sorted = useMemo(
    () => [...readings].sort((a, b) => b.billingMonth.localeCompare(a.billingMonth)),
    [readings]
  );

  const chartData = useMemo(
    () =>
      [...sorted].reverse().map((r) => ({
        label: formatBillingMonth(r.billingMonth),
        units: r.unitsConsumed,
      })),
    [sorted]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">My Meter Readings</h2>
        <p className="text-sm text-[#718096] mt-0.5">
          Meter {consumer.meterNumber} · Historical kWh consumption logs
        </p>
      </div>

      <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-[#172B3A] mb-1">
          Monthly Units Consumed (kWh)
        </h3>
        <p className="text-xs text-[#718096] mb-4">
          Calculated as Current Reading − Previous Reading
        </p>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#718096' }} />
              <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
              <Tooltip formatter={(val) => `${formatNumber(Number(val))} kWh`} />
              <Bar dataKey="units" name="Units (kWh)" fill="#101C2C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-[#F4F7F8] border-b border-[#E5EAF0] text-xs text-[#718096]">
              <tr>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Reading ID</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Billing Month</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Previous Reading</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Current Reading</th>
                <th className="py-3 px-4 text-right font-medium whitespace-nowrap">Units Consumed</th>
                <th className="py-3 px-4 text-left font-medium whitespace-nowrap">Reading Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {sorted.map((r) => (
                <tr key={r.id} className="hover:bg-[#F4F7F8]/60">
                  <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-[#101C2C]">
                    {r.id}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {formatBillingMonth(r.billingMonth)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs text-[#718096]">
                    {formatNumber(r.previousReading)} kWh
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs text-[#172B3A]">
                    {formatNumber(r.currentReading)} kWh
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs font-bold text-[#101C2C]">
                    {formatNumber(r.unitsConsumed)} kWh
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-xs text-[#718096]">
                    {formatDateShort(r.readingDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
