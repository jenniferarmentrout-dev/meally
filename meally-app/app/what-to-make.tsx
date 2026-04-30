import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mealPlansApi } from '@/services/api';
import { useIsGold } from '@/store/authStore';
import { useRecipesStore } from '@/store/recipesStore';
import { MealSuggestion, MealSlot, RecipeComplexity } from '@/types';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { haptic } from '@/utils/haptics';
import { useToast } from '@/components/Toast';
import { FadeInItem } from '@/components/animations';

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

const TIME_OPTIONS: { value: number; label: string; emoji: string }[] = [
  { value: 15,  label: '15 min',  emoji: '⚡' },
  { value: 30,  label: '30 min',  emoji: '🕐' },
  { value: 45,  label: '45 min',  emoji: '🕒' },
  { value: 60,  label: '1 hour',  emoji: '🕘' },
  { value: 90,  label: '90 min',  emoji: '⏰' },
  { value: 120, label: '2 hr+',   emoji: '🍲' },
];

const SLOT_OPTIONS: { value: MealSlot; label: string; emoji: string }[] = [
  { value: 'breakfast', label: 'Breakfast', emoji: '🌅' },
  { value: 'lunch',     label: 'Lunch',     emoji: '☀️' },
  { value: 'dinner',    label: 'Dinner',    emoji: '🌙' },
];

type SortKey = 'smart' | 'quickest' | 'easiest';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'smart',    label: 'Smart'      },
  { key: 'quickest', label: 'Quickest'   },
  { key: 'easiest',  label: 'Easiest'    },
];

// Map for ordering suggestions by complexity. 'easy' = 1 → sorts first.
const COMPLEXITY_RANK: Record<RecipeComplexity, number> = {
  easy: 1, medium: 2, advanced: 3,
};

// Display labels + colours for the complexity chip
const COMPLEXITY_LABEL: Record<RecipeComplexity, string> = {
  easy: 'Easy', medium: 'Medium', advanced: 'Advanced',
};

const MOOD_OPTIONS: { value: string; label: string }[] = [
  { value: 'comforting',  label: 'Comfort'   },
  { value: 'light',       label: 'Light'     },
  { value: 'quick',       label: 'Quick'     },
  { value: 'hearty',      label: 'Hearty'    },
  { value: 'indulgent',   label: 'Indulgent' },
  { value: 'spicy',       label: 'Spicy'     },
  { value: 'adventurous', label: 'New'       },
];

// Pick a sensible default slot based on time of day
function defaultSlotForNow(): MealSlot {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  return 'dinner';
}

// ─── SCREEN ────────────────────────────────────────────────────────────────────

export default function WhatToMakeScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const isGold = useIsGold();
  const toast  = useToast();

  const generateRecipe = useRecipesStore((s) => s.generateRecipe);

  const [timeBudget,    setTimeBudget]    = useState<number | null>(null);
  const [mealSlot,      setMealSlot]      = useState<MealSlot>(defaultSlotForNow());
  const [mood,          setMood]          = useState<string | null>(null);
  const [suggestions,   setSuggestions]   = useState<MealSuggestion[]>([]);
  const [sortKey,       setSortKey]       = useState<SortKey>('smart');
  const [isLoading,     setIsLoading]     = useState(false);
  const [hasSearched,   setHasSearched]   = useState(false);
  const [openingRecipeName, setOpeningRecipeName] = useState<string | null>(null);

  // Sort the suggestions client-side. "Smart" preserves Claude's original order.
  const sortedSuggestions = useMemo(() => {
    if (sortKey === 'smart') return suggestions;
    const arr = [...suggestions];
    if (sortKey === 'quickest') {
      arr.sort((a, b) => {
        const am = a.estimatedTimeMinutes ?? Infinity;
        const bm = b.estimatedTimeMinutes ?? Infinity;
        return am - bm;
      });
    } else if (sortKey === 'easiest') {
      arr.sort((a, b) => COMPLEXITY_RANK[a.complexity] - COMPLEXITY_RANK[b.complexity]);
    }
    return arr;
  }, [suggestions, sortKey]);

  const handleSearch = async () => {
    setIsLoading(true);
    setHasSearched(true);
    haptic.medium();
    try {
      const { data, error } = await mealPlansApi.suggestMeals({
        timeBudgetMinutes: timeBudget ?? undefined,
        mealSlot,
        mood: mood ?? undefined,
      });
      if (error || !data) throw new Error(error || 'Could not get suggestions');
      setSuggestions(data.suggestions);
      haptic.success();
      if (data.suggestions.length === 0) {
        toast.show('No suggestions came back. Try different filters.', 'info');
      }
    } catch (err: any) {
      haptic.error();
      toast.show(err?.message || 'Could not get suggestions. Please try again.', 'error');
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewRecipe = async (suggestion: MealSuggestion) => {
    if (!isGold) {
      Alert.alert(
        'Meally Gold ⭐',
        'Generating full recipes is a Gold feature. Upgrade to get the full ingredient list and steps for any suggestion.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Upgrade', onPress: () => {} },
        ],
      );
      return;
    }
    setOpeningRecipeName(suggestion.name);
    haptic.medium();
    try {
      await generateRecipe(suggestion.name);
      // Close this modal, jump to recipes tab — recipe is already in the store
      router.replace({ pathname: '/(tabs)/recipes' });
    } catch (err: any) {
      haptic.error();
      toast.show(err?.message || 'Could not generate the recipe. Please try again.', 'error');
    } finally {
      setOpeningRecipeName(null);
    }
  };

  return (
    <View style={styles.container}>

      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
          style={styles.headerBtn}
          hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
        >
          <Text style={styles.headerCancel}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>What can I make?</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        <Text style={styles.sectionLabel}>For which meal?</Text>
        <View style={styles.chipRow}>
          {SLOT_OPTIONS.map((opt) => {
            const active = mealSlot === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.slotChip, active && styles.slotChipActive]}
                onPress={() => { haptic.light(); setMealSlot(opt.value); }}
                activeOpacity={0.8}
              >
                <Text style={styles.slotChipEmoji}>{opt.emoji}</Text>
                <Text style={[styles.slotChipLabel, active && styles.slotChipLabelActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Time you have</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeScroll}>
          <TouchableOpacity
            style={[styles.timeChip, timeBudget === null && styles.timeChipActive]}
            onPress={() => { haptic.light(); setTimeBudget(null); }}
          >
            <Text style={[styles.timeChipText, timeBudget === null && styles.timeChipTextActive]}>
              Any
            </Text>
          </TouchableOpacity>
          {TIME_OPTIONS.map((opt) => {
            const active = timeBudget === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.timeChip, active && styles.timeChipActive]}
                onPress={() => { haptic.light(); setTimeBudget(opt.value); }}
              >
                <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>
                  {opt.emoji}  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionLabel}>Mood (optional)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeScroll}>
          <TouchableOpacity
            style={[styles.timeChip, mood === null && styles.timeChipActive]}
            onPress={() => { haptic.light(); setMood(null); }}
          >
            <Text style={[styles.timeChipText, mood === null && styles.timeChipTextActive]}>
              Any
            </Text>
          </TouchableOpacity>
          {MOOD_OPTIONS.map((opt) => {
            const active = mood === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.timeChip, active && styles.timeChipActive]}
                onPress={() => { haptic.light(); setMood(opt.value); }}
              >
                <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          style={[styles.searchBtn, isLoading && styles.searchBtnDisabled]}
          onPress={handleSearch}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {isLoading ? (
            <>
              <ActivityIndicator color={colors.textLight} size="small" />
              <Text style={styles.searchBtnText}>Thinking…</Text>
            </>
          ) : (
            <>
              <Text style={styles.searchBtnEmoji}>✨</Text>
              <Text style={styles.searchBtnText}>
                {hasSearched ? 'Try again' : `Find ${isGold ? '8' : '3'} ideas`}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {!isGold && (
          <Text style={styles.upsellHint}>
            ⭐ Upgrade to Gold for 8 suggestions and full AI-generated recipes
          </Text>
        )}

        {/* Suggestions */}
        {!isLoading && sortedSuggestions.length > 0 && (
          <View style={styles.suggestions}>
            <View style={styles.suggestionsHeader}>
              <Text style={styles.suggestionsTitle}>Ideas based on your pantry</Text>
            </View>

            {/* Sort segmented control */}
            <View style={styles.sortRow}>
              {SORT_OPTIONS.map((opt) => {
                const active = sortKey === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.sortSegment, active && styles.sortSegmentActive]}
                    onPress={() => { haptic.light(); setSortKey(opt.key); }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.sortSegmentText, active && styles.sortSegmentTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {sortedSuggestions.map((s, i) => (
              <FadeInItem key={`${sortKey}-${i}-${s.name}`} index={i}>
                <SuggestionCard
                  suggestion={s}
                  isGold={isGold}
                  isOpening={openingRecipeName === s.name}
                  onViewRecipe={() => handleViewRecipe(s)}
                  styles={styles}
                />
              </FadeInItem>
            ))}
          </View>
        )}

        {!isLoading && hasSearched && suggestions.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🤔</Text>
            <Text style={styles.emptyTitle}>No ideas this time</Text>
            <Text style={styles.emptySubtitle}>
              Try loosening your filters, or add more items to your kitchen so we have more to work with.
            </Text>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

// ─── SUGGESTION CARD ───────────────────────────────────────────────────────────

function SuggestionCard({
  suggestion, isGold, isOpening, onViewRecipe, styles,
}: {
  suggestion: MealSuggestion;
  isGold:     boolean;
  isOpening:  boolean;
  onViewRecipe: () => void;
  styles:     ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardName}>{suggestion.name}</Text>
      {!!suggestion.blurb && <Text style={styles.cardBlurb}>{suggestion.blurb}</Text>}

      <View style={styles.cardMetaRow}>
        {!!suggestion.estimatedTime && (
          <Text style={styles.cardMeta}>⏱  {suggestion.estimatedTime}</Text>
        )}
        <View style={[styles.complexityChip, styles[`complexityChip_${suggestion.complexity}`]]}>
          <Text style={[styles.complexityChipText, styles[`complexityChipText_${suggestion.complexity}`]]}>
            {COMPLEXITY_LABEL[suggestion.complexity]}
          </Text>
        </View>
      </View>

      {suggestion.usesPantryItems.length > 0 && (
        <View style={styles.pantryRow}>
          <Text style={styles.pantryLabel}>From your kitchen:</Text>
          <View style={styles.pantryChips}>
            {suggestion.usesPantryItems.map((item) => (
              <View key={item} style={styles.pantryChip}>
                <Text style={styles.pantryChipText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {suggestion.missingItems.length > 0 && (
        <View style={styles.pantryRow}>
          <Text style={styles.missingLabel}>You'll need:</Text>
          <View style={styles.pantryChips}>
            {suggestion.missingItems.map((item) => (
              <View key={item} style={styles.missingChip}>
                <Text style={styles.missingChipText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <TouchableOpacity
        style={[styles.recipeBtn, isOpening && styles.recipeBtnDisabled]}
        onPress={onViewRecipe}
        disabled={isOpening}
      >
        {isOpening ? (
          <ActivityIndicator size="small" color={styles.recipeBtnText.color as string} />
        ) : (
          <Text style={styles.recipeBtnText}>
            {isGold ? '📖  View full recipe' : '⭐  View recipe (Gold)'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

// ─── STYLES ────────────────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems:    'center',
      paddingHorizontal: Spacing.md,
      paddingBottom: Spacing.md,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    headerBtn: {
      minHeight: 44,
      minWidth:  60,
      justifyContent: 'center',
      alignItems:     'flex-start',
    },
    headerCancel: { ...Typography.body,    color: c.textSecondary },
    headerTitle:  { ...Typography.bodyBold, color: c.text          },

    content: { padding: Spacing.md, paddingBottom: Spacing.xxl },

    sectionLabel: {
      ...Typography.smallBold,
      color: c.textSecondary,
      letterSpacing: 0.5,
      marginTop: Spacing.md,
      marginBottom: Spacing.xs,
    },

    chipRow: {
      flexDirection: 'row',
      gap: Spacing.sm,
    },
    slotChip: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.lg,
      paddingVertical: Spacing.sm,
      borderWidth: 2,
      borderColor: c.border,
      gap: Spacing.xs,
    },
    slotChipActive: {
      borderColor: c.primary,
      backgroundColor: c.overlayLight,
    },
    slotChipEmoji: { fontSize: 22 },
    slotChipLabel: { ...Typography.small, color: c.text },
    slotChipLabelActive: { color: c.primary, fontWeight: '600' },

    timeScroll: { flexGrow: 0 },
    timeChip: {
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.sm,
      borderRadius:      Radius.full,
      backgroundColor:   c.surface,
      borderWidth: 1, borderColor: c.border,
      marginRight: Spacing.sm,
    },
    timeChipActive:     { backgroundColor: c.primary, borderColor: c.primary },
    timeChipText:       { ...Typography.small, color: c.text },
    timeChipTextActive: { color: c.textLight },

    searchBtn: {
      flexDirection: 'row',
      alignItems:    'center',
      justifyContent:'center',
      gap: Spacing.sm,
      backgroundColor: c.primary,
      borderRadius:    Radius.full,
      paddingVertical: Spacing.md,
      marginTop:       Spacing.lg,
      minHeight: 52,
      ...Shadows.md,
    },
    searchBtnDisabled: { opacity: 0.7 },
    searchBtnEmoji:    { fontSize: 18 },
    searchBtnText:     { ...Typography.bodyBold, color: c.textLight },

    upsellHint: {
      ...Typography.caption,
      color: c.gold,
      textAlign: 'center',
      marginTop: Spacing.sm,
      fontStyle: 'italic',
    },

    suggestions: { marginTop: Spacing.lg, gap: Spacing.md },
    suggestionsHeader: { marginBottom: Spacing.xs },
    suggestionsTitle: {
      ...Typography.h3,
      color: c.text,
      marginBottom: Spacing.xs,
    },

    sortRow: {
      flexDirection: 'row',
      backgroundColor: c.surface,
      borderRadius: Radius.full,
      padding: 3,
      borderWidth: 1, borderColor: c.border,
      marginBottom: Spacing.xs,
    },
    sortSegment: {
      flex: 1,
      paddingVertical:   Spacing.xs,
      paddingHorizontal: Spacing.sm,
      borderRadius:      Radius.full,
      alignItems:        'center',
    },
    sortSegmentActive: { backgroundColor: c.primary },
    sortSegmentText:       { ...Typography.smallBold, color: c.textSecondary },
    sortSegmentTextActive: { color: c.textLight },

    card: {
      backgroundColor: c.surface,
      borderRadius:    Radius.lg,
      padding:         Spacing.md,
      gap:             Spacing.sm,
      ...Shadows.sm,
    },
    cardName:  { ...Typography.bodyBold, color: c.text, fontSize: 17 },
    cardBlurb: { ...Typography.body,    color: c.textSecondary, lineHeight: 20 },
    cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
    cardMeta:    { ...Typography.caption, color: c.textSecondary },

    // Complexity chip — colour-coded by level
    complexityChip: {
      paddingHorizontal: Spacing.sm,
      paddingVertical:   2,
      borderRadius:      Radius.full,
      borderWidth:       1,
    },
    complexityChip_easy:     { backgroundColor: c.success + '18', borderColor: c.success },
    complexityChip_medium:   { backgroundColor: c.gold    + '18', borderColor: c.gold    },
    complexityChip_advanced: { backgroundColor: c.error   + '18', borderColor: c.error   },
    complexityChipText:           { ...Typography.caption, fontWeight: '600' },
    complexityChipText_easy:      { color: c.success },
    complexityChipText_medium:    { color: c.gold    },
    complexityChipText_advanced:  { color: c.error   },

    pantryRow: { gap: Spacing.xs },
    pantryLabel:  { ...Typography.caption, color: c.textSecondary, fontWeight: '600' },
    missingLabel: { ...Typography.caption, color: c.warning,       fontWeight: '600' },
    pantryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
    pantryChip: {
      paddingHorizontal: Spacing.sm,
      paddingVertical:   3,
      borderRadius:      Radius.full,
      backgroundColor:   c.background,
      borderWidth: 1, borderColor: c.border,
    },
    pantryChipText: { ...Typography.caption, color: c.text },
    missingChip: {
      paddingHorizontal: Spacing.sm,
      paddingVertical:   3,
      borderRadius:      Radius.full,
      backgroundColor:   c.background,
      borderWidth: 1, borderColor: c.warning,
    },
    missingChipText: { ...Typography.caption, color: c.warning },

    recipeBtn: {
      backgroundColor: c.background,
      borderRadius:    Radius.full,
      paddingVertical: Spacing.sm,
      alignItems: 'center',
      borderWidth: 1.5, borderColor: c.primary,
      marginTop:  Spacing.xs,
      minHeight:  44,
      justifyContent: 'center',
    },
    recipeBtnDisabled: { opacity: 0.6 },
    recipeBtnText:     { ...Typography.bodyBold, color: c.primary },

    emptyState: {
      alignItems: 'center',
      paddingVertical: Spacing.xxl,
      gap: Spacing.sm,
    },
    emptyEmoji: { fontSize: 40 },
    emptyTitle: { ...Typography.h3, color: c.text },
    emptySubtitle: {
      ...Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      maxWidth: 280,
      lineHeight: 22,
    },
  });
}
