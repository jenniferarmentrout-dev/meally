import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, KeyboardAvoidingView,
  Platform, Modal, ScrollView, Linking,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useShoppingListStore, useUncheckedCount } from '@/store/shoppingListStore';
import { useAuthStore, useIsGold, useUser } from '@/store/authStore';
import { ShoppingItem, ShoppingCategory } from '@/types';
import { inventoryApi, shoppingListApi } from '@/services/api';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { haptic } from '@/utils/haptics';
import { ShoppingSkeletonList } from '@/components/SkeletonLoader';
import { useToast } from '@/components/Toast';
import { PressableScale, FadeInItem } from '@/components/animations';

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

const DEFAULT_LOCATIONS = ['fridge', 'freezer', 'pantry', 'cupboard'];

function locationEmoji(loc: string): string {
  const map: Record<string, string> = { fridge: '🧊', freezer: '❄️', pantry: '🏪', cupboard: '🗄️' };
  return map[loc.toLowerCase()] ?? '📦';
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─── MOVE TO KITCHEN MODAL ─────────────────────────────────────────────────────

function MoveToKitchenModal({
  visible,
  checkedItems,
  allLocations,
  onClose,
  onConfirm,
  isMoving,
}: {
  visible: boolean;
  checkedItems: ShoppingItem[];
  allLocations: string[];
  onClose: () => void;
  onConfirm: (items: ShoppingItem[], location: string) => void;
  isMoving: boolean;
}) {
  const colors     = useColors();
  const moveStyles = useMemo(() => createMoveStyles(colors), [colors]);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [location, setLocation] = useState(allLocations[0] ?? 'fridge');

  React.useEffect(() => {
    if (visible) {
      setSelected(new Set(checkedItems.map((i) => i.itemId)));
      setLocation(allLocations[0] ?? 'fridge');
    }
  }, [visible, checkedItems, allLocations]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const confirmed = checkedItems.filter((i) => selected.has(i.itemId));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={moveStyles.backdrop}>
        <View style={moveStyles.sheet}>
          <View style={moveStyles.handle} />
          <Text style={moveStyles.title}>Move to Kitchen 📦</Text>
          <Text style={moveStyles.subtitle}>
            Selected items will be added to your kitchen inventory
          </Text>

          <Text style={moveStyles.sectionLabel}>Add to:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }}>
            {allLocations.map((loc) => (
              <TouchableOpacity
                key={loc}
                style={[moveStyles.locChip, location === loc && moveStyles.locChipActive]}
                onPress={() => setLocation(loc)}
              >
                <Text style={[moveStyles.locChipText, location === loc && moveStyles.locChipTextActive]}>
                  {locationEmoji(loc)} {capitalize(loc)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={moveStyles.sectionLabel}>Items to move:</Text>
          <ScrollView style={{ maxHeight: 240 }}>
            {checkedItems.map((item) => (
              <TouchableOpacity
                key={item.itemId}
                style={[moveStyles.item, !selected.has(item.itemId) && moveStyles.itemDeselected]}
                onPress={() => toggle(item.itemId)}
              >
                <Text style={moveStyles.itemCheck}>
                  {selected.has(item.itemId) ? '☑️' : '⬜'}
                </Text>
                <Text style={moveStyles.itemName}>{item.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[moveStyles.confirmBtn, (isMoving || confirmed.length === 0) && moveStyles.confirmBtnDisabled]}
            onPress={() => onConfirm(confirmed, location)}
            disabled={isMoving || confirmed.length === 0}
          >
            {isMoving ? (
              <ActivityIndicator color={colors.textLight} size="small" />
            ) : (
              <Text style={moveStyles.confirmBtnText}>
                Move {confirmed.length} item{confirmed.length !== 1 ? 's' : ''} to {capitalize(location)}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={moveStyles.cancelBtn} onPress={onClose} disabled={isMoving}>
            <Text style={moveStyles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── CATEGORY CONFIG ───────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<ShoppingCategory, string> = {
  produce:   '🥦 Produce',
  meat:      '🥩 Meat',
  seafood:   '🐟 Seafood',
  dairy:     '🧀 Dairy',
  bakery:    '🍞 Bakery',
  frozen:    '🧊 Frozen',
  pantry:    '🥫 Pantry',
  beverages: '🥤 Beverages',
  snacks:    '🍿 Snacks',
  other:     '📦 Other',
};

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ShoppingCategory[];

// ─── SHOPPING ITEM ROW ─────────────────────────────────────────────────────────

function ShoppingItemRow({
  item, isGold, onToggle, onDelete
}: {
  item: ShoppingItem;
  isGold: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <PressableScale
      onPress={onToggle}
      onLongPress={isGold ? onDelete : undefined}
      style={[styles.itemRow, item.checked && styles.itemRowChecked]}
      scale={0.98}
    >
      <View style={[styles.checkbox, item.checked && styles.checkboxChecked]}>
        {item.checked && <Text style={styles.checkmark}>✓</Text>}
      </View>
      <Text style={[styles.itemName, item.checked && styles.itemNameChecked]}>
        {item.name}
      </Text>
      {item.addedBy === 'manual' && (
        <Text style={styles.manualBadge}>manual</Text>
      )}
    </PressableScale>
  );
}

// ─── SCREEN ────────────────────────────────────────────────────────────────────

export default function ShoppingScreen() {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isGold = useIsGold();
  const user   = useUser();
  const toast  = useToast();
  const { items, isLoading, error, fetchList, addItem, toggleItem, deleteItem, clearItems } = useShoppingListStore();
  const uncheckedCount = useUncheckedCount();

  const [refreshing,         setRefreshing]         = useState(false);
  const [newItemName,        setNewItemName]        = useState('');
  const [newItemCategory,    setNewItemCategory]    = useState<ShoppingCategory>('other');
  const [showAddForm,        setShowAddForm]        = useState(false);
  const [showCategories,     setShowCategories]     = useState(false);
  const [isAdding,           setIsAdding]           = useState(false);
  const [showMoveModal,      setShowMoveModal]      = useState(false);
  const [isMoving,           setIsMoving]          = useState(false);
  const [isOpeningInstacart, setIsOpeningInstacart] = useState(false);

  const userCustom   = user?.storageLocations ?? [];
  const allLocations = [...new Set([...DEFAULT_LOCATIONS, ...userCustom])];

  const checkedItems = items.filter((i) => i.checked);

  useFocusEffect(
    useCallback(() => {
      fetchList();
    }, [])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await fetchList(); } finally { setRefreshing(false); }
  }, [fetchList]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) return;
    setIsAdding(true);
    try {
      await addItem(newItemName.trim(), newItemCategory);
      setNewItemName('');
      setNewItemCategory('other');
      setShowAddForm(false);
    } catch {
      // Error handled in store
    } finally {
      setIsAdding(false);
    }
  };

  const handleClearChecked = () => {
    Alert.alert(
      'Clear checked items?',
      'This will remove all checked items from your list.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: () => { haptic.warning(); clearItems('checked'); } }
      ]
    );
  };

  const handleMoveToKitchen = async (selectedItems: ShoppingItem[], location: string) => {
    setIsMoving(true);
    try {
      const kitchenItems = selectedItems.map((i) => ({ name: i.name }));
      const { error } = await inventoryApi.addBulk(kitchenItems, location);
      if (error) throw new Error(error);
      await clearItems('checked');
      setShowMoveModal(false);
      haptic.success();
      toast.show(`${selectedItems.length} item${selectedItems.length !== 1 ? 's' : ''} moved to ${capitalize(location)}`, 'success');
    } catch (err: any) {
      toast.show(err.message || 'Could not move items. Please try again.', 'error');
    } finally {
      setIsMoving(false);
    }
  };

  const handleOpenInstacart = async () => {
    if (uncheckedCount === 0) return;
    setIsOpeningInstacart(true);
    haptic.medium();
    try {
      const { data, error } = await shoppingListApi.instacartLink('unchecked');
      if (error || !data?.url) throw new Error(error || 'Could not create Instacart link');
      const opened = await Linking.openURL(data.url).then(() => true).catch(() => false);
      if (!opened) throw new Error('Could not open Instacart');
    } catch (err: any) {
      haptic.error();
      toast.show(err.message || 'Could not open Instacart. Please try again.', 'error');
    } finally {
      setIsOpeningInstacart(false);
    }
  };

  const handleDeleteItem = (item: ShoppingItem) => {
    Alert.alert(
      'Remove item?',
      `Remove "${item.name}" from your list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => { haptic.warning(); deleteItem(item.itemId); } }
      ]
    );
  };

  const grouped = CATEGORIES.reduce<Record<string, ShoppingItem[]>>((acc, cat) => {
    const catItems = items.filter(i => i.category === cat);
    if (catItems.length > 0) acc[cat] = catItems;
    return acc;
  }, {});

  const checkedCount = checkedItems.length;

  if (isLoading && items.length === 0 && !refreshing) {
    return <ShoppingSkeletonList />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header bar */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Shopping List</Text>
          <Text style={styles.headerSubtitle}>
            {uncheckedCount} item{uncheckedCount !== 1 ? 's' : ''} to buy
          </Text>
        </View>
        <View style={styles.headerActions}>
          {checkedItems.length > 0 && isGold && (
            <TouchableOpacity style={styles.kitchenButton} onPress={() => setShowMoveModal(true)}>
              <Text style={styles.kitchenButtonText}>📦 Kitchen</Text>
            </TouchableOpacity>
          )}
          {checkedItems.length > 0 && isGold && (
            <TouchableOpacity style={styles.clearButton} onPress={handleClearChecked}>
              <Text style={styles.clearButtonText}>Clear checked</Text>
            </TouchableOpacity>
          )}
          {isGold && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowAddForm(!showAddForm)}
            >
              <Text style={styles.addButtonText}>{showAddForm ? '✕' : '+ Add'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Buy on Instacart — free for all users, US only */}
      {uncheckedCount > 0 && (
        <TouchableOpacity
          style={[styles.instacartButton, isOpeningInstacart && styles.instacartButtonDisabled]}
          onPress={handleOpenInstacart}
          disabled={isOpeningInstacart}
          activeOpacity={0.85}
        >
          {isOpeningInstacart ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.instacartButtonText}>Opening Instacart…</Text>
            </>
          ) : (
            <>
              <Text style={styles.instacartButtonEmoji}>🛒</Text>
              <Text style={styles.instacartButtonText}>
                Buy {uncheckedCount} item{uncheckedCount === 1 ? '' : 's'} on Instacart
              </Text>
            </>
          )}
        </TouchableOpacity>
      )}

      {/* Add item form (Gold only) */}
      {showAddForm && isGold && (
        <View style={styles.addForm}>
          <TextInput
            style={styles.addInput}
            value={newItemName}
            onChangeText={setNewItemName}
            placeholder="Item name..."
            placeholderTextColor={colors.textSecondary}
            autoFocus
            onSubmitEditing={handleAddItem}
          />
          <TouchableOpacity
            style={styles.categoryPill}
            onPress={() => setShowCategories(!showCategories)}
          >
            <Text style={styles.categoryPillText}>
              {CATEGORY_LABELS[newItemCategory]} ▾
            </Text>
          </TouchableOpacity>
          {showCategories && (
            <View style={styles.categoryGrid}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryOption, newItemCategory === cat && styles.categoryOptionSelected]}
                  onPress={() => { setNewItemCategory(cat); setShowCategories(false); }}
                >
                  <Text style={[styles.categoryOptionText, newItemCategory === cat && styles.categoryOptionTextSelected]}>
                    {CATEGORY_LABELS[cat]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <TouchableOpacity
            style={[styles.submitButton, isAdding && styles.submitButtonDisabled]}
            onPress={handleAddItem}
            disabled={isAdding}
          >
            {isAdding
              ? <ActivityIndicator color={colors.textLight} size="small" />
              : <Text style={styles.submitButtonText}>Add to list</Text>
            }
          </TouchableOpacity>
        </View>
      )}

      {/* Empty state */}
      {items.length === 0 && !isLoading && (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🛒</Text>
          <Text style={styles.emptyTitle}>Your list is empty</Text>
          <Text style={styles.emptySubtitle}>
            Generate a meal plan to auto-populate your shopping list
            {isGold ? ', or tap + Add to add items manually.' : '.'}
          </Text>
        </View>
      )}

      <FlatList
        data={Object.entries(grouped)}
        keyExtractor={([cat]) => cat}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={onRefresh}
        renderItem={({ item: [category, catItems], index }) => (
          <FadeInItem index={index}>
            <View style={styles.categorySection}>
              <Text style={styles.categoryHeader}>
                {CATEGORY_LABELS[category as ShoppingCategory]}
              </Text>
              {catItems.map(item => (
                <ShoppingItemRow
                  key={item.itemId}
                  item={item}
                  isGold={isGold}
                  onToggle={() => { if (isGold) { haptic.light(); toggleItem(item.itemId); } }}
                  onDelete={() => isGold && handleDeleteItem(item)}
                />
              ))}
            </View>
          </FadeInItem>
        )}
      />

      <MoveToKitchenModal
        visible={showMoveModal}
        checkedItems={checkedItems}
        allLocations={allLocations}
        onClose={() => setShowMoveModal(false)}
        onConfirm={handleMoveToKitchen}
        isMoving={isMoving}
      />
    </KeyboardAvoidingView>
  );
}

// ─── STYLE FACTORIES ───────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: c.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: Spacing.md,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    headerTitle: {
      ...Typography.h3,
      color: c.text,
    },
    headerSubtitle: {
      ...Typography.caption,
      color: c.textSecondary,
      marginTop: 2,
    },
    headerActions: {
      flexDirection: 'row',
      gap: Spacing.sm,
      alignItems: 'center',
    },
    kitchenButton: {
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.primary,
    },
    kitchenButtonText: {
      ...Typography.caption,
      color: c.primary,
    },
    clearButton: {
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
      borderWidth: 1,
      borderColor: c.border,
    },
    clearButtonText: {
      ...Typography.caption,
      color: c.textSecondary,
    },
    addButton: {
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
    },
    addButtonText: {
      ...Typography.smallBold,
      color: c.textLight,
    },
    instacartButton: {
      flexDirection:    'row',
      alignItems:       'center',
      justifyContent:   'center',
      gap:              Spacing.sm,
      backgroundColor:  '#43B02A',  // Instacart brand green
      paddingVertical:   Spacing.sm,
      paddingHorizontal: Spacing.md,
      marginHorizontal: Spacing.md,
      marginTop:        Spacing.md,
      borderRadius:     Radius.full,
      ...Shadows.sm,
    },
    instacartButtonDisabled: { opacity: 0.7 },
    instacartButtonEmoji:    { fontSize: 18 },
    instacartButtonText: {
      ...Typography.bodyBold,
      color: '#FFFFFF',
    },
    addForm: {
      backgroundColor: c.surface,
      padding: Spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: Spacing.sm,
    },
    addInput: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: Radius.md,
      padding: Spacing.sm,
      ...Typography.body,
      color: c.text,
      backgroundColor: c.background,
    },
    categoryPill: {
      alignSelf: 'flex-start',
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.background,
    },
    categoryPillText: {
      ...Typography.small,
      color: c.text,
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.xs,
    },
    categoryOption: {
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.background,
    },
    categoryOptionSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    categoryOptionText: {
      ...Typography.caption,
      color: c.text,
    },
    categoryOptionTextSelected: {
      color: c.textLight,
    },
    submitButton: {
      backgroundColor: c.primary,
      borderRadius: Radius.full,
      padding: Spacing.sm,
      alignItems: 'center',
    },
    submitButtonDisabled: { opacity: 0.6 },
    submitButtonText: {
      ...Typography.bodyBold,
      color: c.textLight,
    },
    listContent: {
      padding: Spacing.md,
      paddingBottom: Spacing.xxl,
    },
    categorySection: {
      marginBottom: Spacing.lg,
    },
    categoryHeader: {
      ...Typography.smallBold,
      color: c.textSecondary,
      marginBottom: Spacing.sm,
      letterSpacing: 0.5,
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: Radius.md,
      padding: Spacing.md,
      marginBottom: Spacing.xs,
      gap: Spacing.sm,
      ...Shadows.sm,
    },
    itemRowChecked: { opacity: 0.5 },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: Radius.sm,
      borderWidth: 2,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    checkmark: {
      color: c.textLight,
      fontSize: 14,
    },
    itemName: {
      ...Typography.body,
      color: c.text,
      flex: 1,
    },
    itemNameChecked: {
      textDecorationLine: 'line-through',
      color: c.textSecondary,
    },
    manualBadge: {
      ...Typography.caption,
      color: c.textSecondary,
      backgroundColor: c.overlayLight,
      paddingHorizontal: Spacing.xs,
      paddingVertical: 2,
      borderRadius: Radius.full,
    },
    empty: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: Spacing.xl,
    },
    emptyEmoji: {
      fontSize: 56,
      marginBottom: Spacing.md,
    },
    emptyTitle: {
      ...Typography.h3,
      color: c.text,
      marginBottom: Spacing.sm,
    },
    emptySubtitle: {
      ...Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
    },
  });
}

function createMoveStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: Radius.xl,
      borderTopRightRadius: Radius.xl,
      padding: Spacing.lg,
      paddingBottom: Spacing.xxl,
    },
    handle: {
      width: 40, height: 4, borderRadius: 2,
      backgroundColor: c.border,
      alignSelf: 'center',
      marginBottom: Spacing.md,
    },
    title: {
      ...Typography.h2,
      color: c.text,
      textAlign: 'center',
    },
    subtitle: {
      ...Typography.body,
      color: c.textSecondary,
      textAlign: 'center',
      marginBottom: Spacing.sm,
    },
    sectionLabel: {
      ...Typography.smallBold,
      color: c.textSecondary,
      letterSpacing: 0.5,
      marginBottom: Spacing.xs,
      marginTop: Spacing.sm,
    },
    locChip: {
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.xs,
      borderRadius: Radius.full,
      backgroundColor: c.background,
      borderWidth: 1,
      borderColor: c.border,
      marginRight: Spacing.sm,
    },
    locChipActive:     { backgroundColor: c.primary, borderColor: c.primary },
    locChipText:       { ...Typography.small, color: c.text },
    locChipTextActive: { color: c.textLight },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      paddingVertical: Spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    itemDeselected: { opacity: 0.4 },
    itemCheck:      { fontSize: 20 },
    itemName:       { ...Typography.body, color: c.text, flex: 1 },
    confirmBtn: {
      backgroundColor: c.primary,
      borderRadius: Radius.full,
      paddingVertical: Spacing.md,
      alignItems: 'center',
      marginTop: Spacing.lg,
      minHeight: 52,
      justifyContent: 'center',
    },
    confirmBtnDisabled: { opacity: 0.5 },
    confirmBtnText:     { ...Typography.bodyBold, color: c.textLight },
    cancelBtn:          { alignItems: 'center', paddingVertical: Spacing.sm },
    cancelBtnText:      { ...Typography.body, color: c.textSecondary },
  });
}
