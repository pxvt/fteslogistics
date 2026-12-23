import type { Sensitivity } from './types';

export type Masked<T> = T & { _masked?: string[] };

export type ShipmentStatus = 'PLANNED' | 'IN_TRANSIT' | 'DELIVERED' | 'DELAYED' | 'EXCEPTION';
export interface Shipment {
  id: string;
  orderId: string;
  origin: string;
  destination: string;
  warehouseId: string;
  partnerOrg: string; // carrier organisation
  status: ShipmentStatus;
  eta: string;
  hazmat: boolean;
  sensitivity: Sensitivity;
  valueUSD: number | null;
  costUSD: number | null;
  createdBy: string;
  vehicleId: string;
  internalNotes: string | null;
  events: { ts: string; text: string }[];
}

export type OrderStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'FULFILLED';
export interface Order {
  id: string;
  partnerOrg: string; // supplier organisation
  warehouseId: string;
  items: string;
  status: OrderStatus;
  valueUSD: number | null;
  createdBy: string;
  approvedBy?: string;
  sensitivity: Sensitivity;
  internalNotes: string | null;
}

export interface InventoryItem {
  id: string; // SKU
  name: string;
  warehouseId: string;
  qty: number;
  reorderPoint: number;
  hazmat: boolean;
  sensitivity: Sensitivity;
  partnerOrg: string;
}

export interface Vehicle {
  id: string;
  type: string;
  partnerOrg: string;
  status: 'IDLE' | 'EN_ROUTE' | 'MAINTENANCE';
  driver: string;
  warehouseId: string;
  hazmat: boolean;
  sensitivity: Sensitivity;
}

export interface Supplier {
  id: string;
  name: string;
  partnerOrg: string;
  rating: number;
  contractValueUSD: number | null;
  contact: string;
  sensitivity: Sensitivity;
}
