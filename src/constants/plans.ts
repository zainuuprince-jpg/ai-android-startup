import type { PlanId, SubscriptionPlanConfig } from '../types/ordersure.ts';

export const SUBSCRIPTION_PLANS: Record<PlanId, SubscriptionPlanConfig> = {
  free: {
    id: 'free',
    name: 'Free',
    audience: 'For testing early COD stores',
    pricePkr: 0,
    monthlyOrderLimit: 50,
    storeLimit: 1,
    aiRiskEnabled: false,
    aiAssistantEnabled: false,
    teamSeats: 1,
    features: [
      'Up to 50 orders per month',
      '1 active storefront',
      'Basic COD dashboard & order ledger',
      'Rule-based phone & address checks',
    ],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    audience: 'For growing Pakistani D2C brands',
    pricePkr: 999,
    monthlyOrderLimit: 500,
    storeLimit: 2,
    aiRiskEnabled: true,
    aiAssistantEnabled: false,
    teamSeats: 2,
    features: [
      'Up to 500 orders per month',
      'Up to 2 storefronts',
      'AI COD risk scoring & factor explanations',
      'Customer verification links & OTP validation',
    ],
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    audience: 'For scaling multi-city merchants',
    pricePkr: 2499,
    monthlyOrderLimit: 2500,
    storeLimit: 5,
    aiRiskEnabled: true,
    aiAssistantEnabled: true,
    teamSeats: 5,
    features: [
      'Up to 2,500 orders per month',
      'Up to 5 storefronts',
      'AI Business Assistant & RTO advisor',
      'Courier analytics & loss prevention reports',
    ],
  },
  business: {
    id: 'business',
    name: 'Business',
    audience: 'For high-volume retail operations',
    pricePkr: 4999,
    monthlyOrderLimit: 15000,
    storeLimit: 20,
    aiRiskEnabled: true,
    aiAssistantEnabled: true,
    teamSeats: 15,
    features: [
      'Up to 15,000 orders per month',
      'Up to 20 storefronts & team governance',
      'Priority AI risk & assistant throughput',
      'Custom courier integrations & audit exports',
    ],
  },
};

export const PAKISTAN_CITIES = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Bahawalpur',
  'Abbottabad',
  'Sargodha',
];

export const PAKISTAN_COURIERS = [
  'TCS Express',
  'Leopards Courier',
  'Trax Logistics',
  'PostEx',
  'M&P Express',
  'CallCourier',
];

export const RETURN_REASONS = [
  'Customer refused parcel at doorstep',
  'Phone switched off / unreachable after 3 attempts',
  'Incomplete or unlocatable street address',
  'Customer requested cancellation at delivery',
  'Cash unavailable at delivery time',
  'Duplicate order placed by mistake',
];

export const AVG_RTO_SHIPPING_COST_PKR = 320;
