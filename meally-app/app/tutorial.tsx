import React, { useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Dimensions, NativeScrollEvent, NativeSyntheticEvent,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore, useIsGold, useUser } from '@/store/authStore';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';
import { useColors } from '@/hooks/use-app-theme';
import { haptic } from '@/utils/haptics';

// Each page is a full-width snap target so we get native paging.
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── PAGE CONTENT ──────────────────────────────────────────────────────────────

type PageKey = 'welcome' | 'plan' | 'kitchen' | 'whatToMake' | 'recipes';

interface PageDef {
  key:        PageKey;
  emoji:      string;
  title:      (firstName: string, isGold: boolean) => string;
  body:       (isGold: boolean) => string;
  // Action button. For free users on the kitchen page, this is replaced with
  // a Gold pitch instead of a working CTA.
  cta:        { label: string; route?: string }; // route optional → just advances
  goldOnlyCta: boolean;
}

const PAGES: PageDef[] = [
  {
    key:   'welcome',
    emoji: '🌿',
    title: (firstName) => `Welcome to Meally${firstName ? `, ${firstName}` : ''}!`,
    body:  () => 'Your kitchen, your plan, your way. Take a quick tour to see what Meally can do.',
    cta:   { label: 'Show me →' },
    goldOnlyCta: false,
  },
  {
    key:   'plan',
    emoji: '📅',
    title: () => 'Get a meal plan in seconds',
    body:  (isGold) =>
      `Meally writes a ${isGold ? '7' : '3'}-day plan tailored to your dietary preferences and what you already have on hand. Tap any meal to swap or view its recipe.`,
    cta:   { label: 'Take me to my plan →', route: '/(tabs)/meal-plan' },
    goldOnlyCta: false,
  },
  {
    key:   'kitchen',
    emoji: '🍳',
    title: () => 'Track what\'s in your kitchen',
    body:  () =>
      'Snap a photo of your fridge, scan a receipt, or add items manually. Meally factors what you already have into every meal plan and warns you before food goes to waste.',
    cta:   { label: 'Add my first item →', route: '/(tabs)/kitchen' },
    goldOnlyCta: true, // for free users, swap to upgrade pitch
  },
  {
    key:   'whatToMake',
    emoji: '💡',
    title: () => 'Stuck for dinner?',
    body:  () =>
      'Tap "What can I make?" any time and get instant ideas based on what\'s in your kitchen and how much time you have.',
    cta:   { label: 'Try it now →', route: '/what-to-make' },
    goldOnlyCta: false,
  },
  {
    key:   'recipes',
    emoji: '✨',
    title: () => 'Generate any recipe with AI',
    body:  () =>
      'Type a meal name and Meally writes the full recipe — ingredients, steps, nutrition estimates, and a one-tap "Buy on Instacart" button.',
    cta:   { label: 'Done — let\'s go!', route: '/' },
    goldOnlyCta: false,
  },
];

// ─── SCREEN ────────────────────────────────────────────────────────────────────

export default function TutorialScreen() {
  const router  = useRouter();
  const params  = useLocalSearchParams<{ replay?: string }>();
  const colors  = useColors();
  const styles  = useMemo(() => createStyles(colors), [colors]);
  const insets  = useSafeAreaInsets();
  const isGold  = useIsGold();
  const user    = useUser();
  const updateUser = useAuthStore((s) => s.updateUser);

  // Replay mode = launched from Settings. The flag is already set, so we
  // don't re-mark it; and on exit we go back to Settings rather than
  // collapsing the navigation stack.
  const isReplay = params.replay === '1';

  const scrollRef = useRef<ScrollView>(null);
  const [pageIndex, setPageIndex] = useState(0);

  const firstName = (user?.name || '').split(' ')[0] ?? '';

  const handlePageScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (idx !== pageIndex) {
      setPageIndex(idx);
      haptic.light();
    }
  };

  const goToPage = (idx: number) => {
    scrollRef.current?.scrollTo({ x: idx * SCREEN_WIDTH, animated: true });
  };

  // First-time only: mark tutorial done in the background. Replay mode
  // doesn't re-mark since the flag is already set.
  const markDone = () => {
    if (isReplay) return;
    const now = new Date().toISOString();
    updateUser({ tutorialCompletedAt: now }).catch(() => {
      // Non-fatal — they'll see the tutorial again next launch, no harm done.
    });
  };

  // Exit the tutorial. In replay mode, pop back to Settings; otherwise
  // replace the stack with the requested route (typically /(tabs)).
  // Falls back to a hard replace if the back stack is empty (e.g. after hot reload).
  const finishAndGoTo = (route: string) => {
    haptic.medium();
    markDone();
    if (isReplay && router.canGoBack()) {
      router.back();
    } else {
      router.replace(route as any);
    }
  };

  const handleCta = (page: PageDef) => {
    // Free users on a Gold-only-CTA page → upgrade prompt instead
    if (page.goldOnlyCta && !isGold) {
      // No-op — the CTA is rendered as the upgrade pitch which has its own
      // handler. This branch shouldn't fire because we hide the action button
      // for free users on Gold-only pages.
      return;
    }

    // Last page → finish
    if (page.key === 'recipes') {
      finishAndGoTo('/');
      return;
    }

    // CTA with a route → finish AND deep-link there
    if (page.cta.route) {
      finishAndGoTo(page.cta.route);
      return;
    }

    // No route → just advance to next page
    goToPage(pageIndex + 1);
  };

  const handleSkip = () => {
    haptic.light();
    finishAndGoTo('/');
  };

  return (
    <SafeAreaView style={styles.container}>

      {/* Skip button */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.xs }]}>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          onPress={handleSkip}
          style={styles.skipBtn}
          hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
        >
          <Text style={styles.skipText}>{isReplay ? 'Close' : 'Skip'}</Text>
        </TouchableOpacity>
      </View>

      {/* Pages */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handlePageScroll}
        scrollEventThrottle={16}
        style={styles.scroll}
      >
        {PAGES.map((page) => (
          <View key={page.key} style={styles.page}>
            <Text style={styles.emoji}>{page.emoji}</Text>
            <Text style={styles.title}>{page.title(firstName, isGold)}</Text>
            <Text style={styles.body}>{page.body(isGold)}</Text>

            {/* Free users on Gold-only-CTA pages see a "Coming with Gold" pitch */}
            {page.goldOnlyCta && !isGold && (
              <View style={styles.goldCallout}>
                <Text style={styles.goldCalloutTitle}>⭐ Available with Meally Gold</Text>
                <Text style={styles.goldCalloutBody}>
                  Pantry tracking, expiry alerts, barcode scanning, and receipt scanning are part of Gold. Try the rest of Meally free — upgrade any time.
                </Text>
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      {/* Bottom controls — page dots + primary CTA */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>

        <View style={styles.dotsRow}>
          {PAGES.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === pageIndex && styles.dotActive]}
            />
          ))}
        </View>

        {/* Primary action — varies per page */}
        {(() => {
          const page = PAGES[pageIndex];
          const showActionAsCta = !(page.goldOnlyCta && !isGold);

          return (
            <TouchableOpacity
              style={styles.ctaBtn}
              onPress={() => {
                if (showActionAsCta) {
                  handleCta(page);
                } else {
                  // Free user on a Gold-only-CTA page — just advance
                  goToPage(pageIndex + 1);
                }
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.ctaText}>
                {showActionAsCta ? page.cta.label : 'Next →'}
              </Text>
            </TouchableOpacity>
          );
        })()}

      </View>

    </SafeAreaView>
  );
}

// ─── STYLES ────────────────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },

    topBar: {
      flexDirection: 'row',
      paddingHorizontal: Spacing.md,
      paddingBottom:     Spacing.sm,
    },
    skipBtn: {
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.xs,
    },
    skipText: { ...Typography.body, color: c.textSecondary },

    scroll: { flex: 1 },

    page: {
      width: SCREEN_WIDTH,
      paddingHorizontal: Spacing.xl,
      alignItems:     'center',
      justifyContent: 'center',
      gap: Spacing.md,
    },
    emoji: { fontSize: 80, marginBottom: Spacing.sm },
    title: {
      ...Typography.h1,
      color: c.text,
      textAlign: 'center',
    },
    body: {
      ...Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      lineHeight: 24,
      maxWidth: 320,
    },
    goldCallout: {
      backgroundColor: c.goldLight,
      borderRadius:    Radius.lg,
      padding:         Spacing.md,
      borderWidth: 1, borderColor: c.gold,
      marginTop:   Spacing.md,
      maxWidth:    340,
    },
    goldCalloutTitle: { ...Typography.bodyBold, color: c.text, marginBottom: Spacing.xs, textAlign: 'center' },
    goldCalloutBody:  { ...Typography.body,    color: c.textSecondary, textAlign: 'center', lineHeight: 22 },

    bottomBar: {
      paddingTop:        Spacing.md,
      paddingHorizontal: Spacing.xl,
      gap: Spacing.md,
    },
    dotsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: Spacing.xs,
    },
    dot: {
      width: 8, height: 8, borderRadius: 4,
      backgroundColor: c.border,
    },
    dotActive: {
      backgroundColor: c.primary,
      width: 24,
    },
    ctaBtn: {
      backgroundColor: c.primary,
      borderRadius:    Radius.full,
      paddingVertical: Spacing.md,
      alignItems:      'center',
      ...Shadows.md,
    },
    ctaText: { ...Typography.bodyBold, color: c.textLight },
  });
}
