import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  BarChart3,
  Package,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { db } from '../services/db';
import { MaterialListing, ConstructionSite, Transaction } from '../types';

const CATEGORY_COLORS = [
  '#7561A8',
  '#72B9E8',
  '#51416F',
  '#10B981',
  '#F59E0B',
  '#3B82F6',
  '#EC4899',
  '#6366F1',
];

export const ImpactDashboard: React.FC<{ onNavigate?: (page: string) => void }> = ({
  onNavigate,
}) => {
  const [materials, setMaterials] = useState<MaterialListing[]>([]);
  const [sites, setSites] = useState<ConstructionSite[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [allMats, allSites, allTxs] = await Promise.all([
      db.getMaterials(),
      db.getConstructionSites(),
      db.getTransactions(),
    ]);
    setMaterials(allMats.filter((m) => m.status === 'available'));
    setSites(allSites);
    setTransactions(allTxs);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    loadData(false);
    const unsubscribe = db.subscribeToMaterials(() => {
      loadData(true);
    });
    return unsubscribe;
  }, [loadData]);

  const categoryChartData = useMemo(() => {
    const map: Record<string, { category: string; listings: number; totalUnits: number }> = {};
    materials.forEach((m) => {
      if (!map[m.category]) {
        map[m.category] = { category: m.category, listings: 0, totalUnits: 0 };
      }
      map[m.category].listings += 1;
      map[m.category].totalUnits += Number(m.available_quantity || 0);
    });
    return Object.values(map).sort((a, b) => b.listings - a.listings);
  }, [materials]);

  const areaSummary = useMemo(() => {
    const map: Record<string, number> = {};
    sites.forEach((s) => {
      const area = s.area || 'Pune';
      map[area] = (map[area] || 0) + 1;
    });
    return Object.entries(map)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count);
  }, [sites]);

  const activeCategory = useMemo(
    () => categoryChartData.find((c) => c.category === selectedCategory) || null,
    [categoryChartData, selectedCategory]
  );

  const totalUnitsAvailable = useMemo(
    () => materials.reduce((sum, m) => sum + Number(m.available_quantity || 0), 0),
    [materials]
  );

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-4 border-[#7561A8] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#8B8D98] mt-3">Loading marketplace overview...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7561A8] mb-1">
            <BarChart3 className="w-4 h-4" />
            Live Marketplace Data
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#252536]">
            Pune Marketplace Overview
          </h1>
          <p className="text-xs sm:text-sm text-[#8B8D98] mt-1 max-w-2xl">
            Live count of available construction materials, active Pune sites, and completed orders.
          </p>
        </div>

        {onNavigate && (
          <button
            onClick={() => onNavigate('explore')}
            className="self-start md:self-auto px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#7561A8] hover:bg-[#51416F] text-white shadow-sm flex items-center gap-1.5 shrink-0"
          >
            Browse Materials
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span className="font-semibold">Active Listings</span>
            <Package className="w-5 h-5 text-[#7561A8]" />
          </div>
          <p className="text-3xl font-black text-[#252536] tabular-nums">{materials.length}</p>
          <p className="text-[11px] text-[#8B8D98]">Materials available right now</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span className="font-semibold">Total Available Units</span>
            <Layers className="w-5 h-5 text-[#72B9E8]" />
          </div>
          <p className="text-3xl font-black text-[#252536] tabular-nums">
            {totalUnitsAvailable.toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-[#8B8D98]">
            Across {categoryChartData.length} {categoryChartData.length === 1 ? 'category' : 'categories'}
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span className="font-semibold">Active Pune Sites</span>
            <MapPin className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-3xl font-black text-[#252536] tabular-nums">{sites.length}</p>
          <p className="text-[11px] text-[#8B8D98]">
            Across {areaSummary.length} {areaSummary.length === 1 ? 'area' : 'areas'}
          </p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-[#8B8D98]">
            <span className="font-semibold">Completed Orders</span>
            <CheckCircle2 className="w-5 h-5 text-[#51416F]" />
          </div>
          <p className="text-3xl font-black text-[#252536] tabular-nums">{transactions.length}</p>
          <p className="text-[11px] text-[#8B8D98]">Verified handovers recorded</p>
        </div>
      </div>

      {/* Interactive Chart: Available Listings by Category */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-lg text-[#252536]">
              Available Materials by Category
            </h3>
            <p className="text-xs text-[#8B8D98] mt-0.5">
              Hover or click any bar to see how many listings and units are currently available.
            </p>
          </div>
          {selectedCategory && (
            <button
              onClick={() => setSelectedCategory(null)}
              className="self-start sm:self-auto px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#F1F2F5] text-[#51416F] hover:bg-gray-200"
            >
              Clear Selection
            </button>
          )}
        </div>

        {categoryChartData.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-[#F8F9FB] border border-dashed border-gray-200 space-y-2">
            <Package className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="text-sm font-bold text-[#252536]">No materials listed yet</p>
            <p className="text-xs text-[#8B8D98]">
              This chart will update automatically once construction materials are added.
            </p>
          </div>
        ) : (
          <>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F2F5" vertical={false} />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 11, fill: '#51416F' }}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={56}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#8B8D98' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F8F9FB' }}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid #E5E7EB',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.06)',
                      fontSize: '12px',
                    }}
                    formatter={(value, name) => [
                      Number(value ?? 0).toLocaleString('en-IN'),
                      name === 'listings' ? 'Active Listings' : 'Total Units',
                    ]}
                  />
                  <Bar
                    dataKey="listings"
                    name="listings"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={56}
                    cursor="pointer"
                    onClick={(data) => {
                      const cat = (data?.payload as { category?: string } | undefined)?.category;
                      if (!cat) return;
                      setSelectedCategory((prev) => (prev === cat ? null : cat));
                    }}
                  >
                    {categoryChartData.map((entry, idx) => {
                      const isDimmed = selectedCategory !== null && selectedCategory !== entry.category;
                      return (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                          fillOpacity={isDimmed ? 0.3 : 1}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {activeCategory && (
              <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-[#252536]">{activeCategory.category}</span>
                  <span className="text-[#8B8D98] ml-2">
                    {activeCategory.listings} active {activeCategory.listings === 1 ? 'listing' : 'listings'}
                  </span>
                </div>
                <span className="font-bold text-[#7561A8] tabular-nums">
                  {activeCategory.totalUnits.toLocaleString('en-IN')} units available
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pune Areas Breakdown */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-xs space-y-4">
        <div>
          <h3 className="font-display font-bold text-lg text-[#252536]">
            Construction Sites by Area
          </h3>
          <p className="text-xs text-[#8B8D98] mt-0.5">
            Where registered sites are located across Pune.
          </p>
        </div>

        {areaSummary.length === 0 ? (
          <p className="text-xs text-[#8B8D98] py-6 text-center">No Pune sites registered yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {areaSummary.map((item) => (
              <div
                key={item.area}
                className="p-4 rounded-2xl bg-[#F8F9FB] border border-gray-100 flex items-center justify-between"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-[#7561A8] shrink-0" />
                  <span className="text-xs font-semibold text-[#252536] truncate">{item.area}</span>
                </div>
                <span className="text-xs font-bold text-[#51416F] tabular-nums shrink-0 ml-2">
                  {item.count} {item.count === 1 ? 'site' : 'sites'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
