/**
 * LeadPulse Enterprise API Client
 * Connects frontend Next.js to Fastify Backend (http://localhost:4000/api/v1)
 */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
    if (typeof window !== 'undefined') {
      try {
        this.token = localStorage.getItem('leadpulse_token');
      } catch {
        // ignore storage errors
      }
    }
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      try {
        if (token) {
          localStorage.setItem('leadpulse_token', token);
        } else {
          localStorage.removeItem('leadpulse_token');
        }
      } catch {
        // ignore
      }
    }
  }

  getToken(): string | null {
    if (!this.token && typeof window !== 'undefined') {
      try {
        this.token = localStorage.getItem('leadpulse_token');
      } catch {
        // ignore
      }
    }
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...((options.headers as Record<string, string>) || {}),
    };

    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include', // Include HTTP-only session cookies
    });

    if (!response.ok) {
      let errorBody: any;
      try {
        errorBody = await response.json();
      } catch {
        errorBody = { message: response.statusText };
      }
      throw new Error(errorBody.detail || errorBody.message || `API Error: ${response.status}`);
    }

    return response.json();
  }

  // Health check
  async checkHealth(): Promise<{ status: string; uptimeSeconds: number; database: { ok: boolean } }> {
    const res = await fetch('http://localhost:4000/health');
    return res.json();
  }

  // Overview
  async getOverviewStats(params: { companyCode?: string; categoryCode?: string; startDate?: string; endDate?: string } = {}): Promise<any> {
    const searchParams = new URLSearchParams();
    if (params.companyCode && params.companyCode !== 'ALL') searchParams.set('companyCode', params.companyCode);
    if (params.categoryCode && params.categoryCode !== 'ALL') searchParams.set('categoryCode', params.categoryCode);
    if (params.startDate) searchParams.set('startDate', params.startDate);
    if (params.endDate) searchParams.set('endDate', params.endDate);
    const query = searchParams.toString();
    return this.request(`/overview/stats${query ? `?${query}` : ''}`);
  }

  // Leads
  async getLeads(params: {
    page?: number;
    limit?: number;
    status?: string;
    category?: string;
    companyCode?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    creative?: string;
    landingPage?: string;
    reportLanguage?: string;
    metaCampaign?: string;
    utmTerm?: string;
    utmSource?: string;
    utmMedium?: string;
  } = {}): Promise<any> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.limit) searchParams.set('limit', params.limit.toString());
    if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
    if (params.category && params.category !== 'ALL') searchParams.set('category', params.category);
    if (params.companyCode && params.companyCode !== 'ALL') searchParams.set('companyCode', params.companyCode);
    if (params.search) searchParams.set('search', params.search);
    if (params.startDate) searchParams.set('startDate', params.startDate);
    if (params.endDate) searchParams.set('endDate', params.endDate);
    if (params.creative && params.creative !== 'ALL') searchParams.set('creative', params.creative);
    if (params.landingPage && params.landingPage !== 'ALL') searchParams.set('landingPage', params.landingPage);
    if (params.reportLanguage && params.reportLanguage !== 'ALL') searchParams.set('reportLanguage', params.reportLanguage);
    if (params.metaCampaign && params.metaCampaign !== 'ALL') searchParams.set('metaCampaign', params.metaCampaign);
    if (params.utmTerm && params.utmTerm !== 'ALL') searchParams.set('utmTerm', params.utmTerm);
    if (params.utmSource && params.utmSource !== 'ALL') searchParams.set('utmSource', params.utmSource);
    if (params.utmMedium && params.utmMedium !== 'ALL') searchParams.set('utmMedium', params.utmMedium);

    const query = searchParams.toString();
    return this.request(`/leads${query ? `?${query}` : ''}`);
  }

  async getLeadById(id: string): Promise<any> {
    return this.request(`/leads/${id}`);
  }

  async updateLeadStatus(id: string, status: string, reason?: string): Promise<any> {
    return this.request(`/leads/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  }

  // Customers
  async getCustomers(params: { page?: number; limit?: number; search?: string } = {}): Promise<any> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.limit) searchParams.set('limit', params.limit.toString());
    if (params.search) searchParams.set('search', params.search);

    const query = searchParams.toString();
    return this.request(`/customers${query ? `?${query}` : ''}`);
  }

  async getCustomerById(id: string): Promise<any> {
    return this.request(`/customers/${id}`);
  }

  // Razorpay Payments
  async getPayments(params: {
    page?: number;
    limit?: number;
    status?: string;
    startDate?: string;
    endDate?: string;
    landingPage?: string;
    reportLanguage?: string;
    companyCode?: string;
  } = {}): Promise<any> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', params.page.toString());
    if (params.limit) searchParams.set('limit', params.limit.toString());
    if (params.status && params.status !== 'ALL') searchParams.set('status', params.status);
    if (params.startDate) searchParams.set('startDate', params.startDate);
    if (params.endDate) searchParams.set('endDate', params.endDate);
    if (params.landingPage && params.landingPage !== 'ALL') searchParams.set('landingPage', params.landingPage);
    if (params.reportLanguage && params.reportLanguage !== 'ALL') searchParams.set('reportLanguage', params.reportLanguage);
    if (params.companyCode && params.companyCode !== 'ALL') searchParams.set('companyCode', params.companyCode);

    const query = searchParams.toString();
    return this.request(`/payments${query ? `?${query}` : ''}`);
  }

  // Attribution & Landing Page Registry
  async getLandingPages(): Promise<any> {
    return this.request('/attribution/landing-pages');
  }

  async registerLandingPage(body: { routeSlug: string; fullUrl?: string; title?: string; categoryCode?: string }): Promise<any> {
    return this.request('/attribution/landing-pages', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getReportLanguages(params: { landingPage?: string; startDate?: string; endDate?: string } = {}): Promise<any> {
    const searchParams = new URLSearchParams();
    if (params.landingPage && params.landingPage !== 'ALL') searchParams.set('landingPage', params.landingPage);
    if (params.startDate) searchParams.set('startDate', params.startDate);
    if (params.endDate) searchParams.set('endDate', params.endDate);
    const query = searchParams.toString();
    return this.request(`/attribution/report-languages${query ? `?${query}` : ''}`);
  }

  async getFb4Summary(): Promise<any> {
    return this.request('/attribution/fb4-summary');
  }

  async getAttributionFilterOptions(params: { companyCode?: string; categoryCode?: string; landingPage?: string } = {}): Promise<any> {
    const searchParams = new URLSearchParams();
    if (params.companyCode && params.companyCode !== 'ALL') searchParams.set('companyCode', params.companyCode);
    if (params.categoryCode && params.categoryCode !== 'ALL') searchParams.set('categoryCode', params.categoryCode);
    if (params.landingPage && params.landingPage !== 'ALL') searchParams.set('landingPage', params.landingPage);
    const query = searchParams.toString();
    return this.request(`/attribution/filter-options${query ? `?${query}` : ''}`);
  }

  // Meta Marketing API
  async getMetaStatus(): Promise<any> {
    return this.request('/meta-ads/status');
  }

  async syncMetaAds(): Promise<any> {
    return this.request('/meta-ads/sync', { method: 'POST' });
  }

  async syncMetaRealtime(): Promise<any> {
    return this.request('/meta-ads/sync/realtime', { method: 'POST' });
  }

  async syncMetaHistorical30d(): Promise<any> {
    return this.request('/meta-ads/sync/historical-30d', { method: 'POST' });
  }

  async getMetaInsightsSummary(): Promise<any> {
    return this.request('/meta-ads/insights/summary');
  }

  async getMetaRealtimeInsights(): Promise<any> {
    return this.request('/meta-ads/insights/realtime');
  }

  async getMetaDailyInsights(days: number = 30): Promise<any> {
    return this.request(`/meta-ads/insights/daily?days=${days}`);
  }

  async getMetaCampaigns(): Promise<any> {
    return this.request('/meta-ads/campaigns');
  }

  async getMetaCampaignPerformance(): Promise<any> {
    return this.request('/meta-ads/campaign-performance');
  }

  async getVideoCreatives(): Promise<any> {
    return this.request('/meta-ads/creatives');
  }

  // Razorpay
  async getPaymentsStatus(): Promise<any> {
    return this.request('/payments/status');
  }

  async getPaymentsSummary(categoryId?: string): Promise<any> {
    return this.request(`/payments/summary${categoryId ? `?categoryId=${categoryId}` : ''}`);
  }

  async importRazorpay30d(account: string = 'vastuwheel-report'): Promise<any> {
    return this.request(`/payments/import/historical-30d?account=${account}`, { method: 'POST' });
  }

  async getRefunds(): Promise<any> {
    return this.request('/payments/refunds');
  }

  // WhatsApp AI Portal
  async getWhatsAppConversations(): Promise<any> {
    return this.request('/whatsapp-ai/conversations');
  }

  async getWhatsAppMessages(convoId: string): Promise<any> {
    return this.request(`/whatsapp-ai/conversations/${convoId}/messages`);
  }

  // Integrations status
  async getIntegrationsStatus(): Promise<any> {
    return this.request('/integrations/status');
  }

  // --- Multi-Tenant SaaS & Onboarding APIs ---
  async register(body: { fullName: string; email: string; password: string; phoneNumber?: string; companyName?: string }): Promise<any> {
    const res = await this.request<any>('/auth/register', { method: 'POST', body: JSON.stringify(body) });
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async login(body: { email: string; password: string }): Promise<any> {
    const res = await this.request<any>('/auth/login', { method: 'POST', body: JSON.stringify(body) });
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async logout(): Promise<any> {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    this.setToken(null);
    return { success: true };
  }

  // --- Companies & Multi-Company Management ---
  async getCompanies(): Promise<{ success: boolean; companies: any[]; totalCount: number }> {
    return this.request('/companies');
  }

  async getCompany(id: string): Promise<{ success: boolean; company: any }> {
    return this.request(`/companies/${id}`);
  }

  async createCompany(body: any): Promise<{ success: boolean; company: any; message: string }> {
    return this.request('/companies', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateCompany(id: string, body: any): Promise<{ success: boolean; company: any; message: string }> {
    return this.request(`/companies/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteCompany(id: string): Promise<any> {
    return this.request(`/companies/${id}`, { method: 'DELETE' });
  }

  async getCategories(companyId: string): Promise<{ success: boolean; categories: any[] }> {
    return this.request(`/companies/${companyId}/categories`);
  }

  async createCategory(companyId: string, body: any): Promise<{ success: boolean; category: any; message: string }> {
    return this.request(`/companies/${companyId}/categories`, { method: 'POST', body: JSON.stringify(body) });
  }

  async updateCategory(id: string, body: any): Promise<{ success: boolean; category: any; message: string }> {
    return this.request(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteCategory(id: string): Promise<any> {
    return this.request(`/categories/${id}`, { method: 'DELETE' });
  }

  async getMe(): Promise<any> {
    return this.request('/auth/me');
  }

  async verifyEmail(token: string): Promise<any> {
    return this.request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) });
  }

  async forgotPassword(email: string): Promise<any> {
    return this.request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
  }

  async resetPassword(token: string, password: string): Promise<any> {
    return this.request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
  }

  // Onboarding
  async getOnboardingStatus(): Promise<any> {
    return this.request('/onboarding/status');
  }

  async updateCompanyProfile(body: {
    companyName: string;
    website?: string;
    industry: string;
    country?: string;
    currency?: string;
    timezone?: string;
    businessType?: string;
  }): Promise<any> {
    return this.request('/onboarding/company', { method: 'POST', body: JSON.stringify(body) });
  }

  async configureBusinessTracks(body: {
    categories: Array<{ name: string; code?: string; description?: string }>;
    products?: Array<{ name: string; basePricePaise: number; categoryCode?: string }>;
  }): Promise<any> {
    return this.request('/onboarding/business-tracks', { method: 'POST', body: JSON.stringify(body) });
  }

  async connectRazorpay(body: { keyId: string; keySecret: string; webhookSecret?: string; name?: string }): Promise<any> {
    return this.request('/onboarding/integrations/razorpay', { method: 'POST', body: JSON.stringify(body) });
  }

  async connectMetaAds(body: { adAccountId: string; accessToken?: string; name?: string }): Promise<any> {
    return this.request('/onboarding/integrations/meta', { method: 'POST', body: JSON.stringify(body) });
  }

  async verifyOnboardingConnections(): Promise<any> {
    return this.request('/onboarding/verify-connections');
  }

  async completeOnboarding(): Promise<any> {
    return this.request('/onboarding/complete', { method: 'POST' });
  }

  // Universal Data Mapping
  async getMappingRules(): Promise<any> {
    return this.request('/mapping/rules');
  }

  async getMappingSuggestions(): Promise<any> {
    return this.request('/mapping/suggestions');
  }

  async saveMappingRule(body: any): Promise<any> {
    return this.request('/mapping/rules', { method: 'POST', body: JSON.stringify(body) });
  }

  async deleteMappingRule(id: string): Promise<any> {
    return this.request(`/mapping/rules/${id}`, { method: 'DELETE' });
  }

  // Automation Hub
  async getAutomations(): Promise<any> {
    return this.request('/automations');
  }

  async createAutomation(body: any): Promise<any> {
    return this.request('/automations', { method: 'POST', body: JSON.stringify(body) });
  }

  async getAutomationExecutions(workflowId?: string): Promise<any> {
    return this.request(`/automations/executions${workflowId ? `?workflowId=${workflowId}` : ''}`);
  }

  async testRunAutomation(id: string): Promise<any> {
    return this.request(`/automations/${id}/test-run`, { method: 'POST' });
  }
}

export const apiClient = new ApiClient();

export const themeLabApi = apiClient;
