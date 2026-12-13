import {
  Bill,
  Complaint,
  Consumer,
  MeterReading,
  PaymentMethod,
  PaymentRecord,
  UtilitySettings,
} from '../types/models';
import {
  addDaysToIsoDate,
  calculateElectricityBill,
  DEFAULT_TARIFF_SETTINGS,
} from '../utils/billingEngine';

export const SEED_UTILITY_SETTINGS: UtilitySettings = {
  boardName: 'VOLTERRA',
  boardSubtitle: 'Electricity Management System',
  boardAddress: 'Volterra Power Distribution Bhavan, Sector 4, Bengaluru 560001',
  supportEmail: 'support@volterra.demo',
  supportPhone: '+91 80 4120 8800',
  gstin: '29AAACV4821D1Z5',
  autoApplyLateFee: true,
};

export const SEED_CONSUMERS: Consumer[] = [
  // 8 Domestic Consumers
  {
    id: 'CONS-1001',
    fullName: 'Aarav Sharma',
    email: 'consumer@volterra.demo',
    phone: '+91 98450 11234',
    address: '42 MG Road, Indiranagar, Bengaluru 560038',
    meterNumber: 'VLT-MTR-4401',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2023-04-12',
  },
  {
    id: 'CONS-1002',
    fullName: 'Priya Nair',
    email: 'priya.nair@example.in',
    phone: '+91 98402 45120',
    address: '18 Gandhi Nagar, Adyar, Chennai 600020',
    meterNumber: 'VLT-MTR-4402',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2023-06-19',
  },
  {
    id: 'CONS-1003',
    fullName: 'Rohan Deshmukh',
    email: 'rohan.deshmukh@example.in',
    phone: '+91 97654 22891',
    address: '7B Lane 5, Koregaon Park, Pune 411001',
    meterNumber: 'VLT-MTR-4403',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2023-08-05',
  },
  {
    id: 'CONS-1004',
    fullName: 'Ananya Iyer',
    email: 'ananya.iyer@example.in',
    phone: '+91 98201 66712',
    address: '304 Sea Breeze Residency, Bandra West, Mumbai 400050',
    meterNumber: 'VLT-MTR-4404',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2024-01-15',
  },
  {
    id: 'CONS-1005',
    fullName: 'Vikram Patel',
    email: 'vikram.patel@example.in',
    phone: '+91 98980 33145',
    address: '12 Gulbai Tekra, Navrangpura, Ahmedabad 380009',
    meterNumber: 'VLT-MTR-4405',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2024-03-22',
  },
  {
    id: 'CONS-1006',
    fullName: 'Meera Krishnan',
    email: 'meera.krishnan@example.in',
    phone: '+91 94471 80932',
    address: '55 Panampilly Nagar, Ernakulam, Kochi 682036',
    meterNumber: 'VLT-MTR-4406',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2024-05-10',
  },
  {
    id: 'CONS-1007',
    fullName: 'Siddharth Joshi',
    email: 'siddharth.joshi@example.in',
    phone: '+91 98290 74118',
    address: '91 Civil Lines, Ajmer Road, Jaipur 302006',
    meterNumber: 'VLT-MTR-4407',
    category: 'Domestic',
    status: 'Active',
    registrationDate: '2024-07-08',
  },
  {
    id: 'CONS-1008',
    fullName: 'Kavita Reddy',
    email: 'kavita.reddy@example.in',
    phone: '+91 98490 55821',
    address: '214 Road No. 12, Banjara Hills, Hyderabad 500034',
    meterNumber: 'VLT-MTR-4408',
    category: 'Domestic',
    status: 'Inactive',
    registrationDate: '2022-11-28',
  },

  // 4 Commercial Consumers
  {
    id: 'CONS-2001',
    fullName: 'Saffron Spice Bistro',
    email: 'accounts@saffronbistro.in',
    phone: '+91 80 4092 3100',
    address: '88 100 Feet Road, HAL 2nd Stage, Bengaluru 560038',
    meterNumber: 'VLT-MTR-6201',
    category: 'Commercial',
    status: 'Active',
    registrationDate: '2023-02-14',
  },
  {
    id: 'CONS-2002',
    fullName: 'Apex Diagnostics & Labs',
    email: 'billing@apexdiagnostics.in',
    phone: '+91 44 2815 9044',
    address: '14 Nungambakkam High Road, Chennai 600034',
    meterNumber: 'VLT-MTR-6202',
    category: 'Commercial',
    status: 'Active',
    registrationDate: '2023-09-03',
  },
  {
    id: 'CONS-2003',
    fullName: 'Metro Bookhouse & Press',
    email: 'finance@metrobookhouse.in',
    phone: '+91 20 2553 7711',
    address: '62 Fergusson College Road, Shivajinagar, Pune 411004',
    meterNumber: 'VLT-MTR-6203',
    category: 'Commercial',
    status: 'Active',
    registrationDate: '2024-02-19',
  },
  {
    id: 'CONS-2004',
    fullName: 'Lotus Wellness Studio',
    email: 'ops@lotuswellness.in',
    phone: '+91 40 2335 6120',
    address: '19 Jubilee Hills Checkpost, Hyderabad 500033',
    meterNumber: 'VLT-MTR-6204',
    category: 'Commercial',
    status: 'Active',
    registrationDate: '2024-06-25',
  },

  // 3 Industrial Consumers
  {
    id: 'CONS-3001',
    fullName: 'Deccan Precision Components',
    email: 'plant.finance@deccanprecision.in',
    phone: '+91 80 2839 4410',
    address: 'Plot 14, Peenya Industrial Area Phase II, Bengaluru 560058',
    meterNumber: 'VLT-MTR-8801',
    category: 'Industrial',
    status: 'Active',
    registrationDate: '2022-05-11',
  },
  {
    id: 'CONS-3002',
    fullName: 'Western Textiles & Dyeing',
    email: 'utilities@westerntextiles.in',
    phone: '+91 79 2583 1902',
    address: 'Plot 78, Naroda GIDC Estate, Ahmedabad 382330',
    meterNumber: 'VLT-MTR-8802',
    category: 'Industrial',
    status: 'Active',
    registrationDate: '2022-09-17',
  },
  {
    id: 'CONS-3003',
    fullName: 'Kaveri Cold Storage & Foods',
    email: 'energy@kavericold.in',
    phone: '+91 44 2625 8310',
    address: 'Survey 102, Ambattur Industrial Estate, Chennai 600058',
    meterNumber: 'VLT-MTR-8803',
    category: 'Industrial',
    status: 'Active',
    registrationDate: '2023-03-29',
  },
];

interface SeedReadingPlan {
  consumerId: string;
  startReading: number;
  monthlyUnits: Record<string, number>;
}

const READING_PLANS: SeedReadingPlan[] = [
  // Aarav Sharma: Dec 2026 is exact 250 units -> ₹1,155 (Pending)
  {
    consumerId: 'CONS-1001',
    startReading: 3250,
    monthlyUnits: {
      '2026-07': 195,
      '2026-08': 210,
      '2026-09': 185,
      '2026-10': 220,
      '2026-11': 240,
      '2026-12': 250,
    },
  },
  {
    consumerId: 'CONS-1002',
    startReading: 2100,
    monthlyUnits: {
      '2026-07': 160,
      '2026-08': 175,
      '2026-09': 155,
      '2026-10': 190,
      '2026-11': 180,
      '2026-12': 205,
    },
  },
  {
    consumerId: 'CONS-1003',
    startReading: 1840,
    monthlyUnits: {
      '2026-07': 310,
      '2026-08': 295,
      '2026-09': 280,
      '2026-10': 340,
      '2026-11': 320,
      '2026-12': 360,
    },
  },
  {
    consumerId: 'CONS-1004',
    startReading: 5120,
    monthlyUnits: {
      '2026-07': 410,
      '2026-08': 440,
      '2026-09': 390,
      '2026-10': 460,
      '2026-11': 420,
      '2026-12': 530,
    },
  },
  {
    consumerId: 'CONS-1005',
    startReading: 1420,
    monthlyUnits: {
      '2026-07': 120,
      '2026-08': 135,
      '2026-09': 140,
      '2026-10': 125,
      '2026-11': 150,
      '2026-12': 145,
    },
  },
  {
    consumerId: 'CONS-1006',
    startReading: 2790,
    monthlyUnits: {
      '2026-07': 230,
      '2026-08': 245,
      '2026-09': 220,
      '2026-10': 260,
      '2026-11': 275,
      // No Dec reading yet so admin can record a new meter reading
    },
  },
  {
    consumerId: 'CONS-1007',
    startReading: 980,
    monthlyUnits: {
      '2026-07': 95,
      '2026-08': 110,
      '2026-09': 105,
      '2026-10': 115,
      '2026-11': 130,
      '2026-12': 125, // Has reading, bill can be generated or pending
    },
  },
  {
    consumerId: 'CONS-1008',
    startReading: 4050,
    monthlyUnits: {
      '2026-07': 140,
      '2026-08': 130,
      '2026-09': 85,
    },
  },
  // Commercial
  {
    consumerId: 'CONS-2001',
    startReading: 12400,
    monthlyUnits: {
      '2026-07': 820,
      '2026-08': 860,
      '2026-09': 790,
      '2026-10': 910,
      '2026-11': 940,
      '2026-12': 980,
    },
  },
  {
    consumerId: 'CONS-2002',
    startReading: 18500,
    monthlyUnits: {
      '2026-07': 1120,
      '2026-08': 1180,
      '2026-09': 1150,
      '2026-10': 1240,
      '2026-11': 1210,
      '2026-12': 1290,
    },
  },
  {
    consumerId: 'CONS-2003',
    startReading: 8900,
    monthlyUnits: {
      '2026-07': 450,
      '2026-08': 480,
      '2026-09': 460,
      '2026-10': 510,
      '2026-11': 495,
      '2026-12': 520,
    },
  },
  {
    consumerId: 'CONS-2004',
    startReading: 6750,
    monthlyUnits: {
      '2026-07': 610,
      '2026-08': 640,
      '2026-09': 590,
      '2026-10': 670,
      '2026-11': 685,
      // No Dec reading yet
    },
  },
  // Industrial
  {
    consumerId: 'CONS-3001',
    startReading: 45200,
    monthlyUnits: {
      '2026-07': 3400,
      '2026-08': 3650,
      '2026-09': 3520,
      '2026-10': 3800,
      '2026-11': 3740,
      '2026-12': 3920,
    },
  },
  {
    consumerId: 'CONS-3002',
    startReading: 62800,
    monthlyUnits: {
      '2026-07': 4100,
      '2026-08': 4350,
      '2026-09': 4200,
      '2026-10': 4480,
      '2026-11': 4520,
      '2026-12': 4680,
    },
  },
  {
    consumerId: 'CONS-3003',
    startReading: 51400,
    monthlyUnits: {
      '2026-07': 2850,
      '2026-08': 2920,
      '2026-09': 2780,
      '2026-10': 3050,
      '2026-11': 3120,
      '2026-12': 3210,
    },
  },
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI — SIMULATED',
  'Net banking — SIMULATED',
  'Debit card — SIMULATED',
  'Credit card — SIMULATED',
];

function buildSeedDataset(): {
  readings: MeterReading[];
  bills: Bill[];
  payments: PaymentRecord[];
} {
  const readings: MeterReading[] = [];
  const bills: Bill[] = [];
  const payments: PaymentRecord[] = [];

  const consumerMap = new Map(SEED_CONSUMERS.map((c) => [c.id, c]));
  let readingSeq = 1001;
  let billSeq = 5001;
  let paymentSeq = 8001;

  for (const plan of READING_PLANS) {
    const consumer = consumerMap.get(plan.consumerId);
    if (!consumer) continue;

    let runningReading = plan.startReading;
    const months = Object.keys(plan.monthlyUnits).sort();

    for (const month of months) {
      const units = plan.monthlyUnits[month];
      const prev = runningReading;
      const curr = prev + units;
      runningReading = curr;

      const readingDate = `${month}-04`;
      const readingId = `RDG-${readingSeq++}`;

      readings.push({
        id: readingId,
        consumerId: consumer.id,
        billingMonth: month,
        previousReading: prev,
        currentReading: curr,
        unitsConsumed: units,
        readingDate,
        recordedBy: 'Volterra Field Metering',
      });

      // Leave CONS-1007 Dec 2026 reading unbilled so admin can test Bill Generation directly
      if (consumer.id === 'CONS-1007' && month === '2026-12') {
        continue;
      }

      // Determine bill dates & status
      // Reference current date is 2026-12-12
      let billDate = `${month}-05`;
      let status: Bill['status'] = 'Paid';

      if (month === '2026-12') {
        if (consumer.id === 'CONS-1001' || consumer.id === 'CONS-2001' || consumer.id === 'CONS-3001') {
          // Pending current bills (due 2026-12-20)
          billDate = '2026-12-05';
          status = 'Pending';
        } else if (consumer.id === 'CONS-1003' || consumer.id === 'CONS-2003' || consumer.id === 'CONS-3002') {
          // Overdue bills (generated 2026-11-22, due 2026-12-07 < 2026-12-12)
          billDate = '2026-11-22';
          status = 'Overdue';
        } else {
          billDate = '2026-12-02';
          status = 'Paid';
        }
      } else if (month === '2026-11' && consumer.id === 'CONS-1005') {
        // One older overdue bill for variety
        billDate = '2026-11-05';
        status = 'Overdue';
      }

      const dueDate = addDaysToIsoDate(billDate, DEFAULT_TARIFF_SETTINGS.dueDays);
      const isOverdue = status === 'Overdue';
      const calc = calculateElectricityBill({
        category: consumer.category,
        units,
        isOverdue,
        tariffSettings: DEFAULT_TARIFF_SETTINGS,
      });

      const billNumber = `VLT-${month.replace('-', '')}-${billSeq++}`;
      const billId = `BILL-${billSeq}`;

      const paidAt =
        status === 'Paid' ? `${addDaysToIsoDate(billDate, 4)}T11:24:00Z` : undefined;

      const bill: Bill = {
        id: billId,
        billNumber,
        consumerId: consumer.id,
        readingId,
        billingMonth: month,
        previousReading: prev,
        currentReading: curr,
        unitsConsumed: units,
        category: consumer.category,
        slabBreakdown: calc.slabBreakdown,
        energyCharge: calc.energyCharge,
        fixedCharge: calc.fixedCharge,
        taxRate: calc.taxRate,
        taxAmount: calc.taxAmount,
        lateFee: calc.lateFee,
        totalAmount: calc.totalAmount,
        billDate,
        dueDate,
        status,
        paidAt,
      };

      bills.push(bill);

      if (status === 'Paid' && paidAt) {
        const method = PAYMENT_METHODS[paymentSeq % PAYMENT_METHODS.length];
        payments.push({
          id: `PAY-${paymentSeq}`,
          transactionRef: `VLT-SIM-${month.replace('-', '')}-${paymentSeq}`,
          billId: bill.id,
          billNumber: bill.billNumber,
          consumerId: consumer.id,
          consumerName: consumer.fullName,
          billingMonth: month,
          amount: bill.totalAmount,
          method,
          paymentDate: paidAt,
          status: 'Success',
          note: 'Simulated demo bill payment',
        });
        paymentSeq++;
      }
    }
  }

  return { readings, bills, payments };
}

export const SEED_COMPLAINTS: Complaint[] = [
  {
    id: 'CMP-1001',
    consumerId: 'CONS-1001',
    consumerName: 'Aarav Sharma',
    category: 'Billing',
    subject: 'Verify slab calculation on recent invoice',
    description:
      'Requesting a quick confirmation of the 101–200 kWh slab rate applied on my latest domestic electricity statement.',
    status: 'Resolved',
    createdAt: '2026-11-18T10:15:00.000Z',
    updatedAt: '2026-11-19T14:30:00.000Z',
    adminNotes: 'Slab breakdown verified against standard Domestic tariff (₹3.00 / ₹4.50).',
  },
  {
    id: 'CMP-1002',
    consumerId: 'CONS-1001',
    consumerName: 'Aarav Sharma',
    category: 'Meter',
    subject: 'Digital meter display flicker during evening hours',
    description:
      'The LCD backlight on meter VLT-MTR-4401 flickers intermittently around 7 PM, though kWh readings still increment normally.',
    status: 'In Progress',
    createdAt: '2026-12-06T09:20:00.000Z',
    updatedAt: '2026-12-07T11:45:00.000Z',
    adminNotes: 'Field technician inspection scheduled for next routine meter round.',
  },
  {
    id: 'CMP-1003',
    consumerId: 'CONS-2001',
    consumerName: 'Saffron Spice Bistro',
    category: 'Power Supply',
    subject: 'Voltage fluctuation on commercial phase line',
    description:
      'Observed brief voltage dips between 12:30 PM and 1:30 PM on commercial connection CONS-2001.',
    status: 'Open',
    createdAt: '2026-12-10T08:10:00.000Z',
    updatedAt: '2026-12-10T08:10:00.000Z',
  },
  {
    id: 'CMP-1004',
    consumerId: 'CONS-1003',
    consumerName: 'Rohan Deshmukh',
    category: 'Other',
    subject: 'Update secondary SMS alert contact request',
    description:
      'Would like guidance on adding a secondary family contact number for monthly billing reminders.',
    status: 'Open',
    createdAt: '2026-12-11T15:40:00.000Z',
    updatedAt: '2026-12-11T15:40:00.000Z',
  },
];

export const INITIAL_SEED_DATA = buildSeedDataset();
