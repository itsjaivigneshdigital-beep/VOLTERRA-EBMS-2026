import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Calculator, CheckCircle2, Info, RotateCcw, Save } from 'lucide-react';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { ConsumerCategory, TariffSettings } from '../../types/models';
import {
  calculateElectricityBill,
  DEFAULT_TARIFF_SETTINGS,
  verifyDomestic250Calculation,
} from '../../utils/billingEngine';
import { formatINRDecimals } from '../../utils/formatters';

export function TariffManagementPage() {
  const { session, tariffs, updateTariffs } = useVolterraStore();
  const isSupabaseMode = session?.authSource === 'supabase';

  const [draft, setDraft] = useState<TariffSettings>(() =>
    JSON.parse(JSON.stringify(tariffs)) as TariffSettings
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(tariffs)) as TariffSettings);
    setValidationError(null);
  }, [tariffs]);

  // Interactive Tariff Simulator state
  const [simCategory, setSimCategory] = useState<ConsumerCategory>('Domestic');
  const [simUnits, setSimUnits] = useState<number>(250);
  const [simOverdue, setSimOverdue] = useState<boolean>(false);

  const verification250 = useMemo(() => verifyDomestic250Calculation(), []);

  const simResult = useMemo(
    () =>
      calculateElectricityBill({
        category: simCategory,
        units: simUnits,
        isOverdue: simOverdue,
        tariffSettings: isSupabaseMode ? tariffs : draft,
      }),
    [simCategory, simUnits, simOverdue, isSupabaseMode, tariffs, draft]
  );

  const handleSlabRateChange = (
    category: ConsumerCategory,
    slabId: string,
    rate: number
  ) => {
    if (isSupabaseMode) return;
    setValidationError(null);
    setDraft((prev) => ({
      ...prev,
      categories: {
        ...prev.categories,
        [category]: {
          ...prev.categories[category],
          slabs: prev.categories[category].slabs.map((s) =>
            s.id === slabId ? { ...s, ratePerUnit: Math.max(0, rate) } : s
          ),
        },
      },
    }));
  };

  const handleFixedChargeChange = (category: ConsumerCategory, amount: number) => {
    if (isSupabaseMode) return;
    setValidationError(null);
    setDraft((prev) => ({
      ...prev,
      categories: {
        ...prev.categories,
        [category]: {
          ...prev.categories[category],
          fixedCharge: Math.max(0, amount),
        },
      },
    }));
  };

  const handleSave = () => {
    if (isSupabaseMode) return;
    const res = updateTariffs(draft);
    if (!res.ok && res.error) {
      setValidationError(res.error);
    } else {
      setValidationError(null);
    }
  };

  const handleResetDefaults = () => {
    if (isSupabaseMode) return;
    const fresh = JSON.parse(JSON.stringify(DEFAULT_TARIFF_SETTINGS)) as TariffSettings;
    setDraft(fresh);
    setValidationError(null);
    updateTariffs(fresh);
  };

  const activeSchedule = isSupabaseMode ? tariffs : draft;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B3A]">Tariff Management</h2>
          <p className="text-sm text-[#718096] mt-0.5">
            Domestic, Commercial, and Industrial slab rates, fixed charges, tax ({activeSchedule.taxPercentage}%), and late fee schedule
          </p>
        </div>
        {!isSupabaseMode && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E5EAF0] text-[#172B3A] rounded-lg hover:bg-[#F4F7F8]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Standard Slabs
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B]"
            >
              <Save className="w-3.5 h-3.5 text-[#A3E635]" />
              Save Tariff Schedule
            </button>
          </div>
        )}
      </div>

      {isSupabaseMode && (
        <div className="flex items-start gap-3 px-4 py-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Read-Only Tariff Schedule in Supabase Mode</p>
            <p className="leading-relaxed">
              The current Supabase database schema does not include a persisted <code className="font-mono-tabular">tariffs</code> table. To prevent unpersisted or mismatched rates, the standard board tariff schedule shown below is read-only in Supabase Mode and used consistently for bill generation. Editing is available in Demo Mode.
            </p>
          </div>
        </div>
      )}

      {validationError && (
        <div className="flex items-start gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
          <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Global Billing Rules */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <label className="block text-xs font-medium text-[#718096]">
            Electricity Duty / Tax (%)
          </label>
          <input
            type="number"
            min={0}
            step={0.5}
            disabled={isSupabaseMode}
            value={activeSchedule.taxPercentage}
            onChange={(e) => {
              setValidationError(null);
              setDraft((p) => ({
                ...p,
                taxPercentage: Math.max(0, Number(e.target.value)),
              }));
            }}
            className="mt-2 w-full px-3 py-2 text-sm font-mono-tabular border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
          />
          <p className="text-[11px] text-[#718096] mt-1.5">
            Applied to (Energy Charge + Fixed Charge) only
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <label className="block text-xs font-medium text-[#718096]">
            Payment Due Window (Days)
          </label>
          <input
            type="number"
            min={1}
            disabled={isSupabaseMode}
            value={activeSchedule.dueDays}
            onChange={(e) => {
              setValidationError(null);
              setDraft((p) => ({ ...p, dueDays: Math.max(1, Number(e.target.value)) }));
            }}
            className="mt-2 w-full px-3 py-2 text-sm font-mono-tabular border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
          />
          <p className="text-[11px] text-[#718096] mt-1.5">
            Due date calculated from bill generation date
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-xl p-4 shadow-xs">
          <label className="block text-xs font-medium text-[#718096]">
            Flat Late Fee (₹)
          </label>
          <input
            type="number"
            min={0}
            disabled={isSupabaseMode}
            value={activeSchedule.lateFeeFlat}
            onChange={(e) => {
              setValidationError(null);
              setDraft((p) => ({
                ...p,
                lateFeeFlat: Math.max(0, Number(e.target.value)),
              }));
            }}
            className="mt-2 w-full px-3 py-2 text-sm font-mono-tabular border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
          />
          <p className="text-[11px] text-[#718096] mt-1.5">
            Flat surcharge after due date (tax-exempt)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Category Slabs */}
        <div className="lg:col-span-2 space-y-5">
          {(['Domestic', 'Commercial', 'Industrial'] as ConsumerCategory[]).map((cat) => {
            const config = activeSchedule.categories[cat];
            return (
              <div
                key={cat}
                className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5EAF0]">
                  <div>
                    <h3 className="text-base font-semibold text-[#172B3A]">
                      {cat} Tariff Schedule
                    </h3>
                    <p className="text-xs text-[#718096]">
                      Progressive consumption tiers and fixed monthly charge
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#718096] whitespace-nowrap">
                      Fixed Charge (₹):
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={isSupabaseMode}
                      value={config.fixedCharge}
                      onChange={(e) => handleFixedChargeChange(cat, Number(e.target.value))}
                      className="w-24 px-2.5 py-1.5 text-xs font-mono-tabular border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
                    />
                  </div>
                </div>

                <div className="divide-y divide-[#E5EAF0]">
                  {config.slabs.map((slab) => (
                    <div
                      key={slab.id}
                      className="py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <span className="text-xs sm:text-sm text-[#172B3A]">{slab.label}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[#718096]">₹</span>
                        <input
                          type="number"
                          min={0}
                          step={0.25}
                          disabled={isSupabaseMode}
                          value={slab.ratePerUnit}
                          onChange={(e) =>
                            handleSlabRateChange(cat, slab.id, Number(e.target.value))
                          }
                          className="w-24 px-2.5 py-1.5 text-xs font-mono-tabular text-right border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C] disabled:bg-[#F4F7F8] disabled:text-[#718096]"
                        />
                        <span className="text-xs text-[#718096] whitespace-nowrap">/ unit</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Billing Engine Simulator & 250-unit Verification */}
        <div className="space-y-5">
          <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E5EAF0]">
              <Calculator className="w-4 h-4 text-[#101C2C]" />
              <h3 className="text-sm font-semibold text-[#172B3A]">
                Tariff Calculation Simulator
              </h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#172B3A] mb-1">
                  Category
                </label>
                <select
                  value={simCategory}
                  onChange={(e) => setSimCategory(e.target.value as ConsumerCategory)}
                  className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg bg-white"
                >
                  <option value="Domestic">Domestic</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Industrial">Industrial</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#172B3A] mb-1">
                  Units Consumed (kWh)
                </label>
                <input
                  type="number"
                  min={0}
                  value={simUnits}
                  onChange={(e) => setSimUnits(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#E5EAF0] rounded-lg"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#172B3A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={simOverdue}
                  onChange={(e) => setSimOverdue(e.target.checked)}
                />
                Include ₹{activeSchedule.lateFeeFlat} overdue late fee
              </label>
            </div>

            <div className="pt-3 border-t border-[#E5EAF0] space-y-2 text-xs">
              {simResult.slabBreakdown.map((item, i) => (
                <div key={i} className="flex justify-between text-[#718096]">
                  <span>
                    {item.units} u × ₹{item.rate}
                  </span>
                  <span className="font-mono-tabular text-[#172B3A]">
                    {formatINRDecimals(item.amount)}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-[#E5EAF0] flex justify-between">
                <span className="text-[#718096]">Energy Charge</span>
                <span className="font-mono-tabular font-medium text-[#172B3A]">
                  {formatINRDecimals(simResult.energyCharge)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Fixed Charge</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(simResult.fixedCharge)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">
                  Tax ({activeSchedule.taxPercentage}%)
                </span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(simResult.taxAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#718096]">Late Fee</span>
                <span className="font-mono-tabular text-[#172B3A]">
                  {formatINRDecimals(simResult.lateFee)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E5EAF0] flex justify-between text-sm font-bold text-[#101C2C]">
                <span>Total Bill</span>
                <span className="font-mono-tabular">
                  {formatINRDecimals(simResult.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Standard 250-Unit Test Case Verification */}
          <div className="bg-white border border-[#E5EAF0] rounded-xl p-5 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#172B3A]">
                Engine Verification (Domestic 250 u)
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  verification250.passed ? 'text-[#16A34A]' : 'text-[#EF4444]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {verification250.passed ? 'Verified ₹1,155' : 'Failed'}
              </span>
            </div>
            <p className="text-xs text-[#718096] leading-relaxed">
              100×₹3 (₹300) + 100×₹4.50 (₹450) + 50×₹6 (₹300) = ₹1,050 energy + ₹50 fixed + ₹55 tax (5%) ={' '}
              <strong className="font-mono-tabular text-[#172B3A]">
                {formatINRDecimals(verification250.result.totalAmount)}
              </strong>
              .
            </p>
            <button
              type="button"
              onClick={() => {
                setSimCategory('Domestic');
                setSimUnits(250);
                setSimOverdue(false);
              }}
              className="text-xs font-semibold text-[#101C2C] hover:underline"
            >
              Load 250-unit test into simulator
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
