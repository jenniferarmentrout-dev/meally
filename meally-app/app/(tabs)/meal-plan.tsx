import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, Pressable, RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { haptic } from '@/utils/haptics';
import { MealPlanSkeletonList } from '@/components/SkeletonLoader';
import { useToast } from '@/components/Toast';
import { FadeInItem } from '@/components/animations';
import { useMealPlanStore } from '@/store/mealPlanStore';
import { useIsGold } from '@/store/authStore';
import { DayOfWeek, MealSlot, DayMeals } from '@/types';

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

// Calendar week is Sun → Sat. The plan covers from "today" through Saturday,
// capped at 3 days for Free / 7 for Gold (whichever is smaller).
const WEEK_DAYS_IN_ORDER: DayOfWeek[] = [
  'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday',
];
const ALL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];
const FREE_MAX_DAYS = 3;
const GOLD_MAX_DAYS = 7;

const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday',
  thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday',
};
const DAY_SHORT: Record<DayOfWeek, string> = {
  monday: 'MON', tuesday: 'TUE', wednesday: 'WED',
  thursday: 'THU', friday: 'FRI', saturday: 'SAT', sunday: 'SUN',
};
const JS_DAY_TO_DOW: Record<number, DayOfWeek> = {
  0: 'sunday', 1: 'monday', 2: 'tuesday', 3: 'wednesday',
  4: 'thursday', 5: 'friday', 6: 'saturday',
};

// Friendly nudges shown when the plan is shorter than the user's tier max
// because they generated late in the week. Aim: celebratory, never apologetic.
function friendlyShortPlanMessage(plannedCount: number, daysUntilSunday: number, isGold: boolean): string | null {
  const maxForTier = isGold ? GOLD_MAX_DAYS : FREE_MAX_DAYS;
  if (plannedCount >= maxForTier) return null;

  const tierLabel = isGold ? '7-day' : '3-day';

  if (plannedCount === 1 && daysUntilSunday === 0) {
    // They generated today and today is Saturday → only 1 day, Sunday is tomorrow
    return `Tonight's plan is ready! 🌱  Sunday rolls around tomorrow — generate again then for a fresh ${tierLabel} plan.`;
  }
  if (plannedCount === 1) {
    // Likely generated on a Saturday (or any case where only 1 day remains)
    return `Here's tonight's idea! 🌱  When Sunday comes, you can generate a fresh ${tierLabel} plan for the new week.`;
  }
  if (daysUntilSunday <= 1) {
    // 2-day plan, Sunday is tomorrow or today
    return `${plannedCount} days to round out the week 🌿  Generate a fresh ${tierLabel} plan starting Sunday for the full week ahead.`;
  }
  return `${plannedCount} days to finish out the week 🌿  Generate again on Sunday for a fresh ${tierLabel} plan.`;
}

function daysUntilSundayInclusive(today: DayOfWeek): number {
  // Sun=0, Mon=1, ... Sat=6 → days until next Sunday (today=Sun → 0)
  const idx = WEEK_DAYS_IN_ORDER.indexOf(today);
  return idx === 0 ? 0 : 7 - idx;
}

const SLOT_EMOJI: Record<MealSlot, string>  = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' };
const SLOT_LABEL: Record<MealSlot, string>  = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

const MOOD_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Any',               value: 'any'          },
  { label: 'Comfort food',      value: 'comforting'   },
  { label: 'Light & healthy',   value: 'light'        },
  { label: 'Quick & easy',      value: 'quick'        },
  { label: 'Try something new', value: 'adventurous'  },
  { label: 'Hearty',            value: 'hearty'       },
  { label: 'Indulgent',         value: 'indulgent'    },
  { label: 'Spicy',             value: 'spicy'        },
];

const CUISINE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Any',              value: 'any'              },
  { label: 'Italian',          value: 'italian'          },
  { label: 'Mexican',          value: 'mexican'          },
  { label: 'American',         value: 'american'         },
  { label: 'French',           value: 'french'           },
  { label: 'Mediterranean',    value: 'mediterranean'    },
  { label: 'Indian',           value: 'indian'           },
  { label: 'Japanese',         value: 'japanese'         },
  { label: 'Chinese',          value: 'chinese'          },
  { label: 'Thai',             value: 'thai'             },
  { label: 'Korean',           value: 'korean'           },
  { label: 'Vietnamese',       value: 'vietnamese'       },
  { label: 'Greek',            value: 'greek'            },
  { label: 'Spanish',          value: 'spanish'          },
  { label: 'Middle Eastern',   value: 'middle eastern'   },
  { label: 'Turkish',          value: 'turkish'          },
  { label: 'Moroccan',         value: 'moroccan'         },
  { label: 'Lebanese',         value: 'lebanese'         },
  { label: 'Caribbean',        value: 'caribbean'        },
  { label: 'Brazilian',        value: 'brazilian'        },
  { label: 'German',           value: 'german'           },
  { label: 'British',          value: 'british'          },
  { label: 'Irish',            value: 'irish'            },
  { label: 'Eastern European', value: 'eastern european' },
  { label: 'African',          value: 'african'          },
  { label: 'Peruvian',         value: 'peruvian'         },
];

// ─── GENERATE MODAL ────────────────────────────────────────────────────────────

function GenerateModal({
  visible, onClose, onGenerate, isGenerating,
}: {
  visible: boolean;
  onClose: () => void;
  onGenerate: (opts: { mood?: string; cuisine?: string; wasteReduction?: boolean }) => void;
  isGenerating: boolean;
}) {
  const colors      = useColors();
  const modalStyles = useMemo(() => createModalStyles(colors), [colors]);

  const [mood,           setMood]           = useState('any');
  const [cuisine,        setCuisine]        = useState('any');
  const [wasteReduction, setWasteReduction] = useState(false);

  const handleGenerate = () => {
    onGenerate({
      mood:           mood    !== 'any' ? mood    : undefined,
      cuisine:        cuisine !== 'any' ? cuisine : undefined,
      wasteReduction: wasteReduction || undefined,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={modalStyles.backdrop} onPress={onClose} />
      <View style={modalStyles.sheet}>
        <View style={modalStyles.handle} />
        <Text style={modalStyles.title}>Generate New Plan</Text>
        <Text style={modalStyles.subtitle}>Customise your week (optional)</Text>

        <Text style={modalStyles.label}>Mood</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={modalStyles.chipRow}>
          {MOOD_OPTIONS.map((m) => (
            <TouchableOpacity
              key={m.value}
              style={[modalStyles.chip, mood === m.value && modalStyles.chipActive]}
              onPress={() => setMood(m.value)}
            >
              <Text style={[modalStyles.chipText, mood === m.value && modalStyles.chipTextActive]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={modalStyles.label}>Cuisine</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={modalStyles.chipRow}>
          {CUISINE_OPTIONS.map((c) => (
            <TouchableOpacity
              key={c.value}
              style={[modalStyles.chip, cuisine === c.value && modalStyles.chipActive]}
              onPress={() => setCuisine(c.value)}
            >
              <Text style={[modalStyles.chipText, cuisine === c.value && modalStyles.chipTextActive]}>
                {c.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity
          style={[modalStyles.toggleRow, wasteReduction && modalStyles.toggleRowActive]}
          onPress={() => setWasteReduction((v) => !v)}
          activeOpacity={0.8}
        >
          <View>
            <Text style={modalStyles.toggleLabel}>🌿  Use pantry items first</Text>
            <Text style={modalStyles.toggleSublabel}>Plan meals around what you already have</Text>
          </View>
          <View style={[modalStyles.toggle, wasteReduction && modalStyles.toggleOn]}>
            <View style={[modalStyles.toggleThumb, wasteReduction && modalStyles.toggleThumbOn]} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[modalStyles.generateBtn, isGenerating && modalStyles.generateBtnDisabled]}
          onPress={handleGenerate}
          disabled={isGenerating}
        >
          {isGenerating ? (
            <ActivityIndicator color={colors.textLight} size="small" />
          ) : (
            <Text style={modalStyles.generateBtnText}>✨  Generate 7-Day Plan</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={modalStyles.cancelBtn} onPress={onClose} disabled={isGenerating}>
          <Text style={modalStyles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ─── SLOT ROW ──────────────────────────────────────────────────────────────────

function SlotRow({
  slot, meal, isGold, isRegenerating, onRegenerate, onViewRecipe,
}: {
  slot:          MealSlot;
  meal:          string | undefined;
  isGold:        boolean;
  isRegenerating: boolean;
  onRegenerate:  () => void;
  onViewRecipe:  () => void;
}) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const handlePress = () => {
    if (!meal) return;
    const buttons: any[] = [{ text: 'Cancel', style: 'cancel' }];
    if (isGold) buttons.push({ text: '🔄  Swap meal', onPress: onRegenerate });
    buttons.push({ text: '📖  View Recipe', onPress: onViewRecipe });
    Alert.alert(SLOT_LABEL[slot], meal, buttons);
  };

  return (
    <TouchableOpacity
      style={styles.slotRow}
      onPress={handlePress}
      activeOpacity={meal ? 0.7 : 1}
      disabled={isRegenerating}
    >
      <Text style={styles.slotEmoji}>{SLOT_EMOJI[slot]}</Text>
      <View style={styles.slotContent}>
        <Text style={styles.slotLabel}>{SLOT_LABEL[slot]}</Text>
        {isRegenerating ? (
          <View style={styles.regeneratingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.regeneratingText}>Finding a meal…</Text>
          </View>
        ) : meal ? (
          <Text style={styles.slotMeal} numberOfLines={2}>{meal}</Text>
        ) : (
          <Text style={styles.slotEmpty}>Not planned</Text>
        )}
      </View>
      {meal && !isRegenerating && (
        <Text style={styles.slotChevron}>›</Text>
      )}
    </TouchableOpacity>
  );
}

// ─── DAY CARD ──────────────────────────────────────────────────────────────────

function DayCard({
  day, dayMeals, mealSlots, isToday, isLocked, isGold, regeneratingSlot,
  onRegenerateSlot, onViewRecipe,
}: {
  day:             DayOfWeek;
  dayMeals:        DayMeals | undefined;
  mealSlots:       MealSlot[];
  isToday:         boolean;
  isLocked:        boolean;
  isGold:          boolean;
  regeneratingSlot: MealSlot | null;
  onRegenerateSlot: (slot: MealSlot) => void;
  onViewRecipe:    (meal: string) => void;
}) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.dayCard, isToday && styles.dayCardToday, isLocked && styles.dayCardLocked]}>
      {/* Day header */}
      <View style={styles.dayHeader}>
        <View style={styles.dayLabelRow}>
          <Text style={[styles.dayShort, isToday && styles.dayShortToday]}>
            {DAY_SHORT[day]}
          </Text>
          {isToday && <View style={styles.todayDot} />}
        </View>
        {isLocked && (
          <View style={styles.lockedBadge}>
            <Text style={styles.lockedBadgeText}>⭐ Gold</Text>
          </View>
        )}
      </View>

      {/* Meal slots */}
      {isLocked ? (
        <TouchableOpacity
          onPress={() => Alert.alert('Meally Gold ⭐', 'Upgrade to Gold to unlock 7-day meal plans.', [
            { text: 'Not now', style: 'cancel' },
            { text: 'Upgrade', onPress: () => {} },
          ])}
          style={styles.lockedContent}
        >
          <Text style={styles.lockedText}>Upgrade to unlock this day</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.slotList}>
          {mealSlots.map((slot, i) => (
            <View key={slot}>
              {i > 0 && <View style={styles.slotDivider} />}
              <SlotRow
                slot={slot}
                meal={dayMeals?.[slot]}
                isGold={isGold}
                isRegenerating={regeneratingSlot === slot}
                onRegenerate={() => onRegenerateSlot(slot)}
                onViewRecipe={() => onViewRecipe(dayMeals?.[slot] ?? '')}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ─── MAIN SCREEN ───────────────────────────────────────────────────────────────

export default function MealPlanScreen() {
  const router   = useRouter();
  const colors   = useColors();
  const styles   = useMemo(() => createStyles(colors), [colors]);
  const isGold   = useIsGold();
  const toast    = useToast();

  const {
    mealPlan, isLoading, isGenerating,
    fetchMealPlan, generatePlan, regenerateDay,
  } = useMealPlanStore();

  const [showModal,  setShowModal]  = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [regenerating, setRegenerating] = useState<{ day: DayOfWeek; slot: MealSlot } | null>(null);

  const todayDow   = JS_DAY_TO_DOW[new Date().getDay()];

  // Days the plan actually covers — sent by the server in chronological order
  // (today through Saturday, capped at the tier max). Falls back to an empty
  // list if no plan exists yet.
  const plannedDays: DayOfWeek[] = (mealPlan?.days ?? []) as DayOfWeek[];

  // Which meal slots are configured for this plan
  const mealSlots: MealSlot[] = (mealPlan?.mealSlots ?? ['dinner']) as MealSlot[];

  useFocusEffect(
    useCallback(() => { fetchMealPlan(); }, [])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await fetchMealPlan(); } finally { setRefreshing(false); }
  }, [fetchMealPlan]);

  const handleGenerate = async (opts?: { mood?: string; cuisine?: string; wasteReduction?: boolean }) => {
    setShowModal(false);
    haptic.medium();
    try {
      await generatePlan(opts);
      haptic.success();
      toast.show('Meal plan generated', 'success');
    } catch (err: any) {
      haptic.error();
      toast.show(err?.message || 'Could not generate your meal plan. Please try again.', 'error');
    }
  };

  const handleRegenerateSlot = async (day: DayOfWeek, slot: MealSlot) => {
    setRegenerating({ day, slot });
    haptic.light();
    try {
      await regenerateDay(day, slot);
      haptic.success();
      toast.show(`${DAY_LABELS[day]} ${SLOT_LABEL[slot].toLowerCase()} updated`, 'success');
    } catch {
      haptic.error();
      toast.show(`Could not regenerate ${DAY_LABELS[day]} ${SLOT_LABEL[slot].toLowerCase()}. Please try again.`, 'error');
    } finally {
      setRegenerating(null);
    }
  };

  const handleViewRecipe = (meal: string) => {
    if (!meal) return;
    router.push({ pathname: '/(tabs)/recipes', params: { generate: meal } });
  };

  const hasAnyMeal = mealPlan && plannedDays.some((d) => {
    const dayData = mealPlan[d];
    return dayData && typeof dayData === 'object' && Object.values(dayData).some(Boolean);
  });

  // Friendly heads-up when the plan covers fewer days than tier max
  const shortPlanMessage = mealPlan
    ? friendlyShortPlanMessage(plannedDays.length, daysUntilSundayInclusive(todayDow), isGold)
    : null;

  if (isLoading && !refreshing) {
    return <MealPlanSkeletonList />;
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Week header */}
        <View style={styles.weekHeader}>
          <Text style={styles.weekTitle}>This Week</Text>
          {mealPlan?.weekStartDate && (
            <Text style={styles.weekSubtitle}>
              Week of {new Date(mealPlan.weekStartDate + 'T12:00:00').toLocaleDateString('en-US', {
                month: 'long', day: 'numeric',
              })}
            </Text>
          )}
        </View>

        {/* Friendly nudge when the plan is shorter than tier max */}
        {hasAnyMeal && shortPlanMessage && (
          <View style={styles.shortPlanBanner}>
            <Text style={styles.shortPlanBannerText}>{shortPlanMessage}</Text>
          </View>
        )}

        {hasAnyMeal ? (
          <View style={styles.dayList}>
            {plannedDays.map((day, index) => (
              <FadeInItem key={day} index={index}>
                <DayCard
                  day={day}
                  dayMeals={mealPlan?.[day] as DayMeals | undefined}
                  mealSlots={mealSlots}
                  isToday={day === todayDow}
                  isLocked={false}
                  isGold={isGold}
                  regeneratingSlot={
                    regenerating?.day === day ? regenerating.slot : null
                  }
                  onRegenerateSlot={(slot) => handleRegenerateSlot(day, slot)}
                  onViewRecipe={handleViewRecipe}
                />
              </FadeInItem>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📅</Text>
            <Text style={styles.emptyTitle}>No meal plan yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap below to generate your meal plan — Meally fills in the rest of the week from today, up to {isGold ? 7 : 3} days.
            </Text>
          </View>
        )}

        {hasAnyMeal && (
          <Text style={styles.hint}>Tap any meal to swap it or view its recipe</Text>
        )}

        {!isGold && hasAnyMeal && (
          <View style={styles.upsellBanner}>
            <Text style={styles.upsellEmoji}>⭐</Text>
            <View style={styles.upsellText}>
              <Text style={styles.upsellTitle}>Want the full week?</Text>
              <Text style={styles.upsellSubtitle}>Gold members get up to 7 days planned ahead with all meal slots</Text>
            </View>
            <TouchableOpacity
              style={styles.upsellButton}
              onPress={() => Alert.alert(
                'Upgrade to Gold ⭐',
                'Unlock 7-day plans, all meal slots, recipes, pantry tracking and more for $8.99/month.',
                [{ text: 'Not now', style: 'cancel' }, { text: 'Upgrade', onPress: () => {} }]
              )}
            >
              <Text style={styles.upsellButtonText}>Upgrade</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fab, isGenerating && styles.fabDisabled]}
          onPress={() => isGold ? setShowModal(true) : handleGenerate()}
          disabled={isGenerating}
          activeOpacity={0.85}
        >
          {isGenerating ? (
            <>
              <ActivityIndicator color={colors.textLight} size="small" />
              <Text style={styles.fabText}>Generating…</Text>
            </>
          ) : (
            <>
              <Text style={styles.fabIcon}>✨</Text>
              <Text style={styles.fabText}>
                {hasAnyMeal ? 'New Plan' : `Generate ${isGold ? '7' : '3'}-Day Plan`}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <GenerateModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
      />
    </>
  );
}

// ─── STYLE FACTORIES ───────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container:  { flex: 1, backgroundColor: c.background },
    content:    { padding: Spacing.md, paddingBottom: 100 },

    weekHeader:   { marginBottom: Spacing.md, marginTop: Spacing.xs },
    shortPlanBanner: {
      backgroundColor:   c.overlayLight,
      borderRadius:      Radius.lg,
      padding:           Spacing.md,
      marginBottom:      Spacing.md,
      borderLeftWidth:   4,
      borderLeftColor:   c.primary,
    },
    shortPlanBannerText: {
      ...Typography.body,
      color: c.text,
      lineHeight: 22,
    },
    weekTitle:    { ...Typography.h2, color: c.text },
    weekSubtitle: { ...Typography.caption, color: c.textSecondary, marginTop: 2 },

    dayList: { gap: Spacing.sm, marginBottom: Spacing.md },

    // ── Day card ──────────────────────────────────────────────────────────────
    dayCard: {
      backgroundColor: c.surface,
      borderRadius:    Radius.lg,
      overflow:        'hidden',
      ...Shadows.sm,
    },
    dayCardToday: {
      borderLeftWidth:  4,
      borderLeftColor:  c.primary,
      ...Shadows.md,
    },
    dayCardLocked: { opacity: 0.55 },

    dayHeader: {
      flexDirection:   'row',
      alignItems:      'center',
      justifyContent:  'space-between',
      paddingHorizontal: Spacing.md,
      paddingTop:      Spacing.sm,
      paddingBottom:   Spacing.xs,
    },
    dayLabelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
    dayShort: {
      ...Typography.smallBold,
      color:         c.textSecondary,
      letterSpacing: 0.8,
    },
    dayShortToday: { color: c.primary },
    todayDot: {
      width: 6, height: 6, borderRadius: 3,
      backgroundColor: c.primary,
    },
    lockedBadge: {
      backgroundColor:  c.goldLight,
      paddingHorizontal: Spacing.xs,
      paddingVertical:   2,
      borderRadius:      Radius.full,
    },
    lockedBadgeText: { ...Typography.caption, color: c.gold },

    // ── Slot list ─────────────────────────────────────────────────────────────
    slotList:    { paddingBottom: Spacing.xs },
    slotDivider: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginHorizontal: Spacing.md },

    slotRow: {
      flexDirection:  'row',
      alignItems:     'center',
      gap:            Spacing.sm,
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.sm,
    },
    slotEmoji:   { fontSize: 18, width: 24, textAlign: 'center' },
    slotContent: { flex: 1 },
    slotLabel: {
      ...Typography.caption,
      color:         c.textSecondary,
      letterSpacing: 0.3,
      marginBottom:  1,
    },
    slotMeal:    { ...Typography.body, color: c.text, lineHeight: 22 },
    slotEmpty:   { ...Typography.body, color: c.border, fontStyle: 'italic' },
    slotChevron: { fontSize: 18, color: c.textSecondary },

    regeneratingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
    regeneratingText: {
      ...Typography.small,
      color:      c.textSecondary,
      fontStyle:  'italic',
    },

    // ── Locked state ──────────────────────────────────────────────────────────
    lockedContent: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.sm },
    lockedText:    { ...Typography.small, color: c.textSecondary, fontStyle: 'italic' },

    // ── Other ─────────────────────────────────────────────────────────────────
    hint: {
      ...Typography.caption,
      color:        c.textSecondary,
      textAlign:    'center',
      marginBottom: Spacing.md,
    },

    emptyState: {
      alignItems:     'center',
      paddingVertical: Spacing.xxl,
      gap:            Spacing.sm,
    },
    emptyEmoji:    { fontSize: 48 },
    emptyTitle:    { ...Typography.h3, color: c.text },
    emptySubtitle: {
      ...Typography.body,
      color:       c.textSecondary,
      textAlign:   'center',
      lineHeight:  22,
      maxWidth:    280,
    },

    upsellBanner: {
      backgroundColor: c.goldLight,
      borderRadius:    Radius.lg,
      padding:         Spacing.md,
      flexDirection:   'row',
      alignItems:      'center',
      gap:             Spacing.sm,
      borderWidth:     1,
      borderColor:     c.gold,
      marginBottom:    Spacing.md,
    },
    upsellEmoji:       { fontSize: 24 },
    upsellText:        { flex: 1 },
    upsellTitle:       { ...Typography.bodyBold, color: c.text },
    upsellSubtitle:    { ...Typography.caption, color: c.textSecondary },
    upsellButton: {
      backgroundColor: c.gold,
      paddingHorizontal: Spacing.sm,
      paddingVertical:   Spacing.xs,
      borderRadius:      Radius.full,
    },
    upsellButtonText: { ...Typography.smallBold, color: c.text },

    fabContainer: {
      position: 'absolute',
      bottom:   Spacing.xl,
      left:     Spacing.md,
      right:    Spacing.md,
      alignItems: 'center',
    },
    fab: {
      flexDirection:   'row',
      alignItems:      'center',
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.xl,
      paddingVertical:   Spacing.md,
      borderRadius:      Radius.full,
      gap:               Spacing.sm,
      ...Shadows.lg,
    },
    fabDisabled: { opacity: 0.7 },
    fabIcon:     { fontSize: 18 },
    fabText:     { ...Typography.bodyBold, color: c.textLight },
  });
}

function createModalStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: c.overlay },
    sheet: {
      backgroundColor:     c.surface,
      borderTopLeftRadius:  Radius.xl,
      borderTopRightRadius: Radius.xl,
      padding:     Spacing.lg,
      paddingBottom: Spacing.xxl,
      gap:         Spacing.sm,
    },
    handle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border, alignSelf: 'center', marginBottom: Spacing.sm,
    },
    title:    { ...Typography.h2, color: c.text, textAlign: 'center' },
    subtitle: { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.xs },
    label: {
      ...Typography.smallBold,
      color:         c.textSecondary,
      letterSpacing: 0.5,
      marginTop:     Spacing.xs,
    },
    chipRow: { flexGrow: 0, marginBottom: Spacing.xs },
    chip: {
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.xs,
      borderRadius:      Radius.full,
      backgroundColor:   c.background,
      borderWidth:       1,
      borderColor:       c.border,
      marginRight:       Spacing.sm,
    },
    chipActive:     { backgroundColor: c.primary, borderColor: c.primary },
    chipText:       { ...Typography.small, color: c.text },
    chipTextActive: { color: c.textLight },
    toggleRow: {
      flexDirection:  'row',
      alignItems:     'center',
      justifyContent: 'space-between',
      backgroundColor: c.background,
      borderRadius:   Radius.md,
      padding:        Spacing.md,
      borderWidth:    1,
      borderColor:    c.border,
      marginTop:      Spacing.xs,
    },
    toggleRowActive: { borderColor: c.primary, backgroundColor: c.overlayLight },
    toggleLabel:     { ...Typography.body, color: c.text },
    toggleSublabel:  { ...Typography.caption, color: c.textSecondary, marginTop: 2 },
    toggle: {
      width: 44, height: 24, borderRadius: 12,
      backgroundColor: c.border, justifyContent: 'center', padding: 2,
    },
    toggleOn:       { backgroundColor: c.primary },
    toggleThumb:    { width: 20, height: 20, borderRadius: 10, backgroundColor: c.textLight },
    toggleThumbOn:  { alignSelf: 'flex-end' },
    generateBtn: {
      backgroundColor: c.primary,
      borderRadius:    Radius.full,
      paddingVertical: Spacing.md,
      alignItems:      'center',
      marginTop:       Spacing.md,
      minHeight:       52,
      justifyContent:  'center',
    },
    generateBtnDisabled: { opacity: 0.7 },
    generateBtnText:     { ...Typography.bodyBold, color: c.textLight },
    cancelBtn:           { alignItems: 'center', paddingVertical: Spacing.sm },
    cancelBtnText:       { ...Typography.body, color: c.textSecondary },
  });
}
