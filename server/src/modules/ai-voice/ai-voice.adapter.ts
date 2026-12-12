import crypto from 'crypto';

export type VoiceProviderId = 'MOCK_DUMMY' | 'AITELEMATE' | 'VAPI' | 'RETELL' | 'BLAND' | 'CUSTOM_REST';

export interface VoiceProviderCredentials {
  providerId: VoiceProviderId;
  providerLabel: string;
  baseUrl: string;
  apiKey: string;
  defaultAgentId?: string | null;
  defaultPhoneNumberId?: string | null;
  defaultTelephonyConfigId?: string | null;
  defaultCallerNumber?: string | null;
}

export interface NormalizedVoiceAnalytics {
  stats: {
    totalCalls: { value: number; subtitle: string; deltaPercent?: number };
    incomingCalls: { value: number; subtitle: string; successRate: string; avgDuration: string };
    outgoingCalls: { value: number; subtitle: string; successRate: string; avgDuration: string };
    contacts: { value: number; subtitle: string };
    campaigns: { value: number; subtitle: string; active: number; completed: number };
    appointmentsBooked: { value: number; subtitle: string };
    knowledgeBases: { value: number; subtitle: string };
    agents: { value: number; subtitle: string };
  };
  callActivity: {
    allSeries: Array<{ date: string; incoming: number; outgoing: number }>;
  };
  leadDistribution: Array<{ key: string; name: string; value: number }>;
  sentimentDistribution: Array<{ key: string; name: string; value: number }>;
  callTypeBreakdown: Array<{ key: string; name: string; value: number; subtitle?: string }>;
  credits?: number | null;
}

export interface NormalizedVoiceCall {
  id: string;
  providerId: VoiceProviderId;
  contactId?: string | null;
  campaignId?: string | null;
  campaignName?: string | null;
  agentName?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  fromNumber?: string | null;
  toNumber?: string | null;
  direction: 'inbound' | 'outbound';
  status: string;
  disposition?: string | null;
  durationSec: number;
  recordingUrl?: string | null;
  transcript?: string | null;
  messages?: any[] | null;
  aiSummary?: string | null;
  sentiment?: string | null;
  classification?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt?: string | null;
  errorMessage?: string | null;
}

export interface NormalizedVoiceAgent {
  id: string;
  name: string;
  status: string;
  callType: string;
  useCase?: string | null;
  prompt?: string | null;
  voiceLabel?: string | null;
  callerNumber?: string | null;
  createdAt?: string | null;
  raw?: any;
}

export interface NormalizedVoiceCampaign {
  id: string;
  name: string;
  state: string;
  agentId?: string | null;
  agentName?: string | null;
  sourceType?: string | null;
  totalContacts: number;
  processedContacts: number;
  failedContacts: number;
  progressPercentage: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface NormalizedKnowledgeDoc {
  id: string;
  name: string;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  status: string;
  vectorChunks?: number | null;
  fileUrl?: string | null;
  usedBy?: string[];
  createdAt?: string | null;
}

export interface NormalizedVoiceLead {
  id: string;
  callId?: string | null;
  contactId?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  stage: string;
  aiCategory: string;
  leadScore: number;
  sentiment?: string | null;
  aiSummary?: string | null;
  aiNextAction?: string | null;
  createdAt?: string | null;
}

export interface NormalizedPhoneNumber {
  id: string;
  phoneConfigId?: string | null;
  label?: string | null;
  number: string;
  agentId?: string | null;
  agentName?: string | null;
  provider?: string | null;
}

export interface AiVoiceProviderAdapter {
  readonly providerId: VoiceProviderId;
  getOverview(creds: VoiceProviderCredentials): Promise<{
    connected: boolean;
    analytics: NormalizedVoiceAnalytics;
    phoneNumbers: NormalizedPhoneNumber[];
    error?: string;
  }>;
  listCalls(creds: VoiceProviderCredentials, limit?: number): Promise<NormalizedVoiceCall[]>;
  getCallDetail(creds: VoiceProviderCredentials, callId: string): Promise<NormalizedVoiceCall | null>;
  listAgents(creds: VoiceProviderCredentials): Promise<NormalizedVoiceAgent[]>;
  saveAgent(
    creds: VoiceProviderCredentials,
    input: { id?: string; name: string; callType?: string; useCase?: string; prompt: string }
  ): Promise<{ ok: boolean; agent?: any; error?: string }>;
  listCampaigns(creds: VoiceProviderCredentials): Promise<NormalizedVoiceCampaign[]>;
  createCampaign(
    creds: VoiceProviderCredentials,
    input: {
      name: string;
      agentId: string;
      phoneNumberId?: string;
      telephonyConfigId?: string;
      customPrompt?: string;
      contacts: Array<{ name?: string; phone: string; email?: string; metadata?: Record<string, any> }>;
    }
  ): Promise<{ ok: boolean; campaign?: any; dispatchedCount: number; failedCount: number; errors?: string[] }>;
  listKnowledgeBase(creds: VoiceProviderCredentials): Promise<NormalizedKnowledgeDoc[]>;
  addKnowledgeText(
    creds: VoiceProviderCredentials,
    input: { title: string; content?: string; url?: string }
  ): Promise<{ ok: boolean; doc?: any; error?: string }>;
  listLeads(creds: VoiceProviderCredentials, limit?: number): Promise<NormalizedVoiceLead[]>;
  triggerSingleCall(
    creds: VoiceProviderCredentials,
    input: {
      phone: string;
      agentId: string;
      customerName?: string;
      phoneNumberId?: string;
      telephonyConfigId?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<{ ok: boolean; call?: any; error?: string }>;
}

async function fetchJson(url: string, init: RequestInit = {}, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const raw = await res.text();
    let data: any = {};
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = { raw };
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err: any) {
    return { ok: false, status: 502, data: { message: err?.message || 'Upstream network error' } };
  } finally {
    clearTimeout(timer);
  }
}

function emptyAnalytics(): NormalizedVoiceAnalytics {
  return {
    stats: {
      totalCalls: { value: 0, subtitle: 'No calls yet', deltaPercent: 0 },
      incomingCalls: { value: 0, subtitle: '0% Success · Avg 0s', successRate: '0%', avgDuration: '0s' },
      outgoingCalls: { value: 0, subtitle: '0% Success · Avg 0s', successRate: '0%', avgDuration: '0s' },
      contacts: { value: 0, subtitle: '0 Campaigns' },
      campaigns: { value: 0, subtitle: '0 Active', active: 0, completed: 0 },
      appointmentsBooked: { value: 0, subtitle: '0 Scheduled' },
      knowledgeBases: { value: 0, subtitle: '0 Chunks' },
      agents: { value: 0, subtitle: '0 Voice Agents' },
    },
    callActivity: { allSeries: [] },
    leadDistribution: [
      { key: 'hot', name: 'Hot Leads', value: 0 },
      { key: 'warm', name: 'Warm Leads', value: 0 },
      { key: 'cold', name: 'Cold Leads', value: 0 },
      { key: 'lost', name: 'Lost / DNC', value: 0 },
    ],
    sentimentDistribution: [
      { key: 'positive', name: 'Positive', value: 0 },
      { key: 'neutral', name: 'Neutral', value: 0 },
      { key: 'negative', name: 'Negative', value: 0 },
      { key: 'not_analysed', name: 'Not analysed', value: 0 },
    ],
    callTypeBreakdown: [
      { key: 'incoming', name: 'Inbound Direct', value: 0 },
      { key: 'outgoing', name: 'Campaign Outbound', value: 0 },
      { key: 'campaigns', name: 'Direct Dial', value: 0 },
    ],
    credits: null,
  };
}

function extractPromptFromAgent(a: any): string {
  const wfPrompt = a?.workflowDefinition?.nodes?.[0]?.data?.prompt || a?.workflow_definition?.nodes?.[0]?.data?.prompt;
  return String(wfPrompt || a?.activityDescription || a?.activity_description || a?.prompt || '').trim();
}

function normalizePhoneE164(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  return `+${digits}`;
}

export class AiTelemateProviderAdapter implements AiVoiceProviderAdapter {
  readonly providerId: VoiceProviderId = 'AITELEMATE';

  private headers(creds: VoiceProviderCredentials) {
    return {
      Authorization: `Bearer ${creds.apiKey}`,
      'X-API-Key': creds.apiKey,
      'Content-Type': 'application/json',
    };
  }

  private base(creds: VoiceProviderCredentials) {
    return (creds.baseUrl || 'https://api.aitelemate.com/api/v1').replace(/\/+$/, '');
  }

  async getOverview(creds: VoiceProviderCredentials) {
    if (!creds.apiKey) {
      return { connected: false, analytics: emptyAnalytics(), phoneNumbers: [], error: 'Missing AITELEMATE_API_KEY' };
    }
    const headers = this.headers(creds);
    const base = this.base(creds);
    const [anRes, crRes, phRes, pcRes] = await Promise.all([
      fetchJson(`${base}/analytics`, { headers }),
      fetchJson(`${base}/credits`, { headers }),
      fetchJson(`${base}/phone-numbers`, { headers }),
      fetchJson(`${base}/phone-configs`, { headers }),
    ]);

    const rawA = anRes.ok ? anRes.data?.data || anRes.data : null;
    const creditsRaw = crRes.ok ? Number(crRes.data?.data?.credits ?? crRes.data?.credits) : NaN;
    const seenIds = new Set<string>();
    const phoneNumbers: NormalizedPhoneNumber[] = [];

    const flatPhones: any[] = phRes.ok && Array.isArray(phRes.data?.data) ? phRes.data.data : [];
    for (const pn of flatPhones) {
      if (!pn?.id || seenIds.has(pn.id)) continue;
      seenIds.add(pn.id);
      phoneNumbers.push({
        id: pn.id,
        phoneConfigId: pn.phoneConfigId || null,
        label: pn.label || pn.configName || 'Caller ID',
        number: pn.number || pn.phoneNumber || '',
        agentId: pn.agentId || null,
        agentName: pn.agentName || null,
        provider: pn.provider || 'voicelink',
      });
    }

    const phoneConfigs: any[] = pcRes.ok ? pcRes.data?.data?.items || pcRes.data?.data || [] : [];
    for (const pc of phoneConfigs) {
      for (const pn of pc?.phoneNumbers || []) {
        if (!pn?.id || seenIds.has(pn.id)) continue;
        seenIds.add(pn.id);
        phoneNumbers.push({
          id: pn.id,
          phoneConfigId: pc.id || pn.phoneConfigId,
          label: pn.label || pc.name || 'Caller ID',
          number: pn.number || '',
          agentId: pn.agentId || null,
          agentName: pn.agentName || null,
          provider: pc.provider || 'voicelink',
        });
      }
    }

    const connected = crRes.ok || phRes.ok || anRes.ok;
    const baseAnalytics = emptyAnalytics();
    return {
      connected,
      analytics: {
        stats: rawA?.stats || baseAnalytics.stats,
        callActivity: rawA?.callActivity || baseAnalytics.callActivity,
        leadDistribution: Array.isArray(rawA?.leadDistribution) ? rawA.leadDistribution : baseAnalytics.leadDistribution,
        sentimentDistribution: Array.isArray(rawA?.sentimentDistribution) ? rawA.sentimentDistribution : baseAnalytics.sentimentDistribution,
        callTypeBreakdown: Array.isArray(rawA?.callTypeBreakdown) ? rawA.callTypeBreakdown : baseAnalytics.callTypeBreakdown,
        credits: Number.isFinite(creditsRaw) ? Math.round(creditsRaw) : null,
      },
      phoneNumbers,
      error: connected ? undefined : crRes.data?.message || `HTTP ${crRes.status}`,
    };
  }

  async listCalls(creds: VoiceProviderCredentials, limit = 50): Promise<NormalizedVoiceCall[]> {
    if (!creds.apiKey) return [];
    const res = await fetchJson(`${this.base(creds)}/calls?perPage=${Math.min(100, Math.max(10, limit))}`, {
      headers: this.headers(creds),
    });
    const items: any[] = res.ok ? res.data?.data?.items || res.data?.data || [] : [];
    return items.map((c) => ({
      id: c.id,
      providerId: 'AITELEMATE',
      contactId: c.contactId || null,
      campaignId: c.campaignId || null,
      campaignName: c.campaignName || null,
      agentName: c.agentName || null,
      contactName: c.contactName || null,
      contactEmail: c.requestedEmail || c.contactEmail || null,
      fromNumber: c.fromNumber || null,
      toNumber: c.toNumber || null,
      direction: c.callDirection === 'inbound' ? 'inbound' : 'outbound',
      status: String(c.status || 'unknown'),
      disposition: c.callDisposition || null,
      durationSec: Number(c.callDuration || 0),
      recordingUrl: c.recordingUrl || null,
      transcript: c.transcript || null,
      messages: Array.isArray(c.messages) ? c.messages : null,
      aiSummary: c.aiSummary || null,
      sentiment: c.sentiments || c.sentiment || null,
      classification: c.classification || null,
      startedAt: c.startedAt || c.createdAt || null,
      endedAt: c.endedAt || null,
      createdAt: c.createdAt || null,
      errorMessage: c.errorMessage || null,
    }));
  }

  async getCallDetail(creds: VoiceProviderCredentials, callId: string): Promise<NormalizedVoiceCall | null> {
    if (!creds.apiKey || !callId) return null;
    const res = await fetchJson(`${this.base(creds)}/calls/${encodeURIComponent(callId)}`, {
      headers: this.headers(creds),
    });
    const c = res.ok ? res.data?.data || res.data : null;
    if (!c?.id) return null;
    return {
      id: c.id,
      providerId: 'AITELEMATE',
      contactId: c.contactId || null,
      campaignId: c.campaignId || null,
      agentName: c.agentName || null,
      contactName: c.contactName || null,
      fromNumber: c.fromNumber || null,
      toNumber: c.toNumber || null,
      direction: c.callDirection === 'inbound' ? 'inbound' : 'outbound',
      status: String(c.status || 'unknown'),
      disposition: c.callDisposition || null,
      durationSec: Number(c.callDuration || 0),
      recordingUrl: c.recordingUrl || null,
      transcript: c.transcript || null,
      messages: Array.isArray(c.messages) ? c.messages : null,
      aiSummary: c.aiSummary || null,
      sentiment: c.sentiments || c.sentiment || null,
      classification: c.classification || null,
      createdAt: c.createdAt || null,
      errorMessage: c.errorMessage || null,
    };
  }

  async listAgents(creds: VoiceProviderCredentials): Promise<NormalizedVoiceAgent[]> {
    if (!creds.apiKey) return [];
    const res = await fetchJson(`${this.base(creds)}/agents?limit=50`, { headers: this.headers(creds) });
    const items: any[] = res.ok ? res.data?.data?.items || res.data?.data || [] : [];
    return items.map((a) => ({
      id: a.id,
      name: a.name || 'Unnamed Agent',
      status: a.status || 'active',
      callType: a.callType || 'outbound',
      useCase: a.useCase || null,
      prompt: extractPromptFromAgent(a),
      voiceLabel: a.voiceName || a.voice || 'AiTeleMate Voice',
      callerNumber: a.phoneNumber || null,
      createdAt: a.createdAt || null,
      raw: a,
    }));
  }

  async saveAgent(creds: VoiceProviderCredentials, input: { id?: string; name: string; callType?: string; useCase?: string; prompt: string }) {
    if (!creds.apiKey) {
      return { ok: false, error: 'Missing AITELEMATE_API_KEY' };
    }
    const headers = this.headers(creds);
    const base = this.base(creds);
    const isUuid = Boolean(input.id && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(input.id));

    if (isUuid && input.id) {
      const putBody: Record<string, any> = {
        activity_description: input.prompt.slice(0, 500),
        workflow_definition: {
          nodes: [
            {
              id: '1',
              type: 'startCall',
              position: { x: 175, y: 80 },
              data: { name: 'Start Call', is_start: true, allow_interrupt: true, add_global_prompt: true, prompt: input.prompt },
            },
            {
              id: '2',
              type: 'endCall',
              position: { x: 175, y: 360 },
              data: { name: 'End Call', allow_interrupt: true, prompt: 'Polite dhanyavaad bolkar call samapt karein.' },
            },
          ],
          edges: [{ id: '1-2', source: '1', target: '2', data: { label: 'Complete', condition: 'Conversation completed.' } }],
        },
      };
      if (input.name && input.name !== '__KEEP_NAME__') putBody.name = input.name;
      if (input.useCase) putBody.use_case = input.useCase;
      const upd = await fetchJson(`${base}/agents/${encodeURIComponent(input.id)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(putBody),
      });
      await fetchJson(`${base}/agents/${encodeURIComponent(input.id)}/publish`, { method: 'POST', headers });
      if (!upd.ok) return { ok: false, error: upd.data?.message || `AiTeleMate agent update HTTP ${upd.status}` };
      return { ok: true, agent: upd.data?.data || { id: input.id, name: input.name } };
    }

    const create = await fetchJson(`${base}/agents`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: input.name,
        call_type: input.callType || 'outbound',
        use_case: input.useCase || 'LeadPulse AI Campaign Agent',
        activity_description: input.prompt,
      }),
    });
    if (!create.ok) return { ok: false, error: create.data?.message || `AiTeleMate create agent HTTP ${create.status}` };
    const created = create.data?.data || create.data;
    if (created?.id) {
      await fetchJson(`${base}/agents/${encodeURIComponent(created.id)}/publish`, { method: 'POST', headers }).catch(() => null);
    }
    return { ok: true, agent: created };
  }

  async listCampaigns(creds: VoiceProviderCredentials): Promise<NormalizedVoiceCampaign[]> {
    if (!creds.apiKey) return [];
    const res = await fetchJson(`${this.base(creds)}/campaigns?limit=50`, { headers: this.headers(creds) });
    const items: any[] = res.ok ? res.data?.data?.items || res.data?.data || [] : [];
    return items.map((c) => ({
      id: c.id,
      name: c.name || 'AiTeleMate Campaign',
      state: c.state || c.remoteState || 'unknown',
      agentId: c.agentId || null,
      agentName: c.agentName || null,
      sourceType: c.sourceType || 'manual',
      totalContacts: Number(c.totalContacts || 0),
      processedContacts: Number(c.processedContacts || 0),
      failedContacts: Number(c.failedContacts || 0),
      progressPercentage: Number(c.progressPercentage || 0),
      createdAt: c.createdAt || null,
      updatedAt: c.updatedAt || null,
    }));
  }

  async createCampaign(
    creds: VoiceProviderCredentials,
    input: {
      name: string;
      agentId: string;
      phoneNumberId?: string;
      telephonyConfigId?: string;
      customPrompt?: string;
      contacts: Array<{ name?: string; phone: string; email?: string; metadata?: Record<string, any> }>;
    }
  ) {
    if (!creds.apiKey) {
      return { ok: false, dispatchedCount: 0, failedCount: input.contacts.length, errors: ['Missing AITELEMATE_API_KEY'] };
    }
    const headers = this.headers(creds);
    const base = this.base(creds);

    // Resolve live caller ID (prioritize +919429391615 or requested phoneNumberId)
    let phoneNumberId = input.phoneNumberId || creds.defaultPhoneNumberId || undefined;
    let telephonyConfigId = input.telephonyConfigId || creds.defaultTelephonyConfigId || undefined;
    if (!phoneNumberId || !telephonyConfigId) {
      const phRes = await fetchJson(`${base}/phone-numbers`, { headers });
      const list: any[] = phRes.ok && Array.isArray(phRes.data?.data) ? phRes.data.data : [];
      const chosen =
        (phoneNumberId ? list.find((p) => p.id === phoneNumberId) : null) ||
        list.find((p) => String(p?.number || '').includes('9429391615')) ||
        list[0];
      if (chosen) {
        phoneNumberId = chosen.id;
        telephonyConfigId = telephonyConfigId || chosen.phoneConfigId;
      }
    }

    // Optional live agent prompt sync if user customized prompt before launching
    if (input.customPrompt?.trim() && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(input.agentId)) {
      await this.saveAgent(creds, {
        id: input.agentId,
        name: '__KEEP_NAME__',
        prompt: input.customPrompt.trim(),
      }).catch(() => null);
    }

    let dispatchedCount = 0;
    let failedCount = 0;
    const callIds: string[] = [];
    const errors: string[] = [];

    // Dispatch contacts cleanly in micro-batches of 3 via AiTeleMate POST /calls
    for (let i = 0; i < input.contacts.length; i += 3) {
      const chunk = input.contacts.slice(i, i + 3);
      const results = await Promise.all(
        chunk.map(async (c) => {
          const toNumber = normalizePhoneE164(c.phone);
          if (!toNumber || toNumber.length < 10) {
            return { ok: false, error: `Invalid phone: ${c.phone}` };
          }
          const payload: Record<string, any> = {
            to_number: toNumber,
            agent_id: input.agentId,
            request_id: crypto.randomUUID(),
            ...(phoneNumberId ? { phone_number_id: phoneNumberId } : {}),
            ...(telephonyConfigId ? { telephony_configuration_id: telephonyConfigId } : {}),
          };
          const res = await fetchJson(`${base}/calls`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
          if (!res.ok) {
            return { ok: false, error: `${toNumber}: ${res.data?.message || `HTTP ${res.status}`}` };
          }
          const callObj = res.data?.data || res.data;
          return { ok: true, callId: callObj?.id || callObj?.callId || callObj?.requestId || payload.request_id };
        })
      );

      for (const r of results) {
        if (r.ok) {
          dispatchedCount++;
          if (r.callId) callIds.push(String(r.callId));
        } else {
          failedCount++;
          if (r.error && errors.length < 5) errors.push(r.error);
        }
      }
    }

    return {
      ok: dispatchedCount > 0,
      campaign: {
        id: `camp-${crypto.randomUUID().slice(0, 8)}`,
        name: input.name,
        phoneNumberId,
        telephonyConfigId,
        callIds,
      },
      dispatchedCount,
      failedCount,
      errors: errors.length ? errors : undefined,
    };
  }

  async listKnowledgeBase(creds: VoiceProviderCredentials): Promise<NormalizedKnowledgeDoc[]> {
    if (!creds.apiKey) return [];
    const res = await fetchJson(`${this.base(creds)}/knowledge-base`, { headers: this.headers(creds) });
    const items: any[] = res.ok ? res.data?.data?.items || res.data?.data || [] : [];
    return items.map((d) => ({
      id: d.id,
      name: d.name || d.title || 'Knowledge Doc',
      mimeType: d.mimeType || null,
      fileSizeBytes: d.fileSizeBytes ? Number(d.fileSizeBytes) : null,
      status: d.status || 'indexed',
      vectorChunks: Number(d.vectorChunks || d.chunksCount || 1),
      fileUrl: d.fileUrl || d.url || null,
      usedBy: Array.isArray(d.usedBy) ? d.usedBy : [],
      createdAt: d.createdAt || null,
    }));
  }

  async addKnowledgeText(creds: VoiceProviderCredentials, input: { title: string; content?: string; url?: string }) {
    if (!creds.apiKey) return { ok: false, error: 'Missing AITELEMATE_API_KEY' };
    const res = await fetchJson(`${this.base(creds)}/knowledge-base`, {
      method: 'POST',
      headers: this.headers(creds),
      body: JSON.stringify({
        name: input.title,
        title: input.title,
        content: input.content || '',
        url: input.url || undefined,
      }),
    });
    if (!res.ok) return { ok: false, error: res.data?.message || `HTTP ${res.status}` };
    return { ok: true, doc: res.data?.data || res.data };
  }

  async listLeads(creds: VoiceProviderCredentials, limit = 50): Promise<NormalizedVoiceLead[]> {
    if (!creds.apiKey) return [];
    const res = await fetchJson(`${this.base(creds)}/leads?perPage=${limit}`, { headers: this.headers(creds) });
    const items: any[] = res.ok ? res.data?.data?.items || res.data?.data || [] : [];
    return items.map((l) => ({
      id: l.id,
      callId: l.callId || null,
      contactId: l.contactId || null,
      name: l.name || null,
      phone: l.phone || null,
      email: l.email || null,
      stage: l.stage || 'new',
      aiCategory: l.aiCategory || 'warm',
      leadScore: Number(l.leadScore || 0),
      sentiment: l.sentiment || null,
      aiSummary: l.aiSummary || null,
      aiNextAction: l.aiNextAction || null,
      createdAt: l.createdAt || null,
    }));
  }

  async triggerSingleCall(
    creds: VoiceProviderCredentials,
    input: { phone: string; agentId: string; customerName?: string; phoneNumberId?: string; telephonyConfigId?: string; metadata?: Record<string, any> }
  ) {
    const res = await this.createCampaign(creds, {
      name: `Single Call (${input.customerName || input.phone})`,
      agentId: input.agentId,
      phoneNumberId: input.phoneNumberId,
      telephonyConfigId: input.telephonyConfigId,
      contacts: [{ name: input.customerName, phone: input.phone, metadata: input.metadata }],
    });
    return { ok: res.ok, call: res.campaign, error: res.errors?.[0] };
  }
}

export class DummyVoiceProviderAdapter implements AiVoiceProviderAdapter {
  readonly providerId: VoiceProviderId = 'MOCK_DUMMY';

  async getOverview(creds: VoiceProviderCredentials) {
    return {
      connected: true,
      phoneNumbers: [
        {
          id: 'dummy-caller-01',
          phoneConfigId: 'dummy-cfg-01',
          label: `${creds.providerLabel} (+910000000000)`,
          number: '+910000000000',
          provider: 'dummy_sandbox',
        },
      ],
      analytics: emptyAnalytics(),
    };
  }

  async listCalls(): Promise<NormalizedVoiceCall[]> {
    return [];
  }

  async getCallDetail(): Promise<NormalizedVoiceCall | null> {
    return null;
  }

  async listAgents(): Promise<NormalizedVoiceAgent[]> {
    return [];
  }

  async saveAgent(_creds: VoiceProviderCredentials, input: { id?: string; name: string; callType?: string; useCase?: string; prompt: string }) {
    return {
      ok: true,
      agent: {
        id: input.id || `lp-agent-${crypto.randomUUID().slice(0, 8)}`,
        name: input.name,
        callType: input.callType || 'outbound',
        useCase: input.useCase || 'Failed Checkout Recovery',
        prompt: input.prompt,
      },
    };
  }

  async listCampaigns(): Promise<NormalizedVoiceCampaign[]> {
    return [];
  }

  async createCampaign(
    _creds: VoiceProviderCredentials,
    input: {
      name: string;
      agentId: string;
      contacts: Array<{ name?: string; phone: string; email?: string; metadata?: Record<string, any> }>;
    }
  ) {
    return {
      ok: true,
      campaign: { id: `sim-camp-${crypto.randomUUID().slice(0, 8)}`, name: input.name, simulated: true },
      dispatchedCount: input.contacts.length,
      failedCount: 0,
    };
  }

  async listKnowledgeBase(): Promise<NormalizedKnowledgeDoc[]> {
    return [];
  }

  async addKnowledgeText(_creds: VoiceProviderCredentials, input: { title: string; content?: string; url?: string }) {
    return { ok: true, doc: { id: `lp-kb-${Date.now()}`, name: input.title } };
  }

  async listLeads(): Promise<NormalizedVoiceLead[]> {
    return [];
  }

  async triggerSingleCall(_creds: VoiceProviderCredentials, input: { phone: string; agentId: string; customerName?: string }) {
    return {
      ok: true,
      call: {
        id: `sim-call-${Date.now()}`,
        toNumber: input.phone,
        status: 'simulated_safe_no_call',
        message: 'DUMMY MODE: Call simulated locally — 0 real calls dialed.',
      },
    };
  }
}

export function getAdapterForProvider(providerId: VoiceProviderId): AiVoiceProviderAdapter {
  if (providerId === 'AITELEMATE') return new AiTelemateProviderAdapter();
  if (providerId === 'MOCK_DUMMY') return new DummyVoiceProviderAdapter();
  return new DummyVoiceProviderAdapter(); // All external live REST calls forced through safe dummy adapter until live mode is enabled
}
