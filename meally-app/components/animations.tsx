import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleProp, ViewStyle } from 'react-native';

// ─── PRESSABLE SCALE ──────────────────────────────────────────────────────────
// Drop-in replacement for TouchableOpacity that adds a spring scale-down on press.

interface PressableScaleProps {
  onPress?:     () => void;
  onLongPress?: () => void;
  style?:       StyleProp<ViewStyle>;
  children:     React.ReactNode;
  scale?:       number;   // how far to compress (default 0.96)
  disabled?:    boolean;
}

export function PressableScale({
  onPress,
  onLongPress,
  style,
  children,
  scale    = 0.96,
  disabled = false,
}: PressableScaleProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const pressIn = () => {
    Animated.spring(scaleAnim, {
      toValue:         scale,
      useNativeDriver: true,
      speed:           60,
      bounciness:      0,
    }).start();
  };

  const pressOut = () => {
    Animated.spring(scaleAnim, {
      toValue:         1,
      useNativeDriver: true,
      speed:           30,
      bounciness:      5,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      disabled={disabled}
    >
      <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

// ─── FADE-IN ITEM ─────────────────────────────────────────────────────────────
// Wraps a list item with a staggered fade + slide-up on mount.
// Cap the delay so items beyond the first ~6 all appear together quickly.

interface FadeInItemProps {
  index:    number;
  style?:   StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function FadeInItem({ index, style, children }: FadeInItemProps) {
  const opacity    = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    const delay = Math.min(index * 50, 250); // cap stagger at 250 ms
    Animated.parallel([
      Animated.timing(opacity, {
        toValue:         1,
        duration:        220,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue:         0,
        duration:        220,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}
