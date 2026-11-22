import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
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
  Truck,
  Plane,
  FileText,
  Radio,
  Database
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  AreaChart,
  Area
} from 'recharts';
import { apiService } from '../services/api';

export default function DecisionROI({
  decisions = [],
  outcomes = [],
  shipments = [],
  loading: parentLoading = false,
  error: parentError = null,
  dataSource = 'backend',
  onRefresh,
  onNavigateToDashboard
}) {
  const [serverData, setServerData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  // Filters State
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [searchShipment, setSearchShipment] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [shippingModeFilter, setShippingModeFilter] = useState('all');

  // Sorting State
  const [sortField, setSortField] = useState('decision_id');
  const [sortDirection, setSortDirection] = useState('desc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Detail Modal State
  const [selectedDetailItem, setSelectedDetailItem] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Fetch live analytics from backend GET /analytics/decision-roi
  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await apiService.getDecisionROIAnalytics();
      if (res && res.success && res.data) {
        setServerData(res.data);
      } else if (res && !res.success && res.error) {
        setApiError(res.error);
      }
    } catch (err) {
      setApiError(err.message || 'Failed to fetch Decision ROI analytics from backend');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    apiService.getDecisionROIAnalytics().then((res) => {
      if (!isMounted) return;
      if (res && res.success && res.data) {
        setServerData(res.data);
      } else if (res && !res.success && res.error) {
        setApiError(res.error);
      }
    }).catch((err) => {
      if (isMounted) {
        setApiError(err.message || 'Failed to fetch Decision ROI analytics from backend');
      }
    });

    return () => {
      isMounted = false;
    };
  }, [decisions, outcomes]);

  // Fallback calculation directly from props (guarantees seamless functionality offline or while syncing)
  const clientAnalytics = useMemo(() => {
    const outcomesMap = {};
    outcomes.forEach((o) => {
      outcomesMap[o.decision_id] = o;
    });

    const shipmentsMap = {};
    shipments.forEach((s) => {
      shipmentsMap[s.shipment_id] = s;
    });

    const decisionsDetail = decisions.map((dec) => {
      const shipment = shipmentsMap[dec.shipment_id];
      const outcome = outcomesMap[dec.decision_id];
      const hasOutcome = Boolean(outcome);

      const expectedCost = Number(dec.estimated_cost) || 0;
      const actualCost = hasOutcome ? Number(outcome.actual_cost) || 0 : null;
      // Formula: Cost Difference = Expected Cost - Actual Cost
      // Positive difference means actual cost was lower than expected.
      const costDiff = hasOutcome ? round2(expectedCost - actualCost) : null;
      const verifiedSavings = (hasOutcome && actualCost < expectedCost)
        ? round2(expectedCost - actualCost)
        : 0;
      const additionalCost = (hasOutcome && actualCost > expectedCost)
        ? round2(actualCost - expectedCost)
        : 0;

      const expectedDays = Number(shipment?.expected_delivery_days) || 14;
      const actualDays = hasOutcome ? Number(outcome.actual_delivery_days) || 0 : null;
      // Delivery Time Difference = Expected Days - Actual Days
      // Positive difference means delivered early.
      const deliveryDiff = hasOutcome ? (expectedDays - actualDays) : null;
      const isOnTime = hasOutcome ? (actualDays <= expectedDays) : null;
      const isUnderBudget = hasOutcome ? (actualCost <= expectedCost) : null;

      let evalStatus = 'Pending';
      if (hasOutcome) {
        if (isOnTime || isUnderBudget) {
          evalStatus = 'Successful';
        } else {
          evalStatus = 'Unsuccessful';
        }
      }

      const recMonth = dec.recorded_at && dec.recorded_at.length >= 7
        ? dec.recorded_at.slice(0, 7)
        : 'Recent';

      const shippingMode = shipment?.shipping_mode || 'Standard Class';

      let actionName = dec.selected_option;
      if (dec.selected_option === 'air_freight') actionName = 'Expedited Air Freight';
      else if (dec.selected_option === 'secondary_supplier') actionName = 'Secondary Regional Supplier';
      else if (dec.selected_option === 'delay_launch') actionName = 'Adjust Milestone / Client SLA';

      return {
        decision_id: dec.decision_id,
        shipment_id: dec.shipment_id,
        order_id: shipment?.order_id || `ORD-${dec.shipment_id}`,
        product: shipment?.product || `Shipment #${dec.shipment_id}`,
        category: shipment?.category || 'General Cargo',
        shipping_mode: shippingMode,
        customer_segment: shipment?.customer_segment || 'Standard',
        origin: shipment?.origin || 'Origin Unknown',
        destination: shipment?.destination || 'Destination Unknown',
        selected_action: dec.selected_option,
        action_name: actionName,
        recorded_at: dec.recorded_at,
        recorded_month: recMonth,
        expected_cost: expectedCost,
        has_outcome: hasOutcome,
        outcome_id: outcome?.outcome_id || null,
        actual_cost: actualCost,
        cost_difference: costDiff,
        verified_savings: verifiedSavings,
        additional_cost: additionalCost,
        expected_delivery_days: expectedDays,
        actual_delivery_days: actualDays,
        delivery_time_difference: deliveryDiff,
        is_on_time: isOnTime,
        is_under_budget: isUnderBudget,
        evaluation_status: evalStatus,
        notes: outcome?.notes || ''
      };
    });

    const totalDecisions = decisionsDetail.length;
    const evaluatedDecisions = decisionsDetail.filter((d) => d.has_outcome).length;
    const pendingEvaluations = totalDecisions - evaluatedDecisions;
    const successfulDecisions = decisionsDetail.filter((d) => d.evaluation_status === 'Successful').length;
    const unsuccessfulDecisions = decisionsDetail.filter((d) => d.evaluation_status === 'Unsuccessful').length;
    const decisionSuccessRate = evaluatedDecisions > 0
      ? round1((successfulDecisions / evaluatedDecisions) * 100)
      : 0.0;

    const evaluatedItems = decisionsDetail.filter((d) => d.has_outcome);
    const totalVerifiedSavings = round2(evaluatedItems.reduce((acc, d) => acc + (d.verified_savings || 0), 0));
    const totalAdditionalCosts = round2(evaluatedItems.reduce((acc, d) => acc + (d.additional_cost || 0), 0));
    const netBenefit = round2(totalVerifiedSavings - totalAdditionalCosts);
    const investmentCost = round2(evaluatedItems.reduce((acc, d) => acc + d.expected_cost, 0));

    const isRoiCalculable = investmentCost > 0 && evaluatedDecisions > 0;
    const roiPercentage = isRoiCalculable ? round2((netBenefit / investmentCost) * 100) : null;

    const totalCostDiff = evaluatedItems.reduce((acc, d) => acc + (d.cost_difference || 0), 0);
    const averageCostDifference = evaluatedDecisions > 0 ? round2(totalCostDiff / evaluatedDecisions) : 0.0;

    const onTimeCount = evaluatedItems.filter((d) => d.is_on_time).length;
    const delayedCount = evaluatedItems.filter((d) => !d.is_on_time).length;
    const onTimeRate = evaluatedDecisions > 0 ? round1((onTimeCount / evaluatedDecisions) * 100) : 0.0;

    const totalDeliveryDiff = evaluatedItems.reduce((acc, d) => acc + (d.delivery_time_difference || 0), 0);
    const averageDeliveryDifference = evaluatedDecisions > 0 ? round1(totalDeliveryDiff / evaluatedDecisions) : 0.0;

    // Monthly Trends
    const monthlyMap = {};
    decisionsDetail.forEach((d) => {
      const m = d.recorded_month;
      if (!monthlyMap[m]) {
        monthlyMap[m] = {
          month: m,
          expected_cost: 0,
          actual_cost: 0,
          cost_difference: 0,
          verified_savings: 0,
          decisions_count: 0,
          evaluated_count: 0
        };
      }
      monthlyMap[m].decisions_count += 1;
      if (d.has_outcome) {
        monthlyMap[m].evaluated_count += 1;
        monthlyMap[m].expected_cost += d.expected_cost;
        monthlyMap[m].actual_cost += d.actual_cost;
        monthlyMap[m].cost_difference += d.cost_difference;
        monthlyMap[m].verified_savings += d.verified_savings;
      }
    });

    const monthlyTrends = Object.values(monthlyMap)
      .map((m) => ({
        ...m,
        expected_cost: round2(m.expected_cost),
        actual_cost: round2(m.actual_cost),
        cost_difference: round2(m.cost_difference),
        verified_savings: round2(m.verified_savings)
      }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // Performance by Action
    const actionKeys = ['air_freight', 'secondary_supplier', 'delay_launch'];
    const performanceByAction = actionKeys.map((key) => {
      const items = decisionsDetail.filter((d) => d.selected_action === key);
      const evalItems = items.filter((d) => d.has_outcome);
      const successItems = evalItems.filter((d) => d.evaluation_status === 'Successful');
      const unsuccessItems = evalItems.filter((d) => d.evaluation_status === 'Unsuccessful');
      const onTimeItems = evalItems.filter((d) => d.is_on_time);
      const totalExp = evalItems.reduce((sum, d) => sum + d.expected_cost, 0);
      const totalAct = evalItems.reduce((sum, d) => sum + d.actual_cost, 0);
      const totalSav = evalItems.reduce((sum, d) => sum + d.verified_savings, 0);

      let name = key;
      if (key === 'air_freight') name = 'Expedited Air Freight';
      else if (key === 'secondary_supplier') name = 'Secondary Regional Supplier';
      else if (key === 'delay_launch') name = 'Adjust Milestone / Client SLA';

      return {
        action_key: key,
        action_name: name,
        decisions_count: items.length,
        evaluated_count: evalItems.length,
        successful_count: successItems.length,
        unsuccessful_count: unsuccessItems.length,
        pending_count: items.length - evalItems.length,
        success_rate: evalItems.length > 0 ? round1((successItems.length / evalItems.length) * 100) : 0.0,
        total_expected_cost: round2(totalExp),
        total_actual_cost: round2(totalAct),
        cost_difference: round2(totalExp - totalAct),
        verified_savings: round2(totalSav),
        net_benefit: round2(totalSav - Math.max(0, totalAct - totalExp)),
        on_time_count: onTimeItems.length,
        delayed_count: evalItems.length - onTimeItems.length
      };
    });

    // Performance by Shipping Method
    const modes = Array.from(new Set(decisionsDetail.map((d) => d.shipping_mode)));
    const performanceByShippingMode = modes.map((mode) => {
      const items = decisionsDetail.filter((d) => d.shipping_mode === mode);
      const evalItems = items.filter((d) => d.has_outcome);
      const successItems = evalItems.filter((d) => d.evaluation_status === 'Successful');
      const unsuccessItems = evalItems.filter((d) => d.evaluation_status === 'Unsuccessful');
      const onTimeItems = evalItems.filter((d) => d.is_on_time);
      const totalExp = evalItems.reduce((sum, d) => sum + d.expected_cost, 0);
      const totalAct = evalItems.reduce((sum, d) => sum + d.actual_cost, 0);
      const totalSav = evalItems.reduce((sum, d) => sum + d.verified_savings, 0);

      return {
        shipping_mode: mode,
        decisions_count: items.length,
        evaluated_count: evalItems.length,
        successful_count: successItems.length,
        unsuccessful_count: unsuccessItems.length,
        pending_count: items.length - evalItems.length,
        success_rate: evalItems.length > 0 ? round1((successItems.length / evalItems.length) * 100) : 0.0,
        total_expected_cost: round2(totalExp),
        total_actual_cost: round2(totalAct),
        cost_difference: round2(totalExp - totalAct),
        verified_savings: round2(totalSav),
        net_benefit: round2(totalSav - Math.max(0, totalAct - totalExp)),
        on_time_count: onTimeItems.length,
        delayed_count: evalItems.length - onTimeItems.length
      };
    });

    return {
      kpis: {
        total_decisions: totalDecisions,
        evaluated_decisions: evaluatedDecisions,
        pending_evaluations: pendingEvaluations,
        successful_decisions: successfulDecisions,
        unsuccessful_decisions: unsuccessfulDecisions,
        decision_success_rate: decisionSuccessRate,
        total_verified_savings: totalVerifiedSavings,
        total_additional_costs: totalAdditionalCosts,
        net_benefit: netBenefit,
        investment_cost: investmentCost,
        roi_percentage: roiPercentage,
        is_roi_calculable: isRoiCalculable,
        average_cost_difference: averageCostDifference,
        on_time_delivery_count: onTimeCount,
        delayed_delivery_count: delayedCount,
        on_time_rate: onTimeRate,
        average_delivery_difference: averageDeliveryDifference
      },
      monthly_cost_trends: monthlyTrends,
      performance_by_action: performanceByAction,
      performance_by_shipping_mode: performanceByShippingMode,
      decisions: decisionsDetail
    };
  }, [decisions, outcomes, shipments]);

  // Use server data when available, otherwise client analytics
  const analytics = serverData || clientAnalytics;
  const kpis = analytics.kpis || clientAnalytics.kpis;
  const monthlyCostTrends = analytics.monthly_cost_trends || clientAnalytics.monthly_cost_trends;
  const performanceByAction = analytics.performance_by_action || clientAnalytics.performance_by_action;
  const performanceByShippingMode = analytics.performance_by_shipping_mode || clientAnalytics.performance_by_shipping_mode;
  const allDecisions = analytics.decisions || clientAnalytics.decisions;

  // Filtering Logic
  const filteredDecisions = useMemo(() => {
    return allDecisions.filter((item) => {
      // Date range filter
      if (dateStart && item.recorded_at) {
        const itemDate = item.recorded_at.slice(0, 10);
        if (itemDate < dateStart) return false;
      }
      if (dateEnd && item.recorded_at) {
        const itemDate = item.recorded_at.slice(0, 10);
        if (itemDate > dateEnd) return false;
      }

      // Shipment ID / Order / Product search
      if (searchShipment.trim()) {
        const q = searchShipment.trim().toLowerCase();
        const shipIdStr = String(item.shipment_id || '');
        const decIdStr = String(item.decision_id || '');
        const orderIdStr = String(item.order_id || '').toLowerCase();
        const prodStr = String(item.product || '').toLowerCase();
        const origStr = String(item.origin || '').toLowerCase();
        const destStr = String(item.destination || '').toLowerCase();
        if (
          !shipIdStr.includes(q) &&
          !decIdStr.includes(q) &&
          !orderIdStr.includes(q) &&
          !prodStr.includes(q) &&
          !origStr.includes(q) &&
          !destStr.includes(q)
        ) {
          return false;
        }
      }

      // Decision status filter
      if (statusFilter !== 'all') {
        if (item.evaluation_status !== statusFilter) return false;
      }

      // Selected action filter
      if (actionFilter !== 'all') {
        if (item.selected_action !== actionFilter) return false;
      }

      // Shipping method filter
      if (shippingModeFilter !== 'all') {
        if (item.shipping_mode !== shippingModeFilter) return false;
      }

      return true;
    });
  }, [allDecisions, dateStart, dateEnd, searchShipment, statusFilter, actionFilter, shippingModeFilter]);

  // Sorting Logic
  const sortedDecisions = useMemo(() => {
    return [...filteredDecisions].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (valA == null) return 1;
      if (valB == null) return -1;

      if (typeof valA === 'string') {
        const cmp = valA.localeCompare(String(valB));
        return sortDirection === 'asc' ? cmp : -cmp;
      }

      const numA = Number(valA);
      const numB = Number(valB);
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    });
  }, [filteredDecisions, sortField, sortDirection]);

  // Pagination Logic
  const totalPages = Math.max(1, Math.ceil(sortedDecisions.length / pageSize));
  const paginatedDecisions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedDecisions.slice(start, start + pageSize);
  }, [sortedDecisions, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setDateStart('');
    setDateEnd('');
    setSearchShipment('');
    setStatusFilter('all');
    setActionFilter('all');
    setShippingModeFilter('all');
    setCurrentPage(1);
  };

  const handleManualRefresh = () => {
    fetchAnalytics();
    if (onRefresh) onRefresh();
  };

  const getActionBadge = (actionKey) => {
    switch (actionKey) {
      case 'air_freight':
        return (
          <span className="badge badge-air">
            <Plane size={11} />
            <span>Air Freight</span>
          </span>
        );
      case 'secondary_supplier':
        return (
          <span className="badge badge-supplier">
            <Truck size={11} />
            <span>Secondary Supplier</span>
          </span>
        );
      case 'delay_launch':
        return (
          <span className="badge badge-sla">
            <FileText size={11} />
            <span>Adjust SLA</span>
          </span>
        );
      default:
        return <span className="badge badge-tag">{actionKey}</span>;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Successful':
        return (
          <span className="badge badge-risk-low" title="Decision verified successful: on-time delivery or budget target met">
            <CheckCircle2 size={11} />
            <span>Successful</span>
          </span>
        );
      case 'Unsuccessful':
        return (
          <span className="badge badge-risk-high" title="Decision unsuccessful: cost overrun and late delivery">
            <AlertCircle size={11} />
            <span>Unsuccessful</span>
          </span>
        );
      default:
        return (
          <span className="badge badge-risk-medium" title="Awaiting post-delivery outcome data">
            <Clock size={11} />
            <span>Pending</span>
          </span>
        );
    }
  };

  // Recharts preparation for Expected vs Actual Cost Bar Chart
  const costBarChartData = useMemo(() => {
    const evaluated = allDecisions.filter((d) => d.has_outcome).slice(0, 8);
    return evaluated.map((d) => ({
      name: `Dec #${d.decision_id}`,
      expectedCost: d.expected_cost,
      actualCost: d.actual_cost,
      costDiff: d.cost_difference,
      orderId: d.order_id
    }));
  }, [allDecisions]);

  // Recharts preparation for Delivery Days comparison
  const deliveryBarChartData = useMemo(() => {
    const evaluated = allDecisions.filter((d) => d.has_outcome).slice(0, 8);
    return evaluated.map((d) => ({
      name: `Dec #${d.decision_id}`,
      expectedDays: d.expected_delivery_days,
      actualDays: d.actual_delivery_days,
      diff: d.delivery_time_difference,
      orderId: d.order_id
    }));
  }, [allDecisions]);

  const hasDecisions = allDecisions.length > 0;
  const isLoading = loading || parentLoading;

  return (
    <div className="glass-panel decisions-section" id="decision-roi-module">
      {/* 1. Header Bar */}
      <div className="decisions-header">
        <div className="decisions-header-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <BarChart3 size={24} className="text-cyan" />
            <h3 style={{ margin: 0 }}>Day 2: Decision ROI Analytics & Performance Dashboard</h3>
          </div>
          <p className="decisions-subtitle">
            Closed-loop evaluation comparing authorized mitigation investments against actual post-delivery logistics outcomes, cost variances, delivery adherence, and realized return on investment.
          </p>
        </div>

        <div className="decisions-header-actions">
          {dataSource === 'backend' ? (
            <span
              className="source-indicator source-backend"
              title="Connected to FastAPI backend live SQLite database (GET /analytics/decision-roi)"
            >
              <Radio size={11} className="pulse" />
              <span>FastAPI Live Analytics</span>
            </span>
          ) : (
            <span
              className="source-indicator source-fallback"
              title="Operating in local mode with browser client calculation"
            >
              <Database size={11} />
              <span>Client Analytics Mode</span>
            </span>
          )}

          <span className="badge badge-tag" title="Total Decisions Authorized">
            {kpis.total_decisions} {kpis.total_decisions === 1 ? 'Decision' : 'Decisions'}
          </span>

          <span className="badge badge-risk-low" title="Evaluated Decisions">
            <CheckCircle2 size={12} />
            {kpis.evaluated_decisions} Evaluated
          </span>

          {kpis.pending_evaluations > 0 && (
            <span className="badge badge-risk-medium" title="Pending Decisions">
              <Clock size={12} />
              {kpis.pending_evaluations} Pending
            </span>
          )}

          <button
            id="btn-refresh-roi"
            type="button"
            className="btn btn-xs btn-outline-cyan"
            onClick={handleManualRefresh}
            disabled={isLoading}
            title="Reload analytics directly from backend database"
          >
            <RefreshCw size={12} className={isLoading ? 'spin' : ''} />
            <span>{isLoading ? 'Refreshing...' : 'Refresh ROI'}</span>
          </button>
        </div>
      </div>

      {/* Loading Progress Bar */}
      {isLoading && (
        <div className="table-loading-bar-track mb-4" aria-hidden="true" title="Syncing analytics with backend...">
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

      {/* 2. Decision ROI Dashboard: 8 KPI Cards */}
      <div className="kpi-grid mb-6">
        {/* KPI 1: Total Decisions */}
        <div className="glass-panel kpi-card kpi-card-cyan highlight-cyan">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper cyan">
              <Layers size={20} />
            </div>
            <span className="kpi-pill cyan">Decisions</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Decisions</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-cyan">{kpis.total_decisions}</span>
              <span className="kpi-unit">authorized</span>
            </div>
            <span className="kpi-subtext">Manager interventions recorded</span>
          </div>
        </div>

        {/* KPI 2: Evaluated Decisions */}
        <div className="glass-panel kpi-card kpi-card-green highlight-green">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper green">
              <CheckCircle2 size={20} />
            </div>
            <span className="kpi-pill green">Audited</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Evaluated Decisions</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-green">{kpis.evaluated_decisions}</span>
              <span className="kpi-unit">of {kpis.total_decisions}</span>
            </div>
            <span className="kpi-subtext">Post-delivery outcomes logged</span>
          </div>
        </div>

        {/* KPI 3: Pending Evaluations */}
        <div className="glass-panel kpi-card kpi-card-amber highlight-amber">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper amber">
              <Clock size={20} />
            </div>
            <span className="kpi-pill amber">In Transit</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Pending Evaluations</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-amber">{kpis.pending_evaluations}</span>
              <span className="kpi-unit">pending</span>
            </div>
            <span className="kpi-subtext">Awaiting carrier receipt & invoices</span>
          </div>
        </div>

        {/* KPI 4: Successful Decisions */}
        <div className="glass-panel kpi-card kpi-card-cyan highlight-cyan">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper cyan">
              <ShieldCheck size={20} />
            </div>
            <span className="kpi-pill cyan">Targets Met</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Successful Decisions</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-cyan">{kpis.successful_decisions}</span>
              <span className="kpi-unit">decisions</span>
            </div>
            <span className="kpi-subtext">On-time delivery or within budget</span>
          </div>
        </div>

        {/* KPI 5: Unsuccessful Decisions */}
        <div className="glass-panel kpi-card kpi-card-rose highlight-rose">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper rose">
              <AlertCircle size={20} />
            </div>
            <span className="kpi-pill rose">Missed Targets</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Unsuccessful Decisions</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-rose">{kpis.unsuccessful_decisions}</span>
              <span className="kpi-unit">decisions</span>
            </div>
            <span className="kpi-subtext">Cost overrun & delayed transit</span>
          </div>
        </div>

        {/* KPI 6: Decision Success Rate */}
        <div className="glass-panel kpi-card kpi-card-purple highlight-purple">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper purple">
              <TrendingUp size={20} />
            </div>
            <span className="kpi-pill purple">Efficacy</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Decision Success Rate</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-purple">{kpis.decision_success_rate}%</span>
              <span className="kpi-unit">verified</span>
            </div>
            <span className="kpi-subtext">Proportion meeting operational targets</span>
          </div>
        </div>

        {/* KPI 7: Total Verified Cost Savings */}
        <div className="glass-panel kpi-card kpi-card-green highlight-green">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper green">
              <DollarSign size={20} />
            </div>
            <span className="kpi-pill green">Savings</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Verified Cost Savings</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-green">
                ${kpis.total_verified_savings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <span className="kpi-subtext">Lower actual cost than expected</span>
          </div>
        </div>

        {/* KPI 8: Average Cost Difference */}
        <div className={`glass-panel kpi-card ${kpis.average_cost_difference >= 0 ? 'kpi-card-cyan highlight-cyan' : 'kpi-card-amber highlight-amber'}`}>
          <div className="kpi-card-header">
            <div className={`kpi-icon-wrapper ${kpis.average_cost_difference >= 0 ? 'cyan' : 'amber'}`}>
              {kpis.average_cost_difference >= 0 ? <TrendingDown size={20} /> : <TrendingUp size={20} />}
            </div>
            <span className={`kpi-pill ${kpis.average_cost_difference >= 0 ? 'cyan' : 'amber'}`}>
              Avg Variance
            </span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Average Cost Difference</span>
            <div className="kpi-value-row">
              <span className={`kpi-value ${kpis.average_cost_difference >= 0 ? 'text-cyan' : 'text-amber'}`}>
                {kpis.average_cost_difference >= 0 ? '+' : ''}${kpis.average_cost_difference.toFixed(2)}
              </span>
              <span className="kpi-unit">/decision</span>
            </div>
            <span className="kpi-subtext">Expected Cost - Actual Cost</span>
          </div>
        </div>
      </div>

      {/* 3. Transparent ROI Analytics & Methodology Card */}
      <div className="roi-methodology-banner">
        <div className="roi-methodology-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <TrendingUp size={20} className="text-cyan" />
            <h4 style={{ margin: 0, fontSize: '1rem', color: '#f1f5f9' }}>
              Decision Return on Investment (ROI) Analytics
            </h4>
          </div>
          {kpis.is_roi_calculable ? (
            <span className={`badge ${kpis.roi_percentage >= 0 ? 'badge-risk-low' : 'badge-risk-high'}`} style={{ fontSize: '0.85rem', padding: '0.35rem 0.75rem' }}>
              ROI: {kpis.roi_percentage >= 0 ? `+${kpis.roi_percentage}%` : `${kpis.roi_percentage}%`}
            </span>
          ) : (
            <span className="badge badge-risk-medium" title="Investment cost or evaluated baseline unavailable" style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem' }}>
              ROI: Unavailable (No Evaluated Investments)
            </span>
          )}
        </div>

        <div className="roi-methodology-formula-row">
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Calculation Formula:</span>
          <span className="roi-formula-pill">
            ROI (%) = (Verified Net Benefit / Investment Cost) × 100
          </span>
          <span className="roi-formula-pill">
            Cost Difference = Expected Cost - Actual Cost
          </span>
        </div>

        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0.8rem 0', lineHeight: 1.5 }}>
          <strong>Methodology Transparency: </strong>
          Investment Cost represents the authorized mitigation budget for evaluated decisions. Verified Cost Savings are recognized only when actual fulfillment costs fall below expected mitigation budget. A decision is verified as Successful when on-time fulfillment is achieved or delivered under budget. If investment cost is zero or no decisions are evaluated, ROI is reported as Unavailable rather than fabricated.
        </p>

        {/* ROI Breakdown Grid */}
        <div className="roi-breakdown-grid">
          <div className="roi-breakdown-box">
            <span className="outcome-stat-label">Verified Savings</span>
            <span className="outcome-stat-value text-green">
              +${kpis.total_verified_savings.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
            <span className="outcome-stat-sub text-muted">Direct budget savings</span>
          </div>

          <div className="roi-breakdown-box">
            <span className="outcome-stat-label">Additional Overruns</span>
            <span className="outcome-stat-value text-rose">
              -${kpis.total_additional_costs.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
            <span className="outcome-stat-sub text-muted">Actual exceeded expected</span>
          </div>

          <div className="roi-breakdown-box">
            <span className="outcome-stat-label">Verified Net Benefit</span>
            <span className={`outcome-stat-value ${kpis.net_benefit >= 0 ? 'text-purple' : 'text-amber'}`}>
              {kpis.net_benefit >= 0 ? `+$${kpis.net_benefit.toFixed(2)}` : `-$${Math.abs(kpis.net_benefit).toFixed(2)}`}
            </span>
            <span className="outcome-stat-sub text-muted">Savings minus overruns</span>
          </div>

          <div className="roi-breakdown-box">
            <span className="outcome-stat-label">Investment Cost</span>
            <span className="outcome-stat-value text-cyan">
              ${kpis.investment_cost.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
            <span className="outcome-stat-sub text-muted">Authorized mitigation budget</span>
          </div>
        </div>
      </div>

      {/* Empty State Banner if no decisions exist */}
      {!hasDecisions && !isLoading && (
        <div className="empty-records-state py-12 mb-6">
          <div className="empty-records-circle mb-3">
            <ShieldCheck size={28} className="text-cyan" />
          </div>
          <h4 className="empty-title">No Prescriptive Decisions Recorded in Backend Database</h4>
          <p className="empty-desc">
            Authorize a mitigation option from the Delay Dashboard to begin tracking Decision ROI analytics and performance.
          </p>
          {onNavigateToDashboard && (
            <button
              type="button"
              className="btn btn-sm btn-primary mt-3"
              onClick={onNavigateToDashboard}
            >
              <Layers size={14} />
              <span>Go to Delay Dashboard</span>
            </button>
          )}
        </div>
      )}

      {/* 4. Cost Comparison & Delivery Performance Charts Grid (Recharts) */}
      <div className="roi-charts-grid">
        {/* Chart 1: Expected vs Actual Cost Bar Chart */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <DollarSign size={16} className="text-cyan" />
                <span>Expected vs Actual Cost Comparison</span>
              </div>
              <span className="roi-chart-subtitle">
                Cost difference = Expected Cost - Actual Cost per evaluated decision
              </span>
            </div>
          </div>

          {costBarChartData.length > 0 ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costBarChartData} margin={{ top: 10, right: 15, left: -10, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis
                    dataKey="name"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: '#38bdf8' }}>{item.name} ({item.orderId})</p>
                            <p style={{ color: '#06b6d4' }}>Expected Cost: ${item.expectedCost}</p>
                            <p style={{ color: '#10b981' }}>Actual Cost: ${item.actualCost}</p>
                            <p style={{ color: item.costDiff >= 0 ? '#34d399' : '#f43f5e' }}>
                              Cost Diff: {item.costDiff >= 0 ? `+$${item.costDiff}` : `-$${Math.abs(item.costDiff)}`}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.75rem', paddingTop: '8px' }} />
                  <Bar dataKey="expectedCost" name="Expected Cost ($)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actualCost" name="Actual Cost ($)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-records-state py-8">
              <span className="text-muted text-sm">No evaluated decisions with actual cost outcomes yet.</span>
            </div>
          )}
        </div>

        {/* Chart 2: Monthly Cost Comparison Chart */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <Calendar size={16} className="text-purple" />
                <span>Monthly Cost & Savings Comparison</span>
              </div>
              <span className="roi-chart-subtitle">
                Trend analysis of expected cost, actual cost, and verified savings
              </span>
            </div>
          </div>

          {monthlyCostTrends.length > 0 ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyCostTrends} margin={{ top: 10, right: 15, left: -10, bottom: 25 }}>
                  <defs>
                    <linearGradient id="colorExpected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: '#a78bfa' }}>Month: {item.month}</p>
                            <p style={{ color: '#8b5cf6' }}>Expected Cost: ${item.expected_cost}</p>
                            <p style={{ color: '#06b6d4' }}>Actual Cost: ${item.actual_cost}</p>
                            <p style={{ color: '#10b981' }}>Verified Savings: ${item.verified_savings}</p>
                            <p style={{ color: '#94a3b8' }}>Decisions: {item.decisions_count}</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.75rem', paddingTop: '8px' }} />
                  <Area type="monotone" dataKey="expected_cost" name="Expected Cost ($)" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorExpected)" />
                  <Area type="monotone" dataKey="actual_cost" name="Actual Cost ($)" stroke="#06b6d4" fillOpacity={1} fill="url(#colorActual)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-records-state py-8">
              <span className="text-muted text-sm">Monthly cost data unavailable.</span>
            </div>
          )}
        </div>

        {/* Chart 3: Delivery Performance Analysis (Days Comparison) */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <Clock size={16} className="text-green" />
                <span>Expected vs Actual Delivery Time</span>
              </div>
              <span className="roi-chart-subtitle">
                Scheduled days vs actual fulfillment transit days per decision
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <span className="badge badge-risk-low" style={{ fontSize: '0.72rem' }}>
                On-Time: {kpis.on_time_delivery_count} ({kpis.on_time_rate}%)
              </span>
              <span className="badge badge-risk-high" style={{ fontSize: '0.72rem' }}>
                Delayed: {kpis.delayed_delivery_count}
              </span>
            </div>
          </div>

          {deliveryBarChartData.length > 0 ? (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deliveryBarChartData} margin={{ top: 10, right: 15, left: -10, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis
                    dataKey="name"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `${v}d`} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="recharts-custom-tooltip">
                            <p style={{ fontWeight: 700, color: '#34d399' }}>{item.name} ({item.orderId})</p>
                            <p style={{ color: '#38bdf8' }}>Scheduled: {item.expectedDays} days</p>
                            <p style={{ color: '#34d399' }}>Actual: {item.actualDays} days</p>
                            <p style={{ color: item.diff >= 0 ? '#34d399' : '#f43f5e' }}>
                              Difference: {item.diff >= 0 ? `${item.diff}d early` : `${Math.abs(item.diff)}d delayed`}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '0.75rem', paddingTop: '8px' }} />
                  <Bar dataKey="expectedDays" name="Expected Days" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actualDays" name="Actual Days" fill="#34d399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-records-state py-8">
              <span className="text-muted text-sm">No delivery outcome records available.</span>
            </div>
          )}
        </div>

        {/* Chart 4: Decision Success Analysis Overview */}
        <div className="roi-chart-card">
          <div className="roi-chart-header">
            <div>
              <div className="roi-chart-title">
                <ShieldCheck size={16} className="text-purple" />
                <span>Decision Success Criteria & Distribution</span>
              </div>
              <span className="roi-chart-subtitle">
                Transparent evaluation based on actual transit & cost thresholds
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: '100%', justifyContent: 'center' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="outcome-stat-box" style={{ background: 'rgba(16, 185, 129, 0.08)', borderColor: 'rgba(16, 185, 129, 0.25)' }}>
                <span className="outcome-stat-label" style={{ color: '#6ee7b7' }}>Successful Decisions</span>
                <span className="outcome-stat-value text-green" style={{ fontSize: '1.4rem' }}>
                  {kpis.successful_decisions}
                </span>
                <span className="outcome-stat-sub text-muted">
                  {kpis.decision_success_rate}% success rate
                </span>
              </div>

              <div className="outcome-stat-box" style={{ background: 'rgba(244, 63, 94, 0.08)', borderColor: 'rgba(244, 63, 94, 0.25)' }}>
                <span className="outcome-stat-label" style={{ color: '#fda4af' }}>Unsuccessful Decisions</span>
                <span className="outcome-stat-value text-rose" style={{ fontSize: '1.4rem' }}>
                  {kpis.unsuccessful_decisions}
                </span>
                <span className="outcome-stat-sub text-muted">Both delayed & over budget</span>
              </div>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              <p style={{ margin: '0 0 0.35rem 0', fontWeight: 600, color: 'var(--text-main)' }}>
                Success Determination Logic:
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                <li>A decision is Successful when transit days &le; scheduled days OR actual cost &le; authorized budget.</li>
                <li>Delivery is Unsuccessful only when both delay occurs AND budget is exceeded.</li>
                <li>Pending decisions await actual carrier delivery confirmation.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Performance by Selected Action & Shipping Method Breakdowns */}
      <div className="mb-6">
        <h4 style={{ fontSize: '0.92rem', marginBottom: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Layers size={16} className="text-cyan" />
          <span>Performance Breakdown by Selected Action & Shipping Method</span>
        </h4>

        {/* Selected Action Breakdown Grid */}
        <div className="outcome-stats-grid mb-4">
          {performanceByAction.map((act) => (
            <div key={act.action_key} className="outcome-stat-box">
              <span className="outcome-stat-label">{act.action_name}</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span className="outcome-stat-value text-cyan">
                  {act.decisions_count} Dec.
                </span>
                <span className="badge badge-risk-low" style={{ fontSize: '0.72rem' }}>
                  {act.success_rate}% Success
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginTop: '0.35rem' }}>
                <span className="text-muted">Net Benefit:</span>
                <span className={act.net_benefit >= 0 ? 'text-green font-bold' : 'text-rose font-bold'}>
                  {act.net_benefit >= 0 ? `+$${act.net_benefit.toFixed(2)}` : `-$${Math.abs(act.net_benefit).toFixed(2)}`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                <span className="text-muted">On-Time / Delayed:</span>
                <span className="text-muted">
                  <span className="text-green font-bold">{act.on_time_count}</span> / <span className="text-rose font-bold">{act.delayed_count}</span>
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Shipping Method Breakdown Grid */}
        <div className="outcome-stats-grid">
          {performanceByShippingMode.map((mode) => (
            <div key={mode.shipping_mode} className="outcome-stat-box">
              <span className="outcome-stat-label">Method: {mode.shipping_mode}</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span className="outcome-stat-value text-purple">
                  {mode.decisions_count} Dec.
                </span>
                <span className="badge badge-tag" style={{ fontSize: '0.72rem' }}>
                  {mode.success_rate}% Success
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginTop: '0.35rem' }}>
                <span className="text-muted">Net Benefit:</span>
                <span className={mode.net_benefit >= 0 ? 'text-green font-bold' : 'text-rose font-bold'}>
                  {mode.net_benefit >= 0 ? `+$${mode.net_benefit.toFixed(2)}` : `-$${Math.abs(mode.net_benefit).toFixed(2)}`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                <span className="text-muted">On-Time / Delayed:</span>
                <span className="text-muted">
                  <span className="text-green font-bold">{mode.on_time_count}</span> / <span className="text-rose font-bold">{mode.delayed_count}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Comprehensive Filters & Interactions Toolbar */}
      <div className="glass-panel p-4 mb-4" style={{ borderRadius: 'var(--radius-md)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={15} className="text-cyan" />
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Interactive Filter Controls
            </span>
          </div>
          <button
            type="button"
            className="btn btn-xs btn-secondary"
            onClick={resetFilters}
            title="Reset all search queries and filters"
          >
            Clear Filters
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
          {/* Shipment / Order Search */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Search Shipment / Order</label>
            <div className="search-input-wrapper">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                className="form-input search-input"
                style={{ padding: '0.35rem 0.65rem 0.35rem 1.8rem', fontSize: '0.76rem' }}
                placeholder="ID, Order, Product..."
                value={searchShipment}
                onChange={(e) => {
                  setSearchShipment(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          {/* Date Range Start */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>From Date</label>
            <input
              type="date"
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={dateStart}
              onChange={(e) => {
                setDateStart(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {/* Date Range End */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>To Date</label>
            <input
              type="date"
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={dateEnd}
              onChange={(e) => {
                setDateEnd(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {/* Decision Status Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Decision Status</label>
            <select
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="Successful">Successful</option>
              <option value="Unsuccessful">Unsuccessful</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          {/* Selected Action Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Selected Action</label>
            <select
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Actions</option>
              <option value="air_freight">Air Freight</option>
              <option value="secondary_supplier">Secondary Supplier</option>
              <option value="delay_launch">Adjust SLA</option>
            </select>
          </div>

          {/* Shipping Method Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.72rem' }}>Shipping Method</label>
            <select
              className="form-input"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
              value={shippingModeFilter}
              onChange={(e) => {
                setShippingModeFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All Methods</option>
              <option value="Standard Class">Standard Class</option>
              <option value="Second Class">Second Class</option>
              <option value="First Class">First Class</option>
              <option value="Same Day">Same Day</option>
            </select>
          </div>
        </div>
      </div>

      {/* 7. Decision Analytics Table */}
      <div className="table-container mb-4">
        <table className="shipment-table">
          <thead>
            <tr>
              <th className="table-sort-header" onClick={() => handleSort('decision_id')}>
                Dec. ID
                <span className="sort-icon-indicator">{sortField === 'decision_id' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th>Order & Product</th>
              <th>Selected Action</th>
              <th>Shipping Method</th>
              <th className="table-sort-header" onClick={() => handleSort('expected_cost')}>
                Exp. Cost
                <span className="sort-icon-indicator">{sortField === 'expected_cost' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th className="table-sort-header" onClick={() => handleSort('actual_cost')}>
                Act. Cost
                <span className="sort-icon-indicator">{sortField === 'actual_cost' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th className="table-sort-header" onClick={() => handleSort('cost_difference')}>
                Cost Diff
                <span className="sort-icon-indicator">{sortField === 'cost_difference' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th className="table-sort-header" onClick={() => handleSort('expected_delivery_days')}>
                Exp. Days
                <span className="sort-icon-indicator">{sortField === 'expected_delivery_days' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th className="table-sort-header" onClick={() => handleSort('actual_delivery_days')}>
                Act. Days
                <span className="sort-icon-indicator">{sortField === 'actual_delivery_days' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th>Delivery Diff</th>
              <th className="table-sort-header" onClick={() => handleSort('evaluation_status')}>
                Status
                <span className="sort-icon-indicator">{sortField === 'evaluation_status' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}</span>
              </th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {paginatedDecisions.length > 0 ? (
              paginatedDecisions.map((item) => (
                <tr key={item.decision_id}>
                  <td>
                    <span className="font-mono text-cyan" style={{ fontWeight: 700 }}>
                      #{item.decision_id}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.82rem' }}>
                        {item.order_id}
                      </span>
                      <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                        {item.product}
                      </span>
                    </div>
                  </td>
                  <td>{getActionBadge(item.selected_action)}</td>
                  <td>
                    <span className="badge badge-tag" style={{ fontSize: '0.72rem' }}>
                      {item.shipping_mode}
                    </span>
                  </td>
                  <td>${item.expected_cost.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td>
                    {item.has_outcome ? (
                      `$${item.actual_cost.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {item.has_outcome ? (
                      <span className={item.cost_difference >= 0 ? 'text-green font-bold' : 'text-rose font-bold'}>
                        {item.cost_difference >= 0 ? `+$${item.cost_difference.toFixed(2)}` : `-$${Math.abs(item.cost_difference).toFixed(2)}`}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>{item.expected_delivery_days}d</td>
                  <td>
                    {item.has_outcome ? (
                      `${item.actual_delivery_days}d`
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {item.has_outcome ? (
                      <span className={`badge ${item.delivery_time_difference >= 0 ? 'badge-risk-low' : 'badge-risk-high'}`}>
                        {item.delivery_time_difference > 0
                          ? `${item.delivery_time_difference}d early`
                          : item.delivery_time_difference === 0
                          ? 'On time'
                          : `${Math.abs(item.delivery_time_difference)}d late`}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>{getStatusBadge(item.evaluation_status)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-xs btn-outline-cyan"
                      onClick={() => {
                        setSelectedDetailItem(item);
                        setIsDetailModalOpen(true);
                      }}
                      title="View complete decision logistics and outcome evaluation"
                    >
                      <Eye size={12} />
                      <span>Details</span>
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={12} style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                  <span className="text-muted">
                    {hasDecisions ? 'No decisions match the selected filter criteria.' : 'No decisions recorded in database yet.'}
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Pagination Bar */}
        {sortedDecisions.length > 0 && (
          <div className="table-pagination-bar">
            <div>
              <span>
                Showing {Math.min((currentPage - 1) * pageSize + 1, sortedDecisions.length)} to{' '}
                {Math.min(currentPage * pageSize, sortedDecisions.length)} of {sortedDecisions.length} entries
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span className="text-muted">Rows per page:</span>
                <select
                  className="form-input"
                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', width: 'auto' }}
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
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
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={13} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`btn-page ${p === currentPage ? 'active' : ''}`}
                    onClick={() => setCurrentPage(p)}
                  >
                    {p}
                  </button>
                ))}

                <button
                  type="button"
                  className="btn-page"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 8. View Details Modal */}
      {isDetailModalOpen && selectedDetailItem && (
        <div className="modal-overlay" onClick={() => setIsDetailModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '650px', width: '92%' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Eye size={18} className="text-cyan" />
                <h4 style={{ margin: 0 }}>
                  Decision ROI Detail: Decision #{selectedDetailItem.decision_id}
                </h4>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                onClick={() => setIsDetailModalOpen(false)}
                title="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
              {/* Shipment Profile */}
              <div className="glass-panel p-3 mb-3" style={{ background: 'rgba(0,0,0,0.25)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div>
                    <h5 style={{ margin: '0 0 0.25rem 0', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                      {selectedDetailItem.product}
                    </h5>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Order {selectedDetailItem.order_id} • Shipment #{selectedDetailItem.shipment_id}
                    </span>
                  </div>
                  <div>{getStatusBadge(selectedDetailItem.evaluation_status)}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem', marginTop: '0.75rem', fontSize: '0.76rem' }}>
                  <div>
                    <span className="text-muted">Route:</span>
                    <p style={{ margin: '0.1rem 0', color: 'var(--text-main)' }}>
                      {selectedDetailItem.origin} &rarr; {selectedDetailItem.destination}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted">Shipping Mode:</span>
                    <p style={{ margin: '0.1rem 0', color: 'var(--text-main)' }}>
                      {selectedDetailItem.shipping_mode}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted">Customer Segment:</span>
                    <p style={{ margin: '0.1rem 0', color: 'var(--text-main)' }}>
                      {selectedDetailItem.customer_segment}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action and Timing */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>Selected Action:</span>
                  {getActionBadge(selectedDetailItem.selected_action)}
                </div>
                {selectedDetailItem.recorded_at && (
                  <span className="text-muted" style={{ fontSize: '0.76rem' }}>
                    Authorized: {new Date(selectedDetailItem.recorded_at).toLocaleString()}
                  </span>
                )}
              </div>

              {/* Side-by-side Cost & Delivery Comparisons */}
              <div className="outcome-stats-grid mb-3">
                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Expected Cost</span>
                  <span className="outcome-stat-value text-cyan">
                    ${selectedDetailItem.expected_cost.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                  <span className="outcome-stat-sub text-muted">Authorized Budget</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Actual Cost</span>
                  <span className="outcome-stat-value text-green">
                    {selectedDetailItem.has_outcome ? (
                      `$${selectedDetailItem.actual_cost.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                    ) : (
                      'Pending'
                    )}
                  </span>
                  <span className="outcome-stat-sub text-muted">Carrier Invoice</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Cost Difference</span>
                  <span className={`outcome-stat-value ${selectedDetailItem.cost_difference >= 0 ? 'text-green' : 'text-rose'}`}>
                    {selectedDetailItem.has_outcome ? (
                      selectedDetailItem.cost_difference >= 0 ? `+$${selectedDetailItem.cost_difference.toFixed(2)}` : `-$${Math.abs(selectedDetailItem.cost_difference).toFixed(2)}`
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className="outcome-stat-sub text-muted">Expected - Actual</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Verified Savings</span>
                  <span className="outcome-stat-value text-green">
                    {selectedDetailItem.has_outcome ? `$${selectedDetailItem.verified_savings.toFixed(2)}` : '—'}
                  </span>
                  <span className="outcome-stat-sub text-muted">Budget Savings</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Expected Delivery</span>
                  <span className="outcome-stat-value text-cyan">
                    {selectedDetailItem.expected_delivery_days} days
                  </span>
                  <span className="outcome-stat-sub text-muted">Scheduled SLA</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Actual Delivery</span>
                  <span className="outcome-stat-value text-green">
                    {selectedDetailItem.has_outcome ? `${selectedDetailItem.actual_delivery_days} days` : 'Pending'}
                  </span>
                  <span className="outcome-stat-sub text-muted">Transit Time</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Delivery Difference</span>
                  <span className={`outcome-stat-value ${selectedDetailItem.delivery_time_difference >= 0 ? 'text-green' : 'text-rose'}`}>
                    {selectedDetailItem.has_outcome ? (
                      selectedDetailItem.delivery_time_difference > 0
                        ? `${selectedDetailItem.delivery_time_difference}d early`
                        : selectedDetailItem.delivery_time_difference === 0
                        ? 'On schedule'
                        : `${Math.abs(selectedDetailItem.delivery_time_difference)}d late`
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className="outcome-stat-sub text-muted">Expected - Actual</span>
                </div>

                <div className="outcome-stat-box">
                  <span className="outcome-stat-label">Audit Outcome ID</span>
                  <span className="outcome-stat-value text-cyan">
                    {selectedDetailItem.outcome_id ? `#${selectedDetailItem.outcome_id}` : 'Pending'}
                  </span>
                  <span className="outcome-stat-sub text-muted">SQLite outcomes table</span>
                </div>
              </div>

              {/* Resolution Notes */}
              {selectedDetailItem.notes && (
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                  <span className="text-muted" style={{ display: 'block', marginBottom: '0.2rem', fontWeight: 600 }}>
                    Operational Resolution Notes:
                  </span>
                  <p style={{ margin: 0, color: 'var(--text-main)' }}>{selectedDetailItem.notes}</p>
                </div>
              )}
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
