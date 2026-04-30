import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuthStore, useIsGold } from '@/store/authStore';
import { MealSlot } from '@/types';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';
import { useColors } from '@/hooks/use-app-theme';

// ─── STEP CONFIG ───────────────────────────────────────────────────────────────

const TOTAL_STEPS = 8;

/**
 * Maps a `focus` URL param to a single step. When focus is set, the wizard
 * runs in edit mode: shows just that step with a Save button (no Next/Back),
 * and updates only the affected field(s) on save.
 */
type FocusKey =
  | 'household'   // step 2
  | 'dietary'     // step 3
  | 'cuisine'     // step 4
  | 'dislikes'    // step 5
  | 'skill'       // step 6  (skill level + cook time)
  | 'repeats'     // step 7
  | 'slots';      // step 8

const FOCUS_TO_STEP: Record<FocusKey, number> = {
  household: 2,
  dietary:   3,
  cuisine:   4,
  dislikes:  5,
  skill:     6,
  repeats:   7,
  slots:     8,
};

const MEAL_SLOT_OPTIONS: { slot: MealSlot; emoji: string; label: string; desc: string }[] = [
  { slot: 'breakfast', emoji: '🌅', label: 'Breakfast', desc: 'Start the day with a planned meal' },
  { slot: 'lunch',     emoji: '☀️', label: 'Lunch',     desc: 'Midday meals included in your plan' },
  { slot: 'dinner',    emoji: '🌙', label: 'Dinner',    desc: 'Evening meals — the classic default' },
];

const DIETARY_OPTIONS = [
  'Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free',
  'Nut-free', 'Shellfish-free', 'Egg-free', 'Halal', 'Kosher',
  'Low-carb', 'Diabetic-friendly'
];

const CUISINE_OPTIONS = [
  'Italian', 'Mexican', 'American', 'French', 'Mediterranean',
  'Indian', 'Japanese', 'Chinese', 'Thai', 'Korean',
  'Vietnamese', 'Greek', 'Spanish', 'Middle Eastern', 'Turkish',
  'Moroccan', 'Lebanese', 'Caribbean', 'Brazilian', 'German',
  'British', 'Irish', 'Eastern European', 'African', 'Peruvian',
];

const SKILL_OPTIONS: { value: 'beginner' | 'intermediate' | 'advanced'; label: string; emoji: string; desc: string }[] = [
  { value: 'beginner',     label: 'Beginner',     emoji: '🌱', desc: 'Simple recipes, minimal prep' },
  { value: 'intermediate', label: 'Intermediate',  emoji: '🍳', desc: 'Comfortable with most recipes' },
  { value: 'advanced',     label: 'Advanced',      emoji: '👨‍🍳', desc: 'Enjoy complex techniques' },
];

const REPEAT_OPTIONS: { value: 'avoid_repeats' | 'some_variety' | 'no_preference'; label: string; emoji: string; desc: string }[] = [
  { value: 'avoid_repeats', label: 'Lots of variety',    emoji: '🌈', desc: 'Avoid repeating meals for weeks' },
  { value: 'some_variety',  label: 'Some variety',       emoji: '🔄', desc: 'Occasional repeats are fine' },
  { value: 'no_preference', label: 'No preference',      emoji: '😌', desc: 'Repeats are totally fine' },
];

const COOK_TIME_OPTIONS = [
  { value: 20,  label: '20 min',  emoji: '⚡' },
  { value: 30,  label: '30 min',  emoji: '🕐' },
  { value: 45,  label: '45 min',  emoji: '🕐' },
  { value: 60,  label: '1 hour',  emoji: '🕐' },
  { value: 90,  label: '1.5 hrs', emoji: '🕑' },
];

// ─── SCREEN ────────────────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ focus?: string }>();
  const { user, updateUser } = useAuthStore();
  const isGold = useIsGold();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  // Edit mode — focused on a single preference, reachable from Settings
  const focusKey: FocusKey | null =
    params.focus && FOCUS_TO_STEP[params.focus as FocusKey] ? (params.focus as FocusKey) : null;
  const isFocused = focusKey !== null;

  const [step, setStep] = useState(focusKey ? FOCUS_TO_STEP[focusKey] : 1);
  const [isSaving, setIsSaving] = useState(false);

  // Form state — pre-fill from existing user data if editing
  const [householdSize,       setHouseholdSize]       = useState(user?.householdSize ?? 1);
  const [dietaryRestrictions, setDietaryRestrictions] = useState<string[]>(user?.preferences?.dietaryRestrictions ?? []);
  const [cuisinePreferences,  setCuisinePreferences]  = useState<string[]>(user?.preferences?.cuisinePreferences ?? []);
  const [dislikes,            setDislikes]            = useState<string[]>(user?.preferences?.dislikes ?? []);
  const [dislikeInput,        setDislikeInput]        = useState('');
  const [cookingSkillLevel,   setCookingSkillLevel]   = useState(user?.preferences?.cookingSkillLevel ?? 'intermediate');
  const [avgCookTimeMinutes,  setAvgCookTimeMinutes]  = useState(user?.preferences?.avgCookTimeMinutes ?? 30);
  const [mealRepeatPreference,setMealRepeatPreference]= useState(user?.preferences?.mealRepeatPreference ?? 'some_variety');
  const [mealSlots,           setMealSlots]           = useState<MealSlot[]>(user?.preferences?.mealSlots ?? ['dinner']);

  const isEditing = !!(user?.preferences?.cookingSkillLevel);

  const handleNext = () => {
    if (step < TOTAL_STEPS) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleAddDislike = () => {
    const item = dislikeInput.trim().toLowerCase();
    if (!item) return;
    if (!dislikes.includes(item)) {
      setDislikes([...dislikes, item]);
    }
    setDislikeInput('');
  };

  const handleRemoveDislike = (item: string) => {
    setDislikes(dislikes.filter(d => d !== item));
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    if (list.includes(value)) {
      setList(list.filter(i => i !== value));
    } else {
      setList([...list, value]);
    }
  };

  const toggleMealSlot = (slot: MealSlot) => {
    if (isGold) {
      if (mealSlots.includes(slot)) {
        if (mealSlots.length > 1) setMealSlots(s => s.filter(x => x !== slot));
      } else {
        setMealSlots(s => [...s, slot]);
      }
    } else {
      setMealSlots([slot]);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // In focused edit mode, only update the affected field(s).
      // Otherwise (full onboarding), save everything in one call.
      const existingPrefs = user?.preferences ?? {
        dietaryRestrictions: [], cuisinePreferences: [], dislikes: [],
        cookingSkillLevel: 'intermediate' as const, avgCookTimeMinutes: 30,
        mealRepeatPreference: 'some_variety' as const, mealSlots: ['dinner' as MealSlot],
      };

      let payload: Parameters<typeof updateUser>[0];
      if (focusKey === 'household') {
        payload = { householdSize };
      } else if (focusKey === 'dietary') {
        payload = { preferences: { ...existingPrefs, dietaryRestrictions } };
      } else if (focusKey === 'cuisine') {
        payload = { preferences: { ...existingPrefs, cuisinePreferences } };
      } else if (focusKey === 'dislikes') {
        payload = { preferences: { ...existingPrefs, dislikes } };
      } else if (focusKey === 'skill') {
        payload = { preferences: { ...existingPrefs,
          cookingSkillLevel: cookingSkillLevel as any,
          avgCookTimeMinutes,
        }};
      } else if (focusKey === 'repeats') {
        payload = { preferences: { ...existingPrefs, mealRepeatPreference: mealRepeatPreference as any } };
      } else if (focusKey === 'slots') {
        payload = { preferences: { ...existingPrefs, mealSlots } };
      } else {
        // Full onboarding — save everything
        payload = {
          householdSize,
          preferences: {
            dietaryRestrictions,
            cuisinePreferences,
            dislikes,
            cookingSkillLevel: cookingSkillLevel as any,
            avgCookTimeMinutes,
            mealRepeatPreference: mealRepeatPreference as any,
            mealSlots,
          },
        };
      }

      await updateUser(payload);
      // Focused edits return to wherever the user came from (Settings).
      // Full onboarding goes to the tutorial carousel (first time) or
      // straight to the tabs (re-running for some reason).
      if (isFocused) {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      } else if (!user?.tutorialCompletedAt) {
        router.replace('/tutorial');
      } else {
        router.replace('/');
      }
    } catch {
      Alert.alert('Error', 'Failed to save your preferences. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>

      {/* Progress bar — hidden in focused edit mode */}
      {!isFocused && (
        <View style={styles.progressContainer}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(step / TOTAL_STEPS) * 100}%` }]} />
          </View>
          <Text style={styles.progressLabel}>{step} of {TOTAL_STEPS}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >

        {/* ── Step 1: Welcome ── */}
        {step === 1 && (
          <StepWrapper
            emoji="🌿"
            title={isEditing ? "Update your preferences" : "Welcome to Meally!"}
            subtitle={isEditing
              ? "Update your household details and preferences below."
              : "Let's set up your profile so we can plan meals that your whole household will love."
            }
          >
            <View style={styles.welcomeFeatures}>
              {[
                ['📅', 'Personalised meal plans'],
                ['🛒', 'Auto-generated shopping lists'],
                ['🥫', 'Track your kitchen inventory'],
                ['🤖', 'AI-powered recipe generation'],
              ].map(([emoji, text]) => (
                <View key={text} style={styles.featureRow}>
                  <Text style={styles.featureEmoji}>{emoji}</Text>
                  <Text style={styles.featureText}>{text}</Text>
                </View>
              ))}
            </View>
          </StepWrapper>
        )}

        {/* ── Step 2: Household size ── */}
        {step === 2 && (
          <StepWrapper
            emoji="👨‍👩‍👧‍👦"
            title="How many people are you cooking for?"
            subtitle="This helps us scale recipes and shopping quantities correctly."
          >
            <View style={styles.numberRow}>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
                <TouchableOpacity
                  key={n}
                  style={[styles.numberButton, householdSize === n && styles.numberButtonSelected]}
                  onPress={() => setHouseholdSize(n)}
                >
                  <Text style={[styles.numberButtonText, householdSize === n && styles.numberButtonTextSelected]}>
                    {n}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.hint}>
              {householdSize === 1 ? 'Just you' : `${householdSize} people`}
            </Text>
          </StepWrapper>
        )}

        {/* ── Step 3: Dietary restrictions ── */}
        {step === 3 && (
          <StepWrapper
            emoji="🥗"
            title="Any dietary restrictions?"
            subtitle="Select all that apply. We'll make sure every meal plan respects these."
          >
            <View style={styles.chipGrid}>
              {DIETARY_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[styles.chip, dietaryRestrictions.includes(option) && styles.chipSelected]}
                  onPress={() => toggleItem(dietaryRestrictions, setDietaryRestrictions, option)}
                >
                  <Text style={[styles.chipText, dietaryRestrictions.includes(option) && styles.chipTextSelected]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity onPress={() => setDietaryRestrictions([])} style={styles.clearLink}>
              <Text style={styles.clearLinkText}>None / clear selection</Text>
            </TouchableOpacity>
          </StepWrapper>
        )}

        {/* ── Step 4: Cuisine preferences ── */}
        {step === 4 && (
          <StepWrapper
            emoji="🌍"
            title="Favorite cuisines?"
            subtitle="Pick the ones you enjoy most. Your meal plans will lean toward these."
          >
            <View style={styles.chipGrid}>
              {CUISINE_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[styles.chip, cuisinePreferences.includes(option) && styles.chipSelected]}
                  onPress={() => toggleItem(cuisinePreferences, setCuisinePreferences, option)}
                >
                  <Text style={[styles.chipText, cuisinePreferences.includes(option) && styles.chipTextSelected]}>
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity onPress={() => setCuisinePreferences([])} style={styles.clearLink}>
              <Text style={styles.clearLinkText}>No preference / clear</Text>
            </TouchableOpacity>
          </StepWrapper>
        )}

        {/* ── Step 5: Foods to avoid ── */}
        {step === 5 && (
          <StepWrapper
            emoji="🚫"
            title="Foods to avoid?"
            subtitle="Add specific ingredients or foods your household dislikes. Claude will avoid these."
          >
            <View style={styles.addRow}>
              <TextInput
                style={styles.dislikeInput}
                value={dislikeInput}
                onChangeText={setDislikeInput}
                placeholder="e.g. mushrooms, cilantro..."
                placeholderTextColor={colors.textSecondary}
                onSubmitEditing={handleAddDislike}
                returnKeyType="done"
              />
              <TouchableOpacity style={styles.addChipButton} onPress={handleAddDislike}>
                <Text style={styles.addChipButtonText}>Add</Text>
              </TouchableOpacity>
            </View>
            {dislikes.length > 0 && (
              <View style={styles.chipGrid}>
                {dislikes.map(item => (
                  <TouchableOpacity
                    key={item}
                    style={[styles.chip, styles.chipDislike]}
                    onPress={() => handleRemoveDislike(item)}
                  >
                    <Text style={styles.chipTextSelected}>{item} ✕</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {dislikes.length === 0 && (
              <Text style={styles.hint}>Nothing added yet — tap Add or press return</Text>
            )}
          </StepWrapper>
        )}

        {/* ── Step 6: Cooking skill ── */}
        {step === 6 && (
          <StepWrapper
            emoji="🍳"
            title="What's your cooking skill level?"
            subtitle="We'll suggest recipes that match your comfort in the kitchen."
          >
            <View style={styles.optionList}>
              {SKILL_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionCard, cookingSkillLevel === opt.value && styles.optionCardSelected]}
                  onPress={() => setCookingSkillLevel(opt.value)}
                >
                  <Text style={styles.optionEmoji}>{opt.emoji}</Text>
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, cookingSkillLevel === opt.value && styles.optionLabelSelected]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.optionDesc}>{opt.desc}</Text>
                  </View>
                  {cookingSkillLevel === opt.value && (
                    <Text style={styles.optionCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.cookTimeLabel}>
              How long are you happy to cook on a weeknight?
            </Text>
            <View style={styles.numberRow}>
              {COOK_TIME_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.timeButton, avgCookTimeMinutes === opt.value && styles.numberButtonSelected]}
                  onPress={() => setAvgCookTimeMinutes(opt.value)}
                >
                  <Text style={[styles.timeButtonText, avgCookTimeMinutes === opt.value && styles.numberButtonTextSelected]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </StepWrapper>
        )}

        {/* ── Step 7: Meal repeat preference ── */}
        {step === 7 && (
          <StepWrapper
            emoji="🔄"
            title="How do you feel about repeating meals?"
            subtitle="We'll use this when generating your weekly meal plans."
          >
            <View style={styles.optionList}>
              {REPEAT_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.optionCard, mealRepeatPreference === opt.value && styles.optionCardSelected]}
                  onPress={() => setMealRepeatPreference(opt.value)}
                >
                  <Text style={styles.optionEmoji}>{opt.emoji}</Text>
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, mealRepeatPreference === opt.value && styles.optionLabelSelected]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.optionDesc}>{opt.desc}</Text>
                  </View>
                  {mealRepeatPreference === opt.value && (
                    <Text style={styles.optionCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </StepWrapper>
        )}

        {/* ── Step 8: Meal slots ── */}
        {step === 8 && (
          <StepWrapper
            emoji="🍽️"
            title="Which meals do you want planned?"
            subtitle={isGold
              ? "Choose any combination — your plan will include all selected meals each day."
              : "Free plan includes one meal slot per day. Upgrade to Gold to plan all three."
            }
          >
            <View style={styles.optionList}>
              {MEAL_SLOT_OPTIONS.map(opt => {
                const active  = mealSlots.includes(opt.slot);
                const locked  = !isGold && !active && mealSlots.length >= 1;
                return (
                  <TouchableOpacity
                    key={opt.slot}
                    style={[styles.optionCard, active && styles.optionCardSelected, locked && styles.optionCardLocked]}
                    onPress={() => locked ? null : toggleMealSlot(opt.slot)}
                    activeOpacity={locked ? 1 : 0.8}
                  >
                    <Text style={styles.optionEmoji}>{opt.emoji}</Text>
                    <View style={styles.optionText}>
                      <Text style={[styles.optionLabel, active && styles.optionLabelSelected]}>
                        {opt.label}
                      </Text>
                      <Text style={styles.optionDesc}>{opt.desc}</Text>
                    </View>
                    {active
                      ? <Text style={styles.optionCheck}>✓</Text>
                      : locked
                        ? <Text style={styles.optionLock}>⭐</Text>
                        : null
                    }
                  </TouchableOpacity>
                );
              })}
            </View>
            {!isGold && (
              <Text style={styles.hint}>
                ⭐ Upgrade to Gold to plan breakfast, lunch, and dinner
              </Text>
            )}
          </StepWrapper>
        )}

      </ScrollView>

      {/* Navigation buttons */}
      <View style={styles.navRow}>
        {isFocused ? (
          // Focused edit: just Cancel + Save
          <>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
              disabled={isSaving}
            >
              <Text style={styles.backButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextButton, isSaving && styles.nextButtonDisabled]}
              onPress={handleSave}
              disabled={isSaving}
            >
              {isSaving
                ? <ActivityIndicator color={colors.textLight} size="small" />
                : <Text style={styles.nextButtonText}>Save</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <>
            {step > 1 ? (
              <TouchableOpacity style={styles.backButton} onPress={handleBack}>
                <Text style={styles.backButtonText}>← Back</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flex: 1 }} />
            )}

            {step < TOTAL_STEPS ? (
              <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
                <Text style={styles.nextButtonText}>
                  {step === 1 ? "Let's go →" : 'Next →'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.nextButton, isSaving && styles.nextButtonDisabled]}
                onPress={handleSave}
                disabled={isSaving}
              >
                {isSaving
                  ? <ActivityIndicator color={colors.textLight} size="small" />
                  : <Text style={styles.nextButtonText}>{isEditing ? 'Save changes' : 'All done! 🎉'}</Text>
                }
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

    </SafeAreaView>
  );
}

// ─── STEP WRAPPER ──────────────────────────────────────────────────────────────

function StepWrapper({ emoji, title, subtitle, children }: {
  emoji: string;
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  const colors = useColors();
  const styles = useMemo(() => createStepStyles(colors), [colors]);
  return (
    <View style={styles.stepWrapper}>
      <Text style={styles.stepEmoji}>{emoji}</Text>
      <Text style={styles.stepTitle}>{title}</Text>
      <Text style={styles.stepSubtitle}>{subtitle}</Text>
      {children}
    </View>
  );
}

// ─── STYLES ────────────────────────────────────────────────────────────────────

function createStepStyles(c: ThemeColors) {
  return StyleSheet.create({
    stepWrapper:  { alignItems: 'center' },
    stepEmoji:    { fontSize: 56, marginBottom: Spacing.md },
    stepTitle:    { ...Typography.h2, color: c.text, textAlign: 'center', marginBottom: Spacing.sm },
    stepSubtitle: { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.xl },
  });
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    progressContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: Spacing.md,
      paddingTop: Spacing.md,
      paddingBottom: Spacing.sm,
      gap: Spacing.sm,
    },
    progressTrack: {
      flex: 1,
      height: 6,
      backgroundColor: c.border,
      borderRadius: Radius.full,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: c.primary,
      borderRadius: Radius.full,
    },
    progressLabel: {
      ...Typography.caption,
      color: c.textSecondary,
      width: 40,
      textAlign: 'right',
    },
    scroll: {
      flex: 1,
    },
    content: {
      padding: Spacing.lg,
      paddingBottom: Spacing.xl,
    },
    welcomeFeatures: {
      alignSelf: 'stretch',
      gap: Spacing.sm,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.md,
      padding: Spacing.md,
      gap: Spacing.md,
      ...Shadows.sm,
    },
    featureEmoji: {
      fontSize: 24,
    },
    featureText: {
      ...Typography.body,
      color: c.text,
    },
    numberRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.sm,
      justifyContent: 'center',
      marginBottom: Spacing.sm,
    },
    numberButton: {
      width: 52,
      height: 52,
      borderRadius: Radius.full,
      borderWidth: 2,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surface,
    },
    numberButtonSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    numberButtonText: {
      ...Typography.bodyBold,
      color: c.text,
    },
    numberButtonTextSelected: {
      color: c.textLight,
    },
    hint: {
      ...Typography.small,
      color: c.textSecondary,
      textAlign: 'center',
      marginTop: Spacing.sm,
    },
    chipGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.sm,
      alignSelf: 'stretch',
      justifyContent: 'center',
    },
    chip: {
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.full,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    chipSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    chipDislike: {
      backgroundColor: c.error,
      borderColor: c.error,
    },
    chipText: {
      ...Typography.small,
      color: c.text,
    },
    chipTextSelected: {
      ...Typography.small,
      color: c.textLight,
      fontWeight: '600',
    },
    clearLink: {
      marginTop: Spacing.md,
      alignSelf: 'center',
    },
    clearLinkText: {
      ...Typography.small,
      color: c.textSecondary,
      textDecorationLine: 'underline',
    },
    addRow: {
      flexDirection: 'row',
      gap: Spacing.sm,
      alignSelf: 'stretch',
      marginBottom: Spacing.md,
    },
    dislikeInput: {
      flex: 1,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: Radius.md,
      padding: Spacing.sm,
      ...Typography.body,
      color: c.text,
      backgroundColor: c.surface,
    },
    addChipButton: {
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.md,
      borderRadius: Radius.md,
      justifyContent: 'center',
    },
    addChipButtonText: {
      ...Typography.bodyBold,
      color: c.textLight,
    },
    optionList: {
      alignSelf: 'stretch',
      gap: Spacing.sm,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.lg,
      padding: Spacing.md,
      borderWidth: 2,
      borderColor: c.border,
      gap: Spacing.md,
      ...Shadows.sm,
    },
    optionCardSelected: {
      borderColor: c.primary,
      backgroundColor: c.overlayLight,
    },
    optionCardLocked: {
      opacity: 0.45,
    },
    optionEmoji: {
      fontSize: 28,
    },
    optionText: {
      flex: 1,
    },
    optionLabel: {
      ...Typography.bodyBold,
      color: c.text,
    },
    optionLabelSelected: {
      color: c.primary,
    },
    optionDesc: {
      ...Typography.small,
      color: c.textSecondary,
      marginTop: 2,
    },
    optionCheck: {
      ...Typography.bodyBold,
      color: c.primary,
      fontSize: 18,
    },
    optionLock: {
      fontSize: 16,
    },
    cookTimeLabel: {
      ...Typography.smallBold,
      color: c.text,
      marginTop: Spacing.lg,
      marginBottom: Spacing.sm,
    },
    timeButton: {
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.full,
      borderWidth: 2,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    timeButtonText: {
      ...Typography.small,
      color: c.text,
    },
    navRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: Spacing.md,
      paddingBottom: Spacing.lg,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderTopColor: c.border,
    },
    backButton: {
      flex: 1,
      padding: Spacing.sm,
    },
    backButtonText: {
      ...Typography.body,
      color: c.textSecondary,
    },
    nextButton: {
      flex: 1,
      backgroundColor: c.primary,
      borderRadius: Radius.full,
      padding: Spacing.md,
      alignItems: 'center',
    },
    nextButtonDisabled: {
      opacity: 0.6,
    },
    nextButtonText: {
      ...Typography.bodyBold,
      color: c.textLight,
    },
  });
}
