import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { SUBSCRIPTION_PLANS } from './src/constants/plans.ts';
import type { PlanId, RiskEvaluationResponse, RiskLevel } from './src/types/ordersure.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Simple sliding-window rate limiter for API routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests = 90, windowMs = 60_000) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Rate limit exceeded. Please pause briefly and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

app.use('/api', rateLimit(120, 60_000));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeText(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function isValidPakistaniPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  return /^(?:\+92|0092|92|0)?3[0-9]{9}$/.test(cleaned);
}

interface DeterministicRiskInput {
  customerName: string;
  phone: string;
  address: string;
  city: string;
  productName: string;
  quantity: number;
  orderValuePkr: number;
  paymentMethod: 'COD' | 'Prepaid';
  recentOrdersCountForPhone: number;
  priorCancellationsForPhone: number;
  priorDeliveriesForPhone: number;
}

function evaluateDeterministicRisk(input: DeterministicRiskInput): RiskEvaluationResponse {
  let score = 12;
  const factors: string[] = [];

  if (input.paymentMethod === 'Prepaid') {
    score -= 10;
    factors.push('Prepaid payment lowers non-acceptance risk.');
  } else {
    score += 10;
    factors.push('Cash on Delivery (COD) requires buyer confirmation before dispatch.');
  }

  if (!isValidPakistaniPhone(input.phone)) {
    score += 28;
    factors.push('Phone number does not match standard Pakistani mobile format (+92 3XX or 03XX).');
  }

  const trimmedAddr = input.address.trim();
  const hasHouseOrStreetToken = /\d|street|st|house|h#|plot|sector|block|phase|road|rd|colony|town|mohalla|chowk/i.test(trimmedAddr);
  if (trimmedAddr.length < 14 || !hasHouseOrStreetToken) {
    score += 24;
    factors.push('Delivery address lacks street, house/plot number, or sector details.');
  }

  if (input.customerName.trim().split(/\s+/).length < 2 || input.customerName.trim().length < 4) {
    score += 10;
    factors.push('Customer name appears incomplete or single-token.');
  }

  if (input.paymentMethod === 'COD' && input.orderValuePkr >= 15000) {
    score += 18;
    factors.push(`High-value COD order (Rs. ${input.orderValuePkr.toLocaleString()}) carries elevated RTO cost.`);
  } else if (input.paymentMethod === 'COD' && input.orderValuePkr >= 8000) {
    score += 9;
    factors.push('Above-average COD ticket size warrants confirmation link.');
  }

  if (input.quantity >= 4) {
    score += 10;
    factors.push(`Unusual multi-unit quantity (${input.quantity} units) on a single COD shipment.`);
  }

  if (input.recentOrdersCountForPhone >= 1) {
    score += 16;
    factors.push(`Potential duplicate pattern: ${input.recentOrdersCountForPhone} other recent order(s) share this phone number.`);
  }

  if (input.priorCancellationsForPhone >= 2) {
    score += 22;
    factors.push(`History shows ${input.priorCancellationsForPhone} prior cancelled or returned orders on this phone.`);
  } else if (input.priorDeliveriesForPhone >= 1 && input.priorCancellationsForPhone === 0) {
    score -= 14;
    factors.push(`Positive track record: ${input.priorDeliveriesForPhone} prior successful delivery(ies) recorded.`);
  }

  const clampedScore = Math.max(4, Math.min(96, Math.round(score)));
  const riskLevel: RiskLevel = clampedScore >= 65 ? 'high' : clampedScore >= 35 ? 'medium' : 'low';
  const confidence = factors.length >= 4 ? 88 : 76;

  let recommendedAction = 'Proceed to standard dispatch queue.';
  if (riskLevel === 'high') {
    recommendedAction = 'Hold dispatch: require verification link + OTP confirmation or partial advance deposit before booking courier.';
  } else if (riskLevel === 'medium') {
    recommendedAction = 'Send automated order confirmation link to verify buyer intent and street address before dispatch.';
  }

  return {
    riskScore: clampedScore,
    riskLevel,
    riskConfidence: confidence,
    riskFactors: factors.slice(0, 6),
    recommendedAction,
    riskSource: 'rules',
  };
}

function getConfigurablePlans() {
  const starterPrice = Number(process.env.PLAN_STARTER_PKR) || SUBSCRIPTION_PLANS.starter.pricePkr;
  const proPrice = Number(process.env.PLAN_PRO_PKR) || SUBSCRIPTION_PLANS.professional.pricePkr;
  const bizPrice = Number(process.env.PLAN_BUSINESS_PKR) || SUBSCRIPTION_PLANS.business.pricePkr;

  return {
    free: SUBSCRIPTION_PLANS.free,
    starter: { ...SUBSCRIPTION_PLANS.starter, pricePkr: starterPrice },
    professional: { ...SUBSCRIPTION_PLANS.professional, pricePkr: proPrice },
    business: { ...SUBSCRIPTION_PLANS.business, pricePkr: bizPrice },
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    smsGatewayConfigured: Boolean(process.env.TWILIO_ACCOUNT_SID || process.env.PK_SMS_GATEWAY_KEY),
  });
});

app.get('/api/plans', (_req, res) => {
  res.json({ plans: Object.values(getConfigurablePlans()) });
});

app.post('/api/subscriptions/validate', (req, res) => {
  const planId = sanitizeText(req.body?.planId, 30) as PlanId;
  const ordersUsed = Number(req.body?.ordersUsedThisMonth) || 0;
  const currentStoresCount = Number(req.body?.currentStoresCount) || 0;
  const action = sanitizeText(req.body?.action, 30) || 'create_order';

  const plans = getConfigurablePlans();
  const plan = plans[planId] || plans.free;

  if (action === 'create_order' && ordersUsed >= plan.monthlyOrderLimit) {
    res.status(403).json({
      allowed: false,
      reason: `Monthly order quota reached (${ordersUsed}/${plan.monthlyOrderLimit}) on the ${plan.name} plan. Upgrade to process more orders.`,
      plan,
    });
    return;
  }

  if (action === 'create_store' && currentStoresCount >= plan.storeLimit) {
    res.status(403).json({
      allowed: false,
      reason: `Store limit reached (${currentStoresCount}/${plan.storeLimit}) on the ${plan.name} plan. Upgrade to add another storefront.`,
      plan,
    });
    return;
  }

  if (action === 'ai_risk' && !plan.aiRiskEnabled) {
    res.status(403).json({
      allowed: false,
      reason: 'AI Risk Scoring requires the Starter plan or higher.',
      plan,
    });
    return;
  }

  if (action === 'ai_assistant' && !plan.aiAssistantEnabled) {
    res.status(403).json({
      allowed: false,
      reason: 'AI Business Assistant requires the Professional plan or higher.',
      plan,
    });
    return;
  }

  res.json({ allowed: true, plan });
});

app.post('/api/risk/score', async (req, res) => {
  try {
    const input: DeterministicRiskInput = {
      customerName: sanitizeText(req.body?.customerName, 100),
      phone: sanitizeText(req.body?.phone, 25),
      address: sanitizeText(req.body?.address, 280),
      city: sanitizeText(req.body?.city, 80),
      productName: sanitizeText(req.body?.productName, 160),
      quantity: Math.max(1, Number(req.body?.quantity) || 1),
      orderValuePkr: Math.max(0, Number(req.body?.orderValuePkr) || 0),
      paymentMethod: req.body?.paymentMethod === 'Prepaid' ? 'Prepaid' : 'COD',
      recentOrdersCountForPhone: Math.max(0, Number(req.body?.recentOrdersCountForPhone) || 0),
      priorCancellationsForPhone: Math.max(0, Number(req.body?.priorCancellationsForPhone) || 0),
      priorDeliveriesForPhone: Math.max(0, Number(req.body?.priorDeliveriesForPhone) || 0),
    };

    const planId = (sanitizeText(req.body?.planId, 30) || 'free') as PlanId;
    const useAi = Boolean(req.body?.useAi);
    const plans = getConfigurablePlans();
    const plan = plans[planId] || plans.free;

    const deterministic = evaluateDeterministicRisk(input);

    if (!useAi || !plan.aiRiskEnabled || !process.env.GEMINI_API_KEY) {
      res.json(deterministic);
      return;
    }

    const ai = getGeminiClient();
    const prompt = `Evaluate this Pakistani e-commerce Cash-on-Delivery order strictly using verifiable order signals (never use protected personal traits or label people as criminals/fraudsters; explain risk transparently for manual review).

Order Summary:
- City: ${input.city}
- Address Length / Text: "${input.address}"
- Phone Format Valid (PK Mobile): ${isValidPakistaniPhone(input.phone)}
- Product: ${input.productName} (Qty ${input.quantity})
- Value: PKR ${input.orderValuePkr}
- Payment Method: ${input.paymentMethod}
- Recent Orders on Phone: ${input.recentOrdersCountForPhone}
- Prior Cancellations/RTOs on Phone: ${input.priorCancellationsForPhone}
- Prior Successful Deliveries on Phone: ${input.priorDeliveriesForPhone}

Baseline Rule Score: ${deterministic.riskScore}/100 (${deterministic.riskLevel})
Baseline Factors: ${deterministic.riskFactors.join(' | ')}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an e-commerce COD logistics risk analyst for Pakistan. Output calibrated, explainable risk assessments for merchant manual review. Keep riskFactors concise (max 5 items) and recommendedAction practical (max 180 chars).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskScore: { type: Type.INTEGER, description: 'Risk score from 0 to 100.' },
            riskLevel: { type: Type.STRING, description: 'low, medium, or high' },
            riskConfidence: { type: Type.INTEGER, description: 'Confidence percentage from 50 to 99.' },
            riskFactors: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Transparent, explainable order risk signals.',
            },
            recommendedAction: {
              type: Type.STRING,
              description: 'Actionable manual review or verification step.',
            },
          },
          required: ['riskScore', 'riskLevel', 'riskConfidence', 'riskFactors', 'recommendedAction'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const score = Math.max(0, Math.min(100, Number(parsed.riskScore) || deterministic.riskScore));
    const level: RiskLevel =
      parsed.riskLevel === 'high' || parsed.riskLevel === 'medium' || parsed.riskLevel === 'low'
        ? parsed.riskLevel
        : score >= 65
        ? 'high'
        : score >= 35
        ? 'medium'
        : 'low';

    res.json({
      riskScore: score,
      riskLevel: level,
      riskConfidence: Math.max(50, Math.min(99, Number(parsed.riskConfidence) || 85)),
      riskFactors: Array.isArray(parsed.riskFactors) && parsed.riskFactors.length > 0
        ? parsed.riskFactors.slice(0, 6).map((f: unknown) => sanitizeText(f, 200))
        : deterministic.riskFactors,
      recommendedAction: sanitizeText(parsed.recommendedAction, 240) || deterministic.recommendedAction,
      riskSource: 'gemini_ai',
    } satisfies RiskEvaluationResponse);
  } catch (error) {
    console.error('AI risk evaluation error:', error);
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Unable to run AI risk evaluation.',
    });
  }
});

app.post('/api/ai/insights', async (req, res) => {
  try {
    const metrics = req.body?.metrics;
    if (!metrics || typeof metrics !== 'object') {
      res.status(400).json({ error: 'Business metrics summary is required.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this Pakistani COD store's operational metrics and produce 3 concrete, data-backed recommendations to lower RTO losses and improve confirmation rates.\n\nMetrics JSON:\n${JSON.stringify(metrics)}`,
      config: {
        systemInstruction:
          'You are an e-commerce COD operations advisor specializing in Pakistani logistics (TCS, Leopards, Trax, PostEx). Reference the provided numbers directly. Avoid hype or generic filler.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'Short 1-sentence executive finding.' },
            insights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                  impact: { type: Type.STRING },
                },
                required: ['title', 'detail', 'impact'],
              },
            },
          },
          required: ['headline', 'insights'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    console.error('AI insights error:', error);
    res.status(502).json({
      error: error instanceof Error ? error.message : 'Failed to generate AI business insights.',
    });
  }
});

app.post('/api/ai/assistant', async (req, res) => {
  try {
    const question = sanitizeText(req.body?.question, 1000);
    const businessContext = req.body?.businessContext;
    const planId = (sanitizeText(req.body?.planId, 30) || 'free') as PlanId;
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

    const plans = getConfigurablePlans();
    const plan = plans[planId] || plans.free;
    if (!plan.aiAssistantEnabled) {
      res.status(403).json({
        error: 'AI Business Assistant requires the Professional or Business plan.',
      });
      return;
    }

    if (!question) {
      res.status(400).json({ error: 'Please enter a question for the assistant.' });
      return;
    }

    const ai = getGeminiClient();
    const historyText = history
      .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Merchant' : 'Assistant'}: ${sanitizeText(m.text, 500)}`)
      .join('\n');

    const prompt = `Merchant's Authenticated Business Data (sole source of truth):
${JSON.stringify(businessContext)}

Recent Conversation:
${historyText || '(New conversation)'}

Merchant Question:
${question}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are the OrderSure AI Business Assistant for an e-commerce COD merchant in Pakistan. Answer strictly using the merchant business context provided. Quote exact PKR figures, order numbers, cities, and rates from their data. If a metric is zero or absent, say so plainly. Never invent orders or expose external data. Keep responses crisp, structured, and actionable.',
      },
    });

    res.json({ reply: response.text ?? 'No response generated.' });
  } catch (error) {
    console.error('AI assistant error:', error);
    res.status(502).json({
      error: error instanceof Error ? error.message : 'AI assistant failed to respond.',
    });
  }
});

app.post('/api/sms/dispatch', (req, res) => {
  const phone = sanitizeText(req.body?.phone, 25);
  const orderNumber = sanitizeText(req.body?.orderNumber, 40);

  const hasGateway = Boolean(process.env.TWILIO_ACCOUNT_SID || process.env.PK_SMS_GATEWAY_KEY);
  if (!hasGateway) {
    res.json({
      dispatched: false,
      providerConfigured: false,
      message: `No live SMS gateway is configured in server secrets. Share the generated confirmation link and 4-digit OTP for ${orderNumber} (${phone}) manually or connect an SMS provider in Settings.`,
    });
    return;
  }

  res.json({
    dispatched: false,
    providerConfigured: true,
    message: 'SMS gateway adapter ready; configure webhook credentials to send live carrier messages.',
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OrderSure server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
