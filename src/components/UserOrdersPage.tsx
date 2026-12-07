/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Package,
  Truck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Copy,
  Check,
  FileText,
  ChevronRight,
  ArrowRight,
  Printer,
  RefreshCw,
  User,
  Phone,
  MapPin,
  Calendar,
  MessageSquare,
  Sparkles,
  ExternalLink,
  X,
  Edit3,
  XCircle,
} from 'lucide-react';
import { AdminOrder, AdminOrderItem, OrderStatus } from '../types';
import { fetchAdminOrders, updateOrderDetails } from '../lib/adminService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface UserOrdersPageProps {
  onOpenQuoteModal?: (productName?: string) => void;
  onNavigateProducts?: () => void;
  onNavigateAuth?: () => void;
  onAddToCart?: (productId: string, quantity?: number) => void;
}

export default function UserOrdersPage({
  onOpenQuoteModal,
  onNavigateProducts,
  onNavigateAuth,
  onAddToCart,
}: UserOrdersPageProps) {
  // Current logged in user from Supabase
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userLoaded, setUserLoaded] = useState(false);

  // Orders State
  const [allOrders, setAllOrders] = useState<AdminOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'dispatched' | 'delivered'>('all');

  // Currently focused order for tracking modal popup (null by default; opens ONLY on clicking Track)
  const [trackingModalOrder, setTrackingModalOrder] = useState<AdminOrder | null>(null);

  // Edit pending order modal state
  const [editingOrder, setEditingOrder] = useState<AdminOrder | null>(null);
  const [editItems, setEditItems] = useState<AdminOrderItem[]>([]);
  const [editCity, setEditCity] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Copy feedback
  const [copiedDocket, setCopiedDocket] = useState<string | null>(null);

  // Check auth
  useEffect(() => {
    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        setCurrentUser(session?.user || null);
        setUserLoaded(true);
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setCurrentUser(session?.user || null);
      });

      return () => subscription.unsubscribe();
    } else {
      setUserLoaded(true);
    }
  }, []);

  // Fetch orders from database / storage
  const loadOrders = async () => {
    setIsRefreshing(true);
    try {
      const orders = await fetchAdminOrders();
      setAllOrders(orders);
    } catch (err) {
      console.error('Failed to load user orders:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadOrders();

    // Listen for order updates in real-time
    const handleUpdate = () => loadOrders();
    window.addEventListener('md_orders_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('md_orders_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  // 1. Isolate orders strictly to the current logged in partner or session
  const userOrders = useMemo(() => {
    if (!userLoaded) return [];

    // 1. When a Partner is logged in:
    if (currentUser) {
      const userEmail = (currentUser.email || '').toLowerCase().trim();
      const userBusinessName = (currentUser.user_metadata?.businessName || '').toLowerCase().trim();
      const userUsername = (currentUser.user_metadata?.username || currentUser.user_metadata?.userId || '').toLowerCase().trim();
      const userPhone = (currentUser.user_metadata?.phone || '').trim();

      // Retrieve locally saved order IDs placed by this user
      const storedIds = new Set<string>();
      try {
        const raw = localStorage.getItem(`md_user_orders_${currentUser.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((id: string) => storedIds.add(id));
          }
        }
      } catch (e) {}

      return allOrders.filter((ord) => {
        // Primary: user_id column match (works across any browser/device)
        if (ord.user_id && ord.user_id === currentUser.id) return true;

        // Matched by order ID stored for this user session
        if (storedIds.has(ord.id) || storedIds.has(ord.orderNumber)) return true;

        // Direct email match
        if (userEmail && ord.email && ord.email.toLowerCase().trim() === userEmail) return true;

        // Username / custom user ID in email (e.g. username@portal.mdautotech.com)
        if (userUsername && ord.email && ord.email.toLowerCase().includes(userUsername)) return true;

        // Exact business name or customer name match
        if (
          userBusinessName &&
          ((ord.companyName && ord.companyName.toLowerCase().trim() === userBusinessName) ||
           (ord.customerName && ord.customerName.toLowerCase().trim() === userBusinessName))
        ) {
          return true;
        }

        // Phone number match
        if (userPhone && ord.phone && ord.phone.trim() === userPhone) return true;

        // Direct userId property if saved
        if ((ord as any).userId && (ord as any).userId === currentUser.id) return true;

        return false;
      });
    }

    // 2. When visitor is a Guest / NOT logged in:
    // Only show orders placed in this specific browser session
    const guestStoredIds = new Set<string>();
    try {
      const raw = localStorage.getItem('md_guest_order_ids');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((id: string) => guestStoredIds.add(id));
        }
      }
    } catch (e) {}

    if (guestStoredIds.size > 0) {
      return allOrders.filter((ord) => guestStoredIds.has(ord.id) || guestStoredIds.has(ord.orderNumber));
    }

    // If guest explicitly typed an Order # (e.g. MD-ORD-XXXX), docket, or phone in the search bar:
    if (searchQuery.trim().length >= 3) {
      const q = searchQuery.toLowerCase().trim();
      return allOrders.filter(
        (ord) =>
          ord.orderNumber.toLowerCase().includes(q) ||
          (ord.trackingNumber && ord.trackingNumber.toLowerCase().includes(q)) ||
          (ord.phone && ord.phone.includes(q))
      );
    }

    // Default for guest with no search: return empty array so NO other companies' orders are leaked!
    return [];
  }, [allOrders, currentUser, userLoaded, searchQuery]);

  // Close tracking modal if the currently tracked order is removed
  useEffect(() => {
    if (trackingModalOrder && !userOrders.some((o) => o.id === trackingModalOrder.id)) {
      setTrackingModalOrder(null);
    }
  }, [userOrders, trackingModalOrder]);

  // Filter orders by search & status from user's isolated orders
  const filteredOrders = useMemo(() => {
    return userOrders.filter((ord) => {
      // Status filter
      if (statusFilter !== 'all' && ord.status !== statusFilter) {
        return false;
      }

      // Search query (Order #, customer, city, tracking #, item name, partNo)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchNumber = ord.orderNumber.toLowerCase().includes(q);
        const matchCustomer = ord.customerName.toLowerCase().includes(q) || (ord.companyName && ord.companyName.toLowerCase().includes(q));
        const matchCity = ord.city && ord.city.toLowerCase().includes(q);
        const matchTracking = ord.trackingNumber && ord.trackingNumber.toLowerCase().includes(q);
        const matchTransporter = ord.transporterName && ord.transporterName.toLowerCase().includes(q);
        const matchPhone = ord.phone && ord.phone.includes(q);
        const matchItems = ord.items.some(
          (it) => it.name.toLowerCase().includes(q) || it.partNo.toLowerCase().includes(q)
        );

        return matchNumber || matchCustomer || matchCity || matchTracking || matchTransporter || matchPhone || matchItems;
      }

      return true;
    });
  }, [userOrders, statusFilter, searchQuery]);

  const handleCopyDocket = (docket: string) => {
    navigator.clipboard.writeText(docket);
    setCopiedDocket(docket);
    setTimeout(() => setCopiedDocket(null), 2000);
  };

  const handleOpenEdit = (order: AdminOrder) => {
    setEditingOrder(order);
    setEditItems(order.items.map((it) => ({ ...it })));
    setEditCity(order.city || '');
    setEditMessage(order.message || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setEditSaving(true);
    try {
      const sanitizedItems = editItems.filter((it) => it.quantity > 0);
      if (sanitizedItems.length === 0) return;

      const newTotalUnits = sanitizedItems.reduce((sum, it) => sum + it.quantity, 0);
      const newEstimatedValue = sanitizedItems.reduce(
        (sum, it) => sum + it.quantity * (it.unitPrice || 420),
        0
      );

      await updateOrderDetails(editingOrder.id, {
        items: sanitizedItems,
        totalUnits: newTotalUnits,
        estimatedValue: newEstimatedValue,
        city: editCity.trim() || 'Central Warehouse Direct',
        message: editMessage.trim(),
      });
      await loadOrders();
      setEditingOrder(null);
    } finally {
      setEditSaving(false);
    }
  };

  const handleCancelOrder = async (order: AdminOrder) => {
    if (order.status !== 'pending') return;
    const confirmed = window.confirm(
      `Cancel pending order ${order.orderNumber} (${order.totalUnits} units)? This cannot be undone.`
    );
    if (!confirmed) return;

    await updateOrderDetails(order.id, {
      status: 'cancelled',
      notes: 'Cancelled by partner prior to factory dispatch',
    });
    if (trackingModalOrder?.id === order.id) {
      setTrackingModalOrder(null);
    }
    await loadOrders();
  };

  const handlePrintSlip = (order: AdminOrder) => {
    const printWin = window.open('', '_blank');
    if (!printWin) return;

    const taxableSubtotal = order.items.reduce(
      (sum, it) => sum + it.quantity * (it.unitPrice || 420),
      0
    );
    const destLower = (order.city || '').toLowerCase();
    const isIntraState =
      !destLower ||
      destLower.includes('maharashtra') ||
      destLower.includes('nashik') ||
      destLower.includes('pune') ||
      destLower.includes('mumbai') ||
      destLower.includes('kolhapur') ||
      destLower.includes('nagpur') ||
      destLower.includes('thane') ||
      destLower.includes('aurangabad');

    const cgst = isIntraState ? Math.round(taxableSubtotal * 0.09) : 0;
    const sgst = isIntraState ? Math.round(taxableSubtotal * 0.09) : 0;
    const igst = !isIntraState ? Math.round(taxableSubtotal * 0.18) : 0;
    const grandTotal = taxableSubtotal + cgst + sgst + igst;
    const invoiceNo = `PI-${order.orderNumber.replace('MD-ORD-', '')}`;

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>GST Proforma Invoice - ${invoiceNo} (${order.orderNumber})</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 36px; color: #0f172a; line-height: 1.45; }
            .top-bar { border-bottom: 3px solid #dc2626; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; }
            .brand { font-size: 24px; font-weight: 900; letter-spacing: -0.5px; color: #0f172a; }
            .doc-title { font-size: 16px; font-weight: 900; color: #dc2626; text-transform: uppercase; letter-spacing: 0.5px; }
            .badge { background: #fef2f2; color: #dc2626; font-size: 11px; font-family: monospace; font-weight: 700; padding: 3px 8px; border-radius: 4px; border: 1px solid #fecaca; display: inline-block; margin-top: 4px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
            .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; font-size: 12px; }
            .box h4 { margin: 0 0 6px; font-size: 10px; font-family: monospace; text-transform: uppercase; color: #64748b; letter-spacing: 0.6px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background: #0f172a; color: white; text-align: left; padding: 8px 10px; font-size: 10px; text-transform: uppercase; font-family: monospace; }
            td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
            .num { text-align: right; font-family: monospace; }
            .summary { width: 320px; margin-left: auto; margin-top: 16px; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
            .summary-row { display: flex; justify-content: space-between; padding: 7px 12px; font-size: 12px; border-bottom: 1px solid #f1f5f9; }
            .summary-grand { background: #0f172a; color: white; font-weight: 900; font-size: 14px; border-bottom: none; }
            .terms { margin-top: 22px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; font-size: 11px; color: #475569; }
            .footer { margin-top: 28px; border-top: 1px dashed #cbd5e1; padding-top: 12px; font-size: 11px; color: #64748b; text-align: center; }
          </style>
        </head>
        <body>
          <div class="top-bar">
            <div>
              <div class="brand">MD AUTOTECH</div>
              <div style="font-size: 11px; color: #475569; margin-top: 2px;">Two-Wheeler OEM Suspension &amp; Hydraulic Damper Systems</div>
              <div style="font-size: 11px; color: #334155; margin-top: 4px;">
                Roongta Central Park, Dwarka, Nashik - 422001, Maharashtra, India<br/>
                <strong>Supplier GSTIN:</strong> 27AABCM7421R1Z2 &nbsp;|&nbsp; <strong>State Code:</strong> 27 (Maharashtra)
              </div>
            </div>
            <div style="text-align: right;">
              <div class="doc-title">GST Proforma Invoice</div>
              <span class="badge">${invoiceNo} &nbsp;•&nbsp; Ref: ${order.orderNumber}</span>
              <div style="font-size: 11px; margin-top: 6px; color: #475569;">Invoice Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}</div>
              <div style="font-size: 11px; font-weight: 700; margin-top: 2px; color: ${order.status === 'delivered' ? '#059669' : order.status === 'dispatched' ? '#2563eb' : order.status === 'cancelled' ? '#dc2626' : '#d97706'}">
                Order Status: ${order.status.toUpperCase()}
              </div>
            </div>
          </div>

          <div class="grid">
            <div class="box">
              <h4>Bill To / Consignee (B2B Partner)</h4>
              <strong>${order.companyName || order.customerName}</strong><br/>
              Attn: ${order.customerName} (${order.businessType || 'Authorized Dealer'})<br/>
              Phone: ${order.phone} &nbsp;|&nbsp; Email: ${order.email || 'N/A'}<br/>
              Destination: ${order.city || 'Central Warehouse Direct'}<br/>
              Dealer GSTIN: <span style="font-family: monospace;">B2B Registered / On File</span>
            </div>
            <div class="box">
              <h4>Dispatch &amp; Transport Details</h4>
              Transporter: <strong>${order.transporterName || 'Pending Carrier Assignment'}</strong><br/>
              Docket / LR No: <strong style="font-family: monospace;">${order.trackingNumber || 'Awaiting Dispatch'}</strong><br/>
              Dispatched At: ${order.dispatchedAt ? new Date(order.dispatchedAt).toLocaleString('en-IN') : 'Pending Dispatch'}<br/>
              Place of Supply: <strong>${order.city || 'Maharashtra (27)'}</strong>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Part No</th>
                <th>Item Description</th>
                <th>HSN Code</th>
                <th class="num">Qty</th>
                <th class="num">Rate (₹)</th>
                <th class="num">Taxable Value (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${order.items
                .map(
                  (it, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td><code>${it.partNo}</code></td>
                  <td><strong>${it.name}</strong></td>
                  <td style="font-family: monospace;">87141090</td>
                  <td class="num">${it.quantity}</td>
                  <td class="num">₹${(it.unitPrice || 420).toLocaleString('en-IN')}</td>
                  <td class="num"><strong>₹${(it.quantity * (it.unitPrice || 420)).toLocaleString('en-IN')}</strong></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>

          <div class="summary">
            <div class="summary-row">
              <span>Total Units (${order.items.length} SKUs)</span>
              <strong style="font-family: monospace;">${order.totalUnits} Units</strong>
            </div>
            <div class="summary-row">
              <span>Taxable Subtotal</span>
              <span style="font-family: monospace;">₹${taxableSubtotal.toLocaleString('en-IN')}</span>
            </div>
            ${
              isIntraState
                ? `
              <div class="summary-row">
                <span>CGST @ 9%</span>
                <span style="font-family: monospace;">₹${cgst.toLocaleString('en-IN')}</span>
              </div>
              <div class="summary-row">
                <span>SGST @ 9%</span>
                <span style="font-family: monospace;">₹${sgst.toLocaleString('en-IN')}</span>
              </div>
            `
                : `
              <div class="summary-row">
                <span>IGST @ 18%</span>
                <span style="font-family: monospace;">₹${igst.toLocaleString('en-IN')}</span>
              </div>
            `
            }
            <div class="summary-row summary-grand">
              <span>Grand Total (Incl. GST)</span>
              <span style="font-family: monospace;">₹${grandTotal.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div class="terms">
            <strong>Payment &amp; Dispatch Terms:</strong>
            <ul style="margin: 6px 0 0 18px; padding: 0;">
              <li>50% advance against Proforma Invoice; balance 50% prior to LR / Docket release.</li>
              <li>HSN 87141090 (Parts &amp; accessories of motorcycles/mopeds — Shock Absorbers &amp; Dampers) taxed @ 18% GST.</li>
              <li>Goods are dispatched via surface freight at consignee risk unless transit insurance is requested.</li>
            </ul>
          </div>

          <div class="footer">
            MD AutoTech Suspension • Computer-generated GST Proforma Invoice • Support: +91 70307 27770 • contact@mdautotech.com
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'dispatched':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-800 border border-blue-200 rounded-full font-mono text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            <Truck className="w-3.5 h-3.5 text-blue-600" />
            <span>Dispatched / In Transit</span>
          </span>
        );
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full font-mono text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Delivered</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-700 border border-red-200 rounded-full font-mono text-[11px] font-bold">
            <XCircle className="w-3.5 h-3.5 text-red-600" />
            <span>Cancelled</span>
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-full font-mono text-[11px] font-bold">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Pending Factory Review</span>
          </span>
        );
    }
  };

  return (
    <div className="w-full bg-slate-50/50 min-h-screen pb-16 selection:bg-red-600 selection:text-white" id="user-orders-page">
      {/* 1. Header Banner - Generous top padding to sit comfortably below fixed navbar */}
      <div className="bg-slate-900 text-white border-b border-slate-800 pt-24 sm:pt-32 pb-8 sm:pb-12 px-4 sm:px-8">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-mono font-bold tracking-widest text-red-400 bg-red-950/80 border border-red-800 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Package className="w-3 h-3 text-red-400" />
                  Wholesale Consignments & Tracking
                </span>
                <span className="text-[11px] font-mono text-slate-400 hidden sm:inline">
                  • Real-Time Dispatch Pipeline
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black font-heading tracking-tight text-white">
                Orders &amp; Consignment Tracking
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-2xl font-sans">
                Review live consignment tracking, logistics transporter assignments, waybill numbers, and wholesale order history.
              </p>
            </div>

            {/* Quick Actions / User Status */}
            <div className="flex flex-wrap items-center gap-2.5">
              {currentUser ? (
                <div className="bg-slate-800/90 border border-slate-700 px-3.5 py-2 rounded-2xl flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-xs">
                    {(currentUser.user_metadata?.businessName || currentUser.email || 'U')[0].toUpperCase()}
                  </div>
                  <div className="text-left text-xs">
                    <span className="block font-bold text-slate-200 truncate max-w-[160px]">
                      {currentUser.user_metadata?.businessName || currentUser.email?.split('@')[0]}
                    </span>
                    <span className="text-[10px] text-emerald-400 font-mono">✓ Verified B2B Partner</span>
                  </div>
                </div>
              ) : (
                <button
                  onClick={onNavigateAuth}
                  className="cursor-pointer px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <User className="w-3.5 h-3.5 text-red-500" />
                  <span>Partner Sign In</span>
                </button>
              )}

              <button
                onClick={() => {
                  if (onOpenQuoteModal) onOpenQuoteModal();
                }}
                className="cursor-pointer px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white text-xs font-black tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-md hover:shadow-lg"
              >
                <Sparkles className="w-3.5 h-3.5 text-white" />
                <span>+ Request New Quote</span>
              </button>
            </div>
          </div>

          {/* Quick Lookup Bar */}
          <div className="mt-6 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by Order # (e.g. MD-ORD-9021), Docket #, City..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-800/90 border border-slate-700 rounded-xl text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-red-500 focus:bg-slate-800 transition-all font-mono"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <button
                onClick={loadOrders}
                disabled={isRefreshing}
                title="Refresh orders from server"
                className="cursor-pointer px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-700 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isRefreshing ? 'animate-spin text-red-500' : ''}`} />
                <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>

              <div className="h-4 w-px bg-slate-700 mx-1 hidden sm:block" />

              <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700 text-xs shrink-0 font-medium">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`cursor-pointer px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    statusFilter === 'all' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All ({userOrders.length})
                </button>
                <button
                  onClick={() => setStatusFilter('pending')}
                  className={`cursor-pointer px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    statusFilter === 'pending' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Pending ({userOrders.filter((o) => o.status === 'pending').length})
                </button>
                <button
                  onClick={() => setStatusFilter('dispatched')}
                  className={`cursor-pointer px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    statusFilter === 'dispatched' ? 'bg-blue-600 text-white font-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Dispatched ({userOrders.filter((o) => o.status === 'dispatched').length})
                </button>
                <button
                  onClick={() => setStatusFilter('delivered')}
                  className={`cursor-pointer px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    statusFilter === 'delivered' ? 'bg-emerald-600 text-white font-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Delivered ({userOrders.filter((o) => o.status === 'delivered').length})
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 mt-6 space-y-6">

        {/* Wholesale Orders & Quotes History Table */}
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Package className="w-5 h-5 text-red-600" />
                Wholesale Purchase &amp; Quote History
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'} in your account
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-slate-500">
                Sorted by newest first
              </span>
            </div>
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-slate-400">
              <RefreshCw className="w-8 h-8 text-red-600 animate-spin mx-auto mb-2" />
              <p className="text-xs font-mono">Loading order records...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            !currentUser && !searchQuery.trim() ? (
              <div className="py-14 px-6 text-center max-w-lg mx-auto">
                <div className="w-14 h-14 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-center mx-auto mb-4 text-red-600 shadow-sm">
                  <User className="w-7 h-7" />
                </div>
                <span className="text-[11px] font-mono font-bold tracking-widest text-red-600 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full inline-block mb-2">
                  Private Wholesale Consignment Ledger
                </span>
                <h4 className="text-lg font-black text-slate-900">Sign In to View Your Consignments</h4>
                <p className="text-xs text-slate-600 mt-2 mb-6 leading-relaxed">
                  For business confidentiality and price protection, consignments are visible only to the authorized account holder who placed them. Sign in to view your orders, live tracking dockets, and print packing slips.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    onClick={onNavigateAuth}
                    className="w-full sm:w-auto cursor-pointer px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md transition-all inline-flex items-center justify-center gap-2"
                  >
                    <User className="w-4 h-4 text-red-400" />
                    <span>Partner Sign In</span>
                  </button>
                  <button
                    onClick={() => {
                      if (onOpenQuoteModal) onOpenQuoteModal();
                      else if (onNavigateProducts) onNavigateProducts();
                    }}
                    className="w-full sm:w-auto cursor-pointer px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md transition-all inline-flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                    <span>Build Wholesale Quote</span>
                  </button>
                </div>
                <div className="mt-6 pt-5 border-t border-slate-200 text-[11px] text-slate-500">
                  Already have an Order #? Type your Order # (e.g. <strong className="font-mono text-slate-700">MD-ORD-XXXX</strong>) in the search bar above to look up its consignment status directly.
                </div>
              </div>
            ) : (
              <div className="py-16 px-4 text-center">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-slate-400">
                  <Package className="w-7 h-7" />
                </div>
                <h4 className="text-base font-black text-slate-900">
                  {searchQuery ? 'No Orders Found' : 'No Wholesale Consignments Yet'}
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-5">
                  {searchQuery
                    ? `No orders match your search query "${searchQuery}". Verify the order number or clear the search.`
                    : `You have not submitted any wholesale suspension orders under ${
                        currentUser?.user_metadata?.businessName || currentUser?.email || 'this account'
                      } yet. Build your first quotation now.`}
                </p>
                <button
                  onClick={() => {
                    if (onOpenQuoteModal) onOpenQuoteModal();
                    else if (onNavigateProducts) onNavigateProducts();
                  }}
                  className="cursor-pointer px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-md transition-all inline-flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>Build Wholesale Quote</span>
                </button>
              </div>
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 text-[11px] font-mono tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Order ID &amp; Date</th>
                    <th className="py-3 px-4">Consignee / Destination</th>
                    <th className="py-3 px-4">Items &amp; SKUs</th>
                    <th className="py-3 px-4">Volume &amp; Value</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Courier / Docket</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((ord) => {
                    const isSelected = trackingModalOrder?.id === ord.id;
                    return (
                      <tr
                        key={ord.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isSelected ? 'bg-red-50/40' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => setTrackingModalOrder(ord)}
                            className="font-mono font-bold text-xs text-red-600 hover:underline cursor-pointer block text-left"
                            title="Click to track consignment"
                          >
                            {ord.orderNumber}
                          </button>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(ord.createdAt).toLocaleDateString()}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">
                            {ord.companyName || ord.customerName}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{ord.city || 'Central Warehouse'}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800 truncate max-w-[200px]">
                            {ord.items.map((i) => `${i.quantity}x ${i.partNo}`).join(', ')}
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {ord.items.length} unique SKU{ord.items.length > 1 ? 's' : ''}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-mono font-black text-slate-900">
                            {ord.totalUnits} units
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            ₹{(ord.estimatedValue || 0).toLocaleString('en-IN')}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">{getStatusBadge(ord.status)}</td>

                        <td className="py-3.5 px-4">
                          {ord.trackingNumber ? (
                            <button
                              onClick={() => setTrackingModalOrder(ord)}
                              className="text-left group cursor-pointer block"
                              title="Click to track live waybill"
                            >
                              <span className="font-mono font-bold text-xs text-blue-700 bg-blue-50 group-hover:bg-blue-100 px-2 py-0.5 rounded border border-blue-200 transition-colors inline-block">
                                {ord.trackingNumber}
                              </span>
                              <div className="text-[10px] text-slate-500 truncate max-w-[140px] mt-0.5 group-hover:text-blue-600 transition-colors">
                                {ord.transporterName || 'Logistics Partner'}
                              </div>
                            </button>
                          ) : (
                            <span className="text-slate-400 font-mono text-[11px] italic">
                              Awaiting dispatch
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setTrackingModalOrder(ord)}
                              className="px-3 py-1.5 bg-slate-900 hover:bg-red-600 text-white font-bold text-xs rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                              title="Track Live Consignment"
                            >
                              <Truck className="w-3.5 h-3.5 text-blue-400" />
                              <span>Track</span>
                            </button>
                            {ord.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => handleOpenEdit(ord)}
                                  className="p-1.5 text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer transition-colors"
                                  title="Modify Pending Order"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleCancelOrder(ord)}
                                  className="p-1.5 text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer transition-colors"
                                  title="Cancel Pending Order"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => handlePrintSlip(ord)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                              title="GST Proforma Invoice"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 4. Support & Logistics FAQ Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 text-center md:text-left">
            <span className="text-[11px] font-mono font-bold tracking-widest text-red-400 bg-red-950/60 border border-red-800 px-2.5 py-0.5 rounded-full inline-block">
              Dedicated Logistics Desk
            </span>
            <h3 className="text-xl sm:text-2xl font-black font-heading text-white">
              Need Expedited Transport or Waybill Updates?
            </h3>
            <p className="text-slate-400 text-xs sm:text-sm max-w-xl font-sans">
              Our central warehouse team coordinates with major freight carriers across India including VRL Logistics, Delhivery, Safexpress, and TCI Freight.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full sm:w-auto">
            <a
              href="tel:+917030727770"
              className="w-full sm:w-auto px-5 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 border border-slate-700"
            >
              <Phone className="w-4 h-4 text-red-500" />
              <span>Call +91 70307 27770</span>
            </a>
            <a
              href={`https://wa.me/917030727770?text=${encodeURIComponent(
                'Hello MD AutoTech Logistics Team, I need assistance regarding my wholesale suspension shipment.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              <MessageSquare className="w-4 h-4 text-white" />
              <span>Chat with Dispatch Manager</span>
            </a>
          </div>
        </div>

      </div>

      {/* Smaller Size Modal Popup for Consignment Tracking (Opens ONLY when dealer clicks Track) */}
      {trackingModalOrder && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setTrackingModalOrder(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl relative w-full max-w-xl max-h-[90vh] overflow-y-auto my-auto animate-in zoom-in-95 duration-200 select-text"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Gradient Accent */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-blue-600 to-emerald-600 rounded-t-2xl sm:rounded-t-3xl" />

            {/* Stepper Header */}
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs sm:text-sm font-black text-red-600 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-lg">
                    {trackingModalOrder.orderNumber}
                  </span>
                  {getStatusBadge(trackingModalOrder.status)}
                </div>
                <h3 className="text-base font-black text-slate-900 mt-1.5 flex items-center gap-1.5">
                  <span>Destination:</span>
                  <span className="text-slate-700 truncate max-w-[200px] sm:max-w-xs">{trackingModalOrder.city || 'Central Warehouse Direct'}</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Placed on {new Date(trackingModalOrder.createdAt).toLocaleDateString()} • Consignee: <strong>{trackingModalOrder.companyName || trackingModalOrder.customerName}</strong>
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handlePrintSlip(trackingModalOrder)}
                  className="cursor-pointer p-1.5 sm:px-2.5 sm:py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all flex items-center gap-1 border border-slate-300"
                  title="Print Packing Slip"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">Slip</span>
                </button>

                <a
                  href={`https://wa.me/917030727770?text=${encodeURIComponent(
                    `Hello MD AutoTech Logistics, inquiring about dispatch status for Order ${trackingModalOrder.orderNumber} (${trackingModalOrder.companyName || trackingModalOrder.customerName}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cursor-pointer p-1.5 sm:px-2.5 sm:py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1 shadow-sm"
                  title="WhatsApp Logistics"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-white" />
                  <span className="hidden sm:inline">Chat</span>
                </a>

                <button
                  onClick={() => setTrackingModalOrder(null)}
                  className="cursor-pointer p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all ml-0.5"
                  title="Close popup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Visual 4-Step Pipeline Stepper (Compact for popup) */}
            <div className="py-4">
              <div className="relative">
                <div className="absolute top-4 left-4 right-4 h-1 bg-slate-200 -z-0" />
                <div
                  className={`absolute top-4 left-4 h-1 bg-gradient-to-r from-red-600 via-blue-600 to-emerald-600 transition-all duration-500 -z-0 ${
                    trackingModalOrder.status === 'delivered'
                      ? 'w-[calc(100%-2rem)]'
                      : trackingModalOrder.status === 'dispatched'
                      ? 'w-[68%]'
                      : 'w-[20%]'
                  }`}
                />

                <div className="grid grid-cols-4 gap-1 relative z-10 text-center">
                  {/* Step 1: Quote Placed */}
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center shadow-xs font-bold text-xs ring-4 ring-white">
                      ✓
                    </div>
                    <span className="font-bold text-slate-900 text-[11px] mt-1.5">1. Quote</span>
                    <span className="text-[9px] text-slate-500 font-mono hidden sm:inline">
                      {new Date(trackingModalOrder.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Step 2: Order Verified */}
                  <div className="flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-xs font-bold text-xs ring-4 ring-white">
                      ✓
                    </div>
                    <span className="font-bold text-slate-900 text-[11px] mt-1.5">2. Verified</span>
                    <span className="text-[9px] text-slate-500 font-mono hidden sm:inline">MOQ Cleared</span>
                  </div>

                  {/* Step 3: Dispatched */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xs font-bold text-xs ring-4 ring-white transition-all ${
                        trackingModalOrder.status === 'dispatched' || trackingModalOrder.status === 'delivered'
                          ? 'bg-blue-600 text-white ring-blue-100'
                          : 'bg-slate-200 text-slate-400'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5" />
                    </div>
                    <span
                      className={`font-bold text-[11px] mt-1.5 ${
                        trackingModalOrder.status === 'dispatched' || trackingModalOrder.status === 'delivered'
                          ? 'text-blue-700'
                          : 'text-slate-400'
                      }`}
                    >
                      3. Dispatched
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono hidden sm:inline truncate max-w-[80px]">
                      {trackingModalOrder.transporterName || 'Carrier'}
                    </span>
                  </div>

                  {/* Step 4: Delivered */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xs font-bold text-xs ring-4 ring-white transition-all ${
                        trackingModalOrder.status === 'delivered'
                          ? 'bg-emerald-600 text-white ring-emerald-100'
                          : 'bg-slate-200 text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <span
                      className={`font-bold text-[11px] mt-1.5 ${
                        trackingModalOrder.status === 'delivered' ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      4. Delivered
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono hidden sm:inline">
                      {trackingModalOrder.status === 'delivered' ? 'Received' : 'Destination'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Carrier & Transporter Docket Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs">
              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400">Carrier Transporter</span>
                <p className="text-xs font-black text-slate-900 mt-0.5 flex items-center gap-1 truncate">
                  <Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{trackingModalOrder.transporterName || 'Pending Assignment'}</span>
                </p>
                <p className="text-[10px] text-slate-400">Surface Express Cargo</p>
              </div>

              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400">Docket / Waybill No</span>
                {trackingModalOrder.trackingNumber ? (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-xs font-mono font-black text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                      {trackingModalOrder.trackingNumber}
                    </span>
                    <button
                      onClick={() => handleCopyDocket(trackingModalOrder.trackingNumber!)}
                      className="cursor-pointer text-slate-400 hover:text-slate-700 p-0.5"
                      title="Copy Docket #"
                    >
                      {copiedDocket === trackingModalOrder.trackingNumber ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] font-mono text-slate-400 italic">Awaiting dispatch</p>
                )}
                {trackingModalOrder.dispatchedAt && (
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {new Date(trackingModalOrder.dispatchedAt).toLocaleString()}
                  </p>
                )}
              </div>

              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400">Consignment Volume</span>
                <p className="text-xs font-mono font-black text-slate-900 mt-0.5">
                  {trackingModalOrder.totalUnits} Units ({trackingModalOrder.items.length} SKUs)
                </p>
                <p className="text-[10px] text-slate-500">
                  Est. Value: ₹{(trackingModalOrder.estimatedValue || 0).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {/* Items Breakdown Grid (Compact) */}
            <div className="mt-3.5">
              <h4 className="text-[11px] font-mono font-bold tracking-wider text-slate-600 mb-1.5">
                Consignment SKUs ({trackingModalOrder.items.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {trackingModalOrder.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                  >
                    <div className="truncate pr-2">
                      <span className="font-mono font-bold text-[10px] text-red-600 bg-red-50 px-1 py-0.2 rounded border border-red-200 mr-1.5">
                        {it.partNo}
                      </span>
                      <span className="font-bold text-slate-800 text-[11px]">{it.name}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono font-bold text-xs text-slate-900">{it.quantity} units</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {trackingModalOrder.notes && (
              <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Waybill Notes: </strong>
                  <span>{trackingModalOrder.notes}</span>
                </div>
              </div>
            )}

            {/* Footer Close button */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-mono">
                Click outside or press Close to dismiss
              </span>
              <button
                onClick={() => setTrackingModalOrder(null)}
                className="cursor-pointer px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Pending Order Modal */}
      {editingOrder && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setEditingOrder(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xl relative w-full max-w-lg max-h-[90vh] overflow-y-auto my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                  {editingOrder.orderNumber}
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">Modify Pending Order</h3>
              </div>
              <button
                onClick={() => setEditingOrder(null)}
                className="cursor-pointer p-1 text-slate-400 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Delivery City / Warehouse Address
                </label>
                <input
                  type="text"
                  required
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                  SKU Quantities
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {editItems.map((item, idx) => (
                    <div
                      key={item.productId || idx}
                      className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                          {item.partNo}
                        </span>
                        <p className="text-xs font-bold text-slate-900 truncate mt-0.5">{item.name}</p>
                      </div>
                      <input
                        type="number"
                        min={1}
                        step={10}
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, parseInt(e.target.value, 10) || 1);
                          setEditItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, quantity: qty } : p))
                          );
                        }}
                        className="w-24 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-right"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Order Remarks / Instructions
                </label>
                <textarea
                  rows={2}
                  value={editMessage}
                  onChange={(e) => setEditMessage(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-600"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-slate-600">
                  Updated Total: {editItems.reduce((s, i) => s + i.quantity, 0)} units (₹
                  {editItems
                    .reduce((s, i) => s + i.quantity * (i.unitPrice || 420), 0)
                    .toLocaleString('en-IN')}
                  )
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingOrder(null)}
                    className="cursor-pointer px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="cursor-pointer px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl disabled:opacity-60"
                  >
                    {editSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
