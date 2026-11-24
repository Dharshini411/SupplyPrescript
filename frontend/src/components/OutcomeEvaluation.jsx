import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Award,
  CheckCircle,
  CheckCircle2,
  AlertCircle,
  Clock,
  DollarSign,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  Search,
  Filter,
  PlusCircle,
  Radio,
  Database,
  Plane,
  Truck,
  FileText,
  Layers,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { apiService } from '../services/api';

export default function OutcomeEvaluation({
  decisions = [],
  outcomes = [],
  shipments = [],
  loading = false,
  error = null,
  dataSource = 'backend',
  onRefresh,
  onOutcomeRecorded,
  onNavigateToDashboard
}) {
  const [activeDecisionId, setActiveDecisionId] = useState(null);
  const [actualCost, setActualCost] = useState('');
  const [actualDays, setActualDays] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState(null);
  const [validationError, setValidationError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [successNotice, setSuccessNotice] = useState(null);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'verified' | 'pending'
  const [strategyFilter, setStrategyFilter] = useState('all'); // 'all' | 'air_freight' | 'secondary_supplier' | 'delay_launch'
  const [searchQuery, setSearchQuery] = useState('');

  // Server-side evaluation summary (optional enhancement when backend is online)
  const [serverSummary, setServerSummary] = useState(null);

  useEffect(() => {
    let isMounted = true;
    apiService.getEvaluationSummary().then((res) => {
      if (isMounted && res && res.success && res.data) {
        setServerSummary(res.data);
      }
    }).catch(() => {
      // Graceful fallback to client-side evaluation calculation
    });
    return () => {
      isMounted = false;
    };
  }, [decisions, outcomes]);

  // Strategy badge renderer
  const getStrategyBadge = (optionKey) => {
    switch (optionKey) {
      case 'air_freight':
        return (
          <span className="badge badge-air">
            <Plane size={11} />
            <span>Expedited Air Freight</span>
          </span>
        );
      case 'secondary_supplier':
        return (
          <span className="badge badge-supplier">
            <Truck size={11} />
            <span>Secondary Regional Supplier</span>
          </span>
        );
      case 'delay_launch':
        return (
          <span className="badge badge-sla">
            <FileText size={11} />
            <span>Adjust Milestone / Client SLA</span>
          </span>
        );
      default:
        return <span className="badge badge-tag">{optionKey}</span>;
    }
  };

  // Open logging form for a specific decision
  const handleStartEvaluating = (dec, matchedShipment) => {
    setActiveDecisionId(dec.decision_id);
    setActualCost(dec.estimated_cost != null ? String(dec.estimated_cost) : '');
    setActualDays(
      matchedShipment?.expected_delivery_days != null
        ? String(matchedShipment.expected_delivery_days)
        : '14'
    );
    setNotes('');
    setFormError(null);
    setValidationError(null);
  };

  const handleCancelEvaluating = () => {
    setActiveDecisionId(null);
    setActualCost('');
    setActualDays('');
    setNotes('');
    setFormError(null);
    setValidationError(null);
  };

  // Submit actual outcome to SQLite backend
  const handleSubmitOutcome = async (decisionId) => {
    if (isSubmitting || submittingRef.current) return;
    setFormError(null);
    setValidationError(null);

    // Strict validation
    if (actualCost === '' || isNaN(Number(actualCost))) {
      setValidationError('Actual cost is required and must be a valid number.');
      return;
    }
    const numCost = Number(actualCost);
    if (!isFinite(numCost) || numCost < 0) {
      setValidationError('Actual cost must be non-negative ($0 or greater).');
      return;
    }

    if (actualDays === '' || isNaN(Number(actualDays))) {
      setValidationError('Actual delivery days is required.');
      return;
    }
    const numDays = Number(actualDays);
    if (!Number.isInteger(numDays) || numDays < 0) {
      setValidationError('Actual delivery days must be a whole non-negative integer (0 or greater).');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await apiService.recordOutcome(
        decisionId,
        numCost,
        numDays,
        notes.trim()
      );

      if (res && res.success && res.outcome) {
        if (onOutcomeRecorded) {
          onOutcomeRecorded(res.outcome);
        }
        setSuccessNotice({
          decisionId,
          outcomeId: res.outcome.outcome_id,
          message: res.message || 'Outcome recorded successfully in SQLite database.'
        });
        setActiveDecisionId(null);
        setActualCost('');
        setActualDays('');
        setNotes('');
        setFormError(null);
        setValidationError(null);

        // Refresh evaluation summary from backend
        apiService.getEvaluationSummary().then((summaryRes) => {
          if (summaryRes?.success && summaryRes.data) {
            setServerSummary(summaryRes.data);
          }
        }).catch(() => {});
      } else {
        setFormError(res?.error || 'Failed to record outcome. Please verify backend connection.');
      }
    } catch (err) {
      setFormError(err?.message || 'Unexpected error occurred while saving outcome.');
    } finally {
      setIsSubmitting(false);
      submittingRef.current = false;
    }
  };

  // Closed-Loop Outcome Analytics & KPI calculations
  const evaluationAnalytics = useMemo(() => {
    const totalDecisions = decisions.length;
    const verifiedOutcomesCount = outcomes.length;
    const pendingCount = Math.max(0, totalDecisions - verifiedOutcomesCount);
    const evaluationRatePct = totalDecisions
      ? Math.round((verifiedOutcomesCount / totalDecisions) * 100)
      : 0;

    const totalAuthorizedBudget = decisions.reduce(
      (sum, d) => sum + (Number(d.estimated_cost) || 0),
      0
    );

    let verifiedBudgetSum = 0;
    let totalActualCost = 0;
    let onTimeCount = 0;
    let successfulCount = 0;
    let totalDaysSaved = 0;
    let totalDaysDelayed = 0;

    const strategyStats = {
      air_freight: {
        key: 'air_freight',
        name: 'Expedited Air Freight',
        decisionsCount: 0,
        evaluatedCount: 0,
        authorizedCost: 0,
        actualCost: 0,
        onTimeCount: 0
      },
      secondary_supplier: {
        key: 'secondary_supplier',
        name: 'Secondary Regional Supplier',
        decisionsCount: 0,
        evaluatedCount: 0,
        authorizedCost: 0,
        actualCost: 0,
        onTimeCount: 0
      },
      delay_launch: {
        key: 'delay_launch',
        name: 'Adjust Milestone / Client SLA',
        decisionsCount: 0,
        evaluatedCount: 0,
        authorizedCost: 0,
        actualCost: 0,
        onTimeCount: 0
      }
    };

    decisions.forEach((dec) => {
      const optKey = dec.selected_option;
      if (strategyStats[optKey]) {
        strategyStats[optKey].decisionsCount += 1;
        strategyStats[optKey].authorizedCost += Number(dec.estimated_cost) || 0;
      }
    });

    outcomes.forEach((o) => {
      const matchedDec = decisions.find((d) => d.decision_id === o.decision_id);
      const matchedShip = shipments.find((s) => s.shipment_id === matchedDec?.shipment_id);

      const estCost = Number(matchedDec?.estimated_cost) || 0;
      const actCost = Number(o.actual_cost) || 0;
      const scheduledDays = Number(matchedShip?.expected_delivery_days) || 14;
      const actDays = Number(o.actual_delivery_days) || 0;

      verifiedBudgetSum += estCost;
      totalActualCost += actCost;

      const optKey = matchedDec?.selected_option;
      if (optKey && strategyStats[optKey]) {
        strategyStats[optKey].evaluatedCount += 1;
        strategyStats[optKey].actualCost += actCost;
        if (actDays <= scheduledDays) {
          strategyStats[optKey].onTimeCount += 1;
        }
      }

      const costTargetMet = actCost <= estCost;
      const timeTargetMet = actDays <= scheduledDays;

      if (timeTargetMet) {
        onTimeCount += 1;
        totalDaysSaved += Math.max(0, scheduledDays - actDays);
      } else {
        totalDaysDelayed += Math.max(0, actDays - scheduledDays);
      }

      if (costTargetMet || timeTargetMet) {
        successfulCount += 1;
      }
    });

    const netSavings = verifiedBudgetSum - totalActualCost;
    const savingsVariancePct =
      verifiedBudgetSum > 0
        ? Math.round((Math.abs(netSavings) / verifiedBudgetSum) * 100)
        : 0;
    const onTimeRatePct =
      verifiedOutcomesCount > 0
        ? Math.round((onTimeCount / verifiedOutcomesCount) * 100)
        : 0;
    const targetMetRatePct =
      verifiedOutcomesCount > 0
        ? Math.round((successfulCount / verifiedOutcomesCount) * 100)
        : 0;

    return {
      totalDecisions,
      verifiedOutcomesCount,
      pendingCount,
      evaluationRatePct,
      totalAuthorizedBudget,
      verifiedBudgetSum,
      totalActualCost,
      netSavings,
      savingsVariancePct,
      isPositiveSavings: netSavings >= 0,
      onTimeCount,
      onTimeRatePct,
      successfulCount,
      targetMetRatePct,
      totalDaysSaved,
      totalDaysDelayed,
      strategyStats: Object.values(strategyStats)
    };
  }, [decisions, outcomes, shipments]);

  const {
    totalDecisions,
    verifiedOutcomesCount,
    pendingCount,
    evaluationRatePct,
    verifiedBudgetSum,
    totalActualCost,
    netSavings,
    savingsVariancePct,
    isPositiveSavings,
    onTimeCount,
    onTimeRatePct,
    successfulCount,
    targetMetRatePct,
    totalDaysSaved,
    strategyStats
  } = evaluationAnalytics;

  // Filtered evaluations list
  const filteredRecords = useMemo(() => {
    return decisions.filter((dec) => {
      const matchedShip = shipments.find((s) => s.shipment_id === dec.shipment_id);
      const outcome = outcomes.find((o) => o.decision_id === dec.decision_id);
      const hasOutcome = Boolean(outcome);

      // Status filter
      if (statusFilter === 'verified' && !hasOutcome) return false;
      if (statusFilter === 'pending' && hasOutcome) return false;

      // Strategy filter
      if (strategyFilter !== 'all' && dec.selected_option !== strategyFilter) return false;

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const orderId = String(matchedShip?.order_id || `ORD-${dec.shipment_id}`).toLowerCase();
        const product = String(matchedShip?.product || dec.product || '').toLowerCase();
        const destination = String(matchedShip?.destination || '').toLowerCase();
        const origin = String(matchedShip?.origin || '').toLowerCase();
        const decId = String(dec.decision_id);
        const notesText = String(outcome?.notes || '').toLowerCase();

        return (
          orderId.includes(query) ||
          product.includes(query) ||
          destination.includes(query) ||
          origin.includes(query) ||
          decId.includes(query) ||
          notesText.includes(query)
        );
      }

      return true;
    });
  }, [decisions, outcomes, shipments, statusFilter, strategyFilter, searchQuery]);

  return (
    <div className="glass-panel decisions-section" id="outcome-evaluation-module">
      {/* Module Header Bar */}
      <div className="decisions-header">
        <div className="decisions-header-left">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Award size={22} className="text-cyan" />
            <h3 style={{ margin: 0 }}>Day 1 Outcome Evaluation & Closed-Loop Analytics</h3>
          </div>
          <p className="decisions-subtitle">
            Post-delivery operational verification comparing authorized prescriptive interventions against actual incurred costs, delivery schedules, and service-level agreements.
          </p>
        </div>

        <div className="decisions-header-actions">
          {dataSource === 'backend' ? (
            <span
              className="source-indicator source-backend"
              title={
                serverSummary
                  ? `Live database audit: ${serverSummary.total_evaluated_outcomes || 0} evaluated outcomes, $${Number(serverSummary.net_cost_savings || 0).toLocaleString()} net savings recorded.`
                  : "Connected to live FastAPI database endpoints (GET /outcomes/evaluation, /decisions, /outcomes)"
              }
            >
              <Radio size={11} className="pulse" />
              <span>FastAPI Live Backend</span>
            </span>
          ) : (
            <span
              className="source-indicator source-fallback"
              title="Operating with local offline storage fallback"
            >
              <Database size={11} />
              <span>Local Storage Mode</span>
            </span>
          )}

          <span className="badge badge-tag" title="Total Decisions Authorized">
            {totalDecisions} {totalDecisions === 1 ? 'Decision' : 'Decisions'}
          </span>

          <span className="badge badge-risk-low" title="Verified Post-Delivery Outcomes">
            <CheckCircle2 size={12} />
            {verifiedOutcomesCount} Evaluated
          </span>

          {pendingCount > 0 && (
            <span className="badge badge-risk-medium" title="Decisions Awaiting Actual Outcome Logging">
              <Clock size={12} />
              {pendingCount} Pending
            </span>
          )}

          {onRefresh && (
            <button
              id="btn-refresh-evaluation"
              type="button"
              className="btn btn-xs btn-outline-cyan"
              onClick={onRefresh}
              disabled={loading}
              title="Reload decisions and outcomes directly from backend database"
            >
              <RefreshCw size={12} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Sync Backend'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar when loading */}
      {loading && (
        <div className="table-loading-bar-track mb-4" aria-hidden="true" title="Syncing with backend...">
          <div className="table-loading-bar-fill" />
        </div>
      )}

      {/* Success Notification Alert */}
      {successNotice && (
        <div className="outcome-form-alert alert-success mb-4" role="status">
          <CheckCircle size={16} />
          <span style={{ flex: 1 }}>
            <strong>Outcome Verified: </strong>
            Decision #{successNotice.decisionId} audited with Outcome #{successNotice.outcomeId}. {successNotice.message}
          </span>
          <button
            type="button"
            className="btn btn-xs btn-secondary"
            onClick={() => setSuccessNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Global Error Alert */}
      {error && (
        <div className="recommendation-error-banner mb-4" role="alert">
          <AlertCircle size={15} className="text-rose" />
          <span style={{ flex: 1 }}>{error}</span>
          {onRefresh && (
            <button
              type="button"
              className="btn btn-xs btn-outline-cyan"
              onClick={onRefresh}
              disabled={loading}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* 4 Closed-Loop Evaluation KPI Summary Cards */}
      <div className="kpi-grid mb-6">
        {/* KPI Card 1: Closed-Loop Evaluation Rate */}
        <div className="glass-panel kpi-card kpi-card-cyan highlight-cyan">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper cyan">
              <ShieldCheck size={20} />
            </div>
            <span className="kpi-pill cyan">Audit Coverage</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Outcome Evaluation Rate</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-cyan">{evaluationRatePct}%</span>
              <span className="kpi-unit">completed</span>
            </div>
            <div className="kpi-trend trend-cyan" title="Evaluated vs Total Decisions">
              <CheckCircle2 size={12} />
              <span>{verifiedOutcomesCount} of {totalDecisions} verified</span>
            </div>
            <span className="kpi-subtext">
              {pendingCount} awaiting post-delivery resolution
            </span>
          </div>
        </div>

        {/* KPI Card 2: Net Realized Financial Variance / Cost Savings */}
        <div
          className={`glass-panel kpi-card ${
            isPositiveSavings ? 'kpi-card-purple highlight-purple' : 'kpi-card-amber highlight-amber'
          }`}
        >
          <div className="kpi-card-header">
            <div className={`kpi-icon-wrapper ${isPositiveSavings ? 'purple' : 'amber'}`}>
              {isPositiveSavings ? <TrendingDown size={20} /> : <TrendingUp size={20} />}
            </div>
            <span className={`kpi-pill ${isPositiveSavings ? 'purple' : 'amber'}`}>
              {isPositiveSavings ? 'Realized Savings' : 'Budget Overrun'}
            </span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Net Cost Impact</span>
            <div className="kpi-value-row">
              <span className={`kpi-value ${isPositiveSavings ? 'text-purple' : 'text-amber'}`}>
                {isPositiveSavings
                  ? `+$${netSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : `-$${Math.abs(netSavings).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </span>
              <span className="kpi-unit">{isPositiveSavings ? 'saved' : 'over budget'}</span>
            </div>
            <div
              className={`kpi-trend ${isPositiveSavings ? 'trend-purple' : 'trend-amber'}`}
              title="Variance against authorized budget for evaluated outcomes"
            >
              <DollarSign size={12} />
              <span>{savingsVariancePct}% variance vs authorized</span>
            </div>
            <span className="kpi-subtext">
              Actual: ${totalActualCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} vs Budget: ${verifiedBudgetSum.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>

        {/* KPI Card 3: Schedule Adherence Rate */}
        <div className="glass-panel kpi-card kpi-card-green highlight-green">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper green">
              <Clock size={20} />
            </div>
            <span className="kpi-pill green">Schedule Adherence</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">On-Time Fulfillment Rate</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-green">{onTimeRatePct}%</span>
              <span className="kpi-unit">on-time</span>
            </div>
            <div className="kpi-trend trend-green" title="Shipments delivered on or before scheduled days">
              <CheckCircle size={12} />
              <span>{onTimeCount} of {verifiedOutcomesCount || 1} on schedule</span>
            </div>
            <span className="kpi-subtext">
              {totalDaysSaved > 0 ? `Saved ${totalDaysSaved} transit days` : 'Zero transit days lost'}
            </span>
          </div>
        </div>

        {/* KPI Card 4: Prescription Success Rate */}
        <div className="glass-panel kpi-card kpi-card-amber highlight-amber">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper amber">
              <Award size={20} />
            </div>
            <span className="kpi-pill amber">Prescription Target</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Prescription Efficacy Rate</span>
            <div className="kpi-value-row">
              <span className="kpi-value text-amber">{targetMetRatePct}%</span>
              <span className="kpi-unit">target met</span>
            </div>
            <div className="kpi-trend trend-amber" title="Decisions meeting either budget target or delivery deadline">
              <ShieldCheck size={12} />
              <span>{successfulCount} of {verifiedOutcomesCount || 1} successful</span>
            </div>
            <span className="kpi-subtext">Met budget constraint or delivery deadline</span>
          </div>
        </div>
      </div>

      {/* Prescriptive Strategy Breakdown Grid */}
      <div className="mb-6">
        <h4 style={{ fontSize: '0.92rem', marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
          Prescriptive Mitigation Strategy Performance Comparison
        </h4>
        <div className="outcome-stats-grid">
          {strategyStats.map((strat) => {
            const hasEval = strat.evaluatedCount > 0;
            const netDiff = strat.authorizedCost - strat.actualCost;
            const onTimePct = hasEval ? Math.round((strat.onTimeCount / strat.evaluatedCount) * 100) : 0;
            return (
              <div key={strat.key} className="outcome-stat-box">
                <span className="outcome-stat-label">{strat.name}</span>
                <span className="outcome-stat-value text-cyan">
                  {strat.decisionsCount} {strat.decisionsCount === 1 ? 'Decision' : 'Decisions'}
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    ({strat.evaluatedCount} evaluated)
                  </span>
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginTop: '0.25rem' }}>
                  <span className="text-muted">Net Variance:</span>
                  <span className={netDiff >= 0 ? 'text-green font-bold' : 'text-rose font-bold'}>
                    {netDiff >= 0 ? `+$${netDiff.toFixed(0)}` : `-$${Math.abs(netDiff).toFixed(0)}`}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                  <span className="text-muted">On-Time Rate:</span>
                  <span className="text-cyan font-bold">{hasEval ? `${onTimePct}%` : 'N/A'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Empty State when no decisions have been authorized yet */}
      {totalDecisions === 0 && !loading && (
        <div className="empty-records-state py-12">
          <div className="empty-records-circle mb-3">
            <ShieldCheck size={28} className="text-cyan" />
          </div>
          <h4 className="empty-title">No Prescriptive Decisions Recorded in Backend Database</h4>
          <p className="empty-desc">
            To evaluate outcomes, first authorize a prescriptive mitigation action from the Delay Dashboard or Prescriptions tab.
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

      {/* Filter and Search Bar */}
      {totalDecisions > 0 && (
        <div className="decisions-filter-bar mb-4">
          <div className="decisions-filter-chips">
            {/* Status Filter Chips */}
            <button
              type="button"
              className={`btn btn-xs ${statusFilter === 'all' ? 'btn-primary' : 'btn-outline-cyan'}`}
              onClick={() => setStatusFilter('all')}
            >
              <Filter size={11} />
              <span>All ({totalDecisions})</span>
            </button>

            <button
              type="button"
              className={`btn btn-xs ${statusFilter === 'verified' ? 'btn-primary' : 'btn-outline-cyan'}`}
              onClick={() => setStatusFilter('verified')}
            >
              <CheckCircle2 size={11} />
              <span>Verified Outcomes ({verifiedOutcomesCount})</span>
            </button>

            <button
              type="button"
              className={`btn btn-xs ${statusFilter === 'pending' ? 'btn-primary' : 'btn-outline-cyan'}`}
              onClick={() => setStatusFilter('pending')}
            >
              <Clock size={11} />
              <span>Pending Fulfillment ({pendingCount})</span>
            </button>

            {/* Strategy Filter Chips */}
            <button
              type="button"
              className={`btn btn-xs ${strategyFilter === 'air_freight' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setStrategyFilter(strategyFilter === 'air_freight' ? 'all' : 'air_freight')}
            >
              <Plane size={11} />
              <span>Air Freight</span>
            </button>

            <button
              type="button"
              className={`btn btn-xs ${strategyFilter === 'secondary_supplier' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setStrategyFilter(strategyFilter === 'secondary_supplier' ? 'all' : 'secondary_supplier')}
            >
              <Truck size={11} />
              <span>Secondary Supplier</span>
            </button>

            <button
              type="button"
              className={`btn btn-xs ${strategyFilter === 'delay_launch' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setStrategyFilter(strategyFilter === 'delay_launch' ? 'all' : 'delay_launch')}
            >
              <FileText size={11} />
              <span>Adjust SLA</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="search-input-wrapper" style={{ minWidth: '220px' }}>
              <Search size={13} className="search-icon" />
              <input
                type="text"
                className="form-input search-input"
                style={{ padding: '0.35rem 0.65rem 0.35rem 1.8rem', fontSize: '0.78rem' }}
                placeholder="Search order, product, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <span className="text-xs text-muted hide-mobile">
              Showing {filteredRecords.length} of {totalDecisions}
            </span>
          </div>
        </div>
      )}

      {/* Outcome Evaluation Records Ledger */}
      {filteredRecords.length > 0 && (
        <div className="decisions-list">
          {filteredRecords.map((dec) => {
            const matchedShipment = shipments.find((s) => s.shipment_id === dec.shipment_id);
            const outcome = outcomes.find((o) => o.decision_id === dec.decision_id);
            const isEvaluating = activeDecisionId === dec.decision_id;

            const estCost = Number(dec.estimated_cost) || 0;
            const actCost = outcome ? Number(outcome.actual_cost) || 0 : null;
            const costDiff = outcome != null ? Number((actCost - estCost).toFixed(2)) : null;
            const costDiffAbs = costDiff != null ? Math.abs(costDiff) : null;
            const costPct = estCost > 0 && costDiffAbs != null ? Math.round((costDiffAbs / estCost) * 100) : 0;

            const scheduledDays = matchedShipment?.expected_delivery_days != null
              ? Number(matchedShipment.expected_delivery_days)
              : 14;
            const actDays = outcome ? Number(outcome.actual_delivery_days) : null;
            const timeDiff = scheduledDays != null && actDays != null ? actDays - scheduledDays : null;

            const isUnderBudget = costDiff != null && costDiff <= 0;
            const isOnTime = timeDiff != null && timeDiff <= 0;

            return (
              <div key={dec.decision_id} className="decision-card">
                {/* Decision & Shipment Header Row */}
                <div className="decision-card-top">
                  <div className="decision-meta-left">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span className="decision-id-tag">Decision #{dec.decision_id}</span>
                      {outcome && (
                        <span className="decision-id-tag" style={{ color: '#34d399' }}>
                          Outcome Audit #{outcome.outcome_id}
                        </span>
                      )}
                      <span className="decision-id-tag text-muted">
                        Shipment #{dec.shipment_id}
                      </span>
                    </div>

                    <h4 className="decision-title">
                      {matchedShipment?.product || dec.product || `Shipment #${dec.shipment_id}`}
                    </h4>

                    {matchedShipment && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Order {matchedShipment.order_id || `#${matchedShipment.shipment_id}`} • {matchedShipment.origin} → {matchedShipment.destination}
                      </span>
                    )}

                    <div className="decision-badges">
                      {getStrategyBadge(dec.selected_option)}

                      {/* Evaluation Outcome Badge */}
                      {outcome ? (
                        <>
                          <span
                            className={`badge ${isUnderBudget ? 'badge-risk-low' : 'badge-risk-high'}`}
                            title={isUnderBudget ? `Saved $${Math.abs(costDiff)} vs budget` : `Cost overrun of $${costDiff}`}
                          >
                            {isUnderBudget ? <TrendingDown size={11} /> : <TrendingUp size={11} />}
                            {costDiff < 0
                              ? `-$${costDiffAbs.toFixed(0)} (${costPct}% Saved)`
                              : costDiff === 0
                              ? 'Exact Budget ($0 Diff)'
                              : `+$${costDiff.toFixed(0)} (${costPct}% Overrun)`}
                          </span>

                          <span
                            className={`badge ${isOnTime ? 'badge-risk-low' : 'badge-risk-medium'}`}
                            title={isOnTime ? 'Delivered on or ahead of scheduled transit days' : 'Delivered past scheduled transit days'}
                          >
                            <Clock size={11} />
                            {timeDiff < 0
                              ? `${Math.abs(timeDiff)}d Early`
                              : timeDiff === 0
                              ? 'On Schedule'
                              : `+${timeDiff}d Delayed`}
                          </span>

                          {isUnderBudget && isOnTime && (
                            <span className="badge badge-risk-low" title="Fully optimal intervention">
                              <CheckCircle size={11} />
                              Optimal Outcome
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="badge badge-risk-medium" title="Awaiting actual delivery and post-delivery outcome data">
                          <Clock size={11} />
                          Pending Outcome Evaluation
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="decision-meta-right">
                    <div className="cost-tag">
                      <span className="cost-tag-label">Authorized Budget</span>
                      <span className="cost-tag-value">
                        ${estCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    {dec.recorded_at && (
                      <span className="decision-timestamp">
                        {new Date(dec.recorded_at).toLocaleDateString()} {new Date(dec.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                </div>

                {/* Manager Rationale if available */}
                {dec.notes && (
                  <p className="decision-notes">
                    <strong>Intervention Rationale: </strong>
                    {dec.notes}
                  </p>
                )}

                {/* Outcome Display or Logging Drawer */}
                <div className="outcome-section">
                  {outcome ? (
                    <div className="outcome-card">
                      <div className="outcome-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Award size={18} className="text-cyan" />
                          <span className="outcome-title">Verified Closed-Loop Delivery Outcome</span>
                        </div>
                        <span className="badge badge-risk-low">
                          <CheckCircle2 size={12} />
                          Audited in SQLite
                        </span>
                      </div>

                      {/* Side-by-side Comparative Evaluation Metrics */}
                      <div className="outcome-stats-grid">
                        {/* Box 1: Actual Cost vs Budget */}
                        <div className="outcome-stat-box">
                          <span className="outcome-stat-label">Actual Cost Incurred</span>
                          <span className="outcome-stat-value text-cyan">
                            ${actCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="outcome-stat-sub text-muted">
                            Authorized: ${estCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>

                        {/* Box 2: Financial Variance */}
                        <div className="outcome-stat-box">
                          <span className="outcome-stat-label">Financial Variance</span>
                          <span className={`outcome-stat-value ${isUnderBudget ? 'text-green' : 'text-rose'}`}>
                            {isUnderBudget ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
                            {costDiff < 0
                              ? `-$${costDiffAbs.toFixed(2)}`
                              : costDiff === 0
                              ? '$0.00'
                              : `+$${costDiff.toFixed(2)}`}
                          </span>
                          <span className={`outcome-stat-sub ${isUnderBudget ? 'text-green' : 'text-rose'}`}>
                            {costDiff < 0
                              ? `${costPct}% Realized Savings`
                              : costDiff === 0
                              ? '100% Budget Match'
                              : `${costPct}% Budget Overrun`}
                          </span>
                        </div>

                        {/* Box 3: Delivery Days Comparison */}
                        <div className="outcome-stat-box">
                          <span className="outcome-stat-label">Actual Delivery Days</span>
                          <span className="outcome-stat-value text-green">
                            <Clock size={14} />
                            {outcome.actual_delivery_days} {outcome.actual_delivery_days === 1 ? 'day' : 'days'}
                          </span>
                          <span className="outcome-stat-sub text-muted">
                            Scheduled: {scheduledDays} days
                          </span>
                        </div>

                        {/* Box 4: Schedule Variance */}
                        <div className="outcome-stat-box">
                          <span className="outcome-stat-label">Schedule Variance</span>
                          <span className={`outcome-stat-value ${isOnTime ? 'text-green' : 'text-rose'}`}>
                            {timeDiff < 0
                              ? `-${Math.abs(timeDiff)} ${Math.abs(timeDiff) === 1 ? 'day' : 'days'}`
                              : timeDiff === 0
                              ? '0 days (On Time)'
                              : `+${timeDiff} ${timeDiff === 1 ? 'day' : 'days'}`}
                          </span>
                          <span className={`outcome-stat-sub ${isOnTime ? 'text-green' : 'text-rose'}`}>
                            {timeDiff < 0
                              ? 'Delivered Ahead of Deadline'
                              : timeDiff === 0
                              ? 'Met Target Deadline'
                              : 'Exceeded Scheduled Deadline'}
                          </span>
                        </div>
                      </div>

                      {outcome.notes && (
                        <p className="outcome-notes">
                          <strong>Operational Resolution Notes: </strong>
                          {outcome.notes}
                        </p>
                      )}
                    </div>
                  ) : isEvaluating ? (
                    <div className="outcome-form-card">
                      <div className="outcome-form-header">
                        <h5>Record Post-Delivery Outcome for Decision #{dec.decision_id}</h5>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>
                          Enter actual logistics execution data to evaluate performance vs authorized budget (${estCost}) and scheduled delivery ({scheduledDays} days).
                        </p>
                      </div>

                      {/* Validation Error Alert */}
                      {validationError && (
                        <div className="outcome-form-alert alert-error" role="alert">
                          <AlertCircle size={15} />
                          <span>{validationError}</span>
                        </div>
                      )}

                      {/* Backend Server Error Alert */}
                      {formError && (
                        <div className="outcome-form-alert alert-error" role="alert">
                          <AlertCircle size={15} />
                          <span>{formError}</span>
                        </div>
                      )}

                      <div className="outcome-form-grid">
                        <div className="form-group">
                          <label className="form-label" htmlFor={`eval-cost-${dec.decision_id}`}>
                            Actual Cost Incurred ($) *
                          </label>
                          <input
                            id={`eval-cost-${dec.decision_id}`}
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="e.g. 1750.00"
                            value={actualCost}
                            disabled={isSubmitting}
                            onChange={(e) => {
                              setActualCost(e.target.value);
                              setValidationError(null);
                              setFormError(null);
                            }}
                            className="form-input"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor={`eval-days-${dec.decision_id}`}>
                            Actual Delivery Days *
                          </label>
                          <input
                            id={`eval-days-${dec.decision_id}`}
                            type="number"
                            min="0"
                            step="1"
                            placeholder="e.g. 11"
                            value={actualDays}
                            disabled={isSubmitting}
                            onChange={(e) => {
                              setActualDays(e.target.value);
                              setValidationError(null);
                              setFormError(null);
                            }}
                            className="form-input"
                          />
                        </div>

                        <div className="form-group full-width">
                          <label className="form-label" htmlFor={`eval-notes-${dec.decision_id}`}>
                            Operational Resolution Notes (Optional)
                          </label>
                          <input
                            id={`eval-notes-${dec.decision_id}`}
                            type="text"
                            placeholder="e.g. Carrier delivered ahead of schedule; warehouse confirmed complete intact receipt."
                            value={notes}
                            disabled={isSubmitting}
                            onChange={(e) => {
                              setNotes(e.target.value);
                              setFormError(null);
                            }}
                            className="form-input"
                          />
                        </div>
                      </div>

                      <div className="outcome-form-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isSubmitting}
                          onClick={handleCancelEvaluating}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isSubmitting}
                          onClick={() => handleSubmitOutcome(dec.decision_id)}
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 size={13} className="spin" />
                              <span>Saving Outcome in SQLite...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle size={13} />
                              <span>Save & Evaluate Outcome</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="outcome-placeholder-row">
                      <span className="text-muted text-sm">
                        Decision logged. Awaiting actual carrier fulfillment and post-delivery invoice.
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleStartEvaluating(dec, matchedShipment)}
                      >
                        <PlusCircle size={14} />
                        <span>Record Outcome Data</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
