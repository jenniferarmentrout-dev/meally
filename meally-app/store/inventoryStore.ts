import { create } from 'zustand';
import { InventoryItem, AddInventoryItemRequest, InventoryLocation } from '../types';
import { inventoryApi } from '../services/api';
import { scheduleExpiryWarning, cancelExpiryWarning } from '../utils/notifications';

// ─── STATE SHAPE ───────────────────────────────────────────────────────────────

interface InventoryState {
  items:          InventoryItem[];
  expiringItems:  InventoryItem[];
  isLoading:      boolean;
  isScanning:     boolean;
  error:          string | null;

  // Actions
  fetchAll:        () => Promise<void>;
  fetchExpiring:   (days?: number) => Promise<void>;
  addItem:         (item: AddInventoryItemRequest) => Promise<void>;
  addBulk:         (items: Partial<AddInventoryItemRequest>[], location: string) => Promise<void>;
  updateItem:      (itemId: string, updates: Partial<InventoryItem>) => Promise<void>;
  deleteItem:      (itemId: string) => Promise<void>;
  lookupBarcode:   (barcode: string) => Promise<any>;
  scanReceipt:     (imageBase64: string, mediaType?: string) => Promise<any>;
  snapPhoto:       (imageBase64: string, location: string, mediaType?: string) => Promise<any>;
  clearError:      () => void;
}

// ─── STORE ─────────────────────────────────────────────────────────────────────

export const useInventoryStore = create<InventoryState>((set, get) => ({
  items:         [],
  expiringItems: [],
  isLoading:     false,
  isScanning:    false,
  error:         null,

  // ── Fetch all inventory ─────────────────────────────────────────────────────
  fetchAll: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await inventoryApi.getAll();
      if (error) throw new Error(error);
      set({ items: data ?? [] });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load inventory' });
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Fetch expiring items ────────────────────────────────────────────────────
  fetchExpiring: async (days = 3) => {
    try {
      const { data, error } = await inventoryApi.getExpiring(days);
      if (error) throw new Error(error);
      set({ expiringItems: data ?? [] });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load expiring items' });
    }
  },

  // ── Add single item ─────────────────────────────────────────────────────────
  addItem: async (item) => {
    set({ error: null });
    try {
      const { data, error } = await inventoryApi.addItem(item);
      if (error) throw new Error(error);
      if (data) {
        set((state) => ({ items: [...state.items, data] }));
        // Schedule an expiry warning if an expiry date was provided
        if (data.expiryDate) {
          scheduleExpiryWarning(data.itemId, data.name, data.expiryDate).catch(() => {});
        }
      }
    } catch (err: any) {
      set({ error: err.message || 'Failed to add item' });
      throw err;
    }
  },

  // ── Add bulk items (after receipt/photo confirmation) ───────────────────────
  addBulk: async (items, location) => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await inventoryApi.addBulk(items, location);
      if (error) throw new Error(error);
      await get().fetchAll(); // Refresh full list after bulk add
    } catch (err: any) {
      set({ error: err.message || 'Failed to add items' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Update item ─────────────────────────────────────────────────────────────
  updateItem: async (itemId, updates) => {
    set({ error: null });
    try {
      const { data, error } = await inventoryApi.updateItem(itemId, updates);
      if (error) throw new Error(error);
      if (data) {
        set((state) => ({
          items: state.items.map((i) => i.itemId === itemId ? data : i)
        }));
        // Re-schedule or cancel expiry warning when expiry date changes
        if ('expiryDate' in updates) {
          if (data.expiryDate) {
            scheduleExpiryWarning(itemId, data.name, data.expiryDate).catch(() => {});
          } else {
            cancelExpiryWarning(itemId).catch(() => {});
          }
        }
      }
    } catch (err: any) {
      set({ error: err.message || 'Failed to update item' });
      throw err;
    }
  },

  // ── Delete item ─────────────────────────────────────────────────────────────
  deleteItem: async (itemId) => {
    // Optimistic update
    set((state) => ({ items: state.items.filter((i) => i.itemId !== itemId) }));
    cancelExpiryWarning(itemId).catch(() => {}); // Clean up any scheduled warning
    try {
      const { error } = await inventoryApi.deleteItem(itemId);
      if (error) throw new Error(error);
    } catch (err: any) {
      set({ error: err.message || 'Failed to delete item' });
      await get().fetchAll(); // Restore on failure
    }
  },

  // ── Barcode lookup ──────────────────────────────────────────────────────────
  // Returns product info for the UI to display — does NOT add to inventory.
  lookupBarcode: async (barcode) => {
    set({ isScanning: true, error: null });
    try {
      const { data, error } = await inventoryApi.lookupBarcode(barcode);
      if (error) throw new Error(error);
      return data;
    } catch (err: any) {
      set({ error: err.message || 'Barcode lookup failed' });
      return null;
    } finally {
      set({ isScanning: false });
    }
  },

  // ── Receipt scan ────────────────────────────────────────────────────────────
  // Returns extracted items for confirmation — does NOT add to inventory.
  scanReceipt: async (imageBase64, mediaType = 'image/jpeg') => {
    set({ isScanning: true, error: null });
    try {
      const { data, error } = await inventoryApi.scanReceipt(imageBase64, mediaType);
      if (error) throw new Error(error);
      return data;
    } catch (err: any) {
      set({ error: err.message || 'Receipt scan failed' });
      return null;
    } finally {
      set({ isScanning: false });
    }
  },

  // ── Photo snap ──────────────────────────────────────────────────────────────
  // Returns identified items for confirmation — does NOT add to inventory.
  snapPhoto: async (imageBase64, location, mediaType = 'image/jpeg') => {
    set({ isScanning: true, error: null });
    try {
      const { data, error } = await inventoryApi.snapPhoto(imageBase64, location, mediaType);
      if (error) throw new Error(error);
      return data;
    } catch (err: any) {
      set({ error: err.message || 'Photo scan failed' });
      return null;
    } finally {
      set({ isScanning: false });
    }
  },

  clearError: () => set({ error: null }),
}));

// ─── SELECTORS ─────────────────────────────────────────────────────────────────

export const useItemsByLocation = (location: InventoryLocation) =>
  useInventoryStore((state) =>
    state.items.filter((i) => i.location === location)
  );

export const useExpiringCount = () =>
  useInventoryStore((state) => state.expiringItems.length);
