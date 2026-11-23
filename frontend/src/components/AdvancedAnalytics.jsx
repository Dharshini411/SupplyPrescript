import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  PieChart as PieChartIcon,
  Truck,
  TrendingUp,
  Clock,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Filter,
  Search,
  Layers,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  BarChart3,
  Calendar,
  DollarSign,
  Radio,
  Database,
  Boxes,
  MapPin,
  PackageCheck,
  PackageX
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  AreaChart,
  Area
} from 'recharts';
import { apiService } from '../services/api';

const STATUS_COLORS = {
  'Advance shipping': '#10b981',
  'Shipping on time': '#06b6d4',
  'Late delivery': '#f43f5e',
  'Shipping canceled': '#94a3b8'
};

const RISK_COLORS = {
  'Low': '#10b981',
  'Medium': '#f59e0b',
  'High': '#f43f5e'
};

export default function AdvancedAnalytics({
  shipments = [],
  decisions = [],
  outcomes = [],
  loading: parentLoading = false,
  error: parentError = null,
  dataSource = 'backend',
  onRefresh,
  onNavigateToDashboard
}) {
  const [serverData, setServerData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  // Filter States
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [shippingModeFilter, setShippingModeFilter] = useState('all');
  const [searchShipment, setSearchShipment] = useState('');

  // Table pagination & sorting
  const [supplierSortField, setSupplierSortField] = useState('total_shipments');
  const [supplierSortDirection, setSupplierSortDirection] = useState('desc');
  const [supplierPage, setSupplierPage] = useState(1);
  const supplierPageSize = 5;

  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerPageSize, setLedgerPageSize] = useState(5);

  // Detail Modal State
  const [selectedShipmentDetail, setSelectedShipmentDetail] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Fetch live advanced analytics from backend
  const fetchAdvancedAnalytics = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await apiService.getAdvancedDashboardAnalytics();
      if (res && res.success && res.data) {
        setServerData(res.data);
      } else if (res && !res.success && res.error) {
        setApiError(res.error);
      }
    } catch (err) {
      setApiError(err.message || 'Failed to fetch advanced shipment analytics from backend');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    apiService.getAdvancedDashboardAnalytics().then((res) => {
      if (!isMounted) return;
      if (res && res.success && res.data) {
        setServerData(res.data);
      } else if (res && !res.success && res.error) {
        setApiError(res.error);
      }
    }).catch((err) => {
      if (isMounted) {
        setApiError(err.message || 'Failed to fetch advanced analytics from backend');
      }
    });

    return () => {
      isMounted = false;
    };
  }, [shipments, decisions, outcomes]);

  // Distinct Filter Option Sets
  const distinctSuppliers = useMemo(() => {
    const set = new Set();
    shipments.forEach((s) => {
      if (s.supplier) set.add(s.supplier.trim());
    });
    return Array.from(set).sort();
  }, [shipments]);

  const distinctShippingModes = useMemo(() => {
    const set = new Set();
    shipments.forEach((s) => {
      if (s.shipping_mode) set.add(s.shipping_mode.trim());
    });
    return Array.from(set).sort();
  }, [shipments]);

  const distinctStatuses = useMemo(() => {
    const set = new Set();
    shipments.forEach((s) => {
      if (s.delivery_status) set.add(s.delivery_status.trim());
    });
    return Array.from(set).sort();
  }, [shipments]);

  // Reactive Filter Application on Shipments
  const filteredShipments = useMemo(() => {
    return shipments.filter((item) => {
      // Date range filter based on decision timestamp if present
      if (dateStart || dateEnd) {
        const dec = decisions.find((d) => d.shipment_id === item.shipment_id);
        const itemDate = dec?.recorded_at ? dec.recorded_at.slice(0, 10) : null;
        if (dateStart && itemDate && itemDate < dateStart) return false;
        if (dateEnd && itemDate && itemDate > dateEnd) return false;
      }

      // Supplier filter
      if (supplierFilter !== 'all' && item.supplier !== supplierFilter) {
        return false;
      }

      // Shipment status filter
      if (statusFilter !== 'all' && item.delivery_status !== statusFilter) {
        return false;
      }

      // Shipping method filter
      if (shippingModeFilter !== 'all' && item.shipping_mode !== shippingModeFilter) {
        return false;
      }

      // Search query (Order ID, Product Name, Origin, Destination, Supplier)
      if (searchShipment.trim()) {
        const q = searchShipment.trim().toLowerCase();
        const shipIdStr = String(item.shipment_id || '');
        const orderIdStr = String(item.order_id || '').toLowerCase();
        const prodStr = String(item.product || '').toLowerCase();
        const suppStr = String(item.supplier || '').toLowerCase();
        const origStr = String(item.origin || '').toLowerCase();
        const destStr = String(item.destination || '').toLowerCase();

        if (
          !shipIdStr.includes(q) &&
          !orderIdStr.includes(q) &&
          !prodStr.includes(q) &&
          !suppStr.includes(q) &&
          !origStr.includes(q) &&
          !destStr.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [shipments, decisions, dateStart, dateEnd, supplierFilter, statusFilter, shippingModeFilter, searchShipment]);

  // Reactive Calculation from Filtered Shipments
  const analytics = useMemo(() => {
    const total = filteredShipments.length;

    let deliveredCount = 0;
    let delayedCount = 0;
    let cancelledCount = 0;

    let totalTransitDays = 0;
    let totalScheduledDays = 0;
    let completedCount = 0;

    const statusCounts = {};
    const riskCounts = { Low: 0, Medium: 0, High: 0 };
    const supplierMap = {};
    const modeMap = {};

    const costBrackets = {
      '< $50': { bracket: '< $50', count: 0, total_value: 0 },
      '$50 - $100': { bracket: '$50 - $100', count: 0, total_value: 0 },
      '$100 - $200': { bracket: '$100 - $200', count: 0, total_value: 0 },
      '$200 - $300': { bracket: '$200 - $300', count: 0, total_value: 0 },
      '$300+': { bracket: '$300+', count: 0, total_value: 0 }
    };

    let totalMerchandiseValue = 0;
    let totalFreightExpense = 0;
    const originsSet = new Set();
    const destinationsSet = new Set();

    filteredShipments.forEach((s) => {
      const statusRaw = (s.delivery_status || 'Unknown').trim();
      statusCounts[statusRaw] = (statusCounts[statusRaw] || 0) + 1;

      const statLower = statusRaw.toLowerCase();
      const isCancelled = statLower.includes('cancel');
      const isDelivered = statLower.includes('advance') || statLower.includes('on time') || statLower.includes('delivered');
      const isDelayed = statLower.includes('late') || Number(s.days_in_transit) > Number(s.expected_delivery_days);

      const expDays = Number(s.expected_delivery_days) || 14;
      const actDays = Number(s.days_in_transit) || 0;
      const salesVal = Number(s.sales || s.order_value || 0);
      const freightVal = Math.max(25, salesVal * 0.15);

      totalMerchandiseValue += salesVal;
      totalFreightExpense += freightVal;

      if (s.origin) originsSet.add(s.origin);
      if (s.destination) destinationsSet.add(s.destination);

      if (isCancelled) {
        cancelledCount += 1;
      } else {
        completedCount += 1;
        totalTransitDays += actDays;
        totalScheduledDays += expDays;

        if (isDelivered) deliveredCount += 1;
        if (isDelayed) delayedCount += 1;
      }

      // Delay Risk Counts
      const r = s.delay_risk || 'Low';
      if (riskCounts[r] != null) riskCounts[r] += 1;
      else riskCounts['Low'] += 1;

      // Cost Brackets
      if (salesVal < 50) costBrackets['< $50'].count += 1;
      else if (salesVal < 100) costBrackets['$50 - $100'].count += 1;
      else if (salesVal < 200) costBrackets['$100 - $200'].count += 1;
      else if (salesVal < 300) costBrackets['$200 - $300'].count += 1;
      else costBrackets['$300+'].count += 1;

      // Supplier Aggregations
      const supp = (s.supplier || 'Standard Supplier').trim();
      if (!supplierMap[supp]) {
        supplierMap[supp] = {
          supplier: supp,
          total_shipments: 0,
          delivered_shipments: 0,
          delayed_shipments: 0,
          cancelled_shipments: 0,
          completed_shipments: 0,
          total_freight: 0,
          total_sales: 0,
          total_transit: 0,
          total_scheduled: 0
        };
      }
      const suppData = supplierMap[supp];
      suppData.total_shipments += 1;
      suppData.total_freight += freightVal;
      suppData.total_sales += salesVal;
      suppData.total_scheduled += expDays;

      if (isCancelled) {
        suppData.cancelled_shipments += 1;
      } else {
        suppData.completed_shipments += 1;
        suppData.total_transit += actDays;
        if (isDelivered) suppData.delivered_shipments += 1;
        if (isDelayed) suppData.delayed_shipments += 1;
      }

      // Shipping Mode Aggregations
      const mode = (s.shipping_mode || 'Standard Class').trim();
      if (!modeMap[mode]) {
        modeMap[mode] = {
          shipping_mode: mode,
          total_shipments: 0,
          delivered_count: 0,
          delayed_count: 0,
          cancelled_count: 0,
          completed_count: 0,
          total_freight: 0,
          total_sales: 0,
          total_transit: 0,
          total_scheduled: 0
        };
      }
      const modeData = modeMap[mode];
      modeData.total_shipments += 1;
      modeData.total_freight += freightVal;
      modeData.total_sales += salesVal;
      modeData.total_scheduled += expDays;

      if (isCancelled) {
        modeData.cancelled_count += 1;
      } else {
        modeData.completed_count += 1;
        modeData.total_transit += actDays;
        if (isDelivered) modeData.delivered_count += 1;
        if (isDelayed) modeData.delayed_count += 1;
      }
    });

    // Rule 7: Clearly define on-time delivery rate denominator
    // Completed shipments = delivered + delayed (excluding cancelled shipments)
    const onTimeRate = completedCount > 0 ? round1((deliveredCount / completedCount) * 100) : 0.0;
    const avgDeliveryTime = completedCount > 0 ? round1(totalTransitDays / completedCount) : 0.0;
    const avgScheduledDays = completedCount > 0 ? round1(totalScheduledDays / completedCount) : 0.0;
    const scheduledVsActualDiff = round1(avgScheduledDays - avgDeliveryTime);

    // Status Distribution Chart list
    const statusDistribution = Object.keys(statusCounts).map((status) => ({
      name: status,
      count: statusCounts[status],
      percentage: total > 0 ? round1((statusCounts[status] / total) * 100) : 0,
      color: STATUS_COLORS[status] || '#8b5cf6'
    }));

    // Risk Distribution Chart list
    const riskDistribution = [
      { name: 'Low Risk', risk: 'Low', count: riskCounts['Low'], color: RISK_COLORS['Low'] },
      { name: 'Medium Risk', risk: 'Medium', count: riskCounts['Medium'], color: RISK_COLORS['Medium'] },
      { name: 'High Risk', risk: 'High', count: riskCounts['High'], color: RISK_COLORS['High'] }
    ];

    // Supplier List with Rule 7 accuracy protection (Low Sample Size tags)
    const suppliersList = Object.values(supplierMap).map((item) => {
      const comp = item.completed_shipments;
      const sOnTime = comp > 0 ? round1((item.delivered_shipments / comp) * 100) : 0.0;
      const avgCost = item.total_shipments > 0 ? round2(item.total_freight / item.total_shipments) : 0;
      const avgDuration = comp > 0 ? round1(item.total_transit / comp) : 0;
      const avgSales = item.total_shipments > 0 ? round2(item.total_sales / item.total_shipments) : 0;

      const isLowSample = item.total_shipments < 3;
      let rating = 'Low Sample Size';
      if (!isLowSample) {
        if (sOnTime >= 80) rating = 'High Reliability';
        else if (sOnTime >= 60) rating = 'Moderate Reliability';
        else rating = 'Attention Required';
      }

      return {
        supplier: item.supplier,
        total_shipments: item.total_shipments,
        delivered_shipments: item.delivered_shipments,
        delayed_shipments: item.delayed_shipments,
        cancelled_shipments: item.cancelled_shipments,
        on_time_rate: sOnTime,
        average_shipping_cost: avgCost,
        average_delivery_duration: avgDuration,
        average_order_value: avgSales,
        total_sales: round2(item.total_sales),
        is_low_sample_size: isLowSample,
        reliability_rating: rating
      };
    });

    // Shipping Methods List
    const shippingMethodsList = Object.values(modeMap).map((item) => {
      const comp = item.completed_count;
      const mOnTime = comp > 0 ? round1((item.delivered_count / comp) * 100) : 0.0;
      const avgCost = item.total_shipments > 0 ? round2(item.total_freight / item.total_shipments) : 0;
      const avgTransit = comp > 0 ? round1(item.total_transit / comp) : 0;
      const avgSched = item.total_shipments > 0 ? round1(item.total_scheduled / item.total_shipments) : 0;

      return {
        shipping_mode: item.shipping_mode,
        total_shipments: item.total_shipments,
        delivered_count: item.delivered_count,
        delayed_count: item.delayed_count,
        cancelled_count: item.cancelled_count,
        on_time_rate: mOnTime,
        average_shipping_cost: avgCost,
        average_transit_days: avgTransit,
        average_scheduled_days: avgSched,
        total_sales: round2(item.total_sales)
      };
    });

    // Cost Brackets Chart List
    const costDistributionList = Object.values(costBrackets).map((b) => ({
      bracket: b.bracket,
      count: b.count,
      percentage: total > 0 ? round1((b.count / total) * 100) : 0
    }));

    // Scheduled vs Actual Bar Samples
    const scheduledVsActualSamples = filteredShipments.slice(0, 8).map((s) => ({
      orderId: s.order_id || `#${s.shipment_id}`,
      scheduled: Number(s.expected_delivery_days) || 14,
      actual: Number(s.days_in_transit) || 0,
      diff: (Number(s.expected_delivery_days) || 14) - (Number(s.days_in_transit) || 0),
      product: s.product
    }));

    // Monthly trends from server data if available
    const monthlyTrends = serverData?.shipment_performance?.monthly_trends || [];

    return {
      kpis: {
        total_shipments: total,
        delivered_shipments: deliveredCount,
        delayed_shipments: delayedCount,
        cancelled_shipments: cancelledCount,
        completed_shipments: completedCount,
        on_time_delivery_rate: onTimeRate,
        average_delivery_time: avgDeliveryTime,
        average_scheduled_days: avgScheduledDays,
        scheduled_vs_actual_difference: scheduledVsActualDiff,
        total_merchandise_value: round2(totalMerchandiseValue),
        total_estimated_freight: round2(totalFreightExpense),
        average_cost_per_day: completedCount > 0 ? round2(totalFreightExpense / totalTransitDays) : 0,
        distinct_origins_count: originsSet.size,
        distinct_destinations_count: destinationsSet.size
      },
      statusDistribution,
      riskDistribution,
      suppliersList,
      shippingMethodsList,
      costDistributionList,
      scheduledVsActualSamples,
      monthlyTrends
    };
  }, [filteredShipments, serverData]);

  // Supplier Table Sorting & Pagination
  const sortedSuppliers = useMemo(() => {
    return [...analytics.suppliersList].sort((a, b) => {
      let valA = a[supplierSortField];
      let valB = b[supplierSortField];

      if (valA == null) return 1;
      if (valB == null) return -1;

      if (typeof valA === 'string') {
        const cmp = valA.localeCompare(String(valB));
        return supplierSortDirection === 'asc' ? cmp : -cmp;
      }
      return supplierSortDirection === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [analytics.suppliersList, supplierSortField, supplierSortDirection]);

  const totalSupplierPages = Math.max(1, Math.ceil(sortedSuppliers.length / supplierPageSize));
  const paginatedSuppliers = useMemo(() => {
    const start = (supplierPage - 1) * supplierPageSize;
    return sortedSuppliers.slice(start, start + supplierPageSize);
  }, [sortedSuppliers, supplierPage]);

  // Filtered Shipments Ledger Table Pagination
  const totalLedgerPages = Math.max(1, Math.ceil(filteredShipments.length / ledgerPageSize));
  const paginatedLedger = useMemo(() => {
    const start = (ledgerPage - 1) * ledgerPageSize;
    return filteredShipments.slice(start, start + ledgerPageSize);
  }, [filteredShipments, ledgerPage, ledgerPageSize]);

  const handleSupplierSort = (field) => {
    if (supplierSortField === field) {
      setSupplierSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSupplierSortField(field);
      setSupplierSortDirection('desc');
    }
    setSupplierPage(1);
  };

  const resetAllFilters = () => {
    setDateStart('');
    setDateEnd('');
    setSupplierFilter('all');
    setStatusFilter('all');
    setShippingModeFilter('all');
    setSearchShipment('');
    setSupplierPage(1);
    setLedgerPage(1);
  };

  const handleManualRefresh = () => {
    fetchAdvancedAnalytics();
    if (onRefresh) onRefresh();
  };

  const isLoading = loading || parentLoading;
  const hasShipments = filteredShipments.length > 0;
  const kpis = analytics.kpis;

  return (
    <div className="glass-panel decisions-section" id="advanced-analytics-module">
      {/* 1. Module Header Bar */}
      <div className="decisions-header">
        <div className="decisions-header-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <PieChartIcon size={24} className="text-cyan" />
            <h3 style={{ margin: 0 }}>Day 3: Advanced Shipment &amp; Supplier Analytics</h3>
          </div>
          <p className="decisions-subtitle">
            Comprehensive shipment lifecycle intelligence, supplier reliability performance matrices, transit schedules, and logistics cost analysis.
          </p>
        </div>

        <div className="decisions-header-actions">
          {dataSource === 'backend' ? (
            <span
              className="source-indicator source-backend"
              title="Connected to live FastAPI backend analytics endpoints (GET /analytics/advanced-dashboard)"
            >
              <Radio size={11} className="pulse" />
              <span>FastAPI Live Analytics</span>
            </span>
          ) : (
            <span
              className="source-indicator source-fallback"
              title="Operating in client mode with browser data calculation"
            >
              <Database size={11} />
              <span>Local Analytics Mode</span>
            </span>
          )}

          <span className="badge badge-tag" title="Total Shipments matching filters">
            {kpis.total_shipments} {kpis.total_shipments === 1 ? 'Shipment' : 'Shipments'}
          </span>

          <span className="badge badge-risk-low" title="Delivered Shipments">
            <PackageCheck size={12} />
            {kpis.delivered_shipments} Delivered ({kpis.on_time_delivery_rate}%)
          </span>

          {kpis.delayed_shipments > 0 && (
            <span className="badge badge-risk-high" title="Delayed Shipments">
              <Clock size={12} />
              {kpis.delayed_shipments} Delayed
            </span>
          )}

          <button
            id="btn-refresh-advanced"
            type="button"
            className="btn btn-xs btn-outline-cyan"
            onClick={handleManualRefresh}
            disabled={isLoading}
            title="Reload analytics directly from database"
          >
            <RefreshCw size={12} className={isLoading ? 'spin' : ''} />
            <span>{isLoading ? 'Refreshing...' : 'Sync Backend'}</span>
          </button>
        </div>
      </div>

      {/* Loading Bar */}
      {isLoading && (
        <div className="table-loading-bar-track mb-4" aria-hidden="true" title="Syncing advanced analytics...">
          <div className="table-loading-bar-fill" />
        </div>
      )}

      {/* Error Alert */}
      {(apiError || parentError) && (
        <div className="recommendation-error-banner mb-4" role="alert">
          <AlertCircle size={15} className="text-rose" />
          <span style={{ flex: 1 }}>{apiError || parentError}</span>
          <button
            type="button"
            className="btn btn-xs btn-outline-cyan"
            onClick={handleManualRefresh}
            disabled={isLoading}
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. Interactive Filters Toolbar */}
      <div className="glass-panel p-4 mb-5" style={{ borderRadius: 'var(--radius-md)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={15} className="text-cyan" />
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Interactive Analytics Filters
            </span>
          </div>
          <button
            type="button"
            className="btn btn-xs btn-secondary"
            onClick={resetAllFilters}
            title="Reset all filter selections"
          >
            Reset Filters
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
          {/* Search Box */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Shipment / Order Search</label>
            <div className="search-input-wrapper">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                className="form-input search-input"
                style={{ padding: '0.35rem 0.65rem 0.35rem 1.8rem', fontSize: '0.76rem' }}
                placeholder="ID, Product, City, Route..."
                value={searchShipment}
                onChange={(e) => {
                  setSearchShipment(e.target.value);
                  setLedgerPage(1);
                }}
              />
            </div>
          </div>

          {/* Supplier Dropdown */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Supplier</label>
            <select
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setLedgerPage(1);
              }}
            >
              <option value="all">All Suppliers ({distinctSuppliers.length})</option>
              {distinctSuppliers.map((supp) => (
                <option key={supp} value={supp}>{supp}</option>
              ))}
            </select>
          </div>

          {/* Shipment Status Dropdown */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Delivery Status</label>
            <select
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setLedgerPage(1);
              }}
            >
              <option value="all">All Statuses ({distinctStatuses.length})</option>
              {distinctStatuses.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          {/* Shipping Method Dropdown */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Shipping Method</label>
            <select
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={shippingModeFilter}
              onChange={(e) => {
                setShippingModeFilter(e.target.value);
                setLedgerPage(1);
              }}
            >
              <option value="all">All Methods ({distinctShippingModes.length})</option>
              {distinctShippingModes.map((mode) => (
                <option key={mode} value={mode}>{mode}</option>
              ))}
            </select>
          </div>

          {/* Date Range Start */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Decision From Date</label>
            <input
              type="date"
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={dateStart}
              onChange={(e) => {
                setDateStart(e.target.value);
                setLedgerPage(1);
              }}
            />
          </div>

          {/* Date Range End */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Decision To Date</label>
            <input
              type="date"
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={dateEnd}
              onChange={(e) => {
                setDateEnd(e.target.value);
                setLedgerPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* 3. Section 1: 7 Shipment Performance KPI Cards */}
      <div className="kpi-grid mb-6">
        {/* KPI 1: Total Shipments */}
        <div className="glass-panel kpi-card kpi-card-cyan highlight-cyan">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper cyan">
              <Boxes size={20} />
            </div>
            <span className="kpi-pill cyan">Volume</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Shipments</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-cyan">{kpis.total_shipments}</span>
              <span className="kpi-unit">orders</span>
            </div>
            <span className="kpi-subtext">Active shipment tracking</span>
          </div>
        </div>

        {/* KPI 2: Delivered Shipments */}
        <div className="glass-panel kpi-card kpi-card-green highlight-green">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper green">
              <PackageCheck size={20} />
            </div>
            <span className="kpi-pill green">Delivered</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Delivered Shipments</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-green">{kpis.delivered_shipments}</span>
              <span className="kpi-unit">of {kpis.completed_shipments}</span>
            </div>
            <span className="kpi-subtext">Advance or on-time delivery</span>
          </div>
        </div>

        {/* KPI 3: Delayed Shipments */}
        <div className="glass-panel kpi-card kpi-card-rose highlight-rose">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper rose">
              <Clock size={20} />
            </div>
            <span className="kpi-pill rose">Late</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Delayed Shipments</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-rose">{kpis.delayed_shipments}</span>
              <span className="kpi-unit">delayed</span>
            </div>
            <span className="kpi-subtext">Exceeded scheduled days</span>
          </div>
        </div>

        {/* KPI 4: Cancelled Shipments */}
        <div className="glass-panel kpi-card kpi-card-amber highlight-amber">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper amber">
              <PackageX size={20} />
            </div>
            <span className="kpi-pill amber">Canceled</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Cancelled Shipments</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-amber">{kpis.cancelled_shipments}</span>
              <span className="kpi-unit">canceled</span>
            </div>
            <span className="kpi-subtext">Excluded from delivery duration</span>
          </div>
        </div>

        {/* KPI 5: On-Time Delivery Rate */}
        <div className="glass-panel kpi-card kpi-card-purple highlight-purple">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper purple">
              <ShieldCheck size={20} />
            </div>
            <span className="kpi-pill purple">Fulfillment</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">On-Time Delivery Rate</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-purple">{kpis.on_time_delivery_rate}%</span>
            </div>
            <span className="kpi-subtext">Delivered / Completed orders</span>
          </div>
        </div>

        {/* KPI 6: Average Delivery Time */}
        <div className="glass-panel kpi-card kpi-card-cyan highlight-cyan">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper cyan">
              <Clock size={20} />
            </div>
            <span className="kpi-pill cyan">Transit</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Average Delivery Time</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-cyan">{kpis.average_delivery_time}</span>
              <span className="kpi-unit">days</span>
            </div>
            <span className="kpi-subtext">Across completed deliveries</span>
          </div>
        </div>

        {/* KPI 7: Scheduled vs Actual Days Variance */}
        <div className={`glass-panel kpi-card ${kpis.scheduled_vs_actual_difference >= 0 ? 'kpi-card-green highlight-green' : 'kpi-card-rose highlight-rose'}`}>
          <div className="kpi-card-header">
            <div className={`kpi-icon-wrapper ${kpis.scheduled_vs_actual_difference >= 0 ? 'green' : 'rose'}`}>
              <TrendingUp size={20} />
            </div>
            <span className={`kpi-pill ${kpis.scheduled_vs_actual_difference >= 0 ? 'green' : 'rose'}`}>
              Schedule Variance
            </span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Sched. vs Actual Days</span>
            <div className="kpi-value-row">
              <span className={`kpi-value ${kpis.scheduled_vs_actual_difference >= 0 ? 'text-green' : 'text-rose'}`}>
                {kpis.scheduled_vs_actual_difference >= 0 ? '+' : ''}{kpis.scheduled_vs_actual_difference}d
              </span>
              <span className="kpi-unit">{kpis.scheduled_vs_actual_difference >= 0 ? 'early' : 'behind'}</span>
            </div>
            <span className="kpi-subtext">
              Avg Sched: {kpis.average_scheduled_days}d vs Actual: {kpis.average_delivery_time}d
            </span>
          </div>
        </div>

        {/* KPI 8: Logistics Spend */}
        <div className="glass-panel kpi-card kpi-card-green highlight-green">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper green">
              <DollarSign size={20} />
            </div>
            <span className="kpi-pill green">Logistics Value</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Merchandise Value</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-green">
                ${kpis.total_merchandise_value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </span>
            </div>
            <span className="kpi-subtext">
              Est. Freight: ${kpis.total_estimated_freight.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Section 1 Charts: Shipment Status, Delay Risk, Scheduled vs Actual, Monthly Trends */}
      <div className="roi-charts-grid">
        {/* Chart 1: Shipment Status Distribution (Pie / Donut) */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <PieChartIcon size={16} className="text-cyan" />
                <span>Shipment Status Distribution</span>
              </div>
              <span className="roi-chart-subtitle">
                Advance shipping, on-time, late delivery, and cancellations
              </span>
            </div>
          </div>

          {analytics.statusDistribution.length > 0 ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.statusDistribution}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {analytics.statusDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: item.color }}>{item.name}</p>
                            <p>Count: {item.count} shipments</p>
                            <p>Share: {item.percentage}%</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.74rem', paddingTop: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-records-state py-8">
              <span className="text-muted text-sm">No status distribution data available.</span>
            </div>
          )}
        </div>

        {/* Chart 2: Delay Risk Distribution (Bar Chart) */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <AlertTriangle size={16} className="text-amber" />
                <span>Delay Risk Distribution</span>
              </div>
              <span className="roi-chart-subtitle">
                Proportion of shipments evaluated at Low, Medium, and High delay risk
              </span>
            </div>
          </div>

          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.riskDistribution} margin={{ top: 15, right: 15, left: -10, bottom: 15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload;
                      return (
                        <div className="recharts-custom-tooltip">
                          <p style={{ fontWeight: 700, color: item.color }}>{item.name}</p>
                          <p>Shipments: {item.count}</p>
                          <p>Risk Share: {item.percentage}%</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="count" name="Shipments" radius={[4, 4, 0, 0]}>
                  {analytics.riskDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Scheduled vs Actual Delivery Days */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <Clock size={16} className="text-green" />
                <span>Scheduled vs Actual Delivery Days</span>
              </div>
              <span className="roi-chart-subtitle">
                Expected target delivery days vs real elapsed days in transit
              </span>
            </div>
          </div>

          {analytics.scheduledVsActualSamples.length > 0 ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.scheduledVsActualSamples} margin={{ top: 15, right: 15, left: -10, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="orderId" stroke="#94a3b8" fontSize={10} tickLine={false} angle={-20} textAnchor="end" />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `${v}d`} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: '#38bdf8' }}>{item.orderId}</p>
                            <p style={{ color: 'var(--text-muted)' }}>{item.product}</p>
                            <p style={{ color: '#06b6d4' }}>Scheduled: {item.scheduled} days</p>
                            <p style={{ color: '#10b981' }}>Actual: {item.actual} days</p>
                            <p style={{ color: item.diff >= 0 ? '#34d399' : '#f43f5e' }}>
                              Variance: {item.diff >= 0 ? `${item.diff}d early` : `${Math.abs(item.diff)}d delayed`}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.74rem', paddingTop: '8px' }} />
                  <Bar dataKey="scheduled" name="Scheduled Days" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actual" name="Actual Days" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-records-state py-8">
              <span className="text-muted text-sm">No scheduled vs actual records available.</span>
            </div>
          )}
        </div>

        {/* Chart 4: Monthly Shipment Volume & Trends */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <Calendar size={16} className="text-purple" />
                <span>Monthly Shipment Activity Trends</span>
              </div>
              <span className="roi-chart-subtitle">
                Volume and intervention throughput over recorded months
              </span>
            </div>
          </div>

          {analytics.monthlyTrends.length > 0 ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.monthlyTrends} margin={{ top: 15, right: 15, left: -10, bottom: 20 }}>
                  <defs>
                    <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: '#a78bfa' }}>Month: {item.month}</p>
                            <p style={{ color: '#c4b5fd' }}>Interventions Logged: {item.decisions_count}</p>
                            <p style={{ color: '#06b6d4' }}>Total Activity Volume: {item.volume}</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.74rem', paddingTop: '8px' }} />
                  <Area type="monotone" dataKey="volume" name="Activity Volume" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorVolume)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-records-state py-8">
              <span className="text-muted text-sm">Monthly trend dates recorded when mitigations are authorized.</span>
            </div>
          )}
        </div>
      </div>

      {/* 5. Section 2: Supplier Performance Analytics */}
      <div className="mb-6">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Truck size={18} className="text-cyan" />
              <span>Supplier Performance Analytics &amp; Delivery Reliability</span>
            </h4>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Accurate supplier evaluation based on actual delivered and delayed shipments in SQLite.
            </span>
          </div>

          <div style={{ fontSize: '0.75rem', color: '#f59e0b', background: 'rgba(245, 158, 11, 0.1)', padding: '0.3rem 0.6rem', borderRadius: '4px', border: '1px solid rgba(245, 158, 11, 0.25)' }}>
            Notice: Suppliers with &lt; 3 shipments carry a 'Low Sample Size' tag to avoid misleading rankings.
          </div>
        </div>

        {/* Supplier Charts Grid */}
        <div className="roi-charts-grid mb-4">
          {/* Supplier On-Time Performance Comparison Chart */}
          <div className="roi-chart-card">
            <div className="roi-chart-header">
              <div>
                <div className="roi-chart-title">
                  <ShieldCheck size={16} className="text-green" />
                  <span>Supplier Delivery Reliability (% On-Time)</span>
                </div>
                <span className="roi-chart-subtitle">
                  Proportion of shipments delivered on-time per supplier
                </span>
              </div>
            </div>

            {analytics.suppliersList.length > 0 ? (
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.suppliersList.slice(0, 7)} margin={{ top: 15, right: 15, left: -10, bottom: 35 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="supplier" stroke="#94a3b8" fontSize={9} tickLine={false} interval={0} angle={-25} textAnchor="end" />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload;
                          return (
                            <div className="recharts-custom-tooltip">
                              <p style={{ fontWeight: 700, color: '#38bdf8' }}>{item.supplier}</p>
                              <p style={{ color: '#10b981' }}>On-Time Rate: {item.on_time_rate}%</p>
                              <p>Shipments: {item.total_shipments} ({item.delivered_shipments} delivered, {item.delayed_shipments} late)</p>
                              <p style={{ color: item.is_low_sample_size ? '#f59e0b' : '#34d399' }}>
                                Rating: {item.reliability_rating}
                              </p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="on_time_rate" name="On-Time Rate (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="empty-records-state py-8">
                <span className="text-muted text-sm">No supplier performance data available.</span>
              </div>
            )}
          </div>

          {/* Supplier Average Cost Comparison Chart */}
          <div className="roi-chart-card">
            <div className="roi-chart-header">
              <div>
                <div className="roi-chart-title">
                  <DollarSign size={16} className="text-purple" />
                  <span>Supplier Cost Comparison</span>
                </div>
                <span className="roi-chart-subtitle">
                  Average shipping freight and merchandise value per supplier
                </span>
              </div>
            </div>

            {analytics.suppliersList.length > 0 ? (
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.suppliersList.slice(0, 7)} margin={{ top: 15, right: 15, left: -10, bottom: 35 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="supplier" stroke="#94a3b8" fontSize={9} tickLine={false} interval={0} angle={-25} textAnchor="end" />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `$${v}`} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload;
                          return (
                            <div className="recharts-custom-tooltip">
                              <p style={{ fontWeight: 700, color: '#a78bfa' }}>{item.supplier}</p>
                              <p style={{ color: '#06b6d4' }}>Avg Freight: ${item.average_shipping_cost}</p>
                              <p style={{ color: '#c4b5fd' }}>Avg Order Value: ${item.average_order_value}</p>
                              <p>Avg Transit: {item.average_delivery_duration} days</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '0.74rem', paddingTop: '8px' }} />
                    <Bar dataKey="average_shipping_cost" name="Avg Freight ($)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="average_order_value" name="Avg Order Value ($)" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="empty-records-state py-8">
                <span className="text-muted text-sm">No supplier cost records available.</span>
              </div>
            )}
          </div>
        </div>

        {/* Supplier-wise Shipment Table */}
        <div className="table-container mb-6">
          <table className="shipment-table">
            <thead>
              <tr>
                <th className="table-sort-header" onClick={() => handleSupplierSort('supplier')}>
                  Supplier Name
                  <span className="sort-icon-indicator">{supplierSortField === 'supplier' ? (supplierSortDirection === 'asc' ? '▲' : '▼') : ''}</span>
                </th>
                <th className="table-sort-header" onClick={() => handleSupplierSort('total_shipments')}>
                  Total Orders
                  <span className="sort-icon-indicator">{supplierSortField === 'total_shipments' ? (supplierSortDirection === 'asc' ? '▲' : '▼') : ''}</span>
                </th>
                <th>Delivered</th>
                <th>Delayed</th>
                <th>Cancelled</th>
                <th className="table-sort-header" onClick={() => handleSupplierSort('on_time_rate')}>
                  On-Time Rate
                  <span className="sort-icon-indicator">{supplierSortField === 'on_time_rate' ? (supplierSortDirection === 'asc' ? '▲' : '▼') : ''}</span>
                </th>
                <th className="table-sort-header" onClick={() => handleSupplierSort('average_delivery_duration')}>
                  Avg Transit
                  <span className="sort-icon-indicator">{supplierSortField === 'average_delivery_duration' ? (supplierSortDirection === 'asc' ? '▲' : '▼') : ''}</span>
                </th>
                <th className="table-sort-header" onClick={() => handleSupplierSort('average_shipping_cost')}>
                  Avg Freight
                  <span className="sort-icon-indicator">{supplierSortField === 'average_shipping_cost' ? (supplierSortDirection === 'asc' ? '▲' : '▼') : ''}</span>
                </th>
                <th>Reliability Rating</th>
              </tr>
            </thead>
            <tbody>
              {paginatedSuppliers.length > 0 ? (
                paginatedSuppliers.map((supp) => (
                  <tr key={supp.supplier}>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.82rem' }}>
                        {supp.supplier}
                      </span>
                    </td>
                    <td>
                      <span className="font-mono text-cyan" style={{ fontWeight: 700 }}>
                        {supp.total_shipments}
                      </span>
                    </td>
                    <td>
                      <span className="text-green font-bold">{supp.delivered_shipments}</span>
                    </td>
                    <td>
                      <span className={supp.delayed_shipments > 0 ? 'text-rose font-bold' : 'text-muted'}>
                        {supp.delayed_shipments}
                      </span>
                    </td>
                    <td>
                      <span className={supp.cancelled_shipments > 0 ? 'text-amber' : 'text-muted'}>
                        {supp.cancelled_shipments}
                      </span>
                    </td>
                    <td>
                      <span className="font-bold text-cyan">{supp.on_time_rate}%</span>
                    </td>
                    <td>{supp.average_delivery_duration} days</td>
                    <td>${supp.average_shipping_cost.toFixed(2)}</td>
                    <td>
                      {supp.is_low_sample_size ? (
                        <span className="badge badge-risk-medium" title="Sample size < 3 shipments; avoid ranking">
                          Low Sample Size
                        </span>
                      ) : supp.on_time_rate >= 80 ? (
                        <span className="badge badge-risk-low">High Reliability</span>
                      ) : supp.on_time_rate >= 60 ? (
                        <span className="badge badge-tag">Moderate Reliability</span>
                      ) : (
                        <span className="badge badge-risk-high">Attention Required</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '2rem' }}>
                    <span className="text-muted">No suppliers match the selected filter.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Supplier Table Pagination */}
          {sortedSuppliers.length > 0 && (
            <div className="table-pagination-bar">
              <div>
                <span>
                  Showing {Math.min((supplierPage - 1) * supplierPageSize + 1, sortedSuppliers.length)} to{' '}
                  {Math.min(supplierPage * supplierPageSize, sortedSuppliers.length)} of {sortedSuppliers.length} suppliers
                </span>
              </div>

              <div className="pagination-controls">
                <button
                  type="button"
                  className="btn-page"
                  disabled={supplierPage <= 1}
                  onClick={() => setSupplierPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={13} />
                </button>

                {Array.from({ length: totalSupplierPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`btn-page ${p === supplierPage ? 'active' : ''}`}
                    onClick={() => setSupplierPage(p)}
                  >
                    {p}
                  </button>
                ))}

                <button
                  type="button"
                  className="btn-page"
                  disabled={supplierPage >= totalSupplierPages}
                  onClick={() => setSupplierPage((p) => Math.min(totalSupplierPages, p + 1))}
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6. Section 3: Cost and Logistics Analytics */}
      <div className="mb-6">
        <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '1rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <DollarSign size={18} className="text-purple" />
          <span>Cost &amp; Logistics Analytics: Methods, Brackets &amp; Network Efficiency</span>
        </h4>

        {/* Shipping Methods Comparison Cards */}
        <div className="outcome-stats-grid mb-4">
          {analytics.shippingMethodsList.map((mode) => (
            <div key={mode.shipping_mode} className="outcome-stat-box">
              <span className="outcome-stat-label">Mode: {mode.shipping_mode}</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span className="outcome-stat-value text-purple">
                  {mode.total_shipments} Orders
                </span>
                <span className="badge badge-tag" style={{ fontSize: '0.72rem' }}>
                  {mode.on_time_rate}% On-Time
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginTop: '0.35rem' }}>
                <span className="text-muted">Avg Transit Time:</span>
                <span className="text-cyan font-bold">{mode.average_transit_days}d (Sched: {mode.average_scheduled_days}d)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                <span className="text-muted">Avg Freight Cost:</span>
                <span className="text-green font-bold">${mode.average_shipping_cost.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Cost Distribution Chart and Logistics Summary */}
        <div className="roi-charts-grid">
          {/* Cost Distribution Bar Chart */}
          <div className="roi-chart-card">
            <div className="roi-chart-header">
              <div>
                <div className="roi-chart-title">
                  <BarChart3 size={16} className="text-cyan" />
                  <span>Shipment Order Value Distribution</span>
                </div>
                <span className="roi-chart-subtitle">
                  Order value brackets across tracked supply chain cargo
                </span>
              </div>
            </div>

            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.costDistributionList} margin={{ top: 15, right: 15, left: -10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="bracket" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: '#38bdf8' }}>Tier: {item.bracket}</p>
                            <p>Shipments: {item.count}</p>
                            <p>Share: {item.percentage}%</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="count" name="Shipments" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Logistics Performance Summary Card */}
          <div className="roi-chart-card" style={{ justifyContent: 'space-between' }}>
            <div>
              <div className="roi-chart-title mb-2">
                <MapPin size={16} className="text-green" />
                <span>Logistics Network Summary</span>
              </div>
              <span className="roi-chart-subtitle">
                Network scope, freight spend efficiency, and transit velocity
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', margin: '1rem 0' }}>
              <div className="outcome-stat-box">
                <span className="outcome-stat-label">Origin Hubs</span>
                <span className="outcome-stat-value text-cyan">{kpis.distinct_origins_count} Cities</span>
                <span className="outcome-stat-sub text-muted">Supply port facilities</span>
              </div>

              <div className="outcome-stat-box">
                <span className="outcome-stat-label">Destination Hubs</span>
                <span className="outcome-stat-value text-green">{kpis.distinct_destinations_count} Regions</span>
                <span className="outcome-stat-sub text-muted">Regional distribution centers</span>
              </div>

              <div className="outcome-stat-box">
                <span className="outcome-stat-label">Cost / Transit Day</span>
                <span className="outcome-stat-value text-purple">${kpis.average_cost_per_day}</span>
                <span className="outcome-stat-sub text-muted">Freight cost per day</span>
              </div>

              <div className="outcome-stat-box">
                <span className="outcome-stat-label">Transit Efficiency</span>
                <span className="outcome-stat-value text-cyan">{kpis.on_time_delivery_rate}%</span>
                <span className="outcome-stat-sub text-muted">On-time fulfillment rate</span>
              </div>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.25)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              All metrics update dynamically when interactive filters (Supplier, Status, Shipping Mode, or Dates) are applied above.
            </div>
          </div>
        </div>
      </div>

      {/* 7. Section 4: Filtered Shipments Ledger Table */}
      <div className="mb-4">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
          <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Layers size={16} className="text-cyan" />
            <span>Filtered Shipments Ledger ({filteredShipments.length} Records)</span>
          </h4>
        </div>

        <div className="table-container">
          <table className="shipment-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Product Name</th>
                <th>Supplier</th>
                <th>Shipping Mode</th>
                <th>Status</th>
                <th>Delay Risk</th>
                <th>Scheduled</th>
                <th>Actual</th>
                <th>Variance</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedLedger.length > 0 ? (
                paginatedLedger.map((s) => {
                  const sched = Number(s.expected_delivery_days) || 14;
                  const act = Number(s.days_in_transit) || 0;
                  const diff = sched - act;
                  return (
                    <tr key={s.shipment_id}>
                      <td>
                        <span className="font-mono text-cyan" style={{ fontWeight: 700 }}>
                          {s.order_id || `#${s.shipment_id}`}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.8rem' }}>
                          {s.product}
                        </span>
                      </td>
                      <td>
                        <span className="text-muted" style={{ fontSize: '0.76rem' }}>
                          {s.supplier}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-tag" style={{ fontSize: '0.7rem' }}>
                          {s.shipping_mode}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${s.delivery_status === 'Shipping canceled' ? 'badge-risk-medium' : s.delivery_status === 'Late delivery' ? 'badge-risk-high' : 'badge-risk-low'}`} style={{ fontSize: '0.7rem' }}>
                          {s.delivery_status}
                        </span>
                      </td>
                      <td>
                        <span className={`badge badge-risk-${(s.delay_risk || 'low').toLowerCase()}`} style={{ fontSize: '0.7rem' }}>
                          {s.delay_risk || 'Low'}
                        </span>
                      </td>
                      <td>{sched}d</td>
                      <td>{act}d</td>
                      <td>
                        <span className={diff >= 0 ? 'text-green font-bold' : 'text-rose font-bold'}>
                          {diff > 0 ? `+${diff}d early` : diff === 0 ? 'On time' : `${Math.abs(diff)}d late`}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-xs btn-outline-cyan"
                          onClick={() => {
                            setSelectedShipmentDetail(s);
                            setIsDetailModalOpen(true);
                          }}
                          title="View complete shipment logistics details"
                        >
                          <Eye size={12} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', padding: '2rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="text-muted">
                        {hasShipments ? 'No shipments match the selected filters.' : 'No shipments found.'}
                      </span>
                      {onNavigateToDashboard && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={onNavigateToDashboard}
                        >
                          Return to Main Dashboard
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Ledger Table Pagination */}
          {filteredShipments.length > 0 && (
            <div className="table-pagination-bar">
              <div>
                <span>
                  Showing {Math.min((ledgerPage - 1) * ledgerPageSize + 1, filteredShipments.length)} to{' '}
                  {Math.min(ledgerPage * ledgerPageSize, filteredShipments.length)} of {filteredShipments.length} entries
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span className="text-muted">Rows per page:</span>
                  <select
                    className="form-input"
                    style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', width: 'auto' }}
                    value={ledgerPageSize}
                    onChange={(e) => {
                      setLedgerPageSize(Number(e.target.value));
                      setLedgerPage(1);
                    }}
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </div>

                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn-page"
                    disabled={ledgerPage <= 1}
                    onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={13} />
                  </button>

                  {Array.from({ length: totalLedgerPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`btn-page ${p === ledgerPage ? 'active' : ''}`}
                      onClick={() => setLedgerPage(p)}
                    >
                      {p}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="btn-page"
                    disabled={ledgerPage >= totalLedgerPages}
                    onClick={() => setLedgerPage((p) => Math.min(totalLedgerPages, p + 1))}
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 8. Shipment Details Modal */}
      {isDetailModalOpen && selectedShipmentDetail && (
        <div className="modal-overlay" onClick={() => setIsDetailModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '600px', width: '92%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Eye size={18} className="text-cyan" />
                <h4 style={{ margin: 0 }}>
                  Shipment Analytics Detail: {selectedShipmentDetail.order_id || `#${selectedShipmentDetail.shipment_id}`}
                </h4>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                onClick={() => setIsDetailModalOpen(false)}
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
              <div className="glass-panel p-3 mb-3" style={{ background: 'rgba(0,0,0,0.25)' }}>
                <h5 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                  {selectedShipmentDetail.product}
                </h5>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Category: {selectedShipmentDetail.category} • Supplier: {selectedShipmentDetail.supplier}
                </span>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem', marginTop: '0.75rem', fontSize: '0.76rem' }}>
                  <div>
                    <span className="text-muted">Origin:</span>
                    <p style={{ margin: '0.1rem 0', color: 'var(--text-main)' }}>{selectedShipmentDetail.origin}</p>
                  </div>
                  <div>
                    <span className="text-muted">Destination:</span>
                    <p style={{ margin: '0.1rem 0', color: 'var(--text-main)' }}>{selectedShipmentDetail.destination}</p>
                  </div>
                  <div>
                    <span className="text-muted">Shipping Mode:</span>
                    <p style={{ margin: '0.1rem 0', color: 'var(--text-main)' }}>{selectedShipmentDetail.shipping_mode}</p>
                  </div>
                </div>
              </div>

              <div className="outcome-stats-grid mb-3">
                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Delivery Status</span>
                  <span className="outcome-stat-value text-cyan">{selectedShipmentDetail.delivery_status}</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Delay Risk</span>
                  <span className={`outcome-stat-value text-${(selectedShipmentDetail.delay_risk || 'low').toLowerCase()}`}>
                    {selectedShipmentDetail.delay_risk || 'Low'}
                  </span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Scheduled Days</span>
                  <span className="outcome-stat-value text-cyan">{selectedShipmentDetail.expected_delivery_days} days</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Days in Transit</span>
                  <span className="outcome-stat-value text-green">{selectedShipmentDetail.days_in_transit} days</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Merchandise Sales</span>
                  <span className="outcome-stat-value text-purple">${Number(selectedShipmentDetail.sales || 0).toFixed(2)}</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Profit per Order</span>
                  <span className="outcome-stat-value text-green">${Number(selectedShipmentDetail.profit || 0).toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setIsDetailModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function round2(num) {
  if (num == null || isNaN(num)) return 0;
  return Math.round(Number(num) * 100) / 100;
}

function round1(num) {
  if (num == null || isNaN(num)) return 0;
  return Math.round(Number(num) * 10) / 10;
}
