export type NavigationModule =
  | 'dashboard'
  | 'analytics'
  | 'leads'
  | 'customers'
  | 'accounts'
  | 'team'
  | 'automation'
  | 'razorpay'
  | 'meta-ads'
  | 'reports'
  | 'landing-pages'
  | 'ai-voice'
  | 'wati'
  | 'health'
  | 'webhooks'
  | 'rbac'
  | 'audit'
  | 'settings';

export interface DashboardKPIs {
  grossCapturedRevenue: {
    amount: number;
    formatted: string;
    changePercentage: number;
    isPositive: boolean;
    trendBars: number[];
  };
  paymentSuccessRate: {
    rate: number;
    formatted: string;
    changePercentage: number;
    isPositive: boolean;
    trendBars: number[];
  };
  totalCustomers: {
    count: number;
    formatted: string;
    changePercentage: number;
    isPositive: boolean;
    trendBars: number[];
  };
}

export interface RevenueDailyPoint {
  date: string;
  dayLabel: string;
  capturedRevenue: number;
  refundAmount: number;
  netRevenue: number;
}

export interface PlanRevenueItem {
  planName: string;
  revenue: number;
  percentage: number;
  heightPercentage: number;
}

export interface FunnelData {
  totalLeads: number;
  ordersCreated: number;
  paymentsCaptured: number;
  leadToOrderRate: number;
  orderToPaymentRate: number;
  leadToPaymentRate: number;
}

export interface PaymentDistributionData {
  totalPayments: number;
  capturedCount: number;
  capturedRate: number;
  failedCount: number;
  failedRate: number;
  refundedCount: number;
  refundedRate: number;
}

export interface LeadItem {
  id: string;
  leadCode?: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  company: string;
  businessUnit: string;
  productName: string;
  landingPageSlug: string;
  reportLanguage?: string;
  uniqueCustomerId?: string;
  entranceDirection?: string;
  propertyType?: string;
  leadStatus: string;
  score: number;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent?: string;
  utmTerm?: string;
  utmAdSet?: string;
  adCreativeName?: string;
  telephonyStatus?: string;
  capturedRevenue: number;
  createdAt: string;
}

export interface DashboardFilterState {
  company: string;
  category: string;
  landingPage: string;
  reportLanguage: string;
  metaCampaign: string;
  adCreative: string;
  paymentStatus: string;
  utmSource: string;
  utmMedium: string;
  datePreset: 'MTD' | 'YTD' | '6M' | 'Custom';
  startDate?: string;
  endDate?: string;
  searchQuery: string;
}
