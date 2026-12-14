export interface SavedAccount {
  id: string; // user id or provider id
  userId: string;
  name: string;
  phone: string;
  role: 'customer' | 'provider' | 'admin';
  token: string;
  providerId?: string;
  category?: string;
  vehicleNumber?: string;
  verificationStatus?: string;
  lastActiveAt: string;
}

const STORAGE_KEY = 'saarathi_saved_accounts';
const ACTIVE_ACCOUNT_KEY = 'saarathi_active_account_id';

export function getSavedAccounts(): SavedAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function saveAccount(account: SavedAccount): void {
  try {
    const accounts = getSavedAccounts();
    const index = accounts.findIndex(
      a => a.id === account.id || (a.phone === account.phone && a.role === account.role)
    );
    const updatedAccount = { ...account, lastActiveAt: new Date().toISOString() };
    if (index >= 0) {
      accounts[index] = { ...accounts[index], ...updatedAccount };
    } else {
      accounts.push(updatedAccount);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, account.id);
  } catch (e) {
    console.error('Failed to save account:', e);
  }
}

export function removeSavedAccount(accountId: string): void {
  try {
    const accounts = getSavedAccounts().filter(a => a.id !== accountId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
    if (localStorage.getItem(ACTIVE_ACCOUNT_KEY) === accountId) {
      localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
    }
  } catch (e) {
    console.error('Failed to remove account:', e);
  }
}

export function getActiveAccountId(): string | null {
  return localStorage.getItem(ACTIVE_ACCOUNT_KEY);
}

export function setActiveAccountId(accountId: string): void {
  localStorage.setItem(ACTIVE_ACCOUNT_KEY, accountId);
}

export function clearAllSavedAccounts(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
}

