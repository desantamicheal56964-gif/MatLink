import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Clock,
  CheckCircle,
  XCircle,
  Ban,
  Phone,
  ArrowRight,
  Package,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { PurchaseRequest, MaterialListing } from '../types';

interface BuyerDashboardProps {
  onNavigate: (page: string, params?: any) => void;
}

const STATUS_STYLE: Record<PurchaseRequest['status'], { label: string; cls: string }> = {
  pending: { label: 'PENDING', cls: 'bg-amber-100 text-amber-800' },
  accepted: { label: 'ACCEPTED', cls: 'bg-emerald-100 text-emerald-800' },
  completed: { label: 'COMPLETED', cls: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'REJECTED', cls: 'bg-rose-100 text-rose-800' },
  cancelled: { label: 'CANCELLED', cls: 'bg-gray-100 text-gray-600' },
};

export const BuyerDashboard: React.FC<BuyerDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [recommendedMaterials, setRecommendedMaterials] = useState<MaterialListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(
    async (silent = false) => {
      if (!user) {
        setRequests([]);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [scopedReqs, allMats] = await Promise.all([
          db.getPurchaseRequests({ buyerId: user.id }),
          db.getMaterials(),
        ]);
        // Strict ownership scoping: only requests submitted by the authenticated buyer
        setRequests(scopedReqs.filter((r) => r.buyer_id === user.id));
        setRecommendedMaterials(
          allMats
            .filter((m) => m.status === 'available' && m.available_quantity > 0 && m.seller_id !== user.id)
            .slice(0, 3)
        );
      } catch (err: any) {
        setError(err?.message || 'Unable to load your buyer dashboard right now.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    loadData(false);
    const unsubReqs = db.subscribeToRequests(user?.id, () => loadData(true));
    const unsubMats = db.subscribeToMaterials(() => loadData(true));
    return () => {
      unsubReqs();
      unsubMats();
    };
  }, [loadData, user?.id]);

  const handleCancelRequest = async (req: PurchaseRequest) => {
    if (!user || busyId) return;
    setBusyId(req.id);
    setError(null);
    try {
      await db.cancelPurchaseRequest(req.id, user.id);
      await loadData(true);
    } catch (err: any) {
      setError(err?.message || 'Could not cancel request.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const acceptedCount = requests.filter(
    (r) => r.status === 'accepted' || r.status === 'completed'
  ).length;
  const rejectedCount = requests.filter(
    (r) => r.status === 'rejected' || r.status === 'cancelled'
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7561A8] mb-1">
            <ShoppingBag className="w-4 h-4" />
            Buyer Procurement Portal
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#252536]">
            Buyer Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-[#8B8D98] mt-1">
            Track your live purchase requests and coordinate pickup details with sellers.
          </p>
        </div>

        <button
          onClick={() => onNavigate('explore')}
          className="self-start sm:self-auto px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#7561A8] hover:bg-[#51416F] text-white shadow-sm flex items-center gap-1.5"
        >
          Explore Marketplace
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Pending Requests</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600">{pendingCount}</p>
          <p className="text-[11px] text-[#8B8D98]">Awaiting seller confirmation</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Accepted Requests</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600">{acceptedCount}</p>
          <p className="text-[11px] text-[#8B8D98]">Approved for pickup or delivery</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Closed / Rejected</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-[#252536]">{rejectedCount}</p>
          <p className="text-[11px] text-[#8B8D98]">Rejected or cancelled requests</p>
        </div>
      </div>

      {/* Main Requests List */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="font-display font-bold text-base text-[#252536]">
            My Requests ({requests.length})
          </h3>
          <span className="text-xs text-[#8B8D98]">Live synced status updates</span>
        </div>

        {loading ? (
          <div className="py-12 text-center space-y-2">
            <Loader2 className="w-7 h-7 animate-spin text-[#7561A8] mx-auto" />
            <p className="text-xs text-[#8B8D98]">Loading your requests...</p>
          </div>
        ) : !user ? (
          <div className="py-12 text-center space-y-3">
            <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto" />
            <h4 className="font-bold text-sm text-[#252536]">Sign In to View Your Requests</h4>
            <button
              onClick={() => onNavigate('login')}
              className="px-4 py-2 bg-[#7561A8] text-white text-xs font-bold rounded-xl"
            >
              Sign In
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto" />
            <h4 className="font-bold text-sm text-[#252536]">No Purchase Requests Yet</h4>
            <p className="text-xs text-[#8B8D98] max-w-sm mx-auto">
              Browse live construction materials published by sellers across Pune and send a purchase request to get started.
            </p>
            <button
              onClick={() => onNavigate('explore')}
              className="px-4 py-2 bg-[#7561A8] text-white text-xs font-bold rounded-xl"
            >
              Browse Marketplace
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const badge = STATUS_STYLE[req.status] || STATUS_STYLE.pending;
              const isAccepted = req.status === 'accepted' || req.status === 'completed';
              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-gray-100 hover:border-[#7561A8]/30 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {req.material_image ? (
                      <img
                        src={req.material_image}
                        alt={req.material_title || 'Material'}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 bg-gray-100"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                        <Package className="w-6 h-6 text-gray-300" />
                      </div>
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-[#252536] truncate">
                          {req.material_title || 'Material Listing'}
                        </h4>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>

                      <div className="text-xs text-[#51416F] flex flex-wrap items-center gap-2">
                        <span>
                          Seller: <strong>{req.seller_name || 'Seller'}</strong>
                        </span>
                        <span>•</span>
                        <span>{req.delivery_preference}</span>
                        <span>•</span>
                        <span>{new Date(req.created_at).toLocaleDateString('en-IN')}</span>
                      </div>

                      {isAccepted && req.seller_phone && (
                        <div className="p-2 rounded-lg bg-emerald-50 text-emerald-900 text-xs inline-flex items-center gap-2 font-medium mt-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-700" />
                          <span>
                            Seller Phone: <strong>{req.seller_phone}</strong>
                          </span>
                        </div>
                      )}

                      {req.status === 'rejected' && req.rejection_reason && (
                        <p className="text-xs text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg mt-1">
                          Reason: {req.rejection_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100">
                    <div className="md:text-right">
                      <span className="text-[11px] text-[#8B8D98] block">Total Amount</span>
                      <p className="text-base font-extrabold text-[#7561A8]">
                        ₹{Number(req.total_amount).toLocaleString('en-IN')}
                      </p>
                      <span className="text-[11px] font-semibold text-[#252536]">
                        {req.requested_quantity} {req.unit} @ ₹
                        {Number(req.offered_price_per_unit).toLocaleString('en-IN')}/{req.unit}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('request-details', { id: req.id })}
                        className="px-3.5 py-1.5 rounded-lg bg-[#7561A8] hover:bg-[#51416F] text-white text-xs font-bold"
                      >
                        View Details
                      </button>
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleCancelRequest(req)}
                          className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {busyId === req.id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Marketplace Highlights (only shown when real listings exist) */}
      {recommendedMaterials.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-[#252536]">
              Recently Published Materials
            </h3>
            <button
              onClick={() => onNavigate('explore')}
              className="text-xs font-bold text-[#7561A8] hover:underline"
            >
              View All
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {recommendedMaterials.map((mat) => (
              <div
                key={mat.id}
                onClick={() => onNavigate('material-details', { id: mat.id })}
                className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer group p-3 space-y-2"
              >
                <div className="h-32 rounded-xl overflow-hidden bg-gray-100">
                  {mat.images[0] ? (
                    <img
                      src={mat.images[0]}
                      alt={mat.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-7 h-7 text-gray-300" />
                    </div>
                  )}
                </div>
                <h4 className="font-bold text-xs text-[#252536] line-clamp-1">{mat.title}</h4>
                <p className="text-[11px] text-[#8B8D98]">{mat.location_name}</p>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                  <span className="font-black text-[#7561A8]">
                    ₹{mat.selling_price.toLocaleString('en-IN')} /{mat.unit}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-bold">
                    {mat.available_quantity} {mat.unit}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
