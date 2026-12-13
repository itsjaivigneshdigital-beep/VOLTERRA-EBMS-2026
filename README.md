VOLTERRA — Electricity Bill Management System
An enterprise-grade utility management, progressive slab billing, meter reading, and consumer self-service portal.
Designed and developed as a comprehensive engineering project simulating an Indian state power distribution corporation (DISCOM) IT infrastructure.
1. Project Overview
VOLTERRA is a modern, responsive web application built to streamline power utility operations, consumer billing cycles, and grievance redressal. The platform provides an end-to-end digital lifecycle: from consumer onboarding and monthly meter reading logging, to dynamic progressive slab tariff calculations, simulated bill settlements, digital receipt generation, and executive analytics.
The system is architected with dual-mode operational support:
Supabase Mode (Live Cloud Database & Auth): Connects to a managed PostgreSQL database with Row Level Security (RLS) and authenticated user sessions.
Demo Mode (Zero-Config Browser Persistence): Runs completely offline using localStorage, pre-loaded with realistic state electricity board seed data for immediate demonstration.
2. Problem Statement & Objectives
Problem Statement
Traditional utility billing workflows rely heavily on manual ledger entries, physical bill delivery, and offline payment queues. This results in:
High operational overhead and human entry error in meter readings.
Lack of transparent tariff calculation and slab breakdown visibility for consumers.
Delayed payment reconciliation and lost settlement tracking.
Absence of real-time managerial insights into electricity demand and revenue arrears.
Project Objectives
Automated Billing Pipeline: Compute accurate energy charges using category-specific multi-tier slab formulas, fixed charges, electricity duty (tax), and overdue late fees.
Role-Based Access Control: Strict segregation between Board Administrative Officers and Electricity Consumers.
Simulated Payment Settlement: Provide an instant, frictionless digital payment simulator supporting UPI, Credit Card, and Net Banking with idempotent transaction recording and PDF-ready receipts.
Executive Analytics: Equip utility managers with period-filtered revenue trends, connection type distributions, consumption comparisons, and CSV export capabilities.
Reliability & Data Isolation: Guarantee client input validation, prevent duplicate bill generation or payment double-spending, and maintain account privacy.
3. System Architecture & User Roles
The application strictly separates administrative capabilities from consumer self-service.
Code
┌──────────────────────────────────────────────────────────────┐
│                    VOLTERRA Core Engine                      │
│     (React 19 · TypeScript · Vite · Tailwind CSS v4)         │
└──────────────────────────────┬───────────────────────────────┘
                               │
       ┌───────────────────────┴───────────────────────┐
       ▼                                               ▼
┌──────────────────────────────┐       ┌──────────────────────────────┐
│         Admin Portal         │       │       Consumer Portal        │
├──────────────────────────────┤       ├──────────────────────────────┤
│ • Executive Dashboard        │       │ • Consumer Overview          │
│ • Consumer Registry          │       │ • My Profile & Connection    │
│ • Meter Reading Entry        │       │ • Current & Previous Bills   │
│ • Progressive Bill Generator │       │ • Consumption History (kWh)  │
│ • Tariff Management Schedule │       │ • Simulated Bill Settlement  │
│ • Settlement Ledger          │       │ • Digital Receipts Archive   │
│ • Analytical Reports & CSV   │       │ • Grievance Complaint Filing │
│ • Complaints Review Desk     │       │ • Alert & Reminder Feed      │
│ • Utility Board Settings     │       │                              │
└──────────────────────────────┘       └──────────────────────────────┘
Role 1: Board Administrator (admin)
Executive Dashboard: High-level KPIs including active connections, total revenue collected, outstanding arrears, overdue bills, and monthly consumption.
Consumer Management: Register new consumers across Domestic, Commercial, and Industrial categories with auto-sequenced consumer numbers and assigned meter serials.
Meter Reading Entry: Input current readings with strict validation ensuring current readings cannot be lower than previous readings.
Bill Generation: Generate official utility bills with one-click calculation, automatic due-date assignment, and duplicate prevention.
Tariff Administration: Inspect board slab rates and fixed charges (editable in Demo Mode).
Payment Verification: Review incoming settlements, inspect transaction references, and print official duplicate receipts.
Reports & Export: Filter billing and revenue records across Monthly, Quarterly, and Yearly periods with one-click CSV export.
Grievance Resolution: Triage consumer complaints across Billing, Meter, Power Supply, and Other categories, updating statuses from Open to In Progress or Resolved.
Role 2: Electricity Consumer (consumer)
Self-Service Dashboard: Real-time snapshot of active connection, current pending bill amount, quick-pay access, and recent payment status.
Profile Management: View registered connection parameters (meter number, category, email, service address).
Current & Previous Bills: Inspect detailed billing statements with transparent breakdown of consumed units across slab tiers.
Simulated Payment Gateway: Select preferred digital payment instruments (UPI, Credit Card, Net Banking) to simulate instant settlement.
Receipts & Invoices: Download and print official payment receipts with unique transaction references (VLT-SIM-...).
Grievance Redressal: Lodge service complaints and track updates from board administrators.
In-App Notifications: Receive alerts for newly generated bills, due-date warnings, overdue notices, and payment receipts.
4. Progressive Slab Tariff Model
Bills are calculated deterministically using the progressive tier algorithm implemented in src/utils/billingEngine.ts:
1. Domestic Category
Tier 1 (0 – 100 kWh): ₹0.00 / unit (Government Lifeline Subsidy)
Tier 2 (101 – 200 kWh): ₹2.25 / unit
Tier 3 (201 – 400 kWh): ₹4.50 / unit
Tier 4 (> 400 kWh): ₹6.50 / unit
Fixed Monthly Charge: ₹50.00
2. Commercial Category
Tier 1 (0 – 100 kWh): ₹5.00 / unit
Tier 2 (101 – 300 kWh): ₹7.50 / unit
Tier 3 (> 300 kWh): ₹9.50 / unit
Fixed Monthly Charge: ₹150.00
3. Industrial Category
Tier 1 (0 – 500 kWh): ₹6.50 / unit
Tier 2 (501 – 1500 kWh): ₹8.00 / unit
Tier 3 (> 1500 kWh): ₹9.50 / unit
Fixed Monthly Charge: ₹350.00
General Rules
Electricity Duty / Tax: 5% applied to Total Energy Charges + Fixed Charges.
Late Payment Fee: Flat ₹50.00 surcharge automatically applied if unpaid past the due date (15-day default cycle).
5. Technology Stack
Based on the actual project dependencies and source architecture:
Core Framework: React 19 (react, react-dom)
Language: TypeScript (Strict type safety, models in src/types/models.ts)
Build Tool & Dev Server: Vite 8 with @vitejs/plugin-react
Styling & Design System: Tailwind CSS v4 (@tailwindcss/vite, @import "tailwindcss";)
Icons: Lucide React (lucide-react)
Data Visualization & Charts: Recharts (Revenue trends, consumption bar charts, category distribution pies)
Database & Cloud Auth: @supabase/supabase-js (PostgreSQL client, session handling, RLS querying)
Local Persistence: Browser localStorage service (src/services/storageService.ts) with versioned snapshots
6. Project Structure
Code
volterra/
├── .env.example               # Safe environment variable template
├── index.html                 # Application HTML shell with Volterra meta
├── metadata.json              # AI Studio configuration manifest
├── package.json               # Scripts and dependency specifications
├── tsconfig.json              # TypeScript compilation configuration
├── vite.config.ts             # Vite build and plugin setup
└── src/
    ├── main.tsx               # Client entry point
    ├── App.tsx                # Main workspace shell, routing & access guards
    ├── index.css              # Global styling & Tailwind v4 directive
    ├── assets/                # Branding assets & SVG logo marks
    ├── components/            # Reusable UI elements
    │   ├── BillDocumentModal.tsx    # Printable bill statement modal
    │   ├── ConfirmDialog.tsx        # Accessible confirmation dialog
    │   ├── NotificationsPanel.tsx   # In-app notification and alert center
    │   ├── ReceiptDocumentModal.tsx # Printable payment receipt modal
    │   ├── StatusIndicator.tsx      # Semantic status badges
    │   └── ToastContainer.tsx       # System feedback toast manager
    ├── data/
    │   └── seedData.ts              # Pre-seeded domestic, commercial, industrial data
    ├── hooks/
    │   └── useVolterraStore.tsx     # Central application context & state store
    ├── layouts/
    │   └── PortalLayout.tsx         # Responsive sidebar & top navigation shell
    ├── lib/
    │   └── supabase.js              # Supabase client helpers & RPC operations
    ├── pages/
    │   ├── LoginPage.tsx            # Multi-mode sign-in portal
    │   ├── admin/                   # Administrative route views
    │   │   ├── AdminComplaintsPage.tsx
    │   │   ├── AdminDashboardPage.tsx
    │   │   ├── AdminSettingsPage.tsx
    │   │   ├── BillGenerationPage.tsx
    │   │   ├── ConsumersPage.tsx
    │   │   ├── MeterReadingsPage.tsx
    │   │   ├── PaymentsManagementPage.tsx
    │   │   ├── ReportsPage.tsx
    │   │   └── TariffManagementPage.tsx
    │   └── consumer/                # Consumer self-service route views
    │       ├── ConsumerBillsPage.tsx
    │       ├── ConsumerComplaintsPage.tsx
    │       ├── ConsumerDashboardPage.tsx
    │       ├── ConsumerPayBillPage.tsx
    │       ├── ConsumerProfilePage.tsx
    │       ├── ConsumerReadingsPage.tsx
    │       └── ConsumerReceiptsPage.tsx
    ├── services/
    │   └── storageService.ts        # Browser localStorage serialization layer
    ├── types/
    │   └── models.ts                # TypeScript entity contracts and interfaces
    └── utils/
        ├── adminAnalytics.ts        # Analytical aggregation & KPI computations
        ├── billingEngine.ts         # Progressive slab billing calculation engine
        ├── formatters.ts            # Currency (INR ₹), date, and kWh number formatters
        └── notificationsEngine.ts   # Rule-based alert and notification engine
7. Installation & Setup Instructions
Follow these steps to run VOLTERRA locally:
Prerequisites
Node.js (Version 18.x or 20.x recommended)
npm or bun package manager
Step 1: Clone the Repository
Bash
git clone <repository-url>
cd volterra
Step 2: Install Dependencies
Bash
npm install
Step 3: Configure Environment Variables
Copy the safe .env.example file to create a local .env file:
Bash
cp .env.example .env
Open .env and configure your credentials if connecting to Supabase:
Env
# Optional Gemini AI API key (if leveraging AI extensions)
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Application host URL
APP_URL="http://localhost:3000"

# Supabase Public Configuration (Leave blank to use Demo Mode)
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-key"
Note: If VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are left unconfigured, VOLTERRA automatically operates in Demo Mode, utilizing browser localStorage with full interactive capabilities.
Step 4: Run the Development Server
Bash
npm run dev
The application will launch on http://localhost:3000.
Step 5: Build for Production
To generate an optimized production bundle:
Bash
npm run build
Step 6: Code Quality & Type Check
Verify TypeScript integrity without compiling:
Bash
npm run lint
8. Pre-Configured Demo Credentials
In Demo Mode, you can instantly log in using the quick-access buttons on the login screen or by entering the following credentials:
Role	Email	Password	Scope
Board Administrator	admin@volterra.gov.in	Any password	Full DISCOM Management & Billing
Domestic Consumer	cons1001@volterra.gov.in	Any password	Residential Meter (CONS-1001)
Commercial Consumer	cons2001@volterra.gov.in	Any password	Business Meter (CONS-2001)
Industrial Consumer	cons3001@volterra.gov.in	Any password	High-Tension Factory (CONS-3001)
9. Important Limitations & Project Boundaries
For academic and evaluation purposes, please note the intentional design constraints of this system:
Simulated Payments:
All payment operations (UPI QR, Credit/Debit Cards, Net Banking) are simulated transactions. No real financial transfers occur, and no actual payment gateway APIs (e.g., Stripe, Razorpay) are connected. Transaction references (VLT-SIM-...) are generated locally or persisted to Supabase as audit records.
Demo Mode vs. Supabase Mode Feature Availability:
Tariff Editing: Editable in Demo Mode (persisted to localStorage). In Supabase Mode, tariffs are safely displayed in read-only mode because the standard utility schema does not provision an editable tariffs table.
Consumer Complaints: Supported in Demo Mode. Supabase Mode displays a notice indicating complaints require a custom table extension not present in the base schema.
Data Scoping in Supabase Mode:
When signed in as a consumer in Supabase Mode, the interface strictly isolates records to the linked consumer profile. If an authenticated user does not have a linked utility consumer record, a privacy protection banner is displayed, and no unauthorized consumer data is revealed.
10. Security & Ethical Engineering Notes
Credential Safety: Never commit .env, .env.local, or Supabase service_role private keys to version control. The client application only utilizes the public publishable anon key (VITE_SUPABASE_PUBLISHABLE_KEY).
Input Validation: All forms (consumer registration, meter reading input, tariff adjustment) enforce client-side constraints against negative numbers, non-finite values, and malformed emails.
Concurrency & Idempotency: Bill generation and payment submissions feature in-flight execution locks to eliminate race conditions and prevent accidental double-billing or duplicate payments.
11. License
This project is developed for educational and academic engineering demonstration purposes.
All rights reserved © 2026 VOLTERRA Power Distribution Corporation.
