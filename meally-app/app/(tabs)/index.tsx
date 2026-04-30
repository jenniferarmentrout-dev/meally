import React, { useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useMealPlanStore, useTodaysAllMeals } from '@/store/mealPlanStore';
import { useAuthStore, useIsGold } from '@/store/authStore';
import { useShoppingListStore, useUncheckedCount } from '@/store/shoppingListStore';
import { useInventoryStore, useExpiringCount } from '@/store/inventoryStore';
import { useFocusEffect, useRouter } from 'expo-router';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { haptic } from '@/utils/haptics';

export default function HomeScreen() {
  const colors         = useColors();
  const styles         = useMemo(() => createStyles(colors), [colors]);

  const router         = useRouter();
  const user           = useAuthStore((s) => s.user);
  const isGold         = useIsGold();
  const todaysMeals    = useTodaysAllMeals();
  const { isGenerating, generatePlan, fetchMealPlan } = useMealPlanStore();
  const uncheckedCount = useUncheckedCount();
  const expiringCount  = useExpiringCount();
  const { fetchList }  = useShoppingListStore();
  const { fetchExpiring } = useInventoryStore();

  useFocusEffect(
    useCallback(() => {
      fetchMealPlan();
      fetchList();
      if (isGold) fetchExpiring();
    }, [isGold])
  );

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>
            {greeting()}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}! 👋
          </Text>
          <Text style={styles.subtitle}>Here's what's happening today</Text>
        </View>
        <TouchableOpacity
          style={styles.avatarBtn}
          onPress={() => router.push('/settings')}
          activeOpacity={0.8}
        >
          {user?.avatarUrl ? (
            <Image
              source={{ uri: user.avatarUrl }}
              style={styles.avatarImage}
              contentFit="cover"
            />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarInitial}>
                {user?.name ? user.name.charAt(0).toUpperCase() : '👤'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Today's Meals Card */}
      <View style={[styles.card, styles.dinnerCard]}>
        <Text style={styles.cardLabel}>TODAY'S MEALS</Text>
        {todaysMeals.length > 0 ? (
          <View style={styles.mealSlotList}>
            {todaysMeals.map(({ slot, meal }, i) => (
              <React.Fragment key={slot}>
                {i > 0 && <View style={styles.mealSlotDivider} />}
                <View style={styles.mealSlotRow}>
                  <Text style={styles.mealSlotEmoji}>
                    {slot === 'breakfast' ? '🌅' : slot === 'lunch' ? '☀️' : '🌙'}
                  </Text>
                  <View style={styles.mealSlotText}>
                    <Text style={styles.mealSlotLabel}>
                      {slot.charAt(0).toUpperCase() + slot.slice(1)}
                    </Text>
                    <Text style={styles.mealSlotName} numberOfLines={2}>{meal}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      haptic.light();
                      router.push({ pathname: '/(tabs)/recipes', params: { generate: meal } });
                    }}
                  >
                    <Text style={styles.recipeButtonText}>Recipe →</Text>
                  </TouchableOpacity>
                </View>
              </React.Fragment>
            ))}
          </View>
        ) : (
          <View style={styles.emptyDinner}>
            <Text style={styles.emptyText}>No meals planned yet</Text>
            <TouchableOpacity
              style={styles.generateButton}
              onPress={() => { haptic.medium(); generatePlan(); }}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <ActivityIndicator color={colors.textLight} size="small" />
              ) : (
                <Text style={styles.generateButtonText}>
                  {isGold ? 'Generate 7-Day Plan' : 'Generate 3-Day Plan'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Quick Stats Row */}
      <View style={styles.statsRow}>
        <TouchableOpacity
          style={[styles.statCard, styles.card]}
          onPress={() => { haptic.light(); router.push('/(tabs)/shopping'); }}
        >
          <Text style={styles.statEmoji}>🛒</Text>
          <Text style={styles.statNumber}>{uncheckedCount}</Text>
          <Text style={styles.statLabel}>items to buy</Text>
        </TouchableOpacity>

        {isGold && (
          <View style={[styles.statCard, styles.card]}>
            <Text style={styles.statEmoji}>⚠️</Text>
            <Text style={[styles.statNumber, expiringCount > 0 && styles.warningNumber]}>
              {expiringCount}
            </Text>
            <Text style={styles.statLabel}>expiring soon</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.statCard, styles.card]}
          onPress={() => Alert.alert(
            isGold ? 'Meally Gold ⭐' : 'Upgrade to Gold ⭐',
            isGold
              ? 'You have full access to all Meally features.'
              : 'Unlock 7-day meal plans, recipes, pantry tracking and more for $8.99/month.',
            isGold ? [{ text: 'Nice!' }] : [
              { text: 'Not now', style: 'cancel' },
              { text: 'Upgrade', onPress: () => {} },
            ]
          )}
        >
          <Text style={styles.statEmoji}>{isGold ? '⭐' : '🆓'}</Text>
          <Text style={styles.statNumber}>{isGold ? 'Gold' : 'Free'}</Text>
          <Text style={styles.statLabel}>your plan</Text>
        </TouchableOpacity>
      </View>

      {/* "What can I make tonight" — featured CTA */}
      <TouchableOpacity
        style={styles.featuredCard}
        onPress={() => { haptic.medium(); router.push('/what-to-make'); }}
        activeOpacity={0.85}
      >
        <Text style={styles.featuredEmoji}>🍳</Text>
        <View style={styles.featuredText}>
          <Text style={styles.featuredTitle}>What can I make right now?</Text>
          <Text style={styles.featuredSubtitle}>
            Get ideas based on what's already in your kitchen
          </Text>
        </View>
        <Text style={styles.featuredChevron}>›</Text>
      </TouchableOpacity>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        <QuickAction
          emoji="📅" label="Plan Meals"
          onPress={() => { haptic.medium(); generatePlan(); }}
          disabled={isGenerating}
          styles={styles}
        />
        <QuickAction
          emoji="🛒" label="Shopping List"
          onPress={() => { haptic.light(); router.push('/(tabs)/shopping'); }}
          styles={styles}
        />
        <QuickAction
          emoji="🍳" label="My Kitchen"
          onPress={() => { haptic.light(); router.push('/(tabs)/kitchen'); }}
          styles={styles}
        />
        <QuickAction
          emoji="📖" label="Browse Recipes"
          onPress={() => { haptic.light(); router.push('/(tabs)/recipes'); }}
          styles={styles}
        />
      </View>

      {/* Upgrade banner for free users */}
      {!isGold && (
        <View style={styles.upgradeBanner}>
          <Text style={styles.upgradeEmoji}>⭐</Text>
          <View style={styles.upgradeText}>
            <Text style={styles.upgradeTitle}>Upgrade to Gold</Text>
            <Text style={styles.upgradeSubtitle}>7-day plans, recipes, pantry tracking & more</Text>
          </View>
          <TouchableOpacity style={styles.upgradeButton}>
            <Text style={styles.upgradeButtonText}>$8.99/mo</Text>
          </TouchableOpacity>
        </View>
      )}

    </ScrollView>
  );
}

function QuickAction({
  emoji, label, onPress, disabled, styles,
}: {
  emoji: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <TouchableOpacity
      style={[styles.actionCard, disabled && styles.actionCardDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.actionEmoji}>{emoji}</Text>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function createStyles(c: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    content:   { padding: Spacing.md, paddingBottom: Spacing.xxl },

    header: {
      flexDirection:  'row',
      alignItems:     'flex-start',
      justifyContent: 'space-between',
      marginBottom:   Spacing.lg,
      marginTop:      Spacing.sm,
    },
    headerText: { flex: 1, paddingRight: Spacing.sm },
    greeting:   { ...Typography.h1, color: c.text },
    subtitle:   { ...Typography.body, color: c.textSecondary, marginTop: Spacing.xs },

    avatarBtn: {
      width:        44,
      height:       44,
      borderRadius: 22,
      overflow:     'hidden',
      ...Shadows.sm,
    },
    avatarImage: {
      width:        44,
      height:       44,
      borderRadius: 22,
    },
    avatarFallback: {
      width:           44,
      height:          44,
      borderRadius:    22,
      backgroundColor: c.primary,
      justifyContent:  'center',
      alignItems:      'center',
    },
    avatarInitial: {
      ...Typography.bodyBold,
      color:    c.textLight,
      fontSize: 18,
    },

    card: {
      backgroundColor: c.surface,
      borderRadius:    Radius.lg,
      padding:         Spacing.md,
      ...Shadows.md,
    },
    dinnerCard: {
      marginBottom:    Spacing.md,
      borderLeftWidth: 4,
      borderLeftColor: c.primary,
    },
    cardLabel: {
      ...Typography.caption,
      color:         c.textSecondary,
      fontWeight:    '700',
      letterSpacing: 1,
      marginBottom:  Spacing.sm,
    },

    // Multi-meal slot layout
    mealSlotList:    { gap: 0 },
    mealSlotDivider: { height: 1, backgroundColor: c.border, marginVertical: Spacing.sm },
    mealSlotRow: {
      flexDirection: 'row',
      alignItems:    'center',
      gap:           Spacing.sm,
    },
    mealSlotEmoji:   { fontSize: 22, width: 28, textAlign: 'center' },
    mealSlotText:    { flex: 1, gap: 1 },
    mealSlotLabel:   { ...Typography.caption, color: c.textSecondary, fontWeight: '600' },
    mealSlotName:    { ...Typography.body, color: c.text },
    recipeButtonText: { ...Typography.smallBold, color: c.primary },

    emptyDinner:      { alignItems: 'flex-start' },
    emptyText:        { ...Typography.body, color: c.textSecondary, marginBottom: Spacing.md },
    generateButton: {
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.sm,
      borderRadius:      Radius.full,
      minWidth:          160,
      alignItems:        'center',
    },
    generateButtonText: { ...Typography.bodyBold, color: c.textLight },

    statsRow:     { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
    statCard:     { flex: 1, alignItems: 'center', paddingVertical: Spacing.md },
    statEmoji:    { fontSize: 24, marginBottom: Spacing.xs },
    statNumber:   { ...Typography.h2, color: c.text },
    warningNumber:{ color: c.error },
    statLabel:    { ...Typography.caption, color: c.textSecondary, textAlign: 'center' },

    sectionTitle: { ...Typography.h3, color: c.text, marginBottom: Spacing.sm },

    featuredCard: {
      flexDirection:   'row',
      alignItems:      'center',
      backgroundColor: c.surface,
      borderRadius:    Radius.lg,
      padding:         Spacing.md,
      marginBottom:    Spacing.lg,
      gap:             Spacing.md,
      borderLeftWidth: 4,
      borderLeftColor: c.primary,
      ...Shadows.md,
    },
    featuredEmoji:    { fontSize: 32 },
    featuredText:     { flex: 1, gap: 2 },
    featuredTitle:    { ...Typography.bodyBold, color: c.text },
    featuredSubtitle: { ...Typography.caption, color: c.textSecondary, lineHeight: 18 },
    featuredChevron:  { ...Typography.h2, color: c.textSecondary },
    actionsGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
    actionCard: {
      backgroundColor: c.surface,
      borderRadius:    Radius.md,
      padding:         Spacing.md,
      alignItems:      'center',
      width:           '47%',
      ...Shadows.sm,
    },
    actionCardDisabled: { opacity: 0.5 },
    actionEmoji:        { fontSize: 28, marginBottom: Spacing.xs },
    actionLabel:        { ...Typography.small, color: c.text, textAlign: 'center' },

    upgradeBanner: {
      backgroundColor: c.goldLight,
      borderRadius:    Radius.lg,
      padding:         Spacing.md,
      flexDirection:   'row',
      alignItems:      'center',
      gap:             Spacing.sm,
      borderWidth:     1,
      borderColor:     c.gold,
    },
    upgradeEmoji:    { fontSize: 28 },
    upgradeText:     { flex: 1 },
    upgradeTitle:    { ...Typography.bodyBold, color: c.text },
    upgradeSubtitle: { ...Typography.caption, color: c.textSecondary },
    upgradeButton: {
      backgroundColor: c.gold,
      paddingHorizontal: Spacing.sm,
      paddingVertical:   Spacing.xs,
      borderRadius:      Radius.full,
    },
    upgradeButtonText: { ...Typography.smallBold, color: c.text },
  });
}
