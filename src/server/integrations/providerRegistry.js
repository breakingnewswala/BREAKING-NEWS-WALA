/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Central API Provider Registry, Multi-Key Pool Vault, Rate Limiter & Cost Controller
 * Grounded in docs/19-API-Pool.md and docs/20-Integrations.md
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { CANONICAL_SEED_PROVIDERS } from './constants.js';
import {
  aiProviderPool,
  isRealApiKey,
  inferProviderType,
  defaultModelForType,
  defaultBaseUrlForType,
} from '../ai/providerPool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENV_FILE_PATH = path.resolve(__dirname, '../../../.env');
const VAULT_FILE_PATH = path.resolve(__dirname, '../../../data/api_pool_vault.enc.json');

function getVaultKeyCandidates() {
  const secrets = [
    process.env.BNW_VAULT_SECRET,
    process.env.JWT_SECRET,
    'bnw_dev_jwt_hmac_secret_key_2026',
  ].filter(Boolean);
  return [...new Set(secrets.map((s) => String(s)))].map((s) =>
    crypto.createHash('sha256').update(s).digest()
  );
}

function getVaultKey() {
  return getVaultKeyCandidates()[0];
}

function encryptSecret(plaintext) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecret(payload) {
  const [ivHex, tagHex, dataHex] = String(payload || '').split(':');
  if (!ivHex || !tagHex || !dataHex) return null;
  for (const key of getVaultKeyCandidates()) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
      return dec.toString('utf8');
    } catch {
      // Try next secret candidate
    }
  }
  return null;
}

export class ProviderRegistry {
  constructor(adapter) {
    this.adapter = adapter;
    this.memoryProviders = new Map();
    this.credentialVault = new Map(); // providerId -> plaintext secret (RAM-only, never sent to client)
    this.init();
    this._bindPoolTelemetry();
  }

  _bindPoolTelemetry() {
    aiProviderPool.onPoolEvent = (evt) => {
      if (!evt || !evt.entryId) return;
      const prov = this.findProvider(evt.entryId);
      if (!prov) return;
      if (evt.type === 'SUCCESS') {
        prov.dailyQuotaUsed = (prov.dailyQuotaUsed || 0) + (evt.tokens || 0);
        prov.monthlyQuotaUsed = (prov.monthlyQuotaUsed || 0) + (evt.tokens || 0);
        prov.avgLatencyMs = evt.latencyMs ? Math.round(((prov.avgLatencyMs || evt.latencyMs) + evt.latencyMs) / 2) : prov.avgLatencyMs;
        prov.healthStatus = 'healthy';
        prov.connectionStatus = 'connected';
        prov.lastSuccessfulRequestAt = new Date().toISOString();
        prov.lastErrorMessage = null;
        prov.updatedAt = new Date().toISOString();
      } else if (evt.type === 'FAILOVER') {
        prov.healthStatus = 'degraded';
        prov.lastFailedRequestAt = new Date().toISOString();
        prov.lastErrorMessage = evt.error || 'Failover triggered';
        prov.updatedAt = new Date().toISOString();
      }
    };
  }

  _loadVaultRecords() {
    if (process.env.NODE_ENV === 'test') return {};
    try {
      if (!fs.existsSync(VAULT_FILE_PATH)) return {};
      const parsed = JSON.parse(fs.readFileSync(VAULT_FILE_PATH, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  _persistVaultRecords() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      const dir = path.dirname(VAULT_FILE_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const out = {};
      for (const [id, prov] of this.memoryProviders.entries()) {
        if (prov.category !== 'ai_services') continue;
        const secret = this.credentialVault.get(id);
        out[id] = {
          meta: this.sanitizeProviderForClient(prov),
          encryptedSecret: secret ? encryptSecret(secret) : null,
        };
      }
      fs.writeFileSync(VAULT_FILE_PATH, JSON.stringify(out, null, 2), 'utf8');
    } catch (e) {
      console.warn('[ProviderRegistry] Vault persist warning:', e.message);
    }
  }

  _syncEntryToPool(prov) {
    if (!prov || prov.category !== 'ai_services') return;
    const providerType = prov.providerType || inferProviderType(`${prov.providerId || ''} ${prov.name || ''} ${prov.baseUrl || ''}`);
    if (providerType === 'mock') return;
    const secret = this.credentialVault.get(prov.id) || null;

    if (isRealApiKey(secret)) {
      aiProviderPool.upsertPoolEntry({
        id: prov.id,
        providerId: prov.providerId,
        name: prov.name,
        providerType,
        apiKey: secret,
        baseUrl: prov.baseUrl || defaultBaseUrlForType(providerType),
        model: prov.model || defaultModelForType(providerType),
        isEnabled: prov.isEnabled !== false,
        isPrimary: Boolean(prov.isPrimary),
        priority: prov.priority ?? 100,
      });
    } else {
      aiProviderPool.removePoolEntry(prov.id);
    }
  }

  async syncFromPersistence(force = false) {
    if (process.env.NODE_ENV === 'test' || !this.adapter?.getApiProviders) return;
    const now = Date.now();
    if (!force && this._lastSyncAt && now - this._lastSyncAt < 10000) return;
    this._lastSyncAt = now;
    try {
      const stored = await this.adapter.getApiProviders();
      if (!Array.isArray(stored)) return;
      for (const rec of stored) {
        if (!rec || !rec.id) continue;
        const existing = this.memoryProviders.get(rec.id);
        const existingSecret = this.credentialVault.get(rec.id) || null;
        const decrypted = rec.encryptedSecret ? decryptSecret(rec.encryptedSecret) : null;
        const merged = { ...(existing || {}), ...rec };
        delete merged.encryptedSecret;
        const effectiveSecret = isRealApiKey(decrypted) ? decrypted : (isRealApiKey(existingSecret) ? existingSecret : null);
        if (effectiveSecret) {
          this.credentialVault.set(rec.id, effectiveSecret);
          merged.maskedCredential = this.maskSecret(effectiveSecret);
          merged.configStatus = 'configured';
          merged.connectionStatus = merged.isEnabled !== false ? 'connected' : 'disabled';
          if (merged.id === 'prov-gemini' || merged.providerId === 'google_gemini') {
            aiProviderPool.setGeminiKey(effectiveSecret);
          } else if (merged.id === 'prov-openai' || merged.providerId === 'openai_gpt4o') {
            aiProviderPool.setOpenAiKey(effectiveSecret);
          } else if (merged.id === 'prov-claude' || merged.providerId === 'anthropic_claude') {
            aiProviderPool.setAnthropicKey(effectiveSecret);
          }
        } else if (existing?.maskedCredential && !merged.maskedCredential) {
          merged.maskedCredential = existing.maskedCredential;
        }
        this.memoryProviders.set(rec.id, merged);
        this._syncEntryToPool(merged);
      }
    } catch {
      // Non-fatal fallback
    }
  }

  getPersistenceRecord(id) {
    const prov = this.findProvider(id);
    if (!prov) return null;
    const sanitized = this.sanitizeProviderForClient(prov);
    const secret = this.credentialVault.get(prov.id);
    if (prov.category === 'ai_services' && isRealApiKey(secret)) {
      sanitized.encryptedSecret = encryptSecret(secret);
    }
    return sanitized;
  }

  init() {
    for (const p of CANONICAL_SEED_PROVIDERS) {
      const copy = { ...p };
      let key = null;
      if (p.providerId === 'google_gemini') {
        key = process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || null;
        copy.providerType = 'gemini';
        copy.model = copy.model || defaultModelForType('gemini');
      } else if (p.providerId === 'openai_gpt4o') {
        key = process.env.OPENAI_API_KEY || null;
        copy.providerType = 'openai';
        copy.model = copy.model || defaultModelForType('openai');
      } else if (p.providerId === 'anthropic_claude') {
        key = process.env.ANTHROPIC_API_KEY || null;
        copy.providerType = 'claude';
        copy.model = copy.model || defaultModelForType('claude');
      }

      if (isRealApiKey(key)) {
        this.credentialVault.set(p.id, key.trim());
        copy.maskedCredential = this.maskSecret(key.trim());
        copy.configStatus = 'configured';
        copy.connectionStatus = 'connected';
        copy.healthStatus = 'healthy';
        if (p.providerId === 'google_gemini') {
          copy.isPrimary = true;
          copy.priority = 10;
          aiProviderPool.setGeminiKey(key.trim());
        } else if (p.providerId === 'openai_gpt4o') {
          copy.priority = 20;
          aiProviderPool.setOpenAiKey(key.trim());
        } else if (p.providerId === 'anthropic_claude') {
          copy.priority = 30;
          aiProviderPool.setAnthropicKey(key.trim());
        }
      } else if (p.providerId === 'mock_local') {
        copy.maskedCredential = p.maskedCredential || 'mock_..._000';
        copy.configStatus = 'configured';
        copy.connectionStatus = 'connected';
        copy.healthStatus = 'healthy';
      } else {
        copy.maskedCredential = null;
        copy.configStatus = 'pending_configuration';
        copy.connectionStatus = 'pending_authorization';
        copy.healthStatus = 'unknown';
      }
      this.memoryProviders.set(p.id, copy);
    }

    // Restore persisted multi-key AI pool entries from encrypted vault (non-test mode)
    const vault = this._loadVaultRecords();
    for (const [id, entry] of Object.entries(vault)) {
      if (!entry || !entry.meta) continue;
      const existing = this.memoryProviders.get(id);
      const decrypted = entry.encryptedSecret ? decryptSecret(entry.encryptedSecret) : null;
      const merged = { ...(existing || {}), ...entry.meta, id };
      if (isRealApiKey(decrypted)) {
        this.credentialVault.set(id, decrypted);
        merged.maskedCredential = this.maskSecret(decrypted);
        merged.configStatus = 'configured';
        merged.connectionStatus = merged.isEnabled !== false ? 'connected' : 'disabled';
      }
      this.memoryProviders.set(id, merged);
      this._syncEntryToPool(merged);
    }
  }

  persistEnvKey(keyName, val) {
    // Cloud Run / Firebase App Hosting container filesystem is ephemeral; Firestore is the authoritative permanent store in production.
    if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'production') return;
    try {
      let content = '';
      if (fs.existsSync(ENV_FILE_PATH)) {
        content = fs.readFileSync(ENV_FILE_PATH, 'utf8');
      }
      const regex = new RegExp(`^${keyName}=.*$`, 'm');
      if (regex.test(content)) {
        content = content.replace(regex, `${keyName}=${val}`);
      } else {
        content = content ? `${content.trim()}\n${keyName}=${val}\n` : `${keyName}=${val}\n`;
      }
      fs.writeFileSync(ENV_FILE_PATH, content, 'utf8');
    } catch (e) {
      console.warn(`[ProviderRegistry] Could not persist ${keyName} to .env:`, e.message);
    }
  }

  maskSecret(secret) {
    if (!secret || typeof secret !== 'string') return undefined;
    const len = secret.length;
    if (len <= 8) return '****';
    const start = secret.slice(0, 6);
    const end = secret.slice(-4);
    return `${start}...${end}`;
  }

  findProvider(id) {
    if (!id) return null;
    return this.memoryProviders.get(id) || Array.from(this.memoryProviders.values()).find((p) => p.providerId === id || p.id === id) || null;
  }

  async getProviders(category) {
    await this.syncFromPersistence();
    const poolSnap = aiProviderPool.getPoolSnapshot();
    const poolById = new Map(poolSnap.entries.map((e) => [e.id, e]));
    let list = Array.from(this.memoryProviders.values()).map((p) => {
      const poolMeta = poolById.get(p.id);
      if (poolMeta) {
        return {
          ...p,
          isPrimary: poolMeta.isPrimary,
          priority: poolMeta.priority,
          model: p.model || poolMeta.model,
          providerType: p.providerType || poolMeta.providerType,
          inCooldown: poolMeta.inCooldown,
          cooldownRemainingSec: poolMeta.cooldownRemainingSec,
          totalRequests: poolMeta.totalRequests,
          failedRequests: poolMeta.failedRequests,
        };
      }
      return p;
    });
    if (category) {
      list = list.filter((p) => p.category === category);
    }
    return list.map((p) => this.sanitizeProviderForClient(p));
  }

  async getProviderById(id) {
    const prov = this.findProvider(id);
    if (!prov) return null;
    return this.sanitizeProviderForClient(prov);
  }

  sanitizeProviderForClient(prov) {
    const copy = { ...prov };
    delete copy.apiKey;
    delete copy.clientSecret;
    delete copy.rawSecret;
    delete copy.encryptedSecret;
    return copy;
  }

  async registerProvider(dto, user) {
    if (!dto.providerId || !dto.name || !dto.category) {
      throw new Error('providerId, name, and category are mandatory for provider registration');
    }

    const existingById = this.memoryProviders.get(dto.providerId);
    const existingByProvId = Array.from(this.memoryProviders.values()).find((p) => p.providerId === dto.providerId);
    let resolvedProviderId = dto.providerId;
    if (existingById || existingByProvId) {
      // Allow adding multiple keys of the same provider family (e.g. multiple Gemini/OpenAI keys) unless explicit duplicate ID collision
      if (dto.allowDuplicate !== true && dto.providerType === undefined && !String(dto.providerId).startsWith('prov-')) {
        throw new Error(`Provider with ID "${dto.providerId}" already registered`);
      }
      resolvedProviderId = `${dto.providerId}-${Date.now()}`;
    }

    const id = `prov-${resolvedProviderId.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}-${Date.now()}`;
    const providerType = dto.providerType || inferProviderType(`${resolvedProviderId} ${dto.name} ${dto.baseUrl || ''}`);
    let maskedCredential = undefined;

    if (dto.apiKey || dto.clientSecret) {
      const secret = (dto.apiKey || dto.clientSecret).trim();
      this.credentialVault.set(id, secret);
      maskedCredential = this.maskSecret(secret);
      if (providerType === 'gemini' && !isRealApiKey(aiProviderPool.geminiKey)) {
        process.env.GEMINI_API_KEY = secret;
        aiProviderPool.setGeminiKey(secret);
        this.persistEnvKey('GEMINI_API_KEY', secret);
      } else if (providerType === 'openai' && !isRealApiKey(aiProviderPool.openaiKey)) {
        process.env.OPENAI_API_KEY = secret;
        aiProviderPool.setOpenAiKey(secret);
        this.persistEnvKey('OPENAI_API_KEY', secret);
      } else if (providerType === 'claude' && !isRealApiKey(aiProviderPool.anthropicKey)) {
        process.env.ANTHROPIC_API_KEY = secret;
        aiProviderPool.setAnthropicKey(secret);
        this.persistEnvKey('ANTHROPIC_API_KEY', secret);
      }
    }

    const activeAiCount = Array.from(this.memoryProviders.values()).filter(
      (p) => p.category === 'ai_services' && p.configStatus === 'configured' && p.isEnabled
    ).length;

    const newProvider = {
      id,
      providerId: resolvedProviderId,
      providerType,
      name: dto.name,
      category: dto.category,
      model: dto.model || defaultModelForType(providerType),
      documentationUrl: dto.documentationUrl || '',
      baseUrl: dto.baseUrl || (dto.category === 'ai_services' ? defaultBaseUrlForType(providerType) : ''),
      authMethod: dto.authMethod || 'api_key',
      supportedCapabilities: dto.supportedCapabilities || [],
      requiredScopes: dto.requiredScopes || [],
      configStatus: dto.apiKey || dto.clientSecret ? 'configured' : 'pending_configuration',
      connectionStatus: dto.apiKey || dto.clientSecret ? 'connected' : 'pending_authorization',
      healthStatus: dto.apiKey || dto.clientSecret ? 'healthy' : 'unknown',
      isEnabled: dto.isEnabled !== undefined ? Boolean(dto.isEnabled) : true,
      isPrimary: dto.isPrimary !== undefined ? Boolean(dto.isPrimary) : (dto.category === 'ai_services' && activeAiCount === 0),
      priority: Number.isFinite(Number(dto.priority)) ? Number(dto.priority) : (50 + this.memoryProviders.size),
      rateLimitInfo: dto.rateLimitInfo || 'Auto-Failover Pool Tier',
      dailyQuotaLimit: dto.dailyQuotaLimit || 100000,
      dailyQuotaUsed: 0,
      monthlyQuotaLimit: dto.monthlyQuotaLimit || 3000000,
      monthlyQuotaUsed: 0,
      avgLatencyMs: 250,
      costPer1kInputTokensUsd: dto.costPer1kInputTokensUsd || 0.0001,
      costPer1kOutputTokensUsd: dto.costPer1kOutputTokensUsd || 0.0005,
      currencyRateUsdToInr: 87.5,
      maskedCredential,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (newProvider.isPrimary) {
      for (const [, p] of this.memoryProviders.entries()) {
        if (p.category === 'ai_services') p.isPrimary = false;
      }
    }

    this.memoryProviders.set(id, newProvider);
    this._syncEntryToPool(newProvider);
    this._persistVaultRecords();
    return this.sanitizeProviderForClient(newProvider);
  }

  async updateProvider(id, dto, user) {
    const prov = this.findProvider(id);
    if (!prov) return null;

    if (dto.apiKey || dto.clientSecret) {
      const secret = (dto.apiKey || dto.clientSecret).trim();
      this.credentialVault.set(prov.id, secret);
      prov.maskedCredential = this.maskSecret(secret);
      prov.configStatus = 'configured';
      prov.connectionStatus = 'connected';
      prov.healthStatus = 'healthy';
      prov.lastErrorMessage = null;

      if (prov.providerId === 'google_gemini' || prov.id === 'prov-gemini') {
        process.env.GEMINI_API_KEY = secret;
        aiProviderPool.setGeminiKey(secret);
        this.persistEnvKey('GEMINI_API_KEY', secret);
      } else if (prov.providerId === 'openai_gpt4o' || prov.id === 'prov-openai') {
        process.env.OPENAI_API_KEY = secret;
        aiProviderPool.setOpenAiKey(secret);
        this.persistEnvKey('OPENAI_API_KEY', secret);
      } else if (prov.providerId === 'anthropic_claude' || prov.id === 'prov-claude') {
        process.env.ANTHROPIC_API_KEY = secret;
        aiProviderPool.setAnthropicKey(secret);
        this.persistEnvKey('ANTHROPIC_API_KEY', secret);
      }
    }

    if (dto.name) prov.name = dto.name;
    if (dto.baseUrl) prov.baseUrl = dto.baseUrl;
    if (dto.model) prov.model = dto.model;
    if (typeof dto.isEnabled === 'boolean') prov.isEnabled = dto.isEnabled;
    if (typeof dto.isPrimary === 'boolean' && dto.isPrimary) {
      for (const [, p] of this.memoryProviders.entries()) {
        if (p.category === 'ai_services') p.isPrimary = p.id === prov.id;
      }
      aiProviderPool.setPrimaryPoolEntry(prov.id);
    }
    if (Number.isFinite(Number(dto.priority))) prov.priority = Number(dto.priority);
    if (dto.rateLimitInfo) prov.rateLimitInfo = dto.rateLimitInfo;
    if (dto.healthStatus) prov.healthStatus = dto.healthStatus;
    if (dto.dailyQuotaLimit) prov.dailyQuotaLimit = dto.dailyQuotaLimit;
    if (dto.monthlyQuotaLimit) prov.monthlyQuotaLimit = dto.monthlyQuotaLimit;

    prov.updatedAt = new Date().toISOString();
    this._syncEntryToPool(prov);
    this._persistVaultRecords();
    return this.sanitizeProviderForClient(prov);
  }

  async setPrimaryProvider(id) {
    const prov = this.findProvider(id);
    if (!prov) return null;
    for (const [, p] of this.memoryProviders.entries()) {
      if (p.category === 'ai_services') {
        p.isPrimary = p.id === prov.id;
      }
    }
    prov.isEnabled = true;
    prov.connectionStatus = 'connected';
    aiProviderPool.setPrimaryPoolEntry(prov.id);
    this._syncEntryToPool(prov);
    this._persistVaultRecords();
    return this.sanitizeProviderForClient(prov);
  }

  async toggleProvider(id, isEnabled, user) {
    const prov = this.findProvider(id);
    if (!prov) return null;
    prov.isEnabled = Boolean(isEnabled);
    prov.connectionStatus = isEnabled ? 'connected' : 'disabled';
    prov.healthStatus = isEnabled ? 'healthy' : 'disconnected';
    prov.updatedAt = new Date().toISOString();
    if (prov.providerId === 'google_gemini' || prov.id === 'prov-gemini') {
      const key = this.credentialVault.get(prov.id) || process.env.GEMINI_API_KEY || null;
      aiProviderPool.setGeminiKey(prov.isEnabled ? key : null);
    }
    this._syncEntryToPool(prov);
    this._persistVaultRecords();
    return this.sanitizeProviderForClient(prov);
  }

  async deleteProvider(id) {
    const prov = this.findProvider(id);
    if (!prov) return false;
    this.memoryProviders.delete(prov.id);
    this.credentialVault.delete(prov.id);
    aiProviderPool.removePoolEntry(prov.id);
    this._persistVaultRecords();
    return true;
  }

  async testProviderHealth(id) {
    if (typeof this.syncFromPersistence === 'function') {
      try {
        await this.syncFromPersistence();
      } catch {
        // continue with RAM state
      }
    }
    const prov = this.findProvider(id);
    if (!prov) return null;

    const apiKey = this.credentialVault.get(prov.id);
    if (!prov.isEnabled) {
      prov.healthStatus = 'degraded';
      prov.connectionStatus = 'disconnected';
      prov.lastFailedRequestAt = new Date().toISOString();
      prov.lastErrorMessage = 'प्रोवाइडर निष्क्रिय (disabled) है — पहले इसे सक्रिय करें।';
      prov.avgLatencyMs = 0;
      prov.updatedAt = new Date().toISOString();
      return this.sanitizeProviderForClient(prov);
    }

    if (prov.category === 'ai_services' && !apiKey && prov.authMethod !== 'none') {
      prov.healthStatus = 'degraded';
      prov.connectionStatus = 'unconfigured';
      prov.lastFailedRequestAt = new Date().toISOString();
      prov.lastErrorMessage = 'API Key कॉन्फ़िगर नहीं है — कृपया पहले मान्य API Key जोड़कर सहेजें।';
      prov.avgLatencyMs = 0;
      prov.updatedAt = new Date().toISOString();
      return this.sanitizeProviderForClient(prov);
    }

    const providerType = prov.providerType || inferProviderType(`${prov.providerId || ''} ${prov.name || ''} ${prov.baseUrl || ''}`);

    if (prov.category === 'ai_services' && process.env.NODE_ENV !== 'test' && apiKey) {
      const started = Date.now();
      try {
        if (providerType === 'gemini') {
          const checkRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
            {
              headers: { 'x-goog-api-key': apiKey },
              signal: AbortSignal.timeout(8000),
            }
          );
          const elapsed = Date.now() - started;
          if (!checkRes.ok) {
            const errBody = await checkRes.text();
            prov.healthStatus = 'degraded';
            prov.connectionStatus = 'error';
            prov.lastFailedRequestAt = new Date().toISOString();
            prov.lastErrorMessage = `Gemini API Key सत्यापन विफल (HTTP ${checkRes.status}): ${errBody.slice(0, 140)}`;
            prov.avgLatencyMs = elapsed;
            prov.updatedAt = new Date().toISOString();
            return this.sanitizeProviderForClient(prov);
          }
          prov.avgLatencyMs = elapsed;
        } else if (providerType === 'openai' || providerType === 'groq' || providerType === 'deepseek' || providerType === 'custom') {
          const base = String(prov.baseUrl || defaultBaseUrlForType(providerType)).replace(/\/+$/, '');
          const checkRes = await fetch(`${base}/models`, {
            headers: { Authorization: `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(8000),
          });
          const elapsed = Date.now() - started;
          if (!checkRes.ok) {
            const errBody = await checkRes.text();
            prov.healthStatus = 'degraded';
            prov.connectionStatus = 'error';
            prov.lastFailedRequestAt = new Date().toISOString();
            prov.lastErrorMessage = `${prov.name} सत्यापन विफल (HTTP ${checkRes.status}): ${errBody.slice(0, 140)}`;
            prov.avgLatencyMs = elapsed;
            prov.updatedAt = new Date().toISOString();
            return this.sanitizeProviderForClient(prov);
          }
          prov.avgLatencyMs = elapsed;
        } else if (providerType === 'claude') {
          const checkRes = await fetch('https://api.anthropic.com/v1/models', {
            headers: {
              'x-api-key': apiKey,
              'anthropic-version': '2023-06-01',
            },
            signal: AbortSignal.timeout(8000),
          });
          const elapsed = Date.now() - started;
          if (!checkRes.ok) {
            const errBody = await checkRes.text();
            prov.healthStatus = 'degraded';
            prov.connectionStatus = 'error';
            prov.lastFailedRequestAt = new Date().toISOString();
            prov.lastErrorMessage = `Claude सत्यापन विफल (HTTP ${checkRes.status}): ${errBody.slice(0, 140)}`;
            prov.avgLatencyMs = elapsed;
            prov.updatedAt = new Date().toISOString();
            return this.sanitizeProviderForClient(prov);
          }
          prov.avgLatencyMs = elapsed;
        }
        prov.healthStatus = 'healthy';
        prov.connectionStatus = 'connected';
        prov.configStatus = 'configured';
        prov.lastSuccessfulRequestAt = new Date().toISOString();
        prov.lastErrorMessage = null;
        prov.updatedAt = new Date().toISOString();
        this._syncEntryToPool(prov);
        const persistRec = this.getPersistenceRecord(prov.id) || this.sanitizeProviderForClient(prov);
        this.adapter?.saveApiProvider?.(persistRec).catch(() => {});
        return this.sanitizeProviderForClient(prov);
      } catch (err) {
        prov.healthStatus = 'degraded';
        prov.connectionStatus = 'error';
        prov.lastFailedRequestAt = new Date().toISOString();
        prov.lastErrorMessage = `${prov.name} नेटवर्क त्रुटि: ${err.message}`;
        prov.avgLatencyMs = Date.now() - started;
        prov.updatedAt = new Date().toISOString();
        return this.sanitizeProviderForClient(prov);
      }
    }

    if (prov.configStatus !== 'configured' && prov.authMethod !== 'none' && !apiKey) {
      prov.healthStatus = 'degraded';
      prov.connectionStatus = 'unconfigured';
      prov.lastFailedRequestAt = new Date().toISOString();
      prov.lastErrorMessage = 'क्रेडेंशियल कॉन्फ़िगर नहीं हैं।';
      prov.avgLatencyMs = 0;
      prov.updatedAt = new Date().toISOString();
      return this.sanitizeProviderForClient(prov);
    }

    prov.healthStatus = 'healthy';
    prov.connectionStatus = 'connected';
    prov.lastSuccessfulRequestAt = new Date().toISOString();
    prov.lastErrorMessage = null;
    prov.avgLatencyMs = prov.avgLatencyMs || 120;
    prov.updatedAt = new Date().toISOString();

    return this.sanitizeProviderForClient(prov);
  }

  async recordUsage(providerId, { tokens = 0, inputTokens = 0, outputTokens = 0, latencyMs = 200, success = true }) {
    const prov = this.memoryProviders.get(providerId) || Array.from(this.memoryProviders.values()).find((p) => p.providerId === providerId);
    if (!prov) return;

    prov.dailyQuotaUsed = (prov.dailyQuotaUsed || 0) + tokens;
    prov.monthlyQuotaUsed = (prov.monthlyQuotaUsed || 0) + tokens;
    prov.avgLatencyMs = Math.round(((prov.avgLatencyMs || 250) + latencyMs) / 2);

    if (success) {
      prov.lastSuccessfulRequestAt = new Date().toISOString();
    } else {
      prov.lastFailedRequestAt = new Date().toISOString();
    }
  }

  async getUsageSummary() {
    const providers = Array.from(this.memoryProviders.values());
    let totalDailyTokens = 0;
    let totalMonthlyTokens = 0;
    let totalEstimatedCostUsd = 0;

    for (const p of providers) {
      totalDailyTokens += p.dailyQuotaUsed || 0;
      totalMonthlyTokens += p.monthlyQuotaUsed || 0;

      const inputCost = ((p.dailyQuotaUsed || 0) * 0.7 * (p.costPer1kInputTokensUsd || 0.0001)) / 1000;
      const outputCost = ((p.dailyQuotaUsed || 0) * 0.3 * (p.costPer1kOutputTokensUsd || 0.0005)) / 1000;
      totalEstimatedCostUsd += (inputCost + outputCost);
    }

    const currencyRate = 87.5;
    const totalEstimatedCostInr = Math.round(totalEstimatedCostUsd * currencyRate * 100) / 100;
    const poolSnapshot = aiProviderPool.getPoolSnapshot();

    return {
      totalProviders: providers.length,
      activeProviders: providers.filter((p) => p.isEnabled).length,
      healthyProviders: providers.filter((p) => p.healthStatus === 'healthy').length,
      totalDailyTokens,
      totalMonthlyTokens,
      totalEstimatedCostUsd: Math.round(totalEstimatedCostUsd * 10000) / 10000,
      totalEstimatedCostInr,
      currency: 'INR',
      poolStatus: poolSnapshot,
      providers: providers.map((p) => ({
        id: p.id,
        name: p.name,
        providerId: p.providerId,
        providerType: p.providerType,
        category: p.category,
        isEnabled: p.isEnabled,
        isPrimary: Boolean(p.isPrimary),
        healthStatus: p.healthStatus,
        dailyQuotaUsed: p.dailyQuotaUsed || 0,
        dailyQuotaLimit: p.dailyQuotaLimit || 100000,
        percentUsed: Math.round(((p.dailyQuotaUsed || 0) / (p.dailyQuotaLimit || 1)) * 100),
        avgLatencyMs: p.avgLatencyMs || 200,
      })),
    };
  }
}
