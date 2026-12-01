/**
 * The alerts the team can get, by email and on Telegram. Each channel switches them on and off on its own, in
 * Admin › Settings › Notifications. Nothing here touches the server, so the settings page can use it too.
 */

export const ALERT_EVENTS = ["orders", "stock", "reviews", "couriers"] as const;
export type AlertEvent = (typeof ALERT_EVENTS)[number];
export type AlertEvents = Record<AlertEvent, boolean>;

export const ALL_EVENTS: AlertEvents = { orders: true, stock: true, reviews: true, couriers: true };

/** Switches as saved, with any missing (an alert added since) on. */
export const withDefaults = (events: Partial<AlertEvents> | undefined): AlertEvents => ({ ...ALL_EVENTS, ...events });

/** What each switch is, in the order the settings page shows them. */
export const ALERT_LABELS: { id: AlertEvent; label: string; description: string }[] = [
  { id: "orders", label: "New orders", description: "From the store, and the ones the team creates. Wallet and bank orders come with their transaction ID to check." },
  { id: "stock", label: "Stock running low", description: "When an order takes a size to its low-stock level, or sells it out." },
  { id: "reviews", label: "New reviews and feedback", description: "A buyer's product review, or feedback from the feedback page, waiting for your approval." },
  { id: "couriers", label: "Courier news", description: "A parcel delivered, coming back, cancelled or stuck, from Steadfast, Pathao or CarryBee." },
];

/** When a channel last sent an alert, and the last one that didn't go, for the settings page. */
export interface AlertStatus {
  lastSent?: { at: string; subject: string };
  lastError?: { at: string; subject: string; message: string };
}
