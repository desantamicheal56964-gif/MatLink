import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  MapPin,
  Sparkles,
  ArrowRight,
  RotateCcw,
  ShoppingBag,
  Layers,
  X,
  AlertCircle,
  SlidersHorizontal,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { db } from '../services/db';
import { MaterialListing } from '../types';
import {
  VoiceSearchButton,
  useVoiceSearch,
  SPEECH_LANG_OPTIONS,
} from '../components/VoiceSearchButton';

const SEARCH_STOP_WORDS = new Set([
  'in',
  'at',
  'near',
  'for',
  'of',
  'the',
  'find',
  'show',
  'search',
  'me',
  'from',
  'with',
  'pune',
]);

interface ExploreMaterialsProps {
  onNavigate: (page: string, params?: any) => void;
  initialCategory?: string;
}

export const ExploreMaterials: React.FC<ExploreMaterialsProps> = ({
  onNavigate,
  initialCategory,
}) => {
  const [materials, setMaterials] = useState<MaterialListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'All');
  const [selectedCondition, setSelectedCondition] = useState<string>('All');
  const [locationFilter, setLocationFilter] = useState<string>('');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [minQty, setMinQty] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_low' | 'price_high' | 'qty_high'>('newest');
  const [showFilters, setShowFilters] = useState(false);

  const voice = useVoiceSearch({
    defaultLang: 'en-IN',
    onTranscript: (text) => {
      setSearchQuery(text);
    },
  });

  const loadMaterials = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await db.getMaterials();
      setMaterials(data);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to fetch marketplace materials. Please try again.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMaterials(false);
    const unsubscribe = db.subscribeToMaterials(() => {
      loadMaterials(true);
    });
    return unsubscribe;
  }, [loadMaterials]);

  // Only show active/available published materials
  const availableMaterials = useMemo(
    () => materials.filter((m) => m.status === 'available' && m.available_quantity > 0),
    [materials]
  );

  const dynamicCategories = useMemo(() => {
    const unique = Array.from(new Set(availableMaterials.map((m) => m.category)));
    return ['All', ...unique];
  }, [availableMaterials]);

  const dynamicConditions = useMemo(() => {
    const unique = Array.from(new Set(availableMaterials.map((m) => m.condition)));
    return ['All', ...unique];
  }, [availableMaterials]);

  const filteredMaterials = useMemo(() => {
    const rawTokens = searchQuery
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const meaningfulTokens = rawTokens.filter((t) => !SEARCH_STOP_WORDS.has(t));
    const tokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;

    const minP = minPrice.trim() ? Number(minPrice) : null;
    const maxP = maxPrice.trim() ? Number(maxPrice) : null;
    const minQ = minQty.trim() ? Number(minQty) : null;
    const locQuery = locationFilter.trim().toLowerCase();

    const filtered = availableMaterials.filter((m) => {
      if (tokens.length > 0) {
        const haystack = [
          m.title,
          m.description,
          m.category,
          m.subcategory || '',
          m.location_name,
          m.city || '',
          m.seller_name || '',
          m.seller_company || '',
          m.site_name || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((token) => haystack.includes(token))) {
          return false;
        }
      }

      if (selectedCategory !== 'All' && m.category !== selectedCategory) return false;
      if (selectedCondition !== 'All' && m.condition !== selectedCondition) return false;
      if (locQuery) {
        const locText = `${m.location_name} ${m.site_address || ''} ${m.city || ''} ${m.pin_code || ''}`.toLowerCase();
        if (!locText.includes(locQuery)) return false;
      }
      if (minP !== null && Number.isFinite(minP) && m.selling_price < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && m.selling_price > maxP) return false;
      if (minQ !== null && Number.isFinite(minQ) && m.available_quantity < minQ) return false;

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price_low') return a.selling_price - b.selling_price;
      if (sortBy === 'price_high') return b.selling_price - a.selling_price;
      if (sortBy === 'qty_high') return b.available_quantity - a.available_quantity;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [
    availableMaterials,
    searchQuery,
    selectedCategory,
    selectedCondition,
    locationFilter,
    minPrice,
    maxPrice,
    minQty,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedCategory !== 'All' ||
    selectedCondition !== 'All' ||
    Boolean(locationFilter) ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    Boolean(minQty) ||
    sortBy !== 'newest';

  const handleResetFilters = () => {
    voice.stopListening();
    voice.clearError();
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedCondition('All');
    setLocationFilter('');
    setMinPrice('');
    setMaxPrice('');
    setMinQty('');
    setSortBy('newest');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7561A8] mb-1">
            <ShoppingBag className="w-4 h-4" />
            Live Buyer Marketplace
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#252536]">
            Available Construction Materials
          </h1>
          <p className="text-xs sm:text-sm text-[#8B8D98] mt-1">
            Every listing is loaded directly from the central database and matches the seller’s exact published details.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('buyer')}
          className="self-start sm:self-auto px-4 py-2.5 rounded-xl font-bold text-xs bg-[#F1F2F5] hover:bg-gray-200 text-[#252536] whitespace-nowrap"
        >
          My Requests
        </button>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => loadMaterials(false)}
            className="font-bold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search, Voice & Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8B8D98] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                voice.isListening
                  ? 'Listening… speak a material or area'
                  : 'Search by material name, category, description, or location...'
              }
              className={`w-full pl-10 pr-24 py-2.5 bg-[#F1F2F5] text-xs sm:text-sm text-[#252536] placeholder-[#8B8D98] rounded-xl border focus:bg-white focus:outline-hidden transition-all ${
                voice.isListening
                  ? 'border-red-400 ring-2 ring-red-100 bg-white'
                  : 'border-transparent focus:border-[#7561A8]'
              }`}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="p-1 text-[#8B8D98] hover:text-[#252536] rounded-md transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <VoiceSearchButton
                isListening={voice.isListening}
                isSupported={voice.isSupported}
                onClick={voice.toggleListening}
              />
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl font-bold flex items-center gap-1.5 border transition-colors ${
                showFilters
                  ? 'bg-[#7561A8] text-white border-[#7561A8]'
                  : 'bg-[#F1F2F5] text-[#51416F] border-transparent hover:border-[#7561A8]/30'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            <select
              aria-label="Sort materials"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2.5 rounded-xl bg-[#F1F2F5] text-xs font-semibold text-[#252536] border border-transparent focus:border-[#7561A8] focus:bg-white focus:outline-hidden"
            >
              <option value="newest">Recently Published</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
              <option value="qty_high">Quantity: High to Low</option>
            </select>

            <span className="text-[#8B8D98] hidden md:inline whitespace-nowrap">
              <strong className="text-[#252536]">{filteredMaterials.length}</strong>{' '}
              {filteredMaterials.length === 1 ? 'listing' : 'listings'}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-[#7561A8] hover:underline flex items-center gap-1 font-semibold whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Voice Search Strip */}
        {(voice.isListening || voice.error) && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs ${
              voice.error
                ? 'bg-amber-50 border border-amber-200 text-amber-900'
                : 'bg-[#7561A8]/5 border border-[#7561A8]/20 text-[#51416F]'
            }`}
          >
            {voice.error ? (
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{voice.error}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                <span className="font-medium">
                  Listening… try “cement bags Pune” or “bricks Kharadi”
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5 ml-auto">
              {voice.isListening &&
                SPEECH_LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => voice.setLang(opt.code)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                      voice.lang === opt.code
                        ? 'bg-[#7561A8] text-white'
                        : 'bg-white text-[#51416F] border border-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              {voice.error && (
                <button
                  type="button"
                  onClick={voice.clearError}
                  className="text-[11px] font-bold hover:underline"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {/* Expandable Filter Panel */}
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-gray-100">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#51416F]">Condition</label>
              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="w-full px-3 py-2 bg-[#F1F2F5] rounded-xl text-xs text-[#252536] focus:bg-white focus:outline-hidden"
              >
                {dynamicConditions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#51416F]">Location / City</label>
              <input
                type="text"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="e.g. Baner, Pune"
                className="w-full px-3 py-2 bg-[#F1F2F5] rounded-xl text-xs text-[#252536] focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#51416F]">Min Price (₹)</label>
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 bg-[#F1F2F5] rounded-xl text-xs text-[#252536] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#51416F]">Max Price (₹)</label>
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Any"
                className="w-full px-3 py-2 bg-[#F1F2F5] rounded-xl text-xs text-[#252536] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#51416F]">Min Available Qty</label>
              <input
                type="number"
                min="0"
                value={minQty}
                onChange={(e) => setMinQty(e.target.value)}
                placeholder="Any"
                className="w-full px-3 py-2 bg-[#F1F2F5] rounded-xl text-xs text-[#252536] focus:bg-white focus:outline-hidden tabular-nums"
              />
            </div>
          </div>
        )}

        {/* Category Pills */}
        {dynamicCategories.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
            {dynamicCategories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`text-xs px-3.5 py-1.5 rounded-full font-semibold whitespace-nowrap transition-all ${
                    isSelected
                      ? 'bg-[#7561A8] text-white shadow-xs'
                      : 'bg-[#F1F2F5] text-[#51416F] hover:bg-[#7561A8]/10'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Materials Grid */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#7561A8] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#8B8D98]">Loading published materials from database...</p>
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#7561A8]/10 text-[#7561A8] flex items-center justify-center mx-auto">
            <Layers className="w-8 h-8" />
          </div>
          <h3 className="font-display text-xl font-bold text-[#252536]">
            {availableMaterials.length === 0
              ? 'No materials published yet'
              : 'No matching materials found'}
          </h3>
          <p className="text-xs sm:text-sm text-[#8B8D98] max-w-md mx-auto">
            {availableMaterials.length === 0
              ? 'When a registered seller publishes a material listing, it will appear here automatically with the exact details and seller profile.'
              : 'Try adjusting your search or clearing filters to browse all active materials.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#F1F2F5] text-[#252536]"
              >
                Show All Materials
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#7561A8] hover:bg-[#51416F] text-white transition-colors"
            >
              View Pune Site Map
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((mat) => (
            <div
              key={mat.id}
              className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs hover:shadow-xl transition-all flex flex-col justify-between group"
            >
              <div
                onClick={() => onNavigate('material-details', { id: mat.id })}
                className="cursor-pointer"
              >
                {/* 1. Main material photograph */}
                <div className="relative h-52 overflow-hidden bg-gray-100">
                  {mat.images[0] ? (
                    <img
                      src={mat.images[0]}
                      alt={mat.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#8B8D98]">
                      No Photo Uploaded
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#7561A8] text-white shadow-xs">
                      {mat.category}
                    </span>
                    {mat.ai_inspected && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#72B9E8] text-[#252536] flex items-center gap-1 shadow-xs">
                        <Sparkles className="w-2.5 h-2.5" />
                        AI Inspected
                      </span>
                    )}
                  </div>
                  {mat.price_negotiable && (
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/70 text-white">
                      Negotiable
                    </span>
                  )}
                </div>

                {/* Details matching Seller exact input */}
                <div className="p-4 space-y-2.5">
                  <div>
                    <h3 className="font-bold text-sm text-[#252536] line-clamp-1 group-hover:text-[#7561A8] transition-colors">
                      {mat.title}
                    </h3>
                    <p className="text-xs text-[#8B8D98] line-clamp-2 mt-1">{mat.description}</p>
                  </div>

                  {/* Price & Quantity */}
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <span className="text-lg font-black text-[#7561A8] tabular-nums">
                        ₹{mat.selling_price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-[11px] text-[#8B8D98]"> / {mat.unit}</span>
                    </div>
                    <span className="text-xs font-bold text-[#252536] bg-[#F1F2F5] px-2.5 py-1 rounded-lg tabular-nums">
                      {mat.available_quantity} {mat.unit}
                    </span>
                  </div>

                  {/* Condition & Location */}
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-center gap-1.5 text-[#51416F]">
                      <MapPin className="w-3.5 h-3.5 text-[#7561A8] shrink-0" />
                      <span className="truncate">{mat.location_name}</span>
                    </div>
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold">
                      {mat.condition}
                    </span>
                  </div>

                  {/* 8 & 9. Seller name & profile photo */}
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate('seller-profile', { sellerId: mat.seller_id });
                    }}
                    className="flex items-center gap-2 pt-2 border-t border-gray-100 hover:opacity-85"
                  >
                    <img
                      src={
                        mat.seller_avatar_url ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80'
                      }
                      alt={mat.seller_name || 'Seller'}
                      className="w-6 h-6 rounded-full object-cover ring-1 ring-[#7561A8]/25 shrink-0"
                    />
                    <span className="text-[11px] font-semibold text-[#51416F] truncate">
                      {mat.seller_company || mat.seller_name || 'Seller'}
                    </span>
                    {mat.seller_is_verified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                  </div>
                </div>
              </div>

              {/* 10 & 11. View Details & Send Request buttons */}
              <div className="px-4 py-3 bg-[#F1F2F5]/60 border-t border-gray-100 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('material-details', { id: mat.id })}
                  className="py-2 px-3 rounded-xl text-xs font-bold bg-white border border-gray-200 hover:border-[#7561A8] text-[#252536] flex items-center justify-center gap-1 transition-colors"
                >
                  <span>View Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate('material-details', { id: mat.id, openRequest: true })
                  }
                  className="py-2 px-3 rounded-xl text-xs font-bold bg-[#7561A8] hover:bg-[#51416F] text-white flex items-center justify-center gap-1 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Request</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
