export interface Subscription {
  id: number;
  year: number;
  name: string;
  description: string;
  isDefault: boolean;
  duration: number;
  subscriptionAmount: number;
  callRightAmount: number;
  extraordinaryCallRightAmount: number;
  phoneAvailabilityAmount: number;
  callAvailability: number;
  includedHours: number;
  includedExtraordinaryHours: number;
  includedRemoteSupport: number;
  /** Normal hour price of the subscription (`ora_normale`). */
  hourPrice?: number;
  priceListId?: number | null;
  discount?: number;
}

export interface SubscriptionList {
  subscriptions: Subscription[];
}
