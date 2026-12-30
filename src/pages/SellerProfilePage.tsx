import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Building,
  MapPin,
  ShieldCheck,
  Star,
  Calendar,
  Layers,
  CheckCircle2,
  ArrowRight,
  Send,
} from 'lucide-react';
import { db } from '../services/db';
import { SellerPublicProfile } from '../types';

interface SellerProfilePageProps {
  sellerId: string;
  onNavigate: (page: string, params?: any) => void;
}

export const SellerProfilePage: React.FC<SellerProfilePageProps> = ({
  sellerId,
  onNavigate,
}) => {
  const [data, setData] = useState<SellerPublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSeller = useCallback(async () => {
    setLoading(true);
    try {
      const result = await db.getSellerPublicProfile(sellerId);
      setData(result);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load seller profile.');
    } finally {
      setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => {
    loadSeller();
    const unsub = db.subscribeToMaterials(loadSeller);
    return unsub;
  }, [loadSeller]);

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-4 border-[#7561A8] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#8B8D98] mt-3">Loading seller profile...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
        <Building className="w-12 h-12 text-gray-300 mx-auto" />
        <h2 className="text-xl font-bold text-[#252536]">Seller Profile Not Found</h2>
        <p className="text-xs text-[#8B8D98]">
          {errorMsg || 'This seller account could not be found.'}
        </p>
        <button
          onClick={() => onNavigate('explore')}
          className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#7561A8] text-white"
        >
          Back to Marketplace
        </button>
      </div>
    );
  }

  const { profile, materials, total_published_materials, active_materials_count, total_completed_transactions } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <button
        onClick={() => onNavigate('explore')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#7561A8] hover:text-[#51416F]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </button>

      {/* Public Seller Profile Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <img
            src={
              profile.avatar_url ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180'
            }
            alt={profile.company_name || profile.full_name}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover ring-4 ring-[#7561A8]/15 shrink-0"
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#252536]">
                {profile.company_name || profile.full_name}
              </h1>
              {profile.is_verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Seller
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-[#51416F]">{profile.full_name}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8B8D98]">
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#7561A8]" /> {profile.location}
                </span>
              )}
              {profile.created_at && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Member since{' '}
                  {new Date(profile.created_at).toLocaleDateString('en-IN', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              )}
              {profile.rating !== null && profile.rating !== undefined && (
                <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {profile.rating.toFixed(1)} ({profile.review_count || 0} reviews)
                </span>
              )}
            </div>
            {profile.business_address && (
              <p className="text-xs text-[#8B8D98]">{profile.business_address}</p>
            )}
          </div>
        </div>

        {/* Public Seller Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-gray-100">
          <div className="p-4 rounded-2xl bg-[#F8F9FB]">
            <span className="text-xs text-[#8B8D98] flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#7561A8]" /> Published Materials
            </span>
            <p className="text-2xl font-black text-[#252536] mt-1 tabular-nums">
              {total_published_materials}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#F8F9FB]">
            <span className="text-xs text-[#8B8D98] flex items-center gap-1.5">
              <Building className="w-4 h-4 text-[#72B9E8]" /> Active Listings
            </span>
            <p className="text-2xl font-black text-[#7561A8] mt-1 tabular-nums">
              {active_materials_count}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#F8F9FB]">
            <span className="text-xs text-[#8B8D98] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Completed Orders
            </span>
            <p className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
              {total_completed_transactions}
            </p>
          </div>
        </div>
      </div>

      {/* Seller's Active Published Materials */}
      <div className="space-y-4">
        <h2 className="font-display font-bold text-xl text-[#252536]">
          Active Materials by {profile.company_name || profile.full_name} ({materials.length})
        </h2>

        {materials.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center text-xs text-[#8B8D98]">
            This seller has no active materials available right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {materials.map((mat) => (
              <div
                key={mat.id}
                className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col justify-between"
              >
                <div
                  onClick={() => onNavigate('material-details', { id: mat.id })}
                  className="cursor-pointer"
                >
                  <div className="relative h-48 bg-gray-100">
                    {mat.images[0] ? (
                      <img src={mat.images[0]} alt={mat.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#8B8D98]">
                        No Photo
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#7561A8] text-white">
                      {mat.category}
                    </span>
                  </div>
                  <div className="p-4 space-y-2">
                    <h3 className="font-bold text-sm text-[#252536] line-clamp-1">{mat.title}</h3>
                    <p className="text-xs text-[#8B8D98] line-clamp-2">{mat.description}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-base font-black text-[#7561A8] tabular-nums">
                        ₹{mat.selling_price.toLocaleString('en-IN')}{' '}
                        <span className="text-[11px] font-normal text-[#8B8D98]">/ {mat.unit}</span>
                      </span>
                      <span className="text-xs font-semibold text-[#252536] tabular-nums">
                        {mat.available_quantity} {mat.unit}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="px-4 py-3 bg-[#F1F2F5]/60 border-t border-gray-100 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('material-details', { id: mat.id })}
                    className="py-2 rounded-xl text-xs font-bold bg-white border border-gray-200 text-[#252536] flex items-center justify-center gap-1"
                  >
                    <span>View</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('material-details', { id: mat.id, openRequest: true })
                    }
                    className="py-2 rounded-xl text-xs font-bold bg-[#7561A8] text-white flex items-center justify-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Request</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
