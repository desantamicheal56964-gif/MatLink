import React, { useState, useEffect } from 'react';
import {
  Upload,
  Camera,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Trash2,
  ArrowRight,
  Layers,
  Building,
  Phone,
  LogIn,
  ShieldCheck,
  Calendar,
  Truck,
} from 'lucide-react';
import { db, isUuid, isSupabaseConfigured } from '../services/db';
import { useAuth } from '../context/AuthContext';
import {
  MaterialCategory,
  MaterialUnit,
  MaterialCondition,
  ConstructionSite,
  MaterialInspectionResult,
} from '../types';

interface SellerSellPageProps {
  onNavigate: (page: string, params?: any) => void;
  preselectedSiteId?: string;
  prefillData?: any;
  editMaterialId?: string;
}

const CATEGORIES: MaterialCategory[] = [
  'Cement',
  'Bricks',
  'Sand',
  'Steel',
  'Tiles',
  'Wooden Materials',
  'Pipes',
  'Electrical Materials',
  'Paint',
  'Stone',
  'Doors and Windows',
  'Other Construction Materials',
];

const UNITS: MaterialUnit[] = [
  'Bags',
  'Pieces',
  'kg',
  'Tons',
  'tonnes',
  'cubic feet',
  'Sq. Ft',
  'Meters',
  'Liters',
  'Truckloads',
  'Units',
];

const CONDITIONS: MaterialCondition[] = [
  'New',
  'Like New',
  'Good Condition',
  'Used',
  'Requires Inspection',
];

const TRANSPORT_OPTIONS = [
  'Buyer Self-Pickup Only',
  'Seller Delivery Available',
  'Both Options Available',
] as const;

export const SellerSellPage: React.FC<SellerSellPageProps> = ({
  onNavigate,
  preselectedSiteId,
  prefillData,
  editMaterialId,
}) => {
  const { user } = useAuth();
  const [sites, setSites] = useState<ConstructionSite[]>([]);
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editMaterialId));

  // Uploaded photos (already stored URLs or compressed data URLs)
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>(
    prefillData?.image_url ? [prefillData.image_url] : []
  );
  const [processingPhotos, setProcessingPhotos] = useState(false);

  // Optional AI autofill state
  const [scanningAi, setScanningAi] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(
    prefillData
      ? `AI Inspection Applied: ${prefillData.material_type || 'Material'} (${prefillData.condition || 'Good Condition'})`
      : null
  );
  const [isAiInspected, setIsAiInspected] = useState(Boolean(prefillData));

  // Basic Material Information
  const [title, setTitle] = useState(
    prefillData?.material_type ? `Surplus ${prefillData.material_type}` : ''
  );
  const [category, setCategory] = useState<MaterialCategory>(
    prefillData?.category && CATEGORIES.includes(prefillData.category)
      ? prefillData.category
      : 'Cement'
  );
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState(prefillData?.ai_generated_description || '');
  const [quantity, setQuantity] = useState<string>('100');
  const [unit, setUnit] = useState<MaterialUnit>('Bags');

  // Condition
  const [condition, setCondition] = useState<MaterialCondition>('Good Condition');

  // Pricing Information
  const [sellingPrice, setSellingPrice] = useState<string>('250');
  const [originalMarketPrice, setOriginalMarketPrice] = useState<string>('');
  const [priceNegotiable, setPriceNegotiable] = useState<boolean>(false);

  // Location Information
  const [selectedSiteId, setSelectedSiteId] = useState<string>('');
  const [siteName, setSiteName] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [city, setCity] = useState('Pune');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pinCode, setPinCode] = useState('');
  const [latitude, setLatitude] = useState<string>('18.5204');
  const [longitude, setLongitude] = useState<string>('73.8567');
  const [contactPhone, setContactPhone] = useState(user?.phone_number || '');

  // Additional Information
  const [availableFrom, setAvailableFrom] = useState(() => new Date().toISOString().split('T')[0]);
  const [transportationAvailable, setTransportationAvailable] = useState<string>('Buyer Self-Pickup Only');
  const [minOrderQuantity, setMinOrderQuantity] = useState<string>('1');
  const [sellerInstructions, setSellerInstructions] = useState('');

  // Submission states
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<{
    id: string;
    title: string;
    photoCount: number;
    coverPhoto: string;
    quantity: number;
    unit: string;
    price: number;
    location: string;
    isEdit: boolean;
    syncedCloud: boolean;
  } | null>(null);

  useEffect(() => {
    async function init() {
      const allSites = await db.getConstructionSites();
      setSites(allSites);

      if (editMaterialId) {
        setLoadingEdit(true);
        const existing = await db.getMaterialById(editMaterialId);
        if (!existing) {
          setErrorMsg('Material listing could not be found.');
          setLoadingEdit(false);
          return;
        }
        if (user && existing.seller_id !== user.id) {
          setErrorMsg('You do not have permission to edit another seller’s material.');
          setLoadingEdit(false);
          return;
        }

        setTitle(existing.title);
        setCategory(existing.category);
        setSubcategory(existing.subcategory || '');
        setDescription(existing.description);
        setQuantity(String(existing.available_quantity));
        setUnit(existing.unit);
        setCondition(existing.condition);
        setSellingPrice(String(existing.selling_price));
        setOriginalMarketPrice(
          existing.original_market_price > 0 ? String(existing.original_market_price) : ''
        );
        setPriceNegotiable(Boolean(existing.price_negotiable));
        setSelectedSiteId(existing.site_id || '');
        setSiteName(existing.site_name || '');
        setSiteAddress(existing.site_address || existing.location_name || '');
        setCity(existing.city || 'Pune');
        setStateName(existing.state || 'Maharashtra');
        setPinCode(existing.pin_code || '');
        setLatitude(String(existing.latitude || 18.5204));
        setLongitude(String(existing.longitude || 73.8567));
        setAvailableFrom(existing.available_from || new Date().toISOString().split('T')[0]);
        setTransportationAvailable(existing.transportation_available || 'Buyer Self-Pickup Only');
        setMinOrderQuantity(String(existing.min_order_quantity || 1));
        setSellerInstructions(existing.seller_instructions || '');
        setUploadedPhotos(existing.images || []);
        setIsAiInspected(existing.ai_inspected);
        if (existing.ai_inspection_notes) setAiNote(existing.ai_inspection_notes);
        setLoadingEdit(false);
        return;
      }

      if (preselectedSiteId) {
        const matched = allSites.find((s) => s.id === preselectedSiteId);
        if (matched) {
          setSelectedSiteId(matched.id);
          setSiteName(matched.name);
          setSiteAddress(matched.address);
          setCity(matched.city || 'Pune');
          setLatitude(String(matched.latitude));
          setLongitude(String(matched.longitude));
          if (matched.contact_phone && !contactPhone) setContactPhone(matched.contact_phone);
        }
      } else if (allSites.length > 0 && !selectedSiteId) {
        setSelectedSiteId(allSites[0].id);
        setSiteName(allSites[0].name);
        setSiteAddress(allSites[0].address);
        setCity(allSites[0].city || 'Pune');
        setLatitude(String(allSites[0].latitude));
        setLongitude(String(allSites[0].longitude));
      }
    }
    init();
  }, [preselectedSiteId, editMaterialId, user?.id]);

  useEffect(() => {
    if (user?.phone_number && !contactPhone) {
      setContactPhone(user.phone_number);
    }
  }, [user?.phone_number]);

  const handleCategoryChange = (newCat: MaterialCategory) => {
    setCategory(newCat);
    if (editMaterialId) return;
    if (newCat === 'Cement') setUnit('Bags');
    else if (newCat === 'Steel') setUnit('Tons');
    else if (newCat === 'Bricks') setUnit('Pieces');
    else if (newCat === 'Sand') setUnit('Truckloads');
    else if (newCat === 'Tiles' || newCat === 'Stone') setUnit('Sq. Ft');
    else if (newCat === 'Pipes') setUnit('Pieces');
    else if (newCat === 'Electrical Materials') setUnit('Meters');
    else if (newCat === 'Paint') setUnit('Liters');
  };

  const handleSiteChange = (siteId: string) => {
    setSelectedSiteId(siteId);
    const chosen = sites.find((s) => s.id === siteId);
    if (chosen) {
      setSiteName(chosen.name);
      setSiteAddress(chosen.address);
      setCity(chosen.city || 'Pune');
      setLatitude(String(chosen.latitude));
      setLongitude(String(chosen.longitude));
      if (chosen.contact_phone) setContactPhone(chosen.contact_phone);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remaining = 6 - uploadedPhotos.length;
    if (remaining <= 0) {
      setErrorMsg('You can upload a maximum of 6 photos per material.');
      e.target.value = '';
      return;
    }

    setErrorMsg(null);
    setProcessingPhotos(true);
    try {
      const ownerId = user?.id || 'local';
      const batch = Array.from(files).slice(0, remaining);
      const uploadedUrls = await Promise.all(
        batch.map((file) => db.uploadImage(file, ownerId, 'materials'))
      );
      setUploadedPhotos((prev) => [...prev, ...uploadedUrls].slice(0, 6));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process selected picture.');
    } finally {
      setProcessingPhotos(false);
      e.target.value = '';
    }
  };

  const removePhoto = (index: number) => {
    setUploadedPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAutoInspectPhoto = async () => {
    if (uploadedPhotos.length === 0) {
      setErrorMsg('Please upload at least one material picture first.');
      return;
    }

    setScanningAi(true);
    setErrorMsg(null);
    setAiNote(null);

    try {
      const response = await fetch('/api/ai/inspect-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedPhotos[0],
          sampleType: 'custom',
        }),
      });

      const rawText = await response.text();
      let result: (MaterialInspectionResult & { error?: string }) | null = null;
      try {
        result = rawText ? JSON.parse(rawText) : null;
      } catch {
        throw new Error('AI photo check returned an unexpected response.');
      }

      if (!response.ok || !result) {
        throw new Error(result?.error || 'AI photo check is temporarily unavailable.');
      }
      if (!result.is_construction_material) {
        setErrorMsg(
          result.simple_verdict ||
            'This picture does not appear to show a construction material. Please upload a clear photo.'
        );
        return;
      }

      if (!title.trim() && result.material_type) {
        setTitle(`Leftover ${result.material_type}`);
      }
      if (result.category && CATEGORIES.includes(result.category)) {
        handleCategoryChange(result.category);
      }
      if (result.condition) {
        const mappedCond: MaterialCondition =
          result.condition === 'Excellent'
            ? 'Like New'
            : result.condition === 'Good'
            ? 'Good Condition'
            : result.condition === 'Average'
            ? 'Used'
            : result.condition === 'Poor'
            ? 'Requires Inspection'
            : (result.condition as MaterialCondition);
        if (CONDITIONS.includes(mappedCond)) setCondition(mappedCond);
      }
      if (!description.trim() && result.ai_generated_description) {
        setDescription(result.ai_generated_description);
      }

      setIsAiInspected(true);
      setAiNote(`Photo checked: ${result.material_type} (${result.condition}). Details filled below.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not inspect photo right now.');
    } finally {
      setScanningAi(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    if (!user) {
      setErrorMsg('Please sign in to your seller account before publishing material.');
      return;
    }
    if (uploadedPhotos.length === 0) {
      setErrorMsg('Please upload at least 1 clear photo of the material.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Material title is required.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Please provide a detailed description of the material.');
      return;
    }

    const numQty = Number(quantity);
    const numPrice = Number(sellingPrice);
    const numMarketPrice = originalMarketPrice.trim() ? Number(originalMarketPrice) : 0;
    const numMinOrder = Number(minOrderQuantity || 1);

    if (!Number.isFinite(numQty) || numQty <= 0) {
      setErrorMsg('Available quantity must be greater than zero.');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setErrorMsg('Selling price per unit must be greater than zero.');
      return;
    }
    if (originalMarketPrice.trim() && (!Number.isFinite(numMarketPrice) || numMarketPrice < 0)) {
      setErrorMsg('Original market price must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(numMinOrder) || numMinOrder <= 0 || numMinOrder > numQty) {
      setErrorMsg(`Minimum order quantity must be between 1 and ${numQty}.`);
      return;
    }
    if (!siteAddress.trim()) {
      setErrorMsg('Site address / location is required.');
      return;
    }
    if (!city.trim()) {
      setErrorMsg('City is required.');
      return;
    }

    const parsedLat = Number(latitude);
    const parsedLng = Number(longitude);
    const resolvedLocation = `${siteAddress.trim()}${city.trim() ? `, ${city.trim()}` : ''}`;

    setSubmitting(true);
    try {
      const chosenSite = sites.find((s) => s.id === selectedSiteId);
      const payload = {
        seller_id: user.id,
        seller_name: user.full_name,
        seller_phone: contactPhone.trim() || user.phone_number,
        seller_email: user.email,
        seller_company: user.company_name,
        seller_avatar_url: user.avatar_url,
        seller_location: user.location,
        seller_is_verified: Boolean(user.is_verified),
        seller_member_since: user.created_at,
        site_id: selectedSiteId || undefined,
        site_name: siteName.trim() || chosenSite?.name || undefined,
        site_address: siteAddress.trim(),
        city: city.trim(),
        state: stateName.trim() || 'Maharashtra',
        pin_code: pinCode.trim() || undefined,
        title: title.trim(),
        category,
        subcategory: subcategory.trim() || undefined,
        description: description.trim(),
        available_quantity: numQty,
        original_quantity: numQty,
        unit,
        original_market_price: numMarketPrice,
        selling_price: numPrice,
        price_negotiable: priceNegotiable,
        condition,
        status: 'available' as const,
        location_name: resolvedLocation,
        latitude: Number.isFinite(parsedLat) ? parsedLat : 18.5204,
        longitude: Number.isFinite(parsedLng) ? parsedLng : 73.8567,
        available_from: availableFrom || undefined,
        transportation_available: transportationAvailable,
        min_order_quantity: numMinOrder,
        seller_instructions: sellerInstructions.trim() || undefined,
        ai_inspected: isAiInspected,
        ai_inspection_notes: aiNote || undefined,
        images: uploadedPhotos,
      };

      const saved = editMaterialId
        ? await db.updateMaterial(editMaterialId, payload, user.id)
        : await db.addMaterial(payload);

      setSavedRecord({
        id: saved.id,
        title: saved.title,
        photoCount: saved.images.length,
        coverPhoto: saved.images[0] || uploadedPhotos[0],
        quantity: saved.available_quantity,
        unit: saved.unit,
        price: saved.selling_price,
        location: saved.location_name,
        isEdit: Boolean(editMaterialId),
        syncedCloud: isSupabaseConfigured && isUuid(user.id) && isUuid(saved.id),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to publish material. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForNextUpload = () => {
    setSavedRecord(null);
    setUploadedPhotos([]);
    setTitle('');
    setSubcategory('');
    setDescription('');
    setOriginalMarketPrice('');
    setSellerInstructions('');
    setAiNote(null);
    setIsAiInspected(false);
    setErrorMsg(null);
  };

  const expectedTotal =
    Math.max(0, Number(quantity || 0)) * Math.max(0, Number(sellingPrice || 0));

  if (loadingEdit) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-4 border-[#7561A8] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#8B8D98] mt-3">Loading material listing...</p>
      </div>
    );
  }

  if (savedRecord) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="font-display font-bold text-2xl text-[#252536]">
              {savedRecord.isEdit ? 'Material Listing Updated' : 'Material Published & Active'}
            </h2>
            <p className="text-sm text-[#51416F]">
              <strong>{savedRecord.title}</strong> ({savedRecord.photoCount}{' '}
              {savedRecord.photoCount === 1 ? 'image' : 'images'}) is confirmed saved in the database and live in the Buyer Marketplace.
            </p>
          </div>

          <div className="flex items-center gap-4 text-left bg-[#F1F2F5] rounded-2xl p-3.5 max-w-md mx-auto">
            <img
              src={savedRecord.coverPhoto}
              alt={savedRecord.title}
              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-gray-200 bg-white"
            />
            <div className="min-w-0 flex-1 space-y-0.5 text-xs">
              <p className="font-bold text-[#252536] truncate">{savedRecord.title}</p>
              <p className="text-[#51416F] tabular-nums">
                {savedRecord.quantity} {savedRecord.unit} · ₹{savedRecord.price.toLocaleString('en-IN')} / {savedRecord.unit}
              </p>
              <p className="text-[#8B8D98] truncate">{savedRecord.location}</p>
            </div>
          </div>

          <p className="text-xs text-[#8B8D98] font-mono tabular-nums">
            Material ID: {savedRecord.id}
            {savedRecord.syncedCloud ? ' · Saved to Supabase' : ''}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!savedRecord.isEdit && (
              <button
                type="button"
                onClick={resetForNextUpload}
                className="px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#7561A8] hover:bg-[#51416F] text-white transition-colors"
              >
                Publish Another Material
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('seller')}
              className="px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#F1F2F5] hover:bg-gray-200 text-[#252536] transition-colors"
            >
              Go to Seller Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#7561A8]">
            Seller Workspace · {editMaterialId ? 'Edit Published Material' : 'Add New Material'}
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#252536]">
            {editMaterialId ? 'Update Material Listing' : 'Publish Construction Material'}
          </h1>
          <p className="text-xs sm:text-sm text-[#51416F]/85">
            Every detail you enter here appears identically on the Buyer Marketplace and links to your seller profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('seller-map')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold border border-gray-200 hover:border-[#7561A8] text-[#252536] bg-[#F1F2F5] hover:bg-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <MapPin className="w-4 h-4 text-[#7561A8]" />
            <span>Site Map</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('seller')}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#252536] hover:bg-[#51416F] text-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Layers className="w-4 h-4" />
            <span>Seller Dashboard</span>
          </button>
        </div>
      </div>

      {/* Authenticated Seller Identity Strip */}
      {user && (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={user.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120'}
              alt={user.full_name}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#7561A8]/20"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-[#252536]">
                  Publishing as: {user.company_name || user.full_name}
                </p>
                {user.is_verified && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                    <ShieldCheck className="w-3 h-3" /> Verified
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#8B8D98]">
                {user.full_name} · {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="text-xs font-semibold text-[#7561A8] hover:underline"
          >
            Edit Seller Profile
          </button>
        </div>
      )}

      {/* Auth Warning when browsing with local demo profile */}
      {(!user || (isSupabaseConfigured && !isUuid(user.id))) && (
        <div className="bg-white rounded-2xl border border-[#7561A8]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#51416F]">
            <AlertCircle className="w-4 h-4 text-[#7561A8] shrink-0 mt-0.5" />
            <span>
              {!user
                ? 'Please sign in to publish construction materials under your seller account.'
                : 'You are currently using a local preview profile. Sign in with your registered account to save listings directly to Supabase across devices.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#7561A8]/10 hover:bg-[#7561A8]/20 text-[#51416F] inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In / Register</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {aiNote && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{aiNote}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Material Images */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#252536]">
                1. Material Images <span className="text-rose-500">*</span>
              </h2>
              <p className="text-xs text-[#8B8D98]">
                Upload up to 6 JPG, PNG, or WEBP photos (max 8 MB each). The first photo becomes the main marketplace image.
              </p>
            </div>
            {uploadedPhotos.length > 0 && (
              <button
                type="button"
                disabled={scanningAi}
                onClick={handleAutoInspectPhoto}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#72B9E8]/20 hover:bg-[#72B9E8]/30 text-[#252536] transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#7561A8]" />
                <span>{scanningAi ? 'Checking Photo...' : 'Auto-Fill from Photo'}</span>
              </button>
            )}
          </div>

          <label className="block border-2 border-dashed border-gray-300 hover:border-[#7561A8] rounded-2xl p-7 text-center cursor-pointer transition-colors bg-[#F1F2F5]/50">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handlePhotoUpload}
              disabled={processingPhotos || uploadedPhotos.length >= 6}
              className="hidden"
            />
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white border border-gray-200 flex items-center justify-center mx-auto">
                {processingPhotos ? (
                  <Upload className="w-5 h-5 text-[#7561A8] animate-bounce" />
                ) : (
                  <Camera className="w-5 h-5 text-[#7561A8]" />
                )}
              </div>
              <p className="text-sm font-bold text-[#252536]">
                {processingPhotos
                  ? 'Uploading & optimizing photos...'
                  : uploadedPhotos.length >= 6
                  ? 'Maximum 6 photos added'
                  : 'Click to upload material photos'}
              </p>
              <p className="text-xs text-[#8B8D98]">
                Buyers will see these exact uploaded photos ({uploadedPhotos.length}/6)
              </p>
            </div>
          </label>

          {uploadedPhotos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
              {uploadedPhotos.map((src, idx) => (
                <div
                  key={`${src.slice(0, 24)}-${idx}`}
                  className="relative aspect-square rounded-2xl overflow-hidden border border-gray-200 bg-gray-50"
                >
                  <img
                    src={src}
                    alt={`Material photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    aria-label={`Remove photo ${idx + 1}`}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <span className="absolute bottom-1.5 left-1.5 bg-black/65 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                    {idx === 0 ? 'Cover' : `#${idx + 1}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 2: Basic Material Info & Condition */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-7 space-y-5">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="font-display font-bold text-lg text-[#252536]">
              2. Basic Material Information &amp; Condition
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Material Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Leftover Cement Bags"
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as MaterialCategory)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">Subcategory (Optional)</label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="e.g. OPC 53 Grade, TMT Fe550D"
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Available Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-bold tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Measurement Unit <span className="text-rose-500">*</span>
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as MaterialUnit)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Material Condition <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setCondition(cond)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      condition === cond
                        ? 'bg-[#7561A8] text-white border-[#7561A8]'
                        : 'bg-[#F1F2F5] text-[#51416F] border-transparent hover:border-[#7561A8]/40'
                    }`}
                  >
                    {cond}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Detailed Material Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Unused cement bags available from a construction project. Stored dry on wooden pallets."
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Pricing Information */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-7 space-y-5">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="font-display font-bold text-lg text-[#252536]">
              3. Pricing Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Selling Price (₹ per {unit}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#7561A8] font-bold p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Original Market Price (₹ per {unit}, Optional)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={originalMarketPrice}
                onChange={(e) => setOriginalMarketPrice(e.target.value)}
                placeholder="Leave blank if unknown"
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F1F2F5]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPriceNegotiable(false)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    !priceNegotiable
                      ? 'bg-[#252536] text-white'
                      : 'bg-white text-[#51416F] border border-gray-200'
                  }`}
                >
                  Fixed Price
                </button>
                <button
                  type="button"
                  onClick={() => setPriceNegotiable(true)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    priceNegotiable
                      ? 'bg-[#7561A8] text-white'
                      : 'bg-white text-[#51416F] border border-gray-200'
                  }`}
                >
                  Negotiable
                </button>
              </div>
              <span className="text-xs text-[#51416F]">
                Estimated batch value:{' '}
                <strong className="text-[#252536] font-mono tabular-nums">
                  ₹{expectedTotal.toLocaleString('en-IN')}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Location Information */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#252536]">
                4. Site Location Information
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('seller-map')}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#7561A8]/10 hover:bg-[#7561A8]/20 text-[#51416F] transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-[#7561A8]" />
              <span>Pin New Site on Map</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536] flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-[#7561A8]" />
                <span>Saved Construction Site</span>
              </label>
              <select
                value={selectedSiteId}
                onChange={(e) => handleSiteChange(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
              >
                <option value="">Custom site location</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.area})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">Construction Site Name</label>
              <input
                type="text"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="e.g. Baner Tower Phase 2"
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Complete Site Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={siteAddress}
                onChange={(e) => setSiteAddress(e.target.value)}
                placeholder="Plot number, road, area landmark"
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                City <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#252536]">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#252536]">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="411045"
                  className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#252536]">Latitude (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full bg-[#F1F2F5] text-xs text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#252536]">Longitude (Optional)</label>
                <input
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full bg-[#F1F2F5] text-xs text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#7561A8]" />
                <span>Site Contact Number</span>
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98220 11442"
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Section 5: Additional Information */}
        <div className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-7 space-y-5">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="font-display font-bold text-lg text-[#252536]">
              5. Availability &amp; Pickup Details
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#7561A8]" />
                <span>Available From</span>
              </label>
              <input
                type="date"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#7561A8]" />
                <span>Transportation</span>
              </label>
              <select
                value={transportationAvailable}
                onChange={(e) => setTransportationAvailable(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden font-medium"
              >
                {TRANSPORT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Minimum Order Qty ({unit})
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={minOrderQuantity}
                onChange={(e) => setMinOrderQuantity(e.target.value)}
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label className="text-xs font-bold text-[#252536]">
                Additional Seller Instructions (Optional)
              </label>
              <textarea
                rows={2}
                value={sellerInstructions}
                onChange={(e) => setSellerInstructions(e.target.value)}
                placeholder="e.g. Gate entry timing 9 AM - 5 PM, bring loading labor or call before arrival."
                className="w-full bg-[#F1F2F5] text-sm text-[#252536] p-3 rounded-xl border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#8B8D98]">
            Listing becomes active in the Buyer Marketplace only after the database confirms it is saved.
          </p>
          <button
            type="submit"
            disabled={submitting || processingPhotos}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm bg-[#7561A8] hover:bg-[#51416F] disabled:opacity-50 text-white shadow-md shadow-[#7561A8]/25 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>
              {submitting
                ? editMaterialId
                  ? 'Saving Changes...'
                  : 'Publishing Material...'
                : editMaterialId
                ? 'SAVE CHANGES'
                : 'PUBLISH MATERIAL'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
