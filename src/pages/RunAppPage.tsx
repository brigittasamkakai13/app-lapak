import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DemoTopBanner } from '../components/DemoTopBanner';
import { SweetPaywallModal } from '../components/SweetPaywallModal';
import { useAuth } from '../context/AuthContext';
import type { LaunchResponse } from '../types/app';

const FINGERPRINT_KEY = 'applapak_device_fp_v1';

function getBrowserDeviceFingerprint(): string {
  try {
    let existing = window.localStorage.getItem(FINGERPRINT_KEY);
    if (!existing) {
      const raw = `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone}|${Math.random().toString(36).slice(2, 10)}`;
      existing = 'fp_' + btoa(unescape(encodeURIComponent(raw))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
      window.localStorage.setItem(FINGERPRINT_KEY, existing);
    }
    return existing;
  } catch {
    return 'fp_fallback_device';
  }
}

export function RunAppPage() {
  const { slug } = useParams();
  const { buyerToken, adminToken } = useAuth();
  const [launchData, setLaunchData] = useState<LaunchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallFeature, setPaywallFeature] = useState('Fitur Full Version');

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);

    const token = buyerToken || adminToken;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    fetch('/api/apps/launch', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        appSlug: slug,
        deviceFingerprint: getBrowserDeviceFingerprint(),
      }),
    })
      .then(async (res) => {
        const json = (await res.json()) as LaunchResponse & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Gagal menjalankan aplikasi.');
        return json;
      })
      .then((data) => {
        if (active) {
          setLaunchData(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal meluncurkan workspace.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [slug, buyerToken, adminToken]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; featureName?: string } | null;
      if (data?.type === 'TRIGGER_PAYWALL') {
        setPaywallFeature(data.featureName || 'Fitur Full Version');
        setPaywallOpen(true);
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF9] text-sm font-semibold text-[#8C6D78]">
        Menyiapkan ruang kerja aplikasi...
      </div>
    );
  }

  if (error || !launchData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDF9] p-6 text-center">
        <p className="text-base font-bold text-[#D92B4B]">{error || 'Aplikasi tidak ditemukan.'}</p>
        <Link to="/" className="mt-4 rounded-full bg-[#D92B4B] px-5 py-2 text-xs font-bold text-white">
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const entryBase = launchData.app.app_entry_url || `/embedded-app/${launchData.app.slug}`;
  const separator = entryBase.includes('?') ? '&' : '?';
  const iframeSrc = `${entryBase}${separator}token=${encodeURIComponent(launchData.launch_token)}`;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#FFFDF9]">
      <DemoTopBanner
        appSlug={launchData.app.slug}
        appTitle={launchData.app.title}
        isFull={launchData.is_full}
        bannerText={launchData.app.demo_limits.demo_banner_text}
        licenseKey={launchData.license_key}
      />

      <main className="relative flex-1 overflow-hidden">
        <iframe
          key={iframeSrc}
          src={iframeSrc}
          title={`Workspace ${launchData.app.title}`}
          className="h-full w-full border-0"
        />
      </main>

      <SweetPaywallModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        app={launchData.app}
        featureName={paywallFeature}
      />
    </div>
  );
}
