import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  Package,
  ShieldAlert,
  CheckCircle2,
  Truck,
  BarChart3,
  MessageSquare,
  Bell,
  CreditCard,
  Settings,
  Plus,
  LogOut,
  Menu,
  X,
  Store as StoreIcon,
} from 'lucide-react';
import { auth, logOut } from './lib/firebase.ts';
import {
  bootstrapTenantWorkspace,
  changeSubscriptionPlan,
  createOrderWithVerification,
  createStoreRecord,
  fetchTenantActivityLogs,
  fetchTenantCustomers,
  fetchTenantNotifications,
  fetchTenantOrders,
  fetchTenantPayments,
  markNotificationRead,
  removeOrder,
  seedSamplePakistaniOrders,
  syncPendingVerificationTokens,
  updateBusinessSettings,
  updateDeliveryWorkflow,
  updateOrderFields,
  updateUserProfileRecord,
  updateVerificationWorkflow,
} from './services/firestoreService.ts';
import { normalizePakistaniPhone } from './utils/format.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthOnboarding } from './components/AuthOnboarding.tsx';
import { CustomerVerifyPortal } from './components/CustomerVerifyPortal.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { AddOrderView } from './components/AddOrderView.tsx';
import { OrderDetailsView } from './components/OrderDetailsView.tsx';
import { RiskAnalysisView } from './components/RiskAnalysisView.tsx';
import { VerificationView } from './components/VerificationView.tsx';
import { DeliveryView } from './components/DeliveryView.tsx';
import { AnalyticsView } from './components/AnalyticsView.tsx';
import { AiAssistantView } from './components/AiAssistantView.tsx';
import { NotificationsView } from './components/NotificationsView.tsx';
import { SubscriptionView } from './components/SubscriptionView.tsx';
import { WorkspaceSettingsView } from './components/WorkspaceSettingsView.tsx';
import type {
  ActivityLog,
  AppScreen,
  Business,
  Customer,
  DeliveryStatus,
  NotificationItem,
  Order,
  PaymentMethod,
  PaymentTransaction,
  PlanId,
  RiskEvaluationResponse,
  Store,
  Subscription,
  UserProfile,
  VerificationStatus,
} from './types/ordersure.ts';

const SCREEN_TITLES: Record<AppScreen, string> = {
  dashboard: 'Dashboard',
  orders: 'All Orders',
  order_details: 'Order Details',
  add_order: 'Create Order',
  risk_analysis: 'AI Risk Analysis',
  verification: 'Customer Verification',
  delivery: 'Delivery Tracking',
  analytics: 'Analytics & Reports',
  ai_assistant: 'AI Business Assistant',
  notifications: 'Notifications',
  subscription: 'Subscriptions',
  payment_history: 'Payment History',
  stores: 'Storefronts',
  profile: 'Profile',
  settings: 'Settings',
};

function OrderSureShell() {
  const [verifyTokenFromUrl, setVerifyTokenFromUrl] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('verify');
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [screen, setScreen] = useState<AppScreen>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadWorkspaceData = useCallback(async (currentUser: User) => {
    setWorkspaceLoading(true);
    try {
      const boot = await bootstrapTenantWorkspace(currentUser);
      setProfile(boot.profile);
      setBusiness(boot.business);
      setStores(boot.stores);
      setSubscription(boot.subscription);

      const [ordList, custList, notifList, payList, logList] = await Promise.all([
        fetchTenantOrders(currentUser.uid),
        fetchTenantCustomers(currentUser.uid),
        fetchTenantNotifications(currentUser.uid),
        fetchTenantPayments(currentUser.uid),
        fetchTenantActivityLogs(currentUser.uid),
      ]);

      const tokensChanged = await syncPendingVerificationTokens(currentUser.uid, ordList);
      const finalOrders = tokensChanged ? await fetchTenantOrders(currentUser.uid) : ordList;

      setOrders(finalOrders);
      setCustomers(custList);
      setNotifications(notifList);
      setPayments(payList);
      setLogs(logList);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        loadWorkspaceData(u);
      } else {
        setProfile(null);
        setBusiness(null);
        setStores([]);
        setSubscription(null);
        setOrders([]);
      }
    });
    return unsubscribe;
  }, [loadWorkspaceData]);

  const activeStore = useMemo(() => {
    if (!stores.length) return null;
    return stores.find((s) => s.id === profile?.activeStoreId) || stores[0];
  }, [stores, profile]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const scoreOrderViaBackend = async (params: {
    customerName: string;
    phone: string;
    address: string;
    city: string;
    productName: string;
    quantity: number;
    orderValuePkr: number;
    paymentMethod: PaymentMethod;
    useAi: boolean;
  }): Promise<RiskEvaluationResponse> => {
    const cleanPhone = normalizePakistaniPhone(params.phone);
    const matchingCustomer = customers.find(
      (c) => normalizePakistaniPhone(c.phone) === cleanPhone
    );
    const recentSamePhone = orders.filter(
      (o) => normalizePakistaniPhone(o.phone) === cleanPhone
    ).length;

    const res = await fetch('/api/risk/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        planId: subscription?.planId || 'free',
        recentOrdersCountForPhone: recentSamePhone,
        priorCancellationsForPhone:
          (matchingCustomer?.cancelledOrders || 0) + (matchingCustomer?.returnedOrders || 0),
        priorDeliveriesForPhone: matchingCustomer?.deliveredOrders || 0,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Risk evaluation failed.');
    }
    return data as RiskEvaluationResponse;
  };

  const handleSaveNewOrder = async (data: {
    store: Store;
    customerName: string;
    phone: string;
    address: string;
    city: string;
    productName: string;
    quantity: number;
    orderValuePkr: number;
    paymentMethod: PaymentMethod;
    courier: string;
    useAi: boolean;
  }) => {
    if (!user || !subscription) return;
    const quotaRes = await fetch('/api/subscriptions/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId: subscription.planId,
        ordersUsedThisMonth: subscription.ordersUsedThisMonth,
        currentStoresCount: stores.length,
        action: 'create_order',
      }),
    });
    const quotaData = await quotaRes.json();
    if (!quotaRes.ok || !quotaData.allowed) {
      throw new Error(quotaData.reason || 'Order quota limit reached.');
    }

    const risk = await scoreOrderViaBackend(data);
    const created = await createOrderWithVerification({
      ownerId: user.uid,
      actorEmail: user.email || '',
      store: data.store,
      customerName: data.customerName,
      phone: data.phone,
      address: data.address,
      city: data.city,
      productName: data.productName,
      quantity: data.quantity,
      orderValuePkr: data.orderValuePkr,
      paymentMethod: data.paymentMethod,
      courier: data.courier,
      risk,
      subscription,
    });

    await loadWorkspaceData(user);
    setSelectedOrderId(created.id);
    setScreen('order_details');
  };

  const handleImportOrders = async (
    rows: Array<{
      customerName: string;
      phone: string;
      address: string;
      city: string;
      productName: string;
      quantity: number;
      orderValuePkr: number;
      paymentMethod: PaymentMethod;
    }>
  ) => {
    if (!user || !activeStore || !subscription) return;
    let currentUsed = subscription.ordersUsedThisMonth;
    for (const row of rows) {
      const risk = await scoreOrderViaBackend({ ...row, useAi: false });
      await createOrderWithVerification({
        ownerId: user.uid,
        actorEmail: user.email || '',
        store: activeStore,
        ...row,
        courier: activeStore.defaultCourier,
        risk,
        subscription: { ...subscription, ordersUsedThisMonth: currentUsed },
      });
      currentUsed += 1;
    }
    await loadWorkspaceData(user);
  };

  const handleUpdateOrder = async (orderId: string, updates: Partial<Order>) => {
    if (!user) return;
    await updateOrderFields(orderId, updates);
    await loadWorkspaceData(user);
    setEditingOrder(null);
    setSelectedOrderId(orderId);
    setScreen('order_details');
  };

  const handleDeleteOrder = async (order: Order) => {
    if (!user) return;
    await removeOrder(order, user.email || '');
    await loadWorkspaceData(user);
    setSelectedOrderId(null);
    setScreen('orders');
  };

  const handleReevaluateRisk = async (order: Order) => {
    if (!user) return;
    const risk = await scoreOrderViaBackend({
      customerName: order.customerName,
      phone: order.phone,
      address: order.address,
      city: order.city,
      productName: order.productName,
      quantity: order.quantity,
      orderValuePkr: order.orderValuePkr,
      paymentMethod: order.paymentMethod,
      useAi: Boolean(subscription?.aiRiskEnabled),
    });
    await updateOrderFields(order.id, {
      riskScore: risk.riskScore,
      riskLevel: risk.riskLevel,
      riskConfidence: risk.riskConfidence,
      riskFactors: risk.riskFactors,
      recommendedAction: risk.recommendedAction,
      riskSource: risk.riskSource,
      verificationStatus:
        risk.riskLevel === 'high' && order.verificationStatus === 'pending'
          ? 'manual_review'
          : order.verificationStatus,
    });
    await loadWorkspaceData(user);
  };

  const handleUpdateVerification = async (
    order: Order,
    status: VerificationStatus,
    note = ''
  ) => {
    if (!user) return;
    await updateVerificationWorkflow(order, status, note);
    await loadWorkspaceData(user);
  };

  const handleUpdateDelivery = async (
    order: Order,
    deliveryStatus: DeliveryStatus,
    courier: string,
    trackingNumber: string,
    attempts: number,
    returnReason: string
  ) => {
    if (!user) return;
    await updateDeliveryWorkflow(
      order,
      deliveryStatus,
      courier,
      trackingNumber,
      attempts,
      returnReason
    );
    await loadWorkspaceData(user);
  };

  const handlePreviewCustomerLink = (tokenId: string) => {
    setVerifyTokenFromUrl(tokenId);
  };

  if (verifyTokenFromUrl) {
    return (
      <CustomerVerifyPortal
        tokenId={verifyTokenFromUrl}
        onExit={
          user
            ? () => {
                const url = new URL(window.location.href);
                url.searchParams.delete('verify');
                window.history.replaceState({}, '', url.toString());
                setVerifyTokenFromUrl(null);
                loadWorkspaceData(user);
              }
            : undefined
        }
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#101827] flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-10 h-10 rounded-xl bg-[#FF7A30] flex items-center justify-center font-bold font-display text-lg">
          OS
        </div>
        <p className="text-sm text-[#94A3B8]">Initializing OrderSure...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthOnboarding />;
  }

  const navItems: Array<{ id: AppScreen; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <Package className="w-4 h-4" /> },
    { id: 'risk_analysis', label: 'AI Risk', icon: <ShieldAlert className="w-4 h-4" /> },
    { id: 'verification', label: 'Verification', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'delivery', label: 'Delivery', icon: <Truck className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'ai_assistant', label: 'AI Assistant', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'notifications', label: 'Alerts', icon: <Bell className="w-4 h-4" /> },
    { id: 'subscription', label: 'Billing', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'settings', label: 'Stores & Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const navigateTo = (target: AppScreen) => {
    if (target !== 'add_order') setEditingOrder(null);
    setScreen(target);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#101827] text-white flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-[260px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#101827] p-5 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <span className="text-xl font-bold font-display tracking-tight text-white">
              OrderSure
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive =
                screen === item.id ||
                (item.id === 'orders' && (screen === 'order_details' || screen === 'add_order')) ||
                (item.id === 'subscription' && screen === 'payment_history') ||
                (item.id === 'settings' && (screen === 'stores' || screen === 'profile'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#FF7A30] text-white'
                      : 'text-[#94A3B8] hover:text-white hover:bg-[#192437]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="font-mono text-xs tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/[0.08] space-y-3">
          {activeStore && (
            <button
              type="button"
              onClick={() => navigateTo('stores')}
              className="w-full text-left px-3 py-2.5 rounded-xl bg-[#192437] border border-white/[0.06] hover:border-white/15 transition-colors"
            >
              <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <StoreIcon className="w-3.5 h-3.5 text-[#FF7A30]" />
                <span className="truncate">{activeStore.name}</span>
              </div>
              <p className="text-[11px] font-mono text-[#94A3B8] mt-0.5 truncate">
                {subscription?.planName || 'Trial'} · {subscription?.ordersUsedThisMonth || 0}/
                {subscription?.monthlyOrderLimit || 0}
              </p>
            </button>
          )}
          <button
            type="button"
            onClick={() => logOut()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#94A3B8] hover:text-white hover:bg-[#192437] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 border-b border-white/[0.08] bg-[#101827]/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#94A3B8] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold font-display text-white truncate">
              {SCREEN_TITLES[screen]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingOrder(null);
                navigateTo('add_order');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>New Order</span>
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!profile || !business || !activeStore || !subscription ? (
            <div className="py-16 text-center text-sm text-[#94A3B8]">
              Loading your merchant workspace...
            </div>
          ) : (
            <>
              {screen === 'dashboard' && (
                <DashboardView
                  orders={orders}
                  subscription={subscription}
                  loading={workspaceLoading}
                  onNavigate={navigateTo}
                  onSelectOrder={(o) => {
                    setSelectedOrderId(o.id);
                    setScreen('order_details');
                  }}
                  onSeedSample={async () => {
                    await seedSamplePakistaniOrders(
                      user.uid,
                      user.email || '',
                      activeStore,
                      subscription
                    );
                    await loadWorkspaceData(user);
                  }}
                />
              )}

              {screen === 'orders' && (
                <OrdersView
                  orders={orders}
                  activeStore={activeStore}
                  subscription={subscription}
                  onCreateOrderClick={() => {
                    setEditingOrder(null);
                    setScreen('add_order');
                  }}
                  onSelectOrder={(o) => {
                    setSelectedOrderId(o.id);
                    setScreen('order_details');
                  }}
                  onImportOrders={handleImportOrders}
                />
              )}

              {screen === 'add_order' && (
                <AddOrderView
                  stores={stores}
                  activeStore={activeStore}
                  subscription={subscription}
                  existingOrder={editingOrder}
                  onCancel={() => setScreen(editingOrder ? 'order_details' : 'orders')}
                  onSaveNewOrder={handleSaveNewOrder}
                  onUpdateOrder={handleUpdateOrder}
                />
              )}

              {screen === 'order_details' && selectedOrder && (
                <OrderDetailsView
                  order={selectedOrder}
                  canUseAiRisk={subscription.aiRiskEnabled}
                  onBack={() => setScreen('orders')}
                  onEdit={(o) => {
                    setEditingOrder(o);
                    setScreen('add_order');
                  }}
                  onDelete={handleDeleteOrder}
                  onReevaluateRisk={handleReevaluateRisk}
                  onUpdateVerification={handleUpdateVerification}
                  onUpdateDelivery={handleUpdateDelivery}
                  onPreviewCustomerLink={handlePreviewCustomerLink}
                />
              )}

              {screen === 'risk_analysis' && (
                <RiskAnalysisView
                  orders={orders}
                  canUseAiRisk={subscription.aiRiskEnabled}
                  onSelectOrder={(o) => {
                    setSelectedOrderId(o.id);
                    setScreen('order_details');
                  }}
                  onReevaluateRisk={handleReevaluateRisk}
                  onUpdateVerification={(o, status) => handleUpdateVerification(o, status)}
                />
              )}

              {screen === 'verification' && (
                <VerificationView
                  orders={orders}
                  smsProviderStatus={business.smsProviderStatus}
                  onPreviewCustomerLink={handlePreviewCustomerLink}
                  onUpdateVerification={(o, status) => handleUpdateVerification(o, status)}
                  onSelectOrder={(o) => {
                    setSelectedOrderId(o.id);
                    setScreen('order_details');
                  }}
                />
              )}

              {screen === 'delivery' && (
                <DeliveryView
                  orders={orders}
                  onSelectOrder={(o) => {
                    setSelectedOrderId(o.id);
                    setScreen('order_details');
                  }}
                  onUpdateDelivery={handleUpdateDelivery}
                />
              )}

              {screen === 'analytics' && <AnalyticsView orders={orders} />}

              {screen === 'ai_assistant' && (
                <AiAssistantView
                  orders={orders}
                  stores={stores}
                  subscription={subscription}
                  onUpgradeClick={() => setScreen('subscription')}
                />
              )}

              {screen === 'notifications' && (
                <NotificationsView
                  notifications={notifications}
                  orders={orders}
                  onMarkRead={async (id) => {
                    await markNotificationRead(id);
                    await loadWorkspaceData(user);
                  }}
                  onSelectOrder={(o) => {
                    setSelectedOrderId(o.id);
                    setScreen('order_details');
                  }}
                />
              )}

              {(screen === 'subscription' || screen === 'payment_history') && (
                <SubscriptionView
                  subscription={subscription}
                  payments={payments}
                  storesCount={stores.length}
                  initialTab={screen === 'payment_history' ? 'history' : 'plans'}
                  onChangePlan={async (planId: PlanId, method: string) => {
                    await changeSubscriptionPlan(user.uid, user.email || '', planId, method);
                    await loadWorkspaceData(user);
                  }}
                />
              )}

              {(screen === 'stores' || screen === 'profile' || screen === 'settings') && (
                <WorkspaceSettingsView
                  profile={profile}
                  business={business}
                  stores={stores}
                  subscription={subscription}
                  logs={logs}
                  initialTab={
                    screen === 'profile'
                      ? 'profile'
                      : screen === 'settings'
                      ? 'settings'
                      : 'stores'
                  }
                  onCreateStore={async (data) => {
                    await createStoreRecord(user.uid, data);
                    await loadWorkspaceData(user);
                  }}
                  onSelectActiveStore={async (storeId) => {
                    await updateUserProfileRecord(user.uid, { activeStoreId: storeId });
                    await loadWorkspaceData(user);
                  }}
                  onUpdateProfile={async (updates) => {
                    await updateUserProfileRecord(user.uid, updates);
                    await loadWorkspaceData(user);
                  }}
                  onUpdateBusiness={async (updates) => {
                    await updateBusinessSettings(user.uid, updates);
                    await loadWorkspaceData(user);
                  }}
                  onSeedSample={async () => {
                    await seedSamplePakistaniOrders(
                      user.uid,
                      user.email || '',
                      activeStore,
                      subscription
                    );
                    await loadWorkspaceData(user);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb-Zone Anchor) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#101827]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center px-1">
        {[
          { id: 'dashboard' as AppScreen, label: 'Home', icon: LayoutDashboard },
          { id: 'orders' as AppScreen, label: 'Orders', icon: Package },
          { id: 'risk_analysis' as AppScreen, label: 'Risk AI', icon: ShieldAlert },
          { id: 'verification' as AppScreen, label: 'Verify', icon: CheckCircle2 },
          { id: 'delivery' as AppScreen, label: 'Delivery', icon: Truck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = screen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTo(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                active ? 'text-[#FF7A30]' : 'text-[#94A3B8]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Slide-Over Menu for Remaining SaaS Screens */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex">
          <div className="w-72 bg-[#101827] border-r border-white/10 p-5 flex flex-col justify-between h-full">
            <div className="space-y-5 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold font-display text-white">OrderSure</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-[#94A3B8] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium ${
                      screen === item.id
                        ? 'bg-[#FF7A30] text-white'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#192437]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span className="font-mono text-xs">{unreadCount}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => logOut()}
              className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-sm text-[#94A3B8] hover:text-white"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OrderSureShell />
    </ErrorBoundary>
  );
}
