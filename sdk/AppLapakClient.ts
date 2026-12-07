export interface AppLapakInitOptions {
  appSlug: string;
  apiBaseUrl?: string;
  token?: string;
  parentOrigin?: string;
  heartbeatIntervalMs?: number;
}

export interface AppLapakVerifyResult {
  valid: boolean;
  isFull: boolean;
  mode: 'demo' | 'full';
  appSlug: string;
  lockedFeatures: string[];
  expiresAt?: string | null;
}

const FINGERPRINT_KEY = 'applapak_device_fp_v1';

function getOrCreateDeviceFingerprint(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let existing = window.localStorage.getItem(FINGERPRINT_KEY);
    if (!existing) {
      const raw = `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone}|${Math.random().toString(36).slice(2, 10)}`;
      existing = 'fp_' + btoa(unescape(encodeURIComponent(raw))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
      window.localStorage.setItem(FINGERPRINT_KEY, existing);
    }
    return existing;
  } catch {
    return 'fp_memory_' + Math.random().toString(36).slice(2, 12);
  }
}

export class AppLapakClient {
  private appSlug: string;
  private apiBaseUrl: string;
  private token: string;
  private parentOrigin: string;
  private heartbeatIntervalMs: number;
  private deviceFingerprint: string;
  private fullMode = false;
  private lockedFeatures: Set<string> = new Set();
  private heartbeatTimer: number | null = null;
  private initialized = false;

  constructor(options: AppLapakInitOptions) {
    this.appSlug = options.appSlug;
    this.apiBaseUrl = (options.apiBaseUrl ?? '').replace(/\/$/, '');
    this.parentOrigin = options.parentOrigin ?? (typeof window !== 'undefined' ? window.location.origin : '*');
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 30000;
    this.deviceFingerprint = getOrCreateDeviceFingerprint();

    if (options.token) {
      this.token = options.token;
    } else if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      this.token = params.get('token') ?? '';
    } else {
      this.token = '';
    }
  }

  async init(): Promise<AppLapakVerifyResult> {
    if (!this.token) {
      this.fullMode = false;
      this.initialized = true;
      return {
        valid: false,
        isFull: false,
        mode: 'demo',
        appSlug: this.appSlug,
        lockedFeatures: [],
      };
    }

    const res = await fetch(`${this.apiBaseUrl}/api/apps/verify-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        launchToken: this.token,
        deviceFingerprint: this.deviceFingerprint,
        appSlug: this.appSlug,
      }),
    });

    if (!res.ok) {
      this.fullMode = false;
      this.initialized = true;
      return {
        valid: false,
        isFull: false,
        mode: 'demo',
        appSlug: this.appSlug,
        lockedFeatures: [],
      };
    }

    const data = (await res.json()) as AppLapakVerifyResult;
    this.fullMode = Boolean(data.valid && data.isFull);
    this.lockedFeatures = new Set(data.lockedFeatures ?? []);
    this.initialized = true;

    if (this.fullMode) {
      await this.migrateGuestProgressToCloud();
    }

    this.startHeartbeat();
    return data;
  }

  private startHeartbeat(): void {
    if (typeof window === 'undefined' || this.heartbeatTimer !== null || !this.token) {
      return;
    }
    this.heartbeatTimer = window.setInterval(() => {
      void fetch(`${this.apiBaseUrl}/api/apps/verify-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          launchToken: this.token,
          deviceFingerprint: this.deviceFingerprint,
          appSlug: this.appSlug,
        }),
      }).then(async (res) => {
        if (res.ok) {
          const data = (await res.json()) as AppLapakVerifyResult;
          this.fullMode = Boolean(data.valid && data.isFull);
          this.lockedFeatures = new Set(data.lockedFeatures ?? []);
        }
      }).catch(() => undefined);
    }, this.heartbeatIntervalMs);
  }

  destroy(): void {
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  isFull(): boolean {
    return this.fullMode;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  isFeatureLocked(featureKey: string): boolean {
    if (this.fullMode) return false;
    return this.lockedFeatures.has(featureKey);
  }

  openPaywall(featureName: string, featureKey?: string): void {
    if (typeof window === 'undefined') return;
    const payload = {
      type: 'TRIGGER_PAYWALL',
      appSlug: this.appSlug,
      featureName,
      featureKey: featureKey ?? featureName,
    };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, this.parentOrigin);
    } else {
      window.postMessage(payload, window.location.origin);
    }
  }

  guard<T>(featureKey: string, displayName: string, actionFn: () => T): T | undefined {
    if (this.isFeatureLocked(featureKey)) {
      this.openPaywall(displayName, featureKey);
      return undefined;
    }
    return actionFn();
  }

  private getGuestStorageKey(storageKey: string): string {
    return `applapak_demo_progress_${this.appSlug}_${storageKey}`;
  }

  async saveProgress<T>(dataPayload: T, storageKey = 'default_state'): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(this.getGuestStorageKey(storageKey), JSON.stringify(dataPayload));
      } catch {
        // ignore storage quota errors
      }
    }

    if (!this.token) return;

    try {
      await fetch(`${this.apiBaseUrl}/api/apps/storage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          launchToken: this.token,
          appSlug: this.appSlug,
          storageKey,
          dataPayload,
        }),
      });
    } catch {
      // keep local copy if offline
    }
  }

  async loadProgress<T>(storageKey = 'default_state'): Promise<T | null> {
    if (this.token) {
      try {
        const res = await fetch(`${this.apiBaseUrl}/api/apps/storage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'load',
            launchToken: this.token,
            appSlug: this.appSlug,
            storageKey,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { dataPayload: T | null };
          if (json.dataPayload !== null && json.dataPayload !== undefined) {
            return json.dataPayload;
          }
        }
      } catch {
        // fallback to guest localStorage
      }
    }

    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(this.getGuestStorageKey(storageKey));
        if (raw) {
          return JSON.parse(raw) as T;
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  private async migrateGuestProgressToCloud(storageKey = 'default_state'): Promise<void> {
    if (typeof window === 'undefined' || !this.token) return;
    try {
      const raw = window.localStorage.getItem(this.getGuestStorageKey(storageKey));
      if (!raw) return;
      const guestData = JSON.parse(raw);

      const cloudRes = await fetch(`${this.apiBaseUrl}/api/apps/storage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'load',
          launchToken: this.token,
          appSlug: this.appSlug,
          storageKey,
        }),
      });

      const cloudJson = cloudRes.ok ? ((await cloudRes.json()) as { dataPayload: unknown }) : { dataPayload: null };
      if (!cloudJson.dataPayload) {
        await fetch(`${this.apiBaseUrl}/api/apps/storage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save',
            launchToken: this.token,
            appSlug: this.appSlug,
            storageKey,
            dataPayload: guestData,
          }),
        });
      }
    } catch {
      // non-fatal migration error
    }
  }

  createAutoSaver<T>(delayMs = 500, storageKey = 'default_state'): (payload: T) => void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    return (payload: T) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void this.saveProgress(payload, storageKey);
      }, delayMs);
    };
  }
}
