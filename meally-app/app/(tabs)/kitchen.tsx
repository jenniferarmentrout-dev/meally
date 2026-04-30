import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, FlatList,
  TouchableOpacity, ActivityIndicator, Alert,
  Modal, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ThemeColors } from '@/constants/themes';
import { haptic } from '@/utils/haptics';
import { KitchenSkeletonList } from '@/components/SkeletonLoader';
import { useToast } from '@/components/Toast';
import { PressableScale, FadeInItem } from '@/components/animations';
import { useInventoryStore } from '@/store/inventoryStore';
import { useIsGold, useUser, useAuthStore } from '@/store/authStore';
import { InventoryItem, InventoryLocation, AddInventoryItemRequest } from '@/types';

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

const DEFAULT_LOCATIONS = ['fridge', 'freezer', 'pantry', 'cupboard'];

const UNITS = ['units', 'g', 'kg', 'ml', 'L', 'oz', 'lb', 'cups', 'tbsp', 'tsp', 'slices', 'can', 'bottle', 'bag', 'box', 'bunch', 'servings'];

// ─── HELPERS ───────────────────────────────────────────────────────────────────

function locationEmoji(loc: string): string {
  const map: Record<string, string> = {
    fridge:   '🧊',
    freezer:  '❄️',
    pantry:   '🏪',
    cupboard: '🗄️',
  };
  return map[loc.toLowerCase()] ?? '📦';
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function daysUntilExpiry(expiryDate: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDate + 'T00:00:00');
  return Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function expiryColor(days: number, c: ThemeColors): string {
  if (days <= 2) return c.error;
  if (days <= 5) return '#E6820A';
  return c.success;
}

function expiryLabel(days: number): string {
  if (days < 0)   return 'Expired';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `${days}d`;
}

// ─── ITEM CARD ─────────────────────────────────────────────────────────────────

function ItemCard({ item, onDelete, onEdit }: {
  item: InventoryItem;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const colors     = useColors();
  const itemStyles = useMemo(() => createItemStyles(colors), [colors]);
  const days       = item.expiryDate ? daysUntilExpiry(item.expiryDate) : null;

  const handlePress = () => {
    Alert.alert(
      item.name,
      `${item.quantity} ${item.unit}${item.shelf ? ` · ${item.shelf}` : ''}`,
      [
        { text: 'Cancel',    style: 'cancel' },
        { text: '✏️ Edit',   onPress: onEdit },
        { text: '🗑️ Delete', onPress: onDelete, style: 'destructive' },
      ]
    );
  };

  return (
    <PressableScale onPress={handlePress} style={itemStyles.card}>
      <View style={itemStyles.qty}>
        <Text style={itemStyles.qtyNumber}>{item.quantity}</Text>
        <Text style={itemStyles.qtyUnit}>{item.unit}</Text>
      </View>
      <View style={itemStyles.info}>
        <Text style={itemStyles.name} numberOfLines={1}>{item.name}</Text>
        {item.shelf ? <Text style={itemStyles.shelf}>{item.shelf}</Text> : null}
      </View>
      {days !== null && (
        <View style={[itemStyles.expiry, { backgroundColor: expiryColor(days, colors) + '18' }]}>
          <Text style={[itemStyles.expiryText, { color: expiryColor(days, colors) }]}>
            {expiryLabel(days)}
          </Text>
        </View>
      )}
      {item.isStaple && <Text style={itemStyles.staple}>★</Text>}
    </PressableScale>
  );
}

// ─── ADD LOCATION MODAL ────────────────────────────────────────────────────────

function AddLocationModal({ visible, onClose, onAdd, existing }: {
  visible: boolean;
  onClose: () => void;
  onAdd: (name: string) => void;
  existing: string[];
}) {
  const colors       = useColors();
  const addLocStyles = useMemo(() => createAddLocStyles(colors), [colors]);
  const insets       = useSafeAreaInsets();
  const [value, setValue] = useState('');

  React.useEffect(() => { if (visible) setValue(''); }, [visible]);

  const handleAdd = () => {
    const name = value.trim().toLowerCase();
    if (!name) { Alert.alert('Required', 'Please enter a location name.'); return; }
    if (existing.includes(name)) { Alert.alert('Already exists', `"${capitalize(name)}" is already in your list.`); return; }
    onAdd(name);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.overlay }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[addLocStyles.card, { marginTop: insets.top }]}>
          <Text style={addLocStyles.title}>New Storage Location</Text>
          <TextInput
            style={addLocStyles.input}
            placeholder="e.g. Garage freezer, Wine rack…"
            placeholderTextColor={colors.textSecondary}
            value={value}
            onChangeText={setValue}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
          <View style={addLocStyles.buttons}>
            <TouchableOpacity style={addLocStyles.btnCancel} onPress={onClose}>
              <Text style={addLocStyles.btnCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={addLocStyles.btnAdd} onPress={handleAdd}>
              <Text style={addLocStyles.btnAddText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── BARCODE SCANNER MODAL ─────────────────────────────────────────────────────

function BarcodeScannerModal({
  visible,
  onClose,
  onFound,
}: {
  visible: boolean;
  onClose: () => void;
  onFound: (name: string, brand?: string) => void;
}) {
  const colors        = useColors();
  const barcodeStyles = useMemo(() => createBarcodeStyles(colors), [colors]);
  const barcodeInsets = useSafeAreaInsets();

  const [permission, requestPermission] = useCameraPermissions();
  const [isLooking,  setIsLooking]      = useState(false);
  const [notFound,   setNotFound]       = useState(false);
  const scannedRef = useRef(false);

  React.useEffect(() => {
    if (visible) {
      scannedRef.current = false;
      setIsLooking(false);
      setNotFound(false);
      if (!permission?.granted) {
        requestPermission();
      }
    }
  }, [visible]);

  const handleBarcode = async ({ data: barcode }: { data: string }) => {
    if (scannedRef.current || isLooking) return;
    scannedRef.current = true;
    setIsLooking(true);
    setNotFound(false);

    try {
      const { inventoryApi } = await import('@/services/api');
      const { data, error } = await inventoryApi.lookupBarcode(barcode);

      if (error || !data?.found || !data.name) {
        setNotFound(true);
        setIsLooking(false);
        scannedRef.current = false;
        return;
      }

      onFound(data.name, data.brand);
    } catch {
      setNotFound(true);
      setIsLooking(false);
      scannedRef.current = false;
    }
  };

  if (!visible) return null;

  if (!permission) {
    return (
      <Modal visible animationType="slide" onRequestClose={onClose}>
        <View style={barcodeStyles.container}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </Modal>
    );
  }

  if (!permission.granted) {
    return (
      <Modal visible animationType="slide" onRequestClose={onClose}>
        <View style={barcodeStyles.container}>
          <Text style={barcodeStyles.permTitle}>Camera access needed</Text>
          <Text style={barcodeStyles.permSubtitle}>Allow camera access to scan barcodes.</Text>
          <TouchableOpacity style={barcodeStyles.permBtn} onPress={requestPermission}>
            <Text style={barcodeStyles.permBtnText}>Allow access</Text>
          </TouchableOpacity>
          <TouchableOpacity style={barcodeStyles.closeBtn} onPress={onClose}>
            <Text style={barcodeStyles.closeBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={barcodeStyles.container}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          onBarcodeScanned={isLooking ? undefined : handleBarcode}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] }}
        />

        <View style={barcodeStyles.overlay}>
          <View style={[barcodeStyles.topBar, { paddingTop: barcodeInsets.top + Spacing.sm }]}>
            <TouchableOpacity
              style={barcodeStyles.closePill}
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={barcodeStyles.closePillText}>✕  Cancel</Text>
            </TouchableOpacity>
          </View>

          <View style={barcodeStyles.frame} />

          <View style={barcodeStyles.hint}>
            {isLooking ? (
              <>
                <ActivityIndicator color={colors.textLight} />
                <Text style={barcodeStyles.hintText}>Looking up barcode…</Text>
              </>
            ) : notFound ? (
              <>
                <Text style={barcodeStyles.hintText}>❌  Product not found — try again</Text>
                <TouchableOpacity
                  style={barcodeStyles.retryBtn}
                  onPress={() => { scannedRef.current = false; setNotFound(false); }}
                >
                  <Text style={barcodeStyles.retryBtnText}>Scan again</Text>
                </TouchableOpacity>
              </>
            ) : (
              <Text style={barcodeStyles.hintText}>Point your camera at a barcode</Text>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── ADD / EDIT ITEM MODAL ─────────────────────────────────────────────────────

function ItemFormModal({ visible, item, prefill, locations, onClose, onSave, isSaving, onAddLocation }: {
  visible: boolean;
  item?: InventoryItem | null;
  prefill?: { name?: string; brand?: string };
  locations: string[];
  onClose: () => void;
  onSave: (data: AddInventoryItemRequest) => void;
  isSaving: boolean;
  onAddLocation: () => void;
}) {
  const colors     = useColors();
  const formStyles = useMemo(() => createFormStyles(colors), [colors]);
  const insets     = useSafeAreaInsets();
  const isEdit     = !!item;

  const [name,           setName]           = useState('');
  const [location,       setLocation]       = useState(locations[0] ?? 'fridge');
  const [shelf,          setShelf]          = useState('');
  const [quantity,       setQuantity]       = useState('1');
  const [unit,           setUnit]           = useState('units');
  const [expiry,         setExpiry]         = useState('');
  const [isStaple,       setIsStaple]       = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const pickerDate = expiry ? new Date(expiry + 'T12:00:00') : new Date();

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value:       pickerDate,
        mode:        'date',
        minimumDate: new Date(),
        onChange:    (event, date) => {
          if (event.type === 'set' && date) {
            setExpiry(date.toISOString().split('T')[0]);
          }
        },
      });
    } else {
      setShowDatePicker(true);
    }
  };

  React.useEffect(() => {
    if (visible) {
      setName(item?.name         ?? prefill?.name  ?? '');
      setLocation(item?.location ?? locations[0]   ?? 'fridge');
      setShelf(item?.shelf       ?? '');
      setQuantity(String(item?.quantity ?? '1'));
      setUnit(item?.unit         ?? 'units');
      setExpiry(item?.expiryDate ?? '');
      setIsStaple(item?.isStaple ?? false);
    }
  }, [visible, item, prefill]);

  const handleSave = () => {
    if (!name.trim()) { Alert.alert('Required', 'Please enter an item name.'); return; }
    onSave({
      name:       name.trim(),
      location,
      shelf:      shelf.trim() || undefined,
      quantity:   parseFloat(quantity) || 1,
      unit:       unit || 'units',
      expiryDate: expiry.trim() || undefined,
      isStaple,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={formStyles.container}>

          <View style={[formStyles.header, { paddingTop: insets.top + Spacing.md }]}>
            <TouchableOpacity
              onPress={onClose}
              disabled={isSaving}
              style={formStyles.headerBtn}
              hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
            >
              <Text style={formStyles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={formStyles.title}>{isEdit ? 'Edit Item' : 'Add Item'}</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={isSaving}
              style={formStyles.headerBtn}
              hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
            >
              {isSaving
                ? <ActivityIndicator size="small" color={colors.primary} />
                : <Text style={formStyles.save}>Save</Text>}
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={formStyles.content} keyboardShouldPersistTaps="handled">

            <Text style={formStyles.label}>Name *</Text>
            <TextInput
              style={formStyles.input}
              placeholder="e.g. Chicken Breast"
              placeholderTextColor={colors.textSecondary}
              value={name}
              onChangeText={setName}
              autoFocus={!isEdit}
            />

            <Text style={formStyles.label}>Location</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.xs }}>
              {locations.map((loc) => (
                <TouchableOpacity
                  key={loc}
                  style={[formStyles.chip, location === loc && formStyles.chipActive]}
                  onPress={() => setLocation(loc)}
                >
                  <Text style={[formStyles.chipText, location === loc && formStyles.chipTextActive]}>
                    {locationEmoji(loc)} {capitalize(loc)}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={formStyles.chipAdd} onPress={onAddLocation}>
                <Text style={formStyles.chipAddText}>＋ Add</Text>
              </TouchableOpacity>
            </ScrollView>

            <Text style={formStyles.label}>Shelf / Section</Text>
            <TextInput
              style={formStyles.input}
              placeholder="e.g. Top shelf, Door, Drawer"
              placeholderTextColor={colors.textSecondary}
              value={shelf}
              onChangeText={setShelf}
            />

            <View style={formStyles.row}>
              <View style={{ flex: 1 }}>
                <Text style={formStyles.label}>Quantity</Text>
                <TextInput
                  style={formStyles.input}
                  placeholder="1"
                  placeholderTextColor={colors.textSecondary}
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 2 }}>
                <Text style={formStyles.label}>Unit</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {UNITS.map((u) => (
                    <TouchableOpacity
                      key={u}
                      style={[formStyles.chip, unit === u && formStyles.chipActive]}
                      onPress={() => setUnit(u)}
                    >
                      <Text style={[formStyles.chipText, unit === u && formStyles.chipTextActive]}>{u}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            <Text style={formStyles.label}>Expiry Date</Text>
            <TouchableOpacity style={formStyles.dateField} onPress={openDatePicker} activeOpacity={0.7}>
              <Text style={expiry ? formStyles.dateText : formStyles.datePlaceholder}>
                {expiry
                  ? new Date(expiry + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'None — tap to set'}
              </Text>
              {expiry ? (
                <TouchableOpacity
                  onPress={() => setExpiry('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={formStyles.dateClear}>✕</Text>
                </TouchableOpacity>
              ) : (
                <Text style={formStyles.dateChevron}>📅</Text>
              )}
            </TouchableOpacity>

            {showDatePicker && Platform.OS === 'ios' && (
              <View style={formStyles.iosPickerWrap}>
                <DateTimePicker
                  value={pickerDate}
                  mode="date"
                  display="inline"
                  minimumDate={new Date()}
                  accentColor={colors.primary}
                  onChange={(_, date) => {
                    if (date) setExpiry(date.toISOString().split('T')[0]);
                  }}
                />
                <TouchableOpacity style={formStyles.iosPickerDone} onPress={() => setShowDatePicker(false)}>
                  <Text style={formStyles.iosPickerDoneText}>Done</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={[formStyles.toggleRow, isStaple && formStyles.toggleRowActive]}
              onPress={() => setIsStaple(v => !v)}
              activeOpacity={0.8}
            >
              <View>
                <Text style={formStyles.toggleLabel}>★  Staple item</Text>
                <Text style={formStyles.toggleSub}>Always keep this stocked</Text>
              </View>
              <View style={[formStyles.toggle, isStaple && formStyles.toggleOn]}>
                <View style={[formStyles.toggleThumb, isStaple && formStyles.toggleThumbOn]} />
              </View>
            </TouchableOpacity>

          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── CONFIRM SCANNED ITEMS MODAL ───────────────────────────────────────────────

function ConfirmScanModal({ visible, items, defaultLocation, locations, onClose, onConfirm, isAdding }: {
  visible: boolean;
  items: Array<{ name: string; quantity: number; unit: string }>;
  defaultLocation: InventoryLocation;
  locations: string[];
  onClose: () => void;
  onConfirm: (items: Array<{ name: string; quantity: number; unit: string }>, location: InventoryLocation) => void;
  isAdding: boolean;
}) {
  const colors     = useColors();
  const scanStyles = useMemo(() => createScanStyles(colors), [colors]);

  const [selected,  setSelected]  = useState<boolean[]>([]);
  const [location,  setLocation]  = useState(defaultLocation);

  React.useEffect(() => {
    setSelected(items.map(() => true));
    setLocation(defaultLocation);
  }, [items, defaultLocation]);

  const toggle = (i: number) =>
    setSelected(prev => { const next = [...prev]; next[i] = !next[i]; return next; });

  const confirmed = items.filter((_, i) => selected[i]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={scanStyles.backdrop}>
        <View style={scanStyles.sheet}>
          <View style={scanStyles.handle} />
          <Text style={scanStyles.title}>
            Found {items.length} item{items.length !== 1 ? 's' : ''}
          </Text>
          <Text style={scanStyles.subtitle}>Deselect any you don't want to add</Text>

          <Text style={scanStyles.locationLabel}>Add to:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }}>
            {locations.map(loc => (
              <TouchableOpacity
                key={loc}
                style={[scanStyles.locChip, location === loc && scanStyles.locChipActive]}
                onPress={() => setLocation(loc)}
              >
                <Text style={[scanStyles.locChipText, location === loc && scanStyles.locChipTextActive]}>
                  {locationEmoji(loc)} {capitalize(loc)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView style={{ maxHeight: 260 }}>
            {items.map((item, i) => (
              <TouchableOpacity
                key={i}
                style={[scanStyles.item, !selected[i] && scanStyles.itemDeselected]}
                onPress={() => toggle(i)}
              >
                <Text style={scanStyles.itemCheck}>{selected[i] ? '☑️' : '⬜'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={scanStyles.itemName}>{item.name}</Text>
                  <Text style={scanStyles.itemMeta}>{item.quantity} {item.unit}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[scanStyles.confirmBtn, (isAdding || confirmed.length === 0) && scanStyles.confirmBtnDisabled]}
            onPress={() => onConfirm(confirmed, location)}
            disabled={isAdding || confirmed.length === 0}
          >
            {isAdding
              ? <ActivityIndicator color={colors.textLight} size="small" />
              : <Text style={scanStyles.confirmBtnText}>
                  Add {confirmed.length} item{confirmed.length !== 1 ? 's' : ''} to {capitalize(location)}
                </Text>}
          </TouchableOpacity>
          <TouchableOpacity style={scanStyles.cancelBtn} onPress={onClose} disabled={isAdding}>
            <Text style={scanStyles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── MAIN SCREEN ───────────────────────────────────────────────────────────────

export default function KitchenScreen() {
  const colors     = useColors();
  const styles     = useMemo(() => createStyles(colors), [colors]);
  const isGold     = useIsGold();
  const toast      = useToast();
  const user       = useUser();
  const updateUser = useAuthStore(s => s.updateUser);
  const router     = useRouter();

  const {
    items, expiringItems, isLoading, isScanning,
    fetchAll, fetchExpiring, addItem, addBulk,
    updateItem, deleteItem, snapPhoto, scanReceipt,
  } = useInventoryStore();

  const [refreshing,        setRefreshing]        = useState(false);
  const [locationFilter,    setLocationFilter]    = useState<string>('all');
  const [showAddModal,      setShowAddModal]      = useState(false);
  const [editingItem,       setEditingItem]       = useState<InventoryItem | null>(null);
  const [formPrefill,       setFormPrefill]       = useState<{ name?: string; brand?: string } | undefined>();
  const [isSaving,          setIsSaving]          = useState(false);
  const [scanResult,        setScanResult]        = useState<Array<{ name: string; quantity: number; unit: string }> | null>(null);
  const [scanLocation,      setScanLocation]      = useState<string>('fridge');
  const [showAddLocModal,   setShowAddLocModal]   = useState(false);
  const [isAddingLocation,  setIsAddingLocation]  = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);

  const userCustom    = user?.storageLocations ?? [];
  const itemLocations = [...new Set(items.map(i => i.location))];
  const allLocations  = [...new Set([
    ...DEFAULT_LOCATIONS,
    ...userCustom,
    ...itemLocations,
  ])];

  useFocusEffect(
    useCallback(() => {
      if (isGold) {
        fetchAll();
        fetchExpiring(5);
      }
    }, [isGold])
  );

  const onRefresh = useCallback(async () => {
    if (!isGold) return;
    setRefreshing(true);
    try { await Promise.all([fetchAll(), fetchExpiring(5)]); } finally { setRefreshing(false); }
  }, [isGold, fetchAll, fetchExpiring]);

  const filtered = locationFilter === 'all'
    ? items
    : items.filter(i => i.location === locationFilter);

  const sorted = [...filtered].sort((a, b) => {
    if (a.expiryDate && b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
    if (a.expiryDate) return -1;
    if (b.expiryDate) return 1;
    return a.name.localeCompare(b.name);
  });

  const handleAddLocation = async (name: string) => {
    setIsAddingLocation(true);
    try {
      const updated = [...new Set([...userCustom, name])];
      await updateUser({ storageLocations: updated });
      setShowAddLocModal(false);
      toast.show('Location added', 'success');
    } catch {
      toast.show('Could not save location. Please try again.', 'error');
    } finally {
      setIsAddingLocation(false);
    }
  };

  const handleSave = async (data: AddInventoryItemRequest) => {
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateItem(editingItem.itemId, data);
      } else {
        await addItem(data);
      }
      haptic.success();
      toast.show(editingItem ? 'Item updated' : 'Item added', 'success');
      setShowAddModal(false);
      setEditingItem(null);
    } catch {
      haptic.error();
      toast.show('Could not save item. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = (itemId: string, name: string) => {
    Alert.alert('Remove Item', `Remove ${name} from your kitchen?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => { haptic.warning(); deleteItem(itemId); } },
    ]);
  };

  const handleDeleteLocation = (loc: string) => {
    if (DEFAULT_LOCATIONS.includes(loc)) return;

    const itemsHere = items.filter((i) => i.location === loc);
    const itemNote  = itemsHere.length > 0
      ? ` The ${itemsHere.length} item${itemsHere.length !== 1 ? 's' : ''} stored there will not be deleted.`
      : '';

    Alert.alert(
      'Remove location?',
      `Remove "${capitalize(loc)}" from your locations?${itemNote}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            haptic.warning();
            const updated = userCustom.filter((l) => l !== loc);
            try {
              await updateUser({ storageLocations: updated });
              if (locationFilter === loc) setLocationFilter('all');
            } catch {
              Alert.alert('Error', 'Could not remove location. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleFab = () => {
    Alert.alert('Add to Kitchen', undefined, [
      { text: '➕ Add manually',   onPress: () => { setEditingItem(null); setFormPrefill(undefined); setShowAddModal(true); } },
      { text: '📊 Scan barcode',   onPress: () => setShowBarcodeScanner(true) },
      { text: '📷 Snap a photo',   onPress: handleSnap },
      { text: '🧾 Scan a receipt', onPress: handleReceipt },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleBarcodeFound = (name: string, brand?: string) => {
    haptic.medium();
    setShowBarcodeScanner(false);
    setEditingItem(null);
    setFormPrefill({ name: brand ? `${brand} ${name}` : name, brand });
    setShowAddModal(true);
  };

  const handleSnap = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow camera access to snap photos.'); return; }

    const result = await ImagePicker.launchCameraAsync({
      base64: true, quality: 0.3, exif: false, allowsEditing: false,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return;

    setScanLocation('fridge');
    const data = await snapPhoto(result.assets[0].base64, 'fridge');

    if (data?.items?.length) {
      setScanResult(data.items);
    } else {
      const msg = useInventoryStore.getState().error;
      toast.show(msg || "Claude couldn't identify any items. Try a well-lit, closer photo.", 'error');
    }
  };

  const handleReceipt = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow camera access to scan receipts.'); return; }

    const result = await ImagePicker.launchCameraAsync({
      base64: true, quality: 0.4, exif: false, allowsEditing: false,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return;

    setScanLocation('pantry');
    const data = await scanReceipt(result.assets[0].base64);
    if (data?.items?.length) {
      setScanResult(data.items);
    } else {
      const msg = useInventoryStore.getState().error;
      toast.show(msg || "Claude couldn't read the receipt. Make sure the text is clear and well-lit.", 'error');
    }
  };

  const handleConfirmScan = async (
    confirmedItems: Array<{ name: string; quantity: number; unit: string }>,
    loc: string
  ) => {
    try {
      await addBulk(confirmedItems, loc);
      setScanResult(null);
      toast.show(`${confirmedItems.length} item${confirmedItems.length !== 1 ? 's' : ''} added to ${capitalize(loc)}`, 'success');
    } catch {
      toast.show('Could not add items. Please try again.', 'error');
    }
  };

  // ── Free user paywall ────────────────────────────────────────────────────────
  if (!isGold) {
    return (
      <View style={styles.gateContainer}>
        <Text style={styles.gateEmoji}>🍳</Text>
        <Text style={styles.gateTitle}>Kitchen is a Gold feature</Text>
        <Text style={styles.gateSubtitle}>
          Track what's in your fridge, freezer and pantry. Get alerts before things expire.
          Snap a photo or scan a receipt to add items in seconds.
        </Text>
        <TouchableOpacity
          style={styles.gateButton}
          onPress={() => Alert.alert(
            'Upgrade to Gold ⭐',
            'Unlock pantry tracking, expiry alerts, receipt scanning and more for $8.99/month.',
            [{ text: 'Not now', style: 'cancel' }, { text: 'Upgrade', onPress: () => {} }]
          )}
        >
          <Text style={styles.gateButtonText}>⭐  Upgrade to Gold</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <>
      <View style={styles.container}>

        {/* Expiring soon banner */}
        {expiringItems.length > 0 && (
          <View style={styles.expiryBanner}>
            <Text style={styles.expiryBannerTitle}>⚠️  Expiring soon</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
              {expiringItems.map(item => {
                const days = daysUntilExpiry(item.expiryDate!);
                return (
                  <View key={item.itemId} style={styles.expiryChip}>
                    <Text style={styles.expiryChipName} numberOfLines={1}>{item.name}</Text>
                    <Text style={[styles.expiryChipDays, { color: expiryColor(days, colors) }]}>
                      {expiryLabel(days)}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* What can I make from this? */}
        {items.length > 0 && (
          <TouchableOpacity
            style={styles.makeFromThis}
            onPress={() => { haptic.light(); router.push('/what-to-make'); }}
            activeOpacity={0.85}
          >
            <Text style={styles.makeFromThisEmoji}>💡</Text>
            <Text style={styles.makeFromThisText}>What can I make from this? →</Text>
          </TouchableOpacity>
        )}

        {/* Location filter tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterBar}
          contentContainerStyle={styles.filterBarContent}
        >
          <TouchableOpacity
            style={[styles.filterTab, locationFilter === 'all' && styles.filterTabActive]}
            onPress={() => setLocationFilter('all')}
          >
            <Text style={[styles.filterTabText, locationFilter === 'all' && styles.filterTabTextActive]}>
              📦 All
            </Text>
          </TouchableOpacity>

          {allLocations.map(loc => {
            const isCustom = !DEFAULT_LOCATIONS.includes(loc);
            return (
              <TouchableOpacity
                key={loc}
                style={[styles.filterTab, locationFilter === loc && styles.filterTabActive, isCustom && styles.filterTabCustom]}
                onPress={() => setLocationFilter(loc)}
                onLongPress={isCustom ? () => handleDeleteLocation(loc) : undefined}
                delayLongPress={500}
              >
                <Text style={[styles.filterTabText, locationFilter === loc && styles.filterTabTextActive]}>
                  {locationEmoji(loc)} {capitalize(loc)}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={styles.filterTabAdd}
            onPress={() => setShowAddLocModal(true)}
          >
            <Text style={styles.filterTabAddText}>＋</Text>
          </TouchableOpacity>
        </ScrollView>

        {sorted.length > 0 && (
          <Text style={styles.itemCount}>{sorted.length} item{sorted.length !== 1 ? 's' : ''}</Text>
        )}

        {isLoading && !refreshing ? (
          <KitchenSkeletonList />
        ) : (
          <FlatList
            data={sorted}
            keyExtractor={i => i.itemId}
            renderItem={({ item, index }) => (
              <FadeInItem index={index}>
                <ItemCard
                  item={item}
                  onDelete={() => handleDelete(item.itemId, item.name)}
                  onEdit={() => { setEditingItem(item); setFormPrefill(undefined); setShowAddModal(true); }}
                />
              </FadeInItem>
            )}
            contentContainerStyle={[
              styles.listContent,
              sorted.length === 0 && styles.listContentEmpty,
            ]}
            ItemSeparatorComponent={() => <View style={{ height: Spacing.xs }} />}
            ListEmptyComponent={() => (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>🍽️</Text>
                <Text style={styles.emptyTitle}>
                  {locationFilter === 'all' ? 'Your kitchen is empty' : `Nothing in ${capitalize(locationFilter)}`}
                </Text>
                <Text style={styles.emptySubtitle}>
                  Tap + to add items manually, snap a photo, or scan a receipt.
                </Text>
              </View>
            )}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        )}
      </View>

      {isScanning && (
        <View style={styles.scanningOverlay}>
          <ActivityIndicator size="large" color={colors.textLight} />
          <Text style={styles.scanningText}>Claude is scanning…</Text>
        </View>
      )}

      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fab, isScanning && styles.fabDisabled]}
          onPress={handleFab}
          disabled={isScanning}
          activeOpacity={0.85}
        >
          <Text style={styles.fabIcon}>＋</Text>
          <Text style={styles.fabText}>Add to Kitchen</Text>
        </TouchableOpacity>
      </View>

      <ItemFormModal
        visible={showAddModal}
        item={editingItem}
        prefill={formPrefill}
        locations={allLocations}
        onClose={() => { setShowAddModal(false); setEditingItem(null); setFormPrefill(undefined); }}
        onSave={handleSave}
        isSaving={isSaving}
        onAddLocation={() => setShowAddLocModal(true)}
      />

      {scanResult && (
        <ConfirmScanModal
          visible
          items={scanResult}
          defaultLocation={scanLocation}
          locations={allLocations}
          onClose={() => setScanResult(null)}
          onConfirm={handleConfirmScan}
          isAdding={isLoading}
        />
      )}

      <BarcodeScannerModal
        visible={showBarcodeScanner}
        onClose={() => setShowBarcodeScanner(false)}
        onFound={handleBarcodeFound}
      />

      <AddLocationModal
        visible={showAddLocModal}
        onClose={() => setShowAddLocModal(false)}
        onAdd={handleAddLocation}
        existing={allLocations}
      />
    </>
  );
}

// ─── STYLE FACTORIES ───────────────────────────────────────────────────────────

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    centred:   { flex: 1, justifyContent: 'center', alignItems: 'center' },

    gateContainer: {
      flex: 1, justifyContent: 'center', alignItems: 'center',
      backgroundColor: c.background, padding: Spacing.xl,
    },
    gateEmoji:    { fontSize: 56, marginBottom: Spacing.md },
    gateTitle:    { ...Typography.h2, color: c.text, textAlign: 'center', marginBottom: Spacing.sm },
    gateSubtitle: {
      ...Typography.body, color: c.textSecondary,
      textAlign: 'center', lineHeight: 24, marginBottom: Spacing.xl,
    },
    gateButton: {
      backgroundColor: c.gold, borderRadius: Radius.full,
      paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
    },
    gateButtonText: { ...Typography.bodyBold, color: c.text },

    expiryBanner: {
      backgroundColor: c.goldLight,
      borderBottomWidth: 1,
      borderBottomColor: c.gold,
      padding: Spacing.sm,
    },
    expiryBannerTitle: { ...Typography.caption, color: c.warning },
    expiryChip: {
      backgroundColor: c.surface, borderRadius: Radius.sm,
      paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
      marginRight: Spacing.sm, borderWidth: 1, borderColor: c.border,
      minWidth: 72, alignItems: 'center',
    },
    expiryChipName: { ...Typography.caption, color: c.text },
    expiryChipDays: { ...Typography.caption },

    makeFromThis: {
      flexDirection: 'row',
      alignItems:    'center',
      backgroundColor: c.overlayLight,
      paddingVertical:   Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      gap: Spacing.sm,
    },
    makeFromThisEmoji: { fontSize: 18 },
    makeFromThisText:  { ...Typography.smallBold, color: c.primary },

    filterBar:        { flexGrow: 0, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
    filterBarContent: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, gap: Spacing.sm },
    filterTab: {
      paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
      borderRadius: Radius.full, backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border,
    },
    filterTabActive:     { backgroundColor: c.primary, borderColor: c.primary },
    filterTabCustom:     { borderStyle: 'dashed' },
    filterTabText:       { ...Typography.small, color: c.text },
    filterTabTextActive: { color: c.textLight },
    filterTabAdd: {
      paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
      borderRadius: Radius.full, backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border, borderStyle: 'dashed',
    },
    filterTabAddText: { ...Typography.small, color: c.textSecondary },

    itemCount: { ...Typography.caption, color: c.textSecondary, margin: Spacing.sm, marginBottom: 0 },

    listContent:      { padding: Spacing.md, paddingBottom: 100 },
    listContentEmpty: { flexGrow: 1 },

    emptyState: {
      flex: 1, alignItems: 'center', justifyContent: 'center',
      paddingVertical: Spacing.xxl, gap: Spacing.sm,
    },
    emptyEmoji:    { fontSize: 48 },
    emptyTitle:    { ...Typography.h3, color: c.text },
    emptySubtitle: {
      ...Typography.body, color: c.textSecondary,
      textAlign: 'center', maxWidth: 280, lineHeight: 22,
    },

    scanningOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'center', alignItems: 'center', gap: Spacing.md,
    },
    scanningText: { ...Typography.bodyBold, color: c.textLight },

    fabContainer: {
      position: 'absolute', bottom: Spacing.xl,
      left: Spacing.md, right: Spacing.md, alignItems: 'center',
    },
    fab: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
      borderRadius: Radius.full, gap: Spacing.sm, ...Shadows.lg,
    },
    fabDisabled: { opacity: 0.6 },
    fabIcon:     { fontSize: 18, color: c.textLight },
    fabText:     { ...Typography.bodyBold, color: c.textLight },
  });
}

function createItemStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      flexDirection: 'row', alignItems: 'center',
      backgroundColor: c.surface, borderRadius: Radius.md,
      padding: Spacing.sm, gap: Spacing.sm, ...Shadows.sm,
    },
    qty: {
      width: 48, alignItems: 'center',
      backgroundColor: c.background,
      borderRadius: Radius.sm, paddingVertical: Spacing.xs,
    },
    qtyNumber: { ...Typography.bodyBold, color: c.text },
    qtyUnit:   { ...Typography.caption, color: c.textSecondary },
    info:      { flex: 1 },
    name:      { ...Typography.body, color: c.text },
    shelf:     { ...Typography.caption, color: c.textSecondary },
    expiry: {
      paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.full,
    },
    expiryText: { ...Typography.caption },
    staple:     { fontSize: 14, color: c.gold },
  });
}

function createFormStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingHorizontal: Spacing.md, paddingBottom: Spacing.md,
      backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border,
    },
    title:  { ...Typography.h3, color: c.text },
    cancel: { ...Typography.body, color: c.textSecondary },
    save:   { ...Typography.bodyBold, color: c.primary },
    headerBtn: {
      minHeight: 44,
      minWidth:  44,
      justifyContent: 'center',
      alignItems:     'center',
      paddingHorizontal: Spacing.xs,
    },
    content:{ padding: Spacing.md, paddingBottom: Spacing.xxl },
    label: {
      ...Typography.smallBold, color: c.textSecondary,
      letterSpacing: 0.5, marginBottom: Spacing.xs, marginTop: Spacing.sm,
    },
    input: {
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      padding: Spacing.sm, ...Typography.body, color: c.text, backgroundColor: c.surface,
    },
    row: { flexDirection: 'row', gap: Spacing.md },
    chip: {
      paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
      borderRadius: Radius.full, backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border, marginRight: Spacing.sm, marginBottom: Spacing.xs,
    },
    chipActive:     { backgroundColor: c.primary, borderColor: c.primary },
    chipText:       { ...Typography.small, color: c.text },
    chipTextActive: { color: c.textLight },
    chipAdd: {
      paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
      borderRadius: Radius.full, backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border, borderStyle: 'dashed',
      marginRight: Spacing.sm, marginBottom: Spacing.xs,
    },
    chipAddText: { ...Typography.small, color: c.textSecondary },
    toggleRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      backgroundColor: c.background, borderRadius: Radius.md,
      padding: Spacing.md, borderWidth: 1, borderColor: c.border, marginTop: Spacing.md,
    },
    toggleRowActive: { borderColor: c.primary, backgroundColor: c.overlayLight },
    toggleLabel:     { ...Typography.body, color: c.text },
    toggleSub:       { ...Typography.caption, color: c.textSecondary, marginTop: 2 },
    toggle: {
      width: 44, height: 24, borderRadius: 12,
      backgroundColor: c.border, justifyContent: 'center', padding: 2,
    },
    toggleOn:      { backgroundColor: c.primary },
    toggleThumb:   { width: 20, height: 20, borderRadius: 10, backgroundColor: c.textLight },
    toggleThumbOn: { alignSelf: 'flex-end' },

    dateField: {
      flexDirection:   'row',
      alignItems:      'center',
      justifyContent:  'space-between',
      borderWidth:     1,
      borderColor:     c.border,
      borderRadius:    Radius.md,
      padding:         Spacing.sm,
      backgroundColor: c.surface,
      minHeight:       44,
    },
    dateText:        { ...Typography.body, color: c.text },
    datePlaceholder: { ...Typography.body, color: c.textSecondary },
    dateClear:       { ...Typography.body, color: c.textSecondary, paddingHorizontal: Spacing.xs },
    dateChevron:     { fontSize: 16 },

    iosPickerWrap: {
      backgroundColor: c.surface,
      borderRadius:    Radius.lg,
      borderWidth:     1,
      borderColor:     c.border,
      marginTop:       Spacing.xs,
      overflow:        'hidden',
    },
    iosPickerDone: {
      alignItems:      'center',
      paddingVertical: Spacing.sm,
      borderTopWidth:  1,
      borderTopColor:  c.border,
    },
    iosPickerDoneText: { ...Typography.bodyBold, color: c.primary },
  });
}

function createScanStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop:     { flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: c.surface, borderTopLeftRadius: Radius.xl,
      borderTopRightRadius: Radius.xl, padding: Spacing.lg, paddingBottom: Spacing.xxl,
    },
    handle:        { width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, alignSelf: 'center', marginBottom: Spacing.md },
    title:         { ...Typography.h2, color: c.text, textAlign: 'center' },
    subtitle:      { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.sm },
    locationLabel: { ...Typography.smallBold, color: c.textSecondary, letterSpacing: 0.5, marginBottom: Spacing.xs },
    locChip: {
      paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs,
      borderRadius: Radius.full, backgroundColor: c.background,
      borderWidth: 1, borderColor: c.border, marginRight: Spacing.sm,
    },
    locChipActive:     { backgroundColor: c.primary, borderColor: c.primary },
    locChipText:       { ...Typography.small, color: c.text },
    locChipTextActive: { color: c.textLight },
    item: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
      paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: c.border,
    },
    itemDeselected: { opacity: 0.4 },
    itemCheck:      { fontSize: 20 },
    itemName:       { ...Typography.body, color: c.text },
    itemMeta:       { ...Typography.caption, color: c.textSecondary },
    confirmBtn: {
      backgroundColor: c.primary, borderRadius: Radius.full,
      paddingVertical: Spacing.md, alignItems: 'center',
      marginTop: Spacing.lg, minHeight: 52, justifyContent: 'center',
    },
    confirmBtnDisabled: { opacity: 0.5 },
    confirmBtnText:     { ...Typography.bodyBold, color: c.textLight },
    cancelBtn:          { alignItems: 'center', paddingVertical: Spacing.sm },
    cancelBtnText:      { ...Typography.body, color: c.textSecondary },
  });
}

function createAddLocStyles(c: ThemeColors) {
  return StyleSheet.create({
    card: {
      width: '85%', backgroundColor: c.surface,
      borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.md,
      ...Shadows.lg,
    },
    title:        { ...Typography.h3, color: c.text, textAlign: 'center' },
    input: {
      borderWidth: 1, borderColor: c.border, borderRadius: Radius.md,
      padding: Spacing.sm, ...Typography.body, color: c.text, backgroundColor: c.background,
    },
    buttons:      { flexDirection: 'row', gap: Spacing.md },
    btnCancel: {
      flex: 1, paddingVertical: Spacing.sm, borderRadius: Radius.md,
      borderWidth: 1, borderColor: c.border, alignItems: 'center',
    },
    btnCancelText: { ...Typography.body, color: c.textSecondary },
    btnAdd: {
      flex: 1, paddingVertical: Spacing.sm, borderRadius: Radius.md,
      backgroundColor: c.primary, alignItems: 'center',
    },
    btnAddText: { ...Typography.bodyBold, color: c.textLight },
  });
}

function createBarcodeStyles(c: ThemeColors) {
  return StyleSheet.create({
    // Camera overlay — background is always black
    container: {
      flex: 1,
      backgroundColor: '#000',
      justifyContent: 'center',
      alignItems: 'center',
    },
    overlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'space-between',
    },
    topBar: {
      paddingHorizontal: Spacing.lg,
      alignItems: 'flex-start',
    },
    closePill: {
      backgroundColor: 'rgba(0,0,0,0.55)',
      paddingHorizontal: Spacing.md,
      paddingVertical:   Spacing.sm,
      borderRadius: Radius.full,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.3)',
      minHeight: 44,
      justifyContent: 'center',
    },
    closePillText: {
      ...Typography.smallBold,
      color: c.textLight,
    },
    frame: {
      width: 240,
      height: 160,
      alignSelf: 'center',
      borderWidth: 2,
      borderColor: c.textLight,
      borderRadius: Radius.md,
      backgroundColor: 'transparent',
    },
    hint: {
      paddingBottom: 80,
      alignItems: 'center',
      gap: Spacing.sm,
    },
    hintText: {
      ...Typography.body,
      color: c.textLight,
      textAlign: 'center',
      textShadowColor: 'rgba(0,0,0,0.8)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 3,
    },
    retryBtn: {
      backgroundColor: c.primary,
      paddingHorizontal: Spacing.lg,
      paddingVertical: Spacing.sm,
      borderRadius: Radius.full,
      marginTop: Spacing.xs,
    },
    retryBtnText: { ...Typography.smallBold, color: c.textLight },

    permTitle:    { ...Typography.h2, color: c.text, textAlign: 'center', marginBottom: Spacing.sm },
    permSubtitle: { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.xl },
    permBtn: {
      backgroundColor: c.primary,
      borderRadius: Radius.full,
      paddingHorizontal: Spacing.xl,
      paddingVertical: Spacing.md,
      marginBottom: Spacing.md,
    },
    permBtnText: { ...Typography.bodyBold, color: c.textLight },
    closeBtn:    { alignItems: 'center', paddingVertical: Spacing.sm },
    closeBtnText: { ...Typography.body, color: c.textSecondary },
  });
}
