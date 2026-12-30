import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  PlusCircle,
  CheckCircle,
  Clock,
  DollarSign,
  Layers,
  Edit2,
  Trash2,
  Check,
  Building,
  MapPin,
  AlertCircle,
  ShieldCheck,
  Star,
  Eye,
  EyeOff,
  Mail,
  Phone,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { MaterialListing, PurchaseRequest, Transaction } from '../types';

interface SellerDashboardProps {
  onNavigate: (page: string, params?: any) => void;
}

export const SellerDashboard: React.FC<SellerDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [myListings, setMyListings] = useState<MaterialListing[]>([]);
  const [receivedRequests, setReceivedRequests] = useState<PurchaseRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'listings' | 'requests'>('listings');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  // Action busy guard
  const [busyId, setBusyId] = useState<string | null>(null);

  // Inline decline reason modal
  const [decliningRequestId, setDecliningRequestId] = useState<string | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  // Inline delete / mark-sold / deactivate confirmation modal
  const [confirmAction, setConfirmAction] = useState<{
    type: 'sold' | 'delete' | 'deactivate' | 'activate';
    id: string;
    title: string;
  } | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!user?.id) {
      setMyListings([]);
      setReceivedRequests([]);
      setTransactions([]);
      setLoading(false);
      return;
    }

    if (!silent) setLoading(true);
    try {
      const [allMats, myReqs, myTxs] = await Promise.all([
        db.getMaterials(),
        db.getPurchaseRequests({ sellerId: user.id }),
        db.getTransactions({ sellerId: user.id }),
      ]);
      // STRICT ownership scoping: never show another seller's materials or requests
      setMyListings(allMats.filter((m) => m.seller_id === user.id));
      setReceivedRequests(myReqs.filter((r) => r.seller_id === user.id));
      setTransactions(myTxs.filter((t) => t.seller_id === user.id));
    } catch (err: any) {
      setStatusError(err?.message || 'Unable to load seller dashboard data.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData(false);
    const unsubMats = db.subscribeToMaterials(() => loadData(true));
    const unsubReqs = db.subscribeToRequests(user?.id, () => loadData(true));
    return () => {
      unsubMats();
      unsubReqs();
    };
  }, [loadData, user?.id]);

  const showToast = (msg: string) => {
    setStatusSuccess(msg);
    setTimeout(() => setStatusSuccess(null), 3500);
  };

  const handleAcceptRequest = async (requestId: string) => {
    if (!user || busyId) return;
    setStatusError(null);
    setBusyId(requestId);
    try {
      await db.respondToPurchaseRequest(requestId, user.id, 'accept');
      showToast('Request accepted. Inventory updated and buyer notified.');
      await loadData(true);
    } catch (err: any) {
      setStatusError(err?.message || 'Error accepting request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDecline = async () => {
    if (!user || !decliningRequestId || busyId) return;
    setStatusError(null);
    setBusyId(decliningRequestId);
    try {
      await db.respondToPurchaseRequest(
        decliningRequestId,
        user.id,
        'reject',
        declineReason.trim() || 'Material no longer available in this quantity.'
      );
      setDecliningRequestId(null);
      setDeclineReason('');
      showToast('Request rejected and buyer notified.');
      await loadData(true);
    } catch (err: any) {
      setStatusError(err?.message || 'Error rejecting request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmListingAction = async () => {
    if (!user || !confirmAction || busyId) return;
    setStatusError(null);
    setBusyId(confirmAction.id);
    try {
      if (confirmAction.type === 'sold') {
        await db.updateMaterial(confirmAction.id, { status: 'sold', available_quantity: 0 }, user.id);
        showToast('Material marked as sold.');
      } else if (confirmAction.type === 'deactivate') {
        await db.updateMaterial(confirmAction.id, { status: 'unlisted' }, user.id);
        showToast('Material hidden from active buyer listings.');
      } else if (confirmAction.type === 'activate') {
        await db.updateMaterial(confirmAction.id, { status: 'available' }, user.id);
        showToast('Material is active again in the Buyer Marketplace.');
      } else {
        await db.deleteMaterial(confirmAction.id, user.id);
        showToast('Material listing deleted.');
      }
      setConfirmAction(null);
      await loadData(true);
    } catch (err: any) {
      setStatusError(err?.message || 'Unable to update listing.');
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = myListings.filter((m) => m.status === 'available').length;
  const pendingRequests = receivedRequests.filter((r) => r.status === 'pending');
  const acceptedRequests = receivedRequests.filter(
    (r) => r.status === 'accepted' || r.status === 'completed'
  );
  const totalEarnings = transactions.reduce((sum, t) => sum + t.total_price, 0);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Building className="w-12 h-12 text-[#7561A8] mx-auto" />
        <h2 className="font-display font-bold text-2xl text-[#252536]">Seller Sign In Required</h2>
        <p className="text-xs text-[#8B8D98]">Sign in to publish materials and manage buyer requests.</p>
        <button
          onClick={() => onNavigate('login')}
          className="px-6 py-3 rounded-xl font-bold text-sm bg-[#7561A8] text-white"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Seller Profile Header Card */}
      <div className="bg-white p-6 rounded-3xl border border-gray-200/80 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <img
              src={user.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
              alt={user.full_name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover ring-4 ring-[#7561A8]/15 shrink-0"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#252536]">
                  {user.company_name || user.full_name}
                </h1>
                {user.is_verified && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verified Seller
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-[#51416F]">{user.full_name}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8B8D98] pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" /> {user.email}
                </span>
                {user.phone_number && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {user.phone_number}
                  </span>
                )}
                {user.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {user.location}
                  </span>
                )}
                {user.created_at && (
                  <span>
                    Member since {new Date(user.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                  </span>
                )}
                {user.rating !== null && user.rating !== undefined && (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {user.rating.toFixed(1)} ({user.review_count || 0})
                  </span>
                )}
              </div>
              {user.business_address && (
                <p className="text-[11px] text-[#8B8D98]">{user.business_address}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="px-4 py-2.5 rounded-xl font-bold text-xs border border-gray-200 hover:border-[#7561A8] text-[#252536] bg-[#F1F2F5] hover:bg-white whitespace-nowrap"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => onNavigate('seller-profile', { sellerId: user.id })}
              className="px-4 py-2.5 rounded-xl font-bold text-xs border border-gray-200 hover:border-[#7561A8] text-[#51416F] bg-white whitespace-nowrap"
            >
              Public Profile
            </button>
            <button
              type="button"
              onClick={() => onNavigate('seller-sell')}
              className="px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#7561A8] hover:bg-[#51416F] text-white shadow-sm flex items-center gap-1.5 whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Publish Material</span>
            </button>
          </div>
        </div>
      </div>

      {statusError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{statusError}</span>
        </div>
      )}

      {statusSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{statusSuccess}</span>
        </div>
      )}

      {/* 4 Seller Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Published Materials</span>
            <Layers className="w-4 h-4 text-[#7561A8]" />
          </div>
          <p className="text-2xl font-black text-[#252536] tabular-nums">
            {loading ? '...' : myListings.length}
          </p>
          <p className="text-[11px] text-[#8B8D98]">{activeCount} active right now</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Pending Requests</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 tabular-nums">
            {loading ? '...' : pendingRequests.length}
          </p>
          <p className="text-[11px] text-[#8B8D98]">Waiting for your response</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Successful Orders</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600 tabular-nums">
            {loading ? '...' : Math.max(acceptedRequests.length, transactions.length)}
          </p>
          <p className="text-[11px] text-[#8B8D98]">Accepted &amp; completed</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span>Total Order Value</span>
            <DollarSign className="w-4 h-4 text-[#7561A8]" />
          </div>
          <p className="text-2xl font-black text-[#7561A8] tabular-nums">
            {loading ? '...' : `₹${totalEarnings.toLocaleString('en-IN')}`}
          </p>
          <p className="text-[11px] text-[#8B8D98]">From confirmed orders</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'listings'
              ? 'border-[#7561A8] text-[#7561A8]'
              : 'border-transparent text-[#8B8D98] hover:text-[#252536]'
          }`}
        >
          My Published Materials ({myListings.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'requests'
              ? 'border-[#7561A8] text-[#7561A8]'
              : 'border-transparent text-[#8B8D98] hover:text-[#252536]'
          }`}
        >
          <span>Incoming Buyer Requests ({receivedRequests.length})</span>
          {pendingRequests.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
              {pendingRequests.length} Pending
            </span>
          )}
        </button>
      </div>

      {/* Tab 1: My Published Materials */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-4 border-[#7561A8] border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : myListings.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-gray-200/80 space-y-3">
              <Layers className="w-10 h-10 text-gray-300 mx-auto" />
              <h3 className="font-bold text-sm text-[#252536]">No Materials Published Yet</h3>
              <p className="text-xs text-[#8B8D98] max-w-sm mx-auto">
                Publish your leftover construction materials to make them immediately available in the Buyer Marketplace.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('seller-sell')}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#7561A8] text-white"
              >
                Publish First Material
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myListings.map((mat) => (
                <div
                  key={mat.id}
                  className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="relative h-44 rounded-xl overflow-hidden bg-gray-100">
                      {mat.images[0] ? (
                        <img
                          src={mat.images[0]}
                          alt={mat.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[#8B8D98]">
                          No Image
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shadow-xs ${
                          mat.status === 'available'
                            ? 'bg-emerald-600 text-white'
                            : mat.status === 'unlisted'
                            ? 'bg-gray-700 text-white'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        {mat.status === 'available' ? 'Active' : mat.status === 'unlisted' ? 'Hidden' : 'Sold'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#8B8D98]">
                      <span className="font-semibold text-[#7561A8]">{mat.category}</span>
                      <span className="font-medium text-[#51416F]">{mat.condition}</span>
                    </div>

                    <div>
                      <h3 className="font-bold text-sm text-[#252536] line-clamp-1">{mat.title}</h3>
                      <p className="text-xs text-[#8B8D98] line-clamp-1">{mat.location_name}</p>
                      <p className="text-[10px] text-[#8B8D98] font-mono mt-0.5 truncate">ID: {mat.id}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                      <div className="p-2.5 rounded-xl bg-[#F1F2F5]">
                        <span className="text-[10px] text-[#8B8D98] block">Available</span>
                        <span className="font-bold text-[#252536] tabular-nums">
                          {mat.available_quantity} {mat.unit}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#F1F2F5]">
                        <span className="text-[10px] text-[#8B8D98] block">Price / {mat.unit}</span>
                        <span className="font-bold text-[#7561A8] tabular-nums">
                          ₹{mat.selling_price.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onNavigate('seller-sell', { editMaterialId: mat.id })}
                      className="text-[#7561A8] font-bold hover:underline flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {mat.status === 'available' ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'deactivate', id: mat.id, title: mat.title })}
                        className="text-[#51416F] font-semibold hover:underline flex items-center gap-1"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Deactivate</span>
                      </button>
                    ) : mat.status === 'unlisted' ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'activate', id: mat.id, title: mat.title })}
                        className="text-emerald-700 font-semibold hover:underline flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Activate</span>
                      </button>
                    ) : null}

                    {mat.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'sold', id: mat.id, title: mat.title })}
                        className="text-amber-700 font-bold hover:underline"
                      >
                        Mark Sold
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: 'delete', id: mat.id, title: mat.title })}
                      className="text-rose-600 font-bold hover:underline flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Incoming Buyer Requests */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {receivedRequests.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-gray-200/80 shadow-xs space-y-3">
              <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto" />
              <h3 className="font-bold text-sm text-[#252536]">No Buyer Requests Yet</h3>
              <p className="text-xs text-[#8B8D98] max-w-sm mx-auto">
                When buyers send requests for your published materials, you will receive an instant notification and see them here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {receivedRequests.map((req) => (
                <div
                  key={req.id}
                  className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <img
                      src={req.material_image || 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?w=200'}
                      alt={req.material_title || 'Material'}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-gray-100"
                    />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-sm text-[#252536]">
                          {req.material_title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.status === 'accepted' || req.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : req.status === 'cancelled'
                              ? 'bg-gray-200 text-gray-700'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <div className="text-xs text-[#51416F] flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          Buyer: <strong>{req.buyer_name}</strong>
                        </span>
                        {req.buyer_phone && <span>· {req.buyer_phone}</span>}
                        <span>· {req.delivery_preference}</span>
                        <span>· {new Date(req.created_at).toLocaleDateString('en-IN')}</span>
                      </div>

                      {req.message && (
                        <p className="text-xs text-[#51416F] italic bg-[#F1F2F5] px-2.5 py-1.5 rounded-lg mt-1">
                          "{req.message}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between lg:justify-end gap-3 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                    <div className="text-left lg:text-right">
                      <p className="text-xs font-semibold text-[#8B8D98]">Requested Qty</p>
                      <p className="text-base font-black text-[#252536] tabular-nums">
                        {req.requested_quantity} {req.unit}
                      </p>
                      <p className="text-xs font-bold text-[#7561A8] tabular-nums">
                        ₹{req.total_amount.toLocaleString('en-IN')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('request-details', { id: req.id })}
                        className="px-3 py-2 rounded-xl text-xs font-bold border border-gray-200 hover:border-[#7561A8] text-[#51416F] flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </button>

                      {req.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => {
                              setDecliningRequestId(req.id);
                              setDeclineReason('');
                            }}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleAcceptRequest(req.id)}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{busyId === req.id ? 'Saving...' : 'Accept'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {decliningRequestId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base text-[#252536]">Reject Buyer Request</h3>
            <p className="text-xs text-[#8B8D98]">
              Share a short reason so the buyer understands why this request was rejected.
            </p>
            <textarea
              rows={3}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g. Stock already reserved for another site"
              className="w-full bg-[#F1F2F5] p-3 rounded-xl text-xs text-[#252536] border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDecliningRequestId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#8B8D98] hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={handleConfirmDecline}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM ACTION MODAL */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base text-[#252536]">
              {confirmAction.type === 'sold'
                ? 'Mark Material as Sold?'
                : confirmAction.type === 'deactivate'
                ? 'Deactivate Listing?'
                : confirmAction.type === 'activate'
                ? 'Reactivate Listing?'
                : 'Delete Material Listing?'}
            </h3>
            <p className="text-xs text-[#51416F]">
              {confirmAction.type === 'sold'
                ? `This marks "${confirmAction.title}" as sold and hides it from active buyer listings.`
                : confirmAction.type === 'deactivate'
                ? `"${confirmAction.title}" will be removed from active buyer listings until you reactivate it.`
                : confirmAction.type === 'activate'
                ? `"${confirmAction.title}" will become visible again in the Buyer Marketplace.`
                : `This permanently deletes "${confirmAction.title}".`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#8B8D98] hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={handleConfirmListingAction}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50 ${
                  confirmAction.type === 'delete' ? 'bg-rose-600' : 'bg-[#7561A8]'
                }`}
              >
                {busyId
                  ? 'Working...'
                  : confirmAction.type === 'sold'
                  ? 'Mark Sold'
                  : confirmAction.type === 'deactivate'
                  ? 'Deactivate'
                  : confirmAction.type === 'activate'
                  ? 'Activate'
                  : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
