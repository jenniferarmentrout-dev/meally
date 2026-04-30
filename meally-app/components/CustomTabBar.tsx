import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, Animated,
  StyleSheet, useWindowDimensions,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/use-app-theme';
import { Radius, Typography } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

// ─── TAB CONFIG ───────────────────────────────────────────────────────────────

const TAB_CONFIG: Record<string, { emoji: string; label: string }> = {
  index:        { emoji: '🏠', label: 'Home'    },
  'meal-plan':  { emoji: '📅', label: 'Plan'    },
  recipes:      { emoji: '📖', label: 'Recipes' },
  shopping:     { emoji: '🛒', label: 'Shop'    },
  kitchen:      { emoji: '🍳', label: 'Kitchen' },
};

const BAR_HEIGHT  = 62;
const PILL_INSET  = 5;

// ─── CUSTOM TAB BAR ──────────────────────────────────────────────────────────

export function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const colors   = useColors();
  const insets   = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const tabCount = state.routes.length;
  const tabWidth = width / tabCount;

  // Pill starts at the correct position for the initial active tab
  const pillX = useRef(
    new Animated.Value(state.index * tabWidth + PILL_INSET)
  ).current;

  useEffect(() => {
    Animated.spring(pillX, {
      toValue:         state.index * tabWidth + PILL_INSET,
      useNativeDriver: true,
      damping:         18,
      stiffness:       200,
      mass:            0.8,
    }).start();
  }, [state.index, tabWidth]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor:  colors.border,
          paddingBottom:   insets.bottom,
        },
      ]}
    >
      {/* ── Sliding pill ─────────────────────────────────────────────────── */}
      <Animated.View
        style={[
          styles.pill,
          {
            backgroundColor: colors.primary + '18',
            width:           tabWidth - PILL_INSET * 2,
            transform:       [{ translateX: pillX }],
          },
        ]}
      />

      {/* ── Tab buttons ──────────────────────────────────────────────────── */}
      <View style={styles.tabRow}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const config    = TAB_CONFIG[route.name] ?? { emoji: '●', label: route.name };

          const onPress = () => {
            haptic.light();
            const event = navigation.emit({
              type:               'tabPress',
              target:             route.key,
              canPreventDefault:  true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, undefined);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tab}
              activeOpacity={1}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={config.label}
            >
              <Text style={[styles.icon, { opacity: isFocused ? 1 : 0.45 }]}>
                {config.emoji}
              </Text>
              {/* Label space is always reserved — inactive just becomes transparent
                  so the icon position stays vertically stable across all tabs */}
              <Text
                style={[
                  styles.label,
                  {
                    color:   isFocused ? colors.primary : 'transparent',
                    fontWeight: isFocused ? '600' : '400',
                  },
                ]}
              >
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pill: {
    position:     'absolute',
    top:          PILL_INSET,
    left:         0,
    height:       BAR_HEIGHT - PILL_INSET * 2,
    borderRadius: Radius.md,
  },
  tabRow: {
    flexDirection: 'row',
    height:        BAR_HEIGHT,
  },
  tab: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
    gap:            2,
  },
  icon: {
    fontSize: 22,
  },
  label: {
    ...Typography.caption,
    fontSize: 11,
  },
});
