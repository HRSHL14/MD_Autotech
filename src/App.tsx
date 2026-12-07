/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { createPortal } from 'react-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import HeroVideoBanner from './components/HeroVideoBanner';
import SuspensionOverview from './components/SuspensionOverview';
import BrandLogoMarquee from './components/BrandLogoMarquee';
import CorporateVisionMission from './components/CorporateVisionMission';
import FindYourPart from './components/FindYourPart';
import B2BPartnersSection from './components/B2BPartnersSection';
import ProductCatalog from './components/ProductCatalog';
import QualityAssurance from './components/QualityAssurance';
import ManufacturingCapabilities from './components/ManufacturingCapabilities';
import AboutUs from './components/AboutUs';
import QuoteBuilder from './components/QuoteBuilder';
import AuthPage from './components/AuthPage';
import { PRODUCTS } from './data';
import { Product, CartItem } from './types';
import { X } from 'lucide-react';

const AdminPortal = lazy(() => import('./components/AdminPortal'));
const UserOrdersPage = lazy(() => import('./components/UserOrdersPage'));

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-slate-500 font-mono text-xs">Loading portal module...</p>
    </div>
  </div>
);

const CART_STORAGE_KEY = 'md_autotech_cart_v1';

const getInitialTab = (): string => {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.replace('#', '').trim();
    if (hash) return hash;
    const saved = sessionStorage.getItem('md_active_tab');
    if (saved) return saved;
  }
  return 'home';
};

export default function App() {
  const [activeTab, setActiveTab] = useState<string>(getInitialTab);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteModalProduct, setQuoteModalProduct] = useState<string>('');
  const [quoteModalBusinessType, setQuoteModalBusinessType] = useState<string>('Dealer');

  // User cache: Cart initialized from localStorage
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Failed to load cart from cache', e);
    }
    return [];
  });

  // Persist activeTab to sessionStorage and keep URL hash aligned
  useEffect(() => {
    try {
      sessionStorage.setItem('md_active_tab', activeTab);
      if (window.location.hash.replace('#', '') !== activeTab) {
        window.history.replaceState({ tab: activeTab }, '', `#${activeTab}`);
      }
    } catch (e) {}
  }, [activeTab]);

  // Sync cart to user cache (localStorage)
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch (e) {
      console.error('Failed to save cart to cache', e);
    }
  }, [cartItems]);

  // Anti-scroll: Prevent body background scrolling when quotation popup is open
  useEffect(() => {
    if (quoteModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [quoteModalOpen]);

  // Handle mobile hardware back button, hashchange, and browser history
  useEffect(() => {
    const handlePopAndHashState = () => {
      if (quoteModalOpen) {
        setQuoteModalOpen(false);
        return;
      }
      
      const currentHash = window.location.hash.replace('#', '').trim();
      if (currentHash) {
        setActiveTab(currentHash);
      } else {
        setActiveTab('home');
      }
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && quoteModalOpen) {
        setQuoteModalOpen(false);
      }
    };

    window.addEventListener('popstate', handlePopAndHashState);
    window.addEventListener('hashchange', handlePopAndHashState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopAndHashState);
      window.removeEventListener('hashchange', handlePopAndHashState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [quoteModalOpen]);

  const handleTabChange = (tab: string) => {
    if (tab !== activeTab) {
      window.history.pushState({ tab }, '', `#${tab}`);
      setActiveTab(tab);
      try {
        sessionStorage.setItem('md_active_tab', tab);
      } catch (e) {}
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (productId: string, quantity = 50) => {
    setCartItems((prev) => {
      const idx = prev.findIndex((it) => it.productId === productId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + quantity,
        };
        return updated;
      }
      return [...prev, { productId, quantity }];
    });
  };

  const handleClearCart = () => {
    setCartItems([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch (e) {}
  };

  const handleOpenQuoteModal = (productName?: string, businessType?: string) => {
    if (productName) {
      setQuoteModalProduct(productName);
    } else {
      setQuoteModalProduct('');
    }
    if (businessType) setQuoteModalBusinessType(businessType);
    else setQuoteModalBusinessType('Dealer');
    setQuoteModalOpen(true);
  };

  const handleSelectProductFromFitment = (product: Product) => {
    handleTabChange('products');
  };

  if (activeTab === 'admin') {
    return (
      <Suspense fallback={<PageLoader />}>
        <AdminPortal onBackToStore={() => handleTabChange('home')} />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 font-sans flex flex-col justify-between selection:bg-red-600 selection:text-white" id="mdautotech-portal">
      
      {/* 1. Global Navigation Header with Cart Badge */}
      <Header
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        onOpenQuoteModal={() => handleOpenQuoteModal()}
        cartCount={cartItems.length}
      />

      {/* 2. Main Content Container */}
      <main className="flex-grow w-full">
        
        {/* TAB 1: HOME (B2B Landing & Manufacturer Portfolio) */}
        {activeTab === 'home' && (
          <div className="space-y-0 w-full" id="home-tab">
            {/* Hero Section */}
            <HeroVideoBanner
              setActiveTab={handleTabChange}
              onOpenQuoteModal={() => handleOpenQuoteModal()}
            />

            {/* B2B Target Audience & Trade Section */}
            <B2BPartnersSection
              setActiveTab={handleTabChange}
              onOpenQuoteModal={(bType) => handleOpenQuoteModal(undefined, bType)}
            />

            {/* Exploded Suspension Technical Architecture & Overview */}
            <SuspensionOverview
              setActiveTab={handleTabChange}
              onOpenQuoteModal={() => handleOpenQuoteModal()}
            />

            {/* Featured Product Range Homepage Preview */}
            <FindYourPart
              setActiveTab={handleTabChange}
              onSelectProduct={handleSelectProductFromFitment}
              onOpenQuoteModal={(prodName) => handleOpenQuoteModal(prodName)}
            />

            {/* Brand Logos Infinite Sliding Marquee */}
            <BrandLogoMarquee />

            {/* Corporate Vision & Mission Section */}
            <CorporateVisionMission />
          </div>
        )}

        {/* TAB 2: PRODUCTS CATALOGUE */}
        {activeTab === 'products' && (
          <div className="max-w-[1440px] mx-auto px-2 sm:px-6 lg:px-8 py-4 sm:py-6">
            <ProductCatalog
              onOpenQuoteModal={(prodName) => handleOpenQuoteModal(prodName)}
              onAddToCart={handleAddToCart}
              cartItems={cartItems}
            />
          </div>
        )}

        {/* TAB 4: QUALITY ASSURANCE */}
        {activeTab === 'quality' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
            <QualityAssurance />
          </div>
        )}

        {/* TAB 5: ORDERS & CONSIGNMENT TRACKING (Replaced Manufacturing) */}
        {(activeTab === 'orders' || activeTab === 'manufacturing') && (
          <Suspense fallback={<PageLoader />}>
            <UserOrdersPage
              onOpenQuoteModal={(prodName) => handleOpenQuoteModal(prodName)}
              onNavigateProducts={() => handleTabChange('products')}
              onNavigateAuth={() => handleTabChange('auth')}
              onAddToCart={handleAddToCart}
            />
          </Suspense>
        )}

        {/* TAB 6: ABOUT US */}
        {activeTab === 'about' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
            <AboutUs />
          </div>
        )}

        {/* TAB 7: PARTNER AUTH (LOGIN / REGISTER) */}
        {activeTab === 'auth' && (
          <AuthPage
            onNavigateHome={() => handleTabChange('home')}
            onNavigateProducts={() => handleTabChange('products')}
            onOpenQuoteModal={() => handleOpenQuoteModal()}
            onNavigateAdmin={() => handleTabChange('admin')}
          />
        )}

      </main>

      {/* 3. Global Wholesale Quote Modal - Does NOT close on clicking empty space, only on close button or discard */}
      {quoteModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 select-none cursor-default"
        >
          <div
            className="bg-white border border-slate-200/90 max-w-2xl w-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-2xl relative cursor-default select-text max-h-[94vh] flex flex-col overflow-hidden"
          >
            {/* Close Button - Explicit close action */}
            <button
              onClick={() => setQuoteModalOpen(false)}
              className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white font-mono font-bold text-xs tracking-wider rounded-full shadow-md transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer z-30 group hover:scale-105"
              aria-label="Close modal"
              title="Close quotation"
            >
              <span>Close</span>
              <X className="w-3.5 h-3.5 text-white group-hover:rotate-90 transition-transform duration-300" />
            </button>

            <div className="overflow-y-auto pr-0.5">
              <QuoteBuilder
                initialProductName={quoteModalProduct}
                initialBusinessType={quoteModalBusinessType}
                cartItems={cartItems}
                onUpdateCart={setCartItems}
                onClearCart={handleClearCart}
                onCloseModal={() => setQuoteModalOpen(false)}
                onNavigateAuth={() => {
                  setQuoteModalOpen(false);
                  handleTabChange('auth');
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 4. Footer Component */}
      <Footer
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        onOpenQuoteModal={() => handleOpenQuoteModal()}
      />
    </div>
  );
}
