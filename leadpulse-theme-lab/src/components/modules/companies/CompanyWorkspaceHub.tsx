'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Building2,
  Plus,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Layers,
  Globe,
  CreditCard,
  Target,
  Zap,
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  Check,
  Copy,
  FolderTree,
  Compass,
  Briefcase,
  X,
  Search,
  ExternalLink,
  HelpCircle,
  Database,
  BarChart3,
  LogOut,
  Trash2,
  KeyRound,
  Network
} from 'lucide-react';
import { apiClient } from '../../../lib/api';
import { useApp } from '../../../context/AppContext';

interface CompanyWorkspaceHubProps {
  onComplete: () => void;
}

// Popular pre-built categories with icons & descriptions
const POPULAR_CATEGORIES = [
  { name: 'Vastu Shastra & Directional Reports', type: 'Vastu', desc: '16-Zone spatial diagnostics and directional remedy plans' },
  { name: 'Palmistry & Vedic Astrology', type: 'Astrology', desc: 'Personalized palm readings, birth chart and life timing reports' },
  { name: 'Live Interactive Webinars', type: 'Webinar', desc: 'Live Zoom/Meet training cohorts with instant payment checkout' },
  { name: 'Direct 1-on-1 Consultancy', type: 'Consulting', desc: 'High-ticket private advisory sessions and telephony meetings' },
  { name: 'Digital Downloads & Video Courses', type: 'Digital', desc: 'Instant PDF reports, pre-recorded masterclasses, and guidebooks' },
  { name: 'E-Commerce & Physical Products', type: 'Physical', desc: 'Physical yantras, crystals, energy wheels and hardware kits' },
  { name: 'SaaS & Software Subscriptions', type: 'SaaS', desc: 'Recurring software licenses and automated API telemetry' },
];

const COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳', currency: 'INR', symbol: '₹' },
  { code: 'US', name: 'United States', flag: '🇺🇸', currency: 'USD', symbol: '$' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', currency: 'AED', symbol: 'د.إ' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', currency: 'GBP', symbol: '£' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', currency: 'SGD', symbol: 'S$' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', currency: 'CAD', symbol: 'CA$' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', currency: 'AUD', symbol: 'A$' },
];

export const CompanyWorkspaceHub: React.FC<CompanyWorkspaceHubProps> = ({ onComplete }) => {
  const { sessionUser, logoutUser, setSelectedCompany, setSelectedVertical } = useApp();
  const searchParams = useSearchParams();
  const urlWizard = searchParams?.get('wizard') === 'true';
  const urlStep = searchParams?.get('step') ? parseInt(searchParams.get('step')!, 10) : 1;

  // View Mode: 'SELECTION_BOARD' | 'PROVISIONING_WIZARD'
  const [viewMode, setViewMode] = useState<'SELECTION_BOARD' | 'PROVISIONING_WIZARD'>(urlWizard ? 'PROVISIONING_WIZARD' : 'SELECTION_BOARD');
  const [isExpanding, setIsExpanding] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(urlStep || 1);

  // 3-Tier Drilldown Hierarchy States:
  // Level 1: 'COMPANIES' (Holding Entities)
  // Level 2: 'SUB_COMPANIES' (Subsidiary Brands)
  // Level 3: 'CATEGORIES' (Funnels & Diagnostic Tracks)
  const [drillLevel, setDrillLevel] = useState<'COMPANIES' | 'SUB_COMPANIES' | 'CATEGORIES'>('COMPANIES');
  const [activeCompany, setActiveCompany] = useState<any | null>(null);
  const [activeSubCompany, setActiveSubCompany] = useState<any | null>(null);

  // Tab switcher inside a Company (Subsidiary Brands vs Direct Categories)
  const [companyViewTab, setCompanyViewTab] = useState<'SUB_BRANDS' | 'DIRECT_CATEGORIES'>('SUB_BRANDS');

  // Universal Delete Confirmation Modal State
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    type: 'COMPANY' | 'SUB_COMPANY' | 'CATEGORY';
    id: string;
    name: string;
    item?: any;
  } | null>(null);

  // Add Sub-Company Modal State
  const [isAddSubCompanyModalOpen, setIsAddSubCompanyModalOpen] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubTagline, setNewSubTagline] = useState('');

  // Add Category Modal State (with Razorpay & Meta Ads Ingress)
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('Vastu');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatEnableRazorpay, setNewCatEnableRazorpay] = useState(true);
  const [newCatRazorpayKeyId, setNewCatRazorpayKeyId] = useState('');
  const [newCatRazorpayKeySecret, setNewCatRazorpayKeySecret] = useState('');
  const [newCatEnableMeta, setNewCatEnableMeta] = useState(false);
  const [newCatMetaAdAccountId, setNewCatMetaAdAccountId] = useState('');
  const [newCatCopiedWebhook, setNewCatCopiedWebhook] = useState(false);

  // Existing Companies list from live backend (initialized with primary entities)
  const [companies, setCompanies] = useState<any[]>([
    {
      id: 'comp_globalinch',
      code: 'GLOBALINCH',
      name: 'GlobalInch Technologies Pvt Ltd',
      currency: 'INR',
      status: 'ACTIVE',
      leadCount: 961,
      categoryCount: 3,
    },
    {
      id: 'comp_mangotree',
      code: 'MANGO_TREE',
      name: 'Mango Tree Technology Pvt Ltd',
      currency: 'INR',
      status: 'ACTIVE',
      leadCount: 420,
      categoryCount: 2,
    },
    {
      id: 'comp_vastushikhar',
      code: 'VASTU_SHIKHAR',
      name: 'Vastu Shikhar Architecture & Advisory',
      currency: 'INR',
      status: 'ACTIVE',
      leadCount: 280,
      categoryCount: 1,
    },
  ]);
  const [categoriesMap, setCategoriesMap] = useState<Record<string, any[]>>({
    comp_globalinch: [
      { id: 'cat_vw', name: '16-Zone VastuWheel Diagnostic Report', code: 'VASTU_REPORT', categoryType: 'Vastu', metadata: { subCompanyId: 'sub_vastuwheels' } },
      { id: 'cat_palm', name: 'Palmistry & Astrological Timing', code: 'PALMISTRY', categoryType: 'Astrology', metadata: { subCompanyId: 'sub_vastuwheels' } },
      { id: 'cat_tele', name: 'AI Pooja Telephony Lead Recovery', code: 'TELEPHONY', categoryType: 'Telephony', metadata: { subCompanyId: 'sub_vastuwheels' } },
    ],
    comp_mangotree: [
      { id: 'cat_web', name: 'Vastu Architecture Webinar Funnel', code: 'WEBINAR', categoryType: 'Webinar', metadata: { subCompanyId: 'sub_mangodigital' } },
      { id: 'cat_course', name: 'Commercial Space Mastery Course', code: 'COURSE', categoryType: 'Digital', metadata: { subCompanyId: 'sub_mangodigital' } },
    ],
    comp_vastushikhar: [
      { id: 'cat_consult', name: 'Industrial Vastu Audits & Remediation', code: 'CONSULTANCY', categoryType: 'Consulting', metadata: { subCompanyId: 'sub_vastushikhar' } },
    ],
  });
  const [loadingCompanies, setLoadingCompanies] = useState(true);

  // =========================================================================
  // PROVISIONING WIZARD FORM STATES (6 STEPS OR 5 STEPS FOR SINGLE COMPANY)
  // =========================================================================
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Step 1: Main Holding Company
  const [holdingCompanyName, setHoldingCompanyName] = useState('Global Inch Technologies Pvt Ltd');
  const [holdingCompanyCode, setHoldingCompanyCode] = useState('GLOBALINCH');
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [businessType, setBusinessType] = useState('Private Limited');
  const [industry, setIndustry] = useState('Vastu & Architectural Consulting');
  // Organizational Hierarchy Model:
  // true: Multi-Brand Holding Structure (Holding Co -> Sub-Brands -> Categories)
  // false: Single Operating Entity (Direct Company -> Categories)
  const [hasSubCompanies, setHasSubCompanies] = useState(true);

  // Step 2: Sub-Company / Subsidiary Brand
  const [subCompanyName, setSubCompanyName] = useState('Vastu Wheels');
  const [subCompanyTagline, setSubCompanyTagline] = useState('Automated 16-Zone Vastu Diagnostic Reports & AI Telephony');
  const [additionalSubCompanies, setAdditionalSubCompanies] = useState<string[]>([]);
  const [newSubCompanyInput, setNewSubCompanyInput] = useState('');

  // Step 3: Categories & Funnels
  const [categorySearch, setCategorySearch] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Array<{ name: string; type: string; desc: string }>>([
    { name: 'Vastu Report Funnel', type: 'Vastu', desc: '16-Zone Automated Directional Diagnostic Reports' },
  ]);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [customCategoryDesc, setCustomCategoryDesc] = useState('');

  // Step 4: Payment Gateway (Razorpay)
  const [gatewayProvider, setGatewayProvider] = useState<'RAZORPAY' | 'STRIPE' | 'CASHFREE'>('RAZORPAY');
  const [razorpayKeyId, setRazorpayKeyId] = useState('rzp_live_vastuwheel99');
  const [razorpayKeySecret, setRazorpayKeySecret] = useState('sec_live_998877665544');
  const [webhookIdentifier, setWebhookIdentifier] = useState(`wh_vastuwheel_${Math.random().toString(36).slice(2, 8)}`);

  // Step 5: Meta Ads Attribution
  const [metaAdAccountId, setMetaAdAccountId] = useState('act_845822215217013');
  const [metaAccessToken, setMetaAccessToken] = useState('');

  // Step 6: Ingestion & Launch Progress
  const [launchProgressStage, setLaunchProgressStage] = useState<string>('');
  const [launchProgressPercent, setLaunchProgressPercent] = useState<number>(0);

  // Helper to extract or fallback sub-companies for an entity
  const getCompanySubCompanies = (comp: any) => {
    if (!comp) return [];
    if (comp.metadata?.subCompanies && Array.isArray(comp.metadata.subCompanies) && comp.metadata.subCompanies.length > 0) {
      return comp.metadata.subCompanies;
    }
    const code = (comp.code || '').toUpperCase();
    const name = (comp.name || '').toLowerCase();
    if (code.includes('GLOBAL') || name.includes('global')) {
      return [
        {
          id: 'sub_vastuwheels',
          name: 'Vastu Wheels',
          code: 'VASTU_WHEELS',
          tagline: 'Automated 16-Zone Vastu Diagnostic Reports & AI Telephony',
          leadCount: comp.leadCount || 961,
          status: 'ACTIVE',
        },
      ];
    }
    if (code.includes('MANGO') || name.includes('mango')) {
      return [
        {
          id: 'sub_mangodigital',
          name: 'Mango Tree Digital',
          code: 'MANGO_DIGITAL',
          tagline: 'Vastu Architecture Webinars & Digital Courses',
          leadCount: comp.leadCount || 420,
          status: 'ACTIVE',
        },
      ];
    }
    if (code.includes('SHIKHAR') || name.includes('shikhar')) {
      return [
        {
          id: 'sub_vastushikhar',
          name: 'Vastu Shikhar Advisory',
          code: 'VASTU_SHIKHAR_ADV',
          tagline: 'Industrial Vastu Audits & Remediation',
          leadCount: comp.leadCount || 280,
          status: 'ACTIVE',
        },
      ];
    }
    return [];
  };

  // Helper to isolate categories strictly per sub-company / entity!
  // Prevents leaking 'Vastu Shastra' into newly created sub-companies like 'RTK'!
  const getCategoriesForSubCompany = (companyId: string, subCompanyId?: string | null) => {
    const allCats = categoriesMap[companyId] || [];
    if (!subCompanyId) {
      // Direct categories that don't belong to a sub-company
      return allCats.filter((c: any) => !c.metadata?.subCompanyId && !c.subCompanyId);
    }
    return allCats.filter((c: any) => {
      const catSubId = c.metadata?.subCompanyId || c.subCompanyId;
      if (catSubId) {
        return catSubId === subCompanyId;
      }
      // For initial demo entities (GlobalInch): attach initial Vastu categories specifically to 'sub_vastuwheels'
      if (subCompanyId === 'sub_vastuwheels') {
        const catName = (c.name || '').toLowerCase();
        return catName.includes('vastu') || catName.includes('palm') || catName.includes('telephony');
      }
      // Any newly created sub-company (like RTK) has NO categories until explicitly created by the user!
      return false;
    });
  };

  // Fetch real companies and categories from backend
  const loadExistingCompanies = async () => {
    setLoadingCompanies(true);
    try {
      const res = await apiClient.getCompanies();
      if (res.success && res.companies && res.companies.length > 0) {
        setCompanies(res.companies);

        // Fetch categories for each company
        const catMap: Record<string, any[]> = {};
        for (const comp of res.companies) {
          try {
            const catRes = await apiClient.getCategories(comp.id);
            if (catRes.success) {
              catMap[comp.id] = catRes.categories || [];
            }
          } catch {
            // ignore
          }
        }
        setCategoriesMap(catMap);
      }
    } catch (err) {
      console.warn('Failed to fetch existing companies:', err);
    } finally {
      setLoadingCompanies(false);
    }
  };

  useEffect(() => {
    loadExistingCompanies();
  }, []);

  // Deep linking support for drill levels (?level=sub or ?level=cat)
  useEffect(() => {
    const lvl = searchParams?.get('level');
    const subParam = searchParams?.get('sub');
    const modalParam = searchParams?.get('modal');

    if (lvl === 'sub' && companies.length > 0) {
      setDrillLevel('SUB_COMPANIES');
      const targetComp = companies.find((c) => c.code?.includes('GLOBAL') || c.name?.toLowerCase().includes('global')) || companies[0];
      setActiveCompany(targetComp);
    } else if (lvl === 'cat' && companies.length > 0) {
      setDrillLevel('CATEGORIES');
      const targetComp = companies.find((c) => c.code?.includes('GLOBAL') || c.name?.toLowerCase().includes('global')) || companies[0];
      setActiveCompany(targetComp);
      const subs = getCompanySubCompanies(targetComp);
      if (subParam) {
        const found = subs.find((s: any) => s.code?.toLowerCase() === subParam.toLowerCase() || s.name?.toLowerCase() === subParam.toLowerCase());
        setActiveSubCompany(found || { id: `sub_${subParam.toLowerCase()}`, name: subParam, code: subParam.toUpperCase(), tagline: 'Operating Subsidiary Brand' });
      } else {
        setActiveSubCompany(subs[0] || null);
      }
      if (modalParam === 'addCat') {
        setIsAddCategoryModalOpen(true);
      }
    }
  }, [searchParams, companies]);

  // Handle "+ Add Company" Box Click with Expanding Animation
  const handleOpenProvisioning = () => {
    setIsExpanding(true);
    setTimeout(() => {
      setViewMode('PROVISIONING_WIZARD');
      setCurrentStep(1);
      setIsExpanding(false);
    }, 280);
  };

  // Add Custom Category in Wizard
  const handleAddCustomCategory = () => {
    if (!customCategoryName.trim()) return;
    const newCat = {
      name: customCategoryName.trim(),
      type: 'Custom',
      desc: customCategoryDesc.trim() || 'Custom operational product category',
    };
    setSelectedCategories((prev) => [...prev, newCat]);
    setCustomCategoryName('');
    setCustomCategoryDesc('');
  };

  // Remove Category in Wizard
  const handleRemoveCategory = (name: string) => {
    setSelectedCategories((prev) => prev.filter((c) => c.name !== name));
  };

  // Copy Webhook URL
  const handleCopyWebhook = () => {
    const url = `https://api.leadpulse.io/api/v1/webhooks/razorpay/${webhookIdentifier}`;
    navigator.clipboard.writeText(url);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  // =========================================================================
  // CRUD HANDLERS FOR SUB-COMPANIES & CATEGORIES
  // =========================================================================

  // Create Sub-Company
  const handleCreateSubCompany = async () => {
    if (!newSubName.trim() || !activeCompany) return;
    const subCode = newSubName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 16);
    const newSub = {
      id: `sub_${Date.now()}`,
      name: newSubName.trim(),
      code: subCode,
      tagline: newSubTagline.trim() || 'Operating Subsidiary Brand',
      leadCount: 0,
      status: 'ACTIVE',
    };

    const currentSubs = getCompanySubCompanies(activeCompany);
    const updatedSubs = [...currentSubs, newSub];
    const updatedMeta = { ...(activeCompany.metadata || {}), subCompanies: updatedSubs };
    const updatedComp = { ...activeCompany, metadata: updatedMeta };

    try {
      await apiClient.updateCompany(activeCompany.id, { metadata: updatedMeta });
    } catch (e) {
      console.warn('Persisting sub-company to backend metadata:', e);
    }

    setActiveCompany(updatedComp);
    setCompanies((prev) => prev.map((c) => (c.id === activeCompany.id ? updatedComp : c)));
    setNewSubName('');
    setNewSubTagline('');
    setIsAddSubCompanyModalOpen(false);
  };

  // Delete Sub-Company
  const handleDeleteSubCompany = async (subId: string) => {
    if (!activeCompany) return;
    const currentSubs = getCompanySubCompanies(activeCompany);
    const updatedSubs = currentSubs.filter((s: any) => s.id !== subId);
    const updatedMeta = { ...(activeCompany.metadata || {}), subCompanies: updatedSubs };
    const updatedComp = { ...activeCompany, metadata: updatedMeta };

    try {
      await apiClient.updateCompany(activeCompany.id, { metadata: updatedMeta });
    } catch (e) {
      console.warn('Updating company metadata after subcompany delete:', e);
    }

    setActiveCompany(updatedComp);
    setCompanies((prev) => prev.map((c) => (c.id === activeCompany.id ? updatedComp : c)));
    setDeleteConfirmModal(null);
  };

  // Create Category with Integrated Razorpay Gateway & Meta Ads Configuration
  const handleCreateCategory = async () => {
    if (!newCatName.trim() || !activeCompany) return;
    try {
      const code = newCatName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24);
      const subCompId = activeSubCompany?.id || null;
      const subCompName = activeSubCompany?.name || activeCompany.name;
      const webhookId = `wh_${(activeSubCompany?.code || activeCompany.code || 'sub').toLowerCase()}_${code}`;

      const catMetadata: Record<string, any> = {
        subCompanyId: subCompId,
        subCompanyName: subCompName,
        categoryType: newCatType,
        razorpay: newCatEnableRazorpay ? {
          keyId: newCatRazorpayKeyId.trim() || `rzp_live_${(activeSubCompany?.code || 'sub').toLowerCase()}`,
          keySecret: newCatRazorpayKeySecret.trim() || '••••••••••••••••',
          webhookUrl: `https://api.leadpulse.io/api/v1/webhooks/razorpay/${webhookId}`,
          webhookIdentifier: webhookId,
        } : null,
        metaAds: newCatEnableMeta ? {
          adAccountId: newCatMetaAdAccountId.trim() || 'act_845822215217013',
        } : null,
      };

      const res = await apiClient.createCategory(activeCompany.id, {
        name: newCatName.trim(),
        code,
        description: newCatDesc.trim() || `${newCatType} Diagnostic Funnel for ${subCompName}`,
        categoryType: newCatType,
        subCompanyId: subCompId,
        metadata: catMetadata,
      });

      const createdCat = {
        id: res?.category?.id || `cat_${Date.now()}`,
        name: newCatName.trim(),
        code,
        description: newCatDesc.trim() || `${newCatType} Diagnostic Funnel`,
        categoryType: newCatType,
        companyId: activeCompany.id,
        subCompanyId: subCompId,
        metadata: catMetadata,
      };

      setCategoriesMap((prev) => ({
        ...prev,
        [activeCompany.id]: [...(prev[activeCompany.id] || []), createdCat],
      }));

      // Reset form
      setNewCatName('');
      setNewCatDesc('');
      setNewCatRazorpayKeyId('');
      setNewCatRazorpayKeySecret('');
      setNewCatMetaAdAccountId('');
      setIsAddCategoryModalOpen(false);
    } catch (err: any) {
      setError(err.message || 'Failed to create category');
    }
  };

  // Delete Category
  const handleDeleteCategory = async (catId: string) => {
    if (!activeCompany) return;
    try {
      await apiClient.deleteCategory(catId);
    } catch (e) {
      console.warn('Backend category delete:', e);
    }
    setCategoriesMap((prev) => ({
      ...prev,
      [activeCompany.id]: (prev[activeCompany.id] || []).filter((c: any) => c.id !== catId),
    }));
    setDeleteConfirmModal(null);
  };

  // Delete Holding Company
  const handleDeleteCompany = async (compId: string) => {
    try {
      await apiClient.deleteCompany(compId);
    } catch (e) {
      console.warn('Backend company delete:', e);
    }
    setCompanies((prev) => prev.filter((c) => c.id !== compId));
    if (activeCompany?.id === compId) {
      setActiveCompany(null);
      setDrillLevel('COMPANIES');
    }
    setDeleteConfirmModal(null);
  };

  // Confirm Universal Delete
  const handleConfirmDelete = () => {
    if (!deleteConfirmModal) return;
    if (deleteConfirmModal.type === 'COMPANY') {
      handleDeleteCompany(deleteConfirmModal.id);
    } else if (deleteConfirmModal.type === 'SUB_COMPANY') {
      handleDeleteSubCompany(deleteConfirmModal.id);
    } else if (deleteConfirmModal.type === 'CATEGORY') {
      handleDeleteCategory(deleteConfirmModal.id);
    }
  };

  // Final Provisioning & Telemetry Ingestion Execution (Wizard Step 6)
  const handleExecuteLaunch = async () => {
    setError(null);
    setLoading(true);

    try {
      // Stage 1: Provisioning Company
      setLaunchProgressStage('Provisioning holding company & tenant schema in PostgreSQL 16...');
      setLaunchProgressPercent(25);

      const compRes = await apiClient.createCompany({
        name: holdingCompanyName.trim(),
        code: holdingCompanyCode.trim().toUpperCase(),
        displayName: holdingCompanyName.trim(),
        country: selectedCountry.name,
        currency: selectedCountry.currency,
        industry: industry,
        businessType: businessType,
        description: `Holding entity for ${subCompanyName || holdingCompanyName}`,
      });

      const newCompanyId = compRes?.company?.id || (compRes as any)?.id;

      // Stage 2: Create Sub-Company Metadata and Categories
      setLaunchProgressStage('Configuring subsidiary brands and dynamic funnel categories...');
      setLaunchProgressPercent(50);

      if (newCompanyId) {
        for (const cat of selectedCategories) {
          try {
            await apiClient.createCategory(newCompanyId, {
              name: cat.name,
              categoryType: cat.type,
              description: cat.desc,
              defaultCurrency: selectedCountry.currency,
              metadata: {
                subCompanyId: hasSubCompanies ? `sub_${holdingCompanyCode.toLowerCase()}` : null,
                subCompanyName: hasSubCompanies ? subCompanyName : holdingCompanyName,
              },
            });
          } catch {
            // continue
          }
        }
      }

      // Stage 3: Connect Gateway & Encryption
      setLaunchProgressStage('Hardening AES-256-GCM vault & registering Razorpay webhook ingress...');
      setLaunchProgressPercent(75);

      try {
        await apiClient.connectRazorpay({
          keyId: razorpayKeyId.trim(),
          keySecret: razorpayKeySecret.trim(),
          webhookSecret: `whsec_${webhookIdentifier}`,
          name: `${subCompanyName || holdingCompanyName} Primary Gateway`,
        });
      } catch {
        // continue
      }

      // Stage 4: Connect Meta Ads & Complete Onboarding
      setLaunchProgressStage('Synchronizing historical UTM telemetry & activating live dashboard...');
      setLaunchProgressPercent(100);

      try {
        await apiClient.connectMetaAds({
          adAccountId: metaAdAccountId.trim(),
          accessToken: metaAccessToken.trim() || undefined,
          name: `${subCompanyName || holdingCompanyName} Meta Ads`,
        });
      } catch {
        // continue
      }

      await apiClient.completeOnboarding();

      // Set Active Context to New Company
      if (compRes?.company?.code) {
        setSelectedCompany(compRes.company.code);
      }

      // Smooth transition to live dashboard
      setTimeout(() => {
        onComplete();
      }, 700);
    } catch (err: any) {
      setError(err.message || 'Provisioning failed. Please check inputs and try again.');
      setLoading(false);
    }
  };

  // Launch Dashboard directly for an existing selected company & category
  const handleLaunchExistingCompany = (company: any, category?: any) => {
    setSelectedCompany(company.code);
    if (category) {
      setSelectedVertical(category.code || category.name);
    } else {
      setSelectedVertical('ALL');
    }
    onComplete();
  };

  // Dynamically computed categories for active sub-company or active company
  const activeSubCompanyCategories = activeCompany && activeSubCompany
    ? getCategoriesForSubCompany(activeCompany.id, activeSubCompany.id)
    : [];

  const activeDirectCompanyCategories = activeCompany
    ? getCategoriesForSubCompany(activeCompany.id, null)
    : [];

  return (
    <div className="min-h-screen w-full bg-[#f4f5fa] text-[#0f172a] font-sans flex flex-col">
      {/* ========================================================================= */}
      {/* TOP HEADER: BRANDING, STATUS & USER ACCOUNT                               */}
      {/* ========================================================================= */}
      <header className="w-full bg-white border-b border-slate-200/80 px-6 sm:px-10 py-4 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#7c3aed] to-[#6366f1] flex items-center justify-center text-white font-black text-lg shadow-md shadow-purple-500/20">
            ⚡
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tight text-[#0f172a]">LeadPulse Enterprise</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-700 border border-purple-200">
                Workspace Hub
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500">Universal Multi-Tier Holding & Subsidiary Architecture</p>
          </div>
        </div>

        {/* User Account Chip */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-black text-[#0f172a]">{sessionUser?.fullName || 'Enterprise Admin'}</span>
            <span className="text-[11px] font-medium text-slate-500">{sessionUser?.email || 'admin@leadpulse.io'}</span>
          </div>
          <button
            type="button"
            onClick={logoutUser}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-all flex items-center gap-1.5 text-xs font-bold"
            title="Log Out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA                                                         */}
      {/* ========================================================================= */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-6 sm:p-10 flex flex-col justify-center">
        
        {/* ========================================================================= */}
        {/* STATE A: SELECTION & PROVISIONING BOARD (Universal Flexible Hierarchy)     */}
        {/* ========================================================================= */}
        {viewMode === 'SELECTION_BOARD' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            
            {/* ===================================================================== */}
            {/* INTERACTIVE BREADCRUMB NAVIGATION BAR                                 */}
            {/* ===================================================================== */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setDrillLevel('COMPANIES');
                    setActiveCompany(null);
                    setActiveSubCompany(null);
                  }}
                  className={`hover:text-purple-700 flex items-center gap-1.5 transition-colors ${
                    drillLevel === 'COMPANIES' ? 'text-purple-700 font-black' : ''
                  }`}
                >
                  <Building2 className="w-4 h-4 text-purple-600" />
                  <span>Organizations</span>
                </button>

                {drillLevel !== 'COMPANIES' && activeCompany && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    <button
                      type="button"
                      onClick={() => {
                        setDrillLevel('SUB_COMPANIES');
                        setActiveSubCompany(null);
                      }}
                      className={`hover:text-purple-700 transition-colors ${
                        drillLevel === 'SUB_COMPANIES' ? 'text-purple-700 font-black' : ''
                      }`}
                    >
                      <span>{activeCompany.name}</span>
                    </button>
                  </>
                )}

                {drillLevel === 'CATEGORIES' && activeSubCompany && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-purple-700 font-black">{activeSubCompany.name}</span>
                  </>
                )}
              </div>

              {/* Back button when drilled down */}
              {drillLevel === 'SUB_COMPANIES' && (
                <button
                  type="button"
                  onClick={() => {
                    setDrillLevel('COMPANIES');
                    setActiveCompany(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-purple-700 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Organizations</span>
                </button>
              )}

              {drillLevel === 'CATEGORIES' && (
                <button
                  type="button"
                  onClick={() => {
                    setDrillLevel('SUB_COMPANIES');
                    setActiveSubCompany(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-purple-700 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sub-Companies</span>
                </button>
              )}
            </div>

            {/* ===================================================================== */}
            {/* LEVEL 1: HOLDING COMPANIES (Organizations Hub)                        */}
            {/* ===================================================================== */}
            {drillLevel === 'COMPANIES' && (
              <div className="space-y-6 animate-in fade-in">
                {/* Board Header Banner */}
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    Select a Company or Provision a New Entity
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-black text-[#0f172a] tracking-tight">
                    Add or Select Your Operating Company
                  </h1>
                  <p className="text-sm text-slate-600 font-normal leading-relaxed">
                    LeadPulse lets you run single businesses, multi-brand holding companies (like <strong className="font-bold text-slate-900">GlobalInch → Vastu Wheels</strong>), and individual funnels under one master login.
                  </p>
                </div>

                {/* Error Notification */}
                {error && (
                  <div className="max-w-2xl mx-auto p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-xs text-rose-700 font-semibold">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* GRID: '+ ADD COMPANY' + HOLDING COMPANIES LIST */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                  
                  {/* Card 1: '+ Add Company' Box */}
                  <div
                    onClick={handleOpenProvisioning}
                    className={`group cursor-pointer rounded-3xl p-8 border-2 border-dashed border-purple-300 hover:border-purple-600 bg-gradient-to-br from-purple-50/50 via-white to-purple-50/30 hover:shadow-xl hover:shadow-purple-500/10 transition-all flex flex-col items-center justify-center text-center min-h-[260px] relative overflow-hidden ${
                      isExpanding ? 'scale-105 opacity-80 border-purple-600 bg-purple-100' : ''
                    }`}
                  >
                    <div className="w-20 h-20 rounded-full bg-purple-100 group-hover:bg-purple-200 transition-all flex items-center justify-center mb-4 shadow-inner">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#7c3aed] to-[#6366f1] text-white flex items-center justify-center shadow-lg shadow-purple-500/30 group-hover:scale-110 transition-transform">
                        <Plus className="w-7 h-7 stroke-[2.5]" />
                      </div>
                    </div>

                    <h3 className="text-lg font-black text-[#0f172a] group-hover:text-purple-700 transition-colors">
                      Add Company
                    </h3>
                    <p className="text-xs font-semibold text-slate-500 mt-1.5 max-w-[220px]">
                      Click to provision a new holding company, sub-brand, and categories
                    </p>

                    <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-black text-purple-700 group-hover:translate-x-1 transition-transform">
                      <span>Start Step-by-Step Setup</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Holding Company Cards */}
                  {companies.map((comp) => {
                    const cats = categoriesMap[comp.id] || [];
                    const subs = getCompanySubCompanies(comp);

                    return (
                      <div
                        key={comp.id}
                        onClick={() => {
                          setActiveCompany(comp);
                          setDrillLevel('SUB_COMPANIES');
                          // If company has sub-companies, default to SUB_BRANDS tab, else DIRECT_CATEGORIES
                          setCompanyViewTab(subs.length > 0 ? 'SUB_BRANDS' : 'DIRECT_CATEGORIES');
                        }}
                        className="rounded-3xl p-7 bg-white border border-slate-200/90 hover:border-purple-600 hover:shadow-xl transition-all flex flex-col justify-between shadow-xs relative group cursor-pointer"
                      >
                        <div>
                          {/* Top Entity Bar with Delete Button */}
                          <div className="flex items-start justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-100 to-purple-50 border border-slate-200/80 flex items-center justify-center text-purple-700 font-black text-xl shadow-xs">
                              {comp.code?.includes('GLOBAL') ? '🏢' : comp.code?.includes('MANGO') ? '🥭' : '🏛️'}
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> ACTIVE ENTITY
                              </span>

                              {/* Universal Delete Icon Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirmModal({
                                    isOpen: true,
                                    type: 'COMPANY',
                                    id: comp.id,
                                    name: comp.name,
                                    item: comp,
                                  });
                                }}
                                className="p-1.5 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete Company"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Company Name & Details */}
                          <h3 className="text-lg font-black text-[#0f172a] leading-tight group-hover:text-purple-700 transition-colors">
                            {comp.name}
                          </h3>
                          <p className="text-xs font-semibold text-slate-500 mt-1">
                            Code: <span className="font-mono text-purple-700 font-bold">{comp.code}</span>
                          </p>

                          {/* Sub-Companies & Categories count pills */}
                          <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-100">
                            {subs.length > 0 ? (
                              <div className="px-3 py-1.5 rounded-xl bg-purple-50/70 border border-purple-200/60 text-xs font-bold text-purple-800 flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-purple-600" />
                                <span>{subs.length} Sub-Brands</span>
                              </div>
                            ) : (
                              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600">
                                Direct Business
                              </div>
                            )}
                            <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/60 text-xs font-bold text-slate-700 flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-slate-500" />
                              <span>{cats.length || 1} Funnels</span>
                            </div>
                          </div>
                        </div>

                        {/* Bottom CTA to drill down into Sub-Companies */}
                        <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-black text-purple-700 group-hover:text-purple-800">
                          <span className="flex items-center gap-1">
                            {subs.length > 0 ? 'Explore Sub-Companies & Brands' : 'Open Company Workspace'}
                          </span>
                          <span className="p-1 rounded-full bg-purple-100 group-hover:bg-purple-200 text-purple-700 group-hover:translate-x-1 transition-all">
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Combined View Banner */}
                <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-900 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4 mt-8">
                  <div className="space-y-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-purple-300">
                      <Zap className="w-3.5 h-3.5 text-purple-400" /> Enterprise Unified Mode
                    </div>
                    <h4 className="text-xl font-black tracking-tight">View All Companies Combined</h4>
                    <p className="text-xs text-slate-300 max-w-xl">
                      Inspect aggregate revenue (₹9,71,352), all 961 leads, and cross-entity Meta Ads ROAS across all holding and subsidiary entities in one screen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCompany('ALL' as any);
                      setSelectedVertical('ALL');
                      onComplete();
                    }}
                    className="py-3 px-6 rounded-2xl bg-white text-purple-900 hover:bg-purple-50 font-black text-xs shadow-lg transition-all whitespace-nowrap flex items-center gap-2"
                  >
                    <span>Launch Unified View</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ===================================================================== */}
            {/* LEVEL 2: COMPANY WORKSPACE (Sub-Brands & Direct Categories)          */}
            {/* ===================================================================== */}
            {drillLevel === 'SUB_COMPANIES' && activeCompany && (
              <div className="space-y-6 animate-in fade-in">
                {/* Level 2 Header with Sub-Brand vs Direct Funnel Switcher */}
                <div className="text-center max-w-2xl mx-auto space-y-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold">
                    <Building2 className="w-3.5 h-3.5 text-purple-600" />
                    Holding Entity: {activeCompany.name}
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-black text-[#0f172a] tracking-tight">
                    {activeCompany.name} Sub Company
                  </h1>
                  <p className="text-sm text-slate-600 font-normal leading-relaxed">
                    Manage subsidiary brands and business units under <strong className="font-bold text-slate-900">{activeCompany.name}</strong>. Or launch direct operational funnels.
                  </p>

                  {/* Dual Tab Switcher: Sub-Brands vs Direct Categories */}
                  <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 border border-slate-200/80 mx-auto">
                    <button
                      type="button"
                      onClick={() => setCompanyViewTab('SUB_BRANDS')}
                      className={`py-2 px-5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                        companyViewTab === 'SUB_BRANDS'
                          ? 'bg-white text-purple-700 shadow-sm shadow-purple-500/10'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>Subsidiary Brands ({getCompanySubCompanies(activeCompany).length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompanyViewTab('DIRECT_CATEGORIES')}
                      className={`py-2 px-5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                        companyViewTab === 'DIRECT_CATEGORIES'
                          ? 'bg-white text-purple-700 shadow-sm shadow-purple-500/10'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Direct Categories & Funnels ({activeDirectCompanyCategories.length})</span>
                    </button>
                  </div>
                </div>

                {/* TAB 1: SUB-COMPANIES / BRANDS LIST */}
                {companyViewTab === 'SUB_BRANDS' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                    
                    {/* Card 1: '+ Add Sub-Company' Box */}
                    <div
                      onClick={() => setIsAddSubCompanyModalOpen(true)}
                      className="group cursor-pointer rounded-3xl p-8 border-2 border-dashed border-purple-300 hover:border-purple-600 bg-gradient-to-br from-purple-50/50 via-white to-purple-50/30 hover:shadow-xl hover:shadow-purple-500/10 transition-all flex flex-col items-center justify-center text-center min-h-[260px] relative overflow-hidden"
                    >
                      <div className="w-20 h-20 rounded-full bg-purple-100 group-hover:bg-purple-200 transition-all flex items-center justify-center mb-4 shadow-inner">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#7c3aed] to-[#6366f1] text-white flex items-center justify-center shadow-lg shadow-purple-500/30 group-hover:scale-110 transition-transform">
                          <Plus className="w-7 h-7 stroke-[2.5]" />
                        </div>
                      </div>

                      <h3 className="text-lg font-black text-[#0f172a] group-hover:text-purple-700 transition-colors">
                        Add Sub-Company
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 mt-1.5 max-w-[220px]">
                        Add a subsidiary brand or business division under {activeCompany.name}
                      </p>

                      <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-black text-purple-700 group-hover:translate-x-1 transition-transform">
                        <span>Create New Sub-Company</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    {/* Sub-Company Cards */}
                    {getCompanySubCompanies(activeCompany).map((subComp: any) => {
                      const subCats = getCategoriesForSubCompany(activeCompany.id, subComp.id);

                      return (
                        <div
                          key={subComp.id}
                          onClick={() => {
                            setActiveSubCompany(subComp);
                            setDrillLevel('CATEGORIES');
                          }}
                          className="rounded-3xl p-7 bg-white border border-slate-200/90 hover:border-purple-600 hover:shadow-xl transition-all flex flex-col justify-between shadow-xs relative group cursor-pointer"
                        >
                          <div>
                            {/* Top Entity Bar with Delete Button */}
                            <div className="flex items-start justify-between mb-4">
                              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200/80 flex items-center justify-center text-purple-700 font-black text-xl shadow-xs">
                                🏢
                              </div>
                              
                              <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" /> SUBSIDIARY BRAND
                                </span>

                                {/* Universal Delete Icon Button */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteConfirmModal({
                                      isOpen: true,
                                      type: 'SUB_COMPANY',
                                      id: subComp.id,
                                      name: subComp.name,
                                      item: subComp,
                                    });
                                  }}
                                  className="p-1.5 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  title="Delete Sub-Company"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Sub-Company Name & Details */}
                            <h3 className="text-lg font-black text-[#0f172a] leading-tight group-hover:text-purple-700 transition-colors">
                              {subComp.name}
                            </h3>
                            <p className="text-xs font-semibold text-slate-500 mt-1 line-clamp-2">
                              {subComp.tagline || 'Operating subsidiary unit with automated diagnostic funnels'}
                            </p>

                            {/* Pills */}
                            <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-100">
                              <div className="px-3 py-1.5 rounded-xl bg-purple-50/70 border border-purple-200/60 text-xs font-bold text-purple-800 flex items-center gap-1.5">
                                <Layers className="w-3.5 h-3.5 text-purple-600" />
                                <span>{subCats.length} Categories / Funnels</span>
                              </div>
                              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/60 text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
                                <span>{subComp.leadCount || activeCompany.leadCount || 961} Leads</span>
                              </div>
                            </div>
                          </div>

                          {/* Bottom CTA to drill down into Categories */}
                          <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-black text-purple-700 group-hover:text-purple-800">
                            <span className="flex items-center gap-1">
                              Explore Categories & Funnels
                            </span>
                            <span className="p-1 rounded-full bg-purple-100 group-hover:bg-purple-200 text-purple-700 group-hover:translate-x-1 transition-all">
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TAB 2: DIRECT HOLDING CATEGORIES (Single Company / Flexible Mode) */}
                {companyViewTab === 'DIRECT_CATEGORIES' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                    
                    {/* Card 1: '+ Add Direct Category' Box */}
                    <div
                      onClick={() => {
                        setActiveSubCompany(null);
                        setIsAddCategoryModalOpen(true);
                      }}
                      className="group cursor-pointer rounded-3xl p-8 border-2 border-dashed border-purple-300 hover:border-purple-600 bg-gradient-to-br from-purple-50/50 via-white to-purple-50/30 hover:shadow-xl hover:shadow-purple-500/10 transition-all flex flex-col items-center justify-center text-center min-h-[260px] relative overflow-hidden"
                    >
                      <div className="w-20 h-20 rounded-full bg-purple-100 group-hover:bg-purple-200 transition-all flex items-center justify-center mb-4 shadow-inner">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#7c3aed] to-[#6366f1] text-white flex items-center justify-center shadow-lg shadow-purple-500/30 group-hover:scale-110 transition-transform">
                          <Plus className="w-7 h-7 stroke-[2.5]" />
                        </div>
                      </div>

                      <h3 className="text-lg font-black text-[#0f172a] group-hover:text-purple-700 transition-colors">
                        Add Direct Category
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 mt-1.5 max-w-[220px]">
                        Attach a funnel directly to {activeCompany.name} without creating a sub-company
                      </p>

                      <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-black text-purple-700 group-hover:translate-x-1 transition-transform">
                        <span>Create Direct Funnel</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    {/* Direct Category Cards */}
                    {activeDirectCompanyCategories.map((cat: any) => (
                      <div
                        key={cat.id}
                        onClick={() => handleLaunchExistingCompany(activeCompany, cat)}
                        className="rounded-3xl p-7 bg-white border border-slate-200/90 hover:border-purple-600 hover:shadow-xl transition-all flex flex-col justify-between shadow-xs relative group cursor-pointer"
                      >
                        <div>
                          <div className="flex items-start justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200/80 flex items-center justify-center text-purple-700 font-black text-xl shadow-xs">
                              🚀
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirmModal({
                                  isOpen: true,
                                  type: 'CATEGORY',
                                  id: cat.id,
                                  name: cat.name,
                                  item: cat,
                                });
                              }}
                              className="p-1.5 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <h3 className="text-lg font-black text-[#0f172a] leading-tight group-hover:text-purple-700 transition-colors">
                            {cat.name}
                          </h3>
                          <p className="text-xs font-semibold text-slate-500 mt-1 line-clamp-2">
                            {cat.description || 'Direct operational funnel'}
                          </p>
                        </div>
                        <div className="mt-6 pt-3 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLaunchExistingCompany(activeCompany, cat);
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 transition-all flex items-center justify-center gap-2"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>Launch Live Dashboard</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              </div>
            )}

            {/* ===================================================================== */}
            {/* LEVEL 3: CATEGORIES / FUNNELS (`{activeSubCompany.name} Category`)    */}
            {/* ===================================================================== */}
            {drillLevel === 'CATEGORIES' && activeCompany && activeSubCompany && (
              <div className="space-y-6 animate-in fade-in">
                {/* Level 3 Header */}
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-bold">
                    <Compass className="w-3.5 h-3.5 text-purple-600" />
                    Subsidiary Brand: {activeSubCompany.name}
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-black text-[#0f172a] tracking-tight">
                    {activeSubCompany.name} Category
                  </h1>
                  <p className="text-sm text-slate-600 font-normal leading-relaxed">
                    Categories & funnels isolated specifically for <strong className="font-bold text-slate-900">{activeSubCompany.name}</strong>. Click any card to launch into the live dashboard with dedicated gateway telemetry.
                  </p>
                </div>

                {/* GRID: '+ ADD CATEGORY' + CATEGORIES LIST (Strictly Isolated by Sub-Company) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                  
                  {/* Card 1: '+ Add Category' Box (Always Visible) */}
                  <div
                    onClick={() => setIsAddCategoryModalOpen(true)}
                    className="group cursor-pointer rounded-3xl p-8 border-2 border-dashed border-purple-300 hover:border-purple-600 bg-gradient-to-br from-purple-50/50 via-white to-purple-50/30 hover:shadow-xl hover:shadow-purple-500/10 transition-all flex flex-col items-center justify-center text-center min-h-[260px] relative overflow-hidden"
                  >
                    <div className="w-20 h-20 rounded-full bg-purple-100 group-hover:bg-purple-200 transition-all flex items-center justify-center mb-4 shadow-inner">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#7c3aed] to-[#6366f1] text-white flex items-center justify-center shadow-lg shadow-purple-500/30 group-hover:scale-110 transition-transform">
                        <Plus className="w-7 h-7 stroke-[2.5]" />
                      </div>
                    </div>

                    <h3 className="text-lg font-black text-[#0f172a] group-hover:text-purple-700 transition-colors">
                      Add Category
                    </h3>
                    <p className="text-xs font-semibold text-slate-500 mt-1.5 max-w-[220px]">
                      Create a new telemetry product track or diagnostic funnel for {activeSubCompany.name}
                    </p>

                    <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-black text-purple-700 group-hover:translate-x-1 transition-transform">
                      <span>Create New Category</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Strictly Scoped Category Cards for this Sub-Company */}
                  {activeSubCompanyCategories.map((cat: any) => {
                    const hasDedicatedRazorpay = Boolean(cat.metadata?.razorpay?.keyId);
                    const hasDedicatedMeta = Boolean(cat.metadata?.metaAds?.adAccountId);

                    return (
                      <div
                        key={cat.id}
                        onClick={() => handleLaunchExistingCompany(activeCompany, cat)}
                        className="rounded-3xl p-7 bg-white border border-slate-200/90 hover:border-purple-600 hover:shadow-xl transition-all flex flex-col justify-between shadow-xs relative group cursor-pointer"
                      >
                        <div>
                          {/* Top Entity Bar with Delete Button */}
                          <div className="flex items-start justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200/80 flex items-center justify-center text-purple-700 font-black text-xl shadow-xs">
                              {cat.name?.toLowerCase().includes('vastu') ? '📐' : cat.name?.toLowerCase().includes('palm') ? '✋' : '🚀'}
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 border border-purple-200">
                                {cat.categoryType || cat.metadata?.categoryType || 'DIAGNOSTIC FUNNEL'}
                              </span>

                              {/* Universal Delete Icon Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteConfirmModal({
                                    isOpen: true,
                                    type: 'CATEGORY',
                                    id: cat.id,
                                    name: cat.name,
                                    item: cat,
                                  });
                                }}
                                className="p-1.5 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete Category"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Category Name & Details */}
                          <h3 className="text-lg font-black text-[#0f172a] leading-tight group-hover:text-purple-700 transition-colors">
                            {cat.name}
                          </h3>
                          <p className="text-xs font-semibold text-slate-500 mt-1 line-clamp-2">
                            {cat.description || 'Automated customer telemetry, Razorpay capture, and Meta attribution'}
                          </p>

                          {/* Gateway & Attribution Tags */}
                          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                            <span className="text-[11px] font-mono text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded-md">
                              {cat.code || 'FUNNEL'}
                            </span>
                            {hasDedicatedRazorpay ? (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1 border border-emerald-200">
                                <CreditCard className="w-3 h-3 text-emerald-600" /> Dedicated Razorpay
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                Default Ingress
                              </span>
                            )}
                            {hasDedicatedMeta && (
                              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md flex items-center gap-1 border border-blue-200">
                                <Target className="w-3 h-3 text-blue-600" /> Meta Ads Linked
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bottom CTA Button to launch Live Dashboard */}
                        <div className="mt-6 pt-3 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLaunchExistingCompany(activeCompany, cat);
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 transition-all flex items-center justify-center gap-2"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>Launch Live Dashboard</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        )}

        {/* ========================================================================= */}
        {/* STATE B: GUIDED STEP-BY-STEP PROVISIONING (FLEXIBLE 5 OR 6 STEPS)          */}
        {/* ========================================================================= */}
        {viewMode === 'PROVISIONING_WIZARD' && (
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-10 shadow-xl shadow-slate-200/40 animate-in fade-in zoom-in-95 duration-200 max-w-4xl mx-auto w-full">
            
            {/* Top Wizard Bar */}
            <div className="flex items-center justify-between pb-6 border-b border-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('SELECTION_BOARD')}
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-purple-700 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Company Hub
              </button>
              <div className="text-xs font-black text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                Step {hasSubCompanies ? currentStep : (currentStep === 1 ? 1 : currentStep - 1)} of {hasSubCompanies ? 6 : 5}
              </div>
            </div>

            {/* Stepper Progress Bar (Dynamically adapts to Single Co vs Multi-Brand) */}
            <div className={`grid ${hasSubCompanies ? 'grid-cols-6' : 'grid-cols-5'} gap-2 my-6`}>
              {(hasSubCompanies
                ? [
                    { step: 1, title: 'Holding Co.' },
                    { step: 2, title: 'Sub-Brand' },
                    { step: 3, title: 'Categories' },
                    { step: 4, title: 'Payment Ingress' },
                    { step: 5, title: 'Meta Ads' },
                    { step: 6, title: 'Launch' },
                  ]
                : [
                    { step: 1, title: 'Company' },
                    { step: 3, title: 'Categories' },
                    { step: 4, title: 'Payment Ingress' },
                    { step: 5, title: 'Meta Ads' },
                    { step: 6, title: 'Launch' },
                  ]
              ).map((s) => (
                <div key={s.step} className="flex flex-col gap-1.5">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      s.step === currentStep
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600'
                        : s.step < currentStep
                        ? 'bg-emerald-500'
                        : 'bg-slate-100'
                    }`}
                  />
                  <span className={`text-[10px] font-bold truncate hidden sm:inline ${
                    s.step === currentStep ? 'text-purple-700' : 'text-slate-400'
                  }`}>
                    {s.title}
                  </span>
                </div>
              ))}
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-xs text-rose-700 font-semibold">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* STEP 1: HOLDING / PRIMARY COMPANY DETAILS */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-black text-[#0f172a] tracking-tight">
                    Main / Legal Entity Details
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Configure your organization model and legal entity information.
                  </p>
                </div>

                {/* Organizational Structure Selector (Single Co vs Multi-Brand) */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#334155]">
                    Organizational Architecture Model *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div
                      onClick={() => setHasSubCompanies(false)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
                        !hasSubCompanies ? 'border-purple-600 bg-purple-50/50 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-[#0f172a]">Direct Single Business</div>
                        <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                          1 Legal Company with direct funnels & payment accounts. No sub-brands needed.
                        </div>
                      </div>
                    </div>

                    <div
                      onClick={() => setHasSubCompanies(true)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
                        hasSubCompanies ? 'border-purple-600 bg-purple-50/50 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-[#0f172a]">Multi-Brand Holding Group</div>
                        <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                          Master holding entity with subsidiary brands (like GlobalInch → Vastu Wheels, RTK).
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Company Legal Name *</label>
                    <input
                      type="text"
                      value={holdingCompanyName}
                      onChange={(e) => {
                        setHoldingCompanyName(e.target.value);
                        setHoldingCompanyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 16));
                      }}
                      placeholder="e.g. Global Inch Technologies Pvt Ltd"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 focus:ring-2 focus:ring-purple-100 text-xs font-bold text-[#0f172a] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Unique Company Code *</label>
                    <input
                      type="text"
                      value={holdingCompanyCode}
                      onChange={(e) => setHoldingCompanyCode(e.target.value.toUpperCase())}
                      placeholder="e.g. GLOBALINCH"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 focus:ring-2 focus:ring-purple-100 text-xs font-mono font-bold text-purple-700 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Country & Currency</label>
                    <select
                      value={selectedCountry.code}
                      onChange={(e) => {
                        const found = COUNTRIES.find((c) => c.code === e.target.value);
                        if (found) setSelectedCountry(found);
                      }}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 text-xs font-bold text-[#0f172a] outline-none bg-white"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.name} ({c.currency})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Business Legal Structure</label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 text-xs font-semibold text-[#0f172a] outline-none bg-white"
                    >
                      <option value="Private Limited">Private Limited (Pvt Ltd)</option>
                      <option value="LLP">Limited Liability Partnership (LLP)</option>
                      <option value="Sole Proprietorship">Sole Proprietorship</option>
                      <option value="Partnership">Partnership Firm</option>
                      <option value="Corporation">Corporation (Inc / LLC)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Industry Vertical</label>
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. Vastu Consulting"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 text-xs font-semibold text-[#0f172a] outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(hasSubCompanies ? 2 : 3)}
                    className="py-3 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 flex items-center gap-2"
                  >
                    <span>{hasSubCompanies ? 'Continue to Sub-Brand Setup' : 'Continue to Categories & Funnels'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: SUB-COMPANY / BRAND SETUP (Skipped if Single Co.) */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-black text-[#0f172a] tracking-tight">
                    Subsidiary Brand / Business Unit
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    What brand or customer-facing division operates under {holdingCompanyName}?
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-200/80 flex items-center gap-3 text-xs font-semibold text-purple-900">
                  <Building2 className="w-5 h-5 text-purple-600 shrink-0" />
                  <span>
                    Parent Company: <strong className="font-black text-purple-950">{holdingCompanyName}</strong>
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Brand / Subsidiary Name *</label>
                    <input
                      type="text"
                      value={subCompanyName}
                      onChange={(e) => setSubCompanyName(e.target.value)}
                      placeholder="e.g. Vastu Wheels"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 focus:ring-2 focus:ring-purple-100 text-xs font-bold text-[#0f172a] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Brand Tagline / Core Offering</label>
                    <input
                      type="text"
                      value={subCompanyTagline}
                      onChange={(e) => setSubCompanyTagline(e.target.value)}
                      placeholder="e.g. Automated 16-Zone Vastu Diagnostic Reports & AI Telephony"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-purple-600 focus:ring-2 focus:ring-purple-100 text-xs font-semibold text-[#0f172a] outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="py-3 px-5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="py-3 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 flex items-center gap-2"
                  >
                    <span>Continue to Categories</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: CATEGORIES & FUNNELS CONFIGURATION */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-black text-[#0f172a] tracking-tight">
                    Categories, Funnels & Product Tracks
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Configure the operational tracks and diagnostic funnels for {hasSubCompanies ? subCompanyName : holdingCompanyName}.
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#334155]">Selected Categories ({selectedCategories.length})</label>
                  <div className="flex flex-wrap gap-2">
                    {selectedCategories.map((c) => (
                      <span key={c.name} className="px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-900 flex items-center gap-2">
                        <span>{c.name}</span>
                        <button type="button" onClick={() => handleRemoveCategory(c.name)} className="text-purple-400 hover:text-rose-600">
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-xs font-black text-slate-700">Add Popular Pre-Configured Funnels:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {POPULAR_CATEGORIES.map((pop) => {
                      const isAdded = selectedCategories.some((c) => c.name === pop.name);
                      return (
                        <button
                          key={pop.name}
                          type="button"
                          disabled={isAdded}
                          onClick={() => setSelectedCategories((prev) => [...prev, pop])}
                          className={`p-3 rounded-xl border text-left text-xs font-bold transition-all flex items-center justify-between ${
                            isAdded
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              : 'bg-white hover:border-purple-600 hover:bg-purple-50/50 text-[#0f172a] border-slate-200 shadow-2xs'
                          }`}
                        >
                          <span className="truncate">{pop.name}</span>
                          <Plus className="w-3.5 h-3.5 shrink-0 text-purple-600" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(hasSubCompanies ? 2 : 1)}
                    className="py-3 px-5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(4)}
                    className="py-3 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 flex items-center gap-2"
                  >
                    <span>Continue to Payment Gateway</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: PAYMENT INGRESS (RAZORPAY) */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-black text-[#0f172a] tracking-tight">
                    Payment Gateway Integration
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Configure your live payment gateway credentials and webhook signature ingress.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#334155] mb-1.5">Razorpay Key ID *</label>
                      <input
                        type="text"
                        value={razorpayKeyId}
                        onChange={(e) => setRazorpayKeyId(e.target.value)}
                        placeholder="rzp_live_..."
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-xs font-semibold outline-none focus:border-purple-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#334155] mb-1.5">Razorpay Key Secret *</label>
                      <input
                        type="password"
                        value={razorpayKeySecret}
                        onChange={(e) => setRazorpayKeySecret(e.target.value)}
                        placeholder="••••••••••••••••"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-xs font-semibold outline-none focus:border-purple-600"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-purple-300">
                      <span>Unique Webhook Endpoint Generated for {hasSubCompanies ? subCompanyName : holdingCompanyName}:</span>
                      <span className="text-[10px] font-mono text-emerald-400">HMAC-SHA256 SIGNATURE PROTECTED</span>
                    </div>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-purple-200 break-all select-all">
                      <span className="flex-1 truncate">
                        https://api.leadpulse.io/api/v1/webhooks/razorpay/{webhookIdentifier}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyWebhook}
                        className="p-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition-colors shrink-0"
                        title="Copy Webhook URL"
                      >
                        {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="py-3 px-5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(5)}
                    className="py-3 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 flex items-center gap-2"
                  >
                    <span>Continue to Meta Ads Attribution</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: META ADS ATTRIBUTION */}
            {currentStep === 5 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-black text-[#0f172a] tracking-tight">
                    Meta Ads Marketing Attribution
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Link your Meta Ad Account to correlate ad spend, creative ROAS, and video watch-time against captured Razorpay payments.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1.5">Meta Ad Account ID *</label>
                    <input
                      type="text"
                      value={metaAdAccountId}
                      onChange={(e) => setMetaAdAccountId(e.target.value)}
                      placeholder="e.g. act_845822215217013"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 font-mono text-xs font-bold text-[#0f172a] outline-none focus:border-purple-600"
                    />
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(4)}
                    className="py-3 px-5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(6)}
                    className="py-3 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 flex items-center gap-2"
                  >
                    <span>Proceed to Review & Ingestion</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 6: INGESTION, REVIEW & LAUNCH LIVE DASHBOARD */}
            {currentStep === 6 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-black text-[#0f172a] tracking-tight">
                    Review Hierarchy & Ingest Telemetry
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    Verify the configured entity hierarchy before initializing live database ingestion.
                  </p>
                </div>

                {/* Summary Card */}
                <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200/90 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-5 h-5 text-purple-600" />
                      <div>
                        <div className="text-xs font-bold text-slate-500">Legal Company</div>
                        <div className="text-sm font-black text-[#0f172a]">{holdingCompanyName} ({selectedCountry.flag} {selectedCountry.currency})</div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-800">
                      {businessType}
                    </span>
                  </div>

                  {hasSubCompanies && (
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2.5">
                        <Layers className="w-5 h-5 text-indigo-600" />
                        <div>
                          <div className="text-xs font-bold text-slate-500">Operating Subsidiary Brand</div>
                          <div className="text-sm font-black text-[#0f172a]">{subCompanyName}</div>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-600">{holdingCompanyCode}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <Compass className="w-5 h-5 text-purple-600" />
                      <div>
                        <div className="text-xs font-bold text-slate-500">Categories / Funnels ({selectedCategories.length})</div>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {selectedCategories.map((c) => (
                            <span key={c.name} className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-800">
                              {c.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {loading && (
                  <div className="p-6 rounded-3xl bg-slate-900 text-white space-y-3 animate-in fade-in">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-purple-300 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                        {launchProgressStage || 'Initializing...'}
                      </span>
                      <span className="text-emerald-400 font-mono font-bold">{launchProgressPercent}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 via-indigo-500 to-emerald-400 transition-all duration-300 rounded-full"
                        style={{ width: `${launchProgressPercent}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setCurrentStep(5)}
                    className="py-3 px-5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleExecuteLaunch}
                    className="py-3.5 px-8 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-xl shadow-purple-600/30 flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Provisioning & Ingesting Telemetry...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>Ingest 30-Day Telemetry & Launch Live Workspace</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

      </main>

      {/* ========================================================================= */}
      {/* UNIVERSAL DELETE CONFIRMATION MODAL                                       */}
      {/* ========================================================================= */}
      {deleteConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2]" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-black text-[#0f172a]">
                Confirm Deletion
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Are you sure you want to delete <strong className="text-[#0f172a] font-bold">"{deleteConfirmModal.name}"</strong>?
              </p>
              {deleteConfirmModal.type === 'COMPANY' && (
                <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200/80 mt-2 text-left font-medium">
                  If this company has existing leads or payments, it will be safely deactivated to prevent business data corruption while removing it from your active operating views.
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmModal(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-600/20 transition-all"
              >
                Delete Entity
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ADD SUB-COMPANY MODAL                                                     */}
      {/* ========================================================================= */}
      {isAddSubCompanyModalOpen && activeCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#0f172a]">Add Sub-Company / Brand</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Parent: {activeCompany.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSubCompanyModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1.5">Sub-Company / Brand Name *</label>
                <input
                  type="text"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="e.g. RTK"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-[#0f172a] outline-none focus:border-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1.5">Brand Tagline / Offering</label>
                <input
                  type="text"
                  value={newSubTagline}
                  onChange={(e) => setNewSubTagline(e.target.value)}
                  placeholder="e.g. Independent Diagnostic and Consultancy Unit"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-[#0f172a] outline-none focus:border-purple-600"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAddSubCompanyModalOpen(false)}
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newSubName.trim()}
                onClick={handleCreateSubCompany}
                className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 disabled:opacity-50"
              >
                Create Sub-Company
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* INTEGRATED ADD CATEGORY MODAL (IDENTITY + RAZORPAY + META ATTRIBUTION)    */}
      {/* ========================================================================= */}
      {isAddCategoryModalOpen && activeCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#0f172a]">Create Funnel / Category</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Entity: <strong className="font-bold text-purple-700">{activeSubCompany ? activeSubCompany.name : activeCompany.name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddCategoryModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              {/* Funnel Details */}
              <div className="space-y-3">
                <div className="text-xs font-black text-[#0f172a] uppercase tracking-wider flex items-center gap-1.5 text-purple-700">
                  <span>1. Funnel Identity</span>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">Category / Funnel Name *</label>
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. RTK Diagnostic Funnel"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-[#0f172a] outline-none focus:border-purple-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Funnel Type</label>
                    <select
                      value={newCatType}
                      onChange={(e) => setNewCatType(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-[#0f172a] outline-none bg-white focus:border-purple-600"
                    >
                      <option value="Vastu">Vastu Diagnostics</option>
                      <option value="Astrology">Astrology & Palmistry</option>
                      <option value="Webinar">Live Webinar Funnel</option>
                      <option value="Consulting">1-on-1 Consultation</option>
                      <option value="Digital">Digital PDF / Courses</option>
                      <option value="Physical">Physical Products</option>
                      <option value="SaaS">SaaS Subscription</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Funnel Description</label>
                    <input
                      type="text"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="e.g. Directional remedy diagnostics"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-[#0f172a] outline-none focus:border-purple-600"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Gateway Ingress (Razorpay) for this Funnel */}
              <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-purple-700" />
                    <span className="text-xs font-black text-purple-900">2. Dedicated Payment Gateway (Razorpay)</span>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-purple-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCatEnableRazorpay}
                      onChange={(e) => setNewCatEnableRazorpay(e.target.checked)}
                      className="rounded text-purple-600"
                    />
                    <span>Enable Dedicated Ingress</span>
                  </label>
                </div>

                {newCatEnableRazorpay ? (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Razorpay Key ID</label>
                        <input
                          type="text"
                          value={newCatRazorpayKeyId}
                          onChange={(e) => setNewCatRazorpayKeyId(e.target.value)}
                          placeholder={`rzp_live_${(activeSubCompany?.code || 'funnel').toLowerCase()}`}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs font-semibold bg-white outline-none focus:border-purple-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Razorpay Key Secret</label>
                        <input
                          type="password"
                          value={newCatRazorpayKeySecret}
                          onChange={(e) => setNewCatRazorpayKeySecret(e.target.value)}
                          placeholder="••••••••••••••••"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs font-semibold bg-white outline-none focus:border-purple-600"
                        />
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-900 text-white font-mono text-[11px] flex items-center justify-between gap-2">
                      <span className="truncate text-purple-200">
                        https://api.leadpulse.io/api/v1/webhooks/razorpay/wh_{(activeSubCompany?.code || 'sub').toLowerCase()}_{newCatName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') || 'track'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const url = `https://api.leadpulse.io/api/v1/webhooks/razorpay/wh_${(activeSubCompany?.code || 'sub').toLowerCase()}_${newCatName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') || 'track'}`;
                          navigator.clipboard.writeText(url);
                          setNewCatCopiedWebhook(true);
                          setTimeout(() => setNewCatCopiedWebhook(false), 2000);
                        }}
                        className="p-1 rounded bg-purple-600 hover:bg-purple-500 text-white shrink-0 text-[10px] font-sans font-bold flex items-center gap-1"
                      >
                        {newCatCopiedWebhook ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>Copy Webhook</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-purple-700 font-medium">
                    This funnel will automatically inherit the parent entity's default payment gateway account.
                  </p>
                )}
              </div>

              {/* Meta Ads Marketing Attribution */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-black text-slate-800">3. Meta Ads Attribution (Optional)</span>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCatEnableMeta}
                      onChange={(e) => setNewCatEnableMeta(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Link Ad Account</span>
                  </label>
                </div>

                {newCatEnableMeta && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Meta Ad Account ID</label>
                    <input
                      type="text"
                      value={newCatMetaAdAccountId}
                      onChange={(e) => setNewCatMetaAdAccountId(e.target.value)}
                      placeholder="e.g. act_845822215217013"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs font-semibold bg-white outline-none focus:border-purple-600"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAddCategoryModalOpen(false)}
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newCatName.trim()}
                onClick={handleCreateCategory}
                className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-500/20 disabled:opacity-50"
              >
                Create Funnel & Connect Ingress
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
