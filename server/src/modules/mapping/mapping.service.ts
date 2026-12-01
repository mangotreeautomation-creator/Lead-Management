import { eq, and, sql, desc } from 'drizzle-orm';
import { db } from '../../database/client';
import {
  dataMappingRules,
  paymentOrders,
  capturedPayments,
  metaCampaigns,
  trackingParameters,
  categories,
  landingPages,
} from '../../database/schema/index';
import { BadRequestError, NotFoundError } from '../../utils/errors';

export interface MappingSuggestion {
  sourceType: 'RAZORPAY' | 'META_ADS';
  ruleType: 'NOTE_KEY' | 'DESCRIPTION_MATCH' | 'CAMPAIGN_REGEX' | 'UTM_MATCH';
  sourcePattern: string;
  suggestedTargetField: string;
  suggestedTargetValue: string;
  sampleCount: number;
  confidence: number;
}

export class MappingService {
  /**
   * List all mapping rules for a tenant
   */
  async listRules(tenantId: string) {
    return db
      .select()
      .from(dataMappingRules)
      .where(eq(dataMappingRules.tenantId, tenantId))
      .orderBy(desc(dataMappingRules.createdAt));
  }

  /**
   * Save or update a mapping rule
   */
  async saveRule(tenantId: string, rule: {
    sourceType: 'RAZORPAY' | 'META_ADS';
    ruleType: 'NOTE_KEY' | 'DESCRIPTION_MATCH' | 'CAMPAIGN_REGEX' | 'UTM_MATCH';
    sourcePattern: string;
    targetField: string;
    targetValue: string;
    confidence?: number;
    isApproved?: boolean;
  }) {
    const [saved] = await db
      .insert(dataMappingRules)
      .values({
        tenantId,
        sourceType: rule.sourceType,
        ruleType: rule.ruleType,
        sourcePattern: rule.sourcePattern,
        targetField: rule.targetField,
        targetValue: rule.targetValue,
        confidence: (rule.confidence || 1.0).toFixed(2),
        isApproved: rule.isApproved ?? true,
      })
      .returning();

    return saved;
  }

  /**
   * Delete a mapping rule
   */
  async deleteRule(tenantId: string, ruleId: string) {
    const [deleted] = await db
      .delete(dataMappingRules)
      .where(and(eq(dataMappingRules.id, ruleId), eq(dataMappingRules.tenantId, tenantId)))
      .returning();

    if (!deleted) throw new NotFoundError('Mapping rule not found', 'RULE_NOT_FOUND');
    return { success: true, message: 'Rule deleted successfully' };
  }

  /**
   * Analyze historical Razorpay payment notes and suggest mapping rules
   */
  async analyzeRazorpaySuggestions(tenantId: string): Promise<MappingSuggestion[]> {
    const suggestions: MappingSuggestion[] = [];

    // Query distinct notes sample from payment orders
    const orders = await db
      .select({ notes: paymentOrders.notes })
      .from(paymentOrders)
      .where(sql`${paymentOrders.notes} IS NOT NULL`)
      .limit(200);

    const keyFrequencies: Record<string, { values: Record<string, number>; count: number }> = {};

    for (const order of orders) {
      if (order.notes && typeof order.notes === 'object') {
        for (const [key, val] of Object.entries(order.notes)) {
          if (!val) continue;
          const valStr = String(val).trim();
          if (!keyFrequencies[key]) {
            keyFrequencies[key] = { values: {}, count: 0 };
          }
          keyFrequencies[key].count += 1;
          keyFrequencies[key].values[valStr] = (keyFrequencies[key].values[valStr] || 0) + 1;
        }
      }
    }

    for (const [key, data] of Object.entries(keyFrequencies)) {
      if (key.toLowerCase().includes('route') || key.toLowerCase().includes('landing')) {
        for (const [val, count] of Object.entries(data.values)) {
          suggestions.push({
            sourceType: 'RAZORPAY',
            ruleType: 'NOTE_KEY',
            sourcePattern: `notes.${key}=${val}`,
            suggestedTargetField: 'route',
            suggestedTargetValue: val.startsWith('/') ? val : `/${val}`,
            sampleCount: count,
            confidence: 0.95,
          });
        }
      } else if (key.toLowerCase().includes('lang')) {
        for (const [val, count] of Object.entries(data.values)) {
          suggestions.push({
            sourceType: 'RAZORPAY',
            ruleType: 'NOTE_KEY',
            sourcePattern: `notes.${key}=${val}`,
            suggestedTargetField: 'language',
            suggestedTargetValue: val.toUpperCase(),
            sampleCount: count,
            confidence: 0.98,
          });
        }
      } else if (key.toLowerCase().includes('product') || key.toLowerCase().includes('plan')) {
        for (const [val, count] of Object.entries(data.values)) {
          suggestions.push({
            sourceType: 'RAZORPAY',
            ruleType: 'NOTE_KEY',
            sourcePattern: `notes.${key}=${val}`,
            suggestedTargetField: 'product',
            suggestedTargetValue: val,
            sampleCount: count,
            confidence: 0.92,
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * Analyze Meta advertising campaigns and suggest category/funnel mapping rules
   */
  async analyzeMetaSuggestions(tenantId: string): Promise<MappingSuggestion[]> {
    const suggestions: MappingSuggestion[] = [];

    const campaigns = await db
      .select({ name: metaCampaigns.name, objective: metaCampaigns.objective })
      .from(metaCampaigns)
      .limit(100);

    const patterns: Record<string, { matches: number; suggestedCategory: string }> = {
      webinar: { matches: 0, suggestedCategory: 'Webinar Funnel' },
      consult: { matches: 0, suggestedCategory: 'Direct Consultancy' },
      report: { matches: 0, suggestedCategory: 'Digital Reports & Products' },
      palm: { matches: 0, suggestedCategory: 'Palmistry & Astrology' },
      vastu: { matches: 0, suggestedCategory: 'Vastu Shastra Services' },
      lead: { matches: 0, suggestedCategory: 'Top-of-Funnel Leads' },
    };

    for (const c of campaigns) {
      const lower = c.name.toLowerCase();
      for (const [keyword, info] of Object.entries(patterns)) {
        if (lower.includes(keyword)) {
          info.matches += 1;
        }
      }
    }

    for (const [keyword, info] of Object.entries(patterns)) {
      if (info.matches > 0) {
        suggestions.push({
          sourceType: 'META_ADS',
          ruleType: 'CAMPAIGN_REGEX',
          sourcePattern: `.*${keyword}.*`,
          suggestedTargetField: 'category',
          suggestedTargetValue: info.suggestedCategory,
          sampleCount: info.matches,
          confidence: 0.88,
        });
      }
    }

    return suggestions;
  }

  /**
   * Apply approved rules to metadata payload
   */
  async applyRules(tenantId: string, sourceType: 'RAZORPAY' | 'META_ADS', payload: Record<string, any>) {
    const rules = await db
      .select()
      .from(dataMappingRules)
      .where(and(eq(dataMappingRules.tenantId, tenantId), eq(dataMappingRules.sourceType, sourceType), eq(dataMappingRules.isApproved, true)));

    const mapped: Record<string, string> = {};

    for (const rule of rules) {
      if (rule.ruleType === 'NOTE_KEY') {
        const [k, expectedVal] = rule.sourcePattern.replace('notes.', '').split('=');
        if (payload[k] && (!expectedVal || String(payload[k]).toLowerCase() === expectedVal.toLowerCase())) {
          mapped[rule.targetField] = rule.targetValue;
        }
      } else if (rule.ruleType === 'CAMPAIGN_REGEX') {
        const campaignName = payload.campaignName || payload.utmCampaign || '';
        if (new RegExp(rule.sourcePattern, 'i').test(campaignName)) {
          mapped[rule.targetField] = rule.targetValue;
        }
      }
    }

    return mapped;
  }

  /**
   * Unified mapping suggestions combining Razorpay payment notes and Meta campaign patterns
   */
  async getSuggestedMappings(tenantId: string): Promise<Array<MappingSuggestion & { suggestedTarget: string }>> {
    const [rzp, meta] = await Promise.all([
      this.analyzeRazorpaySuggestions(tenantId),
      this.analyzeMetaSuggestions(tenantId),
    ]);
    return [...rzp, ...meta].map((s) => ({
      ...s,
      suggestedTarget: s.suggestedTargetValue || s.suggestedTargetField,
    }));
  }

  /**
   * Save mapping rule alias
   */
  async saveMappingRule(tenantId: string, rule: {
    sourceType: 'RAZORPAY' | 'META_ADS';
    ruleType: 'NOTE_KEY' | 'DESCRIPTION_MATCH' | 'CAMPAIGN_REGEX' | 'UTM_MATCH';
    sourcePattern: string;
    targetField: string;
    targetValue: string;
    confidence?: number;
    isApproved?: boolean;
  }) {
    return this.saveRule(tenantId, rule);
  }
}

export const mappingService = new MappingService();
