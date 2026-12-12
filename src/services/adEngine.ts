import { collection, doc, increment, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirestoreSyncServices } from './firestoreSync';

export interface AdDisplaySettings {
  globalAdsEnabled: boolean;
  hideForProUsers: boolean;
  maxAdsPerPage: number;
  scrollAdLimit: number;
  autoRotateSeconds: number;
}

export const DEFAULT_AD_SETTINGS: AdDisplaySettings = {
  globalAdsEnabled: true,
  hideForProUsers: true,
  maxAdsPerPage: 2,
  scrollAdLimit: 5,
  autoRotateSeconds: 6,
};

export interface UnifiedAdCampaign {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  badgeText: string;
  ctaText: string;
  targetUrl: string;
  placements: string[];
  active: boolean;
  priority: number;
  impressions: number;
  clicks: number;
}

export function subscribeToAdDisplaySettings(
  onSettings: (settings: AdDisplaySettings) => void
): () => void {
  const services = getFirestoreSyncServices();
  if (!services) return () => {};
  return onSnapshot(
    doc(services.db, 'system_config', 'ad_settings'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onSettings({
        globalAdsEnabled: d.globalAdsEnabled !== false,
        hideForProUsers: d.hideForProUsers !== false,
        maxAdsPerPage: Math.max(1, Number(d.maxAdsPerPage || 2)),
        scrollAdLimit: Math.max(1, Number(d.scrollAdLimit || 5)),
        autoRotateSeconds: Math.max(0, Number(d.autoRotateSeconds ?? 6)),
      });
    },
    () => {}
  );
}

export function subscribeToUnifiedAds(
  onAds: (ads: UnifiedAdCampaign[]) => void
): () => void {
  const services = getFirestoreSyncServices();
  if (!services) return () => {};
  return onSnapshot(
    collection(services.db, 'ads'),
    (snap) => {
      const list: UnifiedAdCampaign[] = snap.docs
        .map((d) => {
          const data = d.data();
          const rawPlacements: string[] = Array.isArray(data.placements)
            ? data.placements
            : Array.isArray(data.zones)
            ? data.zones
            : data.placement
            ? [String(data.placement)]
            : data.zone
            ? [String(data.zone)]
            : ['desktop_sidebar'];

          return {
            id: d.id,
            title: String(data.title || 'Sponsored'),
            description: String(data.description || data.body || ''),
            thumbnailUrl: String(data.thumbnailUrl || data.imageUrl || ''),
            badgeText: String(data.badgeText || 'SPONSORED'),
            ctaText: String(data.ctaText || data.ctaLabel || 'Explore Now'),
            targetUrl: String(data.targetUrl || 'https://deedoxstudio.com'),
            placements: rawPlacements,
            active: data.active !== false && data.isActive !== false,
            priority: Number(data.priority || 99),
            impressions: Number(data.impressions || 0),
            clicks: Number(data.clicks || 0),
          };
        })
        .filter((a) => a.active)
        .sort((a, b) => a.priority - b.priority);
      onAds(list);
    },
    () => {}
  );
}

export async function trackAdClickInFirestore(adId: string): Promise<void> {
  const services = getFirestoreSyncServices();
  if (!services || !adId || adId.startsWith('deedox-') || adId === 'custom-sponsor-ad') return;
  try {
    await setDoc(
      doc(services.db, 'ads', adId),
      { clicks: increment(1) },
      { merge: true }
    );
  } catch {
    // Ignore if unauthenticated visitor
  }
}
