import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  ArrowUpRight,
  Database,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { AVG_RTO_SHIPPING_COST_PKR } from '../constants/plans.ts';
import { formatPkr, formatShortDate } from '../utils/format.ts';
import { RiskIndicator, VerificationStatusLabel, DeliveryStatusLabel } from './StatusText.tsx';
import type { AppScreen, Order, Subscription } from '../types/ordersure.ts';

interface DashboardViewProps {
  orders: Order[];
  subscription: Subscription;
  loading: boolean;
  onNavigate: (screen: AppScreen) => void;
  onSelectOrder: (order: Order) => void;
  onSeedSample: () => Promise<void>;
}

interface AiInsightPayload {
  headline: string;
  insights: Array<{ title: string; detail: string; impact: string }>;
}

export function DashboardView({
  orders,
  subscription,
  loading,
  onNavigate,
  onSelectOrder,
  onSeedSample,
}: DashboardViewProps) {
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly'>('weekly');
  const [seeding, setSeeding] = useState(false);
  const [aiInsights, setAiInsights] = useState<AiInsightPayload | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const stats = useMemo(() => {
    const total = orders.length;
    const confirmed = orders.filter((o) => o.verificationStatus === 'confirmed').length;
    const pending = orders.filter(
      (o) =>
        o.verificationStatus === 'pending' ||
        o.verificationStatus === 'link_sent' ||
        o.verificationStatus === 'manual_review'
    ).length;
    const cancelled = orders.filter((o) => o.verificationStatus === 'cancelled').length;
    const delivered = orders.filter((o) => o.deliveryStatus === 'delivered').length;
    const returned = orders.filter((o) => o.deliveryStatus === 'returned').length;
    const highRiskPrevented = orders.filter(
      (o) => o.verificationStatus === 'cancelled' || (o.riskLevel === 'high' && o.deliveryStatus === 'awaiting_dispatch')
    ).length;

    const confirmationRate = total > 0 ? Math.round((confirmed / total) * 100) : 0;
    const estimatedSavedPkr = highRiskPrevented * AVG_RTO_SHIPPING_COST_PKR;
    const totalGmvPkr = orders.reduce((sum, o) => sum + o.orderValuePkr, 0);

    return {
      total,
      confirmed,
      pending,
      cancelled,
      delivered,
      returned,
      confirmationRate,
      estimatedSavedPkr,
      totalGmvPkr,
    };
  }, [orders]);

  const chartSeries = useMemo(() => {
    const buckets =
      timeframe === 'weekly'
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        : ['W1', 'W2', 'W3', 'W4'];

    const counts = buckets.map((label) => ({
      label,
      confirmed: 0,
      pending: 0,
      returned: 0,
    }));

    orders.forEach((o, idx) => {
      const dateObj = new Date(o.orderDate);
      let bucketIdx = idx % counts.length;
      if (!Number.isNaN(dateObj.getTime())) {
        if (timeframe === 'weekly') {
          const day = dateObj.getDay();
          bucketIdx = day === 0 ? 6 : day - 1;
        } else {
          const dom = dateObj.getDate();
          bucketIdx = Math.min(3, Math.floor((dom - 1) / 8));
        }
      }
      if (o.deliveryStatus === 'returned' || o.verificationStatus === 'cancelled') {
        counts[bucketIdx].returned += 1;
      } else if (o.verificationStatus === 'confirmed' || o.deliveryStatus === 'delivered') {
        counts[bucketIdx].confirmed += 1;
      } else {
        counts[bucketIdx].pending += 1;
      }
    });

    const maxTotal = Math.max(
      1,
      ...counts.map((c) => c.confirmed + c.pending + c.returned)
    );
    return { counts, maxTotal };
  }, [orders, timeframe]);

  const handleGenerateInsights = async () => {
    setAiError('');
    setAiLoading(true);
    try {
      const cityBreakdown: Record<string, { total: number; returned: number }> = {};
      orders.forEach((o) => {
        if (!cityBreakdown[o.city]) cityBreakdown[o.city] = { total: 0, returned: 0 };
        cityBreakdown[o.city].total += 1;
        if (o.deliveryStatus === 'returned' || o.verificationStatus === 'cancelled') {
          cityBreakdown[o.city].returned += 1;
        }
      });

      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metrics: {
            ...stats,
            cityBreakdown,
            topReturnReasons: orders.map((o) => o.returnReason).filter(Boolean).slice(0, 8),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate insights.');
      }
      setAiInsights(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI insights engine.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSeedClick = async () => {
    setSeeding(true);
    try {
      await onSeedSample();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-[#192437] border border-white/[0.06] animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-[#192437] border border-white/[0.06] animate-pulse" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
        <h2 className="text-2xl font-bold font-display text-white">
          Your COD command center is ready
        </h2>
        <p className="text-sm text-[#94A3B8] leading-relaxed">
          Create your first Cash on Delivery order to test AI risk scoring and verification links, or load 8 realistic Pakistani COD sample orders across Lahore, Karachi, Islamabad, and Multan.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('add_order')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Order</span>
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedClick}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#202D40] hover:bg-[#2a3950] text-white text-sm font-medium border border-white/10 transition-colors min-h-[44px] disabled:opacity-60"
          >
            <Database className="w-4 h-4 text-[#FF7A30]" />
            <span>{seeding ? 'Loading Sample Data...' : 'Load Sample COD Orders'}</span>
          </button>
        </div>
      </div>
    );
  }

  const kpiCards = [
    { label: 'Total Orders', value: stats.total.toLocaleString(), sub: formatPkr(stats.totalGmvPkr) },
    { label: 'Confirmed Orders', value: stats.confirmed.toLocaleString(), sub: 'Ready or dispatched', accent: 'text-[#22C55E]' },
    { label: 'Pending Verification', value: stats.pending.toLocaleString(), sub: 'Requires buyer action', accent: 'text-[#F59E0B]' },
    { label: 'Cancelled Before Ship', value: stats.cancelled.toLocaleString(), sub: 'Prevented courier dispatch', accent: 'text-[#EF4444]' },
    { label: 'Delivered Orders', value: stats.delivered.toLocaleString(), sub: 'Completed COD/Prepaid', accent: 'text-[#22C55E]' },
    { label: 'Returned (RTO)', value: stats.returned.toLocaleString(), sub: 'Failed courier returns', accent: 'text-[#EF4444]' },
    { label: 'Confirmation Rate', value: `${stats.confirmationRate}%`, sub: 'Verified share of total', accent: 'text-white' },
    { label: 'Estimated Saved', value: formatPkr(stats.estimatedSavedPkr), sub: `At Rs. ${AVG_RTO_SHIPPING_COST_PKR}/parcel RTO`, accent: 'text-[#FF7A30]' },
  ];

  return (
    <div className="space-y-6">
      {/* 8-Metric Operational Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-[#192437] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2"
          >
            <span className="text-xs font-medium text-[#94A3B8]">{card.label}</span>
            <span
              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${
                card.accent || 'text-white'
              }`}
            >
              {card.value}
            </span>
            <span className="text-xs text-[#94A3B8] truncate">{card.sub}</span>
          </div>
        ))}
      </section>

      {/* Chart + AI Insights Split */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Performance Chart */}
        <div className="lg:col-span-7 bg-[#192437] border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold font-display text-white">
                Order Confirmation &amp; Return Trend
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Confirmed vs pending vs cancelled/returned parcels
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#101827] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setTimeframe('weekly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  timeframe === 'weekly'
                    ? 'bg-[#FF7A30] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  timeframe === 'monthly'
                    ? 'bg-[#FF7A30] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="h-52 flex items-end gap-3 pt-4 border-b border-white/[0.08] pb-3">
            {chartSeries.counts.map((item) => {
              const totalBar = item.confirmed + item.pending + item.returned;
              const confPct = Math.round((item.confirmed / chartSeries.maxTotal) * 100);
              const pendPct = Math.round((item.pending / chartSeries.maxTotal) * 100);
              const retPct = Math.round((item.returned / chartSeries.maxTotal) * 100);

              return (
                <div
                  key={item.label}
                  className="flex-1 flex flex-col items-center justify-end h-full gap-2 group"
                  title={`${item.label}: ${item.confirmed} confirmed, ${item.pending} pending, ${item.returned} cancelled/RTO`}
                >
                  <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                    {totalBar}
                  </span>
                  <div className="w-full max-w-[40px] flex-1 flex flex-col justify-end gap-0.5">
                    {item.returned > 0 && (
                      <div
                        style={{ height: `${Math.max(8, retPct)}%` }}
                        className="w-full rounded-t-md bg-[#EF4444]/85 transition-all"
                      />
                    )}
                    {item.pending > 0 && (
                      <div
                        style={{ height: `${Math.max(8, pendPct)}%` }}
                        className="w-full bg-[#F59E0B]/85 transition-all"
                      />
                    )}
                    {item.confirmed > 0 && (
                      <div
                        style={{ height: `${Math.max(8, confPct)}%` }}
                        className="w-full rounded-b-md bg-[#22C55E]/85 transition-all"
                      />
                    )}
                    {totalBar === 0 && (
                      <div className="w-full h-1.5 rounded bg-white/[0.07]" />
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#94A3B8]">{item.label}</span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#94A3B8]">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
                Confirmed / Delivered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
                Pending Verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]" />
                Cancelled / RTO
              </span>
            </div>
            <span className="font-mono tabular-nums">
              Quota: {subscription.ordersUsedThisMonth}/{subscription.monthlyOrderLimit}
            </span>
          </div>
        </div>

        {/* AI Business Insights Panel */}
        <div className="lg:col-span-5 bg-[#192437] border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold font-display text-white">
                AI RTO Prevention Insights
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Live analysis of your store&apos;s city &amp; courier outcomes
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateInsights}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {aiLoading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{aiLoading ? 'Analyzing...' : aiInsights ? 'Refresh' : 'Analyze Store'}</span>
            </button>
          </div>

          {aiError && (
            <div className="p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {aiInsights ? (
            <div className="space-y-3 flex-1">
              <p className="text-sm font-medium text-white">{aiInsights.headline}</p>
              <div className="divide-y divide-white/[0.07]">
                {aiInsights.insights.slice(0, 3).map((ins, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#FF7A30]">{ins.title}</p>
                      <span className="text-[11px] font-mono text-[#22C55E] whitespace-nowrap">
                        {ins.impact}
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{ins.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center py-6 space-y-3 border-t border-white/[0.07]">
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Click <strong className="text-white">Analyze Store</strong> to generate tailored recommendations on risky cities, courier failure trends, and verification timing from your {orders.length} active orders.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('ai_assistant')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF7A30] hover:underline w-fit"
              >
                <span>Open full AI Business Assistant</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Recent Orders Table */}
      <section className="bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold font-display text-white">Recent Orders</h2>
            <p className="text-xs text-[#94A3B8]">
              Latest COD and prepaid transactions requiring verification or tracking
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs font-semibold text-[#FF7A30] hover:underline whitespace-nowrap"
          >
            View All Orders
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.07] text-xs font-medium text-[#94A3B8]">
                <th className="py-3 px-5">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 hidden md:table-cell">City</th>
                <th className="py-3 px-4 text-right">Value</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4 hidden sm:table-cell">Verification</th>
                <th className="py-3 px-5 hidden lg:table-cell">Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {orders.slice(0, 6).map((order) => (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order)}
                  className="hover:bg-[#202D40]/70 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-5">
                    <div className="font-mono text-xs font-semibold text-white tabular-nums">
                      {order.orderNumber}
                    </div>
                    <div className="text-xs text-[#94A3B8]">{formatShortDate(order.orderDate)}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-white truncate max-w-[160px]">
                      {order.customerName}
                    </div>
                    <div className="text-xs font-mono text-[#94A3B8] tabular-nums">
                      {order.phone}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#94A3B8] hidden md:table-cell">
                    {order.city}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                    {formatPkr(order.orderValuePkr)}
                  </td>
                  <td className="py-3.5 px-4">
                    <RiskIndicator level={order.riskLevel} score={order.riskScore} />
                  </td>
                  <td className="py-3.5 px-4 hidden sm:table-cell">
                    <VerificationStatusLabel status={order.verificationStatus} />
                  </td>
                  <td className="py-3.5 px-5 hidden lg:table-cell">
                    <DeliveryStatusLabel status={order.deliveryStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
