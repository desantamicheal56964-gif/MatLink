import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Check,
  Save,
  Upload,
  Loader2,
  AlertCircle,
  MapPin,
  Calendar,
  Package,
  CheckCircle2,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { UserRole } from '../types';

export const UserProfilePage: React.FC<{ onNavigate: (page: string, params?: any) => void }> = ({
  onNavigate,
}) => {
  const { user, updateProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || '');
  const [companyName, setCompanyName] = useState(user?.company_name || '');
  const [location, setLocation] = useState(user?.location || '');
  const [businessAddress, setBusinessAddress] = useState(user?.business_address || '');
  const [userType, setUserType] = useState<UserRole>(
    user?.user_type === 'admin' ? 'admin' : user?.user_type || 'both'
  );
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');

  const [publishedCount, setPublishedCount] = useState<number>(0);
  const [completedOrders, setCompletedOrders] = useState<number>(0);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setPhoneNumber(user.phone_number || '');
    setCompanyName(user.company_name || '');
    setLocation(user.location || '');
    setBusinessAddress(user.business_address || '');
    setUserType(user.user_type || 'both');
    setAvatarUrl(user.avatar_url || '');

    db.getSellerPublicProfile(user.id)
      .then((pub) => {
        if (pub) {
          setPublishedCount(pub.total_published_materials);
          setCompletedOrders(pub.total_completed_transactions);
        }
      })
      .catch(() => {});
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setUploadingAvatar(true);
    setError(null);
    try {
      const url = await db.uploadImage(file, user.id, 'avatars');
      setAvatarUrl(url);
    } catch (err: any) {
      setError(err?.message || 'Could not upload profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError(null);
    setSavedSuccess(false);

    try {
      const nextUpdates: Record<string, any> = {
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim(),
        company_name: companyName.trim(),
        location: location.trim(),
        business_address: businessAddress.trim(),
        avatar_url: avatarUrl.trim(),
      };
      // Prevent non-admin users from ever self-promoting to admin
      if (user.user_type !== 'admin' && userType !== 'admin') {
        nextUpdates.user_type = userType;
      }

      await updateProfile(nextUpdates);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setError(err?.message || 'Could not save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Summary Card */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={user?.full_name || 'Profile photo'}
              className="w-18 h-18 rounded-full object-cover ring-4 ring-[#7561A8]/20 shrink-0"
            />
          ) : (
            <div className="w-18 h-18 rounded-full bg-[#7561A8]/15 text-[#7561A8] font-extrabold text-xl flex items-center justify-center shrink-0">
              {(user?.full_name || user?.email || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-2xl text-[#252536] truncate">
                {user?.full_name || 'User Profile'}
              </h1>
              {user?.is_verified && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verified
                </span>
              )}
            </div>
            <p className="text-xs text-[#8B8D98] truncate">{user?.email}</p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#51416F] pt-0.5">
              <span className="text-[#7561A8] uppercase">Role: {user?.user_type}</span>
              {user?.created_at && (
                <span className="inline-flex items-center gap-1 text-[#8B8D98] font-normal">
                  <Calendar className="w-3.5 h-3.5" />
                  Member since{' '}
                  {new Date(user.created_at).toLocaleDateString('en-IN', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Read-only Live Account Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-gray-100 text-xs">
          <div className="p-3 rounded-2xl bg-[#F1F2F5]/70 space-y-0.5">
            <span className="text-[#8B8D98] flex items-center gap-1">
              <Package className="w-3.5 h-3.5 text-[#7561A8]" /> Published Materials
            </span>
            <p className="text-lg font-black text-[#252536]">{publishedCount}</p>
          </div>
          <div className="p-3 rounded-2xl bg-[#F1F2F5]/70 space-y-0.5">
            <span className="text-[#8B8D98] flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Completed Orders
            </span>
            <p className="text-lg font-black text-[#252536]">{completedOrders}</p>
          </div>
          {typeof user?.rating === 'number' && user.rating > 0 && (
            <div className="p-3 rounded-2xl bg-[#F1F2F5]/70 space-y-0.5 col-span-2 sm:col-span-1">
              <span className="text-[#8B8D98] flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-500" /> Rating
              </span>
              <p className="text-lg font-black text-[#252536]">
                {user.rating.toFixed(1)}
                {user.review_count ? ` (${user.review_count})` : ''}
              </p>
            </div>
          )}
        </div>
      </div>

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          Profile saved successfully!
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-xs space-y-5"
      >
        <h3 className="font-display font-bold text-base text-[#252536] border-b border-gray-100 pb-3">
          Account & Business Profile
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#252536]">Full Name / Business Owner</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#252536]">Email Address</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full bg-gray-100 text-xs sm:text-sm text-gray-500 p-3 rounded-xl cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#252536]">Contact Number</label>
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+91 98220 11442"
              className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#252536]">Business / Construction Company</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Rohan Builders & Infra"
              className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-bold text-[#252536] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#7561A8]" /> City / Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Pune, Maharashtra"
              className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-bold text-[#252536]">Complete Business Address</label>
            <textarea
              rows={2}
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder="Office/site street address, area, city, PIN code"
              className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            />
          </div>

          {user?.user_type !== 'admin' && (
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-[#252536]">Account Role</label>
              <select
                value={userType === 'admin' ? 'both' : userType}
                onChange={(e) => setUserType(e.target.value as UserRole)}
                className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
              >
                <option value="seller">Material Seller (Builders, Contractors with surplus)</option>
                <option value="buyer">Material Buyer (Contractors, Architects procuring stock)</option>
                <option value="both">Both Buyer and Seller</option>
              </select>
            </div>
          )}

          {/* Profile Photo / Logo Upload */}
          <div className="space-y-2 sm:col-span-2">
            <label className="text-xs font-bold text-[#252536]">Profile Photograph / Business Logo</label>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <label className="px-4 py-2.5 rounded-xl bg-[#F1F2F5] hover:bg-gray-200 text-[#51416F] text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0 transition-colors">
                {uploadingAvatar ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#7561A8]" />
                ) : (
                  <Upload className="w-4 h-4 text-[#7561A8]" />
                )}
                <span>{uploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="Or paste image URL (https://...)"
                className="w-full bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => user && onNavigate('seller-profile', { sellerId: user.id })}
            className="text-xs font-bold text-[#7561A8] hover:underline"
          >
            Preview My Public Seller Profile
          </button>

          <button
            type="submit"
            disabled={saving || uploadingAvatar}
            className="px-6 py-3 rounded-xl font-bold text-xs sm:text-sm bg-[#7561A8] hover:bg-[#51416F] disabled:opacity-60 text-white shadow-md shadow-[#7561A8]/30 flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
