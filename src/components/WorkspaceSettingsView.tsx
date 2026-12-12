import React, { useState } from 'react';
import { Store as StoreIcon, Plus, Database, CheckCircle2, AlertCircle } from 'lucide-react';
import { PAKISTAN_CITIES, PAKISTAN_COURIERS } from '../constants/plans.ts';
import { formatPkr } from '../utils/format.ts';
import type {
  ActivityLog,
  Business,
  Store,
  Subscription,
  UserProfile,
} from '../types/ordersure.ts';

interface WorkspaceSettingsViewProps {
  profile: UserProfile;
  business: Business;
  stores: Store[];
  subscription: Subscription;
  logs: ActivityLog[];
  initialTab?: 'stores' | 'profile' | 'settings' | 'logs';
  onCreateStore: (data: {
    name: string;
    city: string;
    domain: string;
    defaultCourier: string;
    codFeePkr: number;
  }) => Promise<void>;
  onSelectActiveStore: (storeId: string) => Promise<void>;
  onUpdateProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'phone'>>) => Promise<void>;
  onUpdateBusiness: (
    updates: Partial<Pick<Business, 'name' | 'defaultCourier' | 'autoRiskThreshold' | 'currency'>>
  ) => Promise<void>;
  onSeedSample: () => Promise<void>;
}

export function WorkspaceSettingsView({
  profile,
  business,
  stores,
  subscription,
  logs,
  initialTab = 'stores',
  onCreateStore,
  onSelectActiveStore,
  onUpdateProfile,
  onUpdateBusiness,
  onSeedSample,
}: WorkspaceSettingsViewProps) {
  const [tab, setTab] = useState<'stores' | 'profile' | 'settings' | 'logs'>(initialTab);
  const [avatarErr, setAvatarErr] = useState(false);

  // Store creation state
  const [storeName, setStoreName] = useState('');
  const [storeCity, setStoreCity] = useState('Karachi');
  const [storeDomain, setStoreDomain] = useState('');
  const [storeCourier, setStoreCourier] = useState(PAKISTAN_COURIERS[0]);
  const [codFee, setCodFee] = useState('250');
  const [savingStore, setSavingStore] = useState(false);

  // Profile state
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [savingProfile, setSavingProfile] = useState(false);

  // Business Settings state
  const [bizName, setBizName] = useState(business.name);
  const [defaultCourier, setDefaultCourier] = useState(business.defaultCourier);
  const [riskThreshold, setRiskThreshold] = useState(String(business.autoRiskThreshold));
  const [currency, setCurrency] = useState(business.currency);
  const [savingBiz, setSavingBiz] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    if (stores.length >= subscription.storeLimit) {
      setErrorMsg(
        `Your ${subscription.planName} plan supports up to ${subscription.storeLimit} storefront(s). Upgrade your plan to add more.`
      );
      return;
    }
    if (storeName.trim().length < 2) {
      setErrorMsg('Store name must be at least 2 characters.');
      return;
    }

    setSavingStore(true);
    try {
      await onCreateStore({
        name: storeName.trim(),
        city: storeCity,
        domain: storeDomain.trim(),
        defaultCourier: storeCourier,
        codFeePkr: Math.max(0, Number(codFee) || 0),
      });
      setStoreName('');
      setStoreDomain('');
      setFeedback('Storefront added successfully.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create store.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    setSavingProfile(true);
    try {
      await onUpdateProfile({ displayName: displayName.trim(), phone: phone.trim() });
      setFeedback('Profile saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    setSavingBiz(true);
    try {
      await onUpdateBusiness({
        name: bizName.trim(),
        defaultCourier,
        autoRiskThreshold: Math.max(20, Math.min(95, Number(riskThreshold) || 65)),
        currency,
      });
      setFeedback('Business configuration saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingBiz(false);
    }
  };

  const handleSeed = async () => {
    setErrorMsg('');
    setFeedback('');
    setSeeding(true);
    try {
      await onSeedSample();
      setFeedback('Loaded 8 sample Pakistani COD orders into your active store.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load sample orders.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Segmented Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'stores', label: `Storefronts (${stores.length}/${subscription.storeLimit})` },
          { id: 'profile', label: 'Profile' },
          { id: 'settings', label: 'Business Settings' },
          { id: 'logs', label: 'Audit Logs' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id as typeof tab);
              setFeedback('');
              setErrorMsg('');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-[#FF7A30] text-white'
                : 'bg-[#192437] text-[#94A3B8] hover:text-white border border-white/[0.06]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs text-[#22C55E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {tab === 'stores' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            {stores.map((s) => {
              const active = s.id === profile.activeStoreId;
              return (
                <div
                  key={s.id}
                  className={`bg-[#192437] rounded-2xl p-5 border flex items-center justify-between gap-4 ${
                    active ? 'border-[#FF7A30]/60' : 'border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#202D40] flex items-center justify-center shrink-0">
                      <StoreIcon className="w-5 h-5 text-[#FF7A30]" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-white">{s.name}</p>
                      <p className="text-xs text-[#94A3B8]">
                        {s.city} · {s.defaultCourier} · COD Fee {formatPkr(s.codFeePkr)}
                      </p>
                      {s.domain && (
                        <p className="text-xs font-mono text-[#94A3B8]">{s.domain}</p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => onSelectActiveStore(s.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 ${
                      active
                        ? 'bg-[#22C55E]/15 text-[#22C55E]'
                        : 'bg-[#202D40] hover:bg-[#2a3950] text-white'
                    }`}
                  >
                    {active ? 'Active Store' : 'Switch'}
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAddStore}
            className="lg:col-span-5 bg-[#192437] border border-white/[0.08] rounded-2xl p-5 space-y-4 h-fit"
          >
            <h3 className="text-base font-semibold font-display text-white">Add New Storefront</h3>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-[#94A3B8]">Store Name</label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="e.g., Lahore Apparel Outlet"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#94A3B8]">Dispatch City</label>
                  <select
                    value={storeCity}
                    onChange={(e) => setStoreCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#94A3B8]">COD Fee (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={codFee}
                    onChange={(e) => setCodFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#94A3B8]">Default Courier</label>
                <select
                  value={storeCourier}
                  onChange={(e) => setStoreCourier(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                >
                  {PAKISTAN_COURIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#94A3B8]">Store Domain (optional)</label>
                <input
                  type="text"
                  value={storeDomain}
                  onChange={(e) => setStoreDomain(e.target.value)}
                  placeholder="shop.mybrand.pk"
                  className="w-full px-3 py-2 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingStore}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{savingStore ? 'Adding...' : 'Create Storefront'}</span>
            </button>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 max-w-xl space-y-5"
        >
          <div className="flex items-center gap-4 pb-4 border-b border-white/[0.08]">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#202D40] border border-white/10 shrink-0 flex items-center justify-center">
              {!avatarErr ? (
                <img
                  src="/src/assets/images/avatar_merchant_founder_1797079256398.jpg"
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-lg font-bold text-[#FF7A30]">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">{profile.displayName}</h3>
              <p className="text-xs text-[#94A3B8]">
                {profile.email} · Role: {profile.role}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs text-[#94A3B8]">Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#94A3B8]">Merchant Contact Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {tab === 'settings' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveBusiness}
            className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-semibold font-display text-white">
              Business &amp; Risk Configuration
            </h3>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-[#94A3B8]">Business Legal / Brand Name</label>
                <input
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[#94A3B8]">Default Courier</label>
                  <select
                    value={defaultCourier}
                    onChange={(e) => setDefaultCourier(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                  >
                    {PAKISTAN_COURIERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#94A3B8]">Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Business['currency'])}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#101827] border border-white/10 text-sm text-white"
                  >
                    <option value="PKR">PKR (Pakistan)</option>
                    <option value="AED">AED (UAE)</option>
                    <option value="USD">USD (International)</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#94A3B8]">
                  High-Risk Manual Review Threshold (0–100)
                </label>
                <input
                  type="number"
                  min={20}
                  max={95}
                  value={riskThreshold}
                  onChange={(e) => setRiskThreshold(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#101827] border border-white/10 font-mono text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingBiz}
              className="px-5 py-2.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold"
            >
              {savingBiz ? 'Saving...' : 'Save Business Settings'}
            </button>
          </form>

          <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-4 h-fit">
            <h3 className="text-base font-semibold font-display text-white">
              Developer &amp; Evaluation Tools
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Need realistic Pakistani COD orders to evaluate AI risk detection, verification links, and courier analytics? Load 8 sample orders across Lahore, Karachi, Islamabad, Multan, Faisalabad, Rawalpindi, and Peshawar.
            </p>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#202D40] hover:bg-[#2a3950] border border-white/10 text-xs font-semibold text-white"
            >
              <Database className="w-4 h-4 text-[#FF7A30]" />
              <span>{seeding ? 'Loading Sample Data...' : 'Load Sample Pakistani COD Orders'}</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
          {logs.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#94A3B8]">
              No audit log entries recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {logs.map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <span className="font-mono font-semibold text-[#FF7A30]">{log.action}</span>
                    <p className="text-white">{log.details}</p>
                  </div>
                  <span className="text-[#94A3B8] font-mono shrink-0">{log.actorEmail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
