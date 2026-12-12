import React, { useMemo, useState } from 'react';
import { Send, Sparkles, Lock, AlertCircle } from 'lucide-react';
import { AVG_RTO_SHIPPING_COST_PKR } from '../constants/plans.ts';
import type { Order, Store, Subscription } from '../types/ordersure.ts';

interface AiAssistantViewProps {
  orders: Order[];
  stores: Store[];
  subscription: Subscription;
  onUpgradeClick: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS = [
  'Why are my orders being cancelled?',
  'Which orders need verification?',
  'How much money did I lose this month?',
  'What is my successful delivery rate?',
  'Give me suggestions to reduce returns.',
];

export function AiAssistantView({
  orders,
  stores,
  subscription,
  onUpgradeClick,
}: AiAssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me anything about your store’s COD verification queue, cancellation reasons, courier delivery rates, or estimated RTO savings.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const businessContext = useMemo(() => {
    const totalOrders = orders.length;
    const confirmed = orders.filter((o) => o.verificationStatus === 'confirmed').length;
    const cancelled = orders.filter((o) => o.verificationStatus === 'cancelled').length;
    const delivered = orders.filter((o) => o.deliveryStatus === 'delivered').length;
    const returned = orders.filter((o) => o.deliveryStatus === 'returned').length;
    const failed = orders.filter((o) => o.deliveryStatus === 'failed_attempt').length;
    const pendingVerification = orders
      .filter((o) => ['pending', 'link_sent', 'manual_review'].includes(o.verificationStatus))
      .map((o) => ({
        orderNumber: o.orderNumber,
        customer: o.customerName,
        city: o.city,
        valuePkr: o.orderValuePkr,
        riskScore: o.riskScore,
        status: o.verificationStatus,
      }));

    return {
      stores: stores.map((s) => ({ name: s.name, city: s.city })),
      totalOrders,
      confirmedOrders: confirmed,
      cancelledOrders: cancelled,
      deliveredOrders: delivered,
      returnedOrders: returned,
      failedAttempts: failed,
      deliverySuccessRatePercent:
        delivered + returned > 0 ? Math.round((delivered / (delivered + returned)) * 100) : 0,
      estimatedRtoLossesPkr: returned * AVG_RTO_SHIPPING_COST_PKR,
      estimatedMoneySavedPkr: cancelled * AVG_RTO_SHIPPING_COST_PKR,
      pendingVerificationOrders: pendingVerification.slice(0, 15),
      returnReasons: orders.map((o) => o.returnReason).filter(Boolean).slice(0, 15),
      recentOrdersSummary: orders.slice(0, 20).map((o) => ({
        orderNumber: o.orderNumber,
        city: o.city,
        courier: o.courier,
        valuePkr: o.orderValuePkr,
        riskScore: o.riskScore,
        riskLevel: o.riskLevel,
        verificationStatus: o.verificationStatus,
        deliveryStatus: o.deliveryStatus,
      })),
    };
  }, [orders, stores]);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;
    setError('');
    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text: q };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          planId: subscription.planId,
          businessContext,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant request failed.');
      }
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: data.reply },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Business Assistant.');
    } finally {
      setSending(false);
    }
  };

  if (!subscription.aiAssistantEnabled) {
    return (
      <div className="max-w-xl mx-auto bg-[#192437] border border-white/[0.08] rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FF7A30]/15 text-[#FF7A30] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold font-display text-white">
          AI Business Assistant is a Professional Feature
        </h2>
        <p className="text-sm text-[#94A3B8] leading-relaxed">
          Your current <strong className="text-white">{subscription.planName}</strong> plan does not include conversational RTO analytics. Upgrade to Professional (Rs. 2,499/mo) or Business to query your store&apos;s live order data.
        </p>
        <button
          type="button"
          onClick={onUpgradeClick}
          className="px-5 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold"
        >
          View Subscription Plans
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-11rem)] min-h-[520px] bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#FF7A30]" />
          <div>
            <h2 className="text-sm font-semibold text-white">OrderSure AI Business Assistant</h2>
            <p className="text-xs text-[#94A3B8]">
              Scoped strictly to your {orders.length} store orders across {stores.length} storefront(s)
            </p>
          </div>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-5 py-3 border-b border-white/[0.06] flex items-center gap-2 overflow-x-auto">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => sendQuestion(prompt)}
            className="px-3 py-1.5 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/[0.08] text-xs text-white whitespace-nowrap shrink-0 transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[#FF7A30] text-white'
                  : 'bg-[#202D40] border border-white/[0.06] text-white'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="bg-[#202D40] border border-white/[0.06] rounded-2xl px-4 py-3 text-xs text-[#94A3B8]">
              Analyzing your COD metrics...
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mx-5 mb-3 p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="p-4 border-t border-white/[0.08] flex items-center gap-2.5 bg-[#101827]/60"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about cancellations, pending verifications, or delivery rates..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-[#192437] border border-white/10 text-sm text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FF7A30]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold disabled:opacity-50 min-h-[44px]"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
}
