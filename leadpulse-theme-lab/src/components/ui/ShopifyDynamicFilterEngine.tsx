'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useApp, resolveActiveDateRange } from '../../context/AppContext';
import {
  DynamicTelemetryPreset,
  CompanyCode,
  BusinessUnitCode,
  LeadStatus
} from '../../data/types';
import { EnterpriseDateRangePicker } from './EnterpriseDateRangePicker';
import { exportToXLSX } from '../../utils/exportUtils';
import {
  Search,
  Filter,
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronRight,
  Check,
  Download,
  PhoneCall,
  RotateCcw,
  AlertOctagon,
  TrendingUp,
  CheckCircle2,
  Bot,
  Layers,
  Columns,
  Eye,
  EyeOff,
  ArrowUpDown,
  Building2,
  Globe,
  Film,
  MessageSquare,
  CreditCard,
  MapPin,
  DollarSign,
  Sparkles,
  Tag
} from 'lucide-react';

interface ShopifyDynamicFilterEngineProps {
  isAttachedToTable?: boolean;
}

export const ShopifyDynamicFilterEngine: React.FC<ShopifyDynamicFilterEngineProps> = ({ isAttachedToTable = false }) => {
  const {
    dynamicFilter,
    setDynamicFilter,
    updateFilterPreset,
    selectedCompany,
    setSelectedCompany,
    selectedVertical,
    setSelectedVertical,
    dateRange,
    customDateRange,
    db
  } = useApp();

  // Omnibar state
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [hoveredParameterKey, setHoveredParameterKey] = useState<string>('paymentStatus');
  const [filterSearchQuery, setFilterSearchQuery] = useState('');
  const [isColumnsOpen, setIsColumnsOpen] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const [sortField, setSortField] = useState<'date' | 'amount' | 'name'>('date');

  const filterContainerRef = useRef<HTMLDivElement>(null);
  const columnsContainerRef = useRef<HTMLDivElement>(null);
  const exportContainerRef = useRef<HTMLDivElement>(null);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterContainerRef.current && !filterContainerRef.current.contains(e.target as Node)) {
        setIsFilterMenuOpen(false);
      }
      if (columnsContainerRef.current && !columnsContainerRef.current.contains(e.target as Node)) {
        setIsColumnsOpen(false);
      }
      if (exportContainerRef.current && !exportContainerRef.current.contains(e.target as Node)) {
        setIsExportDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Quick Preset Tabs (Shopify Style Tabs in Image 2)
  const quickTabs: Array<{ id: DynamicTelemetryPreset; label: string; count?: number; alert?: boolean }> = [
    { id: 'ALL', label: 'All Leads', count: db.leads.length },
    {
      id: 'FAILED_PAYMENTS_QUEUE',
      label: 'Failed Payments Recovery',
      alert: true,
      count: db.paymentAttempts.filter(p => p.status === 'FAILED').length
    },
    {
      id: 'CONVERTED_CUSTOMERS',
      label: 'Captured Orders',
      count: db.paymentAttempts.filter(p => p.status === 'CAPTURED').length
    },
    {
      id: 'AI_VOICE_RECOVERY',
      label: 'AI Pooja Telephony',
      count: db.aiCalls.filter(c => c.status === 'CONNECTED').length
    },
    {
      id: 'ADS_VS_RAZORPAY_ROAS',
      label: 'Meta Ads ROAS View'
    }
  ];

  // Load saved visibleColumns from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('leadpulse_visible_columns');
      if (saved) {
        const parsed = JSON.parse(saved);
        setDynamicFilter(prev => ({ ...prev, visibleColumns: { ...prev.visibleColumns, ...parsed } }));
      }
    } catch {
      // ignore
    }
  }, []);

  // Dynamic Creative Options from real database records
  const dynamicCreativeOptions = React.useMemo(() => {
    if (db.videoCreatives && db.videoCreatives.length > 0) {
      return db.videoCreatives.map(c => ({
        value: c.creativeName || (c as any).title || c.id,
        label: c.creativeName || (c as any).title || c.id,
      }));
    }
    const distinctLeadCreatives = Array.from(new Set(db.leads.map(l => l.adCreativeName).filter(Boolean)));
    if (distinctLeadCreatives.length > 0) {
      return distinctLeadCreatives.map(name => ({ value: name as string, label: name as string }));
    }
    return [
      { value: 'VW_46 Dekhiye ab vastu', label: 'VW_46 Dekhiye ab vastu - 29-Oct-2026' },
      { value: 'VW_28 Ny_Ghar_khari', label: 'VW_28 Ny_Ghar_khari_21-Oct-2026' },
      { value: 'VW_47 16 Sal ke Vastu mein', label: 'VW_47 16 Sal ke Vastu mein_31-Oct-2026' }
    ];
  }, [db.videoCreatives, db.leads]);

  // Dynamic Landing Page Funnels from verified registry + leads
  const dynamicLandingPageOptions = React.useMemo(() => {
    const list: Array<{ value: string; label: string }> = [
      { value: 'fb4', label: 'fb4 (Vastu Wheel - report.globalinch.com/fb4)' },
      { value: 'sales', label: 'sales (Vastu Wheel - report.globalinch.com/sales)' },
      { value: 'fb1', label: 'fb1 (Vastu Wheel - report.globalinch.com/fb1)' },
      { value: 'main', label: 'main (Vastu Wheel - report.globalinch.com/main)' }
    ];
    const extraSlugs = Array.from(new Set(db.leads.map(l => l.landingPageSlug).filter(Boolean))) as string[];
    extraSlugs.forEach(slug => {
      if (!list.some(item => item.value === slug)) {
        list.push({ value: slug, label: `${slug} Funnel` });
      }
    });
    return list;
  }, [db.leads]);

  // Dynamic Report Language Options cascading based on active landing page & company
  const dynamicReportLanguageOptions = React.useMemo(() => {
    const activeLps = dynamicFilter.landingPageSlugs && dynamicFilter.landingPageSlugs.length > 0
      ? dynamicFilter.landingPageSlugs
      : dynamicFilter.landingPageSlug !== 'ALL'
      ? [dynamicFilter.landingPageSlug]
      : [];

    let filteredLeadsForLang = db.leads;
    if (activeLps.length > 0) {
      filteredLeadsForLang = filteredLeadsForLang.filter(l => l.landingPageSlug && activeLps.includes(l.landingPageSlug));
    }

    const discoveredLanguages = Array.from(new Set(filteredLeadsForLang.map(l => l.reportLanguage).filter(Boolean))) as string[];
    if (discoveredLanguages.length > 0) {
      return discoveredLanguages.map(lang => ({
        value: lang,
        label: lang
      }));
    }

    return [
      { value: 'Vastu Wheels English FB4', label: 'Vastu Wheels English FB4' },
      { value: 'Vastu Wheels Hindi FB4', label: 'Vastu Wheels Hindi FB4' }
    ];
  }, [db.leads, dynamicFilter.landingPageSlug, dynamicFilter.landingPageSlugs]);

  // Dynamic Meta Campaigns
  const dynamicMetaCampaignOptions = React.useMemo(() => {
    const campaigns = Array.from(new Set(db.leads.map(l => l.utmCampaign || l.campaignName).filter(Boolean))) as string[];
    if (campaigns.length > 0) {
      return campaigns.map(c => ({ value: c, label: c }));
    }
    return [
      { value: 'VW_Report - CT - Sales - ABO - Interest - Pros - 03/Nov/2026', label: 'VW_Report - CT - Sales - ABO - Interest - Pros - 03/Nov/2026' }
    ];
  }, [db.leads]);

  // Dynamic Meta Ad Sets
  const dynamicMetaAdSetOptions = React.useMemo(() => {
    const adSets = Array.from(new Set(db.leads.map(l => l.utmTerm || l.adSetName).filter(Boolean))) as string[];
    if (adSets.length > 0) {
      return adSets.map(s => ({ value: s, label: `Ad Set: ${s}` }));
    }
    return [
      { value: '120250160685460510', label: 'Ad Set: 120250160685460510' }
    ];
  }, [db.leads]);

  // Dynamic UTM Sources
  const dynamicUtmSourceOptions = React.useMemo(() => {
    const sources = Array.from(new Set(db.leads.map(l => l.utmSource).filter(Boolean))) as string[];
    if (sources.length > 0) {
      return sources.map(s => ({ value: s, label: s }));
    }
    return [
      { value: 'FB', label: 'FB (Meta Facebook)' },
      { value: 'Instagram', label: 'Instagram Ads' },
      { value: 'Google', label: 'Google Ads' },
      { value: 'Direct', label: 'Direct / Organic' }
    ];
  }, [db.leads]);

  // Dynamic UTM Mediums
  const dynamicUtmMediumOptions = React.useMemo(() => {
    const mediums = Array.from(new Set(db.leads.map(l => l.utmMedium).filter(Boolean))) as string[];
    if (mediums.length > 0) {
      return mediums.map(m => ({ value: m, label: m.replace(/_/g, ' ') }));
    }
    return [
      { value: 'Facebook_Mobile_Reels', label: 'Facebook Mobile Reels' },
      { value: 'Facebook_Mobile_Feed', label: 'Facebook Mobile Feed' },
      { value: 'Instagram_Reels', label: 'Instagram Reels' }
    ];
  }, [db.leads]);

  // Dynamic Category Options cascading based on active company
  const dynamicCategoryOptions = React.useMemo(() => {
    const activeComp = dynamicFilter.company !== 'ALL' ? dynamicFilter.company : selectedCompany;
    if (activeComp === 'GLOBALINCH') {
      return [
        { value: 'VASTU_REPORT', label: 'Vastu Wheel Automated Report' },
        { value: 'PALMISTRY', label: 'Palmistry & Astrological Analysis' }
      ];
    }
    if (activeComp === 'MANGO_TREE') {
      return [
        { value: 'WEBINAR', label: 'Vastu Mastery Live Webinar' }
      ];
    }
    if (activeComp === 'VASTU_SHIKHAR') {
      return [
        { value: 'CONSULTANCY', label: 'Vastu Professional Consultancy' }
      ];
    }
    return [
      { value: 'VASTU_REPORT', label: 'Vastu Wheel Automated Report' },
      { value: 'PALMISTRY', label: 'Palmistry & Astrological Analysis' },
      { value: 'WEBINAR', label: 'Vastu Mastery Live Webinar' },
      { value: 'CONSULTANCY', label: 'Vastu Professional Consultancy' }
    ];
  }, [dynamicFilter.company, selectedCompany]);

  // Available Filter Parameters definition (Matching Image 3 & 4)
  const filterParameters = [
    {
      key: 'landingPageSlug',
      label: 'Landing page funnel',
      icon: Globe,
      options: dynamicLandingPageOptions
    },
    {
      key: 'reportLanguage',
      label: 'Report language',
      icon: MessageSquare,
      options: dynamicReportLanguageOptions
    },
    {
      key: 'paymentStatus',
      label: 'Payment status',
      icon: CreditCard,
      options: [
        { value: 'CAPTURED', label: 'Captured (Paid successfully)' },
        { value: 'FAILED', label: 'Failed (Bank decline / Timeout)' },
        { value: 'PENDING', label: 'Pending Checkout' },
        { value: 'REFUNDED', label: 'Refunded' }
      ]
    },
    {
      key: 'failureReason',
      label: 'Bank failure reason',
      icon: AlertOctagon,
      options: [
        { value: 'INSUFFICIENT_FUNDS', label: 'Insufficient funds (Declined by bank)' },
        { value: 'UPI_BANK_TIMEOUT', label: 'UPI gateway server timeout' },
        { value: 'CARD_EXPIRED', label: 'Card expired / 3DS aborted' },
        { value: 'USER_DROPOUT', label: 'User abandoned payment pin screen' }
      ]
    },
    {
      key: 'metaCampaign',
      label: 'Meta ad campaign',
      icon: TrendingUp,
      options: dynamicMetaCampaignOptions
    },
    {
      key: 'metaAdSet',
      label: 'Meta ad set (UTM Term)',
      icon: Layers,
      options: dynamicMetaAdSetOptions
    },
    {
      key: 'videoCreativeId',
      label: 'Meta creative (UTM Content)',
      icon: Film,
      options: dynamicCreativeOptions
    },
    {
      key: 'utmSource',
      label: 'UTM traffic source',
      icon: Globe,
      options: dynamicUtmSourceOptions
    },
    {
      key: 'utmMedium',
      label: 'UTM placement medium',
      icon: MapPin,
      options: dynamicUtmMediumOptions
    },
    {
      key: 'product',
      label: 'Product',
      icon: Sparkles,
      options: [
        { value: 'report', label: 'report (Vastu Wheel Report)' },
        { value: 'consultancy', label: 'consultancy (Vastu Consultation)' },
        { value: 'webinar', label: 'webinar (Live Webinar)' }
      ]
    },
    {
      key: 'paymentType',
      label: 'Payment type',
      icon: Tag,
      options: [
        { value: 'vastu_report', label: 'vastu_report' },
        { value: 'consultancy', label: 'consultancy' },
        { value: 'webinar_registration', label: 'webinar_registration' }
      ]
    },
    {
      key: 'company',
      label: 'Operating company',
      icon: Building2,
      options: [
        { value: 'GLOBALINCH', label: 'GlobalInch (Connected)' },
        { value: 'MANGO_TREE', label: 'Mango Tree Technology' },
        { value: 'VASTU_SHIKHAR', label: 'Vastu Shikhar' }
      ]
    },
    {
      key: 'category',
      label: 'Operational category',
      icon: Layers,
      options: dynamicCategoryOptions
    },
    {
      key: 'telephonyStatus',
      label: 'AI voice call (Pooja)',
      icon: Bot,
      options: [
        { value: 'CONNECTED', label: 'Connected (Pooja 135s avg)' },
        { value: 'NO_ANSWER', label: 'No Answer' },
        { value: 'BUSY', label: 'Busy' },
        { value: 'FAILED', label: 'Call Failed' }
      ]
    }
  ];

  // Applied Active Filters count and chips (Multi-select supported)
  const activeFilterChips: Array<{ key: string; label: string; valueLabel: string; onRemove: () => void }> = [];

  // 1. Payment status chips
  const activePaymentStatuses = dynamicFilter.paymentStatuses && dynamicFilter.paymentStatuses.length > 0
    ? dynamicFilter.paymentStatuses
    : dynamicFilter.paymentStatus !== 'ALL'
    ? [dynamicFilter.paymentStatus]
    : [];

  if (activePaymentStatuses.length > 0) {
    const labelsMap: Record<string, string> = {
      CAPTURED: 'Captured',
      FAILED: 'Failed',
      PENDING: 'Pending',
      REFUNDED: 'Refunded'
    };
    activeFilterChips.push({
      key: 'paymentStatus',
      label: 'Payment',
      valueLabel: activePaymentStatuses.map(s => labelsMap[s] || s).join(', '),
      onRemove: () => setDynamicFilter(prev => ({ ...prev, paymentStatus: 'ALL', paymentStatuses: [] }))
    });
  }

  // 2. Failure reasons chips
  if (dynamicFilter.failureReasons && dynamicFilter.failureReasons.length > 0) {
    activeFilterChips.push({
      key: 'failureReason',
      label: 'Decline reason',
      valueLabel: dynamicFilter.failureReasons.map(r => r.replace(/_/g, ' ')).join(', '),
      onRemove: () => setDynamicFilter(prev => ({ ...prev, failureReasons: [] }))
    });
  }

  // 3. Landing page slugs chips
  const activeFunnels = dynamicFilter.landingPageSlugs && dynamicFilter.landingPageSlugs.length > 0
    ? dynamicFilter.landingPageSlugs
    : dynamicFilter.landingPageSlug !== 'ALL'
    ? [dynamicFilter.landingPageSlug]
    : [];

  if (activeFunnels.length > 0) {
    activeFilterChips.push({
      key: 'landingPageSlug',
      label: 'Landing page',
      valueLabel: activeFunnels.join(', '),
      onRemove: () => setDynamicFilter(prev => ({ ...prev, landingPageSlug: 'ALL', landingPageSlugs: [] }))
    });
  }

  // 3b. Report Language chips
  const activeReportLanguages = dynamicFilter.reportLanguages && dynamicFilter.reportLanguages.length > 0
    ? dynamicFilter.reportLanguages
    : dynamicFilter.reportLanguage && dynamicFilter.reportLanguage !== 'ALL'
    ? [dynamicFilter.reportLanguage]
    : [];

  if (activeReportLanguages.length > 0) {
    activeFilterChips.push({
      key: 'reportLanguage',
      label: 'Report language',
      valueLabel: activeReportLanguages.join(', '),
      onRemove: () => setDynamicFilter(prev => ({ ...prev, reportLanguage: 'ALL', reportLanguages: [] }))
    });
  }

  // 3c. Meta Campaign chips
  if (dynamicFilter.metaCampaign && dynamicFilter.metaCampaign !== 'ALL') {
    activeFilterChips.push({
      key: 'metaCampaign',
      label: 'Meta campaign',
      valueLabel: dynamicFilter.metaCampaign,
      onRemove: () => setDynamicFilter(prev => ({ ...prev, metaCampaign: 'ALL' }))
    });
  }

  // 3d. Meta Ad Set chips
  if (dynamicFilter.metaAdSet && dynamicFilter.metaAdSet !== 'ALL') {
    activeFilterChips.push({
      key: 'metaAdSet',
      label: 'Ad set',
      valueLabel: dynamicFilter.metaAdSet,
      onRemove: () => setDynamicFilter(prev => ({ ...prev, metaAdSet: 'ALL' }))
    });
  }

  // 3e. UTM Source chips
  if (dynamicFilter.utmSource && dynamicFilter.utmSource !== 'ALL') {
    activeFilterChips.push({
      key: 'utmSource',
      label: 'UTM source',
      valueLabel: dynamicFilter.utmSource,
      onRemove: () => setDynamicFilter(prev => ({ ...prev, utmSource: 'ALL' }))
    });
  }

  // 3f. UTM Medium chips
  if (dynamicFilter.utmMedium && dynamicFilter.utmMedium !== 'ALL') {
    activeFilterChips.push({
      key: 'utmMedium',
      label: 'UTM medium',
      valueLabel: dynamicFilter.utmMedium,
      onRemove: () => setDynamicFilter(prev => ({ ...prev, utmMedium: 'ALL' }))
    });
  }

  // 3g. Product chips
  if (dynamicFilter.product && dynamicFilter.product !== 'ALL') {
    activeFilterChips.push({
      key: 'product',
      label: 'Product',
      valueLabel: dynamicFilter.product,
      onRemove: () => setDynamicFilter(prev => ({ ...prev, product: 'ALL' }))
    });
  }

  // 3h. Payment Type chips
  if (dynamicFilter.paymentType && dynamicFilter.paymentType !== 'ALL') {
    activeFilterChips.push({
      key: 'paymentType',
      label: 'Payment type',
      valueLabel: dynamicFilter.paymentType,
      onRemove: () => setDynamicFilter(prev => ({ ...prev, paymentType: 'ALL' }))
    });
  }

  // 4. Video creatives chips
  const activeCreatives = dynamicFilter.videoCreativeIds && dynamicFilter.videoCreativeIds.length > 0
    ? dynamicFilter.videoCreativeIds
    : dynamicFilter.videoCreativeId !== 'ALL'
    ? [dynamicFilter.videoCreativeId]
    : [];

  if (activeCreatives.length > 0) {
    activeFilterChips.push({
      key: 'videoCreativeId',
      label: 'Ad creative',
      valueLabel: activeCreatives.map(c => c.split('-')[0].trim()).join(', '),
      onRemove: () => setDynamicFilter(prev => ({ ...prev, videoCreativeId: 'ALL', videoCreativeIds: [] }))
    });
  }

  // 5. Telephony chips
  const activeTelephony = dynamicFilter.telephonyStatuses && dynamicFilter.telephonyStatuses.length > 0
    ? dynamicFilter.telephonyStatuses
    : dynamicFilter.telephonyStatus !== 'ALL'
    ? [dynamicFilter.telephonyStatus]
    : [];

  if (activeTelephony.length > 0) {
    activeFilterChips.push({
      key: 'telephonyStatus',
      label: 'AI call',
      valueLabel: activeTelephony.join(', '),
      onRemove: () => setDynamicFilter(prev => ({ ...prev, telephonyStatus: 'ALL', telephonyStatuses: [] }))
    });
  }

  if (dynamicFilter.company !== 'ALL') {
    activeFilterChips.push({
      key: 'company',
      label: 'Company',
      valueLabel: dynamicFilter.company.replace(/_/g, ' '),
      onRemove: () => {
        setSelectedCompany('ALL');
        setDynamicFilter(prev => ({ ...prev, company: 'ALL' }));
      }
    });
  }

  if (dynamicFilter.category !== 'ALL') {
    activeFilterChips.push({
      key: 'category',
      label: 'Category',
      valueLabel: dynamicFilter.category,
      onRemove: () => {
        setSelectedVertical('ALL');
        setDynamicFilter(prev => ({ ...prev, category: 'ALL' }));
      }
    });
  }

  // Clear all filters
  const handleClearAllFilters = () => {
    updateFilterPreset('ALL');
    setDynamicFilter(prev => ({
      ...prev,
      preset: 'ALL',
      paymentStatus: 'ALL',
      paymentStatuses: [],
      failureReasons: [],
      landingPageSlug: 'ALL',
      landingPageSlugs: [],
      reportLanguage: 'ALL',
      reportLanguages: [],
      product: 'ALL',
      paymentType: 'ALL',
      metaCampaign: 'ALL',
      metaAdSet: 'ALL',
      metaCreative: 'ALL',
      utmSource: 'ALL',
      utmMedium: 'ALL',
      videoCreativeId: 'ALL',
      videoCreativeIds: [],
      telephonyStatus: 'ALL',
      telephonyStatuses: []
    }));
  };

  // Toggle Column Visibility
  const handleToggleColumn = (col: keyof typeof dynamicFilter.visibleColumns) => {
    setDynamicFilter(prev => {
      const updated = {
        ...prev.visibleColumns,
        [col]: !prev.visibleColumns[col]
      };
      try {
        localStorage.setItem('leadpulse_visible_columns', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return {
        ...prev,
        visibleColumns: updated
      };
    });
  };

  // Filter matched leads for export calculation
  const getFilteredExportLeads = () => {
    return db.leads.filter(lead => {
      if (dynamicFilter.company !== 'ALL' && lead.company && lead.company !== dynamicFilter.company) return false;
      if (dynamicFilter.category !== 'ALL' && lead.businessUnit !== dynamicFilter.category) return false;

      // Landing page filter
      if (activeFunnels.length > 0 && lead.landingPageSlug && !activeFunnels.includes(lead.landingPageSlug)) return false;

      // Video creative filter
      if (activeCreatives.length > 0 && lead.adCreativeName && !activeCreatives.includes(lead.adCreativeName)) return false;

      // Telephony filter
      if (activeTelephony.length > 0 && (!lead.aiCallStatus || !activeTelephony.includes(lead.aiCallStatus))) return false;

      // Report language filter
      if (activeReportLanguages.length > 0 && (!lead.reportLanguage || !activeReportLanguages.includes(lead.reportLanguage))) return false;

      // Meta campaign filter
      if (dynamicFilter.metaCampaign && dynamicFilter.metaCampaign !== 'ALL' && lead.utmCampaign !== dynamicFilter.metaCampaign && lead.campaignName !== dynamicFilter.metaCampaign) return false;

      // Meta ad set filter
      if (dynamicFilter.metaAdSet && dynamicFilter.metaAdSet !== 'ALL' && lead.utmTerm !== dynamicFilter.metaAdSet && lead.adSetName !== dynamicFilter.metaAdSet) return false;

      // UTM source filter
      if (dynamicFilter.utmSource && dynamicFilter.utmSource !== 'ALL' && lead.utmSource !== dynamicFilter.utmSource) return false;

      // UTM medium filter
      if (dynamicFilter.utmMedium && dynamicFilter.utmMedium !== 'ALL' && lead.utmMedium !== dynamicFilter.utmMedium) return false;

      // Payment Status filter (Multi-select)
      if (activePaymentStatuses.length > 0) {
        const order = db.orders.find(o => o.leadId === lead.id);
        const attempt = db.paymentAttempts.find(p => p.orderId === order?.id);
        const leadStatus = attempt?.status || (lead.status === 'PAYMENT_COMPLETED' ? 'CAPTURED' : lead.status === 'FAILED_PAYMENT' ? 'FAILED' : 'PENDING');
        if (!activePaymentStatuses.includes(leadStatus)) return false;
      }

      // Date Range Filter (Dynamic and authoritative via resolveActiveDateRange)
      const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
      if (lead.createdAt) {
        const leadDate = lead.createdAt.slice(0, 10);
        if (startDate && leadDate < startDate) return false;
        if (endDate && leadDate > endDate) return false;
      }
      return true;
    });
  };

  const handleExportFilteredLeads = () => {
    const leads = getFilteredExportLeads();
    const rows = leads.map(lead => {
      const customer = db.customers.find(c => c.id === lead.customerId);
      const order = db.orders.find(o => o.leadId === lead.id);
      const attempt = db.paymentAttempts.find(p => p.orderId === order?.id);
      return {
        'Customer Name': customer?.fullName || 'Prospect Visitor',
        'Phone Number': customer?.phone || customer?.primaryPhone || 'N/A',
        'City': customer?.city || 'N/A',
        'Company': lead.company || 'Mango Tree Tech',
        'Category': lead.businessUnit,
        'Order Amount (INR)': order?.amount || 0,
        'Payment Status': attempt?.status || (lead.status === 'PAYMENT_COMPLETED' ? 'CAPTURED' : 'PENDING'),
        'Decline Reason': attempt?.errorMessage || (attempt?.status === 'FAILED' ? 'Bank Gateway Timeout' : 'None'),
        'Landing Page': lead.landingPageSlug || '',
        'Ad Creative': lead.adCreativeName || 'Default Creative',
        'AI Call': lead.aiCallStatus || 'Unscheduled',
        'Date': lead.createdAt || ''
      };
    });
    exportToXLSX(rows, `Telemetry_Export_${new Date().toISOString().slice(0, 10)}`);
    setIsExportDropdownOpen(false);
  };

  const handleExportFailedQueue = () => {
    const leads = getFilteredExportLeads().filter(l => {
      const order = db.orders.find(o => o.leadId === l.id);
      const attempt = db.paymentAttempts.find(p => p.orderId === order?.id);
      return attempt?.status === 'FAILED' || l.status === 'FAILED_PAYMENT';
    });
    const rows = leads.map(lead => {
      const customer = db.customers.find(c => c.id === lead.customerId);
      const order = db.orders.find(o => o.leadId === lead.id);
      const attempt = db.paymentAttempts.find(p => p.orderId === order?.id);
      return {
        'Customer Full Name': customer?.fullName || 'Prospect Visitor',
        'Mobile Phone Number': customer?.phone || customer?.primaryPhone || 'N/A',
        'City': customer?.city || 'N/A',
        'Company': lead.company || 'Mango Tree Tech',
        'Category': lead.businessUnit,
        'At-Risk Amount (INR)': order?.amount || 999,
        'Decline Reason': attempt?.errorMessage || 'Bank UPI Timeout',
        'Landing Page': lead.landingPageSlug || '',
        'Recovery Priority': 'HIGH - IMMEDIATE CALL'
      };
    });
    exportToXLSX(rows, `Failed_Payments_Recovery_Calling_Sheet_${new Date().toISOString().slice(0, 10)}`);
    setIsExportDropdownOpen(false);
  };

  // Active parameter object for the hover flyout
  const activeParamObj = filterParameters.find(p => p.key === hoveredParameterKey) || filterParameters[0];

  return (
    <div
      className={
        isAttachedToTable
          ? 'relative bg-white p-4 text-[#1e293b] space-y-3 font-sans border-b border-[#eef0f6]'
          : 'relative rounded-2xl border border-[#eef0f6] bg-white p-4 shadow-theme-card text-[#1e293b] space-y-3 font-sans'
      }
    >
      {/* 1. TOP BAR: SEPARATE TABS SCROLLER ON LEFT + UNCLIPPED ACTIONS ON RIGHT */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#eef0f6]">
        {/* Left: Scrollable Preset Tabs (Isolated overflow, does NOT clip right side) */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
          {quickTabs.map(tab => {
            const isActive = dynamicFilter.preset === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => updateFilterPreset(tab.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? tab.alert
                      ? 'bg-rose-50 text-rose-600 border border-rose-200 shadow-xs'
                      : 'bg-[#7c3aed] text-white shadow-xs'
                    : 'text-[#0f172a] font-bold hover:bg-[#ede9fe]/40 hover:text-[#7c3aed] border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-md px-1.5 py-0.2 text-[10px] tabular-nums font-bold ${
                      isActive
                        ? tab.alert
                          ? 'bg-rose-600 text-white'
                          : 'bg-white/20 text-white'
                        : 'bg-[#ede9fe] text-[#7c3aed] font-bold'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Actions Container (NO overflow-hidden on this! Fully visible popovers) */}
        <div className="flex items-center gap-2 shrink-0 relative z-30">
          {/* Export Dropdown */}
          <div className="relative" ref={exportContainerRef}>
            <button
              onClick={() => {
                setIsExportDropdownOpen(!isExportDropdownOpen);
                setIsColumnsOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1e293b] hover:bg-[#f8fafc] transition-all shadow-xs"
            >
              <Download className="h-3.5 w-3.5 text-emerald-500" />
              <span>Export Sheet</span>
              <ChevronDown className="h-3 w-3 text-[#94a3b8]" />
            </button>

            {/* High-Z-Index Unclipped Export Popover */}
            {isExportDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl border border-[#eef0f6] bg-white p-2 shadow-2xl z-50 animate-popover text-[#1e293b] divide-y divide-[#f1f5f9]">
                <div className="p-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#334155] font-semibold block mb-1">
                    Export Options:
                  </span>
                  <button
                    onClick={handleExportFilteredLeads}
                    className="flex w-full items-center justify-between rounded-xl p-2.5 text-xs text-left hover:bg-[#f8fafc] transition-colors text-[#1e293b]"
                  >
                    <div>
                      <span className="font-semibold block text-[#1e293b]">Current Filtered Leads</span>
                      <span className="text-[10px] text-[#64748b]">Matches all active parameters</span>
                    </div>
                    <span className="text-[10px] tabular-nums bg-[#f1f5f9] px-1.5 py-0.5 rounded text-[#64748b]">
                      .xlsx
                    </span>
                  </button>
                </div>

                <div className="p-1.5 pt-2">
                  <button
                    onClick={handleExportFailedQueue}
                    className="flex w-full items-center justify-between rounded-xl p-2.5 text-xs text-left hover:bg-rose-50 text-rose-600 transition-colors"
                  >
                    <div>
                      <span className="font-semibold block flex items-center gap-1.5 text-rose-600">
                        <AlertOctagon className="h-3.5 w-3.5 text-rose-500" />
                        <span>Failed Calling Sheet</span>
                      </span>
                      <span className="text-[10px] text-rose-500/80">Customer names & decline codes</span>
                    </div>
                    <span className="text-[10px] tabular-nums bg-rose-100 px-1.5 py-0.5 rounded text-rose-600 font-bold">
                      .xlsx
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Column Customizer Button */}
          <div className="relative" ref={columnsContainerRef}>
            <button
              onClick={() => {
                setIsColumnsOpen(!isColumnsOpen);
                setIsExportDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1e293b] hover:bg-[#f8fafc] transition-all shadow-xs"
              title="Customize visible columns & sort"
            >
              <Columns className="h-3.5 w-3.5 text-[#7c3aed]" />
              <span>Columns</span>
            </button>

            {/* High-Z-Index Unclipped Columns Popover */}
            {isColumnsOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[#eef0f6] bg-white p-3 shadow-2xl z-50 animate-popover text-[#1e293b]">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#eef0f6]">
                  <span className="text-xs font-bold text-[#1e293b] flex items-center gap-1.5">
                    <ArrowUpDown className="h-3.5 w-3.5 text-[#7c3aed]" />
                    <span>Columns & Sorting</span>
                  </span>
                  <button onClick={() => setIsColumnsOpen(false)} className="text-[#475569] hover:text-[#7c3aed]">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Sort By Section */}
                <div className="mb-3 px-1">
                  <label className="text-[10px] font-semibold uppercase text-[#334155] font-semibold block mb-1">
                    Sort table order:
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSortField('date')}
                      className={`flex-1 rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                        sortField === 'date'
                          ? 'border-purple-300 bg-[#ede9fe] text-[#7c3aed] font-bold'
                          : 'border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]'
                      }`}
                    >
                      Date
                    </button>
                    <button
                      onClick={() => setSortField('amount')}
                      className={`flex-1 rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                        sortField === 'amount'
                          ? 'border-purple-300 bg-[#ede9fe] text-[#7c3aed] font-bold'
                          : 'border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]'
                      }`}
                    >
                      Amount
                    </button>
                    <button
                      onClick={() => setSortField('name')}
                      className={`flex-1 rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                        sortField === 'name'
                          ? 'border-purple-300 bg-[#ede9fe] text-[#7c3aed] font-bold'
                          : 'border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]'
                      }`}
                    >
                      Name
                    </button>
                  </div>
                </div>

                {/* Columns List with Eye Toggle */}
                <div className="border-t border-[#eef0f6] pt-2 space-y-1 max-h-60 overflow-y-auto">
                  <span className="text-[10px] font-semibold uppercase text-[#334155] font-semibold px-1 block mb-1">
                    Visible Columns (Click to Toggle):
                  </span>
                  {Object.entries(dynamicFilter.visibleColumns).map(([colKey, isVisible]) => (
                    <div
                      key={colKey}
                      onClick={() => handleToggleColumn(colKey as any)}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#f8fafc] cursor-pointer text-xs transition-colors"
                    >
                      <span className="text-[#475569] capitalize">
                        {colKey.replace(/([A-Z])/g, ' $1')}
                      </span>
                      {isVisible ? (
                        <span className="flex items-center gap-1 text-[#7c3aed] font-semibold text-[11px]">
                          <span>Shown</span>
                          <Eye className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[#94a3b8] text-[11px]">
                          <span>Hidden</span>
                          <EyeOff className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. SHOPIFY-STYLE UNIFIED SEARCH & CASCADING HOVER FILTER OMNIBAR */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 relative z-20">
        {/* Dynamic Filter Search Box */}
        <div className="relative flex-1" ref={filterContainerRef}>
          <div
            className="flex items-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-1.5 text-xs text-[#1e293b] transition-all focus-within:border-purple-300 focus-within:ring-2 focus-within:ring-purple-100 focus-within:bg-white"
          >
            <Search className="h-3.5 w-3.5 text-[#7c3aed] shrink-0" />

            {/* Left-side Add Filter Button (Smoothly slides in like water when clicked open) */}
            {isFilterMenuOpen && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setIsFilterMenuOpen(false);
                }}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold bg-[#7c3aed] text-white shadow-xs transition-all duration-300 animate-slide-in-left shrink-0"
              >
                <Filter className="h-3 w-3" />
                <span>+ Add Filter</span>
                <ChevronDown className="h-3 w-3 rotate-180 transition-transform duration-200" />
              </button>
            )}

            {/* Input Field */}
            <input
              type="text"
              placeholder="Search leads, phone, or hover parameters to query..."
              value={filterSearchQuery}
              onChange={e => {
                setFilterSearchQuery(e.target.value);
                setDynamicFilter(prev => ({ ...prev, searchQuery: e.target.value }));
              }}
              className="w-full bg-transparent text-xs text-[#1e293b] placeholder-[#475569] font-medium focus:outline-none py-1 transition-all duration-300 font-medium"
            />

            {filterSearchQuery && (
              <button
                type="button"
                onClick={() => {
                  setFilterSearchQuery('');
                  setDynamicFilter(prev => ({ ...prev, searchQuery: '' }));
                }}
                className="text-[#475569] hover:text-[#7c3aed] shrink-0 mr-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Right-side Add Filter Button (Default resting position when closed) */}
            {!isFilterMenuOpen && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setIsFilterMenuOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold bg-[#ede9fe] border border-purple-200 text-[#7c3aed] hover:bg-[#ddd6fe] transition-all duration-300 shrink-0 hover:scale-[1.02]"
              >
                <Filter className="h-3 w-3" />
                <span>+ Add Filter</span>
                <ChevronDown className="h-3 w-3 transition-transform duration-200" />
              </button>
            )}
          </div>

          {/* CASCADING 2-COLUMN HOVER FILTER POPOVER (Positioned further down so active chips & table remain visible) */}
          {isFilterMenuOpen && (
            <div
              className={`absolute right-0 top-full ${
                activeFilterChips.length > 0 ? 'mt-11' : 'mt-4'
              } w-[540px] max-w-[calc(100vw-24px)] rounded-2xl border border-[#eef0f6] bg-white shadow-2xl z-50 animate-popover overflow-hidden text-[#1e293b]`}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#f8fafc] border-b border-[#eef0f6]">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0f172a] flex items-center gap-1.5">
                  <Filter className="h-3 w-3 text-[#7c3aed]" />
                  <span>Choose Filter Parameters (Hover to reveal values)</span>
                </span>
                <button
                  onClick={() => setIsFilterMenuOpen(false)}
                  className="text-[#475569] hover:text-[#7c3aed]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* 2-Column Cascading Body */}
              <div className="flex divide-x divide-[#eef0f6] min-h-[300px]">
                {/* Column 1: Parameters List (Level 1) */}
                <div className="w-[210px] shrink-0 p-2 bg-[#f8fafc] space-y-0.5">
                  <span className="block px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#334155]">
                    Categories:
                  </span>
                  {filterParameters.map(param => {
                    const isHovered = hoveredParameterKey === param.key;
                    const ParamIcon = param.icon;

                    return (
                      <div
                        key={param.key}
                        onMouseEnter={() => setHoveredParameterKey(param.key)}
                        onClick={() => setHoveredParameterKey(param.key)}
                        className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-xs cursor-pointer transition-all ${
                          isHovered
                            ? 'bg-[#ede9fe] text-[#7c3aed] font-semibold shadow-xs'
                            : 'text-[#0f172a] font-bold hover:bg-purple-50 hover:text-[#7c3aed]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 truncate">
                          <ParamIcon className={`h-3.5 w-3.5 shrink-0 ${isHovered ? 'text-[#7c3aed]' : 'text-[#94a3b8]'}`} />
                          <span className="truncate">{param.label}</span>
                        </div>
                        <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${isHovered ? 'text-[#7c3aed] translate-x-0.5' : 'text-[#cbd5e1]'}`} />
                      </div>
                    );
                  })}
                </div>

                {/* Column 2: Options with Multi-Select Checkboxes (Level 2) */}
                <div className="flex-1 p-3 bg-white flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-[#eef0f6]">
                      <span className="text-xs font-bold text-[#1e293b]">
                        {activeParamObj.label} Values
                      </span>
                      <span className="text-[10px] text-[#475569] font-medium">
                        Select multiple options
                      </span>
                    </div>
                    <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-zinc-800/80">
                      <span className="text-xs font-bold text-white">
                        {activeParamObj.label} Values
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        Select multiple options
                      </span>
                    </div>

                    <div className="space-y-1 max-h-56 overflow-y-auto">
                      {activeParamObj.options.map(opt => {
                        const isChecked = (() => {
                          if (activeParamObj.key === 'paymentStatus') {
                            const list = dynamicFilter.paymentStatuses && dynamicFilter.paymentStatuses.length > 0
                              ? dynamicFilter.paymentStatuses
                              : dynamicFilter.paymentStatus !== 'ALL'
                              ? [dynamicFilter.paymentStatus]
                              : [];
                            return list.includes(opt.value);
                          }
                          if (activeParamObj.key === 'failureReason') {
                            return (dynamicFilter.failureReasons || []).includes(opt.value);
                          }
                          if (activeParamObj.key === 'landingPageSlug') {
                            const list = dynamicFilter.landingPageSlugs && dynamicFilter.landingPageSlugs.length > 0
                              ? dynamicFilter.landingPageSlugs
                              : dynamicFilter.landingPageSlug !== 'ALL'
                              ? [dynamicFilter.landingPageSlug]
                              : [];
                            return list.includes(opt.value);
                          }
                          if (activeParamObj.key === 'reportLanguage') {
                            const list = dynamicFilter.reportLanguages && dynamicFilter.reportLanguages.length > 0
                              ? dynamicFilter.reportLanguages
                              : dynamicFilter.reportLanguage && dynamicFilter.reportLanguage !== 'ALL'
                              ? [dynamicFilter.reportLanguage]
                              : [];
                            return list.includes(opt.value);
                          }
                          if (activeParamObj.key === 'metaCampaign') {
                            return dynamicFilter.metaCampaign === opt.value;
                          }
                          if (activeParamObj.key === 'metaAdSet') {
                            return dynamicFilter.metaAdSet === opt.value;
                          }
                          if (activeParamObj.key === 'utmSource') {
                            return dynamicFilter.utmSource === opt.value;
                          }
                          if (activeParamObj.key === 'utmMedium') {
                            return dynamicFilter.utmMedium === opt.value;
                          }
                          if (activeParamObj.key === 'product') {
                            return dynamicFilter.product === opt.value;
                          }
                          if (activeParamObj.key === 'paymentType') {
                            return dynamicFilter.paymentType === opt.value;
                          }
                          if (activeParamObj.key === 'videoCreativeId') {
                            const list = dynamicFilter.videoCreativeIds && dynamicFilter.videoCreativeIds.length > 0
                              ? dynamicFilter.videoCreativeIds
                              : dynamicFilter.videoCreativeId !== 'ALL'
                              ? [dynamicFilter.videoCreativeId]
                              : [];
                            return list.includes(opt.value);
                          }
                          if (activeParamObj.key === 'telephonyStatus') {
                            const list = dynamicFilter.telephonyStatuses && dynamicFilter.telephonyStatuses.length > 0
                              ? dynamicFilter.telephonyStatuses
                              : dynamicFilter.telephonyStatus !== 'ALL'
                              ? [dynamicFilter.telephonyStatus]
                              : [];
                            return list.includes(opt.value);
                          }
                          if (activeParamObj.key === 'company') {
                            return dynamicFilter.company === opt.value;
                          }
                          if (activeParamObj.key === 'category') {
                            return dynamicFilter.category === opt.value;
                          }
                          return false;
                        })();

                        return (
                          <div
                            key={opt.value}
                            onClick={() => {
                              if (activeParamObj.key === 'paymentStatus') {
                                setDynamicFilter(prev => {
                                  const currentList = prev.paymentStatuses && prev.paymentStatuses.length > 0
                                    ? [...prev.paymentStatuses]
                                    : prev.paymentStatus !== 'ALL'
                                    ? [prev.paymentStatus]
                                    : [];
                                  const nextList = currentList.includes(opt.value)
                                    ? currentList.filter(v => v !== opt.value)
                                    : [...currentList, opt.value];
                                  return {
                                    ...prev,
                                    paymentStatuses: nextList,
                                    paymentStatus: nextList.length === 1 ? (nextList[0] as any) : 'ALL'
                                  };
                                });
                              } else if (activeParamObj.key === 'failureReason') {
                                setDynamicFilter(prev => {
                                  const currentList = prev.failureReasons || [];
                                  const nextList = currentList.includes(opt.value)
                                    ? currentList.filter(v => v !== opt.value)
                                    : [...currentList, opt.value];
                                  return {
                                    ...prev,
                                    failureReasons: nextList
                                  };
                                });
                              } else if (activeParamObj.key === 'landingPageSlug') {
                                setDynamicFilter(prev => {
                                  const currentList = prev.landingPageSlugs && prev.landingPageSlugs.length > 0
                                    ? [...prev.landingPageSlugs]
                                    : prev.landingPageSlug !== 'ALL'
                                    ? [prev.landingPageSlug]
                                    : [];
                                  const nextList = currentList.includes(opt.value)
                                    ? currentList.filter(v => v !== opt.value)
                                    : [...currentList, opt.value];
                                  return {
                                    ...prev,
                                    landingPageSlugs: nextList,
                                    landingPageSlug: nextList.length === 1 ? nextList[0] : 'ALL'
                                  };
                                });
                              } else if (activeParamObj.key === 'reportLanguage') {
                                setDynamicFilter(prev => {
                                  const currentList = prev.reportLanguages && prev.reportLanguages.length > 0
                                    ? [...prev.reportLanguages]
                                    : prev.reportLanguage && prev.reportLanguage !== 'ALL'
                                    ? [prev.reportLanguage]
                                    : [];
                                  const nextList = currentList.includes(opt.value)
                                    ? currentList.filter(v => v !== opt.value)
                                    : [...currentList, opt.value];
                                  return {
                                    ...prev,
                                    reportLanguages: nextList,
                                    reportLanguage: nextList.length === 1 ? nextList[0] : 'ALL'
                                  };
                                });
                              } else if (activeParamObj.key === 'metaCampaign') {
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  metaCampaign: isChecked ? 'ALL' : opt.value
                                }));
                              } else if (activeParamObj.key === 'metaAdSet') {
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  metaAdSet: isChecked ? 'ALL' : opt.value
                                }));
                              } else if (activeParamObj.key === 'utmSource') {
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  utmSource: isChecked ? 'ALL' : opt.value
                                }));
                              } else if (activeParamObj.key === 'utmMedium') {
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  utmMedium: isChecked ? 'ALL' : opt.value
                                }));
                              } else if (activeParamObj.key === 'product') {
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  product: isChecked ? 'ALL' : opt.value
                                }));
                              } else if (activeParamObj.key === 'paymentType') {
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  paymentType: isChecked ? 'ALL' : opt.value
                                }));
                              } else if (activeParamObj.key === 'videoCreativeId') {
                                setDynamicFilter(prev => {
                                  const currentList = prev.videoCreativeIds && prev.videoCreativeIds.length > 0
                                    ? [...prev.videoCreativeIds]
                                    : prev.videoCreativeId !== 'ALL'
                                    ? [prev.videoCreativeId]
                                    : [];
                                  const nextList = currentList.includes(opt.value)
                                    ? currentList.filter(v => v !== opt.value)
                                    : [...currentList, opt.value];
                                  return {
                                    ...prev,
                                    videoCreativeIds: nextList,
                                    videoCreativeId: nextList.length === 1 ? nextList[0] : 'ALL'
                                  };
                                });
                              } else if (activeParamObj.key === 'telephonyStatus') {
                                setDynamicFilter(prev => {
                                  const currentList = prev.telephonyStatuses && prev.telephonyStatuses.length > 0
                                    ? [...prev.telephonyStatuses]
                                    : prev.telephonyStatus !== 'ALL'
                                    ? [prev.telephonyStatus]
                                    : [];
                                  const nextList = currentList.includes(opt.value)
                                    ? currentList.filter(v => v !== opt.value)
                                    : [...currentList, opt.value];
                                  return {
                                    ...prev,
                                    telephonyStatuses: nextList,
                                    telephonyStatus: nextList.length === 1 ? (nextList[0] as any) : 'ALL'
                                  };
                                });
                              } else if (activeParamObj.key === 'company') {
                                setSelectedCompany(isChecked ? 'ALL' : (opt.value as any));
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  company: isChecked ? 'ALL' : (opt.value as any)
                                }));
                              } else if (activeParamObj.key === 'category') {
                                setSelectedVertical(isChecked ? 'ALL' : (opt.value as any));
                                setDynamicFilter(prev => ({
                                  ...prev,
                                  category: isChecked ? 'ALL' : (opt.value as any)
                                }));
                              }
                            }}
                            className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-purple-50 border border-purple-200 text-[#7c3aed] font-semibold'
                                : 'text-[#334155] hover:bg-[#f8fafc] border border-transparent'
                            }`}
                          >
                            <span className="truncate pr-2 font-medium">{opt.label}</span>
                            <div
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                isChecked
                                  ? 'border-[#7c3aed] bg-[#7c3aed] text-white'
                                  : 'border-[#cbd5e1] bg-white'
                              }`}
                            >
                              {isChecked && <Check className="h-3 w-3" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Done Button */}
                  <div className="pt-2 border-t border-[#eef0f6] flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setIsFilterMenuOpen(false)}
                      className="rounded-xl bg-[#7c3aed] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#6d28d9] transition-colors shadow-xs"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Global Date Range Picker Integrated Inline */}
        <div className="shrink-0">
          <EnterpriseDateRangePicker />
        </div>
      </div>

      {/* 3. ACTIVE FILTER CHIPS ROW (Unlimited parameters rendered as removable pills) */}
      {activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#334155] mr-1">
            Active Parameters ({activeFilterChips.length}):
          </span>

          {activeFilterChips.map(chip => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-[#ede9fe] px-3 py-1 text-xs font-medium text-[#7c3aed] animate-in fade-in zoom-in-95"
            >
              <span className="text-purple-600/70">{chip.label}:</span>
              <span className="font-bold text-[#7c3aed]">{chip.valueLabel}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                className="rounded-full p-0.5 hover:bg-purple-200 text-[#7c3aed] transition-colors"
                title={`Remove ${chip.label} filter`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}

          <button
            type="button"
            onClick={handleClearAllFilters}
            className="text-[11px] text-[#0f172a] font-bold hover:text-[#7c3aed] underline ml-1 cursor-pointer transition-colors"
          >
            Clear all parameters
          </button>
        </div>
      )}
    </div>
  );
};
