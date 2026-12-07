# MD AutoTech — B2B Automotive OEM Suspension Web Platform

> High-performance digital platform and wholesale consignment portal for **MD AutoTech**, India's premier manufacturer and supplier of two-wheeler shock absorbers and suspension systems.

---

## 📌 Executive Summary

**MD AutoTech** is an end-to-end digital B2B platform engineered for automotive dealers, regional distributors, fleet operators, and service workshops. It provides:
1. **Interactive OEM Product Catalog**: Real-time motorcycle & scooter suspension exploration across Hero, Honda, Bajaj, TVS, and Yamaha.
2. **Wholesale Quotation & Consignment Builder**: Multi-item quote cart with Minimum Order Quantity (MOQ: 50 units) enforcement and auto-calculated wholesale pricing tiers.
3. **Private Dealer Order History & Live Consignment Tracker**: Account-isolated order ledger with a 4-step dispatch pipeline stepper modal, docket tracking, and printable packing slips.
4. **Partner Portal Authentication**: Custom User ID and Email login/registration powered by Supabase Auth with B2B metadata (Business Name, Partner Category).
5. **Staff Admin & Logistics Management Suite**: PIN-authenticated backend portal featuring KPI analytics, parameter-based reporting (regional, brand, transporter metrics), order dispatch workflow, and live warehouse inventory SKU management.

---

## 🛠️ Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Frontend Framework** | React 19 (`react`, `react-dom`) | Modern component architecture, functional hooks, concurrent features |
| **Build Tool & Bundler** | Vite 6 | Ultra-fast HMR, ES modules, optimized chunking |
| **Language** | TypeScript (~5.8) | Strict type safety across orders, inventory, and authentication |
| **Styling & Design System** | Tailwind CSS v4 | High-performance CSS engine with custom utility classes & responsive tokens |
| **Database & Cloud Backend** | Supabase (PostgreSQL 15+) | Cloud database, Row-Level Security (RLS), real-time updates |
| **Authentication** | Supabase Auth (GoTrue) | JWT session management, email aliases, custom user metadata |
| **Icons & Typography** | Lucide React | Modern vector icon system |
| **Animation & Transitions** | Motion & CSS Keyframes | Smooth entry transitions, stepper animations, modal backdrops |

---

## 🏛️ Application Architecture & Navigation

```mermaid
flowchart TD
    App[App.tsx Root State & Router] --> Header[Sticky Header & Mobile Drawer]
    App --> Home[Tab: Home / Manufacturer Showcase]
    App --> Products[Tab: Products Catalog]
    App --> Quality[Tab: Quality Assurance & Testing]
    App --> Orders[Tab: Orders & Consignment Tracking]
    App --> About[Tab: About Us & Factory Overview]
    App --> Auth[Tab: B2B Partner Portal Auth]
    App --> Admin[Tab: Staff Admin Portal PIN-Protected]
    App --> QuoteModal[Global Wholesale Quote Cart Modal]
    App --> Footer[Footer & Quick Links]

    Home --> Hero[Hero Video Banner]
    Home --> B2B[B2B Partner Advantages]
    Home --> Suspension[Exploded Suspension Architecture]
    Home --> Fitment[Find Your Part Tool]
    Home --> Marquee[Brand Logo Marquee]
    Home --> Vision[Corporate Vision & Mission]

    Orders --> UserOrders[Private Account-Isolated Orders Ledger]
    UserOrders --> TrackingModal[Live Consignment Stepper Popup Modal]

    Admin --> AdminDash[Executive Dashboard KPIs]
    Admin --> AdminOrders[Live Orders & Dispatch Pipeline]
    Admin --> AdminInventory[Warehouse Stock & SKU Management]
    Admin --> AdminStats[Multi-Parameter Business Analytics]
```

---

## 📁 Project Structure

```text
md-autotech/
├── public/                      # Static assets, branding, and OEM images
│   ├── MD AUTOTECH (1).png      # Primary high-resolution corporate logo
│   └── ...                      # Product thumbnails, badges, icons
├── src/
│   ├── components/              # Modular UI components
│   │   ├── AboutUs.tsx          # Factory credentials, manufacturing plant history
│   │   ├── AdminPortal.tsx      # PIN-protected staff admin & analytics dashboard
│   │   ├── AuthPage.tsx         # Full-screen B2B partner sign-in & registration
│   │   ├── B2BPartnersSection.tsx# Trade tiers (Distributor, Dealer, Workshop, Fleet)
│   │   ├── BrandLogoMarquee.tsx # Infinite sliding marquee of compatible OEM brands
│   │   ├── CorporateVisionMission.tsx # Corporate quality philosophy & vision
│   │   ├── FindYourPart.tsx     # 2-wheeler brand/model suspension lookup tool
│   │   ├── Footer.tsx           # Footer, address, direct WhatsApp, site map
│   │   ├── Header.tsx           # Sticky responsive navigation bar & mobile drawer
│   │   ├── HeroVideoBanner.tsx  # Hero banner with industrial video background
│   │   ├── ManufacturingCapabilities.tsx # Precision engineering & plant equipment
│   │   ├── ProductCatalog.tsx   # Filterable wholesale parts catalog with search
│   │   ├── QualityAssurance.tsx # 6-stage testing protocols & ISO quality standards
│   │   ├── QuoteBuilder.tsx     # Wholesale quotation calculator & order placement
│   │   ├── ScrollReveal.tsx     # Intersection observer animation wrapper
│   │   ├── SuspensionOverview.tsx # Technical suspension anatomy & damping mechanics
│   │   └── UserOrdersPage.tsx   # Private order history & live tracking modal
│   ├── lib/
│   │   ├── adminService.ts      # Cloud Supabase & LocalStorage data layer
│   │   └── supabase.ts          # Supabase client instantiation & credentials check
│   ├── data.ts                  # Comprehensive catalogue database of suspension SKUs
│   ├── types.ts                 # TypeScript interfaces and type definitions
│   ├── App.tsx                  # Root application component & tab controller
│   ├── index.css                # Global Tailwind CSS directives & custom themes
│   └── main.tsx                 # React DOM mount point
├── supabase-schema.sql          # Production SQL schema script for Supabase
├── index.html                   # HTML entry point with metadata & fonts
├── package.json                 # Project dependencies and npm scripts
├── tsconfig.json                # TypeScript compiler configuration
└── vite.config.ts               # Vite configuration with Tailwind CSS plugin
```

---

## 🔐 Key Features & Workflows

### 1. B2B Partner Authentication (`AuthPage.tsx`)
- **Full Viewport Centered**: Styled to take exact screen height (`min-h-screen`) with vertical centering for high-end SaaS feel.
- **Dual Login Support**: Supports logging in via standard Email or custom User ID (e.g. `sai_motors` automatically aliases to `sai_motors@portal.mdautotech.com`).
- **Partner Metadata**: Collects Business Name and Partner Category (Dealer, Distributor, Retailer, Workshop, Fleet) upon registration and saves to `user_metadata`.
- **Session Persistence**: Listens to Supabase `onAuthStateChange` to maintain persistent sessions across page reloads.

### 2. Private Orders Ledger & Consignment Tracking (`UserOrdersPage.tsx`)
- **Strict Data Isolation**: Guarantees that dealers **only see their own orders**:
  - Filtered by authenticated `currentUser.email`, custom username, registered business name, and account order ID set.
  - New partners with no placed orders see an empty state for their business, preventing any exposure of other companies' orders.
- **Guest Protection**: Unauthenticated visitors cannot view any other company's order book. They are prompted to sign in, or can look up a single order by typing its exact Order Number into the lookup bar.
- **Compact Live Tracking Modal Popup**:
  - Does **not** obstruct the page by default.
  - Opens in a clean, smaller-sized modal (`max-w-xl`) when the dealer clicks the **Track** button or Order Number.
  - Visual 4-Step Stepper: *1. Quote Placed* $\rightarrow$ *2. Order Verified* $\rightarrow$ *3. Dispatched* $\rightarrow$ *4. Delivered*.
  - Transporter waybill docket with 1-click clipboard copy.
  - Direct 1-click **Print Packing Slip** and **WhatsApp Logistics Chat**.

### 3. Wholesale Quotation Cart (`QuoteBuilder.tsx`)
- **Minimum Order Quantity (MOQ)**: Enforces wholesale volumes (default MOQ: 50 units/item).
- **Auto-Fill Partner Data**: Automatically infers customer name, business entity, verified email, and phone from the active Supabase session.
- **Direct Dual Persistence**: Submits order directly to Supabase cloud table `public.orders`, updates local cache, and assigns order ID to current partner session.

### 4. Staff Admin & Logistics Management Portal (`AdminPortal.tsx`)
- **PIN-Protected Access**: Secured behind admin PIN verification with persistent session storage.
- **Order Dispatch Workflow**: Assign courier/transporter (e.g. VRL Logistics, Safexpress, TCI Freight), enter tracking/docket waybill number, attach dispatch notes, and transition status from `pending` to `dispatched` or `delivered`.
- **Live Inventory SKU Management**: Real-time stock levels, low-stock threshold triggers, wholesale unit rates, and instant SKU creation.
- **Multi-Parameter Business Statistics (`stats` view)**:
  - Time range selector: *All Time*, *Last 30 Days*, *Last 7 Days*.
  - Filter by parameter:
    - **By Compatible Brand**: Demand breakdown across Hero, Honda, Bajaj, TVS, Yamaha.
    - **By Delivery Region / Destination**: Volume distribution across Pune, Ahmedabad, Kolhapur, Nashik, etc.
    - **By Warehouse Stock**: High-turnover parts vs. low-stock alerts.
    - **By Logistics Carrier**: Consignment allocation between VRL, Safexpress, and local freight.

---

## 🗄️ Supabase Cloud Database Schema

The database runs on PostgreSQL via Supabase. To initialize or verify your cloud database, run the following SQL in your **Supabase SQL Editor**:

```sql
-- 1. ORDERS TABLE
CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    "orderNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "companyName" TEXT,
    email TEXT,
    phone TEXT NOT NULL,
    city TEXT,
    "businessType" TEXT,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    "totalUnits" INTEGER NOT NULL DEFAULT 0,
    "estimatedValue" NUMERIC NOT NULL DEFAULT 0,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "dispatchedAt" TIMESTAMP WITH TIME ZONE,
    "trackingNumber" TEXT,
    "transporterName" TEXT,
    notes TEXT
);

-- 2. INVENTORY TABLE
CREATE TABLE IF NOT EXISTS public.inventory (
    id TEXT PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "partNo" TEXT NOT NULL,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL,
    "currentStock" INTEGER NOT NULL DEFAULT 0,
    "minThreshold" INTEGER NOT NULL DEFAULT 80,
    "unitCost" NUMERIC NOT NULL DEFAULT 0,
    "wholesalePrice" NUMERIC NOT NULL DEFAULT 0,
    "lastUpdated" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    location TEXT
);

-- 3. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read-write for orders" ON public.orders;
CREATE POLICY "Allow public read-write for orders" ON public.orders FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read-write for inventory" ON public.inventory;
CREATE POLICY "Allow public read-write for inventory" ON public.inventory FOR ALL USING (true) WITH CHECK (true);

-- 4. GRANT TABLE ACCESS PRIVILEGES
GRANT ALL ON TABLE public.orders TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.inventory TO anon, authenticated, service_role;
```

---

## ⚙️ Environment Variables

Create or update a `.env` file in the project root:

```env
# Supabase Configuration
VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>

# Optional Gemini API Key (if generative assistant features are enabled)
GEMINI_API_KEY=<your-gemini-api-key>
```

> **Note**: Even if Supabase keys are temporarily omitted, the platform automatically provides seamless local storage fallback mode for presentation and development without crashing.

---

## 🚀 Getting Started & Scripts

### Prerequisites
- Node.js 18.x or later
- npm or yarn

### Installation
```bash
# 1. Install dependencies
npm install

# 2. Run local development server (with HMR)
npm run dev

# 3. Type-check and lint
npm run lint

# 4. Compile optimized production build
npm run build

# 5. Preview production build locally
npm run preview
```

---

## 🏭 Corporate Information

- **Company Name**: MD AutoTech (Suspension Systems)
- **Facility Address**: Roongta Central Park, Dwarka, Nashik - 422001, Maharashtra, India
- **Direct Logistics Desk**: `+91 70307 27770`
- **Email Contact**: `contact@mdautotech.com`
- **OEM Compatibility**: Hero MotoCorp, Honda Motorcycle, Bajaj Auto, TVS Motors, Yamaha India
