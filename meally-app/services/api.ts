import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  User, MealPlan, GenerateMealPlanRequest, MealSuggestion, SuggestMealsRequest,
  Recipe, CreateRecipeRequest,
  ShoppingItem, ShoppingCategory,
  InventoryItem, AddInventoryItemRequest, BarcodeResult, PhotoScanResult, ReceiptScanResult,
  MealHistoryEntry,
  HouseholdMember,
  ApiResponse
} from '../types';

// ─── CONFIG ────────────────────────────────────────────────────────────────────

const API_BASE_URL = 'https://dtdtr5vwce.execute-api.us-east-1.amazonaws.com/Prod';
const AUTH_TOKEN_KEY = 'meally_auth_token';

// ─── CORE REQUEST HELPER ───────────────────────────────────────────────────────

async function request<T>(
  method: string,
  path: string,
  body?: object
): Promise<ApiResponse<T>> {
  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = token;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const statusCode = response.status;

    // 204 No Content — no body to parse
    if (statusCode === 204) {
      return { data: null, error: null, statusCode };
    }

    const json = await response.json();

    if (!response.ok) {
      return { data: null, error: json.error || 'Unknown error', statusCode };
    }

    return { data: json as T, error: null, statusCode };
  } catch (err: any) {
    return { data: null, error: err.message || 'Network error', statusCode: 0 };
  }
}

// ─── AUTH HELPERS ──────────────────────────────────────────────────────────────

export async function setAuthToken(token: string): Promise<void> {
  await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
}

export async function clearAuthToken(): Promise<void> {
  await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
}

export async function getAuthToken(): Promise<string | null> {
  return AsyncStorage.getItem(AUTH_TOKEN_KEY);
}

// ─── USERS ─────────────────────────────────────────────────────────────────────

export const usersApi = {
  getMe: () =>
    request<User>('GET', '/users/me'),

  updateMe: (updates: Partial<Pick<User, 'name' | 'householdSize' | 'timezone' | 'preferences' | 'storageLocations' | 'tutorialCompletedAt'>>) =>
    request<User>('PUT', '/users/me', updates),

  uploadAvatar: (imageBase64: string, mediaType: string = 'image/jpeg') =>
    request<User>('POST', '/users/me/avatar', { imageBase64, mediaType }),

  deleteMe: () =>
    request<null>('DELETE', '/users/me'),
};

// ─── MEAL PLANS ────────────────────────────────────────────────────────────────

export const mealPlansApi = {
  getCurrent: () =>
    request<MealPlan>('GET', '/meal-plans/current'),

  generate: (options?: GenerateMealPlanRequest) =>
    request<MealPlan>('POST', '/meal-plans/generate', options ?? {}),

  update: (days: Partial<Record<string, string>>) =>
    request<MealPlan>('PUT', '/meal-plans/current', days),

  regenerateDay: (day: string, slot: string) =>
    request<{ day: string; slot: string; meal: string }>('PUT', `/meal-plans/current/days/${day}`, { slot }),

  suggestMeals: (options?: SuggestMealsRequest) =>
    request<{ suggestions: MealSuggestion[]; count: number }>('POST', '/meal-plans/suggestions', options ?? {}),
};

// ─── RECIPES ───────────────────────────────────────────────────────────────────

export const recipesApi = {
  list: (params?: { type?: string; tag?: string; collection?: string }) => {
    const query = params
      ? '?' + Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&')
      : '';
    return request<Recipe[]>('GET', `/recipes${query}`);
  },

  favorites: () =>
    request<Recipe[]>('GET', '/recipes/favorites'),

  generate: (mealName: string) =>
    request<Recipe>('POST', '/recipes/generate', { mealName }),

  get: (recipeId: string) =>
    request<Recipe>('GET', `/recipes/${recipeId}`),

  create: (data: CreateRecipeRequest) =>
    request<Recipe>('POST', '/recipes', data),

  update: (recipeId: string, updates: Partial<Recipe>) =>
    request<Recipe>('PUT', `/recipes/${recipeId}`, updates),

  delete: (recipeId: string) =>
    request<null>('DELETE', `/recipes/${recipeId}`),

  calculateNutrition: (recipeId: string) =>
    request<Recipe>('POST', `/recipes/${recipeId}/nutrition`),

  instacartLink: (recipeId: string) =>
    request<{ url: string }>('POST', `/recipes/${recipeId}/instacart`, {}),
};

// ─── SHOPPING LIST ─────────────────────────────────────────────────────────────

export const shoppingListApi = {
  get: () =>
    request<ShoppingItem[]>('GET', '/shopping-list'),

  addItem: (name: string, category: ShoppingCategory = 'other') =>
    request<ShoppingItem>('POST', '/shopping-list', { name, category }),

  updateItem: (itemId: string, updates: Partial<Pick<ShoppingItem, 'checked' | 'name' | 'category'>>) =>
    request<ShoppingItem>('PUT', `/shopping-list/${itemId}`, updates),

  deleteItem: (itemId: string) =>
    request<null>('DELETE', `/shopping-list/${itemId}`),

  clear: (scope: 'checked' | 'all' | 'plan' = 'checked') =>
    request<{ deleted: number; scope: string }>('DELETE', `/shopping-list?scope=${scope}`),

  instacartLink: (scope: 'unchecked' | 'all' = 'unchecked') =>
    request<{ url: string; count: number }>('POST', '/shopping-list/instacart', { scope }),
};

// ─── INVENTORY ─────────────────────────────────────────────────────────────────

export const inventoryApi = {
  getAll: () =>
    request<InventoryItem[]>('GET', '/inventory'),

  getByLocation: (location: string) =>
    request<InventoryItem[]>('GET', `/inventory/location/${encodeURIComponent(location)}`),

  getExpiring: (days: number = 3) =>
    request<InventoryItem[]>('GET', `/inventory/expiring?days=${days}`),

  addItem: (item: AddInventoryItemRequest) =>
    request<InventoryItem>('POST', '/inventory', item),

  addBulk: (items: Partial<AddInventoryItemRequest>[], location: string) =>
    request<{ added: number; items: InventoryItem[] }>('POST', '/inventory/bulk', { items, location }),

  updateItem: (itemId: string, updates: Partial<InventoryItem>) =>
    request<InventoryItem>('PUT', `/inventory/${itemId}`, updates),

  deleteItem: (itemId: string) =>
    request<null>('DELETE', `/inventory/${itemId}`),

  lookupBarcode: (barcode: string) =>
    request<BarcodeResult>('GET', `/inventory/barcode/${barcode}`),

  scanReceipt: (imageBase64: string, mediaType: string = 'image/jpeg') =>
    request<ReceiptScanResult>('POST', '/inventory/receipt', { imageBase64, mediaType }),

  snapPhoto: (imageBase64: string, location: string, mediaType: string = 'image/jpeg') =>
    request<PhotoScanResult>('POST', '/inventory/photo', { imageBase64, location, mediaType }),
};

// ─── MEAL HISTORY ──────────────────────────────────────────────────────────────

export const mealHistoryApi = {
  get: (limit: number = 20) =>
    request<MealHistoryEntry[]>('GET', `/meal-history?limit=${limit}`),

  add: (mealName: string, mealDate?: string, recipeId?: string) =>
    request<MealHistoryEntry>('POST', '/meal-history', { mealName, mealDate, recipeId }),

  delete: (mealDate: string) =>
    request<null>('DELETE', `/meal-history/${encodeURIComponent(mealDate)}`),

  clear: () =>
    request<{ deleted: number }>('DELETE', '/meal-history'),
};

// ─── HOUSEHOLD ─────────────────────────────────────────────────────────────────

export const householdApi = {
  list: () =>
    request<HouseholdMember[]>('GET', '/household'),

  addMember: (member: Omit<HouseholdMember, 'userId' | 'memberId' | 'createdAt' | 'updatedAt'>) =>
    request<HouseholdMember>('POST', '/household', member),

  updateMember: (memberId: string, updates: Partial<HouseholdMember>) =>
    request<HouseholdMember>('PUT', `/household/${memberId}`, updates),

  deleteMember: (memberId: string) =>
    request<null>('DELETE', `/household/${memberId}`),
};
