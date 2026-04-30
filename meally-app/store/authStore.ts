import { create } from 'zustand';
import { User } from '../types';
import { signIn, signOut, signUp, confirmSignUp, isAuthenticated, refreshSession } from '../services/auth';
import { usersApi } from '../services/api';

// ─── STATE SHAPE ───────────────────────────────────────────────────────────────

interface AuthState {
  user:               User | null;
  isAuthenticated:    boolean;
  isLoading:          boolean;
  error:              string | null;
  // Set to true after a real login/verify — cleared once _layout.tsx acts on it.
  // Prevents the onboarding redirect from firing again on hot reloads or app restarts.
  pendingOnboardingCheck: boolean;

  // Actions
  initialize:      () => Promise<void>;
  login:           (email: string, password: string) => Promise<void>;
  register:        (email: string, password: string, name: string) => Promise<void>;
  verify:          (email: string, code: string) => Promise<void>;
  logout:          () => Promise<void>;
  updateUser:      (updates: Partial<User>) => Promise<void>;
  clearError:      () => void;
  clearPendingOnboardingCheck: () => void;
}

// ─── STORE ─────────────────────────────────────────────────────────────────────

export const useAuthStore = create<AuthState>((set, get) => ({
  user:                    null,
  isAuthenticated:         false,
  isLoading:               true,   // true on launch while we check session
  error:                   null,
  pendingOnboardingCheck:  false,

  // ── Initialize ──────────────────────────────────────────────────────────────
  // Called once on app launch. Refreshes the Cognito session and loads the
  // user profile if already logged in. Does NOT trigger an onboarding check —
  // that only happens after an explicit login.
  initialize: async () => {
    set({ isLoading: true, error: null });
    try {
      const authenticated = await isAuthenticated();
      if (authenticated) {
        const { data: user } = await usersApi.getMe();
        set({ user, isAuthenticated: true });
      } else {
        set({ user: null, isAuthenticated: false });
      }
    } catch {
      set({ user: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Login ───────────────────────────────────────────────────────────────────
  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      await signIn(email, password);
      const { data: user, error } = await usersApi.getMe();
      if (error || !user) throw new Error(error || 'Failed to load user profile');
      // pendingOnboardingCheck signals _layout.tsx to decide onboarding vs tabs
      set({ user, isAuthenticated: true, pendingOnboardingCheck: true });
    } catch (err: any) {
      set({ error: err.message || 'Login failed' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Register ────────────────────────────────────────────────────────────────
  register: async (email, password, name) => {
    set({ isLoading: true, error: null });
    try {
      await signUp(email, password, name);
    } catch (err: any) {
      set({ error: err.message || 'Registration failed' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Verify ──────────────────────────────────────────────────────────────────
  // Confirms email — also triggers onboarding check since this completes signup.
  verify: async (email, code) => {
    set({ isLoading: true, error: null });
    try {
      await confirmSignUp(email, code);
      // After verification the user will log in, which sets pendingOnboardingCheck.
    } catch (err: any) {
      set({ error: err.message || 'Verification failed' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Logout ──────────────────────────────────────────────────────────────────
  logout: async () => {
    set({ isLoading: true, error: null });
    try {
      await signOut();
      set({ user: null, isAuthenticated: false, pendingOnboardingCheck: false });
    } catch (err: any) {
      set({ error: err.message || 'Logout failed' });
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Update User ─────────────────────────────────────────────────────────────
  updateUser: async (updates) => {
    set({ isLoading: true, error: null });
    try {
      const { data: user, error } = await usersApi.updateMe(updates);
      if (error || !user) throw new Error(error || 'Failed to update profile');
      set({ user });
    } catch (err: any) {
      set({ error: err.message || 'Update failed' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Clear Error ─────────────────────────────────────────────────────────────
  clearError: () => set({ error: null }),

  // ── Clear onboarding check flag ─────────────────────────────────────────────
  clearPendingOnboardingCheck: () => set({ pendingOnboardingCheck: false }),
}));

// ─── SELECTORS ─────────────────────────────────────────────────────────────────

export const useIsGold = () =>
  useAuthStore((state) => {
    const user = state.user;
    if (!user) return false;

    const now = new Date().toISOString();

    // Comp account — check expiry if set
    if (user.compAccount) {
      if (!user.compExpiry) return true;          // permanent comp
      return now <= user.compExpiry;              // time-limited comp
    }

    // Paid subscription
    if (user.subscriptionTier === 'gold') return true;

    return false;
  });

export const useUser = () => useAuthStore((state) => state.user);
