/**
 * Toast.tsx
 *
 * Lightweight non-blocking notification system.
 *
 * Usage:
 *   const toast = useToast();
 *   toast.show('Recipe saved', 'success');
 *   toast.show('Could not save item', 'error');
 *   toast.show('Added to shopping list');          // defaults to 'info'
 *
 * Wire up:
 *   Wrap the root layout in <ToastProvider> — toasts render above everything.
 */

import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';

// ─── TYPES ────────────────────────────────────────────────────────────────────

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastEntry {
  id:      string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  show: (message: string, variant?: ToastVariant) => void;
}

// ─── CONTEXT ──────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const DURATION     = 2500;   // ms before auto-dismiss starts
const TAB_BAR_H    = 80;     // approximate tab bar height — toast sits above it

const VARIANT_ICON: Record<ToastVariant, string> = {
  success: '✓',
  error:   '✕',
  info:    'ℹ',
};

// ─── PROVIDER ─────────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [queue,   setQueue]   = useState<ToastEntry[]>([]);
  const [current, setCurrent] = useState<ToastEntry | null>(null);
  const dismissing = useRef(false);

  // When the queue has items and we're not currently showing one, pop the next
  useEffect(() => {
    if (current || queue.length === 0 || dismissing.current) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    setCurrent(next);
  }, [queue, current]);

  const show = useCallback((message: string, variant: ToastVariant = 'info') => {
    const entry: ToastEntry = { id: Date.now().toString(), message, variant };
    setQueue(prev => [...prev, entry]);
  }, []);

  const handleDismissed = useCallback(() => {
    dismissing.current = false;
    setCurrent(null);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {current && (
        <ToastBubble
          key={current.id}
          entry={current}
          onDismissed={handleDismissed}
        />
      )}
    </ToastContext.Provider>
  );
}

// ─── BUBBLE ───────────────────────────────────────────────────────────────────

function ToastBubble({
  entry,
  onDismissed,
}: {
  entry:       ToastEntry;
  onDismissed: () => void;
}) {
  const colors      = useColors();
  const bubbleStyles = React.useMemo(() => createBubbleStyles(colors), [colors]);
  const insets      = useSafeAreaInsets();

  const translateY = useRef(new Animated.Value(120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;

  const accent = {
    success: colors.success,
    error:   colors.error,
    info:    colors.primary,
  }[entry.variant];

  useEffect(() => {
    // Slide in
    Animated.parallel([
      Animated.spring(translateY, {
        toValue:         0,
        useNativeDriver: true,
        tension:         120,
        friction:        10,
      }),
      Animated.timing(opacity, {
        toValue:         1,
        duration:        180,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss after DURATION
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue:         120,
          duration:        220,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue:         0,
          duration:        220,
          useNativeDriver: true,
        }),
      ]).start(onDismissed);
    }, DURATION);

    return () => clearTimeout(timer);
  }, []);

  const bottomOffset = insets.bottom + TAB_BAR_H + Spacing.sm;

  return (
    <Animated.View
      style={[
        bubbleStyles.toast,
        { bottom: bottomOffset, opacity, transform: [{ translateY }] },
      ]}
      pointerEvents="none"
    >
      {/* Left accent bar */}
      <View style={[bubbleStyles.accentBar, { backgroundColor: accent }]} />

      {/* Icon */}
      <View style={[bubbleStyles.iconWrap, { backgroundColor: accent + '18' }]}>
        <Text style={[bubbleStyles.icon, { color: accent }]}>
          {VARIANT_ICON[entry.variant]}
        </Text>
      </View>

      {/* Message */}
      <Text style={bubbleStyles.message} numberOfLines={2}>
        {entry.message}
      </Text>
    </Animated.View>
  );
}

function createBubbleStyles(c: ThemeColors) {
  return StyleSheet.create({
    toast: {
      position:        'absolute',
      left:            Spacing.md,
      right:           Spacing.md,
      flexDirection:   'row',
      alignItems:      'center',
      backgroundColor: c.surface,
      borderRadius:    Radius.md,
      overflow:        'hidden',
      minHeight:       54,
      gap:             Spacing.sm,
      paddingRight:    Spacing.md,
      ...Shadows.lg,
    },
    accentBar: {
      width:      4,
      alignSelf:  'stretch',
    },
    iconWrap: {
      width:          30,
      height:         30,
      borderRadius:   15,
      justifyContent: 'center',
      alignItems:     'center',
    },
    icon:    { fontSize: 14, fontWeight: '700' },
    message: { ...Typography.body, color: c.text, flex: 1 },
  });
}
