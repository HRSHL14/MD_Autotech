/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Product {
  id: string;
  partNo: string;
  name: string;
  brand: 'Hero' | 'Honda' | 'Bajaj' | 'TVS' | 'Yamaha';
  vehicleModel: string;
  category: 'Rear Shock Absorber' | 'Front Suspension' | 'Scooter Suspension' | 'Components';
  applicationType: 'Motorcycle' | 'Scooter' | 'Commercial / Other';
  description: string;
  longDescription: string;
  imageUrl: string;
  springFinish: string;
  specs: {
    label: string;
    value: string;
  }[];
  features: string[];
  technicalDetails: {
    dampingType: string;
    pistonDiameter: string;
    strokeLength: string;
    preloadAdjustable: boolean;
    mountingType?: string;
  };
}

export interface QuoteItemRequest {
  productId: string;
  quantity: number;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type OrderStatus = 'pending' | 'reviewed' | 'approved' | 'dispatched' | 'delivered' | 'cancelled';

export interface AdminOrderItem {
  productId: string;
  partNo: string;
  name: string;
  quantity: number;
  unitPrice?: number;
}

export interface AdminOrder {
  id: string;
  user_id?: string;
  orderNumber: string;
  customerName: string;
  companyName: string;
  email: string;
  phone: string;
  city: string;
  businessType: string;
  items: AdminOrderItem[];
  totalUnits: number;
  estimatedValue: number;
  message?: string;
  status: OrderStatus;
  createdAt: string;
  dispatchedAt?: string;
  trackingNumber?: string;
  transporterName?: string;
  notes?: string;
}

export interface InventoryItem {
  id: string;
  productId: string;
  partNo: string;
  name: string;
  brand: 'Hero' | 'Honda' | 'Bajaj' | 'TVS' | 'Yamaha' | string;
  category: string;
  currentStock: number;
  minThreshold: number;
  unitCost: number;
  wholesalePrice: number;
  lastUpdated: string;
  location?: string;
}

export interface QuoteRequest {
  id: string;
  customerName: string;
  companyName: string;
  email: string;
  phone: string;
  city: string;
  businessType: 'Distributor' | 'Dealer' | 'Retailer' | 'Workshop / Service Centre' | 'Other';
  vehicleModel?: string;
  productInterest?: string;
  quantityTier?: '50' | '100' | '500+' | string;
  items?: QuoteItemRequest[];
  message?: string;
  status: OrderStatus;
  createdAt: string;
}

export interface DistributorLocation {
  id: string;
  city: string;
  state: string;
  country: string;
  address: string;
  phone: string;
  email: string;
  type: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export interface ProcessStep {
  id: number;
  title: string;
  description: string;
  inspectionDetail: string;
}

export interface BrandApplication {
  brand: string;
  logo: string;
  models: {
    name: string;
    partNo: string;
    fitment: string;
    productId: string;
  }[];
}

export interface ManufacturingCapability {
  id: string;
  title: string;
  category: string;
  description: string;
  specs: string[];
  bgImage?: string;
}
