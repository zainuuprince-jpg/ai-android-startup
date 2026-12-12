import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, CreditCard } from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../constants/plans.ts';
import { formatPkr } from '../utils/format.ts';
import type { PaymentTransaction, PlanId, Subscription, SubscriptionPlanConfig } from '../types/ordersure.ts';

interface SubscriptionViewProps {
  subscription: Subscription;
  payments: PaymentTransaction[];
  storesCount: number;
  initialTab?: 'plans' | 'history';
  onChangePlan: (planId: PlanId, paymentMethod: string) => Promise<void>;
}

export function SubscriptionView({
  subscription,
  payments,
  storesCount,
  initialTab = 'plans',
  onChangePlan,
}: SubscriptionViewProps) {
  const [tab, setTab] = useState<'plans' | 'history'>(initialTab);
  const [plans, setPlans] = useState<SubscriptionPlanConfig[]>(Object.values(SUBSCRIPTION_PLANS));
  const [paymentMethod, setPaymentMethod] = useState('JazzCash / Easypaisa (Sandbox)');
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.plans)) setPlans(d.plans);
      })
      .catch(() => {});
  }, []);

  const handleSelectPlan = async (planId: PlanId) => {
    setNotice('');
    setBusyPlan(planId);
    try {
      await onChangePlan(planId, paymentMethod);
      setNotice(`Subscription updated to ${SUBSCRIPTION_PLANS[planId].name} plan.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update subscription.');
    } finally {
      setBusyPlan(null);
    }
  };

  const usagePct = Math.min(
    100,
    Math.round((subscription.ordersUsedThisMonth / Math.max(1, subscription.monthlyOrderLimit)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Current Plan & Server Quota Summary */}
      <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span>Active Plan</span>
            <span>·</span>
            <span className="capitalize text-[#22C55E] font-medium">{subscription.status}</span>
          </div>
          <h2 className="text-2xl font-bold font-display text-white">
            {subscription.planName}{' '}
            <span className="font-mono text-lg text-[#FF7A30] tabular-nums">
              {subscription.pricePkr === 0 ? 'Free' : `${formatPkr(subscription.pricePkr)}/mo`}
            </span>
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Storefronts used: <span className="font-mono text-white">{storesCount}/{subscription.storeLimit}</span> · AI Risk:{' '}
            <span className="text-white">{subscription.aiRiskEnabled ? 'Enabled' : 'Upgrade required'}</span> · AI Assistant:{' '}
            <span className="text-white">{subscription.aiAssistantEnabled ? 'Enabled' : 'Upgrade required'}</span>
          </p>
        </div>

        <div className="w-full lg:w-72 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#94A3B8]">Monthly Order Quota</span>
            <span className="font-mono text-white tabular-nums">
              {subscription.ordersUsedThisMonth} / {subscription.monthlyOrderLimit.toLocaleString()}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#101827] overflow-hidden">
            <div style={{ width: `${usagePct}%` }} className="h-full bg-[#FF7A30] rounded-full" />
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#192437] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setTab('plans')}
            className={`px-4 py-2 rounded-lg text-xs font-medium ${
              tab === 'plans' ? 'bg-[#FF7A30] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Subscription Plans
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-medium ${
              tab === 'history' ? 'bg-[#FF7A30] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Payment History ({payments.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
          <Info className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span>Sandbox Billing Mode — Connect live JazzCash / Stripe credentials for production charges.</span>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E]">
          {notice}
        </div>
      )}

      {tab === 'plans' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#94A3B8]">Checkout Method:</span>
            {[
              'JazzCash / Easypaisa (Sandbox)',
              'Visa / Mastercard (Sandbox)',
              'IBFT Bank Transfer (Sandbox)',
            ].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  paymentMethod === m
                    ? 'bg-[#202D40] border-[#FF7A30] text-white'
                    : 'bg-[#192437] border-white/[0.08] text-[#94A3B8]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan) => {
              const isCurrent = subscription.planId === plan.id && subscription.status === 'active';
              return (
                <div
                  key={plan.id}
                  className={`bg-[#192437] rounded-2xl p-5 flex flex-col justify-between space-y-5 border ${
                    plan.id === 'professional'
                      ? 'border-[#FF7A30]/60'
                      : 'border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-[#94A3B8]">{plan.audience}</p>
                      <h3 className="text-lg font-bold font-display text-white mt-0.5">
                        {plan.name}
                      </h3>
                    </div>

                    <div className="font-mono text-2xl font-bold text-white tabular-nums">
                      {plan.pricePkr === 0 ? 'Rs. 0' : formatPkr(plan.pricePkr)}
                      <span className="text-xs font-sans font-normal text-[#94A3B8]"> /month</span>
                    </div>

                    <ul className="space-y-2 pt-2 border-t border-white/[0.07] text-xs text-[#94A3B8]">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent || busyPlan === plan.id}
                    onClick={() => handleSelectPlan(plan.id)}
                    className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors min-h-[42px] ${
                      isCurrent
                        ? 'bg-[#202D40] text-[#94A3B8] cursor-default'
                        : 'bg-[#FF7A30] hover:bg-[#e86a22] text-white'
                    }`}
                  >
                    {isCurrent
                      ? 'Current Plan'
                      : busyPlan === plan.id
                      ? 'Updating...'
                      : `Switch to ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
          {payments.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CreditCard className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-sm font-medium text-white">No billing transactions yet</p>
              <p className="text-xs text-[#94A3B8]">
                Plan upgrades and billing records will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-[#94A3B8]">
                    <th className="py-3.5 px-5">Reference</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Payment Method</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-5">Mode &amp; Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {payments.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3.5 px-5 font-mono text-xs text-white tabular-nums">
                        {tx.referenceCode}
                      </td>
                      <td className="py-3.5 px-4 text-white font-medium">{tx.planName}</td>
                      <td className="py-3.5 px-4 text-xs text-[#94A3B8]">{tx.paymentMethod}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                        {formatPkr(tx.amountPkr)}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#94A3B8] capitalize">
                        {tx.mode.replace('_', ' ')} · <span className="text-[#22C55E]">{tx.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
