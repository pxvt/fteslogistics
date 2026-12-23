import type { InventoryItem, Order, Shipment, Supplier, Vehicle } from '../../core/domain';

export type DataType = 'shipment' | 'order' | 'inventory' | 'vehicle' | 'supplier';
export type Row = Record<string, unknown> & { id: string };

const ev = (ts: string, text: string) => ({ ts, text });

export function seed(): Record<DataType, Row[]> {
  const shipments: Shipment[] = [
    { id: 'SHP-2401', orderId: 'PO-1001', origin: 'Ho Chi Minh', destination: 'Hanoi', warehouseId: 'WH-HCM', partnerOrg: 'VNEXPRESS', status: 'IN_TRANSIT', eta: '2026-12-23', hazmat: false, sensitivity: 'internal', valueUSD: 42000, costUSD: 3100, createdBy: 'u-mgr', vehicleId: 'VH-01', internalNotes: 'Priority customer', events: [ev('2026-12-20T08:00', 'Picked up at WH-HCM'), ev('2026-12-21T06:30', 'Departed Da Nang sort centre')] },
    { id: 'SHP-2402', orderId: 'PO-1002', origin: 'Ho Chi Minh', destination: 'Can Tho', warehouseId: 'WH-HCM', partnerOrg: 'VNEXPRESS', status: 'PLANNED', eta: '2026-12-24', hazmat: true, sensitivity: 'internal', valueUSD: 18500, costUSD: 1450, createdBy: 'u-disp', vehicleId: 'VH-02', internalNotes: 'Lithium batteries class 9', events: [ev('2026-12-21T09:00', 'Dispatch planned')] },
    { id: 'SHP-2403', orderId: 'PO-1003', origin: 'Hanoi', destination: 'Hai Phong', warehouseId: 'WH-HAN', partnerOrg: 'GLOBALSHIP', status: 'DELIVERED', eta: '2026-12-19', hazmat: false, sensitivity: 'internal', valueUSD: 9800, costUSD: 700, createdBy: 'u-mgr', vehicleId: 'VH-04', internalNotes: null, events: [ev('2026-12-19T15:20', 'Delivered, signed by consignee')] },
    { id: 'SHP-2404', orderId: 'PO-1004', origin: 'Hanoi', destination: 'Da Nang', warehouseId: 'WH-HAN', partnerOrg: 'GLOBALSHIP', status: 'DELAYED', eta: '2026-12-22', hazmat: true, sensitivity: 'internal', valueUSD: 27000, costUSD: 2300, createdBy: 'u-disp', vehicleId: 'VH-05', internalNotes: 'Weather delay on Hai Van pass', events: [ev('2026-12-21T05:10', 'Delayed: road closure')] },
    { id: 'SHP-2405', orderId: 'PO-1005', origin: 'Da Nang', destination: 'Ho Chi Minh', warehouseId: 'WH-DAD', partnerOrg: 'VNEXPRESS', status: 'IN_TRANSIT', eta: '2026-12-22', hazmat: false, sensitivity: 'confidential', valueUSD: 156000, costUSD: 5200, createdBy: 'u-mgr', vehicleId: 'VH-03', internalNotes: 'Pharma cold chain 2–8°C', events: [ev('2026-12-20T20:00', 'Cold-chain sealed'), ev('2026-12-21T07:45', 'Temp log OK 4.1°C')] },
    { id: 'SHP-2406', orderId: 'PO-1006', origin: 'Ho Chi Minh', destination: 'Vung Tau', warehouseId: 'WH-HCM', partnerOrg: 'GLOBALSHIP', status: 'EXCEPTION', eta: '2026-12-21', hazmat: false, sensitivity: 'internal', valueUSD: 6200, costUSD: 480, createdBy: 'u-disp', vehicleId: 'VH-06', internalNotes: 'Customs paperwork missing', events: [ev('2026-12-21T10:00', 'Held: missing documents')] },
    { id: 'SHP-2407', orderId: 'PO-1007', origin: 'Hanoi', destination: 'Ho Chi Minh', warehouseId: 'WH-HAN', partnerOrg: 'VNEXPRESS', status: 'PLANNED', eta: '2026-12-26', hazmat: false, sensitivity: 'internal', valueUSD: 33500, costUSD: 2900, createdBy: 'u-mgr', vehicleId: 'VH-01', internalNotes: null, events: [ev('2026-12-21T11:00', 'Booked')] },
    { id: 'SHP-2408', orderId: 'PO-1008', origin: 'Da Nang', destination: 'Hue', warehouseId: 'WH-DAD', partnerOrg: 'GLOBALSHIP', status: 'IN_TRANSIT', eta: '2026-12-21', hazmat: false, sensitivity: 'internal', valueUSD: 4100, costUSD: 260, createdBy: 'u-disp', vehicleId: 'VH-05', internalNotes: null, events: [ev('2026-12-21T12:15', 'Out for delivery')] },
  ];
  const orders: Order[] = [
    { id: 'PO-1001', partnerOrg: 'TECHPARTS', warehouseId: 'WH-HCM', items: 'Controller boards ×500', status: 'PENDING_APPROVAL', valueUSD: 85000, createdBy: 'u-mgr', sensitivity: 'internal', internalNotes: 'Negotiated 4% discount' },
    { id: 'PO-1002', partnerOrg: 'TECHPARTS', warehouseId: 'WH-HCM', items: 'Li-ion cells ×2000', status: 'PENDING_APPROVAL', valueUSD: 18500, createdBy: 'u-hcm', sensitivity: 'internal', internalNotes: null },
    { id: 'PO-1003', partnerOrg: 'FRESHFARM', warehouseId: 'WH-HAN', items: 'Dragon fruit pallets ×40', status: 'APPROVED', valueUSD: 9800, createdBy: 'u-han', approvedBy: 'u-mgr', sensitivity: 'internal', internalNotes: null },
    { id: 'PO-1004', partnerOrg: 'TECHPARTS', warehouseId: 'WH-HAN', items: 'Solvent drums ×60', status: 'PENDING_APPROVAL', valueUSD: 30000, createdBy: 'u-fin', sensitivity: 'internal', internalNotes: 'Raised by Finance' },
    { id: 'PO-1005', partnerOrg: 'FRESHFARM', warehouseId: 'WH-DAD', items: 'Vaccine cold boxes ×12', status: 'PENDING_APPROVAL', valueUSD: 156000, createdBy: 'u-mgr', sensitivity: 'confidential', internalNotes: 'Regulated cargo' },
    { id: 'PO-1006', partnerOrg: 'FRESHFARM', warehouseId: 'WH-HCM', items: 'Mango crates ×300', status: 'FULFILLED', valueUSD: 6200, createdBy: 'u-hcm', approvedBy: 'u-mgr', sensitivity: 'internal', internalNotes: null },
    { id: 'PO-1007', partnerOrg: 'TECHPARTS', warehouseId: 'WH-HAN', items: 'Sensors ×1200', status: 'DRAFT', valueUSD: 33500, createdBy: 'u-han', sensitivity: 'internal', internalNotes: null },
  ];
  const inventory: InventoryItem[] = [
    { id: 'SKU-1001', name: 'Controller board X2', warehouseId: 'WH-HCM', qty: 420, reorderPoint: 150, hazmat: false, sensitivity: 'internal', partnerOrg: 'FTES' },
    { id: 'SKU-1002', name: 'Li-ion cell 18650', warehouseId: 'WH-HCM', qty: 90, reorderPoint: 400, hazmat: true, sensitivity: 'internal', partnerOrg: 'FTES' },
    { id: 'SKU-1003', name: 'Industrial solvent 20L', warehouseId: 'WH-HAN', qty: 55, reorderPoint: 30, hazmat: true, sensitivity: 'internal', partnerOrg: 'FTES' },
    { id: 'SKU-1004', name: 'Cold box 40L', warehouseId: 'WH-DAD', qty: 18, reorderPoint: 20, hazmat: false, sensitivity: 'internal', partnerOrg: 'FTES' },
    { id: 'SKU-1005', name: 'Pallet wrap film', warehouseId: 'WH-HAN', qty: 800, reorderPoint: 200, hazmat: false, sensitivity: 'public', partnerOrg: 'FTES' },
    { id: 'SKU-1006', name: 'Vaccine carrier VX-9', warehouseId: 'WH-DAD', qty: 64, reorderPoint: 40, hazmat: false, sensitivity: 'confidential', partnerOrg: 'FTES' },
    { id: 'SKU-1007', name: 'GPS tracker T5', warehouseId: 'WH-HCM', qty: 260, reorderPoint: 100, hazmat: false, sensitivity: 'internal', partnerOrg: 'FTES' },
    { id: 'SKU-1008', name: 'Safety labels (class 9)', warehouseId: 'WH-HAN', qty: 25, reorderPoint: 60, hazmat: false, sensitivity: 'public', partnerOrg: 'FTES' },
  ];
  const vehicles: Vehicle[] = [
    { id: 'VH-01', type: 'Truck 10t', partnerOrg: 'VNEXPRESS', status: 'EN_ROUTE', driver: 'Dung', warehouseId: 'WH-HCM', hazmat: false, sensitivity: 'internal' },
    { id: 'VH-02', type: 'Hazmat van', partnerOrg: 'VNEXPRESS', status: 'IDLE', driver: 'Phuc', warehouseId: 'WH-HCM', hazmat: true, sensitivity: 'internal' },
    { id: 'VH-03', type: 'Reefer 5t', partnerOrg: 'VNEXPRESS', status: 'EN_ROUTE', driver: 'Quang', warehouseId: 'WH-DAD', hazmat: false, sensitivity: 'internal' },
    { id: 'VH-04', type: 'Truck 8t', partnerOrg: 'GLOBALSHIP', status: 'IDLE', driver: 'Son', warehouseId: 'WH-HAN', hazmat: false, sensitivity: 'internal' },
    { id: 'VH-05', type: 'Tanker 12t', partnerOrg: 'GLOBALSHIP', status: 'EN_ROUTE', driver: 'Tai', warehouseId: 'WH-HAN', hazmat: true, sensitivity: 'internal' },
    { id: 'VH-06', type: 'Van 2t', partnerOrg: 'GLOBALSHIP', status: 'MAINTENANCE', driver: 'Lam', warehouseId: 'WH-HCM', hazmat: false, sensitivity: 'internal' },
  ];
  const suppliers: Supplier[] = [
    { id: 'TECHPARTS', name: 'TechParts Co.', partnerOrg: 'TECHPARTS', rating: 4.5, contractValueUSD: 1_200_000, contact: 'sales@techparts.example', sensitivity: 'confidential' },
    { id: 'FRESHFARM', name: 'FreshFarm Ltd.', partnerOrg: 'FRESHFARM', rating: 4.1, contractValueUSD: 640_000, contact: 'ops@freshfarm.example', sensitivity: 'confidential' },
    { id: 'PACKWELL', name: 'PackWell Vietnam', partnerOrg: 'PACKWELL', rating: 3.8, contractValueUSD: 210_000, contact: 'hello@packwell.example', sensitivity: 'confidential' },
  ];
  return { shipment: shipments as never, order: orders as never, inventory: inventory as never, vehicle: vehicles as never, supplier: suppliers as never };
}
