/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { PRODUCTS } from '../data';
import { CartItem } from '../types';
import { CheckCircle2, ArrowRight, Mail, Plus, Trash2, Minus, MessageSquare } from 'lucide-react';

interface QuoteBuilderProps {
  initialProductName?: string;
  initialBusinessType?: string;
  cartItems?: CartItem[];
  onUpdateCart?: (items: CartItem[]) => void;
  onClearCart?: () => void;
  onCloseModal?: () => void;
  onSuccessSubmitted?: () => void;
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (!customerName || !phone) return;
    setSubmitted(true);
    if (onSuccessSubmitted) onSuccessSubmitted();
  };

  const formatItemsListText = () => {
    return items
      .map((item, idx) => {
        const prod = PRODUCTS.find((p) => p.id === item.productId);
        return `${idx + 1}. ${prod ? `${prod.partNo} — ${prod.name} (${prod.brand})` : 'Product'} | Quantity: ${item.quantity} units`;
      })
      .join('\n');
  };

  // Opens Gmail directly via browser compose URL (no Outlook)
  const triggerGmailInvoice = () => {
    const itemsList = formatItemsListText();
    const subject = `RFQ Wholesale Proforma Invoice — ${items.length} Product${items.length > 1 ? 's' : ''} (${totalUnits} Units Total)`;
    const body = `Hello MD AutoTech Sales Desk,\n\nPlease email a formal Proforma Invoice and wholesale quotation for the following:\n\n${itemsList}\n\nTotal Order Volume: ${totalUnits} units (Multiples of 50)\nBusiness Category: ${businessType}\nContact Person: ${customerName || 'N/A'}\nBusiness Name: ${companyName || 'N/A'}\nPhone / WhatsApp: ${phone || 'N/A'}\nEmail: ${email || 'N/A'}\nDelivery Location: ${city || 'N/A'}\nSpecial Requirements: ${message || 'N/A'}`;

    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=contact@mdautotech.com&su=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;

    window.open(gmailUrl, '_blank', 'noopener,noreferrer');
  };

  // Opens WhatsApp directly with prefilled quotation message
  const triggerWhatsAppQuotation = () => {
    const itemsList = formatItemsListText();
    const text = `Hello MD AutoTech Sales Team, I would like to request a wholesale quotation for:
${itemsList}

- Total Quantity: ${totalUnits} units (Multiples of 50)
- Business Category: ${businessType}
- Name: ${customerName || 'N/A'}
- Business Name: ${companyName || 'N/A'}
- Phone / WhatsApp: ${phone || 'N/A'}
- Email: ${email || 'N/A'}
- City / State: ${city || 'N/A'}
- Notes: ${message || 'N/A'}`;

    window.open(`https://wa.me/917030727770?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="w-full bg-white select-text" id="quick-quote-form">
      {/* Space-Saving Section Header */}
      <div className="border-b border-slate-200 pb-2 mb-2 flex items-center justify-between pr-20 sm:pr-24">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-widest bg-red-50 border border-red-200 px-2 py-0.5 rounded">
            ✦ WHOLESALE QUOTE CART
          </span>
          <span className="text-[10px] font-mono font-bold text-slate-500 hidden sm:inline">
            MOQ: 50 units/item
          </span>
        </div>
      </div>

      {submitted ? (
        <div className="bg-slate-50 border border-slate-200 p-3 sm:p-5 text-center rounded-2xl max-w-lg mx-auto space-y-2.5 shadow-sm">
          <div className="w-10 h-10 bg-red-600 text-white font-bold text-base flex items-center justify-center rounded-full mx-auto shadow-md">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black uppercase text-slate-900 font-heading">
              Quote Request Received
            </h2>
            <p className="text-slate-600 text-[11px] sm:text-xs leading-relaxed font-sans mt-0.5">
              Thank you, <strong className="text-slate-900">{customerName}</strong>. Your quotation request for{' '}
              <strong className="text-slate-900">
                {totalUnits} units across {items.length} product{items.length > 1 ? 's' : ''}
              </strong>{' '}
              has been recorded.
            </p>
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
              <span>TOTAL ORDER UNITS:</span>
              <span className="text-red-600 font-extrabold">{totalUnits} Units</span>
            </div>
          </div>

          <p className="text-[10px] text-slate-500 font-sans">
            Our wholesale desk will reach out on <strong className="text-slate-800 font-mono">{phone}</strong> with tiered rates and dispatch timelines.
          </p>

          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={triggerWhatsAppQuotation}
              className="cursor-pointer px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 rounded-xl transition-all shadow-sm"
            >
              <MessageSquare className="w-3.5 h-3.5 text-white" />
              <span>Send on WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={triggerGmailInvoice}
              className="cursor-pointer px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 rounded-xl transition-all shadow-sm"
              title="Open and compose in Gmail"
            >
              <Mail className="w-3.5 h-3.5 text-white" />
              <span>Email via Gmail</span>
            </button>

            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="cursor-pointer px-3 py-2 border border-slate-300 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl hover:border-slate-400 hover:bg-white transition-colors"
            >
              Submit Another Request
            </button>

            <button
              type="button"
              onClick={handleDiscard}
              className="cursor-pointer px-3 py-2 border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center gap-1"
              title="Discard quote and close"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2 bg-white">
          {/* STEP 1. PRODUCTS & QUANTITY (COMPACT SPACE-SAVING CONTAINER) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold text-slate-700 uppercase">
                1. Select Products &amp; Quantities (Multiples of 50):
              </span>
            </div>

            {/* List of Products (Scrollable if many, compact per item) */}
            <div className="space-y-1.5 max-h-[170px] sm:max-h-[195px] overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="py-4 px-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center space-y-1">
                  <p className="text-xs text-slate-700 font-bold font-sans">Quotation cart is currently empty</p>
                  <p className="text-[11px] text-slate-500 font-sans">
                    Click &quot;+ Add Product&quot; below or click &quot;+ Cart&quot; on products in the catalogue.
                  </p>
                </div>
              ) : (
                items.map((item, index) => {
                  const prodObj = PRODUCTS.find((p) => p.id === item.productId) || PRODUCTS[0];
                  return (
                    <div
                      key={`${item.productId}-${index}`}
                      className="p-1.5 sm:p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2 shadow-2xs hover:border-slate-300 transition-colors"
                    >
                      {/* Left: Product Thumbnail & Dropdown */}
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white border border-slate-200 rounded-lg p-0.5 flex items-center justify-center shrink-0 shadow-inner overflow-hidden">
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
                            className="w-full py-1 px-1.5 bg-white border border-slate-300 rounded-md text-[11px] sm:text-xs font-semibold text-slate-900 focus:outline-none focus:border-red-600 cursor-pointer truncate shadow-2xs"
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
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center bg-white border border-slate-300 rounded-md shadow-2xs overflow-hidden h-7">
                          <button
                            type="button"
                            disabled={item.quantity <= 50}
                            onClick={() => handleDecrementQty(item.productId)}
                            className="px-2 h-full text-slate-700 hover:text-red-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors border-r border-slate-200 text-xs font-bold flex items-center justify-center"
                            title="Decrease by 50 units"
                          >
                            <Minus className="w-3 h-3" />
                          </button>

                          <div className="px-2 text-center min-w-[56px]">
                            <span className="font-mono font-black text-xs text-slate-900">
                              {item.quantity}
                            </span>
                            <span className="text-[9px] text-slate-500 font-mono ml-0.5">pcs</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleIncrementQty(item.productId)}
                            className="px-2 h-full text-slate-700 hover:text-red-600 hover:bg-slate-100 cursor-pointer transition-colors border-l border-slate-200 text-xs font-bold flex items-center justify-center"
                            title="Increase by 50 units"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(item.productId)}
                          className="cursor-pointer p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Remove item"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Compact Add Product & Summary Bar */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleAddProduct}
                className="cursor-pointer py-1 px-2.5 bg-slate-50 hover:bg-red-50/60 text-slate-700 hover:text-red-600 font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-wider rounded-lg border border-dashed border-slate-300 hover:border-red-300 transition-all flex items-center gap-1 shadow-2xs"
              >
                <Plus className="w-3 h-3 text-red-600" />
                <span>+ Add Product</span>
              </button>

              <div className="text-[10px] sm:text-[11px] font-mono text-slate-600 flex items-center gap-1.5 bg-slate-100/90 px-2.5 py-1 rounded-md border border-slate-200">
                <span>{items.length} {items.length === 1 ? 'Product' : 'Products'}</span>
                <span className="text-slate-300">•</span>
                <span>Total: <strong className="text-red-600 font-bold">{totalUnits} units</strong></span>
              </div>
            </div>
          </div>

          {/* STEP 2. BUSINESS CATEGORY (COMPACT SINGLE ROW) */}
          <div className="space-y-1 pt-1.5 border-t border-slate-200/80">
            <span className="text-[10px] font-mono font-bold text-slate-700 uppercase block">
              2. Business Category:
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {['Dealer', 'Distributor', 'Retailer', 'Workshop'].map((type) => (
                <button
                  type="button"
                  key={type}
                  onClick={() => setBusinessType(type)}
                  className={`cursor-pointer py-1 px-1.5 text-[11px] font-sans transition-all text-center rounded-lg border ${
                    businessType === type
                      ? 'bg-red-600 text-white font-black border-red-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 font-medium'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* STEP 3. CONTACT DETAILS (COMPACT 3x2 GRID) */}
          <div className="space-y-1 pt-1.5 border-t border-slate-200/80">
            <span className="text-[10px] font-mono font-bold text-slate-700 uppercase block">
              3. Contact &amp; Dispatch Destination:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-7.5"
              />

              <input
                type="text"
                placeholder="Business / Shop Name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-7.5"
              />

              <input
                type="tel"
                required
                placeholder="Phone / WhatsApp *"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-7.5"
              />

              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-7.5"
              />

              <input
                type="text"
                placeholder="City, State"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-7.5"
              />

              <input
                type="text"
                placeholder="Order Notes / Dispatch"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-600 h-7.5"
              />
            </div>
          </div>

          {/* ACTION BUTTONS (SUBMIT, DISCARD) */}
          <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
            <button
              type="submit"
              disabled={items.length === 0}
              className="flex-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed py-2 px-3 bg-gradient-to-r from-red-600 via-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 border border-red-500/40"
            >
              <span>SUBMIT QUOTE REQUEST</span>
              <ArrowRight className="w-3.5 h-3.5 text-white" />
            </button>

            <button
              type="button"
              onClick={handleDiscard}
              className="cursor-pointer py-2 px-3.5 border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-1 shrink-0"
              title="Discard quote and clear cart"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-600" />
              <span>DISCARD</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
