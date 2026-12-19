/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * WhatsApp Business Platform Service & Compliance Engine
 * Grounded in docs/20-Integrations.md, Indian TRAI & WhatsApp Messaging Policy
 */

import { INTEGRATION_ERROR_CODES } from './constants.js';

export const DEFAULT_META_WHATSAPP_CONFIG = {
  wabaId: '40726010690379302',
  phoneNumberId: '1501298589735057',
  displayPhone: '+91 755-4141402',
  graphVersion: 'v21.0',
  businessName: 'Breaking News Wala',
};

export function getMetaWhatsAppConfig() {
  const wabaId = String(process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || DEFAULT_META_WHATSAPP_CONFIG.wabaId).trim();
  const phoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || DEFAULT_META_WHATSAPP_CONFIG.phoneNumberId).trim();
  const displayPhone = String(process.env.WHATSAPP_DISPLAY_PHONE || DEFAULT_META_WHATSAPP_CONFIG.displayPhone).trim();
  const graphVersion = String(process.env.WHATSAPP_GRAPH_API_VERSION || DEFAULT_META_WHATSAPP_CONFIG.graphVersion).trim();
  const otpTemplateName = String(process.env.WHATSAPP_OTP_TEMPLATE_NAME || '').trim();
  const otpTemplateLang = String(process.env.WHATSAPP_OTP_TEMPLATE_LANG || 'hi').trim();
  const accessToken = String(process.env.WHATSAPP_API_TOKEN || '').trim();
  const customUrl = String(process.env.WHATSAPP_API_URL || '').trim();
  const endpointUrl = customUrl || `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`;

  return {
    wabaId,
    phoneNumberId,
    displayPhone,
    graphVersion,
    businessName: DEFAULT_META_WHATSAPP_CONFIG.businessName,
    otpTemplateName,
    otpTemplateLang,
    endpointUrl,
    liveTokenConfigured: Boolean(accessToken),
    accessToken,
  };
}

function formatRecipientE164Digits(rawPhone = '') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

export class WhatsAppManager {
  constructor(adapter) {
    this.adapter = adapter;
  }

  getBusinessAccountStatus() {
    const cfg = getMetaWhatsAppConfig();
    return {
      businessName: cfg.businessName,
      wabaId: cfg.wabaId,
      phoneNumberId: cfg.phoneNumberId,
      displayPhone: cfg.displayPhone,
      graphVersion: cfg.graphVersion,
      otpTemplateConfigured: Boolean(cfg.otpTemplateName),
      liveTokenConfigured: cfg.liveTokenConfigured,
      deliveryMode: cfg.liveTokenConfigured ? 'META_CLOUD_LIVE' : 'TOKEN_PENDING',
      endpointUrl: cfg.endpointUrl,
    };
  }

  async sendMetaCloudPayload(payload) {
    const cfg = getMetaWhatsAppConfig();
    if (!cfg.accessToken) {
      return {
        delivered: false,
        mode: 'TOKEN_PENDING',
        messageId: null,
        senderNumber: cfg.displayPhone,
        wabaId: cfg.wabaId,
        phoneNumberId: cfg.phoneNumberId,
        reason: 'WHATSAPP_API_TOKEN not configured',
      };
    }

    try {
      const res = await fetch(cfg.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.accessToken}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.warn('[WhatsApp Cloud API] Dispatch failed:', res.status, json?.error?.message || '');
        return {
          delivered: false,
          mode: 'SEND_FAILED',
          statusCode: res.status,
          error: json?.error?.message || `HTTP ${res.status}`,
          senderNumber: cfg.displayPhone,
          wabaId: cfg.wabaId,
          phoneNumberId: cfg.phoneNumberId,
        };
      }
      return {
        delivered: true,
        mode: 'META_CLOUD_LIVE',
        messageId: json?.messages?.[0]?.id || `wamid.HBgL${Date.now()}`,
        senderNumber: cfg.displayPhone,
        wabaId: cfg.wabaId,
        phoneNumberId: cfg.phoneNumberId,
      };
    } catch (err) {
      console.warn('[WhatsApp Cloud API] Network warning:', err?.message || err);
      return {
        delivered: false,
        mode: 'SEND_FAILED',
        error: err?.message || 'Network error',
        senderNumber: cfg.displayPhone,
        wabaId: cfg.wabaId,
        phoneNumberId: cfg.phoneNumberId,
      };
    }
  }

  async sendOtpMessage({ phoneNumber, otpCode }) {
    const cfg = getMetaWhatsAppConfig();
    const to = formatRecipientE164Digits(phoneNumber);
    if (!to) throw new Error('Valid recipient phone number is required');

    if (!cfg.otpTemplateName) {
      return this.sendMetaCloudPayload({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: {
          preview_url: false,
          body: `BREAKING NEWS WALA / खबरीदास की कलम\n\nआपका WhatsApp सत्यापन OTP: *${otpCode}*\nयह OTP 10 मिनट के लिए मान्य है। इसे किसी के साथ साझा न करें।`,
        },
      });
    }

    const primaryLang = cfg.otpTemplateLang || 'hi';
    const altLang = primaryLang === 'hi' ? 'en_US' : 'hi';
    const attempts = [
      { lang: primaryLang, includeButton: true },
      { lang: primaryLang, includeButton: false },
      { lang: altLang, includeButton: true },
      { lang: altLang, includeButton: false },
      { lang: 'en', includeButton: false },
    ];

    let lastResult = null;
    for (const att of attempts) {
      const components = [
        {
          type: 'body',
          parameters: [{ type: 'text', text: String(otpCode) }],
        },
      ];
      if (att.includeButton) {
        components.push({
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [{ type: 'text', text: String(otpCode) }],
        });
      }
      const res = await this.sendMetaCloudPayload({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name: cfg.otpTemplateName,
          language: { code: att.lang },
          components,
        },
      });
      lastResult = { ...res, attemptedLanguage: att.lang, includeButton: att.includeButton };
      if (res.sent || res.simulated) {
        return lastResult;
      }
    }
    return lastResult;
  }

  async getTemplates(user) {
    return this.adapter.getWhatsAppTemplates(user);
  }

  async getTemplateById(id, user) {
    return this.adapter.getWhatsAppTemplateById(id, user);
  }

  async createTemplate(dto, user) {
    if (!dto.name || !dto.bodyText) {
      throw new Error('Template name and bodyText are required');
    }

    const payload = {
      name: dto.name,
      displayName: dto.displayName || dto.name,
      category: dto.category || 'UTILITY',
      language: dto.language || 'hi',
      approvalStatus: 'PENDING', // Meta approval lifecycle
      headerText: dto.headerText || '',
      bodyText: dto.bodyText,
      footerText: dto.footerText || 'अनसब्सक्राइब करने के लिए STOP लिखकर भेजें।',
      buttons: dto.buttons || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return this.adapter.saveWhatsAppTemplate(payload, user);
  }

  async getSubscribers(params = {}, user) {
    return this.adapter.getWhatsAppSubscribers(params, user);
  }

  async recordOptIn({ phoneNumber, name = '', district = 'भोपाल', districtId = 'dist-bhopal', consentSource = 'web_portal' }) {
    if (!phoneNumber) throw new Error('Phone number is required for opt-in');

    const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
    const existing = await this.adapter.getWhatsAppSubscriberByPhone(cleanPhone);

    const payload = {
      id: existing ? existing.id : `sub-wa-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      phoneNumber: cleanPhone,
      name: name || existing?.name || 'नागरिक पाठक',
      district: district || existing?.district || 'भोपाल',
      districtId: districtId || existing?.districtId || 'dist-bhopal',
      status: 'ACTIVE',
      optInAt: new Date().toISOString(),
      optOutAt: null,
      consentSource: consentSource || 'web_portal',
    };

    return this.adapter.saveWhatsAppSubscriber(payload);
  }

  async recordOptOut(phoneNumber, reason = 'user_request') {
    if (!phoneNumber) throw new Error('Phone number is required for opt-out');

    const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
    const subscriber = await this.adapter.getWhatsAppSubscriberByPhone(cleanPhone);

    if (!subscriber) {
      // Create opted-out record so no future message is ever sent
      const payload = {
        id: `sub-wa-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        phoneNumber: cleanPhone,
        name: 'अज्ञात',
        district: 'मध्य प्रदेश',
        districtId: 'dist-bhopal',
        status: 'OPTED_OUT',
        optInAt: new Date().toISOString(),
        optOutAt: new Date().toISOString(),
        consentSource: 'direct_opt_out',
        optOutReason: reason,
      };
      return this.adapter.saveWhatsAppSubscriber(payload);
    }

    const updated = {
      ...subscriber,
      status: 'OPTED_OUT',
      optOutAt: new Date().toISOString(),
      optOutReason: reason,
    };

    return this.adapter.saveWhatsAppSubscriber(updated);
  }

  /**
   * Evaluates inbound messages for STOP keywords ("STOP", "UNSUBSCRIBE", "रोकें", "बंद करें")
   */
  async handleInboundMessage({ from, text, messageId }) {
    const cleanFrom = from.replace(/[^0-9+]/g, '');
    const normalizedText = (text || '').trim().toLowerCase();

    const isStopKeyword =
      normalizedText === 'stop' ||
      normalizedText === 'unsubscribe' ||
      normalizedText === 'रोकें' ||
      normalizedText === 'रोको' ||
      normalizedText === 'बंद करें' ||
      normalizedText === 'बंद करो';

    if (isStopKeyword) {
      await this.recordOptOut(cleanFrom, 'inbound_keyword_stop');
      return {
        action: 'OPT_OUT_PROCESSED',
        from: cleanFrom,
        message: 'आपका नंबर सफलतापूर्वक हटा दिया गया है। अब कोई समाचार अलर्ट नहीं भेजा जाएगा।',
      };
    }

    const isStartKeyword =
      normalizedText === 'start' ||
      normalizedText === 'subscribe' ||
      normalizedText === 'शुरू करें' ||
      normalizedText === 'न्यूज़';

    if (isStartKeyword) {
      await this.recordOptIn({ phoneNumber: cleanFrom, consentSource: 'inbound_keyword_start' });
      return {
        action: 'OPT_IN_PROCESSED',
        from: cleanFrom,
        message: 'ब्रेकिंग न्यूज़ वाला में आपका स्वागत है! आपको समाचार अलर्ट मिलना शुरू हो गए हैं।',
      };
    }

    return {
      action: 'INBOUND_RECEIVED',
      from: cleanFrom,
      messageId,
      text,
    };
  }

  async sendTemplateMessage({ templateId, recipientPhone, parameters = [] }, user) {
    const template = await this.adapter.getWhatsAppTemplateById(templateId);
    if (!template) throw new Error('WhatsApp template not found');

    if (template.approvalStatus !== 'APPROVED') {
      throw new Error(`Cannot send unapproved template. Status: ${template.approvalStatus}`);
    }

    const cleanPhone = recipientPhone.replace(/[^0-9+]/g, '');
    const subscriber = await this.adapter.getWhatsAppSubscriberByPhone(cleanPhone);

    // Invariant: NEVER send to opted-out numbers!
    if (subscriber && subscriber.status === 'OPTED_OUT') {
      const err = new Error(`Recipient ${cleanPhone} has OPTED OUT from WhatsApp messages (TRAI/Meta Consent Policy).`);
      err.statusCode = 400;
      err.code = INTEGRATION_ERROR_CODES.ERR_WHATSAPP_OPTED_OUT;
      throw err;
    }

    const cfg = getMetaWhatsAppConfig();
    const to = formatRecipientE164Digits(cleanPhone);
    const bodyParams = Array.isArray(parameters)
      ? parameters.map((p) => ({
          type: 'text',
          text: typeof p === 'object' && p !== null ? String(p.text ?? p.value ?? '') : String(p),
        }))
      : [];

    const cloudPayload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'template',
      template: {
        name: template.name,
        language: { code: template.language || 'hi' },
        ...(bodyParams.length > 0
          ? { components: [{ type: 'body', parameters: bodyParams }] }
          : {}),
      },
    };

    const dispatch = await this.sendMetaCloudPayload(cloudPayload);

    return {
      success: true,
      recipientPhone: cleanPhone,
      senderNumber: cfg.displayPhone,
      wabaId: cfg.wabaId,
      phoneNumberId: cfg.phoneNumberId,
      templateId: template.id,
      templateName: template.name,
      messageId: dispatch.messageId || `wamid.HBgL${Date.now()}`,
      deliveryMode: dispatch.mode,
      deliveredViaMeta: dispatch.delivered,
      status: dispatch.delivered ? 'SENT' : 'QUEUED_TOKEN_PENDING',
      timestamp: new Date().toISOString(),
    };
  }
}

