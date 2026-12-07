-- =========================================================
-- MD AUTOTECH SUPABASE CLOUD DATABASE SCHEMA
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard/project/zcphthcilrtuyvznxwra/sql)
-- =========================================================

-- 1. ORDERS & QUOTES TABLE
CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    user_id TEXT,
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

-- Ensure user_id exists if table was already created earlier
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders (user_id);

-- 2. INVENTORY & WAREHOUSE TABLE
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

-- 3. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

-- 4. POLICIES (Allow authenticated users and app frontend to manage orders & stock)
DROP POLICY IF EXISTS "Allow public read-write for orders" ON public.orders;
CREATE POLICY "Allow public read-write for orders" ON public.orders FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read-write for inventory" ON public.inventory;
CREATE POLICY "Allow public read-write for inventory" ON public.inventory FOR ALL USING (true) WITH CHECK (true);

-- 5. GRANT TABLE ACCESS PRIVILEGES TO SUPABASE ROLES
GRANT ALL ON TABLE public.orders TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.inventory TO anon, authenticated, service_role;

-- 6. ENABLE SUPABASE REALTIME FOR LIVE ADMIN ORDER ALERTS
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
