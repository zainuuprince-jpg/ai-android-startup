import React, { useMemo, useState } from 'react';
import { Sparkles, CheckCircle2, ExternalLink } from 'lucide-react';
import { formatPkr } from '../utils/format.ts';
import { RiskIndicator, VerificationStatusLabel } from './StatusText.tsx';
import type { Order, VerificationStatus } from '../types/ordersure.ts';

interface RiskAnalysisViewProps {
  orders: Order[];
  canUseAiRisk: boolean;
  onSelectOrder: (order: Order) => void;
  onReevaluateRisk: (order: Order) => Promise<void>;
  onUpdateVerification: (order: Order, status: VerificationStatus) => Promise<void>;
}

export function RiskAnalysisView({
  orders,
  canUseAiRisk,
  onSelectOrder,
  onReevaluateRisk,
  onUpdateVerification,
}: RiskAnalysisViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterLevel, setFilterLevel] = useState<'all' | 'high' | 'medium' | 'low'>('all');

  const summary = useMemo(() => {
    const high = orders.filter((o) => o.riskLevel === 'high');
    const medium = orders.filter((o) => o.riskLevel === 'medium');
    const low = orders.filter((o) => o.riskLevel === 'low');
    const exposedValuePkr = high
      .filter((o) => o.verificationStatus !== 'confirmed' && o.verificationStatus !== 'cancelled')
      .reduce((sum, o) => sum + o.orderValuePkr, 0);
    return { high: high.length, medium: medium.length, low: low.length, exposedValuePkr };
  }, [orders]);

  const queue = useMemo(() => {
    return orders
      .filter((o) => (filterLevel === 'all' ? true : o.riskLevel === filterLevel))
      .sort((a, b) => b.riskScore - a.riskScore);
  }, [orders, filterLevel]);

  const handleAction = async (orderId: string, fn: () => Promise<void>) => {
    setBusyId(orderId);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Risk Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-4">
          <span className="text-xs text-[#94A3B8]">High-Risk Orders</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#EF4444] mt-1">
            {summary.high}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-4">
          <span className="text-xs text-[#94A3B8]">Medium-Risk Orders</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#F59E0B] mt-1">
            {summary.medium}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-4">
          <span className="text-xs text-[#94A3B8]">Low-Risk Orders</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#22C55E] mt-1">
            {summary.low}
          </p>
        </div>
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-4">
          <span className="text-xs text-[#94A3B8]">Unverified High-Risk Exposure</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#FF7A30] mt-1">
            {formatPkr(summary.exposedValuePkr)}
          </p>
        </div>
      </div>

      {/* Transparency & Ethics Notice */}
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-white">
            Explainable Risk Scoring Policy
          </h2>
          <p className="text-xs text-[#94A3B8] max-w-3xl leading-relaxed">
            Scores (0–100) are calculated strictly from verifiable order signals—mobile number format, street address completeness, order value, duplicate velocity, and prior delivery outcomes. High scores recommend manual confirmation rather than automatic cancellation.
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setFilterLevel(lvl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                filterLevel === lvl
                  ? 'bg-[#FF7A30] text-white'
                  : 'bg-[#202D40] text-[#94A3B8] hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Risk Review Queue */}
      <div className="space-y-3">
        {queue.length === 0 ? (
          <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
            No orders match the selected risk filter.
          </div>
        ) : (
          queue.map((order) => (
            <div
              key={order.id}
              className="bg-[#192437] border border-white/[0.08] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {order.orderNumber}
                  </span>
                  <span>·</span>
                  <span>{order.customerName}</span>
                  <span>·</span>
                  <span>{order.city}</span>
                  <span>·</span>
                  <span className="font-mono text-white tabular-nums">
                    {formatPkr(order.orderValuePkr)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <RiskIndicator level={order.riskLevel} score={order.riskScore} />
                  <VerificationStatusLabel status={order.verificationStatus} />
                  <span className="text-xs text-[#94A3B8]">
                    Confidence: <span className="font-mono text-white">{order.riskConfidence}%</span>
                  </span>
                </div>

                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  {order.riskFactors.join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!canUseAiRisk || busyId === order.id}
                  onClick={() => handleAction(order.id, () => onReevaluateRisk(order))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/10 text-xs font-medium text-white disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FF7A30]" />
                  <span>{busyId === order.id ? 'Scoring...' : 'AI Scan'}</span>
                </button>

                {order.verificationStatus !== 'confirmed' && (
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() =>
                      handleAction(order.id, () => onUpdateVerification(order, 'confirmed'))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] text-xs font-medium"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-xs font-semibold"
                >
                  <span>Inspect</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
