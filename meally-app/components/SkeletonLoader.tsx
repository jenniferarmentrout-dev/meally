/**
 * SkeletonLoader.tsx
 *
 * Content-shaped loading placeholders for all four tab screens.
 * Uses a gentle opacity pulse driven by Animated — no native driver issues.
 *
 * Exports:
 *   useShimmer()          — shared Animated.Value hook (0.4 → 1 loop)
 *   RecipeSkeletonList    — 6 recipe card skeletons
 *   KitchenSkeletonList   — 8 kitchen item skeletons
 *   ShoppingSkeletonList  — 10 shopping row skeletons
 *   MealPlanSkeletonList  — 7 day-card skeletons (one per day)
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { Spacing, Radius } from '@/constants/theme';

// ─── SHIMMER HOOK ─────────────────────────────────────────────────────────────

export function useShimmer() {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return opacity;
}

// ─── SKELETON BOX PRIMITIVE ───────────────────────────────────────────────────

interface BoxProps {
  opacity: Animated.Value;
  width: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: object;
  fillColor: string;
}

function SkeletonBox({ opacity, width, height, borderRadius = Radius.sm, style, fillColor }: BoxProps) {
  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: fillColor,
          opacity,
        },
        style,
      ]}
    />
  );
}

// ─── RECIPE CARD SKELETON ─────────────────────────────────────────────────────

function RecipeCardSkeleton({ opacity }: { opacity: Animated.Value }) {
  const colors = useColors();
  const styles = useMemo(() => createCardSkeletonStyles(colors), [colors]);
  const fill   = colors.border;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        {/* Left info column */}
        <View style={styles.info}>
          {/* Type pill */}
          <SkeletonBox opacity={opacity} width={72} height={20} borderRadius={Radius.full} fillColor={fill} />
          {/* Recipe name — two lines */}
          <SkeletonBox opacity={opacity} width="90%" height={18} fillColor={fill} style={{ marginTop: Spacing.xs }} />
          <SkeletonBox opacity={opacity} width="65%" height={18} fillColor={fill} style={{ marginTop: 6 }} />
          {/* Meta row */}
          <View style={styles.metaRow}>
            <SkeletonBox opacity={opacity} width={60} height={14} fillColor={fill} />
            <SkeletonBox opacity={opacity} width={72} height={14} fillColor={fill} style={{ marginLeft: Spacing.sm }} />
          </View>
        </View>
        {/* Star button */}
        <SkeletonBox opacity={opacity} width={32} height={32} borderRadius={Radius.full} fillColor={fill} />
      </View>
    </View>
  );
}

function createCardSkeletonStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      borderRadius: Radius.md,
      padding: Spacing.sm,
      marginBottom: Spacing.sm,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
      elevation: 2,
    },
    row:     { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    info:    { flex: 1 },
    metaRow: { flexDirection: 'row', marginTop: Spacing.xs },
  });
}

// ─── KITCHEN ITEM SKELETON ────────────────────────────────────────────────────

function KitchenItemSkeleton({ opacity }: { opacity: Animated.Value }) {
  const colors = useColors();
  const styles = useMemo(() => createKitchenSkeletonStyles(colors), [colors]);
  const fill   = colors.border;

  return (
    <View style={styles.card}>
      {/* Qty box */}
      <View style={styles.qty}>
        <SkeletonBox opacity={opacity} width={24} height={18} fillColor={fill} />
        <SkeletonBox opacity={opacity} width={28} height={12} fillColor={fill} style={{ marginTop: 3 }} />
      </View>
      {/* Name + shelf */}
      <View style={styles.info}>
        <SkeletonBox opacity={opacity} width="75%" height={16} fillColor={fill} />
        <SkeletonBox opacity={opacity} width="45%" height={12} fillColor={fill} style={{ marginTop: 5 }} />
      </View>
      {/* Expiry badge */}
      <SkeletonBox opacity={opacity} width={44} height={26} borderRadius={Radius.full} fillColor={fill} />
    </View>
  );
}

function createKitchenSkeletonStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.md,
      padding: Spacing.sm,
      gap: Spacing.sm,
      marginBottom: Spacing.xs,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
      elevation: 2,
    },
    qty: {
      width: 48,
      alignItems: 'center',
      backgroundColor: c.background,
      borderRadius: Radius.sm,
      paddingVertical: Spacing.xs,
    },
    info: { flex: 1 },
  });
}

// ─── SHOPPING ITEM SKELETON ───────────────────────────────────────────────────

// Alternating widths so the list looks natural rather than uniform
const SHOPPING_WIDTHS: Array<`${number}%`> = ['72%', '58%', '80%', '65%', '75%', '55%', '82%', '62%', '70%', '60%'];

function ShoppingItemSkeleton({
  opacity,
  index,
}: {
  opacity: Animated.Value;
  index: number;
}) {
  const colors = useColors();
  const styles = useMemo(() => createShoppingSkeletonStyles(colors), [colors]);
  const fill   = colors.border;
  const nameWidth = SHOPPING_WIDTHS[index % SHOPPING_WIDTHS.length];

  return (
    <View style={styles.row}>
      {/* Checkbox */}
      <SkeletonBox opacity={opacity} width={22} height={22} borderRadius={4} fillColor={fill} />
      {/* Item name */}
      <SkeletonBox opacity={opacity} width={nameWidth} height={16} fillColor={fill} style={{ marginLeft: Spacing.sm, flex: 0 }} />
    </View>
  );
}

function createShoppingSkeletonStyles(c: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
  });
}

// ─── MEAL PLAN DAY SKELETON ───────────────────────────────────────────────────

// Alternating meal name widths to look realistic
const MEAL_WIDTHS: Array<`${number}%`> = ['78%', '65%', '82%', '70%', '75%', '60%', '80%'];

function MealPlanDaySkeleton({
  opacity,
  index,
}: {
  opacity: Animated.Value;
  index: number;
}) {
  const colors = useColors();
  const styles = useMemo(() => createMealPlanSkeletonStyles(colors), [colors]);
  const fill   = colors.border;
  const mealWidth = MEAL_WIDTHS[index % MEAL_WIDTHS.length];

  return (
    <View style={styles.card}>
      {/* Day label column */}
      <View style={styles.dayLabel}>
        <SkeletonBox opacity={opacity} width={32} height={13} fillColor={fill} />
      </View>
      {/* Meal name area */}
      <View style={styles.mealArea}>
        <SkeletonBox opacity={opacity} width={mealWidth} height={16} fillColor={fill} />
        {/* Occasional second line */}
        {index % 3 === 0 && (
          <SkeletonBox opacity={opacity} width="50%" height={16} fillColor={fill} style={{ marginTop: 6 }} />
        )}
      </View>
      {/* Chevron placeholder */}
      <SkeletonBox opacity={opacity} width={8} height={18} borderRadius={2} fillColor={fill} />
    </View>
  );
}

function createMealPlanSkeletonStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.md,
      padding: Spacing.md,
      marginBottom: Spacing.sm,
      gap: Spacing.md,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 3,
      elevation: 2,
    },
    dayLabel: {
      width: 44,
      alignItems: 'center',
    },
    mealArea: {
      flex: 1,
    },
  });
}

// ─── LIST-LEVEL EXPORTS ───────────────────────────────────────────────────────

export function RecipeSkeletonList() {
  const opacity = useShimmer();
  return (
    <View style={{ padding: Spacing.md }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <RecipeCardSkeleton key={i} opacity={opacity} />
      ))}
    </View>
  );
}

export function KitchenSkeletonList() {
  const opacity = useShimmer();
  return (
    <View style={{ padding: Spacing.md }}>
      {Array.from({ length: 8 }).map((_, i) => (
        <KitchenItemSkeleton key={i} opacity={opacity} />
      ))}
    </View>
  );
}

export function ShoppingSkeletonList() {
  const opacity = useShimmer();
  return (
    <View>
      {Array.from({ length: 10 }).map((_, i) => (
        <ShoppingItemSkeleton key={i} opacity={opacity} index={i} />
      ))}
    </View>
  );
}

export function MealPlanSkeletonList() {
  const opacity = useShimmer();
  return (
    <View style={{ padding: Spacing.md }}>
      {Array.from({ length: 7 }).map((_, i) => (
        <MealPlanDaySkeleton key={i} opacity={opacity} index={i} />
      ))}
    </View>
  );
}
