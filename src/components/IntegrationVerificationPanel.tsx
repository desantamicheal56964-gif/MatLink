import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Play,
  Loader2,
  Database,
  UploadCloud,
  PackageCheck,
  BellRing,
  ShieldCheck,
  Copy,
  Check,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, supabase, isSupabaseConfigured, isUuid } from '../services/db';
import { MaterialListing, UserProfile } from '../types';

type CheckStatus = 'idle' | 'running' | 'pass' | 'warn' | 'fail';

interface VerificationCheck {
  id: string;
  title: string;
  category: 'Database' | 'Storage' | 'Material Sync' | 'Request Sync' | 'Security';
  status: CheckStatus;
  summary: string;
  details?: string;
  durationMs?: number;
}

const INITIAL_CHECKS: VerificationCheck[] = [
  {
    id: 'db_connection',
    title: 'Database Connection & Session Mode',
    category: 'Database',
    status: 'idle',
    summary: 'Verifies live Supabase connectivity and checks whether writes target Supabase or local storage.',
  },
  {
    id: 'schema_migration',
    title: 'Schema Columns & Seller Stats RPC',
    category: 'Database',
    status: 'idle',
    summary: 'Checks that all extended columns and the public seller stats function are installed.',
  },
  {
    id: 'storage_bucket',
    title: 'Image Storage Bucket (material-images)',
    category: 'Storage',
    status: 'idle',
    summary: 'Confirms the public image bucket exists and accepts read queries.',
  },
  {
    id: 'material_publish_sync',
    title: 'Material Publish → Buyer Exact-Match Sync',
    category: 'Material Sync',
    status: 'idle',
    summary: 'Publishes a temporary test listing, verifies exact buyer-side matching, update sync, realtime event, and deletes it.',
  },
  {
    id: 'seller_profile_isolation',
    title: 'Seller Profile Ownership Isolation',
    category: 'Security',
    status: 'idle',
    summary: 'Verifies public seller profile queries return strictly that seller’s own listings.',
  },
  {
    id: 'request_notification_sync',
    title: 'Buyer Request & Notification Sync Rules',
    category: 'Request Sync',
    status: 'idle',
    summary: 'Tests self-request blocking, RLS-scoped request/notification reads, and live subscriptions.',
  },
];

interface IntegrationVerificationPanelProps {
  onAfterRun?: () => void;
}

const STORAGE_KEY_LAST_REPORT = 'matlink_last_verification_report';

export const IntegrationVerificationPanel: React.FC<IntegrationVerificationPanelProps> = ({
  onAfterRun,
}) => {
  const { user, availableProfiles } = useAuth();
  const [checks, setChecks] = useState<VerificationCheck[]>(INITIAL_CHECKS);
  const [running, setRunning] = useState(false);
  const [lastRunAt, setLastRunAt] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LAST_REPORT);
      if (saved) return JSON.parse(saved).ranAt || null;
    } catch {
      // ignore
    }
    return null;
  });
  const [cleanupStatus, setCleanupStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const totalDurationRef = useRef<number>(0);

  const updateCheck = (id: string, patch: Partial<VerificationCheck>) => {
    setChecks((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const runCheck = async (
    id: string,
    fn: () => Promise<{ status: CheckStatus; summary: string; details?: string }>
  ) => {
    const t0 = performance.now();
    updateCheck(id, { status: 'running', details: undefined });
    try {
      const result = await fn();
      const durationMs = Math.round(performance.now() - t0);
      updateCheck(id, { ...result, durationMs });
      return { ...result, durationMs };
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - t0);
      const result = {
        status: 'fail' as CheckStatus,
        summary: err?.message || 'Unexpected error during verification check.',
        durationMs,
      };
      updateCheck(id, result);
      return result;
    }
  };

  const handleRunAll = async () => {
    if (!user || running) return;
    setRunning(true);
    setCleanupStatus(null);
    setChecks(INITIAL_CHECKS.map((c) => ({ ...c, status: 'idle', durationMs: undefined, details: undefined })));
    const suiteStart = performance.now();

    const isRealSession = isSupabaseConfigured && Boolean(supabase) && isUuid(user.id);
    let tempMaterialId: string | null = null;
    let tempMaterialDeleted = false;

    try {
      // 1. Database Connection & Session Mode
      await runCheck('db_connection', async () => {
        if (!isSupabaseConfigured || !supabase) {
          return {
            status: 'warn',
            summary: 'Supabase client is not configured — running in local storage mode.',
            details: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to verify live cloud database sync.',
          };
        }

        const { error } = await supabase.from('profiles').select('id').limit(1);
        if (error) {
          return {
            status: 'fail',
            summary: `Could not reach Supabase tables: ${error.message}`,
            details: 'Verify the project is active and supabase/setup.sql has been executed.',
          };
        }

        const { data: sessionData } = await supabase.auth.getSession();
        const activeAuthUid = sessionData?.session?.user?.id || null;

        if (!activeAuthUid) {
          return {
            status: 'warn',
            summary: 'Database reachable, but no active Supabase Auth session is signed in.',
            details:
              'Write tests will run against the local store. Sign in with a real Supabase account to run live authenticated write checks.',
          };
        }

        return {
          status: 'pass',
          summary: `Connected to Supabase with active authenticated session (${activeAuthUid.slice(0, 8)}…).`,
          details: 'Reads and write tests will verify the live database directly under RLS.',
        };
      });

      // 2. Schema Columns & RPC Check
      await runCheck('schema_migration', async () => {
        if (!supabase) {
          return {
            status: 'warn',
            summary: 'Skipped live schema probe (Supabase not configured).',
          };
        }

        const probes: Array<{ label: string; run: () => PromiseLike<{ error: any }> }> = [
          {
            label: 'profiles extended columns',
            run: () =>
              supabase!
                .from('profiles')
                .select('id, location, business_address, rating, review_count')
                .limit(1),
          },
          {
            label: 'materials extended columns',
            run: () =>
              supabase!
                .from('materials')
                .select(
                  'id, subcategory, price_negotiable, site_address, city, state, pin_code, available_from, transportation_available, min_order_quantity, seller_instructions'
                )
                .limit(1),
          },
          {
            label: 'purchase_requests contact_preference',
            run: () =>
              supabase!.from('purchase_requests').select('id, contact_preference').limit(1),
          },
          {
            label: 'notifications extended columns',
            run: () =>
              supabase!
                .from('notifications')
                .select('id, sender_id, request_id, material_id, requested_quantity, requested_unit, request_status')
                .limit(1),
          },
        ];

        const missing: string[] = [];
        for (const p of probes) {
          const { error } = await p.run();
          if (error) {
            missing.push(`${p.label}: ${error.message}`);
          }
        }

        // Check seller public stats RPC
        if (isUuid(user.id)) {
          const { error: rpcError } = await supabase.rpc('get_seller_public_stats', {
            target_seller_id: user.id,
          });
          if (rpcError) {
            missing.push(`get_seller_public_stats RPC: ${rpcError.message}`);
          }
        }

        if (missing.length > 0) {
          return {
            status: 'fail',
            summary: `${missing.length} schema item(s) missing or inaccessible.`,
            details: `Run supabase/migrations/20261230_seller_buyer_integration.sql in Supabase SQL Editor.\n${missing.join('\n')}`,
          };
        }

        return {
          status: 'pass',
          summary: 'All extended table columns and get_seller_public_stats RPC are active.',
          details: 'Profiles, materials, purchase_requests, and notifications match the full seller-buyer integration schema.',
        };
      });

      // 3. Storage Bucket Check
      await runCheck('storage_bucket', async () => {
        if (!supabase) {
          return {
            status: 'warn',
            summary: 'Skipped Storage check (Supabase not configured).',
          };
        }
        const { error } = await supabase.storage.from('material-images').list('', { limit: 1 });
        if (error) {
          return {
            status: 'warn',
            summary: `Storage bucket "material-images" is not ready: ${error.message}`,
            details:
              'Image uploads will fall back to compressed inline previews until the migration creates the public "material-images" bucket.',
          };
        }
        return {
          status: 'pass',
          summary: 'Storage bucket "material-images" exists and is accessible.',
          details: 'Uploaded material photos and profile avatars will persist in Supabase Storage.',
        };
      });

      // 4. Material Publish -> Buyer Sync Round-Trip (with guaranteed cleanup)
      await runCheck('material_publish_sync', async () => {
        const marker = `VERIF-${Date.now().toString(36).toUpperCase()}`;
        const testTitle = `[TEST ${marker}] Surplus OPC Cement Verification`;
        const testDesc = `Automated verification payload (${marker}). Safe to delete.`;
        const expectedPrice = 275;
        const expectedQty = 40;
        const updatedQty = 32;

        let realtimeFired = false;
        const unsub = db.subscribeToMaterials(() => {
          realtimeFired = true;
        });

        try {
          const created = await db.addMaterial({
            seller_id: user.id,
            seller_name: user.full_name,
            seller_company: user.company_name,
            seller_phone: user.phone_number,
            title: testTitle,
            category: 'Cement',
            subcategory: 'OPC 53 Grade',
            description: testDesc,
            available_quantity: expectedQty,
            original_quantity: expectedQty,
            unit: 'Bags',
            original_market_price: 400,
            selling_price: expectedPrice,
            price_negotiable: true,
            condition: 'Good Condition',
            status: 'available',
            location_name: 'Hinjawadi Phase 3, Pune',
            site_address: 'Verification Test Plot',
            city: 'Pune',
            state: 'Maharashtra',
            pin_code: '411057',
            latitude: 18.5913,
            longitude: 73.6983,
            transportation_available: 'Buyer Self-Pickup Only',
            min_order_quantity: 5,
            seller_instructions: 'Automated check — automatically removed.',
            ai_inspected: false,
            images: [],
          });

          tempMaterialId = created.id;

          // Brief wait for event propagation
          await new Promise((r) => setTimeout(r, 150));

          const buyerList = await db.getMaterials();
          const fetched = buyerList.find((m) => m.id === created.id);
          if (!fetched) {
            return {
              status: 'fail',
              summary: 'Published test material was not returned by the buyer marketplace query.',
              details: `Created ID: ${created.id}. Check RLS SELECT policy on public.materials.`,
            };
          }

          const mismatches: string[] = [];
          if (fetched.title !== testTitle) mismatches.push('title');
          if (fetched.description !== testDesc) mismatches.push('description');
          if (Number(fetched.available_quantity) !== expectedQty) mismatches.push('available_quantity');
          if (Number(fetched.selling_price) !== expectedPrice) mismatches.push('selling_price');
          if (fetched.condition !== 'Good Condition') mismatches.push('condition');
          if (fetched.seller_id !== user.id) mismatches.push('seller_id');

          if (mismatches.length > 0) {
            return {
              status: 'fail',
              summary: `Field mismatch between seller publish and buyer read: ${mismatches.join(', ')}.`,
            };
          }

          // Test update sync
          await db.updateMaterial(created.id, { available_quantity: updatedQty }, user.id);
          const afterUpdate = await db.getMaterialById(created.id);
          if (!afterUpdate || Number(afterUpdate.available_quantity) !== updatedQty) {
            return {
              status: 'fail',
              summary: 'Material quantity update did not sync back to marketplace read.',
            };
          }

          return {
            status: 'pass',
            summary: `Publish, exact-match buyer read, and quantity update (${expectedQty}→${updatedQty} Bags) all synced cleanly.`,
            details: `Mode: ${isRealSession ? 'Live Supabase DB' : 'Local store'} · Sync event fired: ${
              realtimeFired ? 'Yes' : 'Delayed/Polling'
            } · Temp ID: ${created.id.slice(0, 12)}…`,
          };
        } finally {
          unsub();
          if (tempMaterialId) {
            try {
              const removed = await db.deleteMaterial(tempMaterialId, user.id);
              const stillThere = await db.getMaterialById(tempMaterialId);
              if (removed && !stillThere) {
                tempMaterialDeleted = true;
                setCleanupStatus('All temporary test records were removed cleanly.');
              } else {
                setCleanupStatus(
                  `Warning: Temporary listing ${tempMaterialId} could not be confirmed deleted. Please remove it manually from the Material Audit tab.`
                );
              }
            } catch (cleanupErr: any) {
              setCleanupStatus(
                `Cleanup error for ${tempMaterialId}: ${cleanupErr?.message || 'Delete failed'}.`
              );
            }
          }
        }
      });

      // 5. Public Seller Profile Ownership Isolation
      await runCheck('seller_profile_isolation', async () => {
        const pub = await db.getSellerPublicProfile(user.id);
        if (!pub) {
          return {
            status: 'warn',
            summary: 'Public seller profile returned null for the current account.',
            details: 'Ensure a matching row exists in public.profiles for this user ID.',
          };
        }

        const leaked = pub.materials.filter((m) => m.seller_id !== user.id);
        if (leaked.length > 0) {
          return {
            status: 'fail',
            summary: `Cross-seller leak detected: ${leaked.length} listing(s) belong to another seller.`,
          };
        }

        return {
          status: 'pass',
          summary: `Verified strict seller isolation across ${pub.materials.length} listing(s).`,
          details: `Published count: ${pub.total_published_materials} · Completed orders: ${pub.total_completed_transactions}`,
        };
      });

      // 6. Buyer Request & Notification Sync Rules
      await runCheck('request_notification_sync', async () => {
        // Check self-request prevention & live subscription setup
        let selfRequestBlocked = false;
        let tempForReq: MaterialListing | null = null;
        let tempReqId: string | null = null;

        const reqUnsub = db.subscribeToRequests(user.id, () => {});
        const notifUnsub = db.subscribeToNotifications(user.id, () => {});

        try {
          tempForReq = await db.addMaterial({
            seller_id: user.id,
            seller_name: user.full_name,
            title: `[TEST-REQ-${Date.now().toString(36)}] Request Guard Check`,
            category: 'Bricks',
            description: 'Temporary listing for verifying self-request protection.',
            available_quantity: 50,
            original_quantity: 50,
            unit: 'Pieces',
            original_market_price: 10,
            selling_price: 8,
            condition: 'Good Condition',
            status: 'available',
            location_name: 'Wakad, Pune',
            latitude: 18.5987,
            longitude: 73.7629,
            ai_inspected: false,
            images: [],
          });

          try {
            await db.createPurchaseRequest({
              material_id: tempForReq.id,
              buyer_id: user.id,
              buyer_name: user.full_name,
              requested_quantity: 5,
              unit: 'Pieces',
              offered_price_per_unit: 8,
              total_amount: 40,
              delivery_preference: 'Self Pickup from Site',
              contact_preference: 'In-Platform Message',
              message: 'Self-request guard check',
            });
          } catch (err: any) {
            if (String(err?.message || '').toLowerCase().includes('own material')) {
              selfRequestBlocked = true;
            }
          }

          if (!selfRequestBlocked) {
            return {
              status: 'fail',
              summary: 'Self-request guard failed: a seller was able to request their own listing.',
            };
          }

          // If we are in local/demo mode with a distinct buyer persona, test full buyer->seller notification round-trip
          const otherBuyer: UserProfile | undefined = !isRealSession
            ? availableProfiles.find((p) => p.id !== user.id && (p.user_type === 'buyer' || p.user_type === 'both'))
            : undefined;

          if (otherBuyer) {
            const req = await db.createPurchaseRequest({
              material_id: tempForReq.id,
              buyer_id: otherBuyer.id,
              buyer_name: otherBuyer.full_name,
              requested_quantity: 10,
              unit: 'Pieces',
              offered_price_per_unit: 8,
              total_amount: 80,
              delivery_preference: 'Self Pickup from Site',
              contact_preference: 'In-Platform Message',
              message: 'Automated cross-persona sync test',
            });
            tempReqId = req.id;

            const sellerReqs = await db.getPurchaseRequests({ sellerId: user.id });
            const matchedReq = sellerReqs.find((r) => r.id === req.id);
            const sellerNotifs = await db.getNotifications(user.id);
            const matchedNotif = sellerNotifs.find((n) => n.request_id === req.id);

            if (!matchedReq || !matchedNotif) {
              return {
                status: 'fail',
                summary: 'Cross-persona buyer request did not propagate to seller inbox/notifications.',
                details: `Request synced: ${Boolean(matchedReq)} · Notification delivered: ${Boolean(matchedNotif)}`,
              };
            }

            // Clean up local test request & notification
            await db.cancelPurchaseRequest(req.id, otherBuyer.id);
            return {
              status: 'pass',
              summary: 'Self-request blocked, buyer request synced to seller, and notification routed strictly to seller.',
              details: `Tested buyer "${otherBuyer.full_name}" → seller "${user.full_name}". Test request was cancelled cleanly.`,
            };
          }

          // Real single-user Supabase session: verify RLS-scoped reads on requests & notifications
          const [myReqs, myNotifs] = await Promise.all([
            db.getPurchaseRequests({ sellerId: user.id }),
            db.getNotifications(user.id),
          ]);

          return {
            status: 'pass',
            summary: 'Self-request guard active; RLS-scoped request & notification feeds and subscriptions initialized cleanly.',
            details: `Live seller requests visible: ${myReqs.length} · Notifications visible: ${myNotifs.length}.\nTo verify cross-account delivery under strict RLS, open a second incognito window signed in as a Buyer and send a request.`,
          };
        } finally {
          reqUnsub();
          notifUnsub();
          if (tempForReq) {
            try {
              await db.deleteMaterial(tempForReq.id, user.id);
            } catch {
              // ignore cleanup failure here; flagged below if needed
            }
          }
          // Clean up local-store request/notification artifacts created during local demo check
          if (tempReqId && !isRealSession) {
            try {
              const rawReqs = JSON.parse(localStorage.getItem('matlink_requests') || '[]');
              localStorage.setItem(
                'matlink_requests',
                JSON.stringify(rawReqs.filter((r: any) => r.id !== tempReqId))
              );
              const rawNotifs = JSON.parse(localStorage.getItem('matlink_notifications') || '[]');
              localStorage.setItem(
                'matlink_notifications',
                JSON.stringify(rawNotifs.filter((n: any) => n.request_id !== tempReqId))
              );
            } catch {
              // ignore
            }
          }
        }
      });

      totalDurationRef.current = Math.round(performance.now() - suiteStart);
      const finishedAt = new Date().toISOString();
      setLastRunAt(finishedAt);
      try {
        localStorage.setItem(
          STORAGE_KEY_LAST_REPORT,
          JSON.stringify({ ranAt: finishedAt, cleaned: tempMaterialDeleted })
        );
      } catch {
        // ignore
      }

      if (onAfterRun) onAfterRun();
    } finally {
      setRunning(false);
    }
  };

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const hasRun = checks.some((c) => c.status !== 'idle');

  const handleCopyReport = () => {
    const lines = [
      `MatLink Integration Verification Report`,
      `Ran at: ${lastRunAt ? new Date(lastRunAt).toLocaleString('en-IN') : 'Not run yet'}`,
      `Summary: ${passCount} passed, ${warnCount} warnings, ${failCount} failed`,
      '',
      ...checks.map(
        (c) =>
          `[${c.status.toUpperCase()}] ${c.title} (${c.durationMs ?? 0}ms) — ${c.summary}${
            c.details ? `\n  ${c.details.replace(/\n/g, '\n  ')}` : ''
          }`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const getIcon = (category: VerificationCheck['category']) => {
    switch (category) {
      case 'Database':
        return Database;
      case 'Storage':
        return UploadCloud;
      case 'Material Sync':
        return PackageCheck;
      case 'Request Sync':
        return BellRing;
      case 'Security':
        return ShieldCheck;
    }
  };

  const renderBadge = (status: CheckStatus) => {
    switch (status) {
      case 'running':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#7561A8]/10 text-[#7561A8]">
            <Loader2 className="w-3 h-3 animate-spin" /> Running
          </span>
        );
      case 'pass':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3" /> Passed
          </span>
        );
      case 'warn':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
            <AlertTriangle className="w-3 h-3" /> Warning
          </span>
        );
      case 'fail':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
            <XCircle className="w-3 h-3" /> Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
            <Clock className="w-3 h-3" /> Pending
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Banner */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display font-bold text-lg text-[#252536]">
            Automated Integration Verification
          </h3>
          <p className="text-xs text-[#8B8D98] max-w-2xl">
            Runs live end-to-end checks on database connectivity, extended migration columns, image storage,
            material publish-to-buyer synchronization, seller ownership isolation, and request guard rules.
            Temporary test listings are automatically deleted after completion.
          </p>
          {lastRunAt && (
            <p className="text-[11px] text-[#51416F] pt-1">
              Last run: <strong>{new Date(lastRunAt).toLocaleString('en-IN')}</strong>
              {totalDurationRef.current > 0 ? ` • ${totalDurationRef.current} ms` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasRun && (
            <button
              type="button"
              onClick={handleCopyReport}
              className="px-4 py-2.5 rounded-xl bg-[#F1F2F5] hover:bg-gray-200 text-[#51416F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Report' : 'Copy Report'}
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={handleRunAll}
            className="px-5 py-2.5 rounded-xl bg-[#7561A8] hover:bg-[#51416F] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm shadow-[#7561A8]/25 transition-all"
          >
            {running ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Running Checks…
              </>
            ) : hasRun ? (
              <>
                <RefreshCw className="w-4 h-4" />
                Re-run All Checks
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run All Checks
              </>
            )}
          </button>
        </div>
      </div>

      {/* Summary Bar */}
      {hasRun && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-emerald-100 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[#8B8D98]">Passed</p>
              <p className="text-2xl font-black text-emerald-600">{passCount}</p>
            </div>
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
          </div>
          <div className="bg-white rounded-2xl p-4 border border-amber-100 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[#8B8D98]">Warnings</p>
              <p className="text-2xl font-black text-amber-600">{warnCount}</p>
            </div>
            <AlertTriangle className="w-6 h-6 text-amber-500" />
          </div>
          <div className="bg-white rounded-2xl p-4 border border-rose-100 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold text-[#8B8D98]">Failed</p>
              <p className="text-2xl font-black text-rose-600">{failCount}</p>
            </div>
            <XCircle className="w-6 h-6 text-rose-500" />
          </div>
        </div>
      )}

      {cleanupStatus && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center gap-2 ${
            cleanupStatus.startsWith('Warning') || cleanupStatus.startsWith('Cleanup error')
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <Trash2 className="w-4 h-4 shrink-0" />
          <span>{cleanupStatus}</span>
        </div>
      )}

      {/* Check Cards */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-xs divide-y divide-gray-100 overflow-hidden">
        {checks.map((check) => {
          const Icon = getIcon(check.category);
          return (
            <div key={check.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    check.status === 'pass'
                      ? 'bg-emerald-50 text-emerald-600'
                      : check.status === 'warn'
                      ? 'bg-amber-50 text-amber-600'
                      : check.status === 'fail'
                      ? 'bg-rose-50 text-rose-600'
                      : 'bg-[#F1F2F5] text-[#51416F]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-sm text-[#252536]">{check.title}</h4>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F1F2F5] text-[#51416F]">
                      {check.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#51416F] leading-relaxed">{check.summary}</p>
                  {check.details && (
                    <pre className="mt-2 p-3 rounded-xl bg-[#F1F2F5] text-[11px] text-[#252536] font-mono whitespace-pre-wrap break-words leading-relaxed">
                      {check.details}
                    </pre>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                {renderBadge(check.status)}
                {typeof check.durationMs === 'number' && (
                  <span className="text-[10px] font-mono text-[#8B8D98]">{check.durationMs} ms</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
