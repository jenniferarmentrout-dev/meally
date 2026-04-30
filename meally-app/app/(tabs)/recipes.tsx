import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, FlatList,
  TouchableOpacity, ActivityIndicator, Alert,
  Modal, Pressable, TextInput, KeyboardAvoidingView, Platform,
  Linking,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { haptic } from '@/utils/haptics';
import { tagCategories } from '@/utils/categories';
import { RecipeSkeletonList } from '@/components/SkeletonLoader';
import { useToast } from '@/components/Toast';
import { PressableScale, FadeInItem } from '@/components/animations';
import { useRecipesStore } from '@/store/recipesStore';
import { useIsGold } from '@/store/authStore';
import { useShoppingListStore } from '@/store/shoppingListStore';
import { Recipe, RecipeCategory, RecipeIngredient } from '@/types';
import { UNITS, formatAmount, formatIngredient, parseAmountInput } from '@/constants/units';

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

type FilterTab = 'all' | 'favorites' | 'generated' | 'manual' | 'linked';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all',       label: 'All'       },
  { key: 'favorites', label: '⭐ Saved'  },
  { key: 'generated', label: '✨ AI'     },
  { key: 'manual',    label: '✏️ Manual' },
  { key: 'linked',    label: '🔗 Linked' },
];

const CATEGORY_TABS: { key: RecipeCategory; label: string }[] = [
  { key: 'appetizer',  label: '🥨 Appetizer'  },
  { key: 'side',       label: '🥗 Side'       },
  { key: 'soup',       label: '🥣 Soup'       },
  { key: 'salad',      label: '🥙 Salad'      },
  { key: 'poultry',    label: '🍗 Poultry'    },
  { key: 'beef',       label: '🥩 Beef'       },
  { key: 'pork',       label: '🐷 Pork'       },
  { key: 'seafood',    label: '🐟 Seafood'    },
  { key: 'pasta',      label: '🍝 Pasta'      },
  { key: 'eggs',       label: '🥚 Eggs'       },
  { key: 'baking',     label: '🥐 Baking'     },
  { key: 'sandwich',   label: '🥪 Sandwich'   },
  { key: 'vegetarian', label: '🥬 Vegetarian' },
  { key: 'vegan',      label: '🌱 Vegan'      },
  { key: 'dessert',    label: '🍰 Dessert'    },
  { key: 'snack',      label: '🍿 Snack'      },
  { key: 'drinks',     label: '🥂 Drinks'     },
  { key: 'other',      label: '📌 Other'      },
];

const CATEGORY_LABELS: Record<RecipeCategory, string> = Object.fromEntries(
  CATEGORY_TABS.map(({ key, label }) => [key, label])
) as Record<RecipeCategory, string>;

const TYPE_LABELS: Record<string, string> = {
  generated:  '✨ AI',
  manual:     '✏️ Manual',
  bookmarked: '🔖 Saved',
  imported:   '🔗 Imported',
};

// Type accent colors — these stay fixed to the type, not the theme
function typeColors(c: ThemeColors): Record<string, string> {
  return {
    generated:  c.primary,
    manual:     '#7C6AF2',
    bookmarked: c.gold,
    imported:   '#3A9BBF',
  };
}

// ─── LINK / IMPORT FROM URL MODAL ─────────────────────────────────────────────

function AddFromUrlModal({
  visible,
  isGold,
  onClose,
  onBookmark,
  onImport,
  isSaving,
  isImporting,
}: {
  visible: boolean;
  isGold: boolean;
  onClose: () => void;
  onBookmark: (url: string, name: string) => void;
  onImport: (url: string) => void;
  isSaving: boolean;
  isImporting: boolean;
}) {
  const colors    = useColors();
  const urlStyles = useMemo(() => createUrlStyles(colors), [colors]);

  const [url,  setUrl]  = useState('');
  const [name, setName] = useState('');

  React.useEffect(() => {
    if (visible) { setUrl(''); setName(''); }
  }, [visible]);

  const busy = isSaving || isImporting;

  const handleBookmark = () => {
    if (!url.trim())  { Alert.alert('Required', 'Please enter a URL.'); return; }
    if (!name.trim()) { Alert.alert('Required', 'Please enter a name for the recipe.'); return; }
    onBookmark(url.trim(), name.trim());
  };

  const handleImport = () => {
    if (!url.trim()) { Alert.alert('Required', 'Please enter a URL.'); return; }
    onImport(url.trim());
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={urlStyles.backdrop} onPress={onClose} />
        <View style={urlStyles.sheet}>
          <View style={urlStyles.handle} />
          <Text style={urlStyles.title}>Link a Recipe</Text>
          <Text style={urlStyles.subtitle}>
            Save a link, or let Claude import the full recipe — works with recipe websites and TikTok
          </Text>

          <TextInput
            style={urlStyles.input}
            placeholder="https://..."
            placeholderTextColor={colors.textSecondary}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            autoFocus
          />

          <TextInput
            style={urlStyles.input}
            placeholder="Recipe name (required to save link)"
            placeholderTextColor={colors.textSecondary}
            value={name}
            onChangeText={setName}
          />

          {isGold && (
            <TouchableOpacity
              style={[urlStyles.importBtn, (busy || !url.trim()) && urlStyles.btnDisabled]}
              onPress={handleImport}
              disabled={busy || !url.trim()}
            >
              {isImporting ? (
                <>
                  <ActivityIndicator color={colors.textLight} size="small" />
                  <Text style={urlStyles.importBtnText}>Importing…</Text>
                </>
              ) : (
                <Text style={urlStyles.importBtnText}>✨  Import full recipe</Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[urlStyles.bookmarkBtn, (busy || !url.trim() || !name.trim()) && urlStyles.btnDisabled]}
            onPress={handleBookmark}
            disabled={busy || !url.trim() || !name.trim()}
          >
            {isSaving ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Text style={urlStyles.bookmarkBtnText}>🔖  Save link only</Text>
            )}
          </TouchableOpacity>

          {!isGold && (
            <Text style={urlStyles.upgradeHint}>
              ✨ Upgrade to Gold to auto-import full recipes from any URL
            </Text>
          )}

          <TouchableOpacity style={urlStyles.cancelBtn} onPress={onClose} disabled={busy}>
            <Text style={urlStyles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── GENERATE MODAL ────────────────────────────────────────────────────────────

function GenerateModal({
  visible,
  initialName,
  onClose,
  onGenerate,
  isGenerating,
}: {
  visible: boolean;
  initialName: string;
  onClose: () => void;
  onGenerate: (name: string) => void;
  isGenerating: boolean;
}) {
  const colors    = useColors();
  const genStyles = useMemo(() => createGenStyles(colors), [colors]);

  const [mealName, setMealName] = useState(initialName);
  React.useEffect(() => { setMealName(initialName); }, [initialName]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={genStyles.backdrop} onPress={onClose} />
        <View style={genStyles.sheet}>
          <View style={genStyles.handle} />
          <Text style={genStyles.title}>Generate Recipe</Text>
          <Text style={genStyles.subtitle}>
            Enter a meal name and Claude will write the full recipe for you
          </Text>

          <TextInput
            style={genStyles.input}
            placeholder="e.g. Lemon Herb Chicken"
            placeholderTextColor={colors.textSecondary}
            value={mealName}
            onChangeText={setMealName}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => mealName.trim() && onGenerate(mealName.trim())}
          />

          <TouchableOpacity
            style={[genStyles.generateBtn, (!mealName.trim() || isGenerating) && genStyles.generateBtnDisabled]}
            onPress={() => onGenerate(mealName.trim())}
            disabled={!mealName.trim() || isGenerating}
          >
            {isGenerating ? (
              <ActivityIndicator color={colors.textLight} size="small" />
            ) : (
              <Text style={genStyles.generateBtnText}>✨  Generate Recipe</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={genStyles.cancelBtn} onPress={onClose} disabled={isGenerating}>
            <Text style={genStyles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── UNIT PICKER MODAL ─────────────────────────────────────────────────────────

function UnitPickerModal({
  visible, currentUnit, onClose, onPick,
}: {
  visible:     boolean;
  currentUnit: string | null;
  onClose:     () => void;
  onPick:      (unit: string | null) => void;
}) {
  const colors = useColors();
  const styles = useMemo(() => createUnitPickerStyles(colors), [colors]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>Unit</Text>

        <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled">
          <TouchableOpacity
            style={[styles.chip, !currentUnit && styles.chipActive]}
            onPress={() => { onPick(null); onClose(); }}
          >
            <Text style={[styles.chipText, !currentUnit && styles.chipTextActive]}>(none)</Text>
          </TouchableOpacity>
          {UNITS.map((u) => (
            <TouchableOpacity
              key={u}
              style={[styles.chip, currentUnit === u && styles.chipActive]}
              onPress={() => { onPick(u); onClose(); }}
            >
              <Text style={[styles.chipText, currentUnit === u && styles.chipTextActive]}>{u}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ─── ADD RECIPE MODAL ──────────────────────────────────────────────────────────

function AddRecipeModal({
  visible,
  onClose,
  onSave,
  isSaving,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string; category: RecipeCategory | null; prepTime: string; cookTime: string;
    servings: string; ingredients: RecipeIngredient[]; steps: string[]; notes: string;
  }) => void;
  isSaving: boolean;
}) {
  const colors    = useColors();
  const addStyles = useMemo(() => createAddStyles(colors), [colors]);
  const insets    = useSafeAreaInsets();

  // Local row state — keeps the user's amount text exactly as typed (so "1/2"
  // doesn't get converted to "0.5" while they're still editing).
  type IngRow = { amountText: string; unit: string | null; name: string };
  const blankRow = (): IngRow => ({ amountText: '', unit: null, name: '' });

  const [name,        setName]        = useState('');
  const [category,    setCategory]    = useState<RecipeCategory | null>(null);
  const [prepTime,    setPrepTime]    = useState('');
  const [cookTime,    setCookTime]    = useState('');
  const [servings,    setServings]    = useState('');
  const [ingredients, setIngredients] = useState<IngRow[]>([blankRow()]);
  const [steps,       setSteps]       = useState<string[]>(['']);
  const [notes,       setNotes]       = useState('');

  // Which ingredient row is currently editing its unit (-1 = none open)
  const [unitPickerIdx, setUnitPickerIdx] = useState<number>(-1);

  const reset = () => {
    setName(''); setCategory(null); setPrepTime(''); setCookTime(''); setServings('');
    setIngredients([blankRow()]); setSteps(['']); setNotes('');
  };

  // Reset the form whenever the modal is opened, so a successful save (which
  // closes the modal externally) leaves a clean slate for the next entry, but
  // a failed save keeps the user's input visible while the modal is open.
  React.useEffect(() => {
    if (visible) reset();
  }, [visible]);

  const handleClose = () => { onClose(); };

  const handleSave = () => {
    if (!name.trim()) { Alert.alert('Required', 'Please enter a recipe name.'); return; }

    const cleanIngredients: RecipeIngredient[] = ingredients
      .map((row) => ({
        amount: parseAmountInput(row.amountText),
        unit:   row.unit,
        name:   row.name.trim(),
      }))
      .filter((ing) => ing.name || ing.amount !== null);

    const cleanSteps = steps.filter((s) => s.trim());

    if (!cleanIngredients.length) { Alert.alert('Required', 'Add at least one ingredient.'); return; }
    if (!cleanSteps.length)       { Alert.alert('Required', 'Add at least one step.'); return; }

    onSave({
      name:        name.trim(),
      category,
      prepTime,
      cookTime,
      servings,
      ingredients: cleanIngredients,
      steps:       cleanSteps,
      notes,
    });
  };

  const updateIngredient = (idx: number, patch: Partial<IngRow>) =>
    setIngredients(rows => rows.map((r, i) => i === idx ? { ...r, ...patch } : r));
  const addIngredient = () => {
    // Pre-fill the new row's unit with the previous row's unit — small UX win
    // for recipes where multiple ingredients share a unit (e.g. cups of flour, sugar).
    setIngredients(rows => [...rows, { ...blankRow(), unit: rows[rows.length - 1]?.unit ?? null }]);
  };
  const removeIngredient = (idx: number) =>
    setIngredients(rows => rows.length === 1 ? [blankRow()] : rows.filter((_, i) => i !== idx));

  const updateStep = (idx: number, val: string) =>
    setSteps(list => list.map((s, i) => i === idx ? val : s));
  const addStep    = () => setSteps(list => [...list, '']);
  const removeStep = (idx: number) => setSteps(list => list.filter((_, i) => i !== idx));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={addStyles.container}>

          <View style={[addStyles.header, { paddingTop: insets.top + Spacing.md }]}>
            <TouchableOpacity
              onPress={handleClose}
              disabled={isSaving}
              style={addStyles.headerBtn}
              hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
            >
              <Text style={addStyles.headerCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={addStyles.headerTitle}>New Recipe</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={isSaving}
              style={addStyles.headerBtn}
              hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
            >
              {isSaving
                ? <ActivityIndicator size="small" color={colors.primary} />
                : <Text style={addStyles.headerSave}>Save</Text>}
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={addStyles.content} keyboardShouldPersistTaps="handled">

            <Text style={addStyles.label}>Recipe Name *</Text>
            <TextInput
              style={addStyles.input}
              placeholder="e.g. Mum's Lasagne"
              placeholderTextColor={colors.textSecondary}
              value={name}
              onChangeText={setName}
            />

            <Text style={[addStyles.label, { marginTop: Spacing.sm }]}>Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={addStyles.categoryRow}
            >
              {CATEGORY_TABS.map(({ key, label }) => (
                <TouchableOpacity
                  key={key}
                  style={[addStyles.categoryChip, category === key && addStyles.categoryChipActive]}
                  onPress={() => setCategory(category === key ? null : key)}
                >
                  <Text style={[addStyles.categoryChipText, category === key && addStyles.categoryChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={addStyles.metaRow}>
              <View style={addStyles.metaField}>
                <Text style={addStyles.label}>Prep time</Text>
                <TextInput
                  style={addStyles.input}
                  placeholder="15 mins"
                  placeholderTextColor={colors.textSecondary}
                  value={prepTime}
                  onChangeText={setPrepTime}
                />
              </View>
              <View style={addStyles.metaField}>
                <Text style={addStyles.label}>Cook time</Text>
                <TextInput
                  style={addStyles.input}
                  placeholder="30 mins"
                  placeholderTextColor={colors.textSecondary}
                  value={cookTime}
                  onChangeText={setCookTime}
                />
              </View>
              <View style={[addStyles.metaField, { flex: 0.6 }]}>
                <Text style={addStyles.label}>Serves</Text>
                <TextInput
                  style={addStyles.input}
                  placeholder="4"
                  placeholderTextColor={colors.textSecondary}
                  value={servings}
                  onChangeText={setServings}
                  keyboardType="number-pad"
                />
              </View>
            </View>

            <Text style={addStyles.label}>Ingredients *</Text>
            <Text style={addStyles.helperText}>
              Amount and unit are optional — leave blank for things like "salt to taste".
            </Text>
            {ingredients.map((row, i) => (
              <View key={i} style={addStyles.ingredientRow}>
                <TextInput
                  style={addStyles.amountInput}
                  placeholder="Qty"
                  placeholderTextColor={colors.textSecondary}
                  value={row.amountText}
                  onChangeText={(v) => updateIngredient(i, { amountText: v })}
                  keyboardType="decimal-pad"
                />
                <TouchableOpacity
                  style={addStyles.unitPill}
                  onPress={() => setUnitPickerIdx(i)}
                  activeOpacity={0.7}
                >
                  <Text style={[addStyles.unitPillText, !row.unit && addStyles.unitPillTextEmpty]}>
                    {row.unit ?? '—'}
                  </Text>
                </TouchableOpacity>
                <TextInput
                  style={addStyles.ingredientNameInput}
                  placeholder={i === 0 ? 'e.g. olive oil' : `Ingredient ${i + 1}`}
                  placeholderTextColor={colors.textSecondary}
                  value={row.name}
                  onChangeText={(v) => updateIngredient(i, { name: v })}
                />
                {ingredients.length > 1 && (
                  <TouchableOpacity onPress={() => removeIngredient(i)} style={addStyles.removeBtn}>
                    <Text style={addStyles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={addStyles.addRowBtn} onPress={addIngredient}>
              <Text style={addStyles.addRowBtnText}>+ Add ingredient</Text>
            </TouchableOpacity>

            <UnitPickerModal
              visible={unitPickerIdx >= 0}
              currentUnit={unitPickerIdx >= 0 ? ingredients[unitPickerIdx]?.unit ?? null : null}
              onClose={() => setUnitPickerIdx(-1)}
              onPick={(unit) => {
                if (unitPickerIdx >= 0) updateIngredient(unitPickerIdx, { unit });
              }}
            />

            <Text style={[addStyles.label, { marginTop: Spacing.md }]}>Instructions *</Text>
            {steps.map((step, i) => (
              <View key={i} style={addStyles.listRow}>
                <View style={addStyles.stepNum}>
                  <Text style={addStyles.stepNumText}>{i + 1}</Text>
                </View>
                <TextInput
                  style={[addStyles.input, { flex: 1 }]}
                  placeholder={`Step ${i + 1}`}
                  placeholderTextColor={colors.textSecondary}
                  value={step}
                  onChangeText={(v) => updateStep(i, v)}
                  multiline
                />
                {steps.length > 1 && (
                  <TouchableOpacity onPress={() => removeStep(i)} style={addStyles.removeBtn}>
                    <Text style={addStyles.removeBtnText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={addStyles.addRowBtn} onPress={addStep}>
              <Text style={addStyles.addRowBtnText}>+ Add step</Text>
            </TouchableOpacity>

            <Text style={[addStyles.label, { marginTop: Spacing.md }]}>Notes</Text>
            <TextInput
              style={[addStyles.input, addStyles.notesInput]}
              placeholder="Any tips or variations…"
              placeholderTextColor={colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
              multiline
            />

          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── RECIPE DETAIL MODAL ───────────────────────────────────────────────────────

function RecipeDetailModal({
  recipe,
  isGold,
  isCalculatingNutrition,
  isOpeningInstacart,
  onClose,
  onToggleFavorite,
  onRate,
  onDelete,
  onAddToList,
  onCalculateNutrition,
  onOpenInstacart,
}: {
  recipe: Recipe | null;
  isGold: boolean;
  isCalculatingNutrition: boolean;
  isOpeningInstacart: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onRate: (id: string, rating: 'up' | 'down' | null) => void;
  onDelete: (id: string) => void;
  onAddToList: (ingredients: RecipeIngredient[]) => void;
  onCalculateNutrition: (id: string) => void;
  onOpenInstacart: (id: string) => void;
}) {
  const colors       = useColors();
  const detailStyles = useMemo(() => createDetailStyles(colors), [colors]);
  const TYPE_COLORS  = useMemo(() => typeColors(colors), [colors]);
  const insets       = useSafeAreaInsets();

  // Reset the servings override whenever a different recipe is opened
  const [servingsOverride, setServingsOverride] = useState<number | null>(null);
  React.useEffect(() => { setServingsOverride(null); }, [recipe?.recipeId]);

  if (!recipe) return null;

  const baseServings   = recipe.servings ?? null;
  const shownServings  = servingsOverride ?? baseServings ?? 1;
  const scaleFactor    = baseServings && baseServings > 0
    ? shownServings / baseServings
    : 1;
  const canScale       = !!baseServings && (recipe.ingredients ?? []).some(ing => ing.amount !== null);

  // Apply the current scale factor to an ingredient's amount.
  // Rows where amount is null pass through unchanged.
  const scaledIngredient = (ing: RecipeIngredient): RecipeIngredient => ({
    ...ing,
    amount: ing.amount !== null ? ing.amount * scaleFactor : null,
  });

  const handleDelete = () => {
    Alert.alert(
      'Delete Recipe',
      `Remove "${recipe.name}" from your recipes?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => { onDelete(recipe.recipeId); onClose(); },
        },
      ]
    );
  };

  const handleRate = (newRating: 'up' | 'down') => {
    onRate(recipe.recipeId, recipe.rating === newRating ? null : newRating);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={detailStyles.container}>

        <View style={[detailStyles.header, { paddingTop: insets.top + Spacing.sm }]}>
          <TouchableOpacity
            style={detailStyles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={detailStyles.closeBtnText}>✕</Text>
          </TouchableOpacity>
          <View style={detailStyles.headerActions}>
            {recipe.ingredients?.length > 0 && (
              <TouchableOpacity
                style={detailStyles.actionBtn}
                onPress={() => onAddToList(recipe.ingredients.map(scaledIngredient))}
                hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
              >
                <Text style={detailStyles.actionBtnText}>🛒</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={detailStyles.actionBtn}
              onPress={() => onToggleFavorite(recipe.recipeId)}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
            >
              <Text style={detailStyles.actionBtnText}>
                {recipe.isFavorite ? '⭐' : '☆'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={detailStyles.actionBtn}
              onPress={handleDelete}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={detailStyles.actionBtnText}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={detailStyles.scroll} contentContainerStyle={detailStyles.scrollContent}>

          <View style={detailStyles.badgeRow}>
            <View style={[detailStyles.typeBadge, { backgroundColor: TYPE_COLORS[recipe.type] + '20' }]}>
              <Text style={[detailStyles.typeBadgeText, { color: TYPE_COLORS[recipe.type] }]}>
                {TYPE_LABELS[recipe.type]}
              </Text>
            </View>
            {recipe.category && (
              <View style={detailStyles.categoryBadge}>
                <Text style={detailStyles.categoryBadgeText}>
                  {CATEGORY_LABELS[recipe.category]}
                </Text>
              </View>
            )}
            {recipe.complexity && (
              <View style={[
                detailStyles.complexityBadge,
                recipe.complexity === 'easy'     && detailStyles.complexityBadgeEasy,
                recipe.complexity === 'medium'   && detailStyles.complexityBadgeMedium,
                recipe.complexity === 'advanced' && detailStyles.complexityBadgeAdvanced,
              ]}>
                <Text style={[
                  detailStyles.complexityBadgeText,
                  recipe.complexity === 'easy'     && detailStyles.complexityBadgeTextEasy,
                  recipe.complexity === 'medium'   && detailStyles.complexityBadgeTextMedium,
                  recipe.complexity === 'advanced' && detailStyles.complexityBadgeTextAdvanced,
                ]}>
                  {recipe.complexity === 'easy' ? 'Easy' :
                   recipe.complexity === 'medium' ? 'Medium' : 'Advanced'}
                </Text>
              </View>
            )}
          </View>
          <Text style={detailStyles.title}>{recipe.name}</Text>

          {!!recipe.sourceUrl && (
            <TouchableOpacity
              style={detailStyles.sourceLink}
              onPress={() => Linking.openURL(recipe.sourceUrl!)}
            >
              <Text style={detailStyles.sourceLinkText}>🔗  View original recipe</Text>
            </TouchableOpacity>
          )}

          <View style={detailStyles.metaRow}>
            {recipe.prepTime && (
              <View style={detailStyles.metaItem}>
                <Text style={detailStyles.metaEmoji}>⏱️</Text>
                <Text style={detailStyles.metaLabel}>Prep</Text>
                <Text style={detailStyles.metaValue}>{recipe.prepTime}</Text>
              </View>
            )}
            {recipe.cookTime && (
              <View style={detailStyles.metaItem}>
                <Text style={detailStyles.metaEmoji}>🍳</Text>
                <Text style={detailStyles.metaLabel}>Cook</Text>
                <Text style={detailStyles.metaValue}>{recipe.cookTime}</Text>
              </View>
            )}
            {recipe.servings && (
              <View style={detailStyles.metaItem}>
                <Text style={detailStyles.metaEmoji}>🍽️</Text>
                <Text style={detailStyles.metaLabel}>Serves</Text>
                <Text style={detailStyles.metaValue}>{recipe.servings}</Text>
              </View>
            )}
          </View>

          {recipe.ingredients?.length > 0 && (
            <View style={detailStyles.section}>
              <View style={detailStyles.ingredientHeader}>
                <Text style={detailStyles.sectionTitle}>Ingredients</Text>
                {canScale && (
                  <View style={detailStyles.stepper}>
                    <TouchableOpacity
                      style={[detailStyles.stepperBtn, shownServings <= 1 && detailStyles.stepperBtnDisabled]}
                      onPress={() => {
                        if (shownServings <= 1) return;
                        haptic.light();
                        setServingsOverride(Math.max(1, shownServings - 1));
                      }}
                      disabled={shownServings <= 1}
                    >
                      <Text style={detailStyles.stepperBtnText}>−</Text>
                    </TouchableOpacity>
                    <View style={detailStyles.stepperValue}>
                      <Text style={detailStyles.stepperValueText}>{shownServings}</Text>
                      <Text style={detailStyles.stepperValueLabel}>
                        {shownServings === 1 ? 'serving' : 'servings'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={detailStyles.stepperBtn}
                      onPress={() => { haptic.light(); setServingsOverride(shownServings + 1); }}
                    >
                      <Text style={detailStyles.stepperBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              {recipe.ingredients.map((ing, i) => (
                <View key={i} style={detailStyles.ingredientRow}>
                  <View style={detailStyles.bullet} />
                  <Text style={detailStyles.ingredientText}>
                    {formatIngredient(scaledIngredient(ing))}
                  </Text>
                </View>
              ))}
              {canScale && shownServings !== baseServings && (
                <Text style={detailStyles.scaleNote}>
                  Scaled from {baseServings} → {shownServings} serving{shownServings === 1 ? '' : 's'}
                </Text>
              )}

              {/* Buy these ingredients on Instacart — free, US users only */}
              <TouchableOpacity
                style={[detailStyles.instacartButton, isOpeningInstacart && detailStyles.instacartButtonDisabled]}
                onPress={() => onOpenInstacart(recipe.recipeId)}
                disabled={isOpeningInstacart}
                activeOpacity={0.85}
              >
                {isOpeningInstacart ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={detailStyles.instacartButtonText}>Opening Instacart…</Text>
                  </>
                ) : (
                  <>
                    <Text style={detailStyles.instacartButtonEmoji}>🛒</Text>
                    <Text style={detailStyles.instacartButtonText}>Buy on Instacart</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Nutrition section — shown if recipe has it, or as a "Calculate"
              button (Gold) for recipes without it. */}
          {recipe.ingredients?.length > 0 && (
            <View style={detailStyles.section}>
              <Text style={detailStyles.sectionTitle}>Nutrition</Text>
              {recipe.nutrition ? (
                <NutritionPanel
                  nutrition={recipe.nutrition}
                  servings={baseServings ?? 1}
                  styles={detailStyles}
                />
              ) : isGold ? (
                <TouchableOpacity
                  style={[
                    detailStyles.calcNutritionBtn,
                    isCalculatingNutrition && detailStyles.calcNutritionBtnDisabled,
                  ]}
                  onPress={() => onCalculateNutrition(recipe.recipeId)}
                  disabled={isCalculatingNutrition}
                  activeOpacity={0.85}
                >
                  {isCalculatingNutrition ? (
                    <>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={detailStyles.calcNutritionBtnText}>Estimating…</Text>
                    </>
                  ) : (
                    <Text style={detailStyles.calcNutritionBtnText}>
                      ✨  Estimate nutrition with AI
                    </Text>
                  )}
                </TouchableOpacity>
              ) : (
                <Text style={detailStyles.nutritionGateText}>
                  ⭐ Upgrade to Gold to estimate nutrition for any recipe
                </Text>
              )}
            </View>
          )}

          {recipe.steps?.length > 0 && (
            <View style={detailStyles.section}>
              <Text style={detailStyles.sectionTitle}>Instructions</Text>
              {recipe.steps.map((step, i) => (
                <View key={i} style={detailStyles.stepRow}>
                  <View style={detailStyles.stepNumber}>
                    <Text style={detailStyles.stepNumberText}>{i + 1}</Text>
                  </View>
                  <Text style={detailStyles.stepText}>{step}</Text>
                </View>
              ))}
            </View>
          )}

          {!!recipe.notes && (
            <View style={detailStyles.section}>
              <Text style={detailStyles.sectionTitle}>Notes</Text>
              <Text style={detailStyles.notesText}>{recipe.notes}</Text>
            </View>
          )}

          {recipe.tags?.length > 0 && (
            <View style={detailStyles.tagsRow}>
              {recipe.tags.map((tag) => (
                <View key={tag} style={detailStyles.tag}>
                  <Text style={detailStyles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )}

        </ScrollView>

        <View style={detailStyles.ratingBar}>
          <Text style={detailStyles.ratingLabel}>How was it?</Text>
          <TouchableOpacity
            style={[detailStyles.ratingBtn, recipe.rating === 'up' && detailStyles.ratingBtnActive]}
            onPress={() => handleRate('up')}
          >
            <Text style={detailStyles.ratingBtnText}>👍</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[detailStyles.ratingBtn, recipe.rating === 'down' && detailStyles.ratingBtnActive]}
            onPress={() => handleRate('down')}
          >
            <Text style={detailStyles.ratingBtnText}>👎</Text>
          </TouchableOpacity>
        </View>

      </View>
    </Modal>
  );
}

// ─── NUTRITION PANEL ───────────────────────────────────────────────────────────

function NutritionPanel({
  nutrition, servings, styles,
}: {
  nutrition: NonNullable<Recipe['nutrition']>;
  servings:  number;
  styles:    ReturnType<typeof createDetailStyles>;
}) {
  const safeServings = servings > 0 ? servings : 1;
  const perServing = (n: number) => Math.round(n / safeServings);

  const items: { label: string; value: string }[] = [
    { label: 'Calories', value: `${perServing(nutrition.calories)}`              },
    { label: 'Protein',  value: `${perServing(nutrition.protein_g)} g`           },
    { label: 'Carbs',    value: `${perServing(nutrition.carbs_g)} g`             },
    { label: 'Fat',      value: `${perServing(nutrition.fat_g)} g`               },
    { label: 'Fiber',    value: `${perServing(nutrition.fiber_g)} g`             },
    { label: 'Sugar',    value: `${perServing(nutrition.sugar_g)} g`             },
    { label: 'Sodium',   value: `${perServing(nutrition.sodium_mg)} mg`          },
  ];

  return (
    <View>
      <Text style={styles.nutritionPerServingLabel}>
        Per serving (recipe makes {safeServings})
      </Text>
      <View style={styles.nutritionGrid}>
        {items.map((it) => (
          <View key={it.label} style={styles.nutritionCell}>
            <Text style={styles.nutritionValue}>{it.value}</Text>
            <Text style={styles.nutritionLabel}>{it.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.nutritionDisclaimer}>
        Estimated by AI — accuracy may vary ~15%. Not for medical use.
      </Text>
    </View>
  );
}

// ─── RECIPE CARD ───────────────────────────────────────────────────────────────

function RecipeCard({
  recipe,
  onPress,
  onToggleFavorite,
}: {
  recipe: Recipe;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  const colors     = useColors();
  const cardStyles = useMemo(() => createCardStyles(colors), [colors]);
  const TYPE_COLORS = useMemo(() => typeColors(colors), [colors]);

  return (
    <PressableScale onPress={onPress} style={cardStyles.card}>
      <View style={cardStyles.row}>
        <View style={cardStyles.info}>
          <View style={cardStyles.topRow}>
            <View style={[cardStyles.typePill, { backgroundColor: TYPE_COLORS[recipe.type] + '18' }]}>
              <Text style={[cardStyles.typePillText, { color: TYPE_COLORS[recipe.type] }]}>
                {TYPE_LABELS[recipe.type]}
              </Text>
            </View>
            {recipe.rating === 'up' && <Text style={cardStyles.ratingIcon}>👍</Text>}
            {recipe.rating === 'down' && <Text style={cardStyles.ratingIcon}>👎</Text>}
          </View>
          <Text style={cardStyles.name} numberOfLines={2}>{recipe.name}</Text>
          <View style={cardStyles.metaRow}>
            {recipe.category && (
              <Text style={cardStyles.meta}>{CATEGORY_LABELS[recipe.category]}</Text>
            )}
            {recipe.cookTime && (
              <Text style={cardStyles.meta}>🍳 {recipe.cookTime}</Text>
            )}
          </View>
        </View>
        <TouchableOpacity
          style={cardStyles.favBtn}
          onPress={onToggleFavorite}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={cardStyles.favIcon}>{recipe.isFavorite ? '⭐' : '☆'}</Text>
        </TouchableOpacity>
      </View>
    </PressableScale>
  );
}

// ─── MAIN SCREEN ───────────────────────────────────────────────────────────────

export default function RecipesScreen() {
  const params = useLocalSearchParams<{ generate?: string }>();

  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isGold = useIsGold();
  const toast  = useToast();

  const { recipes, isLoading, isGenerating, fetchRecipes, generateRecipe, calculateNutrition, toggleFavorite, rateRecipe, deleteRecipe } =
    useRecipesStore();

  const addIngredients = useShoppingListStore((s) => s.addIngredients);

  const [refreshing,             setRefreshing]             = useState(false);
  const [isCalculatingNutrition, setIsCalculatingNutrition] = useState(false);
  const [isOpeningInstacart,     setIsOpeningInstacart]     = useState(false);
  const [activeFilter,    setActiveFilter]    = useState<FilterTab>('all');
  const [activeCategory,  setActiveCategory]  = useState<RecipeCategory | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [showGenModal,   setShowGenModal]   = useState(false);
  const [showAddModal,   setShowAddModal]   = useState(false);
  const [showLinkModal,  setShowLinkModal]  = useState(false);
  const [isSaving,       setIsSaving]       = useState(false);
  const [isImporting,    setIsImporting]    = useState(false);
  const [genInitialName, setGenInitialName] = useState('');

  useFocusEffect(
    useCallback(() => {
      fetchRecipes();

      if (params.generate) {
        if (isGold) {
          setGenInitialName(params.generate);
          setShowGenModal(true);
        } else {
          showUpgradeAlert();
        }
      }
    }, [params.generate, isGold])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await fetchRecipes(); } finally { setRefreshing(false); }
  }, [fetchRecipes]);

  const showUpgradeAlert = () => {
    Alert.alert(
      'Meally Gold ⭐',
      'Recipe generation is a Gold feature. Upgrade to get full AI-written recipes for any meal.',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Upgrade', onPress: () => {} },
      ]
    );
  };

  const handleOpenGenerate = () => {
    if (!isGold) { showUpgradeAlert(); return; }
    setGenInitialName('');
    setShowGenModal(true);
  };

  const handleFabPress = () => {
    Alert.alert(
      'Add Recipe',
      undefined,
      [
        { text: `✨ Generate with AI${isGold ? '' : ' ⭐'}`, onPress: handleOpenGenerate },
        { text: '🔗 Link a recipe',                          onPress: () => setShowLinkModal(true) },
        { text: '✏️ Add manually',                           onPress: () => setShowAddModal(true) },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleBookmarkUrl = async (url: string, name: string) => {
    setIsSaving(true);
    try {
      const { recipesApi } = await import('@/services/api');
      const { data: recipe, error } = await recipesApi.create({
        type: 'bookmarked', name, sourceUrl: url,
      });
      if (error || !recipe) throw new Error(error || 'Failed to save link');
      useRecipesStore.getState().fetchRecipes();
      setShowLinkModal(false);
      setSelectedRecipe(recipe);
    } catch (err: any) {
      toast.show(err.message || 'Could not save the link. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportUrl = async (url: string) => {
    setIsImporting(true);
    try {
      const { recipesApi } = await import('@/services/api');
      const { data: recipe, error } = await recipesApi.create({
        type: 'imported', sourceUrl: url,
      });
      if (error || !recipe) throw new Error(error || 'Failed to import recipe');
      useRecipesStore.getState().fetchRecipes();
      setShowLinkModal(false);
      setSelectedRecipe(recipe);
      toast.show('Recipe imported', 'success');
    } catch (err: any) {
      toast.show(err.message || 'Could not import the recipe. Make sure the URL is a public recipe page.', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  const handleSaveManual = async (data: {
    name: string; category: RecipeCategory | null; prepTime: string; cookTime: string;
    servings: string; ingredients: RecipeIngredient[]; steps: string[]; notes: string;
  }) => {
    setIsSaving(true);
    try {
      const { recipesApi } = await import('@/services/api');
      const { data: recipe, error } = await recipesApi.create({
        type:        'manual',
        name:        data.name,
        category:    data.category ?? undefined,
        prepTime:    data.prepTime || undefined,
        cookTime:    data.cookTime || undefined,
        servings:    data.servings ? parseInt(data.servings, 10) : undefined,
        ingredients: data.ingredients,
        steps:       data.steps,
        notes:       data.notes || undefined,
      });
      if (error || !recipe) throw new Error(error || 'Failed to save recipe');
      useRecipesStore.getState().fetchRecipes();
      setShowAddModal(false);
      setSelectedRecipe(recipe);
      toast.show('Recipe saved', 'success');
    } catch (err: any) {
      toast.show(err.message || 'Could not save recipe. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = recipes.filter((r) => {
    if (activeFilter === 'favorites' && !r.isFavorite) return false;
    if (activeFilter === 'generated' && r.type !== 'generated') return false;
    if (activeFilter === 'manual'    && r.type !== 'manual') return false;
    if (activeFilter === 'linked'    && r.type !== 'bookmarked' && r.type !== 'imported') return false;
    if (activeCategory) {
      // Primary: category field matches exactly
      const categoryMatch = r.category === activeCategory;
      // Fallback: any tag on the recipe maps to the selected category
      const tagMatch = !categoryMatch && tagCategories(r.tags ?? []).has(activeCategory);
      if (!categoryMatch && !tagMatch) return false;
    }
    return true;
  });

  const handleGenerate = async (name: string) => {
    haptic.medium();
    try {
      const recipe = await generateRecipe(name);
      haptic.success();
      setShowGenModal(false);
      setSelectedRecipe(recipe);
      toast.show('Recipe generated', 'success');
    } catch {
      haptic.error();
      toast.show('Could not generate the recipe. Please try again.', 'error');
    }
  };

  const handleDelete = async (recipeId: string) => {
    haptic.warning();
    try {
      await deleteRecipe(recipeId);
      toast.show('Recipe deleted', 'info');
    } catch {
      toast.show('Could not delete the recipe. Please try again.', 'error');
    }
  };

  const renderEmpty = () => {
    if (isLoading) return null;
    const messages: Record<FilterTab, { emoji: string; title: string; subtitle: string }> = {
      all:        { emoji: '📖', title: 'No recipes yet',       subtitle: 'Generate your first recipe by tapping the button below.' },
      favorites:  { emoji: '⭐', title: 'No saved recipes',     subtitle: 'Star a recipe to save it here.' },
      generated:  { emoji: '✨', title: 'No AI recipes yet',    subtitle: 'Tap the button below to generate a recipe from a meal name.' },
      manual:     { emoji: '✏️', title: 'No manual recipes',    subtitle: 'Add your own recipes to keep them all in one place.' },
      linked:     { emoji: '🔗', title: 'No linked recipes',    subtitle: 'Tap the button below and paste a recipe URL to save or import it.' },
    };
    const { emoji, title, subtitle } = messages[activeFilter];
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyEmoji}>{emoji}</Text>
        <Text style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.emptySubtitle}>{subtitle}</Text>
      </View>
    );
  };

  return (
    <>
      <View style={styles.container}>

        {/* Filter tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterBar}
          contentContainerStyle={styles.filterBarContent}
        >
          {FILTER_TABS.map(({ key, label }) => (
            <TouchableOpacity
              key={key}
              style={[styles.filterTab, activeFilter === key && styles.filterTabActive]}
              onPress={() => setActiveFilter(key)}
            >
              <Text style={[styles.filterTabText, activeFilter === key && styles.filterTabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Category filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryBar}
          contentContainerStyle={styles.categoryBarContent}
        >
          <TouchableOpacity
            style={[styles.categoryChip, !activeCategory && styles.categoryChipActive]}
            onPress={() => setActiveCategory(null)}
          >
            <Text style={[styles.categoryChipText, !activeCategory && styles.categoryChipTextActive]}>
              All categories
            </Text>
          </TouchableOpacity>
          {CATEGORY_TABS.map(({ key, label }) => (
            <TouchableOpacity
              key={key}
              style={[styles.categoryChip, activeCategory === key && styles.categoryChipActive]}
              onPress={() => setActiveCategory(activeCategory === key ? null : key)}
            >
              <Text style={[styles.categoryChipText, activeCategory === key && styles.categoryChipTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {isLoading && !refreshing ? (
          <RecipeSkeletonList />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(r) => r.recipeId}
            renderItem={({ item, index }) => (
              <FadeInItem index={index}>
                <RecipeCard
                  recipe={item}
                  onPress={() => setSelectedRecipe(item)}
                  onToggleFavorite={() => toggleFavorite(item.recipeId)}
                />
              </FadeInItem>
            )}
            contentContainerStyle={[
              styles.listContent,
              filtered.length === 0 && styles.listContentEmpty,
            ]}
            ListEmptyComponent={renderEmpty}
            ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        )}

      </View>

      {/* FAB */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fab, isGenerating && styles.fabDisabled]}
          onPress={handleFabPress}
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
              <Text style={styles.fabIcon}>＋</Text>
              <Text style={styles.fabText}>Add Recipe</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <GenerateModal
        visible={showGenModal}
        initialName={genInitialName}
        onClose={() => setShowGenModal(false)}
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
      />

      <RecipeDetailModal
        recipe={selectedRecipe}
        isGold={isGold}
        isCalculatingNutrition={isCalculatingNutrition}
        isOpeningInstacart={isOpeningInstacart}
        onClose={() => setSelectedRecipe(null)}
        onToggleFavorite={(id) => {
          haptic.light();
          toggleFavorite(id);
          setSelectedRecipe((r) => r ? { ...r, isFavorite: !r.isFavorite } : null);
        }}
        onRate={(id, rating) => {
          haptic.light();
          rateRecipe(id, rating);
          setSelectedRecipe((r) => r ? { ...r, rating } : null);
        }}
        onDelete={handleDelete}
        onAddToList={async (ingredients) => {
          haptic.medium();
          try {
            const count = await addIngredients(ingredients);
            haptic.success();
            toast.show(`${count} ingredient${count !== 1 ? 's' : ''} added to shopping list`, 'success');
          } catch {
            haptic.error();
            toast.show('Could not add ingredients. Please try again.', 'error');
          }
        }}
        onCalculateNutrition={async (id) => {
          haptic.medium();
          setIsCalculatingNutrition(true);
          try {
            const updated = await calculateNutrition(id);
            haptic.success();
            setSelectedRecipe(updated);
            toast.show('Nutrition estimated', 'success');
          } catch (err: any) {
            haptic.error();
            toast.show(err?.message || 'Could not estimate nutrition. Please try again.', 'error');
          } finally {
            setIsCalculatingNutrition(false);
          }
        }}
        onOpenInstacart={async (id) => {
          haptic.medium();
          setIsOpeningInstacart(true);
          try {
            const { recipesApi } = await import('@/services/api');
            const { data, error } = await recipesApi.instacartLink(id);
            if (error || !data?.url) throw new Error(error || 'Could not create Instacart link');
            const opened = await Linking.openURL(data.url).then(() => true).catch(() => false);
            if (!opened) throw new Error('Could not open Instacart');
          } catch (err: any) {
            haptic.error();
            toast.show(err?.message || 'Could not open Instacart. Please try again.', 'error');
          } finally {
            setIsOpeningInstacart(false);
          }
        }}
      />

      <AddRecipeModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSave={handleSaveManual}
        isSaving={isSaving}
      />

      <AddFromUrlModal
        visible={showLinkModal}
        isGold={isGold}
        onClose={() => setShowLinkModal(false)}
        onBookmark={handleBookmarkUrl}
        onImport={handleImportUrl}
        isSaving={isSaving}
        isImporting={isImporting}
      />
    </>
  );
}

// ─── STYLE FACTORIES ───────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    centred: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },

    filterBar: {
      flexGrow: 0,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    filterBarContent: {
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      gap: Spacing.sm,
    },
    filterTab: {
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
      backgroundColor: c.background,
      borderWidth: 1,
      borderColor: c.border,
    },
    filterTabActive: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    filterTabText: {
      ...Typography.small,
      color: c.text,
    },
    filterTabTextActive: {
      color: c.textLight,
    },

    categoryBar: {
      flexGrow: 0,
      backgroundColor: c.background,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    categoryBarContent: {
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      gap: Spacing.xs,
    },
    categoryChip: {
      paddingHorizontal: Spacing.sm,
      paddingVertical: 4,
      borderRadius: Radius.full,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    categoryChipActive: {
      backgroundColor: c.text,
      borderColor: c.text,
    },
    categoryChipText: {
      ...Typography.caption,
      color: c.textSecondary,
    },
    categoryChipTextActive: {
      color: c.textLight,
    },

    listContent: {
      padding: Spacing.md,
      paddingBottom: 100,
    },
    listContentEmpty: { flexGrow: 1 },

    emptyState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: Spacing.xxl,
      gap: Spacing.sm,
    },
    emptyEmoji:    { fontSize: 48 },
    emptyTitle:    { ...Typography.h3, color: c.text },
    emptySubtitle: {
      ...Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      maxWidth: 280,
      lineHeight: 22,
    },

    fabContainer: {
      position: 'absolute',
      bottom: Spacing.xl,
      left: Spacing.md,
      right: Spacing.md,
      alignItems: 'center',
    },
    fab: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.xl,
      paddingVertical: Spacing.md,
      borderRadius: Radius.full,
      gap: Spacing.sm,
      ...Shadows.lg,
    },
    fabDisabled: { opacity: 0.7 },
    fabIcon:     { fontSize: 18 },
    fabText:     { ...Typography.bodyBold, color: c.textLight },
  });
}

function createCardStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      borderRadius: Radius.lg,
      padding: Spacing.md,
      ...Shadows.sm,
    },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
    info: { flex: 1, gap: Spacing.xs },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    typePill: {
      alignSelf: 'flex-start',
      paddingHorizontal: Spacing.sm,
      paddingVertical: 2,
      borderRadius: Radius.full,
    },
    typePillText: { ...Typography.caption },
    ratingIcon:   { fontSize: 14 },
    name:         { ...Typography.bodyBold, color: c.text, lineHeight: 22 },
    metaRow:      { flexDirection: 'row', gap: Spacing.md },
    meta:         { ...Typography.caption, color: c.textSecondary },
    favBtn:       { paddingTop: 2 },
    favIcon:      { fontSize: 20 },
  });
}

function createGenStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: c.overlay },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: Radius.xl,
      borderTopRightRadius: Radius.xl,
      padding: Spacing.lg,
      paddingBottom: Spacing.xxl,
      gap: Spacing.sm,
    },
    handle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border, alignSelf: 'center', marginBottom: Spacing.sm,
    },
    title:    { ...Typography.h2, color: c.text, textAlign: 'center' },
    subtitle: { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.xs },
    input: {
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      padding: Spacing.md, ...Typography.body, color: c.text, backgroundColor: c.background,
    },
    generateBtn: {
      backgroundColor: c.primary, borderRadius: Radius.full,
      paddingVertical: Spacing.md, alignItems: 'center',
      marginTop: Spacing.xs, minHeight: 52, justifyContent: 'center',
    },
    generateBtnDisabled: { opacity: 0.5 },
    generateBtnText:     { ...Typography.bodyBold, color: c.textLight },
    cancelBtn:           { alignItems: 'center', paddingVertical: Spacing.sm },
    cancelBtnText:       { ...Typography.body, color: c.textSecondary },
  });
}

function createDetailStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingHorizontal: Spacing.md, paddingBottom: Spacing.md,
      backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border,
    },
    closeBtn: {
      width: 44, height: 44, borderRadius: 22,
      backgroundColor: c.background, justifyContent: 'center', alignItems: 'center',
    },
    closeBtnText: { ...Typography.body, color: c.textSecondary, fontSize: 18 },
    headerActions: { flexDirection: 'row', gap: Spacing.sm },
    actionBtn: {
      width: 44, height: 44, borderRadius: 22,
      backgroundColor: c.background, justifyContent: 'center', alignItems: 'center',
    },
    actionBtnText: { fontSize: 18 },
    scroll:        { flex: 1 },
    scrollContent: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
    badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginBottom: Spacing.xs },
    typeBadge: {
      alignSelf: 'flex-start', paddingHorizontal: Spacing.sm,
      paddingVertical: 3, borderRadius: Radius.full,
    },
    typeBadgeText:  { ...Typography.caption },
    categoryBadge: {
      alignSelf: 'flex-start', paddingHorizontal: Spacing.sm, paddingVertical: 3,
      borderRadius: Radius.full, backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border,
    },
    categoryBadgeText: { ...Typography.caption, color: c.textSecondary },
    complexityBadge: {
      alignSelf: 'flex-start', paddingHorizontal: Spacing.sm, paddingVertical: 3,
      borderRadius: Radius.full, borderWidth: 1,
    },
    complexityBadgeEasy:     { backgroundColor: c.success + '18', borderColor: c.success },
    complexityBadgeMedium:   { backgroundColor: c.gold    + '18', borderColor: c.gold    },
    complexityBadgeAdvanced: { backgroundColor: c.error   + '18', borderColor: c.error   },
    complexityBadgeText:         { ...Typography.caption, fontWeight: '600' },
    complexityBadgeTextEasy:     { color: c.success },
    complexityBadgeTextMedium:   { color: c.gold    },
    complexityBadgeTextAdvanced: { color: c.error   },
    title: { ...Typography.h1, color: c.text, marginBottom: Spacing.md, lineHeight: 34 },
    metaRow: {
      flexDirection: 'row', gap: Spacing.lg, marginBottom: Spacing.lg,
      backgroundColor: c.surface, borderRadius: Radius.lg, padding: Spacing.md, ...Shadows.sm,
    },
    metaItem:   { flex: 1, alignItems: 'center', gap: 2 },
    metaEmoji:  { fontSize: 20 },
    metaLabel:  { ...Typography.caption, color: c.textSecondary },
    metaValue:  { ...Typography.smallBold, color: c.text },
    section:    { marginBottom: Spacing.lg },
    sectionTitle: { ...Typography.h3, color: c.text, marginBottom: Spacing.sm },
    ingredientHeader: {
      flexDirection: 'row',
      alignItems:    'center',
      justifyContent:'space-between',
      marginBottom:  Spacing.sm,
    },
    stepper: {
      flexDirection: 'row',
      alignItems:    'center',
      gap:           Spacing.xs,
      backgroundColor: c.surface,
      borderRadius: Radius.full,
      borderWidth: 1, borderColor: c.border,
      paddingHorizontal: 4,
    },
    stepperBtn: {
      width: 28, height: 28, borderRadius: 14,
      alignItems: 'center', justifyContent: 'center',
      backgroundColor: c.background,
    },
    stepperBtnDisabled: { opacity: 0.4 },
    stepperBtnText: { ...Typography.bodyBold, color: c.text, lineHeight: 22 },
    stepperValue: {
      minWidth: 56, alignItems: 'center', paddingVertical: 2,
    },
    stepperValueText:  { ...Typography.bodyBold, color: c.text },
    stepperValueLabel: { ...Typography.caption, color: c.textSecondary },
    scaleNote: {
      ...Typography.caption,
      color: c.textSecondary,
      fontStyle: 'italic',
      marginTop: Spacing.xs,
    },

    // Nutrition
    calcNutritionBtn: {
      flexDirection:    'row',
      alignItems:       'center',
      justifyContent:   'center',
      gap:              Spacing.sm,
      backgroundColor:  c.surface,
      borderRadius:     Radius.full,
      paddingVertical:  Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderWidth:      1.5,
      borderColor:      c.primary,
    },
    calcNutritionBtnDisabled: { opacity: 0.6 },
    calcNutritionBtnText:     { ...Typography.bodyBold, color: c.primary },
    nutritionGateText: {
      ...Typography.body,
      color: c.gold,
      fontStyle: 'italic',
    },
    nutritionPerServingLabel: {
      ...Typography.caption,
      color: c.textSecondary,
      marginBottom: Spacing.sm,
    },
    nutritionGrid: {
      flexDirection: 'row',
      flexWrap:      'wrap',
      gap:           Spacing.sm,
    },
    nutritionCell: {
      backgroundColor:  c.surface,
      borderRadius:     Radius.md,
      paddingVertical:  Spacing.sm,
      paddingHorizontal: Spacing.md,
      minWidth:         84,
      alignItems:       'center',
      ...Shadows.sm,
    },
    nutritionValue: { ...Typography.bodyBold, color: c.text },
    nutritionLabel: { ...Typography.caption, color: c.textSecondary },
    nutritionDisclaimer: {
      ...Typography.caption,
      color: c.textSecondary,
      fontStyle: 'italic',
      marginTop: Spacing.sm,
    },

    // Buy on Instacart button
    instacartButton: {
      flexDirection:    'row',
      alignItems:       'center',
      justifyContent:   'center',
      gap:              Spacing.sm,
      backgroundColor:  '#43B02A',  // Instacart brand green
      paddingVertical:   Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius:     Radius.full,
      marginTop:        Spacing.md,
      ...Shadows.sm,
    },
    instacartButtonDisabled: { opacity: 0.7 },
    instacartButtonEmoji:    { fontSize: 18 },
    instacartButtonText:     { ...Typography.bodyBold, color: '#FFFFFF' },
    ingredientRow: {
      flexDirection: 'row', alignItems: 'flex-start',
      gap: Spacing.sm, marginBottom: Spacing.sm,
    },
    bullet: {
      width: 6, height: 6, borderRadius: 3,
      backgroundColor: c.primary, marginTop: 8,
    },
    ingredientText: { ...Typography.body, color: c.text, flex: 1, lineHeight: 22 },
    stepRow: {
      flexDirection: 'row', alignItems: 'flex-start',
      gap: Spacing.md, marginBottom: Spacing.md,
    },
    stepNumber: {
      width: 28, height: 28, borderRadius: 14,
      backgroundColor: c.primary, justifyContent: 'center', alignItems: 'center',
      flexShrink: 0, marginTop: 1,
    },
    stepNumberText: { ...Typography.caption, color: c.textLight },
    stepText:       { ...Typography.body, color: c.text, flex: 1, lineHeight: 24 },
    notesText:      { ...Typography.body, color: c.textSecondary, lineHeight: 22, fontStyle: 'italic' },
    tagsRow:        { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
    tag: {
      paddingHorizontal: Spacing.sm, paddingVertical: 3,
      backgroundColor: c.background, borderRadius: Radius.full,
      borderWidth: 1, borderColor: c.border,
    },
    tagText:   { ...Typography.caption, color: c.textSecondary },
    ratingBar: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: Spacing.md, padding: Spacing.md,
      backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border,
    },
    ratingLabel:    { ...Typography.body, color: c.textSecondary },
    ratingBtn: {
      width: 48, height: 48, borderRadius: 24,
      backgroundColor: c.background, justifyContent: 'center', alignItems: 'center',
      borderWidth: 1, borderColor: c.border,
    },
    ratingBtnActive: { backgroundColor: c.overlayLight, borderColor: c.primary },
    ratingBtnText:   { fontSize: 22 },
    sourceLink: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
    sourceLinkText: { ...Typography.body, color: c.primary },
  });
}

function createAddStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingHorizontal: Spacing.md, paddingBottom: Spacing.md,
      backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border,
    },
    headerTitle:  { ...Typography.h3, color: c.text },
    headerCancel: { ...Typography.body, color: c.textSecondary },
    headerSave:   { ...Typography.bodyBold, color: c.primary },
    headerBtn: {
      minHeight: 44,
      minWidth:  44,
      justifyContent: 'center',
      alignItems:     'center',
      paddingHorizontal: Spacing.xs,
    },
    content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
    label: {
      ...Typography.smallBold, color: c.textSecondary,
      letterSpacing: 0.5, marginBottom: Spacing.xs, marginTop: Spacing.sm,
    },
    input: {
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      padding: Spacing.sm, ...Typography.body, color: c.text, backgroundColor: c.surface,
    },
    metaRow:   { flexDirection: 'row', gap: Spacing.sm },
    metaField: { flex: 1 },
    listRow: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.xs,
    },
    bullet: {
      width: 6, height: 6, borderRadius: 3,
      backgroundColor: c.primary, flexShrink: 0,
    },
    stepNum: {
      width: 24, height: 24, borderRadius: 12,
      backgroundColor: c.primary, justifyContent: 'center', alignItems: 'center', flexShrink: 0,
    },
    stepNumText: { ...Typography.caption, color: c.textLight },
    removeBtn:   { padding: Spacing.xs },
    removeBtnText: { ...Typography.small, color: c.textSecondary },
    addRowBtn:   { paddingVertical: Spacing.xs, marginTop: 2 },
    addRowBtnText: { ...Typography.small, color: c.primary },
    notesInput:  { minHeight: 80, textAlignVertical: 'top' },
    categoryRow: { gap: Spacing.xs, paddingVertical: Spacing.xs },
    categoryChip: {
      paddingHorizontal: Spacing.sm, paddingVertical: 5, borderRadius: Radius.full,
      backgroundColor: c.background, borderWidth: 1, borderColor: c.border,
    },
    categoryChipActive:     { backgroundColor: c.text, borderColor: c.text },
    categoryChipText:       { ...Typography.small, color: c.textSecondary },
    categoryChipTextActive: { color: c.textLight },

    helperText: {
      ...Typography.caption,
      color: c.textSecondary,
      marginBottom: Spacing.xs,
      fontStyle: 'italic',
    },

    ingredientRow: {
      flexDirection: 'row',
      alignItems:    'center',
      gap:           Spacing.xs,
      marginBottom:  Spacing.xs,
    },
    amountInput: {
      width: 56,
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      paddingHorizontal: Spacing.xs, paddingVertical: Spacing.sm,
      ...Typography.body, color: c.text, backgroundColor: c.surface,
      textAlign: 'center',
    },
    unitPill: {
      minWidth: 64,
      paddingHorizontal: Spacing.sm,
      paddingVertical:   Spacing.sm,
      borderRadius: Radius.md,
      borderWidth: 1, borderColor: c.border,
      backgroundColor: c.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unitPillText:      { ...Typography.small, color: c.text },
    unitPillTextEmpty: { color: c.textSecondary },
    ingredientNameInput: {
      flex: 1,
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      padding: Spacing.sm,
      ...Typography.body, color: c.text, backgroundColor: c.surface,
    },
  });
}

// ─── UNIT PICKER STYLES ────────────────────────────────────────────────────────

function createUnitPickerStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: c.overlay },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius:  Radius.xl,
      borderTopRightRadius: Radius.xl,
      padding: Spacing.lg,
      paddingBottom: Spacing.xxl,
      maxHeight: '60%',
    },
    handle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border, alignSelf: 'center', marginBottom: Spacing.md,
    },
    title: { ...Typography.h3, color: c.text, textAlign: 'center', marginBottom: Spacing.md },
    grid: {
      flexDirection: 'row',
      flexWrap:      'wrap',
      gap:           Spacing.xs,
      paddingBottom: Spacing.md,
    },
    chip: {
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.xs,
      borderRadius: Radius.full,
      backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border,
    },
    chipActive:     { backgroundColor: c.primary, borderColor: c.primary },
    chipText:       { ...Typography.small, color: c.text },
    chipTextActive: { color: c.textLight },
    cancelBtn:      { alignItems: 'center', paddingVertical: Spacing.sm },
    cancelBtnText:  { ...Typography.body, color: c.textSecondary },
  });
}

function createUrlStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: c.overlay },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: Radius.xl,
      borderTopRightRadius: Radius.xl,
      padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.sm,
    },
    handle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border, alignSelf: 'center', marginBottom: Spacing.sm,
    },
    title:    { ...Typography.h2, color: c.text, textAlign: 'center' },
    subtitle: { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.xs },
    input: {
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      padding: Spacing.md, ...Typography.body, color: c.text, backgroundColor: c.background,
    },
    importBtn: {
      backgroundColor: c.primary, borderRadius: Radius.full,
      paddingVertical: Spacing.md, alignItems: 'center',
      flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm,
      marginTop: Spacing.xs, minHeight: 52,
    },
    importBtnText:  { ...Typography.bodyBold, color: c.textLight },
    bookmarkBtn: {
      borderWidth: 1.5, borderColor: c.primary, borderRadius: Radius.full,
      paddingVertical: Spacing.md, alignItems: 'center', minHeight: 52, justifyContent: 'center',
    },
    bookmarkBtnText: { ...Typography.bodyBold, color: c.primary },
    btnDisabled:     { opacity: 0.4 },
    upgradeHint:     { ...Typography.small, color: c.gold, textAlign: 'center', marginTop: Spacing.xs },
    cancelBtn:       { alignItems: 'center', paddingVertical: Spacing.sm },
    cancelBtnText:   { ...Typography.body, color: c.textSecondary },
  });
}
