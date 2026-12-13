import {
  Bill,
  CategoryTariffConfig,
  ConsumerCategory,
  SlabLineItem,
  TariffSettings,
} from '../types/models';

export const DEFAULT_TARIFF_SETTINGS: TariffSettings = {
  taxPercentage: 5,
  dueDays: 15,
  lateFeeFlat: 50,
  categories: {
    Domestic: {
      category: 'Domestic',
      fixedCharge: 50,
      slabs: [
        { id: 'dom-1', label: 'First 100 units (0–100)', uptoUnits: 100, ratePerUnit: 3.0 },
        { id: 'dom-2', label: 'Next 100 units (101–200)', uptoUnits: 100, ratePerUnit: 4.5 },
        { id: 'dom-3', label: 'Next 300 units (201–500)', uptoUnits: 300, ratePerUnit: 6.0 },
        { id: 'dom-4', label: 'Above 500 units (501+)', uptoUnits: null, ratePerUnit: 8.0 },
      ],
    },
    Commercial: {
      category: 'Commercial',
      fixedCharge: 100,
      slabs: [
        { id: 'com-1', label: 'First 100 units (0–100)', uptoUnits: 100, ratePerUnit: 6.0 },
        { id: 'com-2', label: 'Remaining units (101+)', uptoUnits: null, ratePerUnit: 8.5 },
      ],
    },
    Industrial: {
      category: 'Industrial',
      fixedCharge: 200,
      slabs: [
        { id: 'ind-1', label: 'All units (Flat tariff)', uptoUnits: null, ratePerUnit: 7.5 },
      ],
    },
  },
};

export interface BillCalculationInput {
  category: ConsumerCategory;
  units: number;
  isOverdue?: boolean;
  tariffSettings?: TariffSettings;
}

export interface BillCalculationResult {
  units: number;
  category: ConsumerCategory;
  slabBreakdown: SlabLineItem[];
  energyCharge: number;
  fixedCharge: number;
  taxRate: number;
  taxAmount: number;
  lateFee: number;
  totalBeforeLateFee: number;
  totalAmount: number;
}

const roundCurrency = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

/**
 * Pure progressive slab electricity billing engine.
 * Designed to run identically in the frontend, Node scripts, or future Supabase Edge Functions.
 */
export function calculateElectricityBill({
  category,
  units,
  isOverdue = false,
  tariffSettings = DEFAULT_TARIFF_SETTINGS,
}: BillCalculationInput): BillCalculationResult {
  const safeUnits = Math.max(0, Math.floor(units));
  const categoryConfig: CategoryTariffConfig = tariffSettings.categories[category];

  let remainingUnits = safeUnits;
  const slabBreakdown: SlabLineItem[] = [];
  let energyCharge = 0;

  for (const slab of categoryConfig.slabs) {
    if (remainingUnits <= 0) break;

    const slabUnits =
      slab.uptoUnits === null ? remainingUnits : Math.min(remainingUnits, slab.uptoUnits);

    if (slabUnits > 0) {
      const slabAmount = roundCurrency(slabUnits * slab.ratePerUnit);
      slabBreakdown.push({
        label: slab.label,
        units: slabUnits,
        rate: slab.ratePerUnit,
        amount: slabAmount,
      });
      energyCharge = roundCurrency(energyCharge + slabAmount);
      remainingUnits -= slabUnits;
    }
  }

  const fixedCharge = roundCurrency(categoryConfig.fixedCharge);
  const taxRate = tariffSettings.taxPercentage / 100;
  // Tax = 5% of (Energy Charge + Fixed Charge). Never applied to late fee.
  const taxAmount = roundCurrency((energyCharge + fixedCharge) * taxRate);
  const lateFee = isOverdue ? roundCurrency(tariffSettings.lateFeeFlat) : 0;
  const totalBeforeLateFee = roundCurrency(energyCharge + fixedCharge + taxAmount);
  const totalAmount = roundCurrency(totalBeforeLateFee + lateFee);

  return {
    units: safeUnits,
    category,
    slabBreakdown,
    energyCharge,
    fixedCharge,
    taxRate,
    taxAmount,
    lateFee,
    totalBeforeLateFee,
    totalAmount,
  };
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isDateOverdue(dueDateIso: string, referenceDateIso?: string): boolean {
  const ref = referenceDateIso || new Date().toISOString().slice(0, 10);
  return ref > dueDateIso;
}

export function refreshBillOverdueStatus(
  bill: Bill,
  tariffSettings: TariffSettings = DEFAULT_TARIFF_SETTINGS,
  referenceDateIso?: string
): Bill {
  if (bill.status === 'Paid') {
    return bill;
  }

  const overdue = isDateOverdue(bill.dueDate, referenceDateIso);
  const expectedLateFee = overdue ? roundCurrency(tariffSettings.lateFeeFlat) : 0;
  const baseTotal = roundCurrency(bill.energyCharge + bill.fixedCharge + bill.taxAmount);
  const updatedTotal = roundCurrency(baseTotal + expectedLateFee);

  return {
    ...bill,
    status: overdue ? 'Overdue' : 'Pending',
    lateFee: expectedLateFee,
    totalAmount: updatedTotal,
  };
}

/**
 * Self-check helper verifying the mandatory 250-unit Domestic test case:
 * - First 100: ₹300
 * - Next 100: ₹450
 * - Next 50: ₹300
 * - Energy charge: ₹1,050
 * - Fixed charge: ₹50
 * - Tax: ₹55
 * - Total: ₹1,155
 */
export function verifyDomestic250Calculation(): {
  passed: boolean;
  result: BillCalculationResult;
} {
  const result = calculateElectricityBill({
    category: 'Domestic',
    units: 250,
    isOverdue: false,
    tariffSettings: DEFAULT_TARIFF_SETTINGS,
  });

  const passed =
    result.energyCharge === 1050 &&
    result.fixedCharge === 50 &&
    result.taxAmount === 55 &&
    result.lateFee === 0 &&
    result.totalAmount === 1155;

  return { passed, result };
}
