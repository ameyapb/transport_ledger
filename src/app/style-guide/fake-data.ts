import { BILLING_STATUS, type BillingStatus } from "@/lib/constants/status";

export interface StyleGuideStat {
  label: string;
  value: string;
}

export const STYLE_GUIDE_STATS: StyleGuideStat[] = [
  { label: "Total Shipments", value: "2,214" },
  { label: "Pending Amount", value: "₹4,82,300" },
  { label: "Paid This Month", value: "₹18,90,150" },
  { label: "Docs Expiring Soon", value: "3" },
];

export interface StyleGuideShipmentRow {
  id: string;
  dateOfLoading: string;
  vehicleNumber: string;
  billAmount: string;
  paymentStatus: BillingStatus;
}

export const STYLE_GUIDE_SHIPMENT_ROWS: StyleGuideShipmentRow[] = [
  {
    id: "SHP-10231",
    dateOfLoading: "2026-08-01",
    vehicleNumber: "MH-04-AB-1234",
    billAmount: "₹45,200",
    paymentStatus: BILLING_STATUS.PAID,
  },
  {
    id: "SHP-10232",
    dateOfLoading: "2026-08-03",
    vehicleNumber: "MH-04-CD-5678",
    billAmount: "₹38,900",
    paymentStatus: BILLING_STATUS.PARTIAL,
  },
  {
    id: "SHP-10233",
    dateOfLoading: "2026-08-06",
    vehicleNumber: "MH-04-EF-9012",
    billAmount: "₹52,000",
    paymentStatus: BILLING_STATUS.PENDING,
  },
];
