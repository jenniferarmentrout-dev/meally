import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Alert, ActivityIndicator, Modal, Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { THEMES } from '@/constants/themes';
import { useThemeStore, ColorMode } from '@/store/themeStore';
import { useAuthStore, useIsGold } from '@/store/authStore';
import { usersApi } from '@/services/api';
import { haptic } from '@/utils/haptics';
import { MealSlot } from '@/types';

// ─── MEAL SLOTS MODAL ─────────────────────────────────────────────────────────

const SLOT_OPTIONS: { slot: MealSlot; emoji: string; label: string }[] = [
  { slot: 'breakfast', emoji: '🌅', label: 'Breakfast' },
  { slot: 'lunch',     emoji: '☀️', label: 'Lunch'     },
  { slot: 'dinner',    emoji: '🌙', label: 'Dinner'    },
];

function MealSlotsModal({
  visible,
  onClose,
  currentSlots,
  isGold,
}: {
  visible: boolean;
  onClose: () => void;
  currentSlots: MealSlot[];
  isGold: boolean;
}) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [selected, setSelected] = useState<MealSlot[]>(currentSlots);
  const [saving,   setSaving]   = useState(false);

  // Keep local state in sync when the modal is opened
  const handleOpen = () => setSelected(currentSlots);

  const toggle = (slot: MealSlot) => {
    haptic.light();
    if (isGold) {
      if (selected.includes(slot)) {
        // Don't allow deselecting the last one
        if (selected.length > 1) setSelected(s => s.filter(x => x !== slot));
      } else {
        setSelected(s => [...s, slot]);
      }
    } else {
      // Free users: radio — exactly 1 slot
      setSelected([slot]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const currentUser = useAuthStore.getState().user;
      const { data, error } = await usersApi.updateMe({
        preferences: {
          ...(currentUser?.preferences ?? {}),
          mealSlots: selected,
        } as any,
      });
      if (error || !data) throw new Error(error || 'Save failed');
      useAuthStore.setState(s => ({
        user: s.user ? { ...s.user, preferences: data.preferences } : s.user,
      }));
      haptic.success();
      onClose();
    } catch {
      haptic.error();
      Alert.alert('Error', 'Could not save meal slots. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={handleOpen}
    >
      <View style={styles.pickerBackdrop}>
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHandle} />
          <Text style={styles.pickerTitle}>Meal Slots</Text>
          <Text style={styles.pickerSubtitle}>
            {isGold
              ? 'Choose which meals you want planned each day'
              : 'Free plan includes one meal slot per day — upgrade for all three'}
          </Text>

          <View style={styles.slotRow}>
            {SLOT_OPTIONS.map(({ slot, emoji, label }) => {
              const active = selected.includes(slot);
              return (
                <TouchableOpacity
                  key={slot}
                  style={[styles.slotChip, active && styles.slotChipActive]}
                  onPress={() => toggle(slot)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.slotChipEmoji}>{emoji}</Text>
                  <Text style={[styles.slotChipLabel, active && styles.slotChipLabelActive]}>
                    {label}
                  </Text>
                  {active && <Text style={styles.slotChipCheck}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>

          {!isGold && (
            <Text style={styles.slotFreeNote}>
              ⭐ Upgrade to Gold to plan breakfast, lunch, and dinner
            </Text>
          )}

          <TouchableOpacity
            style={[styles.pickerClose, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator color={colors.textLight} size="small" />
              : <Text style={styles.pickerCloseText}>Save</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity style={styles.slotCancelBtn} onPress={onClose} disabled={saving}>
            <Text style={styles.slotCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── THEME PICKER MODAL ────────────────────────────────────────────────────────

function ThemePickerModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const colors          = useColors();
  const styles          = useMemo(() => createStyles(colors), [colors]);
  const { themeId, setThemeId } = useThemeStore();
  const isGold          = useIsGold();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.pickerBackdrop}>
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHandle} />
          <Text style={styles.pickerTitle}>Choose Theme</Text>
          <Text style={styles.pickerSubtitle}>
            {isGold ? 'Select your colour palette' : 'Upgrade to Gold to unlock colour themes'}
          </Text>

          <View style={styles.themeGrid}>
            {THEMES.map((theme) => {
              const isSelected = themeId === theme.id;
              const isLocked   = !isGold && theme.id !== 'default';
              return (
                <TouchableOpacity
                  key={theme.id}
                  style={[
                    styles.themeCard,
                    isSelected && styles.themeCardSelected,
                    isLocked   && styles.themeCardLocked,
                  ]}
                  onPress={() => {
                    if (isLocked) {
                      Alert.alert(
                        'Meally Gold ⭐',
                        'Upgrade to Gold to unlock colour themes.',
                        [{ text: 'Not now', style: 'cancel' }, { text: 'Upgrade', onPress: () => {} }]
                      );
                      return;
                    }
                    haptic.light();
                    setThemeId(theme.id);
                  }}
                  activeOpacity={0.8}
                >
                  {/* Colour swatches */}
                  <View style={styles.swatchRow}>
                    {theme.preview.map((hex, i) => (
                      <View key={i} style={[styles.swatch, { backgroundColor: hex }]} />
                    ))}
                  </View>

                  {/* Theme name */}
                  <Text style={[styles.themeName, isSelected && styles.themeNameSelected]}>
                    {theme.name}
                  </Text>

                  {/* Lock icon for non-Gold themes */}
                  {isLocked && (
                    <Text style={styles.themeLock}>⭐</Text>
                  )}

                  {/* Selected checkmark */}
                  {isSelected && (
                    <View style={styles.themeCheck}>
                      <Text style={styles.themeCheckText}>✓</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={styles.pickerClose} onPress={onClose}>
            <Text style={styles.pickerCloseText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── HELPERS ───────────────────────────────────────────────────────────────────

function SettingsRow({
  emoji, label, sublabel, onPress, destructive, disabled,
  right,
}: {
  emoji: string;
  label: string;
  sublabel?: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
  right?: React.ReactNode;
}) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.rowDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <Text style={styles.rowEmoji}>{emoji}</Text>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, destructive && styles.destructiveLabel]}>{label}</Text>
        {sublabel ? <Text style={styles.rowSublabel}>{sublabel}</Text> : null}
      </View>
      {right ?? <Text style={styles.rowChevron}>›</Text>}
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

// Dark mode toggle — a small inline toggle component
function ModeToggle() {
  const colors          = useColors();
  const styles          = useMemo(() => createStyles(colors), [colors]);
  const { mode, setMode } = useThemeStore();

  const OPTIONS: { key: ColorMode; label: string }[] = [
    { key: 'light',  label: '☀️' },
    { key: 'system', label: '📱' },
    { key: 'dark',   label: '🌙' },
  ];

  return (
    <View style={styles.modeToggleRow}>
      {OPTIONS.map(({ key, label }) => (
        <TouchableOpacity
          key={key}
          style={[styles.modeBtn, mode === key && styles.modeBtnActive]}
          onPress={() => { haptic.light(); setMode(key); }}
        >
          <Text style={styles.modeBtnText}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── SCREEN ────────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const router      = useRouter();
  const colors      = useColors();
  const styles      = useMemo(() => createStyles(colors), [colors]);
  const { user, logout } = useAuthStore();
  const isGold      = useIsGold();
  const { themeId } = useThemeStore();

  const [isLoggingOut,       setIsLoggingOut]       = useState(false);
  const [showThemePicker,    setShowThemePicker]    = useState(false);
  const [isUploadingAvatar,  setIsUploadingAvatar]  = useState(false);
  const [showMealSlots,      setShowMealSlots]      = useState(false);

  const handleAvatarPress = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo library access to set a profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]?.base64) return;

    const asset     = result.assets[0];
    const mediaType = asset.mimeType ?? 'image/jpeg';
    const base64    = asset.base64!;

    setIsUploadingAvatar(true);
    haptic.light();
    try {
      const { data, error } = await usersApi.uploadAvatar(base64, mediaType);
      if (error || !data) throw new Error(error || 'Upload failed');
      // Patch just the avatarUrl in the local store so the UI updates immediately
      useAuthStore.setState(s => ({ user: s.user ? { ...s.user, avatarUrl: data.avatarUrl } : s.user }));
      haptic.success();
    } catch {
      haptic.error();
      Alert.alert('Error', 'Could not upload photo. Please try again.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            setIsLoggingOut(true);
            try {
              await logout();
            } catch {
              Alert.alert('Error', 'Could not sign out. Please try again.');
              setIsLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  const handleUpgrade = () => {
    Alert.alert(
      'Upgrade to Meally Gold ⭐',
      'Unlock 7-day meal plans, full recipe library, pantry tracking, barcode scanning, receipt scanning and more for just $8.99/month or $69.99/year.',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'See Plans', onPress: () => {} },
      ]
    );
  };

  const prefSummary = (() => {
    const p = user?.preferences;
    if (!p?.cookingSkillLevel) return 'Not set yet';
    const parts: string[] = [];
    if (p.cookingSkillLevel)  parts.push(p.cookingSkillLevel.replace('_', ' '));
    if (p.avgCookTimeMinutes) parts.push(`${p.avgCookTimeMinutes} min max`);
    return parts.join(' · ') || 'Tap to edit';
  })();

  const dietSummary = (() => {
    const d = user?.preferences?.dietaryRestrictions;
    if (!d?.length) return 'None set';
    return d.slice(0, 3).join(', ') + (d.length > 3 ? ` +${d.length - 3}` : '');
  })();

  const currentTheme = THEMES.find(t => t.id === themeId)?.name ?? 'Default';

  const mealSlotSummary = (() => {
    const slots: MealSlot[] = user?.preferences?.mealSlots ?? ['dinner'];
    const labels: Record<MealSlot, string> = { breakfast: '🌅 Breakfast', lunch: '☀️ Lunch', dinner: '🌙 Dinner' };
    const order: MealSlot[] = ['breakfast', 'lunch', 'dinner'];
    return order.filter(s => slots.includes(s)).map(s => labels[s]).join(' · ') || '🌙 Dinner';
  })();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* User badge */}
      <View style={styles.userBadge}>
        <TouchableOpacity
          style={styles.avatar}
          onPress={handleAvatarPress}
          disabled={isUploadingAvatar}
          activeOpacity={0.8}
        >
          {isUploadingAvatar ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarEmoji}>👤</Text>
          )}
          {/* Camera badge */}
          {!isUploadingAvatar && (
            <View style={styles.avatarBadge}>
              <Text style={styles.avatarBadgeText}>📷</Text>
            </View>
          )}
        </TouchableOpacity>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{user?.name || 'Meally User'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>
          <View style={[styles.tierBadge, isGold && styles.tierBadgeGold]}>
            <Text style={[styles.tierBadgeText, isGold && styles.tierBadgeTextGold]}>
              {isGold ? '⭐ Gold Member' : '🆓 Free Plan'}
            </Text>
          </View>
          {user?.compAccount && user?.compExpiry && (
            <Text style={styles.compExpiry}>
              Complimentary · expires {new Date(user.compExpiry).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
            </Text>
          )}
        </View>
      </View>

      {/* Subscription banner */}
      {!isGold && (
        <TouchableOpacity style={styles.upgradeBanner} onPress={handleUpgrade} activeOpacity={0.85}>
          <Text style={styles.upgradeTitle}>Upgrade to Gold ⭐</Text>
          <Text style={styles.upgradeSubtitle}>
            7-day plans · recipes · pantry tracking · barcode scanning
          </Text>
          <View style={styles.upgradeButton}>
            <Text style={styles.upgradeButtonText}>$8.99/mo  →</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Appearance */}
      <SectionHeader title="APPEARANCE" />
      <View style={styles.card}>
        {/* Dark mode */}
        <SettingsRow
          emoji="🌗"
          label="Colour Mode"
          sublabel="Light · System · Dark"
          onPress={() => {}}
          right={<ModeToggle />}
        />
        <View style={styles.divider} />
        {/* Theme picker */}
        <SettingsRow
          emoji="🎨"
          label="Theme"
          sublabel={isGold ? currentTheme : 'Default (Gold unlocks more)'}
          onPress={() => { haptic.light(); setShowThemePicker(true); }}
        />
      </View>

      {/* Preferences */}
      <SectionHeader title="MY PREFERENCES" />
      <View style={styles.card}>
        <SettingsRow
          emoji="🍽️"
          label="Food Preferences"
          sublabel={prefSummary}
          onPress={() => router.push('/(onboarding)?focus=skill')}
        />
        <View style={styles.divider} />
        <SettingsRow
          emoji="🥗"
          label="Dietary Restrictions"
          sublabel={dietSummary}
          onPress={() => router.push('/(onboarding)?focus=dietary')}
        />
        <View style={styles.divider} />
        <SettingsRow
          emoji="👨‍👩‍👧‍👦"
          label="Household Members"
          sublabel={`${user?.householdSize ?? 1} ${(user?.householdSize ?? 1) === 1 ? 'person' : 'people'}`}
          onPress={() => router.push('/(onboarding)?focus=household')}
        />
        <View style={styles.divider} />
        <SettingsRow
          emoji="🍽️"
          label="Meal Slots"
          sublabel={mealSlotSummary}
          onPress={() => { haptic.light(); setShowMealSlots(true); }}
        />
      </View>

      {/* Account */}
      <SectionHeader title="ACCOUNT" />
      <View style={styles.card}>
        {!isGold && (
          <>
            <SettingsRow
              emoji="⭐"
              label="Upgrade to Gold"
              sublabel="Unlock all features"
              onPress={handleUpgrade}
            />
            <View style={styles.divider} />
          </>
        )}
        {isGold && (
          <>
            <SettingsRow
              emoji="⭐"
              label="Meally Gold"
              sublabel={user?.compAccount ? 'Complimentary access' : 'Active subscription'}
              onPress={() => {
                Alert.alert('Meally Gold ⭐', 'You have full access to all Meally features. Thank you!', [{ text: 'Nice!' }]);
              }}
            />
            <View style={styles.divider} />
          </>
        )}
        <SettingsRow
          emoji="🚪"
          label="Sign Out"
          onPress={handleLogout}
          destructive
          disabled={isLoggingOut}
        />
      </View>

      {isLoggingOut && (
        <ActivityIndicator color={colors.primary} style={{ marginTop: Spacing.md }} />
      )}

      {/* Help */}
      <SectionHeader title="HELP" />
      <View style={styles.card}>
        <SettingsRow
          emoji="🎓"
          label="Replay tutorial"
          sublabel="See the welcome tour again"
          onPress={() => {
            haptic.light();
            // Tell the tutorial it's a replay — exits go back to Settings
            // rather than replacing the stack with /(tabs).
            router.push('/tutorial?replay=1');
          }}
        />
      </View>

      {/* About */}
      <SectionHeader title="ABOUT" />
      <View style={styles.card}>
        <SettingsRow
          emoji="📄"
          label="Privacy Policy"
          onPress={() => router.push('/privacy-policy')}
        />
        <View style={styles.divider} />
        <SettingsRow
          emoji="📋"
          label="Terms of Service"
          onPress={() => router.push('/terms')}
        />
      </View>

      <Text style={styles.version}>Meally v1.0.0</Text>
      <Text style={styles.copyright}>© {new Date().getFullYear()} Meally. All rights reserved.</Text>

      {/* Theme picker modal */}
      <ThemePickerModal
        visible={showThemePicker}
        onClose={() => setShowThemePicker(false)}
      />

      {/* Meal slots modal */}
      <MealSlotsModal
        visible={showMealSlots}
        onClose={() => setShowMealSlots(false)}
        currentSlots={(user?.preferences?.mealSlots ?? ['dinner']) as MealSlot[]}
        isGold={isGold}
      />

    </ScrollView>
  );
}

// ─── STYLE FACTORY ─────────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    content: {
      padding: Spacing.md,
      paddingBottom: Spacing.xxl,
    },

    // User badge
    userBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      gap: Spacing.md,
      ...Shadows.md,
    },
    avatar: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: c.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarImage: {
      width: 64,
      height: 64,
      borderRadius: 32,
    },
    avatarBadge: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: c.surface,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: c.border,
    },
    avatarBadgeText: { fontSize: 11 },
    avatarEmoji: { fontSize: 28 },
    userInfo:    { flex: 1, gap: 2 },
    userName:    { ...Typography.h3, color: c.text },
    userEmail:   { ...Typography.caption, color: c.textSecondary },
    tierBadge: {
      alignSelf: 'flex-start',
      backgroundColor: c.background,
      borderRadius: Radius.full,
      paddingHorizontal: Spacing.sm,
      paddingVertical: 2,
      marginTop: 4,
      borderWidth: 1,
      borderColor: c.border,
    },
    tierBadgeGold:     { backgroundColor: c.goldLight, borderColor: c.gold },
    tierBadgeText:     { ...Typography.caption, color: c.textSecondary },
    tierBadgeTextGold: { color: c.text },
    compExpiry:        { ...Typography.caption, color: c.textSecondary, marginTop: 2 },

    // Upgrade banner
    upgradeBanner: {
      backgroundColor: c.goldLight,
      borderRadius: Radius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: c.gold,
      gap: Spacing.xs,
    },
    upgradeTitle:   { ...Typography.bodyBold, color: c.text },
    upgradeSubtitle:{ ...Typography.caption, color: c.textSecondary, lineHeight: 18 },
    upgradeButton: {
      alignSelf: 'flex-start',
      backgroundColor: c.gold,
      borderRadius: Radius.full,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      marginTop: Spacing.xs,
    },
    upgradeButtonText: { ...Typography.smallBold, color: c.text },

    // Section header
    sectionHeader: {
      ...Typography.caption,
      color: c.textSecondary,
      letterSpacing: 1,
      marginBottom: Spacing.xs,
      marginLeft: Spacing.xs,
      marginTop: Spacing.sm,
    },

    // Card + rows
    card: {
      backgroundColor: c.surface,
      borderRadius: Radius.lg,
      marginBottom: Spacing.md,
      overflow: 'hidden',
      ...Shadows.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.md,
      gap: Spacing.sm,
    },
    rowDisabled:     { opacity: 0.4 },
    rowEmoji:        { fontSize: 20, width: 28, textAlign: 'center' },
    rowText:         { flex: 1, gap: 2 },
    rowLabel:        { ...Typography.body, color: c.text },
    destructiveLabel:{ color: c.error },
    rowSublabel:     { ...Typography.caption, color: c.textSecondary },
    rowChevron:      { fontSize: 20, color: c.textSecondary, lineHeight: 22 },
    divider: {
      height: 1,
      backgroundColor: c.border,
      marginLeft: Spacing.md + 28 + Spacing.sm,
    },

    // Dark mode toggle
    modeToggleRow: {
      flexDirection: 'row',
      backgroundColor: c.background,
      borderRadius: Radius.full,
      padding: 3,
      gap: 2,
    },
    modeBtn: {
      paddingHorizontal: Spacing.sm,
      paddingVertical: 4,
      borderRadius: Radius.full,
    },
    modeBtnActive: {
      backgroundColor: c.surface,
      ...Shadows.sm,
    },
    modeBtnText: { fontSize: 16 },

    // Theme picker modal
    pickerBackdrop: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: 'flex-end',
    },
    pickerSheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: Radius.xl,
      borderTopRightRadius: Radius.xl,
      padding: Spacing.lg,
      paddingBottom: Spacing.xxl,
    },
    pickerHandle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border, alignSelf: 'center', marginBottom: Spacing.md,
    },
    pickerTitle:    { ...Typography.h2, color: c.text, textAlign: 'center', marginBottom: 4 },
    pickerSubtitle: { ...Typography.caption, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.lg },

    themeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.sm,
      marginBottom: Spacing.lg,
    },
    themeCard: {
      width: '31%',
      backgroundColor: c.background,
      borderRadius: Radius.lg,
      padding: Spacing.sm,
      alignItems: 'center',
      gap: Spacing.xs,
      borderWidth: 2,
      borderColor: 'transparent',
      ...Shadows.sm,
    },
    themeCardSelected: {
      borderColor: c.primary,
      backgroundColor: c.overlayLight,
    },
    themeCardLocked: {
      opacity: 0.65,
    },
    swatchRow: {
      flexDirection: 'row',
      gap: 4,
      marginBottom: 2,
    },
    swatch: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    themeName: {
      ...Typography.caption,
      color: c.textSecondary,
      textAlign: 'center',
    },
    themeNameSelected: {
      color: c.primary,
    },
    themeLock: {
      fontSize: 10,
      position: 'absolute',
      top: 4,
      right: 4,
    },
    themeCheck: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: c.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    themeCheckText: {
      color: c.textLight,
      fontSize: 11,
    },

    // Meal slot chips
    slotRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: Spacing.sm,
      marginBottom: Spacing.md,
    },
    slotChip: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: c.background,
      borderRadius: Radius.lg,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.sm,
      borderWidth: 2,
      borderColor: c.border,
      gap: Spacing.xs,
    },
    slotChipActive: {
      borderColor: c.primary,
      backgroundColor: c.overlayLight,
    },
    slotChipEmoji: { fontSize: 24 },
    slotChipLabel: {
      ...Typography.small,
      color: c.textSecondary,
      textAlign: 'center',
    },
    slotChipLabelActive: { color: c.primary, fontWeight: '600' },
    slotChipCheck: {
      fontSize: 12,
      color: c.primary,
      fontWeight: '700',
    },
    slotFreeNote: {
      ...Typography.caption,
      color: c.textSecondary,
      textAlign: 'center',
      marginBottom: Spacing.md,
      lineHeight: 18,
    },
    slotCancelBtn: {
      alignItems: 'center',
      paddingVertical: Spacing.sm,
      marginTop: Spacing.xs,
    },
    slotCancelText: {
      ...Typography.body,
      color: c.textSecondary,
    },

    pickerClose: {
      backgroundColor: c.primary,
      borderRadius: Radius.full,
      paddingVertical: Spacing.md,
      alignItems: 'center',
    },
    pickerCloseText: { ...Typography.bodyBold, color: c.textLight },

    version: {
      ...Typography.caption,
      color: c.textSecondary,
      textAlign: 'center',
      marginTop: Spacing.lg,
    },
    copyright: {
      ...Typography.caption,
      color: c.textSecondary,
      textAlign: 'center',
      marginTop: Spacing.xs,
      marginBottom: Spacing.xl,
      opacity: 0.6,
    },
  });
}
