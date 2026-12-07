import { AdminOrder, InventoryItem, OrderStatus } from '../types';
import { supabase, isSupabaseConfigured } from './supabase';
import { PRODUCTS } from '../data';

const ORDERS_STORAGE_KEY = 'md_autotech_admin_orders_v1';
const INVENTORY_STORAGE_KEY = 'md_autotech_admin_inventory_v1';

// Seed Orders for initial presentation and testing
const INITIAL_SEED_ORDERS: AdminOrder[] = [
  {
    id: 'ord-101',
    orderNumber: 'MD-ORD-9021',
    customerName: 'Rajesh Sharma',
    companyName: 'Sharma Auto Spares & Distributors',
    email: 'rajesh.sharma@sharmaauto.in',
    phone: '+91 98230 45612',
    city: 'Pune, Maharashtra',
    businessType: 'Distributor',
    items: [
      {
        productId: 'md2007',
        partNo: 'MD2007',
        name: 'HR Splendor BCG Damper Assembly',
        quantity: 150,
        unitPrice: 420,
      },
      {
        productId: 'md1001',
        partNo: 'MD1001',
        name: 'Honda Shine Black Shock Absorber',
        quantity: 100,
        unitPrice: 450,
      },
    ],
    totalUnits: 250,
    estimatedValue: 108000,
    message: 'Urgent shipment needed for Festive seasonal inventory buildup.',
    status: 'pending',
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), // 2 hours ago
  },
  {
    id: 'ord-102',
    orderNumber: 'MD-ORD-9020',
    customerName: 'Vikram Patel',
    companyName: 'Patel Two-Wheeler Workshop Hub',
    email: 'vikram@patelauto.com',
    phone: '+91 94251 77890',
    city: 'Ahmedabad, Gujarat',
    businessType: 'Workshop / Service Centre',
    items: [
      {
        productId: 'md3001',
        partNo: 'MD3001',
        name: 'Bajaj Platina Performance Damper',
        quantity: 80,
        unitPrice: 380,
      },
      {
        productId: 'md2031',
        partNo: 'MD2031',
        name: 'HR Passion Plated Shock Absorber',
        quantity: 50,
        unitPrice: 410,
      },
    ],
    totalUnits: 130,
    estimatedValue: 50900,
    message: 'Please send with VRL Logistics or Safexpress to Ahmedabad warehouse.',
    status: 'pending',
    createdAt: new Date(Date.now() - 14 * 3600 * 1000).toISOString(), // 14 hours ago
  },
  {
    id: 'ord-103',
    orderNumber: 'MD-ORD-9018',
    customerName: 'Anand Kulkarni',
    companyName: 'Kulkarni Motors & Spares',
    email: 'kulkarni.motors@gmail.com',
    phone: '+91 97654 33211',
    city: 'Kolhapur, Maharashtra',
    businessType: 'Dealer',
    items: [
      {
        productId: 'md4003',
        partNo: 'MD4003',
        name: 'TVS Star City + Red Damper',
        quantity: 200,
        unitPrice: 395,
      },
      {
        productId: 'md1002',
        partNo: 'MD1002',
        name: 'Honda Shine Red Gas Damper',
        quantity: 100,
        unitPrice: 460,
      },
    ],
    totalUnits: 300,
    estimatedValue: 125000,
    message: 'Confirmed batch dispatch. Advance 50% settled.',
    status: 'dispatched',
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    dispatchedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    transporterName: 'VRL Logistics Logistics Express',
    trackingNumber: 'VRL-PN-889421',
    notes: 'Dispatched from Pune Central Hub. Waybill handed to driver.',
  },
  {
    id: 'ord-104',
    orderNumber: 'MD-ORD-9015',
    customerName: 'Suresh Menon',
    companyName: 'Cochin Spares & Logistics',
    email: 'suresh@cochinauto.in',
    phone: '+91 98470 12345',
    city: 'Kochi, Kerala',
    businessType: 'Distributor',
    items: [
      {
        productId: 'md2007',
        partNo: 'MD2007',
        name: 'HR Splendor BCG Damper Assembly',
        quantity: 500,
        unitPrice: 410,
      },
    ],
    totalUnits: 500,
    estimatedValue: 205000,
    status: 'delivered',
    createdAt: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
    dispatchedAt: new Date(Date.now() - 60 * 3600 * 1000).toISOString(),
    transporterName: 'Delhivery Surface Cargo',
    trackingNumber: 'DEL-SURF-332901',
    notes: 'Successfully delivered and signed by consignee.',
  },
];

// Seed Inventory based on catalogue products
function getInitialInventory(): InventoryItem[] {
  return PRODUCTS.map((product, idx) => {
    // Generate realistic stock counts, with a couple intentionally low to showcase Low Stock Alerts
    let currentStock = 240 + (idx * 37) % 350;
    const minThreshold = 80;

    // Specifically make two products low stock for real alert demonstration
    if (product.partNo === 'MD2007') currentStock = 35; // Hero Splendor popular, low stock!
    if (product.partNo === 'MD3004') currentStock = 18; // Bajaj Comfortec, critical low stock!
    if (product.partNo === 'MD5001') currentStock = 0;  // Out of stock example

    const unitCost = 280 + (idx * 15) % 80;
    const wholesalePrice = unitCost + 120;

    return {
      id: `inv-${product.id}`,
      productId: product.id,
      partNo: product.partNo,
      name: product.name,
      brand: product.brand,
      category: product.category,
      currentStock,
      minThreshold,
      unitCost,
      wholesalePrice,
      lastUpdated: new Date().toISOString(),
      location: `Rack ${String.fromCharCode(65 + (idx % 6))}-${(idx % 12) + 1}`,
    };
  });
}

// ---------------- ORDERS OPERATIONS ----------------

export async function isSupabaseOrdersTableAvailable(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from('orders').select('id').limit(1);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchAdminOrders(): Promise<AdminOrder[]> {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('createdAt', { ascending: false });

      if (!error && Array.isArray(data)) {
        // Retrieve local storage orders to check for unsynced entries
        const cached = localStorage.getItem(ORDERS_STORAGE_KEY);
        let localOrders: AdminOrder[] = [];
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed)) localOrders = parsed;
          } catch (e) {}
        }

        if (data.length === 0 && localOrders.length > 0) {
          // Supabase table was just created; sync existing local orders to Supabase cloud!
          (async () => {
            try {
              await supabase.from('orders').insert(localOrders);
            } catch (err) {
              console.warn('Auto-seed to Supabase error:', err);
            }
          })();
          return localOrders;
        }

        if (data.length > 0) {
          const cloudIds = new Set(data.map((o: any) => o.id));
          const missingInCloud = localOrders.filter((o) => !cloudIds.has(o.id));

          if (missingInCloud.length > 0) {
            // Push any orders that were created locally to Supabase
            (async () => {
              try {
                await supabase.from('orders').insert(missingInCloud);
              } catch (err) {
                console.warn('Auto-sync unsynced orders to Supabase error:', err);
              }
            })();
            const merged = [...missingInCloud, ...data] as AdminOrder[];
            localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          }

          localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(data));
          return data as AdminOrder[];
        }
      }
    } catch (e) {
      console.warn('Supabase orders fetch error or table not yet initialized.');
    }
  }

  // Fallback to local storage
  try {
    const cached = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as AdminOrder[];
      }
    }
  } catch (e) {
    console.error('Failed to parse cached orders:', e);
  }

  // Seed default orders
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(INITIAL_SEED_ORDERS));
  return INITIAL_SEED_ORDERS;
}

export async function createAdminOrder(orderData: Omit<AdminOrder, 'id' | 'orderNumber' | 'createdAt'>): Promise<AdminOrder> {
  const newOrder: AdminOrder = {
    ...orderData,
    id: `ord-${Date.now()}`,
    orderNumber: `MD-ORD-${Math.floor(1000 + Math.random() * 9000)}`,
    createdAt: new Date().toISOString(),
  };

  // 1. Try Supabase
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase.from('orders').insert([newOrder]);
      if (error) {
        // Fallback if user_id column hasn't been migrated in Supabase yet
        if (error.message?.includes('user_id') && newOrder.user_id) {
          const { user_id: _omitted, ...legacyOrder } = newOrder;
          const retry = await supabase.from('orders').insert([legacyOrder]);
          if (retry.error) {
            console.warn('Could not insert order into Supabase, saving locally:', retry.error.message);
          }
        } else {
          console.warn('Could not insert order into Supabase, saving locally:', error.message);
        }
      }
    } catch (e) {
      console.warn('Supabase insert exception:', e);
    }
  }

  // 2. Save locally
  try {
    const cached = localStorage.getItem(ORDERS_STORAGE_KEY);
    let existing: AdminOrder[] = [];
    if (cached) {
      try {
        existing = JSON.parse(cached);
      } catch (err) {}
    }
    if (!existing || !Array.isArray(existing) || existing.length === 0) {
      existing = INITIAL_SEED_ORDERS;
    }

    const updated = [newOrder, ...existing.filter((o) => o.id !== newOrder.id)];
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('md_orders_updated', { detail: newOrder }));
  } catch (e) {
    console.error('Failed to save order locally:', e);
  }

  return newOrder;
}

export async function updateOrderStatus(
  orderId: string,
  newStatus: OrderStatus,
  dispatchDetails?: { trackingNumber?: string; transporterName?: string; notes?: string }
): Promise<void> {
  const updatePayload: Partial<AdminOrder> = {
    status: newStatus,
    ...(dispatchDetails || {}),
    ...(newStatus === 'dispatched' ? { dispatchedAt: new Date().toISOString() } : {}),
  };

  // 1. Try Supabase
  if (isSupabaseConfigured) {
    try {
      await supabase.from('orders').update(updatePayload).eq('id', orderId);
    } catch (e) {
      console.warn('Supabase update status failed, saving locally');
    }
  }

  // 2. Update local storage
  try {
    const orders = await fetchAdminOrders();
    const updated = orders.map((ord) => (ord.id === orderId ? { ...ord, ...updatePayload } : ord));
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('md_orders_updated'));
  } catch (e) {
    console.error('Failed to update order locally:', e);
  }
}

export async function updateOrderDetails(
  orderId: string,
  updates: Partial<Pick<AdminOrder, 'items' | 'totalUnits' | 'estimatedValue' | 'city' | 'message' | 'status' | 'notes'>>
): Promise<void> {
  if (isSupabaseConfigured) {
    try {
      await supabase.from('orders').update(updates).eq('id', orderId);
    } catch (e) {
      console.warn('Supabase order detail update failed, saving locally');
    }
  }

  try {
    const orders = await fetchAdminOrders();
    const updated = orders.map((ord) => (ord.id === orderId ? { ...ord, ...updates } : ord));
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('md_orders_updated'));
  } catch (e) {
    console.error('Failed to update order details locally:', e);
  }
}

export async function deductInventoryForOrder(
  order: AdminOrder
): Promise<{ deductedCount: number; lowStockWarnings: string[] }> {
  const inventory = await fetchInventory();
  const lowStockWarnings: string[] = [];
  let deductedCount = 0;

  const updatedInventory = inventory.map((invItem) => {
    const matchingOrderItem = order.items.find(
      (oi) =>
        oi.productId === invItem.productId ||
        oi.partNo.toLowerCase() === invItem.partNo.toLowerCase()
    );
    if (!matchingOrderItem) return invItem;

    deductedCount += 1;
    const newStock = Math.max(0, invItem.currentStock - matchingOrderItem.quantity);
    if (newStock <= invItem.minThreshold) {
      lowStockWarnings.push(`${invItem.partNo} (${newStock} left, threshold ${invItem.minThreshold})`);
    }
    return {
      ...invItem,
      currentStock: newStock,
      lastUpdated: new Date().toISOString(),
    };
  });

  if (deductedCount > 0) {
    localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(updatedInventory));
    window.dispatchEvent(new Event('md_inventory_updated'));

    if (isSupabaseConfigured) {
      try {
        for (const item of updatedInventory) {
          const wasOrdered = order.items.some(
            (oi) =>
              oi.productId === item.productId ||
              oi.partNo.toLowerCase() === item.partNo.toLowerCase()
          );
          if (wasOrdered) {
            await supabase
              .from('inventory')
              .update({ currentStock: item.currentStock, lastUpdated: item.lastUpdated })
              .eq('id', item.id);
          }
        }
      } catch (e) {
        console.warn('Supabase auto-deduct inventory sync warning:', e);
      }
    }
  }

  return { deductedCount, lowStockWarnings };
}

// ---------------- INVENTORY OPERATIONS ----------------

export async function fetchInventory(): Promise<InventoryItem[]> {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.from('inventory').select('*');
      if (!error && data && data.length > 0) {
        localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(data));
        return data as InventoryItem[];
      }
    } catch (e) {
      console.warn('Supabase inventory table not yet available, using local cache.');
    }
  }

  // Fallback to local storage
  try {
    const cached = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to parse inventory cache:', e);
  }

  const initial = getInitialInventory();
  localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

export async function updateInventoryStock(
  itemId: string,
  quantityChange: number,
  isAbsolute = false
): Promise<InventoryItem | null> {
  const currentItems = await fetchInventory();
  let updatedItem: InventoryItem | null = null;

  const updatedList = currentItems.map((item) => {
    if (item.id === itemId) {
      const newStock = isAbsolute ? Math.max(0, quantityChange) : Math.max(0, item.currentStock + quantityChange);
      updatedItem = {
        ...item,
        currentStock: newStock,
        lastUpdated: new Date().toISOString(),
      };
      return updatedItem;
    }
    return item;
  });

  if (updatedItem) {
    // 1. Try Supabase
    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('inventory')
          .update({
            currentStock: (updatedItem as InventoryItem).currentStock,
            lastUpdated: (updatedItem as InventoryItem).lastUpdated,
          })
          .eq('id', itemId);
      } catch (e) {
        console.warn('Supabase inventory update failed, local copy retained.');
      }
    }

    // 2. Save locally
    localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(updatedList));
    window.dispatchEvent(new Event('md_inventory_updated'));
  }

  return updatedItem;
}

export async function addNewInventorySKU(itemData: Omit<InventoryItem, 'id' | 'lastUpdated'>): Promise<InventoryItem> {
  const newItem: InventoryItem = {
    ...itemData,
    id: `inv-${Date.now()}`,
    lastUpdated: new Date().toISOString(),
  };

  if (isSupabaseConfigured) {
    try {
      await supabase.from('inventory').insert([newItem]);
    } catch (e) {
      console.warn('Supabase insert inventory failed, saved locally');
    }
  }

  const existing = await fetchInventory();
  const updated = [newItem, ...existing];
  localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(updated));
  window.dispatchEvent(new Event('md_inventory_updated'));

  return newItem;
}

export async function fetchOrdersForUser(query?: { email?: string; phone?: string; orderNumber?: string }): Promise<AdminOrder[]> {
  const allOrders = await fetchAdminOrders();
  if (!query || (!query.email && !query.phone && !query.orderNumber)) {
    return allOrders;
  }
  const emailNorm = query.email?.toLowerCase().trim();
  const phoneNorm = query.phone ? query.phone.replace(/\D/g, '') : '';
  const orderNumNorm = query.orderNumber?.toUpperCase().trim();

  return allOrders.filter((ord) => {
    if (orderNumNorm && ord.orderNumber.toUpperCase().includes(orderNumNorm)) return true;
    if (emailNorm && ord.email && ord.email.toLowerCase().includes(emailNorm)) return true;
    if (phoneNorm && ord.phone && ord.phone.replace(/\D/g, '').includes(phoneNorm)) return true;
    return false;
  });
}

export async function getOrderByIdOrNumber(identifier: string): Promise<AdminOrder | null> {
  const allOrders = await fetchAdminOrders();
  const cleanId = identifier.trim().toLowerCase();
  return (
    allOrders.find(
      (ord) =>
        ord.id.toLowerCase() === cleanId ||
        ord.orderNumber.toLowerCase() === cleanId ||
        (ord.trackingNumber && ord.trackingNumber.toLowerCase() === cleanId)
    ) || null
  );
}
