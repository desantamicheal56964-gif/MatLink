import { supabase, isSupabaseConfigured } from './supabase';
import {
  UserProfile,
  ConstructionSite,
  MaterialListing,
  PurchaseRequest,
  Transaction,
  NotificationItem,
  PlatformMetrics,
  MaterialCategory,
  SellerPublicProfile,
} from '../types';

export { supabase, isSupabaseConfigured };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (val?: string | null): boolean => Boolean(val && UUID_REGEX.test(val));

// Allowed image types and size cap for client validation before upload
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);
const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

// ============================================================================
// DEFAULT LOCAL PROFILES & SITES (Used ONLY when not signed into Supabase Auth)
// No dummy materials are seeded — Seller & Buyer always share one central store.
// ============================================================================
const INITIAL_USERS: UserProfile[] = [
  {
    id: 'usr_patil',
    email: 'rajesh.patil@kumarproperties.in',
    full_name: 'Rajesh Patil',
    phone_number: '+91 98220 11442',
    user_type: 'seller',
    company_name: 'Kumar Properties Pune',
    location: 'Hinjawadi, Pune',
    business_address: 'Plot 42, Rajiv Gandhi Infotech Park, Hinjawadi Phase 3, Pune 411057',
    avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    is_verified: true,
    created_at: '2026-09-12T10:00:00Z',
  },
  {
    id: 'usr_kulkarni',
    email: 'amit.kulkarni@rohaninfra.com',
    full_name: 'Amit Kulkarni',
    phone_number: '+91 94223 99881',
    user_type: 'both',
    company_name: 'Rohan Builders & Infra',
    location: 'Kharadi, Pune',
    business_address: 'Near World Trade Center, Kharadi Bypass Rd, Pune 411014',
    avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    is_verified: true,
    created_at: '2026-09-15T11:30:00Z',
  },
  {
    id: 'usr_deshmukh',
    email: 'sunita.deshmukh@greenbrick.org',
    full_name: 'Sunita Deshmukh',
    phone_number: '+91 99234 55667',
    user_type: 'buyer',
    company_name: 'Deshmukh Eco-Contractors',
    location: 'Baner, Pune',
    business_address: 'Office 12, Baner High Street, Pune 411045',
    avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    is_verified: true,
    created_at: '2026-09-20T14:15:00Z',
  },
  {
    id: 'usr_shinde',
    email: 'vikram.shinde@shindeconstructions.in',
    full_name: 'Vikram Shinde',
    phone_number: '+91 98901 23456',
    user_type: 'seller',
    company_name: 'Shinde Infrastructure Ltd',
    location: 'Wakad, Pune',
    business_address: 'Datta Mandir Rd, Shankar Kalat Nagar, Wakad, Pune 411057',
    avatar_url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    is_verified: true,
    created_at: '2026-10-01T09:00:00Z',
  },
];

const INITIAL_SITES: ConstructionSite[] = [
  {
    id: 'site_hinjawadi',
    name: 'Hinjawadi IT Park Phase 3 Commercial Tower',
    developer_name: 'Kumar Properties Pune',
    address: 'Plot 42, Rajiv Gandhi Infotech Park, Hinjawadi Phase 3',
    area: 'Hinjawadi',
    city: 'Pune',
    latitude: 18.5913,
    longitude: 73.6983,
    status: 'active',
    seller_id: 'usr_patil',
    contact_person: 'Rajesh Patil',
    contact_phone: '+91 98220 11442',
    total_listings_count: 0,
  },
  {
    id: 'site_kharadi',
    name: 'Kharadi EON Gateway Towers',
    developer_name: 'Rohan Builders & Infra',
    address: 'Near World Trade Center, Kharadi Bypass Rd',
    area: 'Kharadi',
    city: 'Pune',
    latitude: 18.5514,
    longitude: 73.9535,
    status: 'active',
    seller_id: 'usr_kulkarni',
    contact_person: 'Amit Kulkarni',
    contact_phone: '+91 94223 99881',
    total_listings_count: 0,
  },
  {
    id: 'site_wakad',
    name: 'Wakad Green Valley Heights',
    developer_name: 'Shinde Infrastructure Ltd',
    address: 'Datta Mandir Rd, Shankar Kalat Nagar, Wakad',
    area: 'Wakad',
    city: 'Pune',
    latitude: 18.5987,
    longitude: 73.7629,
    status: 'active',
    seller_id: 'usr_shinde',
    contact_person: 'Vikram Shinde',
    contact_phone: '+91 98901 23456',
    total_listings_count: 0,
  },
  {
    id: 'site_baner',
    name: 'Baner High Street Commercial Hub',
    developer_name: 'Kumar Properties Pune',
    address: 'Baner - Pashan Link Rd, Baner',
    area: 'Baner',
    city: 'Pune',
    latitude: 18.559,
    longitude: 73.7868,
    status: 'active',
    seller_id: 'usr_patil',
    contact_person: 'Rajesh Patil',
    contact_phone: '+91 98220 11442',
    total_listings_count: 0,
  },
  {
    id: 'site_kothrud',
    name: 'Kothrud Metro Interchange Complex',
    developer_name: 'Pune Infra Corp',
    address: 'Near Karve Statue, Paud Road, Kothrud',
    area: 'Kothrud',
    city: 'Pune',
    latitude: 18.5074,
    longitude: 73.8077,
    status: 'active',
    seller_id: 'usr_kulkarni',
    contact_person: 'Manoj Gaikwad',
    contact_phone: '+91 98230 44551',
    total_listings_count: 0,
  },
  {
    id: 'site_viman_nagar',
    name: 'Viman Nagar Aeromall Extension',
    developer_name: 'Rohan Builders & Infra',
    address: 'Symbiosis Road, Viman Nagar',
    area: 'Viman Nagar',
    city: 'Pune',
    latitude: 18.5679,
    longitude: 73.9143,
    status: 'active',
    seller_id: 'usr_kulkarni',
    contact_person: 'Amit Kulkarni',
    contact_phone: '+91 94223 99881',
    total_listings_count: 0,
  },
  {
    id: 'site_pimpri',
    name: 'Pimpri Auto Cluster Mega Logistics Shed',
    developer_name: 'Shinde Infrastructure Ltd',
    address: 'Old Mumbai-Pune Highway, Pimpri Colony',
    area: 'Pimpri',
    city: 'Pune',
    latitude: 18.6279,
    longitude: 73.8009,
    status: 'active',
    seller_id: 'usr_shinde',
    contact_person: 'Vikram Shinde',
    contact_phone: '+91 98901 23456',
    total_listings_count: 0,
  },
  {
    id: 'site_hadapsar',
    name: 'Hadapsar Eco-City Township Phase 2',
    developer_name: 'Green Earth Builders',
    address: 'Magarpatta City Perimeter, Hadapsar',
    area: 'Hadapsar',
    city: 'Pune',
    latitude: 18.5089,
    longitude: 73.926,
    status: 'active',
    seller_id: 'usr_patil',
    contact_person: 'Vinayak Pawar',
    contact_phone: '+91 98221 66554',
    total_listings_count: 0,
  },
];

const LEGACY_DEMO_MATERIAL_IDS = new Set([
  'mat_starter_bricks',
  'mat_starter_tiles',
  'mat_cement_hinj',
  'mat_steel_hinj',
  'mat_bricks_kharadi',
  'mat_tiles_kharadi',
  'mat_sand_wakad',
  'mat_pipes_wakad',
  'mat_wood_baner',
  'mat_electrical_viman',
  'mat_paint_pimpri',
  'mat_granite_hinj',
  'mat_steel_balewadi',
  'mat_stone_magarpatta',
  'mat_blocks_ravet',
  'mat_roofing_chakan',
  'mat_doors_bavdhan',
  'mat_pipes_moshi',
  'mat_tiles_kalyani',
  'mat_paint_wagholi',
  'mat_aggregate_undri',
  'mat_electrical_swargate',
  'c0000001-0000-0000-0000-000000000001',
  'c0000002-0000-0000-0000-000000000002',
  'c0000003-0000-0000-0000-000000000003',
  'c0000004-0000-0000-0000-000000000004',
  'c0000005-0000-0000-0000-000000000005',
  'c0000006-0000-0000-0000-000000000006',
  'c0000007-0000-0000-0000-000000000007',
  'c0000008-0000-0000-0000-000000000008',
  'c0000009-0000-0000-0000-000000000009',
  'c0000010-0000-0000-0000-000000000010',
]);

const LEGACY_DEMO_TX_IDS = new Set(['tx_001', 'tx_002', 'tx_003', 'tx_004', 'tx_005']);
const LEGACY_DEMO_REQ_IDS = new Set(['req_001', 'req_002', 'req_003', 'req_004']);
const LEGACY_DEMO_NOTIF_IDS = new Set(['notif_001', 'notif_002', 'notif_003']);

const EVENTS = {
  MATERIALS: 'matlink:materials-updated',
  REQUESTS: 'matlink:requests-updated',
  NOTIFICATIONS: 'matlink:notifications-updated',
  PROFILES: 'matlink:profiles-updated',
} as const;

function emitEvent(name: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(name));
  }
}

function purgeLegacyDemoStorageOnce(): void {
  try {
    if (!localStorage.getItem('matlink_live_sync_clean_v3')) {
      const filterKey = (key: string, legacyIds: Set<string>) => {
        const raw = localStorage.getItem(`circubuild_${key}`);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((item: any) => !legacyIds.has(item?.id));
          localStorage.setItem(`circubuild_${key}`, JSON.stringify(cleaned));
        }
      };

      filterKey('materials', LEGACY_DEMO_MATERIAL_IDS);
      filterKey('transactions', LEGACY_DEMO_TX_IDS);
      filterKey('requests', LEGACY_DEMO_REQ_IDS);
      filterKey('notifications', LEGACY_DEMO_NOTIF_IDS);
      localStorage.setItem('matlink_live_sync_clean_v3', 'true');
    }
  } catch (err) {
    console.warn('Demo storage cleanup skipped:', err);
  }
}

purgeLegacyDemoStorageOnce();

function getStored<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(`circubuild_${key}`);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
  }
  return defaultValue;
}

function setStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`circubuild_${key}`, JSON.stringify(value));
  } catch (err) {
    console.error(`Error saving ${key} to storage:`, err);
  }
}

function isMissingSchemaError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the ') ||
    msg.includes('column') && msg.includes('does not exist')
  );
}

function isMissingColumnError(err: any): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return code === '42703' || code === 'PGRST204' || (msg.includes('column') && msg.includes('does not exist'));
}

function mapProfileRow(row: any): UserProfile {
  return {
    id: row.id,
    email: row.email || '',
    full_name: row.full_name || 'MatLink User',
    phone_number: row.phone_number || undefined,
    user_type: row.user_type || 'both',
    company_name: row.company_name || undefined,
    location: row.location || undefined,
    business_address: row.business_address || undefined,
    avatar_url: row.avatar_url || undefined,
    is_verified: Boolean(row.is_verified),
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    review_count: row.review_count !== null && row.review_count !== undefined ? Number(row.review_count) : undefined,
    created_at: row.created_at || undefined,
  };
}

function sortImages(images: any[]): string[] {
  if (!Array.isArray(images)) return [];
  return [...images]
    .filter((i) => i && typeof i.image_url === 'string' && i.image_url.trim().length > 0)
    .sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)))
    .map((i) => i.image_url.trim());
}

/**
 * Safely convert a browser File to a compressed JPEG Blob + data URL.
 */
export function compressImageToDataUrl(file: File, maxDim = 1100, quality = 0.84): Promise<{
  dataUrl: string;
  blob: Blob | null;
}> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase()) && !file.type.startsWith('image/')) {
    return Promise.reject(new Error(`"${file.name}" is not a supported image. Please use JPG, PNG, or WEBP.`));
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return Promise.reject(new Error(`"${file.name}" is larger than 8 MB. Please choose a smaller photo.`));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) {
        reject(new Error(`Image "${file.name}" appears to be empty.`));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error(`Could not decode "${file.name}". Please pick a valid photo.`));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, blob: null });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => resolve({ dataUrl, blob }),
          'image/jpeg',
          quality
        );
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function getAuthenticatedUid(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id || null;
  } catch {
    return null;
  }
}

function getSafeImageUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

function extractSafeImages(urls: string[]): string[] {
  return urls.map(getSafeImageUrl).filter(Boolean).slice(0, 6);
}

// Map extended UI values into legacy check constraints if user has not run latest SQL migration yet
function toLegacyCondition(condition: string): 'Excellent' | 'Good' | 'Average' | 'Poor' {
  switch (condition) {
    case 'New':
    case 'Like New':
    case 'Excellent':
      return 'Excellent';
    case 'Good Condition':
    case 'Good':
      return 'Good';
    case 'Used':
    case 'Average':
      return 'Average';
    case 'Requires Inspection':
    case 'Poor':
      return 'Poor';
    default:
      return 'Good';
  }
}

function toLegacyUnit(unit: string): 'Bags' | 'Pieces' | 'Tons' | 'Sq. Ft' | 'Meters' | 'Liters' | 'Truckloads' | 'Units' {
  const legacyAllowed = new Set(['Bags', 'Pieces', 'Tons', 'Sq. Ft', 'Meters', 'Liters', 'Truckloads', 'Units']);
  if (legacyAllowed.has(unit)) return unit as any;
  if (unit === 'tonnes') return 'Tons';
  return 'Units';
}

// ============================================================================
// DATA ACCESS LAYER
// Authoritative central database: Supabase Postgres when configured & signed in.
// Single shared local store fallback only for offline/demo evaluation personas.
// ============================================================================
export const db = {
  // Check whether Supabase database schema tables are ready
  async checkSupabaseTablesReady(): Promise<{ ready: boolean; message?: string }> {
    if (!supabase) return { ready: false, message: 'Supabase client not configured.' };
    try {
      const { error } = await supabase.from('profiles').select('id').limit(1);
      if (error) {
        return { ready: false, message: error.message };
      }
      return { ready: true };
    } catch (err: any) {
      return { ready: false, message: err?.message || 'Unable to reach Supabase.' };
    }
  },

  // Upload a single material or profile image to Supabase Storage (`material-images`)
  // Falls back safely to compressed JPEG data URL if the bucket hasn't been created yet.
  async uploadImage(file: File, ownerId: string, folder = 'materials'): Promise<string> {
    const { dataUrl, blob } = await compressImageToDataUrl(file);
    const activeUid = await getAuthenticatedUid();

    if (supabase && activeUid && isUuid(activeUid) && activeUid === ownerId && blob) {
      try {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 40);
        const path = `${activeUid}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('material-images')
          .upload(path, blob, {
            contentType: 'image/jpeg',
            upsert: false,
          });

        if (!uploadError) {
          const { data: pubData } = supabase.storage
            .from('material-images')
            .getPublicUrl(path);
          if (pubData?.publicUrl) {
            return pubData.publicUrl;
          }
        } else {
          console.warn('Supabase Storage upload unavailable, storing optimized image payload:', uploadError.message);
        }
      } catch (err) {
        console.warn('Supabase Storage upload error, storing optimized image payload:', err);
      }
    }

    return dataUrl;
  },

  // Sync authenticated user profile and sign-in activity to Supabase tables
  async syncSupabaseUserRecord(
    profile: UserProfile,
    actionType?: 'signup' | 'signin' | 'profile_update'
  ): Promise<{ synced: boolean; schemaMissing?: boolean; error?: string }> {
    if (!supabase || !isUuid(profile.id)) {
      return { synced: false };
    }

    try {
      const now = new Date().toISOString();
      const activeUid = await getAuthenticatedUid();
      if (activeUid !== profile.id) {
        return { synced: false };
      }

      const fullPayload: Record<string, any> = {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        phone_number: profile.phone_number || null,
        user_type: profile.user_type === 'admin' ? 'both' : profile.user_type || 'both',
        company_name: profile.company_name || null,
        location: profile.location || null,
        business_address: profile.business_address || null,
        avatar_url: profile.avatar_url || null,
        last_sign_in_at: now,
        updated_at: now,
      };

      let { error: upsertErr } = await supabase
        .from('profiles')
        .upsert(fullPayload, { onConflict: 'id' });

      // Retry with core columns if new migration columns are not yet applied in Supabase
      if (upsertErr && isMissingColumnError(upsertErr)) {
        const corePayload = {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          phone_number: profile.phone_number || null,
          user_type: profile.user_type === 'admin' ? 'both' : profile.user_type || 'both',
          company_name: profile.company_name || null,
          avatar_url: profile.avatar_url || null,
          last_sign_in_at: now,
          updated_at: now,
        };
        const retry = await supabase.from('profiles').upsert(corePayload, { onConflict: 'id' });
        upsertErr = retry.error;
      }

      if (upsertErr) {
        const isMissing = isMissingSchemaError(upsertErr);
        console.warn('Supabase profile upsert warning:', upsertErr.message);
        return { synced: false, schemaMissing: isMissing, error: upsertErr.message };
      }

      if (actionType) {
        const { error: logErr } = await supabase.from('sign_in_logs').insert({
          user_id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          phone_number: profile.phone_number || null,
          user_type: profile.user_type || 'both',
          company_name: profile.company_name || null,
          action_type: actionType,
          signed_in_at: now,
        });
        if (logErr) {
          console.warn('Supabase sign_in_logs insert warning:', logErr.message);
        }
      }

      emitEvent(EVENTS.PROFILES);
      return { synced: true };
    } catch (err: any) {
      console.warn('Supabase user sync error:', err);
      return { synced: false, error: err?.message };
    }
  },

  // Profiles
  async getProfiles(): Promise<UserProfile[]> {
    const localProfiles = getStored<UserProfile[]>('profiles', INITIAL_USERS);
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && data) {
          const mergedMap = new Map<string, UserProfile>();
          const activeUid = await getAuthenticatedUid();
          if (!activeUid) {
            localProfiles.forEach((p) => mergedMap.set(p.id, p));
          }
          data.forEach((row: any) => {
            mergedMap.set(row.id, mapProfileRow(row));
          });
          // Always keep local non-UUID evaluation profiles in switcher when not signed into cloud
          if (mergedMap.size === 0) {
            return localProfiles;
          }
          return Array.from(mergedMap.values());
        }
      } catch (err) {
        console.warn('Supabase getProfiles fallback:', err);
      }
    }
    return localProfiles;
  },

  async getProfileById(id: string): Promise<UserProfile | null> {
    if (!id) return null;
    if (supabase && isUuid(id)) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!error && data) {
          return mapProfileRow(data);
        }
      } catch (err) {
        console.warn('Supabase getProfileById warning:', err);
      }
    }
    const localProfiles = getStored<UserProfile[]>('profiles', INITIAL_USERS);
    return localProfiles.find((p) => p.id === id) || null;
  },

  async updateProfile(id: string, updates: Partial<UserProfile>): Promise<UserProfile> {
    const localProfiles = getStored<UserProfile[]>('profiles', INITIAL_USERS);
    const index = localProfiles.findIndex((p) => p.id === id);

    // Block client-side role self-escalation to admin
    const sanitizedUpdates: Partial<UserProfile> = { ...updates };
    if (sanitizedUpdates.user_type === 'admin') {
      delete sanitizedUpdates.user_type;
    }
    // Never allow client updates to self-verify
    delete sanitizedUpdates.is_verified;

    if (supabase && isUuid(id)) {
      const activeUid = await getAuthenticatedUid();
      if (activeUid !== id) {
        throw new Error('You must be signed in as this account owner to update this profile.');
      }

      const existingCloud = await this.getProfileById(id);
      const mergedCloud: UserProfile = {
        id,
        email: existingCloud?.email || sanitizedUpdates.email || '',
        full_name: sanitizedUpdates.full_name ?? existingCloud?.full_name ?? 'MatLink User',
        phone_number: sanitizedUpdates.phone_number ?? existingCloud?.phone_number,
        user_type: sanitizedUpdates.user_type ?? existingCloud?.user_type ?? 'both',
        company_name: sanitizedUpdates.company_name ?? existingCloud?.company_name,
        location: sanitizedUpdates.location ?? existingCloud?.location,
        business_address: sanitizedUpdates.business_address ?? existingCloud?.business_address,
        avatar_url: sanitizedUpdates.avatar_url ?? existingCloud?.avatar_url,
        is_verified: existingCloud?.is_verified ?? false,
        rating: existingCloud?.rating ?? null,
        review_count: existingCloud?.review_count ?? 0,
        created_at: existingCloud?.created_at,
      };

      const syncRes = await this.syncSupabaseUserRecord(mergedCloud, 'profile_update');
      if (!syncRes.synced) {
        throw new Error(syncRes.error || 'Could not save profile changes to the database.');
      }

      if (index >= 0) {
        localProfiles[index] = mergedCloud;
      } else {
        localProfiles.push(mergedCloud);
      }
      setStored('profiles', localProfiles);
      emitEvent(EVENTS.MATERIALS);
      return mergedCloud;
    }

    let resultProfile: UserProfile;
    if (index >= 0) {
      resultProfile = { ...localProfiles[index], ...sanitizedUpdates };
      localProfiles[index] = resultProfile;
    } else {
      resultProfile = {
        id,
        email: sanitizedUpdates.email || 'user@example.com',
        full_name: sanitizedUpdates.full_name || 'MatLink User',
        user_type: sanitizedUpdates.user_type || 'both',
        is_verified: false,
        created_at: new Date().toISOString(),
        ...sanitizedUpdates,
      };
      localProfiles.push(resultProfile);
    }
    setStored('profiles', localProfiles);
    emitEvent(EVENTS.PROFILES);
    emitEvent(EVENTS.MATERIALS);
    return resultProfile;
  },

  // Public Seller Profile & Seller-Specific Listings
  async getSellerPublicProfile(sellerId: string): Promise<SellerPublicProfile | null> {
    if (!sellerId) return null;
    const profile = await this.getProfileById(sellerId);
    if (!profile) return null;

    const allMaterials = await this.getMaterials();
    const sellerMaterials = allMaterials.filter((m) => m.seller_id === sellerId);
    const activeMaterials = sellerMaterials.filter((m) => m.status === 'available');

    let completedTransactionsCount = 0;
    if (supabase && isUuid(sellerId)) {
      try {
        const { data: rpcStats, error: rpcErr } = await supabase.rpc('get_seller_public_stats', {
          target_seller_id: sellerId,
        });
        if (!rpcErr && Array.isArray(rpcStats) && rpcStats[0]) {
          completedTransactionsCount = Number(rpcStats[0].completed_transactions || 0);
        } else {
          const txs = await this.getTransactions({ sellerId });
          completedTransactionsCount = txs.filter((t) => t.status === 'completed').length;
        }
      } catch {
        const txs = await this.getTransactions({ sellerId });
        completedTransactionsCount = txs.filter((t) => t.status === 'completed').length;
      }
    } else {
      const txs = await this.getTransactions({ sellerId });
      completedTransactionsCount = txs.filter((t) => t.status === 'completed').length;
    }

    return {
      profile,
      total_published_materials: sellerMaterials.length,
      active_materials_count: activeMaterials.length,
      total_completed_transactions: completedTransactionsCount,
      materials: activeMaterials,
    };
  },

  // Construction Sites
  async getConstructionSites(): Promise<ConstructionSite[]> {
    const stored = getStored<ConstructionSite[]>('sites', INITIAL_SITES);
    const existingIds = new Set(stored.map((s) => s.id));
    const missing = INITIAL_SITES.filter((s) => !existingIds.has(s.id));
    let localMerged = stored;
    if (missing.length > 0) {
      localMerged = [...stored, ...missing];
      setStored('sites', localMerged);
    }

    if (supabase) {
      try {
        const { data, error } = await supabase.from('construction_sites').select('*');
        if (!error && data && data.length > 0) {
          const map = new Map<string, ConstructionSite>();
          localMerged.forEach((s) => map.set(s.id, s));
          data.forEach((row: any) => {
            map.set(row.id, {
              id: row.id,
              name: row.name,
              developer_name: row.developer_name,
              address: row.address,
              area: row.area,
              city: row.city || 'Pune',
              latitude: Number(row.latitude),
              longitude: Number(row.longitude),
              status: row.status,
              seller_id: row.seller_id,
              contact_person: row.contact_person,
              contact_phone: row.contact_phone,
              total_listings_count: row.total_listings_count || 0,
              created_at: row.created_at,
            });
          });
          return Array.from(map.values());
        }
      } catch (err) {
        console.warn('Supabase getConstructionSites fallback:', err);
      }
    }

    return localMerged;
  },

  async addConstructionSite(site: Omit<ConstructionSite, 'id'>): Promise<ConstructionSite> {
    const sites = await this.getConstructionSites();
    let newId = `site_${Date.now()}`;
    const createdAt = new Date().toISOString();
    const activeUid = await getAuthenticatedUid();

    if (supabase && activeUid && isUuid(activeUid)) {
      const { data, error } = await supabase
        .from('construction_sites')
        .insert({
          name: site.name,
          developer_name: site.developer_name || null,
          address: site.address,
          area: site.area,
          city: site.city || 'Pune',
          latitude: site.latitude,
          longitude: site.longitude,
          status: site.status || 'active',
          seller_id: activeUid,
          contact_person: site.contact_person || null,
          contact_phone: site.contact_phone || null,
          total_listings_count: 0,
        })
        .select('id')
        .single();
      if (error) {
        throw new Error(`Could not save construction site: ${error.message}`);
      }
      if (data?.id) newId = data.id;
    }

    const newSite: ConstructionSite = {
      ...site,
      seller_id: activeUid || site.seller_id,
      id: newId,
      created_at: createdAt,
    };
    sites.push(newSite);
    setStored('sites', sites);
    emitEvent(EVENTS.MATERIALS);
    return newSite;
  },

  // ============================================================================
  // REAL-TIME SUBSCRIPTIONS (Supabase Realtime + Event Bus + Polling Fallback)
  // ============================================================================
  subscribeToMaterials(onUpdate: () => void): () => void {
    const handleCustom = () => onUpdate();
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'circubuild_materials' || e.key === 'circubuild_sites' || e.key === 'circubuild_profiles') {
        onUpdate();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(EVENTS.MATERIALS, handleCustom);
      window.addEventListener(EVENTS.PROFILES, handleCustom);
      window.addEventListener('storage', handleStorage);
    }

    let channel: any = null;
    if (supabase) {
      try {
        channel = supabase
          .channel(`materials-sync-${Math.random().toString(36).slice(2, 9)}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'materials' }, () => onUpdate())
          .on('postgres_changes', { event: '*', schema: 'public', table: 'material_images' }, () => onUpdate())
          .subscribe();
      } catch (err) {
        console.warn('Supabase materials realtime skipped:', err);
      }
    }

    const pollInterval = setInterval(onUpdate, 8000);

    return () => {
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener(EVENTS.MATERIALS, handleCustom);
        window.removeEventListener(EVENTS.PROFILES, handleCustom);
        window.removeEventListener('storage', handleStorage);
      }
      if (supabase && channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore cleanup error
        }
      }
    };
  },

  subscribeToRequests(userId: string | undefined, onUpdate: () => void): () => void {
    const handleCustom = () => onUpdate();
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'circubuild_requests') onUpdate();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(EVENTS.REQUESTS, handleCustom);
      window.addEventListener('storage', handleStorage);
    }

    let channel: any = null;
    if (supabase && userId && isUuid(userId)) {
      try {
        channel = supabase
          .channel(`requests-sync-${userId.slice(0, 8)}-${Math.random().toString(36).slice(2, 7)}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'purchase_requests', filter: `seller_id=eq.${userId}` },
            () => onUpdate()
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'purchase_requests', filter: `buyer_id=eq.${userId}` },
            () => onUpdate()
          )
          .subscribe();
      } catch (err) {
        console.warn('Supabase requests realtime skipped:', err);
      }
    }

    const pollInterval = setInterval(onUpdate, 8000);

    return () => {
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener(EVENTS.REQUESTS, handleCustom);
        window.removeEventListener('storage', handleStorage);
      }
      if (supabase && channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore cleanup error
        }
      }
    };
  },

  subscribeToNotifications(userId: string | undefined, onUpdate: () => void): () => void {
    const handleCustom = () => onUpdate();
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'circubuild_notifications') onUpdate();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(EVENTS.NOTIFICATIONS, handleCustom);
      window.addEventListener('storage', handleStorage);
    }

    let channel: any = null;
    if (supabase && userId && isUuid(userId)) {
      try {
        channel = supabase
          .channel(`notifications-sync-${userId.slice(0, 8)}-${Math.random().toString(36).slice(2, 7)}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
            () => onUpdate()
          )
          .subscribe();
      } catch (err) {
        console.warn('Supabase notifications realtime skipped:', err);
      }
    }

    const pollInterval = setInterval(onUpdate, 8000);

    return () => {
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener(EVENTS.NOTIFICATIONS, handleCustom);
        window.removeEventListener('storage', handleStorage);
      }
      if (supabase && channel) {
        try {
          supabase.removeChannel(channel);
        } catch {
          // ignore cleanup error
        }
      }
    };
  },

  // ============================================================================
  // MATERIALS (Single Central Database Source for Seller & Buyer)
  // ============================================================================
  async getMaterials(): Promise<MaterialListing[]> {
    const stored = getStored<MaterialListing[]>('materials', []);
    const localFiltered = stored.filter((m) => !LEGACY_DEMO_MATERIAL_IDS.has(m.id));
    const localProfiles = getStored<UserProfile[]>('profiles', INITIAL_USERS);
    const localProfileMap = new Map(localProfiles.map((p) => [p.id, p]));
    const localSites = getStored<ConstructionSite[]>('sites', INITIAL_SITES);
    const localSiteMap = new Map(localSites.map((s) => [s.id, s]));

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('materials')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          const rows = data.filter((row: any) => !LEGACY_DEMO_MATERIAL_IDS.has(row.id));
          const materialIds = rows.map((r: any) => r.id);
          const sellerIds = Array.from(new Set(rows.map((r: any) => r.seller_id).filter(Boolean)));
          const siteIds = Array.from(new Set(rows.map((r: any) => r.site_id).filter(Boolean)));

          // Fetch exact linked images, seller profiles, and sites separately to avoid PostgREST schema-cache join errors
          const imagesByMaterial = new Map<string, string[]>();
          const profileMap = new Map<string, UserProfile>();
          const siteMap = new Map<string, ConstructionSite>();

          const [imgRes, profRes, siteRes] = await Promise.all([
            materialIds.length > 0
              ? supabase.from('material_images').select('material_id, image_url, is_primary').in('material_id', materialIds)
              : Promise.resolve({ data: [], error: null }),
            sellerIds.length > 0
              ? supabase.from('profiles').select('*').in('id', sellerIds)
              : Promise.resolve({ data: [], error: null }),
            siteIds.length > 0
              ? supabase.from('construction_sites').select('*').in('id', siteIds)
              : Promise.resolve({ data: [], error: null }),
          ]);

          if (!imgRes.error && Array.isArray(imgRes.data)) {
            const grouped: Record<string, any[]> = {};
            imgRes.data.forEach((img: any) => {
              if (!grouped[img.material_id]) grouped[img.material_id] = [];
              grouped[img.material_id].push(img);
            });
            Object.entries(grouped).forEach(([matId, arr]) => {
              imagesByMaterial.set(matId, sortImages(arr));
            });
          }

          if (!profRes.error && Array.isArray(profRes.data)) {
            profRes.data.forEach((p: any) => {
              profileMap.set(p.id, mapProfileRow(p));
            });
          }

          if (!siteRes.error && Array.isArray(siteRes.data)) {
            siteRes.data.forEach((s: any) => {
              siteMap.set(s.id, {
                id: s.id,
                name: s.name,
                developer_name: s.developer_name,
                address: s.address,
                area: s.area,
                city: s.city || 'Pune',
                latitude: Number(s.latitude),
                longitude: Number(s.longitude),
                status: s.status,
                seller_id: s.seller_id,
                contact_person: s.contact_person,
                contact_phone: s.contact_phone,
                total_listings_count: s.total_listings_count || 0,
              });
            });
          }

          const mappedCloud: MaterialListing[] = rows.map((row: any) => {
            const seller = profileMap.get(row.seller_id);
            const site = row.site_id ? siteMap.get(row.site_id) || localSiteMap.get(row.site_id) : undefined;
            const imgs = imagesByMaterial.get(row.id) || [];

            return {
              id: row.id,
              seller_id: row.seller_id,
              seller_name: seller?.full_name,
              seller_phone: seller?.phone_number,
              seller_email: seller?.email,
              seller_company: seller?.company_name,
              seller_avatar_url: seller?.avatar_url,
              seller_location: seller?.location,
              seller_is_verified: Boolean(seller?.is_verified),
              seller_member_since: seller?.created_at,
              seller_rating: seller?.rating ?? null,
              seller_review_count: seller?.review_count,
              site_id: row.site_id || undefined,
              site_name: site?.name,
              site_address: row.site_address || site?.address,
              city: row.city || site?.city || 'Pune',
              state: row.state || 'Maharashtra',
              pin_code: row.pin_code || undefined,
              title: row.title,
              category: row.category,
              subcategory: row.subcategory || undefined,
              description: row.description || '',
              available_quantity: Number(row.available_quantity),
              original_quantity: Number(row.original_quantity),
              unit: row.unit,
              original_market_price: Number(row.original_market_price || 0),
              selling_price: Number(row.selling_price),
              price_negotiable: Boolean(row.price_negotiable),
              condition: row.condition,
              status: row.status,
              location_name: row.location_name,
              latitude: row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : 18.5204,
              longitude: row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : 73.8567,
              available_from: row.available_from || undefined,
              transportation_available: row.transportation_available || undefined,
              min_order_quantity: row.min_order_quantity !== null && row.min_order_quantity !== undefined ? Number(row.min_order_quantity) : undefined,
              seller_instructions: row.seller_instructions || undefined,
              ai_inspected: Boolean(row.ai_inspected),
              ai_inspection_notes: row.ai_inspection_notes || undefined,
              images: extractSafeImages(imgs),
              created_at: row.created_at,
              updated_at: row.updated_at,
            };
          });

          // Combine strictly with non-UUID local items only if any exist from offline evaluation
          const localOnly = localFiltered.filter((m) => !isUuid(m.id)).map((m) => {
            const p = localProfileMap.get(m.seller_id);
            const s = m.site_id ? localSiteMap.get(m.site_id) : undefined;
            return {
              ...m,
              seller_name: p?.full_name || m.seller_name,
              seller_phone: p?.phone_number || m.seller_phone,
              seller_email: p?.email || m.seller_email,
              seller_company: p?.company_name || m.seller_company,
              seller_avatar_url: p?.avatar_url || m.seller_avatar_url,
              seller_location: p?.location || m.seller_location,
              seller_is_verified: p ? Boolean(p.is_verified) : Boolean(m.seller_is_verified),
              seller_member_since: p?.created_at || m.seller_member_since,
              site_name: s?.name || m.site_name,
            };
          });

          return [...mappedCloud, ...localOnly].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        } else if (error) {
          console.warn('Supabase getMaterials error:', error.message);
        }
      } catch (err) {
        console.warn('Supabase getMaterials exception:', err);
      }
    }

    // Offline/local-store hydration with exact seller profile matching
    return localFiltered
      .map((m) => {
        const p = localProfileMap.get(m.seller_id);
        const s = m.site_id ? localSiteMap.get(m.site_id) : undefined;
        return {
          ...m,
          seller_name: p?.full_name || m.seller_name,
          seller_phone: p?.phone_number || m.seller_phone,
          seller_email: p?.email || m.seller_email,
          seller_company: p?.company_name || m.seller_company,
          seller_avatar_url: p?.avatar_url || m.seller_avatar_url,
          seller_location: p?.location || m.seller_location,
          seller_is_verified: p ? Boolean(p.is_verified) : Boolean(m.seller_is_verified),
          seller_member_since: p?.created_at || m.seller_member_since,
          site_name: s?.name || m.site_name,
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async getMaterialById(id: string): Promise<MaterialListing | null> {
    if (!id) return null;
    const materials = await this.getMaterials();
    return materials.find((m) => m.id === id) || null;
  },

  async addMaterial(listing: Omit<MaterialListing, 'id' | 'created_at'>): Promise<MaterialListing> {
    const safeImages = extractSafeImages(listing.images || []);
    if (!listing.title?.trim()) {
      throw new Error('Material title is required.');
    }
    if (Number(listing.available_quantity) <= 0) {
      throw new Error('Available quantity must be greater than zero.');
    }
    if (Number(listing.selling_price) <= 0) {
      throw new Error('Selling price must be greater than zero.');
    }

    const activeUid = await getAuthenticatedUid();
    const createdAt = new Date().toISOString();

    // Authoritative Supabase write when user is authenticated with Supabase Auth
    if (supabase && activeUid && isUuid(activeUid)) {
      const fullRow: Record<string, any> = {
        seller_id: activeUid, // Derive strictly from authenticated session!
        site_id: isUuid(listing.site_id) ? listing.site_id : null,
        title: listing.title.trim(),
        category: listing.category,
        subcategory: listing.subcategory?.trim() || null,
        description: listing.description?.trim() || '',
        available_quantity: Number(listing.available_quantity),
        original_quantity: Number(listing.original_quantity || listing.available_quantity),
        unit: listing.unit,
        original_market_price: Number(listing.original_market_price || 0),
        selling_price: Number(listing.selling_price),
        price_negotiable: Boolean(listing.price_negotiable),
        condition: listing.condition,
        status: 'available',
        location_name: listing.location_name.trim(),
        site_address: listing.site_address?.trim() || null,
        city: listing.city?.trim() || 'Pune',
        state: listing.state?.trim() || 'Maharashtra',
        pin_code: listing.pin_code?.trim() || null,
        latitude: listing.latitude || null,
        longitude: listing.longitude || null,
        available_from: listing.available_from || null,
        transportation_available: listing.transportation_available || 'Buyer Self-Pickup Only',
        min_order_quantity: Number(listing.min_order_quantity || 1),
        seller_instructions: listing.seller_instructions?.trim() || null,
        ai_inspected: Boolean(listing.ai_inspected),
        ai_inspection_notes: listing.ai_inspection_notes || null,
      };

      let { data, error } = await supabase
        .from('materials')
        .insert(fullRow)
        .select('id, created_at')
        .single();

      // If Supabase hasn't run the extended column migration yet, retry cleanly with core schema columns
      if (error && (isMissingColumnError(error) || String(error.message || '').includes('check constraint'))) {
        const coreRow = {
          seller_id: activeUid,
          site_id: isUuid(listing.site_id) ? listing.site_id : null,
          title: listing.title.trim(),
          category: listing.category,
          description: listing.description?.trim() || '',
          available_quantity: Number(listing.available_quantity),
          original_quantity: Number(listing.original_quantity || listing.available_quantity),
          unit: toLegacyUnit(listing.unit),
          original_market_price: Math.max(Number(listing.original_market_price || 0), Number(listing.selling_price)),
          selling_price: Number(listing.selling_price),
          condition: toLegacyCondition(listing.condition),
          status: 'available',
          location_name: listing.location_name.trim(),
          latitude: listing.latitude || null,
          longitude: listing.longitude || null,
          ai_inspected: Boolean(listing.ai_inspected),
          ai_inspection_notes: listing.ai_inspection_notes || null,
        };
        const retry = await supabase.from('materials').insert(coreRow).select('id, created_at').single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data?.id) {
        throw new Error(error?.message || 'Database failed to confirm material publication. Please try again.');
      }

      const newId = data.id;

      // Upload image records bound strictly to this material ID
      if (safeImages.length > 0) {
        const { error: imgErr } = await supabase.from('material_images').insert(
          safeImages.map((url, idx) => ({
            material_id: newId,
            image_url: url,
            is_primary: idx === 0,
          }))
        );
        if (imgErr) {
          console.warn('Supabase material_images insert warning:', imgErr.message);
        }
      }

      const createdRecord: MaterialListing = {
        ...listing,
        id: newId,
        seller_id: activeUid,
        status: 'available',
        images: safeImages,
        created_at: data.created_at || createdAt,
      };

      emitEvent(EVENTS.MATERIALS);
      return createdRecord;
    }

    // Fallback for local/offline preview persona ONLY (never when signed in with Supabase Auth)
    if (isSupabaseConfigured && isUuid(listing.seller_id) && !activeUid) {
      throw new Error('Your session has expired. Please sign in again before publishing material.');
    }

    const stored = getStored<MaterialListing[]>('materials', []);
    const newId = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newListing: MaterialListing = {
      ...listing,
      id: newId,
      status: 'available',
      images: safeImages,
      created_at: createdAt,
    };
    stored.unshift(newListing);
    setStored('materials', stored);

    if (newListing.site_id) {
      const sites = getStored<ConstructionSite[]>('sites', INITIAL_SITES);
      const site = sites.find((s) => s.id === newListing.site_id);
      if (site) {
        site.total_listings_count = (site.total_listings_count || 0) + 1;
        site.status = 'materials_available';
        setStored('sites', sites);
      }
    }

    emitEvent(EVENTS.MATERIALS);
    return newListing;
  },

  async updateMaterial(
    id: string,
    updates: Partial<MaterialListing>,
    actorSellerId?: string
  ): Promise<MaterialListing> {
    const existing = await this.getMaterialById(id);
    if (!existing) throw new Error('Material listing not found.');

    const activeUid = await getAuthenticatedUid();
    const effectiveActor = activeUid || actorSellerId;

    if (effectiveActor && existing.seller_id !== effectiveActor) {
      throw new Error('You do not have permission to edit another seller’s material.');
    }

    const nextQty = updates.available_quantity !== undefined ? Number(updates.available_quantity) : existing.available_quantity;
    if (nextQty < 0) throw new Error('Quantity cannot be negative.');

    const updated: MaterialListing = {
      ...existing,
      ...updates,
      seller_id: existing.seller_id, // never allow changing ownership
      available_quantity: nextQty,
      status: nextQty === 0 && updates.status !== 'unlisted' ? 'sold' : updates.status ?? existing.status,
      updated_at: new Date().toISOString(),
    };

    if (supabase && isUuid(id)) {
      if (!activeUid || activeUid !== existing.seller_id) {
        throw new Error('Please sign in as the listing owner to update this material.');
      }

      const fullPayload: Record<string, any> = {
        title: updated.title,
        category: updated.category,
        subcategory: updated.subcategory || null,
        description: updated.description,
        available_quantity: updated.available_quantity,
        unit: updated.unit,
        selling_price: updated.selling_price,
        original_market_price: updated.original_market_price || 0,
        price_negotiable: Boolean(updated.price_negotiable),
        condition: updated.condition,
        status: updated.status,
        location_name: updated.location_name,
        site_address: updated.site_address || null,
        city: updated.city || 'Pune',
        state: updated.state || 'Maharashtra',
        pin_code: updated.pin_code || null,
        available_from: updated.available_from || null,
        transportation_available: updated.transportation_available || 'Buyer Self-Pickup Only',
        min_order_quantity: Number(updated.min_order_quantity || 1),
        seller_instructions: updated.seller_instructions || null,
        updated_at: updated.updated_at,
      };

      let { error } = await supabase
        .from('materials')
        .update(fullPayload)
        .eq('id', id)
        .eq('seller_id', activeUid);

      if (error && (isMissingColumnError(error) || String(error.message || '').includes('check constraint'))) {
        const coreRetry = await supabase
          .from('materials')
          .update({
            title: updated.title,
            description: updated.description,
            available_quantity: updated.available_quantity,
            selling_price: updated.selling_price,
            condition: toLegacyCondition(updated.condition),
            status: updated.status,
            location_name: updated.location_name,
            updated_at: updated.updated_at,
          })
          .eq('id', id)
          .eq('seller_id', activeUid);
        error = coreRetry.error;
      }

      if (error) {
        throw new Error(`Could not update material: ${error.message}`);
      }

      // Sync images if modified
      if (updates.images) {
        const safeImgs = extractSafeImages(updates.images);
        await supabase.from('material_images').delete().eq('material_id', id);
        if (safeImgs.length > 0) {
          await supabase.from('material_images').insert(
            safeImgs.map((url, idx) => ({
              material_id: id,
              image_url: url,
              is_primary: idx === 0,
            }))
          );
        }
        updated.images = safeImgs;
      }

      emitEvent(EVENTS.MATERIALS);
      return updated;
    }

    const stored = getStored<MaterialListing[]>('materials', []);
    const index = stored.findIndex((m) => m.id === id);
    if (index >= 0) {
      stored[index] = updated;
      setStored('materials', stored);
    }
    emitEvent(EVENTS.MATERIALS);
    return updated;
  },

  async deleteMaterial(id: string, actorSellerId?: string): Promise<boolean> {
    const existing = await this.getMaterialById(id);
    if (!existing) throw new Error('Material listing not found.');

    const activeUid = await getAuthenticatedUid();
    const effectiveActor = activeUid || actorSellerId;

    if (effectiveActor && existing.seller_id !== effectiveActor) {
      throw new Error('You do not have permission to delete another seller’s material.');
    }

    if (supabase && isUuid(id)) {
      if (!activeUid || activeUid !== existing.seller_id) {
        throw new Error('Please sign in as the listing owner to delete this material.');
      }
      const { error } = await supabase
        .from('materials')
        .delete()
        .eq('id', id)
        .eq('seller_id', activeUid);
      if (error) {
        throw new Error(`Could not delete material: ${error.message}`);
      }
      emitEvent(EVENTS.MATERIALS);
      return true;
    }

    const stored = getStored<MaterialListing[]>('materials', []);
    setStored(
      'materials',
      stored.filter((m) => m.id !== id)
    );
    emitEvent(EVENTS.MATERIALS);
    return true;
  },

  // ============================================================================
  // PURCHASE REQUESTS (Strict Buyer/Seller Isolation & Persistent Sync)
  // ============================================================================
  async getPurchaseRequests(filter?: { buyerId?: string; sellerId?: string }): Promise<PurchaseRequest[]> {
    const materials = await this.getMaterials();
    const materialMap = new Map(materials.map((m) => [m.id, m]));
    const localProfiles = getStored<UserProfile[]>('profiles', INITIAL_USERS);
    const localProfileMap = new Map(localProfiles.map((p) => [p.id, p]));
    const localReqs = getStored<PurchaseRequest[]>('requests', []);

    const hydrate = (row: any, existing?: PurchaseRequest): PurchaseRequest => {
      const mat = materialMap.get(row.material_id);
      const buyer = localProfileMap.get(row.buyer_id);
      const seller = localProfileMap.get(row.seller_id);
      return {
        id: row.id,
        material_id: row.material_id,
        material_title: mat?.title || existing?.material_title || row.material_title || 'Material Listing',
        material_category: mat?.category || existing?.material_category,
        material_image: mat?.images?.[0] || existing?.material_image,
        material_location: mat?.location_name || existing?.material_location,
        material_condition: mat?.condition || existing?.material_condition,
        material_selling_price: mat?.selling_price ?? existing?.material_selling_price,
        material_available_quantity: mat?.available_quantity ?? existing?.material_available_quantity,
        buyer_id: row.buyer_id,
        buyer_name: row._buyer?.full_name || buyer?.full_name || existing?.buyer_name || 'Buyer',
        buyer_email: row._buyer?.email || buyer?.email || existing?.buyer_email,
        buyer_phone: row._buyer?.phone_number || buyer?.phone_number || existing?.buyer_phone,
        buyer_company: row._buyer?.company_name || buyer?.company_name || existing?.buyer_company,
        buyer_avatar_url: row._buyer?.avatar_url || buyer?.avatar_url || existing?.buyer_avatar_url,
        buyer_location: row._buyer?.location || buyer?.location || existing?.buyer_location,
        seller_id: row.seller_id,
        seller_name: row._seller?.full_name || mat?.seller_name || seller?.full_name || existing?.seller_name || 'Seller',
        seller_email: row._seller?.email || mat?.seller_email || seller?.email || existing?.seller_email,
        seller_phone: row._seller?.phone_number || mat?.seller_phone || seller?.phone_number || existing?.seller_phone,
        seller_company: row._seller?.company_name || mat?.seller_company || seller?.company_name || existing?.seller_company,
        seller_avatar_url: row._seller?.avatar_url || mat?.seller_avatar_url || seller?.avatar_url || existing?.seller_avatar_url,
        seller_location: row._seller?.location || mat?.seller_location || seller?.location || existing?.seller_location,
        requested_quantity: Number(row.requested_quantity),
        unit: mat?.unit || existing?.unit || 'Units',
        offered_price_per_unit: Number(row.offered_price_per_unit),
        total_amount: Number(row.total_amount),
        delivery_preference: row.delivery_preference || 'Self Pickup from Site',
        contact_preference: row.contact_preference || existing?.contact_preference || 'In-Platform Message',
        message: row.message || '',
        status: row.status,
        rejection_reason: row.rejection_reason || undefined,
        created_at: row.created_at,
        updated_at: row.updated_at || undefined,
      };
    };

    const activeUid = await getAuthenticatedUid();
    if (supabase && activeUid && isUuid(activeUid)) {
      try {
        let query = supabase
          .from('purchase_requests')
          .select('*')
          .order('created_at', { ascending: false });

        if (filter?.buyerId && isUuid(filter.buyerId)) {
          query = query.eq('buyer_id', filter.buyerId);
        } else if (filter?.sellerId && isUuid(filter.sellerId)) {
          query = query.eq('seller_id', filter.sellerId);
        }

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          const userIds = Array.from(
            new Set(data.flatMap((r: any) => [r.buyer_id, r.seller_id]).filter(Boolean))
          );
          const profMap = new Map<string, UserProfile>();
          if (userIds.length > 0) {
            const { data: profs } = await supabase.from('profiles').select('*').in('id', userIds);
            if (Array.isArray(profs)) {
              profs.forEach((p: any) => profMap.set(p.id, mapProfileRow(p)));
            }
          }

          return data.map((row: any) =>
            hydrate({
              ...row,
              _buyer: profMap.get(row.buyer_id),
              _seller: profMap.get(row.seller_id),
            })
          );
        } else if (error) {
          console.warn('Supabase getPurchaseRequests error:', error.message);
        }
      } catch (err) {
        console.warn('Supabase getPurchaseRequests exception:', err);
      }
    }

    let list = localReqs.map((r) => hydrate(r, r));
    if (filter?.buyerId) {
      list = list.filter((r) => r.buyer_id === filter.buyerId);
    }
    if (filter?.sellerId) {
      list = list.filter((r) => r.seller_id === filter.sellerId);
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async getPurchaseRequestById(requestId: string, actorUserId?: string): Promise<PurchaseRequest | null> {
    if (!requestId) return null;
    const all = await this.getPurchaseRequests();
    const req = all.find((r) => r.id === requestId);
    if (!req) return null;

    // Enforce strict party-only access
    if (actorUserId && req.buyer_id !== actorUserId && req.seller_id !== actorUserId) {
      throw new Error('You do not have permission to view this private material request.');
    }
    return req;
  },

  async createPurchaseRequest(
    data: Omit<PurchaseRequest, 'id' | 'created_at' | 'status' | 'seller_id'> & { seller_id?: string }
  ): Promise<PurchaseRequest> {
    const material = await this.getMaterialById(data.material_id);
    if (!material) throw new Error('Material listing not found or has been removed.');
    if (material.status !== 'available') {
      throw new Error('This material is no longer available for requests.');
    }

    const activeUid = await getAuthenticatedUid();
    const buyerId = activeUid || data.buyer_id;
    if (!buyerId) throw new Error('Please sign in to send a purchase request.');

    // NEVER trust a frontend-supplied seller_id — derive strictly from authoritative material record!
    const authoritativeSellerId = material.seller_id;
    if (buyerId === authoritativeSellerId) {
      throw new Error('You cannot send a purchase request for your own material listing.');
    }

    const qty = Number(data.requested_quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Requested quantity must be greater than zero.');
    }
    if (material.min_order_quantity && qty < material.min_order_quantity && material.available_quantity >= material.min_order_quantity) {
      throw new Error(`Minimum order quantity for this material is ${material.min_order_quantity} ${material.unit}.`);
    }
    if (qty > material.available_quantity) {
      throw new Error(`Requested quantity exceeds available stock (${material.available_quantity} ${material.unit}).`);
    }

    // Duplicate pending request safeguard
    const existingForBuyer = await this.getPurchaseRequests({ buyerId });
    const duplicatePending = existingForBuyer.find(
      (r) => r.material_id === material.id && r.status === 'pending'
    );
    if (duplicatePending) {
      throw new Error('You already have a pending request for this material. Track it in My Requests.');
    }

    const unitPrice =
      data.offered_price_per_unit && Number(data.offered_price_per_unit) > 0
        ? Number(data.offered_price_per_unit)
        : material.selling_price;
    const totalAmount = qty * unitPrice;
    const createdAt = new Date().toISOString();

    if (supabase && activeUid && isUuid(activeUid) && isUuid(material.id) && isUuid(authoritativeSellerId)) {
      const fullInsert: Record<string, any> = {
        material_id: material.id,
        buyer_id: activeUid,
        seller_id: authoritativeSellerId,
        requested_quantity: qty,
        offered_price_per_unit: unitPrice,
        total_amount: totalAmount,
        delivery_preference: data.delivery_preference || 'Self Pickup from Site',
        contact_preference: data.contact_preference || 'In-Platform Message',
        message: data.message?.trim() || null,
        status: 'pending',
      };

      let { data: inserted, error } = await supabase
        .from('purchase_requests')
        .insert(fullInsert)
        .select('id, created_at')
        .single();

      if (error && isMissingColumnError(error)) {
        const coreInsert = {
          material_id: material.id,
          buyer_id: activeUid,
          seller_id: authoritativeSellerId,
          requested_quantity: qty,
          offered_price_per_unit: unitPrice,
          total_amount: totalAmount,
          delivery_preference: data.delivery_preference || 'Self Pickup from Site',
          message: data.message?.trim() || null,
          status: 'pending',
        };
        const retry = await supabase.from('purchase_requests').insert(coreInsert).select('id, created_at').single();
        inserted = retry.data;
        error = retry.error;
      }

      if (error || !inserted?.id) {
        throw new Error(error?.message || 'Could not submit request to database. Please try again.');
      }

      const newRequest: PurchaseRequest = {
        ...data,
        id: inserted.id,
        buyer_id: activeUid,
        seller_id: authoritativeSellerId,
        material_title: material.title,
        material_category: material.category,
        material_image: material.images[0],
        material_location: material.location_name,
        unit: material.unit,
        offered_price_per_unit: unitPrice,
        total_amount: totalAmount,
        status: 'pending',
        created_at: inserted.created_at || createdAt,
      };

      // Send persistent DB notification strictly to the material's seller
      await this.addNotification({
        user_id: authoritativeSellerId,
        sender_id: activeUid,
        sender_name: data.buyer_name || 'Buyer',
        request_id: newRequest.id,
        material_id: material.id,
        material_title: material.title,
        requested_quantity: qty,
        requested_unit: material.unit,
        request_status: 'pending',
        title: 'New Material Request',
        message: `${data.buyer_name || 'A buyer'} requested ${qty} ${material.unit} of "${material.title}".${
          data.message?.trim() ? ` Message: "${data.message.trim().slice(0, 90)}"` : ''
        }`,
        type: 'request_received',
        link: `/requests/${newRequest.id}`,
      });

      emitEvent(EVENTS.REQUESTS);
      return newRequest;
    }

    // Local shared store fallback for offline/demo personas
    const requests = getStored<PurchaseRequest[]>('requests', []);
    const newId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newRequest: PurchaseRequest = {
      ...data,
      id: newId,
      buyer_id: buyerId,
      seller_id: authoritativeSellerId,
      material_title: material.title,
      material_category: material.category,
      material_image: material.images[0],
      material_location: material.location_name,
      seller_name: material.seller_name,
      seller_phone: material.seller_phone,
      seller_company: material.seller_company,
      unit: material.unit,
      offered_price_per_unit: unitPrice,
      total_amount: totalAmount,
      status: 'pending',
      created_at: createdAt,
    };

    requests.unshift(newRequest);
    setStored('requests', requests);

    await this.addNotification({
      user_id: authoritativeSellerId,
      sender_id: buyerId,
      sender_name: data.buyer_name || 'Buyer',
      request_id: newRequest.id,
      material_id: material.id,
      material_title: material.title,
      requested_quantity: qty,
      requested_unit: material.unit,
      request_status: 'pending',
      title: 'New Material Request',
      message: `${data.buyer_name || 'A buyer'} requested ${qty} ${material.unit} of "${material.title}".${
        data.message?.trim() ? ` Message: "${data.message.trim().slice(0, 90)}"` : ''
      }`,
      type: 'request_received',
      link: `/requests/${newRequest.id}`,
    });

    emitEvent(EVENTS.REQUESTS);
    return newRequest;
  },

  async respondToPurchaseRequest(
    requestId: string,
    actorSellerId: string,
    action: 'accept' | 'reject',
    reason?: string
  ): Promise<PurchaseRequest> {
    const req = await this.getPurchaseRequestById(requestId);
    if (!req) throw new Error('Purchase request not found.');

    const activeUid = await getAuthenticatedUid();
    const effectiveActor = activeUid || actorSellerId;
    if (req.seller_id !== effectiveActor) {
      throw new Error('Only the seller of this material can accept or reject this request.');
    }
    if (req.status !== 'pending') {
      throw new Error(`This request has already been ${req.status}.`);
    }

    const updatedAt = new Date().toISOString();

    if (action === 'reject') {
      const rejectionReason = reason?.trim() || 'Declined by seller.';
      if (supabase && isUuid(requestId) && activeUid) {
        const { error } = await supabase
          .from('purchase_requests')
          .update({ status: 'rejected', rejection_reason: rejectionReason, updated_at: updatedAt })
          .eq('id', requestId)
          .eq('seller_id', activeUid);
        if (error) {
          throw new Error(`Could not reject request: ${error.message}`);
        }
      } else {
        const localReqs = getStored<PurchaseRequest[]>('requests', []);
        const idx = localReqs.findIndex((r) => r.id === requestId);
        if (idx >= 0) {
          localReqs[idx] = { ...localReqs[idx], status: 'rejected', rejection_reason: rejectionReason, updated_at: updatedAt };
          setStored('requests', localReqs);
        }
      }

      await this.addNotification({
        user_id: req.buyer_id,
        sender_id: req.seller_id,
        sender_name: req.seller_name || 'Seller',
        request_id: req.id,
        material_id: req.material_id,
        material_title: req.material_title,
        requested_quantity: req.requested_quantity,
        requested_unit: req.unit,
        request_status: 'rejected',
        title: 'Request Rejected',
        message: `Your request for ${req.requested_quantity} ${req.unit} of "${req.material_title}" was rejected: ${rejectionReason}`,
        type: 'request_rejected',
        link: `/requests/${req.id}`,
      });

      emitEvent(EVENTS.REQUESTS);
      return { ...req, status: 'rejected', rejection_reason: rejectionReason, updated_at: updatedAt };
    }

    // Action is 'accept'
    const material = await this.getMaterialById(req.material_id);
    if (!material) throw new Error('Material listing no longer exists.');
    if (material.available_quantity < req.requested_quantity) {
      throw new Error(
        `Not enough remaining quantity (${material.available_quantity} ${material.unit}) to accept this request.`
      );
    }

    // 1. Update request status to 'accepted'
    if (supabase && isUuid(requestId) && activeUid) {
      const { error } = await supabase
        .from('purchase_requests')
        .update({ status: 'accepted', updated_at: updatedAt })
        .eq('id', requestId)
        .eq('seller_id', activeUid);
      if (error) {
        throw new Error(`Could not accept request: ${error.message}`);
      }
    } else {
      const localReqs = getStored<PurchaseRequest[]>('requests', []);
      const idx = localReqs.findIndex((r) => r.id === requestId);
      if (idx >= 0) {
        localReqs[idx] = { ...localReqs[idx], status: 'accepted', updated_at: updatedAt };
        setStored('requests', localReqs);
      }
    }

    // 2. Deduct available quantity on material
    const newQty = Math.max(0, material.available_quantity - req.requested_quantity);
    await this.updateMaterial(
      material.id,
      {
        available_quantity: newQty,
        status: newQty === 0 ? 'sold' : 'available',
      },
      effectiveActor
    );

    // 3. Record Transaction (DB keeps existing columns)
    const marketValue = (material.original_market_price || material.selling_price) * req.requested_quantity;
    const totalPrice = req.total_amount;
    await this.recordTransaction({
      purchase_request_id: req.id,
      material_id: material.id,
      material_title: material.title,
      material_category: material.category,
      buyer_id: req.buyer_id,
      buyer_name: req.buyer_name || 'Buyer',
      seller_id: req.seller_id,
      seller_name: req.seller_name || 'Seller',
      quantity: req.requested_quantity,
      unit: req.unit,
      unit_price: req.offered_price_per_unit,
      total_price: totalPrice,
      market_value: marketValue,
      money_saved: Math.max(0, marketValue - totalPrice),
      waste_diverted_kg: 0,
      status: 'completed',
      completion_date: updatedAt,
    });

    // 4. Notify Buyer strictly
    await this.addNotification({
      user_id: req.buyer_id,
      sender_id: req.seller_id,
      sender_name: req.seller_name || 'Seller',
      request_id: req.id,
      material_id: material.id,
      material_title: material.title,
      requested_quantity: req.requested_quantity,
      requested_unit: req.unit,
      request_status: 'accepted',
      title: 'Request Accepted!',
      message: `${req.seller_name || 'The seller'} accepted your request for ${req.requested_quantity} ${req.unit} of "${material.title}". Open the request to coordinate pickup.`,
      type: 'request_accepted',
      link: `/requests/${req.id}`,
    });

    emitEvent(EVENTS.REQUESTS);
    return { ...req, status: 'accepted', updated_at: updatedAt };
  },

  async cancelPurchaseRequest(requestId: string, actorBuyerId: string): Promise<PurchaseRequest> {
    const req = await this.getPurchaseRequestById(requestId);
    if (!req) throw new Error('Purchase request not found.');

    const activeUid = await getAuthenticatedUid();
    const effectiveActor = activeUid || actorBuyerId;
    if (req.buyer_id !== effectiveActor) {
      throw new Error('Only the buyer who submitted this request can cancel it.');
    }
    if (req.status !== 'pending') {
      throw new Error(`Only pending requests can be cancelled (current status: ${req.status}).`);
    }

    const updatedAt = new Date().toISOString();
    if (supabase && isUuid(requestId) && activeUid) {
      const { error } = await supabase
        .from('purchase_requests')
        .update({ status: 'cancelled', updated_at: updatedAt })
        .eq('id', requestId)
        .eq('buyer_id', activeUid);
      if (error) {
        throw new Error(`Could not cancel request: ${error.message}`);
      }
    } else {
      const localReqs = getStored<PurchaseRequest[]>('requests', []);
      const idx = localReqs.findIndex((r) => r.id === requestId);
      if (idx >= 0) {
        localReqs[idx] = { ...localReqs[idx], status: 'cancelled', updated_at: updatedAt };
        setStored('requests', localReqs);
      }
    }

    await this.addNotification({
      user_id: req.seller_id,
      sender_id: req.buyer_id,
      sender_name: req.buyer_name || 'Buyer',
      request_id: req.id,
      material_id: req.material_id,
      material_title: req.material_title,
      requested_quantity: req.requested_quantity,
      requested_unit: req.unit,
      request_status: 'cancelled',
      title: 'Request Cancelled by Buyer',
      message: `${req.buyer_name || 'The buyer'} cancelled their request for ${req.requested_quantity} ${req.unit} of "${req.material_title}".`,
      type: 'request_cancelled',
      link: `/requests/${req.id}`,
    });

    emitEvent(EVENTS.REQUESTS);
    return { ...req, status: 'cancelled', updated_at: updatedAt };
  },

  async sendInPlatformMessage(params: {
    senderId: string;
    senderName: string;
    recipientId: string;
    requestId: string;
    materialId: string;
    materialTitle: string;
    text: string;
  }): Promise<void> {
    const cleanText = params.text.trim();
    if (!cleanText) throw new Error('Please enter a message before sending.');
    const activeUid = await getAuthenticatedUid();
    await this.addNotification({
      user_id: params.recipientId,
      sender_id: activeUid || params.senderId,
      sender_name: params.senderName,
      request_id: params.requestId,
      material_id: params.materialId,
      material_title: params.materialTitle,
      title: `Message from ${params.senderName}`,
      message: cleanText,
      type: 'buyer_message',
      link: `/requests/${params.requestId}`,
    });
  },

  // ============================================================================
  // TRANSACTIONS (Scoped to buyer/seller participants)
  // ============================================================================
  async getTransactions(filter?: { buyerId?: string; sellerId?: string }): Promise<Transaction[]> {
    const localTxs = getStored<Transaction[]>('transactions', []);
    const materials = await this.getMaterials();
    const materialMap = new Map(materials.map((m) => [m.id, m]));
    const activeUid = await getAuthenticatedUid();

    if (supabase && activeUid && isUuid(activeUid)) {
      try {
        let query = supabase
          .from('transactions')
          .select('*')
          .order('created_at', { ascending: false });
        if (filter?.buyerId && isUuid(filter.buyerId)) query = query.eq('buyer_id', filter.buyerId);
        if (filter?.sellerId && isUuid(filter.sellerId)) query = query.eq('seller_id', filter.sellerId);

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          const userIds = Array.from(
            new Set(data.flatMap((r: any) => [r.buyer_id, r.seller_id]).filter(Boolean))
          );
          const profMap = new Map<string, UserProfile>();
          if (userIds.length > 0) {
            const { data: profs } = await supabase.from('profiles').select('*').in('id', userIds);
            if (Array.isArray(profs)) profs.forEach((p: any) => profMap.set(p.id, mapProfileRow(p)));
          }

          return data.map((row: any) => {
            const mat = materialMap.get(row.material_id);
            const buyer = profMap.get(row.buyer_id);
            const seller = profMap.get(row.seller_id);
            return {
              id: row.id,
              purchase_request_id: row.purchase_request_id || undefined,
              material_id: row.material_id,
              material_title: mat?.title || 'Material Order',
              material_category: (mat?.category || 'Other Construction Materials') as MaterialCategory,
              buyer_id: row.buyer_id,
              buyer_name: buyer?.full_name || 'Buyer',
              seller_id: row.seller_id,
              seller_name: seller?.full_name || 'Seller',
              quantity: Number(row.quantity),
              unit: mat?.unit || 'Units',
              unit_price: Number(row.unit_price),
              total_price: Number(row.total_price),
              market_value: Number(row.market_value || 0),
              money_saved: Number(row.money_saved || 0),
              waste_diverted_kg: Number(row.waste_diverted_kg || 0),
              status: row.status,
              completion_date: row.completion_date,
              created_at: row.created_at,
            };
          });
        }
      } catch (err) {
        console.warn('Supabase getTransactions warning:', err);
      }
    }

    let list = localTxs;
    if (filter?.buyerId) list = list.filter((t) => t.buyer_id === filter.buyerId);
    if (filter?.sellerId) list = list.filter((t) => t.seller_id === filter.sellerId);
    return list;
  },

  async recordTransaction(tx: Omit<Transaction, 'id' | 'created_at'>): Promise<Transaction> {
    let newId = `tx_${Date.now()}`;
    const activeUid = await getAuthenticatedUid();

    if (supabase && activeUid && isUuid(tx.material_id) && isUuid(tx.buyer_id) && isUuid(tx.seller_id)) {
      try {
        const { data, error } = await supabase
          .from('transactions')
          .insert({
            purchase_request_id: isUuid(tx.purchase_request_id) ? tx.purchase_request_id : null,
            material_id: tx.material_id,
            buyer_id: tx.buyer_id,
            seller_id: tx.seller_id,
            quantity: tx.quantity,
            unit_price: tx.unit_price,
            total_price: tx.total_price,
            market_value: tx.market_value,
            money_saved: tx.money_saved,
            waste_diverted_kg: tx.waste_diverted_kg,
            status: tx.status,
            completion_date: tx.completion_date,
          })
          .select('id')
          .single();
        if (!error && data?.id) {
          newId = data.id;
        }
      } catch (err) {
        console.warn('Supabase recordTransaction warning:', err);
      }
    }

    const newTx: Transaction = {
      ...tx,
      id: newId,
      created_at: new Date().toISOString(),
    };
    const localTxs = getStored<Transaction[]>('transactions', []);
    localTxs.unshift(newTx);
    setStored('transactions', localTxs);
    return newTx;
  },

  // ============================================================================
  // NOTIFICATIONS (Strictly Recipient-Scoped & Persistent)
  // ============================================================================
  async getNotifications(userId?: string): Promise<NotificationItem[]> {
    if (!userId) return [];
    const activeUid = await getAuthenticatedUid();

    if (supabase && activeUid && isUuid(userId) && activeUid === userId) {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          return data.map((row: any) => ({
            id: row.id,
            user_id: row.user_id,
            sender_id: row.sender_id || undefined,
            request_id: row.request_id || undefined,
            material_id: row.material_id || undefined,
            requested_quantity: row.requested_quantity !== null && row.requested_quantity !== undefined ? Number(row.requested_quantity) : undefined,
            requested_unit: row.requested_unit || undefined,
            request_status: row.request_status || undefined,
            title: row.title,
            message: row.message,
            type: row.type,
            link: row.link || undefined,
            is_read: Boolean(row.is_read),
            created_at: row.created_at,
          }));
        }
      } catch (err) {
        console.warn('Supabase getNotifications warning:', err);
      }
    }

    const all = getStored<NotificationItem[]>('notifications', []);
    return all
      .filter((n) => n.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async addNotification(
    notif: Omit<NotificationItem, 'id' | 'created_at' | 'is_read'>
  ): Promise<NotificationItem> {
    let newId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();
    const activeUid = await getAuthenticatedUid();

    if (supabase && activeUid && isUuid(notif.user_id)) {
      const fullPayload: Record<string, any> = {
        user_id: notif.user_id,
        sender_id: activeUid,
        request_id: isUuid(notif.request_id) ? notif.request_id : null,
        material_id: isUuid(notif.material_id) ? notif.material_id : null,
        requested_quantity: notif.requested_quantity ?? null,
        requested_unit: notif.requested_unit || null,
        request_status: notif.request_status || null,
        title: notif.title,
        message: notif.message,
        type: notif.type,
        link: notif.link || null,
        is_read: false,
      };

      let { data, error } = await supabase
        .from('notifications')
        .insert(fullPayload)
        .select('id')
        .single();

      if (error && (isMissingColumnError(error) || String(error.message || '').includes('check constraint'))) {
        const legacyType = ['request_received', 'request_accepted', 'request_rejected', 'listing_sold', 'transaction_completed', 'system'].includes(notif.type)
          ? notif.type
          : 'system';
        const retry = await supabase
          .from('notifications')
          .insert({
            user_id: notif.user_id,
            title: notif.title,
            message: notif.message,
            type: legacyType,
            link: notif.link || null,
            is_read: false,
          })
          .select('id')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (!error && data?.id) {
        newId = data.id;
        emitEvent(EVENTS.NOTIFICATIONS);
        return {
          ...notif,
          id: newId,
          is_read: false,
          created_at: createdAt,
        };
      }
      console.warn('Supabase addNotification warning:', error?.message);
    }

    const all = getStored<NotificationItem[]>('notifications', []);
    const newNotif: NotificationItem = {
      ...notif,
      id: newId,
      is_read: false,
      created_at: createdAt,
    };
    all.unshift(newNotif);
    setStored('notifications', all);
    emitEvent(EVENTS.NOTIFICATIONS);
    return newNotif;
  },

  async markNotificationAsRead(id: string, userId?: string): Promise<void> {
    const activeUid = await getAuthenticatedUid();
    if (supabase && isUuid(id) && activeUid) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', activeUid);
    } else {
      const all = getStored<NotificationItem[]>('notifications', []);
      const notif = all.find((n) => n.id === id && (!userId || n.user_id === userId));
      if (notif) {
        notif.is_read = true;
        setStored('notifications', all);
      }
    }
    emitEvent(EVENTS.NOTIFICATIONS);
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    const activeUid = await getAuthenticatedUid();
    if (supabase && isUuid(userId) && activeUid === userId) {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId);
    } else {
      const all = getStored<NotificationItem[]>('notifications', []);
      all.forEach((n) => {
        if (n.user_id === userId) n.is_read = true;
      });
      setStored('notifications', all);
    }
    emitEvent(EVENTS.NOTIFICATIONS);
  },

  // Aggregated Platform Metrics (Live from central records)
  async getPlatformMetrics(): Promise<PlatformMetrics> {
    const [materials, transactions, sites, profiles] = await Promise.all([
      this.getMaterials(),
      this.getTransactions(),
      this.getConstructionSites(),
      this.getProfiles(),
    ]);

    const activeListings = materials.filter((m) => m.status === 'available');
    const totalAvailableMaterialsCount = activeListings.reduce(
      (sum, m) => sum + Number(m.available_quantity),
      0
    );

    const buyers = profiles.filter((p) => p.user_type === 'buyer' || p.user_type === 'both');
    const sellers = profiles.filter((p) => p.user_type === 'seller' || p.user_type === 'both');

    return {
      totalActiveListings: activeListings.length,
      totalAvailableMaterialsCount: Math.round(totalAvailableMaterialsCount),
      totalBuyers: buyers.length,
      totalSellers: sellers.length,
      totalSuccessfulTransactions: transactions.length,
      totalMoneySaved: 0,
      totalMaterialReusedKg: 0,
      estimatedWasteReducedKg: 0,
      co2DivertedKg: 0,
      activeConstructionSitesCount: sites.length,
    };
  },
};
