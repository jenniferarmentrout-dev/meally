import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ─── SETUP ─────────────────────────────────────────────────────────────────────

// How notifications look when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge:  false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ─── PERMISSION ────────────────────────────────────────────────────────────────

/**
 * Requests notification permission.
 * On iOS, shows the native system prompt.
 * On Android 13+, also triggers the runtime permission.
 * Safe to call multiple times — only prompts once.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

// ─── IDENTIFIER HELPERS ────────────────────────────────────────────────────────

// Stable identifier so we can cancel and replace existing reminders
const MEAL_REMINDER_ID = 'meally-daily-meal-reminder';

function expiryNotifId(itemId: string) {
  return `meally-expiry-${itemId}`;
}

// ─── MEAL PLAN REMINDER ────────────────────────────────────────────────────────

/**
 * Schedules (or re-schedules) a daily meal-time notification.
 * Called whenever a new meal plan is generated.
 *
 * @param hour    Hour to fire (24h, default 17 = 5pm)
 * @param minute  Minute to fire (default 0)
 */
export async function scheduleMealReminder(hour = 17, minute = 0): Promise<void> {
  const granted = await requestNotificationPermission();
  if (!granted) return;

  // Cancel any existing meal reminder before creating a new one
  await Notifications.cancelScheduledNotificationAsync(MEAL_REMINDER_ID).catch(() => {});

  await Notifications.scheduleNotificationAsync({
    identifier: MEAL_REMINDER_ID,
    content: {
      title: "What's for dinner? 🍽️",
      body:  "Your meal plan is ready — tap to see tonight's meal.",
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

/**
 * Cancels the daily meal reminder (e.g. when user turns off notifications).
 */
export async function cancelMealReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(MEAL_REMINDER_ID).catch(() => {});
}

// ─── EXPIRY WARNINGS ───────────────────────────────────────────────────────────

/**
 * Schedules an expiry warning for an inventory item.
 *
 * - 3+ days away: fires at 9am, 2 days before expiry
 * - 0–2 days away: fires immediately with a tailored message
 * - Already expired: no notification (the in-app banner handles this)
 *
 * @param itemId     Unique inventory item ID (used to cancel if item is deleted)
 * @param itemName   Human-readable item name
 * @param expiryDate ISO date string (YYYY-MM-DD)
 */
export async function scheduleExpiryWarning(
  itemId: string,
  itemName: string,
  expiryDate: string,
): Promise<void> {
  const granted = await requestNotificationPermission();
  if (!granted) return;

  // Cancel any existing notification for this item first
  await cancelExpiryWarning(itemId);

  // Whole-day difference between today and the expiry date
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiryMidnight = new Date(`${expiryDate}T00:00:00`);
  const daysUntil = Math.round(
    (expiryMidnight.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Already expired — the kitchen banner handles this visually, no push needed
  if (daysUntil < 0) return;

  let fireAt: Date;
  let body:   string;

  if (daysUntil >= 3) {
    // Standard warning: 9am, 2 days before expiry
    fireAt = new Date(`${expiryDate}T12:00:00`);
    fireAt.setDate(fireAt.getDate() - 2);
    fireAt.setHours(9, 0, 0, 0);
    body = `${itemName} expires in 2 days — use it before it goes to waste.`;
  } else {
    // 0–2 days out: fire shortly (small delay so the notification arrives
    // after the "item added" toast, not on top of it)
    fireAt = new Date(Date.now() + 3000);
    body =
      daysUntil === 0 ? `${itemName} expires today — use it now!` :
      daysUntil === 1 ? `${itemName} expires tomorrow — use it soon.` :
                        `${itemName} expires in 2 days — use it before it goes to waste.`;
  }

  await Notifications.scheduleNotificationAsync({
    identifier: expiryNotifId(itemId),
    content: {
      title: '⚠️ Expiring soon',
      body,
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireAt,
    },
  });
}

/**
 * Cancels the expiry warning for a specific inventory item.
 * Call this when an item is deleted or its expiry date is cleared.
 */
export async function cancelExpiryWarning(itemId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(expiryNotifId(itemId)).catch(() => {});
}

// ─── ANDROID CHANNEL ───────────────────────────────────────────────────────────

/**
 * Creates the notification channel required by Android 8+.
 * Safe to call multiple times (no-op if already created).
 * Should be called once on app startup before any scheduling.
 */
export async function setupAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('meally-default', {
    name:       'Meally Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250],
    lightColor: '#4A90D9',
  });
}
