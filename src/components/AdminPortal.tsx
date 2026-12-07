import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  PackageCheck,
  Truck,
  History,
  AlertTriangle,
  Boxes,
  Search,
  Filter,
  Plus,
  Download,
  Printer,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ShieldAlert,
  RefreshCw,
  Edit3,
  Trash2,
  X,
  Lock,
  Unlock,
  Calendar,
  FileText,
  Copy,
  Check,
  Phone,
  Mail,
  MapPin,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ChevronRight,
  Send,
  Eye,
  BarChart3,
  PieChart,
  Layers,
  Activity,
  Sparkles,
  Users,
  Bell
} from 'lucide-react';
import { AdminOrder, InventoryItem, OrderStatus } from '../types';
import {
  fetchAdminOrders,
  fetchInventory,
  updateOrderStatus,
  updateInventoryStock,
  addNewInventorySKU,
  createAdminOrder,
  deductInventoryForOrder,
  isSupabaseOrdersTableAvailable,
} from '../lib/adminService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface AdminPortalProps {
  onBackToStore?: () => void;
}

export default function AdminPortal({ onBackToStore }: AdminPortalProps) {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('md_admin_auth') === 'true' || localStorage.getItem('md_admin_auth') === 'true';
  });
  const [adminPin, setAdminPin] = useState('');
  const [authError, setAuthError] = useState('');
  const [isCloudSyncActive, setIsCloudSyncActive] = useState<boolean>(false);

  // Main Active Tab inside Admin Portal
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'orders' | 'inventory' | 'history' | 'stats' | 'dealers'>('dashboard');
  const [dealerSearch, setDealerSearch] = useState('');
  const [realtimeAlert, setRealtimeAlert] = useState<{ orderNumber: string; company: string; units: number } | null>(null);
  const [stockDispatchToast, setStockDispatchToast] = useState<string | null>(null);

  // Stats Parameters Filter
  const [statsTimeRange, setStatsTimeRange] = useState<'all' | '30d' | '7d'>('all');
  const [statsParameterView, setStatsParameterView] = useState<'all' | 'brands' | 'regions' | 'inventory' | 'transporters'>('all');

  // Orders State
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'pending' | 'dispatched' | 'delivered' | 'approved'>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);

  // Dispatch Modal State
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [orderToDispatch, setOrderToDispatch] = useState<AdminOrder | null>(null);
  const [transporterName, setTransporterName] = useState('VRL Logistics Express');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [dispatchNotes, setDispatchNotes] = useState('');

  // Inventory State
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'low_stock' | 'out_of_stock' | 'Hero' | 'Honda' | 'Bajaj' | 'TVS' | 'Yamaha'>('all');
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [newStockVal, setNewStockVal] = useState<number>(0);

  // New SKU Modal
  const [newSkuModalOpen, setNewSkuModalOpen] = useState(false);
  const [newSkuPartNo, setNewSkuPartNo] = useState('');
  const [newSkuName, setNewSkuName] = useState('');
  const [newSkuBrand, setNewSkuBrand] = useState('Hero');
  const [newSkuCategory, setNewSkuCategory] = useState('Rear Shock Absorber');
  const [newSkuStock, setNewSkuStock] = useState(100);
  const [newSkuCost, setNewSkuCost] = useState(290);
  const [newSkuWholesale, setNewSkuWholesale] = useState(410);
  const [newSkuLocation, setNewSkuLocation] = useState('Rack A-1');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshSuccess, setRefreshSuccess] = useState(false);

  // Load Data
  const loadData = async () => {
    setIsRefreshing(true);
    setOrdersLoading(true);
    setInventoryLoading(true);
    try {
      const [ords, invs, cloudAvail] = await Promise.all([
        fetchAdminOrders(),
        fetchInventory(),
        isSupabaseOrdersTableAvailable(),
      ]);
      setOrders(ords);
      setInventory(invs);
      setIsCloudSyncActive(cloudAvail);
      setRefreshSuccess(true);
      setTimeout(() => setRefreshSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setOrdersLoading(false);
      setInventoryLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
      isSupabaseOrdersTableAvailable().then(setIsCloudSyncActive);

      const handleOrdersUpdate = () => {
        fetchAdminOrders().then(setOrders);
      };
      const handleInvUpdate = () => {
        fetchInventory().then(setInventory);
      };

      // 1. Same-window custom events
      window.addEventListener('md_orders_updated', handleOrdersUpdate);
      window.addEventListener('md_inventory_updated', handleInvUpdate);

      // 2. Cross-tab storage synchronization
      const handleStorageChange = (e: StorageEvent) => {
        if (!e.key || e.key === 'md_autotech_admin_orders_v1') {
          handleOrdersUpdate();
        }
        if (!e.key || e.key === 'md_autotech_admin_inventory_v1') {
          handleInvUpdate();
        }
      };
      window.addEventListener('storage', handleStorageChange);

      // 3. Supabase Realtime Channel for instant live order alerts
      let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
      if (isSupabaseConfigured) {
        realtimeChannel = supabase
          .channel('admin-orders-realtime')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'orders' },
            (payload) => {
              const newOrd = payload.new as AdminOrder;
              if (newOrd?.orderNumber) {
                setRealtimeAlert({
                  orderNumber: newOrd.orderNumber,
                  company: newOrd.companyName || newOrd.customerName || 'B2B Partner',
                  units: newOrd.totalUnits || 0,
                });
              }
              handleOrdersUpdate();
            }
          )
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'orders' },
            () => {
              handleOrdersUpdate();
            }
          )
          .subscribe();
      }

      // 4. Auto-polling fallback every 5s for local-only / cross-tab responsiveness
      const pollTimer = setInterval(() => {
        fetchAdminOrders().then((ords) => {
          setOrders((prev) => {
            if (prev.length !== ords.length || JSON.stringify(prev[0]) !== JSON.stringify(ords[0])) {
              return ords;
            }
            return prev;
          });
        });
        isSupabaseOrdersTableAvailable().then(setIsCloudSyncActive);
      }, 5000);

      return () => {
        window.removeEventListener('md_orders_updated', handleOrdersUpdate);
        window.removeEventListener('md_inventory_updated', handleInvUpdate);
        window.removeEventListener('storage', handleStorageChange);
        clearInterval(pollTimer);
        if (realtimeChannel) {
          supabase.removeChannel(realtimeChannel);
        }
      };
    }
  }, [isAuthenticated]);

  // Handle Login
  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // Default admin credentials: PIN "1234" or "admin" or password "admin123"
    if (adminPin === '1234' || adminPin.toLowerCase() === 'admin' || adminPin === 'admin123') {
      setIsAuthenticated(true);
      sessionStorage.setItem('md_admin_auth', 'true');
      localStorage.setItem('md_admin_auth', 'true');
      setAuthError('');
    } else {
      setAuthError('Invalid Admin Passcode. Default passcode is: 1234 or admin');
    }
  };

  const handleAdminLogout = () => {
    sessionStorage.removeItem('md_admin_auth');
    localStorage.removeItem('md_admin_auth');
    setIsAuthenticated(false);
  };

  const handleCreateTestOrder = async () => {
    const testOrder = await createAdminOrder({
      customerName: 'Quick Test Dealer',
      companyName: 'MD Auto Spares Express',
      email: 'dealer@portal.mdautotech.com',
      phone: '+91 98220 11223',
      city: 'Pune Central Warehouse',
      businessType: 'Dealer',
      items: [
        {
          productId: 'md2007',
          partNo: 'MD2007',
          name: 'HR Splendor BCG Damper Assembly',
          quantity: 100,
          unitPrice: 420,
        },
      ],
      totalUnits: 100,
      estimatedValue: 42000,
      message: 'Verified instant test order from Admin Console',
      status: 'pending',
    });
    const updated = await fetchAdminOrders();
    setOrders(updated);
    setOrderStatusFilter('pending');
    setCurrentTab('orders');
  };

  // Compute Metrics & Multi-Parameter Analytics
  const stats = useMemo(() => {
    const now = Date.now();
    const filteredByTime = orders.filter((o) => {
      if (statsTimeRange === '7d') {
        return now - new Date(o.createdAt).getTime() <= 7 * 86400 * 1000;
      }
      if (statsTimeRange === '30d') {
        return now - new Date(o.createdAt).getTime() <= 30 * 86400 * 1000;
      }
      return true;
    });

    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === 'pending');
    const dispatchedOrders = orders.filter((o) => o.status === 'dispatched');
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const totalPipelineValue = orders.reduce((sum, o) => sum + (o.estimatedValue || 0), 0);
    const totalUnitsOrdered = orders.reduce((sum, o) => sum + (o.totalUnits || 0), 0);

    const lowStockItems = inventory.filter((item) => item.currentStock <= item.minThreshold && item.currentStock > 0);
    const outOfStockItems = inventory.filter((item) => item.currentStock === 0);
    const healthyStockItems = inventory.filter((item) => item.currentStock > item.minThreshold);
    const totalInventoryUnits = inventory.reduce((sum, item) => sum + item.currentStock, 0);
    const totalInventoryValuation = inventory.reduce((sum, item) => sum + item.currentStock * item.unitCost, 0);
    const totalWholesaleValuation = inventory.reduce((sum, item) => sum + item.currentStock * item.wholesalePrice, 0);
    const potentialGrossMargin = totalWholesaleValuation - totalInventoryValuation;

    // Time-filtered parameters for Stats Tab
    const tfOrdersCount = filteredByTime.length;
    const tfPipelineValue = filteredByTime.reduce((sum, o) => sum + (o.estimatedValue || 0), 0);
    const tfUnitsOrdered = filteredByTime.reduce((sum, o) => sum + (o.totalUnits || 0), 0);
    const avgOrderValue = tfOrdersCount > 0 ? Math.round(tfPipelineValue / tfOrdersCount) : 0;
    const avgUnitsPerOrder = tfOrdersCount > 0 ? Math.round(tfUnitsOrdered / tfOrdersCount) : 0;
    const fulfillmentRate =
      tfOrdersCount > 0
        ? Math.round(
            (filteredByTime.filter((o) => o.status === 'dispatched' || o.status === 'delivered').length /
              tfOrdersCount) *
              100
          )
        : 0;

    // Parameter: Brand Demand Distribution
    const brandMap: Record<string, { units: number; value: number; ordersCount: number; color: string; badge: string }> = {
      Hero: { units: 0, value: 0, ordersCount: 0, color: '#dc2626', badge: 'bg-red-50 text-red-700 border-red-200' },
      Honda: { units: 0, value: 0, ordersCount: 0, color: '#d97706', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
      Bajaj: { units: 0, value: 0, ordersCount: 0, color: '#2563eb', badge: 'bg-blue-50 text-blue-800 border-blue-200' },
      TVS: { units: 0, value: 0, ordersCount: 0, color: '#059669', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
      Yamaha: { units: 0, value: 0, ordersCount: 0, color: '#7c3aed', badge: 'bg-purple-50 text-purple-800 border-purple-200' },
    };

    filteredByTime.forEach((o) => {
      o.items.forEach((it) => {
        const pNo = it.partNo.toUpperCase();
        let b = 'Hero';
        if (pNo.startsWith('MD1') || it.name.includes('Shine') || it.name.includes('Honda')) b = 'Honda';
        else if (pNo.startsWith('MD3') || it.name.includes('Platina') || it.name.includes('Bajaj')) b = 'Bajaj';
        else if (pNo.startsWith('MD4') || it.name.includes('Star City') || it.name.includes('TVS')) b = 'TVS';
        else if (pNo.startsWith('MD5') || it.name.includes('Yamaha')) b = 'Yamaha';
        else if (pNo.startsWith('MD2') || it.name.includes('Splendor') || it.name.includes('Hero')) b = 'Hero';

        brandMap[b].units += it.quantity;
        brandMap[b].value += it.quantity * (it.unitPrice || 420);
        brandMap[b].ordersCount += 1;
      });
    });

    // Parameter: Regional Distribution (Cities)
    const cityMap: Record<string, { count: number; units: number; value: number }> = {};
    filteredByTime.forEach((o) => {
      const cityClean = o.city ? o.city.split(',')[0].trim() : 'Central Bay';
      if (!cityMap[cityClean]) cityMap[cityClean] = { count: 0, units: 0, value: 0 };
      cityMap[cityClean].count += 1;
      cityMap[cityClean].units += o.totalUnits || 0;
      cityMap[cityClean].value += o.estimatedValue || 0;
    });

    const topRegions = Object.entries(cityMap)
      .map(([city, data]) => ({ city, ...data }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 6);

    // Parameter: Logistics Transporters
    const transporterMap: Record<string, { count: number; units: number }> = {};
    filteredByTime.forEach((o) => {
      const t = o.transporterName || 'Pending Carrier Assignment';
      if (!transporterMap[t]) transporterMap[t] = { count: 0, units: 0 };
      transporterMap[t].count += 1;
      transporterMap[t].units += o.totalUnits || 0;
    });

    // Parameter: Customer Business Channels
    const channelMap: Record<string, number> = {};
    filteredByTime.forEach((o) => {
      const c = o.businessType || 'Dealer';
      channelMap[c] = (channelMap[c] || 0) + 1;
    });

    return {
      totalOrders,
      pendingCount: pendingOrders.length,
      dispatchedCount: dispatchedOrders.length,
      deliveredCount: deliveredOrders.length,
      totalPipelineValue,
      totalUnitsOrdered,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      healthyStockCount: healthyStockItems.length,
      totalInventoryUnits,
      totalInventoryValuation,
      totalWholesaleValuation,
      potentialGrossMargin,
      tfOrdersCount,
      tfPipelineValue,
      tfUnitsOrdered,
      avgOrderValue,
      avgUnitsPerOrder,
      fulfillmentRate,
      brandMap,
      topRegions,
      transporterMap,
      channelMap,
      lowStockItems,
    };
  }, [orders, inventory, statsTimeRange]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      const matchesStatus = orderStatusFilter === 'all' || ord.status === orderStatusFilter;
      const q = orderSearchQuery.toLowerCase();
      const matchesQuery =
        !q ||
        (ord.orderNumber && ord.orderNumber.toLowerCase().includes(q)) ||
        (ord.customerName && ord.customerName.toLowerCase().includes(q)) ||
        (ord.companyName && ord.companyName.toLowerCase().includes(q)) ||
        (ord.phone && ord.phone.toLowerCase().includes(q)) ||
        (ord.city && ord.city.toLowerCase().includes(q)) ||
        (Array.isArray(ord.items) && ord.items.some((it) => (it.partNo && it.partNo.toLowerCase().includes(q)) || (it.name && it.name.toLowerCase().includes(q))));

      return matchesStatus && Boolean(matchesQuery);
    });
  }, [orders, orderStatusFilter, orderSearchQuery]);

  // Filtered Inventory
  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      let matchesCategory = true;
      if (inventoryFilter === 'low_stock') matchesCategory = item.currentStock <= item.minThreshold;
      else if (inventoryFilter === 'out_of_stock') matchesCategory = item.currentStock === 0;
      else if (['Hero', 'Honda', 'Bajaj', 'TVS', 'Yamaha'].includes(inventoryFilter)) {
        matchesCategory = item.brand === inventoryFilter;
      }

      const q = inventorySearch.toLowerCase();
      const matchesSearch =
        !q ||
        item.partNo.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.location?.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [inventory, inventoryFilter, inventorySearch]);

  // Order Actions
  const handleUpdateStatus = async (orderId: string, status: OrderStatus) => {
    await updateOrderStatus(orderId, status);
    const updated = await fetchAdminOrders();
    setOrders(updated);
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status });
    }
  };

  const handleOpenDispatchModal = (order: AdminOrder) => {
    setOrderToDispatch(order);
    setTrackingNumber(`TRK-${Math.floor(100000 + Math.random() * 900000)}`);
    setDispatchModalOpen(true);
  };

  const handleConfirmDispatch = async () => {
    if (!orderToDispatch) return;
    const wasAlreadyDispatched = orderToDispatch.status === 'dispatched' || orderToDispatch.status === 'delivered';

    await updateOrderStatus(orderToDispatch.id, 'dispatched', {
      trackingNumber,
      transporterName,
      notes: dispatchNotes || 'Consignment handed over to carrier.',
    });

    if (!wasAlreadyDispatched) {
      const { deductedCount, lowStockWarnings } = await deductInventoryForOrder(orderToDispatch);
      if (deductedCount > 0) {
        const updatedInv = await fetchInventory();
        setInventory(updatedInv);
        setStockDispatchToast(
          lowStockWarnings.length > 0
            ? `Dispatched ${orderToDispatch.orderNumber}: Deducted ${deductedCount} SKU(s). Low stock alert: ${lowStockWarnings.join(', ')}`
            : `Dispatched ${orderToDispatch.orderNumber}: Auto-deducted ${deductedCount} SKU(s) from warehouse inventory.`
        );
        setTimeout(() => setStockDispatchToast(null), 8000);
      }
    }

    setDispatchModalOpen(false);
    setOrderToDispatch(null);
    setDispatchNotes('');
    const updated = await fetchAdminOrders();
    setOrders(updated);
  };

  // Dealer Directory Aggregation
  const dealersDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        companyName: string;
        customerName: string;
        businessType: string;
        email: string;
        phone: string;
        city: string;
        totalOrders: number;
        pendingOrders: number;
        totalUnits: number;
        lifetimeValue: number;
        lastOrderDate: string;
      }
    >();

    orders.forEach((ord) => {
      if (ord.status === 'cancelled') return;
      const key = (ord.email || ord.companyName || ord.phone || ord.customerName).toLowerCase().trim();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          companyName: ord.companyName || ord.customerName,
          customerName: ord.customerName,
          businessType: ord.businessType || 'Partner',
          email: ord.email || '—',
          phone: ord.phone || '—',
          city: ord.city || 'Central Warehouse',
          totalOrders: 1,
          pendingOrders: ord.status === 'pending' ? 1 : 0,
          totalUnits: ord.totalUnits || 0,
          lifetimeValue: ord.estimatedValue || 0,
          lastOrderDate: ord.createdAt,
        });
      } else {
        existing.totalOrders += 1;
        if (ord.status === 'pending') existing.pendingOrders += 1;
        existing.totalUnits += ord.totalUnits || 0;
        existing.lifetimeValue += ord.estimatedValue || 0;
        if (new Date(ord.createdAt) > new Date(existing.lastOrderDate)) {
          existing.lastOrderDate = ord.createdAt;
        }
      }
    });

    const q = dealerSearch.toLowerCase().trim();
    return Array.from(map.values())
      .filter(
        (d) =>
          !q ||
          d.companyName.toLowerCase().includes(q) ||
          d.customerName.toLowerCase().includes(q) ||
          d.city.toLowerCase().includes(q) ||
          d.email.toLowerCase().includes(q) ||
          d.phone.includes(q)
      )
      .sort((a, b) => b.lifetimeValue - a.lifetimeValue);
  }, [orders, dealerSearch]);

  // Quick Stock Adjustments
  const handleQuickStockChange = async (itemId: string, delta: number) => {
    await updateInventoryStock(itemId, delta, false);
    const updated = await fetchInventory();
    setInventory(updated);
  };

  const handleSaveStockDirect = async (itemId: string) => {
    await updateInventoryStock(itemId, newStockVal, true);
    setEditingStockId(null);
    const updated = await fetchInventory();
    setInventory(updated);
  };

  // Add New SKU
  const handleAddNewSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkuPartNo || !newSkuName) return;

    await addNewInventorySKU({
      productId: `md-${newSkuPartNo.toLowerCase()}`,
      partNo: newSkuPartNo.toUpperCase(),
      name: newSkuName,
      brand: newSkuBrand,
      category: newSkuCategory,
      currentStock: Number(newSkuStock),
      minThreshold: 80,
      unitCost: Number(newSkuCost),
      wholesalePrice: Number(newSkuWholesale),
      location: newSkuLocation,
    });

    setNewSkuModalOpen(false);
    setNewSkuPartNo('');
    setNewSkuName('');
    const updated = await fetchInventory();
    setInventory(updated);
  };

  // CSV Export for Orders
  const exportOrdersCSV = () => {
    const headers = ['Order Number', 'Date', 'Customer', 'Company', 'Phone', 'City', 'Status', 'Total Units', 'Value (INR)', 'Courier', 'Tracking'];
    const rows = orders.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleDateString(),
      `"${o.customerName}"`,
      `"${o.companyName}"`,
      `"${o.phone}"`,
      `"${o.city}"`,
      o.status.toUpperCase(),
      o.totalUnits,
      o.estimatedValue || 0,
      `"${o.transporterName || 'N/A'}"`,
      `"${o.trackingNumber || 'N/A'}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MD_Autotech_Orders_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };


  // ================= RENDER LOGIN SCREEN =================
  if (!isAuthenticated) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-slate-900 to-red-600" />
          
          <div className="text-center mb-6 pt-2">
            <div className="w-14 h-14 bg-slate-900 text-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-md border border-slate-700">
              <Lock className="w-7 h-7 text-red-500" />
            </div>
            <span className="text-[11px] font-mono tracking-widest text-red-600 font-bold bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">
              Restricted Warehouse & Management
            </span>
            <h1 className="text-2xl font-black text-slate-900 mt-2 font-heading tracking-tight">
              MD AutoTech Admin Portal
            </h1>
            <p className="text-slate-500 text-xs mt-1">
              Live Order Pipeline, Dispatches, Real-Time Inventory & Stock Alerts
            </p>
          </div>

          {authError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold tracking-wider text-slate-700 mb-1.5">
                Admin Passcode / Master Key
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Enter passcode (e.g. 1234 or admin)"
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 focus:bg-white border border-slate-300 focus:border-red-600 rounded-xl text-slate-900 text-sm focus:outline-none transition-all font-mono"
                  autoFocus
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                <span>Default admin passcode:</span>
                <button
                  type="button"
                  onClick={() => setAdminPin('1234')}
                  className="text-red-600 font-mono font-bold hover:underline"
                >
                  1234
                </button>
                <span>or</span>
                <button
                  type="button"
                  onClick={() => setAdminPin('admin')}
                  className="text-red-600 font-mono font-bold hover:underline"
                >
                  admin
                </button>
              </p>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs tracking-wider rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-700"
            >
              <Unlock className="w-4 h-4 text-red-500" />
              <span>Unlock Admin Console</span>
            </button>
          </form>

          {onBackToStore && (
            <div className="text-center pt-4 border-t border-slate-100 mt-6">
              <button
                onClick={onBackToStore}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
              >
                ← Return to Public Catalog
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ================= RENDER AUTHENTICATED PORTAL =================
  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 select-text pb-16">
      
      {/* Top Admin Bar */}
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-red-600 text-white rounded-xl flex items-center justify-center shadow-inner">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-red-400 font-bold tracking-widest">
                  Enterprise Operations
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <h1 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                MD AutoTech Admin & Inventory Console
              </h1>
            </div>
          </div>

          {/* Quick Tab Switcher */}
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto py-1">
            <button
              onClick={() => setCurrentTab('dashboard')}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                currentTab === 'dashboard'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => {
                setCurrentTab('orders');
                setOrderStatusFilter('pending');
              }}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 relative ${
                currentTab === 'orders' && orderStatusFilter === 'pending'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pending Orders</span>
              {stats.pendingCount > 0 && (
                <span className="bg-amber-400 text-slate-950 font-mono text-[10px] font-black px-1.5 py-0.2 rounded-full">
                  {stats.pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setCurrentTab('orders');
                setOrderStatusFilter('dispatched');
              }}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                currentTab === 'orders' && orderStatusFilter === 'dispatched'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Dispatched</span>
              {stats.dispatchedCount > 0 && (
                <span className="bg-blue-400 text-slate-950 font-mono text-[10px] font-black px-1.5 py-0.2 rounded-full">
                  {stats.dispatchedCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setCurrentTab('inventory')}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                currentTab === 'inventory'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Inventory & Stock</span>
              {stats.lowStockCount > 0 && (
                <span className="bg-red-500 text-white font-mono text-[10px] font-black px-1.5 py-0.2 rounded-full animate-pulse">
                  {stats.lowStockCount} Low
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setCurrentTab('orders');
                setOrderStatusFilter('all');
              }}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                currentTab === 'orders' && orderStatusFilter === 'all'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>All Orders</span>
            </button>

            <button
              onClick={() => setCurrentTab('stats')}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                currentTab === 'stats'
                  ? 'bg-red-600 text-white shadow-sm font-black'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analytics &amp; Stats</span>
            </button>

            <button
              onClick={() => setCurrentTab('dealers')}
              className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                currentTab === 'dealers'
                  ? 'bg-red-600 text-white shadow-sm font-black'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Dealers ({dealersDirectory.length})</span>
            </button>
          </nav>

          {/* Right Action */}
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={isRefreshing}
              title="Refresh Data (Orders, Inventory & Cloud Status)"
              className="px-2.5 py-1.5 text-xs text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg cursor-pointer transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isRefreshing ? 'animate-spin text-red-500' : ''}`} />
              <span className="font-mono text-[11px] font-bold">
                {refreshSuccess ? 'Updated!' : isRefreshing ? 'Refreshing...' : 'Refresh'}
              </span>
            </button>
            <button
              onClick={handleAdminLogout}
              className="px-3 py-1.5 text-xs font-bold text-red-300 hover:text-white bg-red-950/60 hover:bg-red-900 border border-red-800/80 rounded-lg cursor-pointer transition-colors"
            >
              Exit Admin
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-[1520px] mx-auto px-4 sm:px-8 py-6 space-y-6">

        {/* Live Realtime Order Alert Banner */}
        {realtimeAlert && (
          <div className="bg-emerald-950 text-white border border-emerald-700 rounded-2xl px-4 py-3 flex items-center justify-between gap-4 shadow-lg animate-in fade-in">
            <div className="flex items-center gap-3 text-xs">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0 animate-pulse">
                <Bell className="w-4 h-4 text-white" />
              </div>
              <div>
                <span className="font-mono font-bold text-emerald-300 uppercase text-[10px]">
                  Live Incoming Order Alert
                </span>
                <p className="font-bold text-sm">
                  New wholesale quote <span className="font-mono text-emerald-300">{realtimeAlert.orderNumber}</span> from{' '}
                  {realtimeAlert.company} ({realtimeAlert.units} units)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setCurrentTab('orders');
                  setOrderStatusFilter('pending');
                  setRealtimeAlert(null);
                }}
                className="cursor-pointer px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl"
              >
                Review Order
              </button>
              <button
                onClick={() => setRealtimeAlert(null)}
                className="cursor-pointer p-1 text-emerald-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Auto Stock Deduction Toast */}
        {stockDispatchToast && (
          <div className="bg-blue-950 text-white border border-blue-700 rounded-2xl px-4 py-3 flex items-center justify-between gap-4 shadow-md animate-in fade-in">
            <div className="flex items-center gap-2.5 text-xs">
              <Boxes className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="font-semibold">{stockDispatchToast}</span>
            </div>
            <button onClick={() => setStockDispatchToast(null)} className="cursor-pointer text-blue-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ---------------- 1. DASHBOARD OVERVIEW ---------------- */}
        {currentTab === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Top Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Card 1: Orders Pending */}
              <div
                onClick={() => {
                  setCurrentTab('orders');
                  setOrderStatusFilter('pending');
                }}
                className="bg-white border-2 border-amber-200 rounded-2xl p-5 shadow-sm hover:shadow-md cursor-pointer transition-all relative overflow-hidden group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Action Required
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Clock className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-3xl font-black text-slate-900 font-mono">
                    {stats.pendingCount}
                  </h3>
                  <p className="text-xs font-bold text-slate-600 mt-1 flex items-center justify-between">
                    <span>Orders Pending Approval</span>
                    <span className="text-amber-600 text-[11px] group-hover:translate-x-0.5 transition-transform">View →</span>
                  </p>
                </div>
              </div>

              {/* Card 2: Orders Dispatched */}
              <div
                onClick={() => {
                  setCurrentTab('orders');
                  setOrderStatusFilter('dispatched');
                }}
                className="bg-white border-2 border-blue-200 rounded-2xl p-5 shadow-sm hover:shadow-md cursor-pointer transition-all relative overflow-hidden group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                    In Transit
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Truck className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-3xl font-black text-slate-900 font-mono">
                    {stats.dispatchedCount}
                  </h3>
                  <p className="text-xs font-bold text-slate-600 mt-1 flex items-center justify-between">
                    <span>Orders Dispatched</span>
                    <span className="text-blue-600 text-[11px] group-hover:translate-x-0.5 transition-transform">Track →</span>
                  </p>
                </div>
              </div>

              {/* Card 3: Low Stock Alerts */}
              <div
                onClick={() => {
                  setCurrentTab('inventory');
                  setInventoryFilter('low_stock');
                }}
                className="bg-white border-2 border-red-200 rounded-2xl p-5 shadow-sm hover:shadow-md cursor-pointer transition-all relative overflow-hidden group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold tracking-wider text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                    Warehouse Alert
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-3xl font-black text-slate-900 font-mono">
                    {stats.lowStockCount}
                  </h3>
                  <p className="text-xs font-bold text-slate-600 mt-1 flex items-center justify-between">
                    <span>Low Stock SKUs (&lt; 80 units)</span>
                    <span className="text-red-600 text-[11px] group-hover:translate-x-0.5 transition-transform">Restock →</span>
                  </p>
                </div>
              </div>

              {/* Card 4: Total Wholesale Pipeline */}
              <div
                onClick={() => setCurrentTab('stats')}
                className="bg-white border-2 border-emerald-200 rounded-2xl p-5 shadow-sm hover:shadow-md cursor-pointer transition-all relative overflow-hidden group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Commercial Pipeline
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-3xl font-black text-slate-900 font-mono">
                    ₹{stats.totalPipelineValue.toLocaleString('en-IN')}
                  </h3>
                  <p className="text-xs font-bold text-slate-600 mt-1 flex items-center justify-between">
                    <span>{stats.totalUnitsOrdered.toLocaleString()} Units Pipeline</span>
                    <span className="text-emerald-600 text-[11px] group-hover:translate-x-0.5 transition-transform">View Stats →</span>
                  </p>
                </div>
              </div>

            </div>

            {/* Quick Summary Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Column (2/3): Pending Orders Quick Queue */}
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-500" />
                      Pending Orders Awaiting Dispatch
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Review wholesale buyer requests and assign consignments
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setCurrentTab('orders');
                      setOrderStatusFilter('pending');
                    }}
                    className="text-xs font-bold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All ({stats.pendingCount})</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="divide-y divide-slate-100 mt-2">
                  {orders.filter((o) => o.status === 'pending').slice(0, 4).map((ord) => (
                    <div key={ord.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                            {ord.orderNumber}
                          </span>
                          <span className="font-black text-slate-900 text-sm">{ord.companyName || ord.customerName}</span>
                          <span className="text-xs text-slate-400 font-mono hidden sm:inline">• {ord.city}</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          <strong className="text-slate-800">{ord.totalUnits} Units</strong> ({ord.items.length} items) • Value: ₹{(ord.estimatedValue || 0).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setSelectedOrder(ord)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => handleOpenDispatchModal(ord)}
                          className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer shadow-sm"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Dispatch</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {orders.filter((o) => o.status === 'pending').length === 0 && (
                    <div className="py-8 text-center text-slate-400 text-sm">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                      No pending orders. All orders have been dispatched!
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column (1/3): Stock Health & Critical Alerts */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    Low Stock Alerts
                  </h3>
                  <button
                    onClick={() => {
                      setCurrentTab('inventory');
                      setInventoryFilter('low_stock');
                    }}
                    className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Manage
                  </button>
                </div>

                <div className="space-y-3">
                  {inventory
                    .filter((it) => it.currentStock <= it.minThreshold)
                    .slice(0, 5)
                    .map((item) => (
                      <div key={item.id} className="p-3 bg-red-50/70 border border-red-200 rounded-xl flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs text-red-700">{item.partNo}</span>
                            <span className="text-[10px] font-bold text-slate-500 bg-white px-1.5 py-0.2 rounded border border-slate-200">
                              {item.brand}
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 font-bold truncate max-w-[160px] sm:max-w-[200px] mt-0.5">
                            {item.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-black text-sm text-red-600">
                            {item.currentStock} units
                          </span>
                          <p className="text-[10px] text-slate-500">Min: {item.minThreshold}</p>
                        </div>
                      </div>
                    ))}

                  {inventory.filter((it) => it.currentStock <= it.minThreshold).length === 0 && (
                    <div className="py-6 text-center text-slate-400 text-xs">
                      All catalog items meet minimum stock levels.
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1.5">
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>Total Stock Units:</span>
                      <strong className="text-slate-900 font-mono">{stats.totalInventoryUnits.toLocaleString()} units</strong>
                    </div>
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>Inventory Asset Value:</span>
                      <strong className="text-slate-900 font-mono">₹{stats.totalInventoryValuation.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ---------------- 2. ORDERS MANAGEMENT (Pending, Dispatched, All) ---------------- */}
        {currentTab === 'orders' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            
            {/* Header and Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-red-600" />
                    Wholesale Order Management
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Process quote requests, assign consignments & dispatch tracking numbers
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Database Sync Status Badge */}
                  {isCloudSyncActive ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold font-mono">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Cloud Sync Active</span>
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold font-mono"
                      title="Orders are stored and synchronized in real time"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Live Sync Connected</span>
                    </span>
                  )}

                  <button
                    onClick={handleCreateTestOrder}
                    className="cursor-pointer px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 border border-red-200 shadow-xs"
                    title="Generate a sample wholesale order to test live display"
                  >
                    <Plus className="w-3.5 h-3.5 text-red-600" />
                    <span>+ Quick Test Order</span>
                  </button>

                  <button
                    onClick={exportOrdersCSV}
                    className="cursor-pointer px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 border border-slate-300"
                    title="Export CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Status Filter Chips and Search Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                  <button
                    onClick={() => setOrderStatusFilter('all')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      orderStatusFilter === 'all'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    All ({orders.length})
                  </button>
                  <button
                    onClick={() => setOrderStatusFilter('pending')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                      orderStatusFilter === 'pending'
                        ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                        : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
                    }`}
                  >
                    <span>Pending</span>
                    <span className="font-mono text-[10px] bg-white/80 px-1.5 rounded-full">
                      {stats.pendingCount}
                    </span>
                  </button>
                  <button
                    onClick={() => setOrderStatusFilter('dispatched')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                      orderStatusFilter === 'dispatched'
                        ? 'bg-blue-600 text-white font-black shadow-sm'
                        : 'bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200'
                    }`}
                  >
                    <span>Dispatched</span>
                    <span className="font-mono text-[10px] bg-white/80 px-1.5 rounded-full">
                      {stats.dispatchedCount}
                    </span>
                  </button>
                  <button
                    onClick={() => setOrderStatusFilter('delivered')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      orderStatusFilter === 'delivered'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200'
                    }`}
                  >
                    Delivered ({stats.deliveredCount})
                  </button>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search order #, customer, city..."
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-600 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50/80 text-[11px] font-mono tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Order ID & Date</th>
                      <th className="py-3 px-4">Customer / Partner</th>
                      <th className="py-3 px-4">Items / SKU</th>
                      <th className="py-3 px-4">Volume & Value</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Courier / Tracking</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((ord) => {
                      const isPending = ord.status === 'pending';
                      const isDispatched = ord.status === 'dispatched';
                      const isDelivered = ord.status === 'delivered';

                      return (
                        <tr key={ord.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                              {ord.orderNumber}
                            </span>
                            <div className="text-[10px] text-slate-400 font-mono mt-1">
                              {new Date(ord.createdAt).toLocaleDateString()} {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{ord.companyName || ord.customerName}</div>
                            <div className="text-slate-500 text-[11px] flex items-center gap-1.5 mt-0.5">
                              <span>{ord.customerName}</span>
                              <span>•</span>
                              <span>{ord.city}</span>
                            </div>
                            <div className="text-slate-400 font-mono text-[10px] mt-0.5">
                              {ord.phone}
                            </div>
                          </td>

                          <td className="py-3 px-4 max-w-xs">
                            <div className="space-y-0.5">
                              {ord.items.slice(0, 2).map((it, idx) => (
                                <div key={idx} className="truncate text-slate-800 text-[11px]">
                                   <strong className="font-mono text-slate-900">{it.partNo}</strong> ({it.quantity} units)
                                </div>
                              ))}
                              {ord.items.length > 2 && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  +{ord.items.length - 2} more item(s)
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-mono font-black text-slate-900">
                              {ord.totalUnits} units
                            </div>
                            <div className="text-[11px] font-mono text-emerald-700 font-bold">
                              ₹{(ord.estimatedValue || 0).toLocaleString('en-IN')}
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            {isPending && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-full font-mono text-[10px] font-bold">
                                <Clock className="w-3 h-3 text-amber-600" />
                                Orders Pending
                              </span>
                            )}
                            {isDispatched && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-300 rounded-full font-mono text-[10px] font-bold">
                                <Truck className="w-3 h-3 text-blue-600" />
                                Dispatched
                              </span>
                            )}
                            {isDelivered && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-full font-mono text-[10px] font-bold">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Delivered
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            {ord.trackingNumber ? (
                              <div>
                                <span className="font-mono font-bold text-slate-900 text-[11px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                  {ord.trackingNumber}
                                </span>
                                <div className="text-[10px] text-slate-500 mt-0.5 truncate max-w-[140px]">
                                  {ord.transporterName}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 font-mono text-[11px]">Not assigned</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isPending && (
                                <button
                                  onClick={() => handleOpenDispatchModal(ord)}
                                  className="cursor-pointer px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                                  title="Dispatch Consignment"
                                >
                                  <Truck className="w-3 h-3" />
                                  <span>Dispatch</span>
                                </button>
                              )}

                              {isDispatched && (
                                <button
                                  onClick={() => handleUpdateStatus(ord.id, 'delivered')}
                                  className="cursor-pointer px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                                  title="Mark as Delivered"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Delivered</span>
                                </button>
                              )}

                              <button
                                onClick={() => setSelectedOrder(ord)}
                                className="cursor-pointer p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs transition-all"
                                title="View Order Slip"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-sm">
                          No orders found matching the selected filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ---------------- 3. INVENTORY & STOCK MANAGEMENT ---------------- */}
        {currentTab === 'inventory' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            
            {/* Inventory Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <Boxes className="w-5 h-5 text-red-600" />
                    Warehouse Stock & Inventory Control
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time stock counts, minimum thresholds, warehouse rack allocations & instant restock
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setNewSkuModalOpen(true)}
                    className="cursor-pointer px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New SKU</span>
                  </button>
                </div>
              </div>

              {/* Inventory Filter Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                  <button
                    onClick={() => setInventoryFilter('all')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      inventoryFilter === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    All SKUs ({inventory.length})
                  </button>
                  <button
                    onClick={() => setInventoryFilter('low_stock')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                      inventoryFilter === 'low_stock'
                        ? 'bg-red-600 text-white font-black'
                        : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    <span>Low Stock Alerts ({stats.lowStockCount})</span>
                  </button>
                  <button
                    onClick={() => setInventoryFilter('Hero')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      inventoryFilter === 'Hero' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Hero
                  </button>
                  <button
                    onClick={() => setInventoryFilter('Honda')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      inventoryFilter === 'Honda' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Honda
                  </button>
                  <button
                    onClick={() => setInventoryFilter('Bajaj')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      inventoryFilter === 'Bajaj' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Bajaj
                  </button>
                  <button
                    onClick={() => setInventoryFilter('TVS')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      inventoryFilter === 'TVS' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    TVS
                  </button>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search Part No, product or rack..."
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-600 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Inventory Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50/80 text-[11px] font-mono tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">SKU / Part No</th>
                      <th className="py-3 px-4">Product Name & Category</th>
                      <th className="py-3 px-4">Brand</th>
                      <th className="py-3 px-4">Current Stock</th>
                      <th className="py-3 px-4">Stock Health</th>
                      <th className="py-3 px-4">Wholesale Price</th>
                      <th className="py-3 px-4">Warehouse Location</th>
                      <th className="py-3 px-4 text-right">Quick Stock Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.map((item) => {
                      const isLow = item.currentStock <= item.minThreshold && item.currentStock > 0;
                      const isOut = item.currentStock === 0;

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {item.partNo}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{item.name}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{item.category}</div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {item.brand}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            {editingStockId === item.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={newStockVal}
                                  onChange={(e) => setNewStockVal(Number(e.target.value))}
                                  className="w-16 px-1.5 py-0.5 border border-red-500 rounded text-xs font-mono"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSaveStockDirect(item.id)}
                                  className="px-2 py-0.5 bg-red-600 text-white rounded text-[10px] font-bold"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingStockId(null)}
                                  className="px-1.5 py-0.5 text-slate-400 hover:text-slate-600 text-[10px]"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <div
                                onClick={() => {
                                  setEditingStockId(item.id);
                                  setNewStockVal(item.currentStock);
                                }}
                                className="font-mono font-black text-sm text-slate-900 cursor-pointer hover:underline flex items-center gap-1 group"
                                title="Click to edit stock manually"
                              >
                                <span>{item.currentStock} units</span>
                                <Edit3 className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            {isOut ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-600 text-white">
                                Out of Stock
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 animate-pulse">
                                <AlertTriangle className="w-3 h-3" />
                                Low Stock Alert
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                In Stock
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            ₹{item.wholesalePrice}
                            <span className="text-[10px] text-slate-400 font-normal block">
                              Cost: ₹{item.unitCost}
                            </span>
                          </td>

                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                            {item.location || 'Central Bay'}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => handleQuickStockChange(item.id, -50)}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-xs font-mono font-bold transition-colors cursor-pointer"
                                title="Deduct 50 units (Dispatch)"
                              >
                                -50
                              </button>
                              <button
                                onClick={() => handleQuickStockChange(item.id, 50)}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-xs font-mono font-bold transition-colors cursor-pointer"
                                title="Add 50 units (Restock)"
                              >
                                +50
                              </button>
                              <button
                                onClick={() => handleQuickStockChange(item.id, 100)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-mono font-bold transition-colors cursor-pointer"
                                title="Batch Production Restock (+100)"
                              >
                                +100
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredInventory.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                          No inventory items found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ---------------- 4. STATS & ANALYTICS PAGE (MULTI-PARAMETER) ---------------- */}
        {currentTab === 'stats' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Stats Header & Timeframe / Parameter Filter Bar */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold tracking-widest text-red-600 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <BarChart3 className="w-3.5 h-3.5 text-red-600" />
                    Multi-Parameter Business Intelligence
                  </span>
                  <span className="text-xs font-mono text-slate-400 hidden sm:inline">• Live Dashboard</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-heading tracking-tight">
                  Wholesale Analytics &amp; Parameter Reports
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Monitor demand volume by vehicle brand, regional sales hotspots, fulfillment velocity, and inventory valuation.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Timeframe Parameter Filter */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold font-mono">
                  <button
                    onClick={() => setStatsTimeRange('all')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg transition-all ${
                      statsTimeRange === 'all'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Time
                  </button>
                  <button
                    onClick={() => setStatsTimeRange('30d')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg transition-all ${
                      statsTimeRange === '30d'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Last 30 Days
                  </button>
                  <button
                    onClick={() => setStatsTimeRange('7d')}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg transition-all ${
                      statsTimeRange === '7d'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Last 7 Days
                  </button>
                </div>

                <button
                  onClick={() => window.print()}
                  className="cursor-pointer px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 border border-slate-300"
                  title="Print Analytics Report"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" />
                  <span>Print Report</span>
                </button>
              </div>
            </div>

            {/* KPI Cards (Primary Financial & Volume Metrics) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Metric 1: Filtered Pipeline Revenue */}
              <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-xs relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold tracking-wider text-slate-500">
                    Gross Order Value
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                    ₹
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
                    ₹{stats.tfPipelineValue.toLocaleString('en-IN')}
                  </h3>
                  <div className="flex items-center justify-between mt-1 text-xs text-slate-500">
                    <span>Avg Order (AOV):</span>
                    <strong className="text-slate-800 font-mono">₹{stats.avgOrderValue.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>

              {/* Metric 2: Total Units & Volume Velocity */}
              <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-xs relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold tracking-wider text-slate-500">
                    Total Volume In Demand
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                    <Boxes className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
                    {stats.tfUnitsOrdered.toLocaleString()} <span className="text-sm font-normal text-slate-500">units</span>
                  </h3>
                  <div className="flex items-center justify-between mt-1 text-xs text-slate-500">
                    <span>Average per order:</span>
                    <strong className="text-slate-800 font-mono">{stats.avgUnitsPerOrder} units</strong>
                  </div>
                </div>
              </div>

              {/* Metric 3: Fulfillment Rate */}
              <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-xs relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold tracking-wider text-slate-500">
                    Dispatch Fulfillment
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                    <Truck className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
                    {stats.fulfillmentRate}%
                  </h3>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-2">
                    <div
                      className="bg-purple-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, stats.fulfillmentRate)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Metric 4: Inventory Asset Valuation & Margins */}
              <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-xs relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold tracking-wider text-slate-500">
                    Inventory Realization
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
                    ₹{stats.totalWholesaleValuation.toLocaleString('en-IN')}
                  </h3>
                  <div className="flex items-center justify-between mt-1 text-xs text-slate-500">
                    <span>Est. Gross Margin:</span>
                    <strong className="text-emerald-600 font-mono font-bold">
                      +₹{stats.potentialGrossMargin.toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Parameter Row 2: 2 Column Deep-Dive (Brand Distribution & Order Status Pipeline) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Parameter 1: OEM Brand Demand Distribution */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-red-600" />
                      Parameter: OEM Brand Demand Velocity
                    </h3>
                    <p className="text-xs text-slate-500">Suspension units requested per two-wheeler brand</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">
                    {stats.tfUnitsOrdered} Total Units
                  </span>
                </div>

                <div className="space-y-4 pt-1">
                  {Object.entries(stats.brandMap).map(([brandName, brandInfo]: [string, any]) => {
                    const pct = stats.tfUnitsOrdered > 0 ? Math.round((brandInfo.units / stats.tfUnitsOrdered) * 100) : 0;
                    return (
                      <div key={brandName} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded font-bold font-mono text-[11px] border ${brandInfo.badge}`}>
                              {brandName}
                            </span>
                            <span className="font-bold text-slate-700">{brandInfo.units.toLocaleString()} Units</span>
                          </div>
                          <div className="text-right font-mono text-xs">
                            <strong className="text-slate-900">₹{brandInfo.value.toLocaleString('en-IN')}</strong>
                            <span className="text-slate-400 ml-1.5 font-bold">({pct}%)</span>
                          </div>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: brandInfo.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Parameter 2: Order Status & Pipeline Health */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-blue-600" />
                      Parameter: Wholesale Pipeline Stages
                    </h3>
                    <p className="text-xs text-slate-500">Orders grouped by live fulfillment stage</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">
                    {stats.tfOrdersCount} Total Orders
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {/* Pending Card */}
                  <div
                    onClick={() => {
                      setCurrentTab('orders');
                      setOrderStatusFilter('pending');
                    }}
                    className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl cursor-pointer hover:bg-amber-100/70 transition-all text-center"
                  >
                    <Clock className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                    <span className="text-[11px] font-mono font-bold text-amber-800">Pending Review</span>
                    <h4 className="text-2xl font-black text-amber-950 font-mono mt-1">
                      {stats.pendingCount}
                    </h4>
                    <p className="text-[10px] text-amber-700 mt-1">Action Required</p>
                  </div>

                  {/* Dispatched Card */}
                  <div
                    onClick={() => {
                      setCurrentTab('orders');
                      setOrderStatusFilter('dispatched');
                    }}
                    className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl cursor-pointer hover:bg-blue-100/70 transition-all text-center"
                  >
                    <Truck className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                    <span className="text-[11px] font-mono font-bold text-blue-800">In Transit</span>
                    <h4 className="text-2xl font-black text-blue-950 font-mono mt-1">
                      {stats.dispatchedCount}
                    </h4>
                    <p className="text-[10px] text-blue-700 mt-1">Active Waybills</p>
                  </div>

                  {/* Delivered Card */}
                  <div
                    onClick={() => {
                      setCurrentTab('orders');
                      setOrderStatusFilter('delivered');
                    }}
                    className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl cursor-pointer hover:bg-emerald-100/70 transition-all text-center"
                  >
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                    <span className="text-[11px] font-mono font-bold text-emerald-800">Delivered</span>
                    <h4 className="text-2xl font-black text-emerald-950 font-mono mt-1">
                      {stats.deliveredCount}
                    </h4>
                    <p className="text-[10px] text-emerald-700 mt-1">Completed Consignments</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs space-y-2">
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>Logistics Carriers Assigned:</span>
                      <strong className="text-slate-900">{Object.keys(stats.transporterMap).length} Active Carriers</strong>
                    </div>
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>Total Units in Transit:</span>
                      <strong className="text-blue-700 font-mono font-bold">
                        {orders
                          .filter((o) => o.status === 'dispatched')
                          .reduce((sum, o) => sum + (o.totalUnits || 0), 0)
                          .toLocaleString()}{' '}
                        units
                      </strong>
                    </div>
                  </div>
                </div>

              </div>

            </div>

            {/* Parameter Row 3: Regional Distribution & Inventory Risk Analysis */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Parameter 3: Regional Consignment Hotspots */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-emerald-600" />
                      Parameter: Top Regional Destination Hubs
                    </h3>
                    <p className="text-xs text-slate-500">Wholesale shipments by city / destination</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">By Unit Demand</span>
                </div>

                <div className="space-y-3 pt-1">
                  {stats.topRegions.map((region, idx) => (
                    <div
                      key={region.city}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-mono font-bold text-[11px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div>
                          <strong className="text-xs font-bold text-slate-900">{region.city}</strong>
                          <p className="text-[10px] text-slate-500">{region.count} Consignments</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-black text-xs text-slate-900">
                          {region.units.toLocaleString()} units
                        </span>
                        <p className="text-[10px] text-slate-500 font-mono">
                          ₹{region.value.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>
                  ))}

                  {stats.topRegions.length === 0 && (
                    <div className="py-8 text-center text-slate-400 text-xs font-mono">
                      No regional shipment data in selected timeframe.
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter 4: Inventory Health & Production Thresholds */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      Parameter: Warehouse Stock Health &amp; Risk
                    </h3>
                    <p className="text-xs text-slate-500">Threshold analysis across catalog inventory</p>
                  </div>
                  <button
                    onClick={() => {
                      setCurrentTab('inventory');
                      setInventoryFilter('low_stock');
                    }}
                    className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Restock SKUs →
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <span className="text-[10px] font-mono font-bold text-emerald-800">Healthy Stock</span>
                    <h4 className="text-xl font-mono font-black text-emerald-900 mt-1">
                      {stats.healthyStockCount} SKUs
                    </h4>
                  </div>
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                    <span className="text-[10px] font-mono font-bold text-red-800">Low Stock</span>
                    <h4 className="text-xl font-mono font-black text-red-900 mt-1">
                      {stats.lowStockCount} SKUs
                    </h4>
                  </div>
                  <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl">
                    <span className="text-[10px] font-mono font-bold text-slate-600">Total Units</span>
                    <h4 className="text-xl font-mono font-black text-slate-900 mt-1">
                      {stats.totalInventoryUnits.toLocaleString()}
                    </h4>
                  </div>
                </div>

                <div className="pt-2">
                  <h4 className="text-[11px] font-mono font-bold text-slate-500 mb-2">
                    Priority Production Alert SKUs (&lt; 80 units)
                  </h4>
                  <div className="space-y-2">
                    {stats.lowStockItems.slice(0, 4).map((it) => (
                      <div
                        key={it.id}
                        className="p-2.5 bg-red-50/60 border border-red-200 rounded-xl flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-red-700">{it.partNo}</span>
                          <span className="text-slate-800 font-bold truncate max-w-[150px]">{it.name}</span>
                        </div>
                        <div className="text-right font-mono font-bold text-red-600">
                          {it.currentStock} units left (Min: {it.minThreshold})
                        </div>
                      </div>
                    ))}
                    {stats.lowStockItems.length === 0 && (
                      <div className="py-4 text-center text-slate-400 text-xs">
                        All SKUs currently meet minimum warehouse safety thresholds.
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ---------------- 6. DEALER DIRECTORY TAB ---------------- */}
        {currentTab === 'dealers' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-red-600" />
                  <span>B2B Partner &amp; Dealer Directory</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Showing {dealersDirectory.length} active wholesale accounts ranked by lifetime consignment value
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dealerSearch}
                  onChange={(e) => setDealerSearch(e.target.value)}
                  placeholder="Search dealer, company, city, phone..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-red-600"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-[11px] font-mono uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Partner / Business</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">City &amp; Contact</th>
                      <th className="py-3 px-4">Orders</th>
                      <th className="py-3 px-4">Total Units</th>
                      <th className="py-3 px-4">Lifetime Revenue</th>
                      <th className="py-3 px-4 text-right">Last Order</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dealersDirectory.map((dealer) => (
                      <tr key={dealer.key} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{dealer.companyName}</div>
                          <div className="text-[11px] text-slate-500">{dealer.customerName}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                            {dealer.businessType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800">{dealer.city}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{dealer.phone}</div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[180px]">{dealer.email}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          <span className="font-bold text-slate-900">{dealer.totalOrders}</span>
                          {dealer.pendingOrders > 0 && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              {dealer.pendingOrders} pending
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {dealer.totalUnits.toLocaleString('en-IN')} units
                        </td>
                        <td className="py-3.5 px-4 font-mono font-black text-emerald-700">
                          ₹{dealer.lifetimeValue.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[11px] text-slate-500">
                          {new Date(dealer.lastOrderDate).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))}
                    {dealersDirectory.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400 text-xs">
                          No matching B2B partners found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ---------------- DISPATCH MODAL ---------------- */}
      {dispatchModalOpen && orderToDispatch && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">
                    Dispatch Consignment
                  </h3>
                  <span className="font-mono text-xs text-red-600 font-bold">
                    Order {orderToDispatch.orderNumber}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setDispatchModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
              <p><strong className="text-slate-900">Consignee:</strong> {orderToDispatch.companyName || orderToDispatch.customerName}</p>
              <p><strong className="text-slate-900">Destination:</strong> {orderToDispatch.city}</p>
              <p><strong className="text-slate-900">Shipment Volume:</strong> {orderToDispatch.totalUnits} units across {orderToDispatch.items.length} items</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold tracking-wider text-slate-700 mb-1">
                  Transporter / Logistics Carrier
                </label>
                <select
                  value={transporterName}
                  onChange={(e) => setTransporterName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-600"
                >
                  <option value="VRL Logistics Express">VRL Logistics Express</option>
                  <option value="Delhivery Surface Cargo">Delhivery Surface Cargo</option>
                  <option value="Safexpress Logistics">Safexpress Logistics</option>
                  <option value="Trackon Couriers">Trackon Couriers</option>
                  <option value="TCI Express">TCI Express</option>
                  <option value="Local Factory Dispatch Vehicle">Local Factory Dispatch Vehicle</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold tracking-wider text-slate-700 mb-1">
                  Docket / Waybill / AWB Tracking #
                </label>
                <input
                  type="text"
                  required
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 font-mono focus:outline-none focus:border-red-600"
                  placeholder="e.g. VRL-PN-982144"
                />
              </div>

              <div>
                <label className="block text-xs font-bold tracking-wider text-slate-700 mb-1">
                  Dispatch Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={dispatchNotes}
                  onChange={(e) => setDispatchNotes(e.target.value)}
                  placeholder="e.g. Master cartons packed with security tape. B2B invoice attached."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-red-600"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDispatchModalOpen(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDispatch}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold tracking-wider rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Confirm & Mark Dispatched</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- ORDER DETAILS / PRINT SLIP MODAL ---------------- */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="font-mono text-xs text-red-600 font-bold">
                  Wholesale Consignment Invoice / Slip
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  {selectedOrder.orderNumber}
                </h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 pr-1 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <p className="text-slate-400 text-[10px] font-mono">Consignee</p>
                  <p className="font-bold text-slate-900">{selectedOrder.companyName || selectedOrder.customerName}</p>
                  <p className="text-slate-600 text-[11px] mt-0.5">{selectedOrder.customerName} ({selectedOrder.businessType})</p>
                </div>
                <div>
                  <p className="text-slate-400 text-[10px] font-mono">Delivery City</p>
                  <p className="font-bold text-slate-900">{selectedOrder.city}</p>
                  <p className="text-slate-600 font-mono text-[11px] mt-0.5">{selectedOrder.phone}</p>
                </div>
              </div>

              {selectedOrder.trackingNumber && (
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-[10px] font-mono text-blue-700 font-bold">Courier Partner:</span>
                      <p className="font-bold text-blue-950 text-xs">{selectedOrder.transporterName}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-blue-700 font-bold">Docket / Tracking:</span>
                      <p className="font-mono font-black text-blue-950 text-xs">{selectedOrder.trackingNumber}</p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-bold text-slate-900 tracking-wider text-[11px] mb-2">
                  Line Items Specification
                </h4>
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                  {selectedOrder.items.map((it, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-red-600">{it.partNo}</span>
                        <p className="font-bold text-slate-900">{it.name}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-900">{it.quantity} units</span>
                        <p className="text-slate-500 font-mono text-[10px]">@ ₹{it.unitPrice || 420}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex justify-between items-center font-mono">
                <span className="font-bold text-slate-700">Total Shipment Value:</span>
                <span className="font-black text-base text-slate-900">
                  ₹{(selectedOrder.estimatedValue || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Packing Slip</span>
              </button>

              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- ADD NEW SKU MODAL ---------------- */}
      {newSkuModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-base">Add New SKU to Inventory</h3>
              <button onClick={() => setNewSkuModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleAddNewSku} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Part Number (SKU)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MD6001"
                  value={newSkuPartNo}
                  onChange={(e) => setNewSkuPartNo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Product Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Royal Enfield Bullet Classic Damper"
                  value={newSkuName}
                  onChange={(e) => setNewSkuName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vehicle Brand</label>
                  <select
                    value={newSkuBrand}
                    onChange={(e) => setNewSkuBrand(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                  >
                    <option value="Hero">Hero</option>
                    <option value="Honda">Honda</option>
                    <option value="Bajaj">Bajaj</option>
                    <option value="TVS">TVS</option>
                    <option value="Yamaha">Yamaha</option>
                    <option value="Royal Enfield">Royal Enfield</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Initial Stock Units</label>
                  <input
                    type="number"
                    value={newSkuStock}
                    onChange={(e) => setNewSkuStock(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unit Cost (₹)</label>
                  <input
                    type="number"
                    value={newSkuCost}
                    onChange={(e) => setNewSkuCost(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Wholesale Price (₹)</label>
                  <input
                    type="number"
                    value={newSkuWholesale}
                    onChange={(e) => setNewSkuWholesale(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Warehouse Rack Location</label>
                <input
                  type="text"
                  placeholder="Rack B-3"
                  value={newSkuLocation}
                  onChange={(e) => setNewSkuLocation(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewSkuModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-red-600 text-white font-bold rounded-xl shadow-sm"
                >
                  Save SKU
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
