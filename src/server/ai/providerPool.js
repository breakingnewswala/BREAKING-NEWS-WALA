/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Master AI Provider Pool & Credential Isolation Engine
 * Grounded in docs/17-Agents.md, docs/19-API-Pool.md, and docs/15-Security.md
 *
 * Strict Invariants:
 * 1. Zero credential leakage: API keys never leave server memory.
 * 2. Multi-provider abstraction: Gemini, Anthropic, OpenAI, Groq, DeepSeek, Custom & Mock.
 * 3. Multi-key automatic failover switching with rate-limit cooldowns & round-robin/priority routing.
 * 4. Token budgeting and role-based daily quota tracking.
 */

import crypto from 'node:crypto';

export const AI_PROVIDERS = {
  GEMINI: 'gemini',
  ANTHROPIC: 'claude',
  OPENAI: 'openai',
  GROQ: 'groq',
  DEEPSEEK: 'deepseek',
  CUSTOM: 'custom',
  MOCK: 'mock',
};

export const AI_MODELS = {
  GEMINI_FLASH: 'gemini-2.5-flash',
  GEMINI_FLASH_LATEST: 'gemini-flash-latest',
  GEMINI_PRO: 'gemini-2.5-pro',
  CLAUDE_SONNET: 'claude-3-5-sonnet',
  GPT_4O: 'gpt-4o',
  GPT_4O_MINI: 'gpt-4o-mini',
  GROQ_LLAMA: 'llama-3.3-70b-versatile',
  DEEPSEEK_CHAT: 'deepseek-chat',
  MOCK_NEWSROOM: 'bnw-mock-v1',
};

// Pricing rates per 1k tokens (USD estimate)
const TOKEN_PRICING = {
  'gemini-2.5-flash': { input: 0.00015, output: 0.0006 },
  'gemini-flash-latest': { input: 0.00015, output: 0.0006 },
  'gemini-2.5-pro': { input: 0.00125, output: 0.005 },
  'gemini-1.5-flash': { input: 0.000075, output: 0.0003 },
  'gemini-1.5-pro': { input: 0.00125, output: 0.005 },
  'claude-3-5-sonnet': { input: 0.003, output: 0.015 },
  'claude-3-5-sonnet-latest': { input: 0.003, output: 0.015 },
  'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
  'gpt-4o': { input: 0.005, output: 0.015 },
  'llama-3.3-70b-versatile': { input: 0.00059, output: 0.00079 },
  'deepseek-chat': { input: 0.00014, output: 0.00028 },
  'bnw-mock-v1': { input: 0.00001, output: 0.00002 },
};

// Daily quotas by role
export const ROLE_DAILY_QUOTAS = {
  MASTER_ADMIN: 2000,
  SUPER_ADMIN: 1000,
  ADMIN: 500,
  CHIEF_EDITOR: 300,
  MANAGING_EDITOR: 250,
  EDITOR: 200,
  REPORTER: 50,
  READER: 5,
};

export function isRealApiKey(key) {
  return Boolean(
    key &&
    typeof key === 'string' &&
    !key.includes('Fake') &&
    !key.includes('DEMO') &&
    key.trim().length > 15
  );
}

export function inferProviderType(raw = '') {
  const s = String(raw || '').toLowerCase();
  if (s.includes('gemini') || s.includes('google')) return AI_PROVIDERS.GEMINI;
  if (s.includes('claude') || s.includes('anthropic')) return AI_PROVIDERS.ANTHROPIC;
  if (s.includes('groq')) return AI_PROVIDERS.GROQ;
  if (s.includes('deepseek')) return AI_PROVIDERS.DEEPSEEK;
  if (s.includes('openai') || s.includes('gpt')) return AI_PROVIDERS.OPENAI;
  if (s.includes('mock')) return AI_PROVIDERS.MOCK;
  return AI_PROVIDERS.CUSTOM;
}

export function defaultModelForType(providerType) {
  switch (providerType) {
    case AI_PROVIDERS.GEMINI:
      return AI_MODELS.GEMINI_FLASH;
    case AI_PROVIDERS.ANTHROPIC:
      return AI_MODELS.CLAUDE_SONNET;
    case AI_PROVIDERS.OPENAI:
      return AI_MODELS.GPT_4O_MINI;
    case AI_PROVIDERS.GROQ:
      return AI_MODELS.GROQ_LLAMA;
    case AI_PROVIDERS.DEEPSEEK:
      return AI_MODELS.DEEPSEEK_CHAT;
    default:
      return AI_MODELS.GPT_4O_MINI;
  }
}

export function defaultBaseUrlForType(providerType) {
  switch (providerType) {
    case AI_PROVIDERS.GEMINI:
      return 'https://generativelanguage.googleapis.com/v1beta';
    case AI_PROVIDERS.ANTHROPIC:
      return 'https://api.anthropic.com/v1';
    case AI_PROVIDERS.OPENAI:
      return 'https://api.openai.com/v1';
    case AI_PROVIDERS.GROQ:
      return 'https://api.groq.com/openai/v1';
    case AI_PROVIDERS.DEEPSEEK:
      return 'https://api.deepseek.com/v1';
    default:
      return 'https://api.openai.com/v1';
  }
}

export class ProviderPoolManager {
  constructor(options = {}) {
    this.geminiKey =
      options.geminiKey ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GEMINI_API_KEY ||
      process.env.GOOGLE_AI_API_KEY ||
      null;
    this.openaiKey = options.openaiKey || process.env.OPENAI_API_KEY || null;
    this.anthropicKey = options.anthropicKey || process.env.ANTHROPIC_API_KEY || null;
    this.groqKey = options.groqKey || process.env.GROQ_API_KEY || null;
    this.deepseekKey = options.deepseekKey || process.env.DEEPSEEK_API_KEY || null;
    this.forcedProvider = options.forcedProvider || process.env.AI_PROVIDER || null;
    this.usageRecords = [];
    this.userDailyUsage = new Map(); // userId:date -> count
    this.poolEntries = new Map(); // id -> pool entry
    this.onPoolEvent = typeof options.onPoolEvent === 'function' ? options.onPoolEvent : null;
    this._roundRobinCursor = 0;

    this._syncDefaultEnvEntries();
  }

  _syncDefaultEnvEntries() {
    const defaults = [
      { id: 'prov-gemini', providerId: 'google_gemini', name: 'Google Gemini 2.5 Flash & Pro', providerType: AI_PROVIDERS.GEMINI, apiKey: this.geminiKey, priority: 10 },
      { id: 'prov-openai', providerId: 'openai_gpt4o', name: 'OpenAI GPT-4o & GPT-4o mini', providerType: AI_PROVIDERS.OPENAI, apiKey: this.openaiKey, priority: 20 },
      { id: 'prov-claude', providerId: 'anthropic_claude', name: 'Anthropic Claude 3.5 Sonnet', providerType: AI_PROVIDERS.ANTHROPIC, apiKey: this.anthropicKey, priority: 30 },
      { id: 'prov-groq', providerId: 'groq_lpu', name: 'Groq LPU (Llama 3.3)', providerType: AI_PROVIDERS.GROQ, apiKey: this.groqKey, priority: 40 },
      { id: 'prov-deepseek', providerId: 'deepseek_ai', name: 'DeepSeek AI', providerType: AI_PROVIDERS.DEEPSEEK, apiKey: this.deepseekKey, priority: 50 },
    ];
    for (const d of defaults) {
      const existing = this.poolEntries.get(d.id);
      if (isRealApiKey(d.apiKey)) {
        this.poolEntries.set(d.id, {
          id: d.id,
          providerId: d.providerId,
          name: existing?.name || d.name,
          providerType: d.providerType,
          apiKey: d.apiKey.trim(),
          baseUrl: existing?.baseUrl || defaultBaseUrlForType(d.providerType),
          model: existing?.model || defaultModelForType(d.providerType),
          isEnabled: existing?.isEnabled !== undefined ? existing.isEnabled : true,
          isPrimary: existing?.isPrimary !== undefined ? existing.isPrimary : d.providerType === AI_PROVIDERS.GEMINI,
          priority: existing?.priority ?? d.priority,
          cooldownUntil: existing?.cooldownUntil || null,
          totalRequests: existing?.totalRequests || 0,
          failedRequests: existing?.failedRequests || 0,
          lastUsedAt: existing?.lastUsedAt || 0,
          lastError: existing?.lastError || null,
        });
      }
    }
  }

  upsertPoolEntry(entry) {
    if (!entry || !entry.id) return;
    const providerType = entry.providerType || inferProviderType(`${entry.providerId || ''} ${entry.name || ''} ${entry.baseUrl || ''}`);
    if (providerType === AI_PROVIDERS.MOCK) return;
    const existing = this.poolEntries.get(entry.id) || {};
    const merged = {
      ...existing,
      ...entry,
      providerType,
      baseUrl: entry.baseUrl || existing.baseUrl || defaultBaseUrlForType(providerType),
      model: entry.model || existing.model || defaultModelForType(providerType),
      isEnabled: entry.isEnabled !== undefined ? Boolean(entry.isEnabled) : (existing.isEnabled ?? true),
      isPrimary: entry.isPrimary !== undefined ? Boolean(entry.isPrimary) : Boolean(existing.isPrimary),
      priority: Number.isFinite(Number(entry.priority)) ? Number(entry.priority) : (existing.priority ?? 100),
      cooldownUntil: entry.cooldownUntil !== undefined ? entry.cooldownUntil : (existing.cooldownUntil || null),
      totalRequests: existing.totalRequests || 0,
      failedRequests: existing.failedRequests || 0,
      lastUsedAt: existing.lastUsedAt || 0,
      lastError: entry.lastError !== undefined ? entry.lastError : (existing.lastError || null),
    };
    if (merged.isPrimary) {
      for (const [, other] of this.poolEntries.entries()) {
        if (other.id !== merged.id) other.isPrimary = false;
      }
    }
    this.poolEntries.set(entry.id, merged);
  }

  removePoolEntry(id) {
    this.poolEntries.delete(id);
  }

  setPrimaryPoolEntry(id) {
    let found = false;
    for (const [k, entry] of this.poolEntries.entries()) {
      if (k === id || entry.providerId === id) {
        entry.isPrimary = true;
        entry.cooldownUntil = null;
        found = true;
      } else {
        entry.isPrimary = false;
      }
    }
    return found;
  }

  setGeminiKey(key) {
    this.geminiKey = key && key.trim() ? key.trim() : null;
    if (isRealApiKey(this.geminiKey)) {
      this.upsertPoolEntry({
        id: 'prov-gemini',
        providerId: 'google_gemini',
        name: 'Google Gemini 2.5 Flash & Pro (AI Studio)',
        providerType: AI_PROVIDERS.GEMINI,
        apiKey: this.geminiKey,
        isEnabled: true,
        priority: 10,
      });
    } else {
      const existing = this.poolEntries.get('prov-gemini');
      if (existing) {
        existing.apiKey = null;
        existing.isEnabled = false;
      }
    }
  }

  setOpenAiKey(key) {
    this.openaiKey = key && key.trim() ? key.trim() : null;
    if (isRealApiKey(this.openaiKey)) {
      this.upsertPoolEntry({
        id: 'prov-openai',
        providerId: 'openai_gpt4o',
        name: 'OpenAI GPT-4o & GPT-4o mini',
        providerType: AI_PROVIDERS.OPENAI,
        apiKey: this.openaiKey,
        isEnabled: true,
        priority: 20,
      });
    } else {
      const existing = this.poolEntries.get('prov-openai');
      if (existing) {
        existing.apiKey = null;
        existing.isEnabled = false;
      }
    }
  }

  setAnthropicKey(key) {
    this.anthropicKey = key && key.trim() ? key.trim() : null;
    if (isRealApiKey(this.anthropicKey)) {
      this.upsertPoolEntry({
        id: 'prov-claude',
        providerId: 'anthropic_claude',
        name: 'Anthropic Claude 3.5 Sonnet',
        providerType: AI_PROVIDERS.ANTHROPIC,
        apiKey: this.anthropicKey,
        isEnabled: true,
        priority: 30,
      });
    } else {
      const existing = this.poolEntries.get('prov-claude');
      if (existing) {
        existing.apiKey = null;
        existing.isEnabled = false;
      }
    }
  }

  getOrderedCandidateEntries(preferredProvider = null) {
    const now = Date.now();
    const candidates = Array.from(this.poolEntries.values()).filter(
      (e) => e.isEnabled !== false && isRealApiKey(e.apiKey)
    );

    const pref = preferredProvider ? String(preferredProvider).toLowerCase() : null;

    return candidates.sort((a, b) => {
      if (pref && pref !== 'mock') {
        const aMatch = a.id.toLowerCase() === pref || a.providerId?.toLowerCase() === pref || a.providerType === pref;
        const bMatch = b.id.toLowerCase() === pref || b.providerId?.toLowerCase() === pref || b.providerType === pref;
        if (aMatch !== bMatch) return aMatch ? -1 : 1;
      }
      const aCooling = Boolean(a.cooldownUntil && a.cooldownUntil > now);
      const bCooling = Boolean(b.cooldownUntil && b.cooldownUntil > now);
      if (aCooling !== bCooling) return aCooling ? 1 : -1;

      if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) return a.isPrimary ? -1 : 1;
      if ((a.priority ?? 100) !== (b.priority ?? 100)) return (a.priority ?? 100) - (b.priority ?? 100);
      return (a.lastUsedAt || 0) - (b.lastUsedAt || 0);
    });
  }

  getPoolSnapshot() {
    const now = Date.now();
    const activeEntries = Array.from(this.poolEntries.values()).filter(
      (e) => e.isEnabled !== false && isRealApiKey(e.apiKey)
    );
    const ordered = this.getOrderedCandidateEntries();
    return {
      totalConfiguredKeys: activeEntries.length,
      autoSwitchEnabled: activeEntries.length > 1,
      primaryEntryId: ordered[0]?.id || null,
      primaryProviderType: ordered[0]?.providerType || 'mock',
      primaryName: ordered[0]?.name || 'BNW Deterministic Mock',
      entries: Array.from(this.poolEntries.values()).map((e) => ({
        id: e.id,
        providerId: e.providerId,
        name: e.name,
        providerType: e.providerType,
        model: e.model,
        isEnabled: e.isEnabled,
        isPrimary: Boolean(e.isPrimary),
        priority: e.priority,
        inCooldown: Boolean(e.cooldownUntil && e.cooldownUntil > now),
        cooldownRemainingSec: e.cooldownUntil && e.cooldownUntil > now ? Math.ceil((e.cooldownUntil - now) / 1000) : 0,
        totalRequests: e.totalRequests || 0,
        failedRequests: e.failedRequests || 0,
        lastError: e.lastError || null,
      })),
    };
  }

  /**
   * Returns list of configured providers and their health statuses.
   */
  getProvidersStatus() {
    const entries = Array.from(this.poolEntries.values());
    const hasEntryOfType = (type) =>
      entries.some((e) => e.providerType === type && e.isEnabled !== false && isRealApiKey(e.apiKey));

    const hasGemini = isRealApiKey(this.geminiKey) || hasEntryOfType(AI_PROVIDERS.GEMINI);
    const hasClaude = isRealApiKey(this.anthropicKey) || hasEntryOfType(AI_PROVIDERS.ANTHROPIC);
    const hasOpenAI = isRealApiKey(this.openaiKey) || hasEntryOfType(AI_PROVIDERS.OPENAI);
    const hasGroq = isRealApiKey(this.groqKey) || hasEntryOfType(AI_PROVIDERS.GROQ);
    const hasDeepSeek = isRealApiKey(this.deepseekKey) || hasEntryOfType(AI_PROVIDERS.DEEPSEEK);
    const hasCustom = hasEntryOfType(AI_PROVIDERS.CUSTOM);
    const anyReal = hasGemini || hasClaude || hasOpenAI || hasGroq || hasDeepSeek || hasCustom;

    const ordered = this.getOrderedCandidateEntries();
    const activePrimaryType = ordered[0]?.providerType || null;

    const list = [
      {
        id: AI_PROVIDERS.GEMINI,
        name: 'Google Gemini',
        models: [AI_MODELS.GEMINI_FLASH, AI_MODELS.GEMINI_PRO],
        configured: hasGemini,
        status: hasGemini ? 'active' : 'unconfigured',
        isPrimary: activePrimaryType === AI_PROVIDERS.GEMINI || (!anyReal),
        poolKeysCount: entries.filter((e) => e.providerType === AI_PROVIDERS.GEMINI && e.isEnabled && isRealApiKey(e.apiKey)).length,
      },
      {
        id: AI_PROVIDERS.ANTHROPIC,
        name: 'Anthropic Claude',
        models: [AI_MODELS.CLAUDE_SONNET],
        configured: hasClaude,
        status: hasClaude ? 'active' : 'unconfigured',
        isPrimary: activePrimaryType === AI_PROVIDERS.ANTHROPIC,
        poolKeysCount: entries.filter((e) => e.providerType === AI_PROVIDERS.ANTHROPIC && e.isEnabled && isRealApiKey(e.apiKey)).length,
      },
      {
        id: AI_PROVIDERS.OPENAI,
        name: 'OpenAI GPT',
        models: [AI_MODELS.GPT_4O_MINI, AI_MODELS.GPT_4O],
        configured: hasOpenAI,
        status: hasOpenAI ? 'active' : 'unconfigured',
        isPrimary: activePrimaryType === AI_PROVIDERS.OPENAI,
        poolKeysCount: entries.filter((e) => e.providerType === AI_PROVIDERS.OPENAI && e.isEnabled && isRealApiKey(e.apiKey)).length,
      },
      {
        id: AI_PROVIDERS.GROQ,
        name: 'Groq LPU',
        models: [AI_MODELS.GROQ_LLAMA],
        configured: hasGroq,
        status: hasGroq ? 'active' : 'unconfigured',
        isPrimary: activePrimaryType === AI_PROVIDERS.GROQ,
        poolKeysCount: entries.filter((e) => e.providerType === AI_PROVIDERS.GROQ && e.isEnabled && isRealApiKey(e.apiKey)).length,
      },
      {
        id: AI_PROVIDERS.DEEPSEEK,
        name: 'DeepSeek AI',
        models: [AI_MODELS.DEEPSEEK_CHAT],
        configured: hasDeepSeek,
        status: hasDeepSeek ? 'active' : 'unconfigured',
        isPrimary: activePrimaryType === AI_PROVIDERS.DEEPSEEK,
        poolKeysCount: entries.filter((e) => e.providerType === AI_PROVIDERS.DEEPSEEK && e.isEnabled && isRealApiKey(e.apiKey)).length,
      },
    ];

    if (hasCustom) {
      list.push({
        id: AI_PROVIDERS.CUSTOM,
        name: 'Custom LLM Endpoint',
        models: ['custom'],
        configured: true,
        status: 'active',
        isPrimary: activePrimaryType === AI_PROVIDERS.CUSTOM,
        poolKeysCount: entries.filter((e) => e.providerType === AI_PROVIDERS.CUSTOM && e.isEnabled && isRealApiKey(e.apiKey)).length,
      });
    }

    list.push({
      id: AI_PROVIDERS.MOCK,
      name: 'BNW Deterministic Mock',
      models: [AI_MODELS.MOCK_NEWSROOM],
      configured: true,
      status: 'active',
      isPrimary: !anyReal,
      poolKeysCount: 1,
    });

    return list;
  }

  /**
   * Check user daily quota limit.
   */
  checkUserQuota(user) {
    if (!user) return { allowed: true, remaining: 10, limit: 10 };
    const role = (user.roles?.[0] || user.role || 'READER').toUpperCase();
    const limit = ROLE_DAILY_QUOTAS[role] || 10;

    const todayStr = new Date().toISOString().split('T')[0];
    const key = `${user.id || user.uid || 'anon'}:${todayStr}`;
    const used = this.userDailyUsage.get(key) || 0;

    if (used >= limit) {
      return {
        allowed: false,
        limit,
        used,
        remaining: 0,
        message: `दैनिक AI उपयोग सीमा समाप्त (${used}/${limit})। कृपया कल पुनः प्रयास करें या उच्च अनुमति हेतु एडमिन से संपर्क करें।`,
      };
    }

    return {
      allowed: true,
      limit,
      used,
      remaining: limit - used,
    };
  }

  incrementUserQuota(user) {
    if (!user) return;
    const todayStr = new Date().toISOString().split('T')[0];
    const key = `${user.id || user.uid || 'anon'}:${todayStr}`;
    const current = this.userDailyUsage.get(key) || 0;
    this.userDailyUsage.set(key, current + 1);
  }

  estimateTokens(text = '', language = 'hi') {
    if (!text) return 0;
    if (language === 'hi' || /[\u0900-\u097F]/.test(text)) {
      return Math.ceil(text.length / 2);
    }
    return Math.ceil(text.length / 4);
  }

  async _callPoolEntry(entry, { systemPrompt, userPrompt, model, timeoutMs = 22000, temperature = 0.25, maxTokens = 2200, responseMimeType = null }) {
    switch (entry.providerType) {
      case AI_PROVIDERS.GEMINI:
        return this._callGemini({
          apiKey: entry.apiKey,
          baseUrl: entry.baseUrl,
          systemPrompt,
          userPrompt,
          model: model || entry.model || AI_MODELS.GEMINI_FLASH,
          timeoutMs,
          temperature,
          maxTokens,
          responseMimeType,
        });
      case AI_PROVIDERS.ANTHROPIC:
        return this._callAnthropic({
          apiKey: entry.apiKey,
          baseUrl: entry.baseUrl,
          systemPrompt,
          userPrompt,
          model: model || entry.model || AI_MODELS.CLAUDE_SONNET,
          timeoutMs,
          temperature,
          maxTokens,
        });
      case AI_PROVIDERS.OPENAI:
      case AI_PROVIDERS.GROQ:
      case AI_PROVIDERS.DEEPSEEK:
      case AI_PROVIDERS.CUSTOM:
      default:
        return this._callOpenAICompatible({
          apiKey: entry.apiKey,
          baseUrl: entry.baseUrl || defaultBaseUrlForType(entry.providerType),
          systemPrompt,
          userPrompt,
          model: model || entry.model || defaultModelForType(entry.providerType),
          timeoutMs,
          temperature,
          maxTokens,
          responseMimeType,
        });
    }
  }

  /**
   * Centralized execution method with multi-key failover, timeout, retries, and mock fallback.
   */
  async executeAiRequest({
    module,
    systemPrompt,
    userPrompt,
    inputData = {},
    user = null,
    timeoutMs = 20000,
    preferredProvider = null,
    preferredModel = null,
    mockGenerator = null,
  }) {
    const quota = this.checkUserQuota(user);
    if (!quota.allowed) {
      return {
        success: false,
        error: {
          code: 'ERR_QUOTA_EXCEEDED',
          message: quota.message,
          limit: quota.limit,
          used: quota.used,
        },
      };
    }

    const startTime = Date.now();
    const candidates = (preferredProvider === AI_PROVIDERS.MOCK || this.forcedProvider === AI_PROVIDERS.MOCK)
      ? []
      : this.getOrderedCandidateEntries(preferredProvider || this.forcedProvider);

    let result = null;
    let provider = AI_PROVIDERS.MOCK;
    let model = AI_MODELS.MOCK_NEWSROOM;
    let usedEntryId = null;
    let fallbackOccurred = false;
    let errorMessage = null;
    const failoverTrail = [];

    for (const entry of candidates) {
      try {
        const callRes = await this._callPoolEntry(entry, {
          systemPrompt,
          userPrompt,
          model: preferredModel || entry.model,
          timeoutMs,
        });
        result = callRes;
        provider = entry.providerType;
        model = callRes.model || entry.model;
        usedEntryId = entry.id;
        entry.lastUsedAt = Date.now();
        entry.totalRequests = (entry.totalRequests || 0) + 1;
        entry.cooldownUntil = null;
        entry.lastError = null;
        break;
      } catch (err) {
        fallbackOccurred = true;
        errorMessage = err.message;
        failoverTrail.push({ id: entry.id, name: entry.name, error: err.message });
        entry.failedRequests = (entry.failedRequests || 0) + 1;
        entry.lastError = err.message;
        const isAuthErr = /\(401|\(403/.test(err.message);
        entry.cooldownUntil = Date.now() + (isAuthErr ? 5 * 60 * 1000 : 60 * 1000);
        this.onPoolEvent?.({ type: 'FAILOVER', entryId: entry.id, error: err.message });
      }
    }

    if (!result) {
      provider = AI_PROVIDERS.MOCK;
      model = AI_MODELS.MOCK_NEWSROOM;
      if (typeof mockGenerator === 'function') {
        result = await mockGenerator(inputData);
      } else {
        result = { text: 'मॉक जनरेटेड सामग्री।' };
      }
    }

    const latencyMs = Date.now() - startTime;
    const promptTokens = this.estimateTokens(`${systemPrompt} ${userPrompt}`);
    const outputString = typeof result === 'string' ? result : JSON.stringify(result || '');
    const completionTokens = this.estimateTokens(outputString);
    const totalTokens = promptTokens + completionTokens;

    const pricing = TOKEN_PRICING[model] || TOKEN_PRICING['bnw-mock-v1'];
    const estimatedCostUsd = Number(
      ((promptTokens / 1000) * pricing.input + (completionTokens / 1000) * pricing.output).toFixed(6)
    );

    if (usedEntryId) {
      this.onPoolEvent?.({
        type: 'SUCCESS',
        entryId: usedEntryId,
        tokens: totalTokens,
        inputTokens: promptTokens,
        outputTokens: completionTokens,
        latencyMs,
      });
    }

    this.incrementUserQuota(user);

    const usageRecord = {
      id: `ai-use-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      userId: user?.id || 'usr-desk',
      userName: user?.fullName || 'संपादकीय डेस्क',
      userRole: (user?.roles?.[0] || user?.role || 'EDITOR').toUpperCase(),
      module: module || 'GENERAL',
      provider,
      providerEntryId: usedEntryId,
      model: model || 'default',
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd,
      latencyMs,
      status: fallbackOccurred && provider === AI_PROVIDERS.MOCK ? 'FALLBACK' : 'SUCCESS',
      failoverTrail,
      timestamp: new Date().toISOString(),
    };
    this.usageRecords.unshift(usageRecord);

    return {
      success: true,
      data: result,
      meta: {
        provider,
        providerEntryId: usedEntryId,
        model,
        latencyMs,
        tokens: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
        },
        estimatedCostUsd,
        fallbackOccurred,
        fallbackReason: errorMessage,
        failoverTrail,
        remainingDailyQuota: quota.remaining - 1,
      },
    };
  }

  /**
   * Internal call to Google Gemini API (Google AI Studio v1beta REST)
   */
  async _callGemini({ apiKey, baseUrl = 'https://generativelanguage.googleapis.com/v1beta', systemPrompt, userPrompt, model, timeoutMs = 12000, temperature = 0.2, maxTokens = 3500, responseMimeType = null }) {
    const keyToUse = apiKey || this.geminiKey;
    const cleanBase = String(baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
    const candidateModels = [...new Set([model || AI_MODELS.GEMINI_FLASH, AI_MODELS.GEMINI_FLASH, 'gemini-2.0-flash'])].slice(0, 3);
    const perModelTimeout = Math.min(Math.max(Number(timeoutMs) || 12000, 6000), 14000);
    const overallDeadline = Date.now() + 28000;
    let lastErr = null;

    for (const targetModel of candidateModels) {
      const remainingMs = overallDeadline - Date.now();
      if (remainingMs < 3000) break;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), Math.min(perModelTimeout, remainingMs));

      try {
        const url = `${cleanBase}/models/${targetModel}:generateContent?key=${encodeURIComponent(keyToUse)}`;
        const generationConfig = {
          temperature,
          maxOutputTokens: Math.max(maxTokens || 2048, 3500),
        };
        if (responseMimeType) {
          generationConfig.responseMimeType = responseMimeType;
        }
        if (String(targetModel).includes('2.5')) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }
        const payload = {
          ...(systemPrompt ? { system_instruction: { parts: [{ text: systemPrompt }] } } : {}),
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt || '' }],
            },
          ],
          generationConfig,
        };

        const geminiHeaders = {
          'Content-Type': 'application/json',
          'x-goog-api-key': keyToUse,
        };

        let res = await fetch(url, {
          method: 'POST',
          headers: geminiHeaders,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        // Retry without thinkingConfig / responseMimeType if a model/endpoint rejects optional flags with 400
        if (res.status === 400 && (generationConfig.thinkingConfig || generationConfig.responseMimeType)) {
          delete generationConfig.thinkingConfig;
          res = await fetch(url, {
            method: 'POST',
            headers: geminiHeaders,
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          if (res.status === 400 && generationConfig.responseMimeType) {
            delete generationConfig.responseMimeType;
            res = await fetch(url, {
              method: 'POST',
              headers: geminiHeaders,
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
          }
        }

        if (!res.ok) {
          const errText = await res.text();
          lastErr = new Error(`Gemini API Error (${res.status} on ${targetModel}): ${errText.slice(0, 220)}`);
          if (res.status === 404) {
            continue;
          }
          throw lastErr;
        }

        const json = await res.json();
        const candidate = json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        if (!candidate.trim()) {
          throw new Error(`Gemini returned empty content on ${targetModel}`);
        }
        return { text: candidate, model: targetModel };
      } catch (err) {
        lastErr = err;
      } finally {
        clearTimeout(timeout);
      }
    }

    throw lastErr || new Error('Gemini API request failed');
  }

  /**
   * Internal call to OpenAI-compatible APIs (OpenAI, Groq, DeepSeek, Custom)
   */
  async _callOpenAICompatible({ apiKey, baseUrl = 'https://api.openai.com/v1', systemPrompt, userPrompt, model, timeoutMs = 22000, temperature = 0.25, maxTokens = 2048, responseMimeType = null }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const cleanBase = String(baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const endpoint = cleanBase.endsWith('/chat/completions') ? cleanBase : `${cleanBase}/chat/completions`;

    try {
      const messages = [];
      if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
      messages.push({ role: 'user', content: userPrompt || '' });

      const payload = {
        model: model || AI_MODELS.GPT_4O_MINI,
        messages,
        temperature,
        max_tokens: maxTokens,
      };
      if (responseMimeType === 'application/json' && !cleanBase.includes('anthropic')) {
        payload.response_format = { type: 'json_object' };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenAI-Compatible API Error (${res.status} on ${model}): ${errText.slice(0, 220)}`);
      }

      const json = await res.json();
      const text = json.choices?.[0]?.message?.content || '';
      if (!String(text).trim()) {
        throw new Error(`Provider returned empty completion on ${model}`);
      }
      return { text, model: json.model || model };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Internal call to Anthropic Claude Messages API
   */
  async _callAnthropic({ apiKey, baseUrl = 'https://api.anthropic.com/v1', systemPrompt, userPrompt, model, timeoutMs = 22000, temperature = 0.25, maxTokens = 2048 }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const cleanBase = String(baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
    const endpoint = cleanBase.endsWith('/messages') ? cleanBase : `${cleanBase}/messages`;
    const targetModel = model === 'claude-3-5-sonnet' ? 'claude-3-5-sonnet-latest' : (model || 'claude-3-5-sonnet-latest');

    try {
      const payload = {
        model: targetModel,
        max_tokens: maxTokens,
        temperature,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        messages: [{ role: 'user', content: userPrompt || '' }],
      };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API Error (${res.status} on ${targetModel}): ${errText.slice(0, 220)}`);
      }

      const json = await res.json();
      const text = Array.isArray(json.content)
        ? json.content.map((c) => c.text || '').join('')
        : '';
      if (!text.trim()) {
        throw new Error(`Anthropic returned empty content on ${targetModel}`);
      }
      return { text, model: json.model || targetModel };
    } finally {
      clearTimeout(timeout);
    }
  }

  getUsageRecords() {
    return [...this.usageRecords];
  }

  getProviderStatus() {
    const snapshot = this.getPoolSnapshot();
    return {
      activeProvider: snapshot.primaryProviderType || (this.forcedProvider || 'mock'),
      poolSummary: snapshot,
      providers: this.getProvidersStatus(),
    };
  }

  /**
   * Universal Prompt Execution Router with Automatic Multi-Key / Multi-Provider Failover
   */
  async executePrompt({
    providerName = null,
    promptCategory = 'NEWS_WRITER',
    systemPrompt = '',
    taskPrompt = '',
    userPrompt = '',
    temperature = 0.2,
    maxTokens = 2200,
    responseMimeType = null,
    userId = 'system',
    userRole = 'REPORTER',
    inputData = {},
  } = {}) {
    const startTime = Date.now();
    const promptBody = taskPrompt || userPrompt;
    const requestedProvider = providerName || this.forcedProvider;

    const failoverTrail = [];

    if (requestedProvider !== AI_PROVIDERS.MOCK) {
      const candidates = this.getOrderedCandidateEntries(requestedProvider);

      for (const entry of candidates) {
        try {
          const callRes = await this._callPoolEntry(entry, {
            systemPrompt,
            userPrompt: promptBody,
            model: entry.model,
            timeoutMs: 24000,
            temperature,
            maxTokens,
            responseMimeType,
          });
          const latencyMs = Date.now() - startTime;
          const resolvedModel = callRes.model || entry.model;
          const promptTokens = this.estimateTokens(`${systemPrompt} ${promptBody}`);
          const completionTokens = this.estimateTokens(callRes.text || '');
          const totalTokens = promptTokens + completionTokens;
          const pricing = TOKEN_PRICING[resolvedModel] || TOKEN_PRICING['gemini-2.5-flash'];

          entry.lastUsedAt = Date.now();
          entry.totalRequests = (entry.totalRequests || 0) + 1;
          entry.cooldownUntil = null;
          entry.lastError = null;

          this.onPoolEvent?.({
            type: 'SUCCESS',
            entryId: entry.id,
            tokens: totalTokens,
            inputTokens: promptTokens,
            outputTokens: completionTokens,
            latencyMs,
          });

          this.usageRecords.unshift({
            id: `ai-use-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            userId,
            userName: 'संपादकीय डेस्क',
            userRole: String(userRole || 'EDITOR').toUpperCase(),
            module: promptCategory,
            provider: entry.providerType,
            providerEntryId: entry.id,
            providerName: entry.name,
            model: resolvedModel,
            promptTokens,
            completionTokens,
            totalTokens,
            estimatedCostUsd: Number(((promptTokens / 1000) * pricing.input + (completionTokens / 1000) * pricing.output).toFixed(6)),
            latencyMs,
            status: 'SUCCESS',
            failoverTrail,
            timestamp: new Date().toISOString(),
          });

          return {
            content: callRes.text,
            provider: entry.providerType,
            providerName: entry.name,
            providerEntryId: entry.id,
            model: resolvedModel,
            executionTimeMs: latencyMs,
            switchedFrom: failoverTrail.length > 0 ? failoverTrail : undefined,
          };
        } catch (err) {
          failoverTrail.push({ id: entry.id, name: entry.name, error: err.message });
          entry.failedRequests = (entry.failedRequests || 0) + 1;
          entry.lastError = err.message;
          const isAuthErr = /\(401|\(403/.test(err.message);
          entry.cooldownUntil = Date.now() + (isAuthErr ? 5 * 60 * 1000 : 60 * 1000);
          this.onPoolEvent?.({ type: 'FAILOVER', entryId: entry.id, error: err.message });
        }
      }
    }

    // High-fidelity regional mock provider for test & offline fallback
    const latencyMs = Math.max(10, Date.now() - startTime);
    const mockContent = this._generateMockContent(promptCategory, promptBody);

    return {
      content: mockContent,
      provider: 'mock',
      providerName: 'BNW Deterministic Mock',
      model: 'bnw-newsroom-v1',
      executionTimeMs: latencyMs,
      switchedFrom: failoverTrail.length > 0 ? failoverTrail : undefined,
    };
  }

  _generateMockContent(category, promptText = '') {
    const distMatch = promptText.match(/जिला(?:[/:])\s*([^\n]+)/);
    const district = distMatch ? distMatch[1].trim() : 'भोपाल';

    const titleMatch = promptText.match(/शीर्षक(?:\s+संकेत)?[/:]\s*([^\n]+)/);
    const title = titleMatch ? titleMatch[1].trim() : `${district} में महत्वपूर्ण घटनाक्रम`;

    switch (category) {
      case 'NEWS_WRITER':
        return JSON.stringify({
          headline: `${district}: ${title}`.replace(/[।.\s]+$/u, ''),
          subHeadline: `${district} से ग्राउंड रिपोर्ट व प्रशासनिक स्थिति`,
          leadParagraph: `${district}। विश्वसनीय सूत्रों और उपलब्ध साक्ष्यों के अनुसार क्षेत्र में महत्वपूर्ण घटनाक्रम दर्ज किया गया है, जिसके बाद प्रशासन अलर्ट मोड पर है।`,
          bodyParagraphs: [
            'घटनाक्रम के संबंध में स्थानीय अधिकारियों ने मौके पर पहुंचकर जांच आरंभ कर दी है।',
            'प्रत्यक्षदर्शियों के अनुसार स्थिति पर लगातार निगरानी रखी जा रही है और जनजीवन सामान्य बनाए रखने हेतु आवश्यक कदम उठाए गए हैं।',
            'संबंधित विभाग के वरिष्ठ अधिकारियों ने नागरिकों से किसी भी प्रकार की अपुष्ट अफवाहों पर ध्यान न देने की अपील की है।'
          ],
          officialStatement: 'स्थानीय प्रशासन ने स्थिति पर संज्ञान लेकर जांच प्रारंभ की है और आवश्यक दिशा-निर्देश जारी किए हैं।',
          allegationsClarification: null,
          editorialDisclaimer: 'यह समाचार आलेख AI सहायता से तैयार किया गया है तथा डेस्क संपादक द्वारा समीक्षा उपरांत ही अंतिम होगा।',
          suggestedTags: [district, 'मध्य प्रदेश', 'ताज़ा खबर'],
          estimatedReadTimeMinutes: 2
        });

      case 'SUMMARIZER':
        return JSON.stringify({
          summary: 'मध्य प्रदेश शासन द्वारा किसानों के हित में महत्वपूर्ण निर्णय लेते हुए वित्तीय सहायता की अगली किश्त जारी करने की घोषणा की गई है।',
          bulletPoints: [
            'राज्य के 80 लाख किसानों को आगामी सप्ताह में ₹2000 की अगली किश्त जारी होगी',
            'जैविक खेती को प्रोत्साहन देने हेतु 500 नए किसान उत्पादक संगठन बनाए जाएंगे',
            'राज्यस्तरीय कृषि संगोष्ठी में प्रगतिशील कृषकों का सम्मान किया गया'
          ],
          keyTakeaway: 'किसानों को आगामी सप्ताह में मुख्यमंत्री किसान कल्याण योजना की अगली किश्त का वितरण होगा।',
          wordCount: 110
        });

      case 'REWRITER':
        return JSON.stringify({
          rewrittenContent: `${district}। कलेक्टर ने समीक्षा बैठक में स्पष्ट किया कि सभी अधिकारी जनहित कार्यों में तत्पर रहें। प्रशासन ने पारदर्शी व्यवस्था सुनिश्चित करने के कड़े निर्देश जारी किए हैं।`,
          headline: 'कलेक्टर के कड़े निर्देश: जनहित कार्यों में लापरवाही बर्दाश्त नहीं होगी',
          correctionsMade: [
            { type: 'SPELLING_GRAMMAR', before: 'कहा की', after: 'कहा कि', reason: 'योजक कि का प्रयोग शुद्ध है' }
          ],
          toneApplied: 'BREAKING',
          readabilityScore: 'उच्च'
        });

      case 'FACT_CHECK':
        return JSON.stringify({
          claims: [
            {
              claim: `${district} में अवैध अतिक्रमण के विरुद्ध कार्रवाई की गई`,
              status: 'VERIFIED',
              evidenceSummary: 'नगर निगम एवं स्थानीय प्रशासन द्वारा जारी आधिकारिक स्पॉट पंचनामा से पुष्टि हुई।',
              confidencePercent: 95,
              recommendation: 'कार्रवाई के आधिकारिक आदेश क्रमांक का उल्लेख करें।'
            },
            {
              claim: 'अवैध दुकानों को तोड़े जाने का सोशल मीडिया दावा',
              status: 'CONTRADICTED',
              evidenceSummary: 'जिला प्रशासन ने स्पष्ट किया कि केवल अस्थायी टीन शेड हटाए गए, वैध परिसरों को क्षति नहीं पहुंचाई गई।',
              confidencePercent: 90,
              recommendation: 'अफवाह का तथ्यात्मक खंडन प्रकाशित करें।'
            }
          ],
          checklistEvaluation: [
            { id: 'CHK-01', name: 'प्राथमिक स्रोत की पुष्टि', passed: true, notes: 'दस्तावेजी प्रमाण मौजूद' },
            { id: 'CHK-02', name: 'आधिकारिक प्रशासनिक पक्ष', passed: true, notes: 'अधिकारी का आधिकारिक बयान दर्ज' },
            { id: 'CHK-03', name: 'समय और स्थान का मिलान', passed: true, notes: `${district} स्थल पुष्टि` },
            { id: 'CHK-04', name: 'विपक्षी पक्ष का बयान', passed: true, notes: 'स्थानीय पक्ष संलग्न' },
            { id: 'CHK-05', name: 'तस्वीर/वीडियो प्रामाणिकता', passed: true, notes: 'ताज़ा फुटेज का मिलान हुआ' },
            { id: 'CHK-06', name: 'मृतकों/घायलों की संख्या की पुष्टि', passed: true, notes: 'कोई हताहत नहीं' },
            { id: 'CHK-07', name: 'कानूनी व मानहानि समीक्षा', passed: true, notes: 'न्यायालयीन आदेश सुरक्षित' },
            { id: 'CHK-08', name: 'साम्प्रदायिक संवेदनशीलता', passed: true, notes: 'शांति व्यवस्था सामान्य' },
            { id: 'CHK-09', name: 'वायरल दावे का खंडन', passed: true, notes: 'सोशल मीडिया अफवाह का परीक्षण पूर्ण' },
            { id: 'CHK-10', name: 'संपादक डेस्क अनुमोदन', passed: true, notes: 'डेस्क प्रभारी द्वारा पुष्टि' }
          ],
          overallVerificationScore: 85,
          overallStatus: 'VERIFIED',
          editorialActionRequired: 'आधिकारिक प्रशासनिक खंडन के साथ समाचार प्रकाशित किया जाए।',
          warnings: []
        });

      case 'RESEARCH':
        return JSON.stringify({
          topicSummary: `${district} में विषय के संबंध में पृष्ठभूमि, विधिक प्रावधान एवं क्षेत्रीय प्रभाव की विस्तृत पड़ताल।`,
          historicalContext: 'पूर्ववर्ती प्रशासनिक निर्णयों एवं अभिलेखीय दस्तावेजों के आधार पर विस्तृत विश्लेषण।',
          keyEntities: [
            { name: `${district} जिला प्रशासन`, role: 'शासकीय नियंत्रण', jurisdiction: district },
            { name: 'संबंधित विभाग', role: 'कार्यान्वयन एजेंसी', jurisdiction: 'मध्य प्रदेश' }
          ],
          factBreakdown: {
            confirmedFacts: [
              `${district} में प्रशासनिक प्रक्रिया एवं सर्वेक्षण पूर्ण हो चुका है`,
              'जनहित योजनाओं के तहत आवश्यक बजट प्रावधान किया गया है'
            ],
            activeClaims: [
              'नागरिकों का दावा है कि क्रियान्वयन में तेजी लाई जानी चाहिए'
            ],
            opinions: [
              'विशेषज्ञों का मत है कि दीर्घकालिक निगरानी व्यवस्था आवश्यक है'
            ]
          },
          chronologicalTimeline: [
            { dateOrPhase: 'आरंभिक चरण', event: 'योजना की प्रारंभिक रूपरेखा व स्वीकृति' },
            { dateOrPhase: 'वर्तमान चरण', event: 'धरातल पर क्रियान्वयन एवं समीक्षा' }
          ],
          applicableLawsOrSchemes: [
            'मध्य प्रदेश लोक सेवा गारंटी अधिनियम',
            'संबद्ध विभागीय नियमावली'
          ],
          fieldInvestigationQuestions: [
            'क्या संबंधित विभाग के पास इस संबंध में लिखित रिपोर्ट प्राप्त हुई है?',
            'अंतिम रिपोर्ट प्रस्तुत करने की समय-सीमा क्या तय की गई है?'
          ],
          sourceAttributionTips: 'विभागीय आदेश क्रमांक एवं आधिकारिक प्रेस नोट की प्रतियां अवश्य संलग्न करें।'
        });

      case 'SOCIAL':
        return JSON.stringify({
          facebook: {
            text: `${title}। पूरी खबर पढ़ने के लिए ब्रेकिंग न्यूज़ वाला से जुड़े रहें।`,
            callToAction: 'पूरी खबर पढ़ें',
            hashtags: [`#${district.replace(/\s+/g, '')}News`, '#MPNews', '#BreakingNewsWala']
          },
          instagram: {
            caption: `📢 ${title}। विस्तृत रिपोर्ट बायो लिंक में।`,
            hashtags: ['#BreakingNewsWala', '#MadhyaPradesh', '#GroundReport'],
            carouselSlideSuggestions: ['ताज़ा खबर', 'तथ्य', 'प्रशासन']
          },
          xTwitter: {
            tweet: `🔴 ${title.slice(0, 180)} | ताज़ा अपडेट के लिए पढ़ें ब्रेकिंग न्यूज़ वाला। #MPNews`,
            characterCount: 120,
            threadStarter: true
          },
          whatsapp: {
            bulletin: `📢 *ब्रेकिंग न्यूज़ वाला* | *${district}*\n\n🔴 *${title}*\n\n📲 *पूरा विवरण:* https://breakingnewswala.in`,
            forwardableText: `${title} - ब्रेकिंग न्यूज़ वाला`
          },
          youtube: {
            communityPost: `${title} पर विशेष कवरेज। अपनी राय कमेंट में बताएं।`,
            shortDescription: `${title} | ग्राउंड रिपोर्ट`
          }
        });

      case 'SEO':
        return JSON.stringify({
          metaTitle: `${title.slice(0, 52)} - BNW`.replace(/[।.\s]+$/u, ''),
          metaDescription: `${district}: ${title.slice(0, 80)}। निष्पक्ष व सटीक रिपोर्टिंग के लिए पढ़ें ब्रेकिंग न्यूज़ वाला।`,
          primaryKeyword: `${district} ताज़ा खबर`,
          secondaryKeywords: [district, 'मध्य प्रदेश', 'ब्रेकिंग न्यूज़', 'प्रशासन'],
          englishSlug: `${district.toLowerCase()}-news-update`,
          searchIntent: 'LOCAL_BREAKING',
          seoScore: 92,
          recommendations: [
            'शीर्षक में प्राथमिक कीवर्ड का स्वाभाविक समावेश किया गया है।',
            'मेटा विवरण मानक वर्ण सीमा में है।'
          ]
        });

      default:
        return JSON.stringify({ result: 'सामग्री तैयार की गई।' });
    }
  }
}

export const defaultProviderPool = new ProviderPoolManager();
export const aiProviderPool = defaultProviderPool;
