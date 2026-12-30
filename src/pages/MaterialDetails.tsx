import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  MapPin,
  Sparkles,
  ShieldCheck,
  Building,
  Calendar,
  CheckCircle,
  Truck,
  AlertCircle,
  Send,
  Star,
  User,
} from 'lucide-react';
import { db } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { MaterialListing, ConstructionSite, SellerPublicProfile } from '../types';

interface MaterialDetailsProps {
  materialId: string;
  initialOpenRequest?: boolean;
  onNavigate: (page: string, params?: any) => void;
}

export const MaterialDetails: React.FC<MaterialDetailsProps> = ({
  materialId,
  initialOpenRequest = false,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [material, setMaterial] = useState<MaterialListing | null>(null);
  const [site, setSite] = useState<ConstructionSite | null>(null);
  const [sellerStats, setSellerStats] = useState<SellerPublicProfile | null>(null);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Request modal state
  const [showRequestModal, setShowRequestModal] = useState(Boolean(initialOpenRequest));
  const [requestQty, setRequestQty] = useState<string>('1');
  const [proposedPrice, setProposedPrice] = useState<string>('');
  const [deliveryPref, setDeliveryPref] = useState<
    'Self Pickup from Site' | 'Site Delivery Required' | 'Third-Party Logistics'
  >('Self Pickup from Site');
  const [contactPref, setContactPref] = useState<
    'In-Platform Message' | 'Phone Call' | 'Email' | 'WhatsApp'
  >('In-Platform Message');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestSuccessId, setRequestSuccessId] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await db.getMaterialById(materialId);
      if (!data) {
        setMaterial(null);
        setErrorMsg(null);
        if (!silent) setLoading(false);
        return;
      }

      setMaterial(data);
      setSelectedImage((prev) => (prev && data.images.includes(prev) ? prev : data.images[0] || ''));

      const minStart = Math.min(
        data.available_quantity,
        Math.max(1, Number(data.min_order_quantity || 1))
      );
      if (!silent) {
        setRequestQty(String(minStart));
        setProposedPrice(String(data.selling_price));
      }

      const [sites, pubProfile] = await Promise.all([
        data.site_id ? db.getConstructionSites() : Promise.resolve([]),
        db.getSellerPublicProfile(data.seller_id),
      ]);

      if (data.site_id) {
        setSite(sites.find((x) => x.id === data.site_id) || null);
      }
      setSellerStats(pubProfile);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load material details.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [materialId]);

  useEffect(() => {
    loadData(false);
    const unsub = db.subscribeToMaterials(() => loadData(true));
    return unsub;
  }, [loadData]);

  useEffect(() => {
    if (initialOpenRequest) setShowRequestModal(true);
  }, [initialOpenRequest]);

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-4 border-[#7561A8] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#8B8D98] mt-3">Loading material details...</p>
      </div>
    );
  }

  if (errorMsg || !material) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-xl font-bold text-[#252536]">
          {errorMsg ? 'Error Loading Listing' : 'Material Listing Not Found'}
        </h2>
        <p className="text-xs text-[#8B8D98]">
          {errorMsg || 'This material may have been sold, deactivated, or removed by the seller.'}
        </p>
        <button
          onClick={() => onNavigate('explore')}
          className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#7561A8] text-white"
        >
          Return to Marketplace
        </button>
      </div>
    );
  }

  const isOwnListing = Boolean(user && user.id === material.seller_id);
  const sellerProfile = sellerStats?.profile;
  const displaySellerName =
    sellerProfile?.company_name ||
    material.seller_company ||
    sellerProfile?.full_name ||
    material.seller_name ||
    'Registered Seller';
  const displaySellerAvatar =
    sellerProfile?.avatar_url ||
    material.seller_avatar_url ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120';
  const isSellerVerified = Boolean(sellerProfile?.is_verified ?? material.seller_is_verified);

  const hasMarketComparison =
    material.original_market_price > material.selling_price && material.selling_price > 0;
  const discountPercent = hasMarketComparison
    ? Math.round(
        ((material.original_market_price - material.selling_price) / material.original_market_price) *
          100
      )
    : 0;

  const qtyNum = Number(requestQty || 0);
  const effectivePricePerUnit =
    proposedPrice.trim() && Number(proposedPrice) > 0
      ? Number(proposedPrice)
      : material.selling_price;
  const totalRequestAmount = Math.max(0, qtyNum * effectivePricePerUnit);

  const handleSendPurchaseRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!user) {
      setShowRequestModal(false);
      onNavigate('login');
      return;
    }

    setRequestError(null);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setRequestError('Please enter a valid quantity greater than zero.');
      return;
    }
    if (qtyNum > material.available_quantity) {
      setRequestError(`Maximum available quantity is ${material.available_quantity} ${material.unit}.`);
      return;
    }
    if (
      material.min_order_quantity &&
      qtyNum < material.min_order_quantity &&
      material.available_quantity >= material.min_order_quantity
    ) {
      setRequestError(`Minimum order quantity is ${material.min_order_quantity} ${material.unit}.`);
      return;
    }

    setSubmitting(true);
    try {
      const created = await db.createPurchaseRequest({
        material_id: material.id,
        buyer_id: user.id,
        buyer_name: user.full_name,
        buyer_email: user.email,
        buyer_phone: user.phone_number,
        buyer_company: user.company_name,
        buyer_avatar_url: user.avatar_url,
        buyer_location: user.location,
        seller_id: material.seller_id,
        seller_name: sellerProfile?.full_name || material.seller_name,
        seller_phone: sellerProfile?.phone_number || material.seller_phone,
        requested_quantity: qtyNum,
        unit: material.unit,
        offered_price_per_unit: effectivePricePerUnit,
        total_amount: totalRequestAmount,
        delivery_preference: deliveryPref,
        contact_preference: contactPref,
        message: message.trim() || `Interested in ${qtyNum} ${material.unit} of ${material.title}.`,
      });

      setRequestSuccessId(created.id);
    } catch (err: any) {
      setRequestError(err?.message || 'Failed to send request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        onClick={() => onNavigate('explore')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#7561A8] hover:text-[#51416F] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </button>

      {/* Main Material Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-xs">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative h-80 sm:h-96 rounded-2xl overflow-hidden bg-gray-100 border border-gray-200">
            {selectedImage || material.images[0] ? (
              <img
                src={selectedImage || material.images[0]}
                alt={material.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-sm text-[#8B8D98]">
                No image uploaded
              </div>
            )}
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-bold bg-[#7561A8] text-white shadow-xs">
              {material.category}
            </span>
            {material.status !== 'available' && (
              <span className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold bg-gray-900/80 text-white uppercase">
                {material.status}
              </span>
            )}
          </div>

          {material.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {material.images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(img)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    selectedImage === img ? 'border-[#7561A8] scale-105' : 'border-gray-200 opacity-70'
                  }`}
                >
                  <img src={img} alt={`${material.title} ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Location summary box */}
          <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-gray-100 space-y-2 text-xs">
            <h4 className="font-bold text-[#252536] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#7561A8]" />
              Pickup Location
            </h4>
            {material.site_name || site?.name ? (
              <p className="font-semibold text-[#51416F]">{material.site_name || site?.name}</p>
            ) : null}
            <p className="text-[#51416F]">{material.site_address || material.location_name}</p>
            <p className="text-[#8B8D98]">
              {[material.city, material.state, material.pin_code].filter(Boolean).join(', ')}
            </p>
            {material.latitude && material.longitude && (
              <button
                type="button"
                onClick={() => onNavigate('map', { siteId: material.site_id })}
                className="text-xs font-bold text-[#7561A8] hover:underline inline-flex items-center gap-1 pt-1"
              >
                <MapPin className="w-3.5 h-3.5" />
                View on Pune Map
              </button>
            )}
          </div>
        </div>

        {/* Right: Exact Seller-Entered Material Information */}
        <div className="lg:col-span-7 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#7561A8] mb-1">
                <span className="font-mono">Material ID: {material.id}</span>
                <span>·</span>
                <span className="text-[#8B8D98]">
                  Published {new Date(material.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#252536] leading-tight">
                {material.title}
              </h1>
              {material.subcategory && (
                <p className="text-xs font-semibold text-[#51416F] mt-1">
                  {material.category} · {material.subcategory}
                </p>
              )}
            </div>

            {/* Condition & AI Badges */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold">
                Condition: {material.condition}
              </div>
              <div className="px-3 py-1 rounded-lg bg-[#F1F2F5] text-[#252536] font-semibold">
                {material.price_negotiable ? 'Negotiable Price' : 'Fixed Price'}
              </div>
              {material.ai_inspected && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-50 text-sky-800 font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#72B9E8]" />
                  AI Photo Checked
                </div>
              )}
            </div>

            {/* Pricing Box */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-50/80 to-sky-50/80 border border-purple-100 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <span className="text-xs text-[#8B8D98] block">Seller Price</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-3xl font-black text-[#252536] tabular-nums">
                    ₹{material.selling_price.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs text-[#8B8D98]">per {material.unit}</span>
                </div>
              </div>

              {hasMarketComparison && (
                <div className="text-right">
                  <span className="text-xs text-[#8B8D98] block">Original Market Price</span>
                  <span className="text-sm line-through text-gray-500 font-semibold tabular-nums">
                    ₹{material.original_market_price.toLocaleString('en-IN')} / {material.unit}
                  </span>
                  <span className="block text-xs font-bold text-emerald-700 tabular-nums">
                    {discountPercent}% below market price
                  </span>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B8D98]">
                Description
              </h3>
              <p className="text-xs sm:text-sm text-[#51416F] leading-relaxed whitespace-pre-line">
                {material.description || 'No description provided by seller.'}
              </p>
            </div>

            {/* Key Specifications Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F1F2F5]">
                <span className="text-[11px] text-[#8B8D98] block">Available Quantity</span>
                <span className="text-sm font-bold text-[#252536] tabular-nums">
                  {material.available_quantity} {material.unit}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F1F2F5]">
                <span className="text-[11px] text-[#8B8D98] block">Min Order Qty</span>
                <span className="text-sm font-bold text-[#252536] tabular-nums">
                  {material.min_order_quantity || 1} {material.unit}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F1F2F5]">
                <span className="text-[11px] text-[#8B8D98] block">Status</span>
                <span className="text-sm font-bold text-emerald-700 uppercase">
                  {material.status === 'available' ? 'Active' : material.status}
                </span>
              </div>
              {material.available_from && (
                <div className="p-3 rounded-xl bg-[#F1F2F5]">
                  <span className="text-[11px] text-[#8B8D98] flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Available From
                  </span>
                  <span className="text-xs font-bold text-[#252536]">
                    {new Date(material.available_from).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              )}
              <div className="p-3 rounded-xl bg-[#F1F2F5] col-span-2 sm:col-span-2">
                <span className="text-[11px] text-[#8B8D98] flex items-center gap-1">
                  <Truck className="w-3 h-3" /> Transportation
                </span>
                <span className="text-xs font-bold text-[#252536]">
                  {material.transportation_available || 'Buyer Self-Pickup Only'}
                </span>
              </div>
            </div>

            {material.seller_instructions && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100 text-xs text-amber-900">
                <strong className="block mb-0.5">Seller Instructions</strong>
                {material.seller_instructions}
              </div>
            )}

            {/* Exact Associated Seller Profile Card */}
            <div className="p-4 rounded-2xl border border-gray-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={displaySellerAvatar}
                  alt={displaySellerName}
                  className="w-14 h-14 rounded-full object-cover ring-2 ring-[#7561A8]/25 shrink-0"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="font-bold text-sm text-[#252536] truncate">{displaySellerName}</h4>
                    {isSellerVerified && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3" /> Verified
                      </span>
                    )}
                  </div>
                  {(sellerProfile?.full_name || material.seller_name) && (
                    <p className="text-xs text-[#51416F] truncate">
                      {sellerProfile?.full_name || material.seller_name}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8B8D98]">
                    {(sellerProfile?.location || material.seller_location) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {sellerProfile?.location || material.seller_location}
                      </span>
                    )}
                    <span>
                      {sellerStats?.total_published_materials ?? 1} published
                    </span>
                    {(sellerProfile?.created_at || material.seller_member_since) && (
                      <span>
                        Member since{' '}
                        {new Date(
                          (sellerProfile?.created_at || material.seller_member_since) as string
                        ).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                      </span>
                    )}
                    {sellerProfile?.rating !== null && sellerProfile?.rating !== undefined && (
                      <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {sellerProfile.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('seller-profile', { sellerId: material.seller_id })}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-[#7561A8]/40 text-[#7561A8] hover:bg-[#7561A8]/10 flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5" />
                VIEW SELLER PROFILE
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
            {isOwnListing ? (
              <div className="w-full p-3.5 rounded-xl bg-[#F1F2F5] text-xs font-semibold text-[#51416F] text-center">
                This is your own published material listing.
              </div>
            ) : material.status === 'available' ? (
              <button
                type="button"
                onClick={() => {
                  setRequestError(null);
                  setRequestSuccessId(null);
                  setShowRequestModal(true);
                }}
                className="w-full sm:flex-1 py-3.5 px-6 rounded-xl font-bold text-sm bg-[#7561A8] hover:bg-[#51416F] text-white shadow-md shadow-[#7561A8]/30 transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                SEND REQUEST
              </button>
            ) : (
              <div className="w-full p-3.5 rounded-xl bg-gray-100 text-xs font-bold text-gray-600 text-center">
                This material is no longer available.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SEND REQUEST MODAL */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-gray-100 max-h-[92vh] overflow-y-auto">
            {requestSuccessId ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-[#252536]">Request Sent Successfully!</h3>
                <p className="text-xs text-[#51416F] max-w-xs mx-auto">
                  <strong>{displaySellerName}</strong> has received a persistent notification for your request (ID:{' '}
                  <span className="font-mono">{requestSuccessId}</span>).
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRequestModal(false);
                      onNavigate('request-details', { id: requestSuccessId });
                    }}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#7561A8] text-white"
                  >
                    View Request Details
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRequestModal(false);
                      onNavigate('buyer');
                    }}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#F1F2F5] text-[#252536]"
                  >
                    Go to My Requests
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendPurchaseRequest} className="space-y-4">
                <div className="flex items-start justify-between border-b border-gray-100 pb-3">
                  <div>
                    <h3 className="font-display font-bold text-lg text-[#252536]">
                      Send Material Request
                    </h3>
                    <p className="text-xs text-[#8B8D98]">
                      Your details and material info are automatically attached.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRequestModal(false)}
                    className="text-gray-400 hover:text-gray-600 text-sm font-bold"
                  >
                    ✕
                  </button>
                </div>

                {/* Auto-populated read-only details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-2xl bg-[#F8F9FB] border border-gray-100 text-xs">
                  <div>
                    <span className="text-[10px] text-[#8B8D98] block">Buyer Name</span>
                    <span className="font-bold text-[#252536]">{user?.full_name || 'Sign in required'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#8B8D98] block">Seller Name</span>
                    <span className="font-bold text-[#252536]">{displaySellerName}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[10px] text-[#8B8D98] block">Material</span>
                    <span className="font-bold text-[#252536]">{material.title}</span>
                    <span className="text-[10px] text-[#8B8D98] font-mono ml-2">({material.id})</span>
                  </div>
                </div>

                {/* Requested Quantity & Optional Proposed Price */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#252536] block">
                      Requested Quantity ({material.unit}) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      max={material.available_quantity}
                      step="any"
                      value={requestQty}
                      onChange={(e) => setRequestQty(e.target.value)}
                      className="w-full bg-[#F1F2F5] text-sm text-[#252536] font-bold p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
                    />
                    <span className="text-[10px] text-[#8B8D98] block">
                      Min: {material.min_order_quantity || 1} · Available: {material.available_quantity}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#252536] block">
                      Proposed Price / {material.unit} (Optional)
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={proposedPrice}
                      onChange={(e) => setProposedPrice(e.target.value)}
                      placeholder={String(material.selling_price)}
                      className="w-full bg-[#F1F2F5] text-sm text-[#7561A8] font-bold p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
                    />
                    <span className="text-[10px] text-[#8B8D98] block">
                      Listed price: ₹{material.selling_price.toLocaleString('en-IN')} / {material.unit}
                    </span>
                  </div>
                </div>

                {/* Delivery & Contact Preferences */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#252536]">Pickup / Delivery</label>
                    <select
                      value={deliveryPref}
                      onChange={(e) => setDeliveryPref(e.target.value as any)}
                      className="w-full bg-[#F1F2F5] text-xs text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
                    >
                      <option value="Self Pickup from Site">Self Pickup from Site</option>
                      <option value="Site Delivery Required">Site Delivery Required</option>
                      <option value="Third-Party Logistics">Third-Party Logistics</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#252536]">Contact Preference</label>
                    <select
                      value={contactPref}
                      onChange={(e) => setContactPref(e.target.value as any)}
                      className="w-full bg-[#F1F2F5] text-xs text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
                    >
                      <option value="In-Platform Message">In-Platform Message</option>
                      <option value="Phone Call">Phone Call</option>
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Email">Email</option>
                    </select>
                  </div>
                </div>

                {/* Message */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#252536]">Message to Seller</label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your pickup timeline, site details, or questions..."
                    className="w-full bg-[#F1F2F5] text-xs text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
                  />
                </div>

                {/* Total Summary */}
                <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-100 flex justify-between items-center text-sm font-bold text-[#252536]">
                  <span>Total Amount ({qtyNum || 0} {material.unit})</span>
                  <span className="text-[#7561A8] tabular-nums">
                    ₹{totalRequestAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                {requestError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{requestError}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowRequestModal(false)}
                    className="flex-1 py-3 rounded-xl text-xs font-bold text-[#8B8D98] hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-2 py-3 rounded-xl text-xs font-bold bg-[#7561A8] hover:bg-[#51416F] text-white shadow-md disabled:opacity-50"
                  >
                    {submitting ? 'Sending Request...' : 'Confirm & Send Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
