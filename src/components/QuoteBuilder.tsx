/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { PRODUCTS } from '../data';
import { CartItem, AdminOrder } from '../types';
import { createAdminOrder } from '../lib/adminService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import { CheckCircle2, ArrowRight, Mail, Plus, Trash2, Minus, MessageSquare, ShieldCheck, UserCheck, Lock, LogIn, AlertCircle } from 'lucide-react';

interface QuoteBuilderProps {
  initialProductName?: string;
  initialBusinessType?: string;
  cartItems?: CartItem[];
  onUpdateCart?: (items: CartItem[]) => void;
  onClearCart?: () => void;
  onCloseModal?: () => void;
  onSuccessSubmitted?: () => void;
  onNavigateAuth?: () => void;
}

const findProduct = (nameOrPartNoOrId?: string) => {
  if (!nameOrPartNoOrId) return PRODUCTS[0];
  return (
    PRODUCTS.find(
      (p) =>
        p.id === nameOrPartNoOrId ||
        p.name === nameOrPartNoOrId ||
        p.partNo === nameOrPartNoOrId
    ) || PRODUCTS[0]
  );
};

export default function QuoteBuilder({
  initialProductName = '',
  initialBusinessType = 'Dealer',
  cartItems,
  onUpdateCart,
  onClearCart,
  onCloseModal,
  onSuccessSubmitted,
  onNavigateAuth,
}: QuoteBuilderProps) {
  // If cartItems is passed, use it, otherwise empty list
  const [items, setItems] = useState<CartItem[]>(() => {
    if (cartItems) {
      return cartItems;
    }
    return [];
  });

  const [businessType, setBusinessType] = useState<string>(initialBusinessType || 'Dealer');

  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [message, setMessage] = useState('');

  const [submitted, setSubmitted] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<AdminOrder | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Auto-fill and track logged-in Supabase user session
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setCurrentUser(session.user);
        const meta = session.user.user_metadata || {};
        if (meta.businessType) setBusinessType(meta.businessType);
        if (meta.businessName) setCompanyName(meta.businessName);
        if (meta.username || meta.userId) setCustomerName(meta.username || meta.userId);
        if (session.user.email) setEmail(session.user.email);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
      if (session?.user) {
        const meta = session.user.user_metadata || {};
        if (meta.businessType) setBusinessType(meta.businessType);
        if (meta.businessName) setCompanyName(meta.businessName);
        if (meta.username || meta.userId) setCustomerName(meta.username || meta.userId);
        if (session.user.email) setEmail(session.user.email);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Sync if cartItems from App changes externally
  useEffect(() => {
    if (cartItems) {
      setItems(cartItems);
    }
  }, [cartItems]);

  // Sync if initialBusinessType changes
  useEffect(() => {
    if (initialBusinessType) {
      setBusinessType(initialBusinessType);
    }
  }, [initialBusinessType]);

  const updateItemsAndCart = (newItems: CartItem[]) => {
    setItems(newItems);
    if (onUpdateCart) onUpdateCart(newItems);
  };

  const handleAddProduct = () => {
    const unselected = PRODUCTS.find((p) => !items.some((it) => it.productId === p.id)) || PRODUCTS[0];
    const newItems = [...items, { productId: unselected.id, quantity: 50 }];
    updateItemsAndCart(newItems);
  };

  const handleRemoveProduct = (productId: string) => {
    const newItems = items.filter((it) => it.productId !== productId);
    updateItemsAndCart(newItems);
  };

  const handleProductChange = (oldProductId: string, newProductId: string) => {
    const newItems = items.map((it) =>
      it.productId === oldProductId ? { ...it, productId: newProductId } : it
    );
    updateItemsAndCart(newItems);
  };

  const handleIncrementQty = (productId: string) => {
    const newItems = items.map((it) =>
      it.productId === productId ? { ...it, quantity: it.quantity + 50 } : it
    );
    updateItemsAndCart(newItems);
  };

  const handleDecrementQty = (productId: string) => {
    const newItems = items.map((it) =>
      it.productId === productId ? { ...it, quantity: Math.max(50, it.quantity - 50) } : it
    );
    updateItemsAndCart(newItems);
  };

  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);

  const handleDiscard = () => {
    if (onClearCart) onClearCart();
    setItems([]);
    setCustomerName('');
    setCompanyName('');
    setPhone('');
    setEmail('');
    setCity('');
    setMessage('');
    setSubmitted(false);
    if (onCloseModal) onCloseModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    // Strict requirement: Quotations require active B2B partner account login
    if (!currentUser) {
      if (onNavigateAuth) {
        onNavigateAuth();
      }
      return;
    }

    const effectiveCustomerName =
      customerName ||
      currentUser.user_metadata?.businessName ||
      currentUser.user_metadata?.username ||
      currentUser.email?.split('@')[0] ||
      'Authorized Partner';

    const effectiveCompanyName =
      companyName ||
      currentUser.user_metadata?.businessName ||
      effectiveCustomerName;

    const effectivePhone =
      phone ||
      currentUser.user_metadata?.phone ||
      'Account Verified';

    const effectiveEmail =
      email ||
      currentUser.email ||
      'partner@portal.mdautotech.com';

    const effectiveBusinessType = currentUser.user_metadata?.businessType || businessType;

    const detailedItems = items.map((it) => {
      const prod = PRODUCTS.find((p) => p.id === it.productId);
      return {
        productId: it.productId,
        partNo: prod?.partNo || 'SKU',
        name: prod?.name || 'Suspension Damper',
        quantity: it.quantity,
        unitPrice: 420,
      };
    });

    const destinationAddress = city.trim() || 'Central Warehouse Direct';

    try {
      const newOrder = await createAdminOrder({
        user_id: currentUser?.id,
        customerName: effectiveCustomerName,
        companyName: effectiveCompanyName,
        phone: effectivePhone,
        email: effectiveEmail,
        city: destinationAddress,
        businessType: effectiveBusinessType,
        items: detailedItems,
        totalUnits,
        estimatedValue: detailedItems.reduce((acc, it) => acc + it.quantity * (it.unitPrice || 420), 0),
        message: message ? message.trim() : 'Wholesale quotation submitted via authorized partner account',
        status: 'pending',
      });
      setSubmittedOrder(newOrder);

      // Track this order specifically for the current partner session
      if (currentUser?.id) {
        try {
          const userOrderKey = `md_user_orders_${currentUser.id}`;
          const existing = JSON.parse(localStorage.getItem(userOrderKey) || '[]');
          localStorage.setItem(userOrderKey, JSON.stringify([newOrder.id, newOrder.orderNumber, ...existing]));
        } catch (e) {}
      }

      window.dispatchEvent(new CustomEvent('md_orders_updated', { detail: newOrder }));
    } catch (err) {
      console.error('Failed to create admin order:', err);
    }

    setSubmitted(true);
    if (onSuccessSubmitted) onSuccessSubmitted();
  };

  return (
    <div className="w-full bg-white select-text" id="quick-quote-form">
      {/* Space-Saving Section Header */}
      <div className="border-b border-slate-200 pb-2.5 mb-2.5 flex items-center justify-between pr-20 sm:pr-24">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono font-bold text-red-600 tracking-wider bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-md">
            ✦ Wholesale Quote Cart
          </span>
          <span className="text-xs font-mono font-semibold text-slate-500 hidden sm:inline">
            MOQ: 50 units/item
          </span>
        </div>
      </div>

      {submitted ? (
        <div className="bg-slate-50 border border-slate-200 p-3 sm:p-5 text-center rounded-2xl max-w-lg mx-auto space-y-3 shadow-sm animate-in zoom-in-95">
          <div className="w-11 h-11 bg-emerald-600 text-white font-bold flex items-center justify-center rounded-full mx-auto shadow-md">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-mono text-xs font-bold mb-1">
              ✓ Direct Transmit to Admin Portal
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 font-heading">
              Order Transmitted to Admin Console
            </h2>
            <p className="text-slate-600 text-[11px] sm:text-xs leading-relaxed font-sans mt-0.5">
              Thank you, <strong className="text-slate-900">{submittedOrder?.companyName || submittedOrder?.customerName || customerName || 'Partner'}</strong>. Your consignment order has been routed directly into the centralized Admin &amp; Warehouse operations queue.
            </p>
          </div>

          {/* Direct Address & Fulfillment Routing Box */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 text-left text-xs space-y-2 shadow-2xs">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <span className="font-mono text-slate-500 text-xs font-bold">Admin Order Number:</span>
              <span className="font-mono font-black text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                {submittedOrder?.orderNumber || 'MD-ORD-PENDING'}
              </span>
            </div>

            <div className="flex items-start justify-between pb-1.5 border-b border-slate-100 gap-3">
              <span className="font-mono text-slate-500 text-xs font-bold shrink-0">Dispatch Address:</span>
              <span className="font-bold text-slate-900 text-right break-words text-[11px]">
                {submittedOrder?.city || city || 'Central Warehouse Direct Dispatch'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-mono text-slate-500 text-xs font-bold">Portal Status:</span>
              <span className="font-mono text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                Pending Admin Review &amp; Dispatch
              </span>
            </div>
          </div>

          {/* Items breakdown list */}
          <div className="text-left bg-white border border-slate-200 rounded-xl p-2.5 max-h-36 overflow-y-auto divide-y divide-slate-100 text-[11px]">
            {items.map((item, idx) => {
              const prod = PRODUCTS.find((p) => p.id === item.productId);
              if (!prod) return null;
              return (
                <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 truncate">
                    {prod.partNo} — {prod.name}
                  </span>
                  <span className="shrink-0 font-mono font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.2 rounded text-[10px]">
                    {item.quantity} units
                  </span>
                </div>
              );
            })}
            <div className="pt-1.5 flex items-center justify-between font-mono font-bold text-xs text-slate-900">
              <span>Total Consignment Units:</span>
              <span className="text-red-600 font-extrabold">{totalUnits} Units</span>
            </div>
          </div>

          <p className="text-[10px] text-slate-500 font-sans">
            Our warehouse operations desk can now see this order in the Admin Portal to assign transporter tracking and dispatch.
          </p>

          {/* Clean Action Buttons: No WhatsApp, No Gmail */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleDiscard}
              className="cursor-pointer flex-1 py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs tracking-wider rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
            >
              <span>Done &amp; Close</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setSubmittedOrder(null);
              }}
              className="cursor-pointer py-2 px-3.5 border border-slate-300 text-slate-700 font-bold text-xs tracking-wider rounded-xl hover:border-slate-400 hover:bg-white transition-colors"
            >
              Order More
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2 bg-white">
          {/* STEP 1. PRODUCTS & QUANTITY (COMPACT SPACE-SAVING CONTAINER) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-mono font-bold text-slate-800 tracking-wide">
                1. Select Products &amp; Quantities (Multiples of 50):
              </span>
            </div>

            {/* List of Products (Scrollable if many, compact per item) */}
            <div className="space-y-2 max-h-[175px] sm:max-h-[205px] overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="py-4 px-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-1">
                  <p className="text-sm text-slate-800 font-bold font-sans">Quotation cart is currently empty</p>
                  <p className="text-xs text-slate-500 font-sans">
                    Click &quot;+ Add Product&quot; below or click &quot;+ Cart&quot; on products in the catalogue.
                  </p>
                </div>
              ) : (
                items.map((item, index) => {
                  const prodObj = PRODUCTS.find((p) => p.id === item.productId) || PRODUCTS[0];
                  return (
                    <div
                      key={`${item.productId}-${index}`}
                      className="p-2 sm:p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2.5 shadow-2xs hover:border-slate-300 transition-colors"
                    >
                      {/* Left: Product Thumbnail & Dropdown */}
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-white border border-slate-200 rounded-lg p-0.5 flex items-center justify-center shrink-0 shadow-inner overflow-hidden">
                          <img
                            src={prodObj.imageUrl}
                            alt={prodObj.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <select
                            value={item.productId}
                            onChange={(e) => handleProductChange(item.productId, e.target.value)}
                            className="w-full py-1.5 px-2 bg-white border border-slate-300 rounded-md text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-red-600 cursor-pointer truncate shadow-2xs"
                          >
                            {PRODUCTS.map((p) => (
                              <option key={p.id} value={p.id}>
                                [{p.brand}] {p.partNo} — {p.name} ({p.vehicleModel})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Right: Stepper [- 50 +] and Delete */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center bg-white border border-slate-300 rounded-md shadow-2xs overflow-hidden h-7.5">
                          <button
                            type="button"
                            disabled={item.quantity <= 50}
                            onClick={() => handleDecrementQty(item.productId)}
                            className="px-2.5 h-full text-slate-700 hover:text-red-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors border-r border-slate-200 text-xs font-bold flex items-center justify-center"
                            title="Decrease by 50 units"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <div className="px-2.5 text-center min-w-[58px]">
                            <span className="font-mono font-black text-sm text-slate-900">
                              {item.quantity}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono ml-0.5">pcs</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleIncrementQty(item.productId)}
                            className="px-2.5 h-full text-slate-700 hover:text-red-600 hover:bg-slate-100 cursor-pointer transition-colors border-l border-slate-200 text-xs font-bold flex items-center justify-center"
                            title="Increase by 50 units"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(item.productId)}
                          className="cursor-pointer p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Remove item"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Compact Add Product & Summary Bar */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleAddProduct}
                className="cursor-pointer py-1.5 px-3 bg-slate-50 hover:bg-red-50/60 text-slate-700 hover:text-red-600 font-mono font-bold text-xs tracking-wider rounded-lg border border-dashed border-slate-300 hover:border-red-300 transition-all flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5 text-red-600" />
                <span>+ Add Product</span>
              </button>

              <div className="text-xs font-mono text-slate-700 flex items-center gap-2 bg-slate-100/90 px-3 py-1.5 rounded-lg border border-slate-200">
                <span>{items.length} {items.length === 1 ? 'Product' : 'Products'}</span>
                <span className="text-slate-400">•</span>
                <span>Total: <strong className="text-red-600 font-extrabold">{totalUnits} units</strong></span>
              </div>
            </div>
          </div>

          {/* STEP 2: VERIFIED PARTNER DETAILS (WHEN LOGGED IN) OR LOGIN GATE (WHEN NOT LOGGED IN) */}
          {currentUser ? (
            <div className="pt-2 border-t border-slate-200/80 space-y-2">
              <div className="p-2.5 sm:p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm sm:text-base">
                        {currentUser.user_metadata?.businessName || companyName || 'MD Authorized Partner'}
                      </span>
                      <span className="text-xs font-mono font-bold tracking-wider text-red-700 bg-red-100/70 px-2 py-0.5 rounded border border-red-200">
                        {currentUser.user_metadata?.businessType || businessType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 font-mono mt-0.5">
                      Partner ID: {currentUser.user_metadata?.username || currentUser.user_metadata?.userId || currentUser.email?.split('@')[0]} • {currentUser.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="hidden sm:inline">Partner Verified</span>
                </div>
              </div>

              {/* Optional Quick Delivery Location & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Delivery City / Warehouse Destination (Optional)"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-8.5"
                />
                <input
                  type="text"
                  placeholder="Order Notes / Dispatch Instructions (Optional)"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs sm:text-sm font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-8.5"
                />
              </div>
            </div>
          ) : (
            /* AUTHENTICATION GATE: SHOWN WHEN NOT LOGGED IN */
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3.5 sm:p-4 text-left space-y-2.5 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-300 flex items-center justify-center text-amber-700 shrink-0">
                    <Lock className="w-4 h-4 text-amber-700" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-bold tracking-wider text-amber-950 bg-amber-200/70 px-2 py-0.5 rounded-md border border-amber-300">
                        Account Login Required
                      </span>
                      <span className="text-xs font-mono font-semibold text-slate-600">
                        B2B Partner Verification
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1 tracking-tight font-heading">
                      Sign In to Submit Wholesale Quotation
                    </h3>
                  </div>
                </div>

                <div className="bg-white/90 border border-amber-200/80 rounded-lg p-2.5 sm:p-3 flex items-center justify-between text-xs sm:text-sm font-mono text-slate-700">
                  <span className="flex items-center gap-1.5 font-bold text-amber-950">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Cart Preserved:</span>
                  </span>
                  <span className="text-slate-800 font-bold">
                    {items.length} {items.length === 1 ? 'part' : 'parts'} ({totalUnits} units) saved in session
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ACTION BUTTONS (SUBMIT, LOGIN CTA, DISCARD) */}
          <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
            {currentUser ? (
              <button
                type="submit"
                disabled={items.length === 0}
                className="flex-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed py-2.5 px-4 bg-gradient-to-r from-red-600 via-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-black text-xs sm:text-sm tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 border border-red-500/40"
              >
                <span>Submit Quote Request</span>
                <ArrowRight className="w-4 h-4 text-white" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (onNavigateAuth) onNavigateAuth();
                }}
                className="flex-1 cursor-pointer py-2.5 px-4 bg-gradient-to-r from-red-600 via-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-black text-xs sm:text-sm tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-2 border border-red-500/40 hover:scale-[1.01]"
              >
                <LogIn className="w-4 h-4 text-white" />
                <span>Sign In to Submit Quote</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDiscard}
              className="cursor-pointer py-2.5 px-4 border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs sm:text-sm tracking-wider rounded-xl transition-colors flex items-center justify-center gap-1 shrink-0"
              title="Discard quote and clear cart"
            >
              <Trash2 className="w-4 h-4 text-red-600" />
              <span>Discard</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
