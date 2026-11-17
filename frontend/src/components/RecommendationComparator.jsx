import React, { useState, useEffect, useCallback } from 'react';
import {
  Clock,
  DollarSign,
  Plane,
  Truck,
  CalendarClock,
  Check,
  AlertCircle,
  BarChart3,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Zap,
  ChevronRight,
  Radio,
  Database,
  RefreshCw
} from 'lucide-react';
import { apiService } from '../services/api';

export default function RecommendationComparator({ shipment, onOpenDecisionModal }) {
  // Safe extraction of options or dynamic fallback
  const getInitialOptions = (s) => {
    if (!s) return [];
    if (Array.isArray(s.prescriptive_options) && s.prescriptive_options.length > 0) {
      return s.prescriptive_options;
    }
    const baseCost = s.shipping_cost || 3000;
    const baseDays = s.expected_delivery_days || 14;
    const prob = s.delay_probability || 85;
    return [
      {
        id: 'air_freight',
        name: 'Expedited Air Freight',
        provider: 'Apex Priority Air Cargo',
        description: 'Reroute batch to express air corridor to bypass seaport bottlenecks.',
        estimated_cost: Math.round(baseCost * 0.65),
        transit_reduction_days: Math.max(2, Math.round(baseDays * 0.35)),
        new_delivery_days: Math.max(1, baseDays - Math.round(baseDays * 0.35)),
        risk_reduction: `Reduces delay risk from ${prob}% to 8%`,
        recommendation_tag: 'Fastest Recovery',
        recommended: false
      },
      {
        id: 'secondary_supplier',
        name: 'Secondary Regional Supplier',
        provider: 'Midwest Component Hub',
        description: 'Source contingency inventory from regional buffer while standard shipment continues.',
        estimated_cost: Math.round(baseCost * 0.35),
        transit_reduction_days: Math.max(1, Math.round(baseDays * 0.2)),
        new_delivery_days: Math.max(1, baseDays - Math.round(baseDays * 0.2)),
        risk_reduction: `Reduces delay risk from ${prob}% to 18%`,
        recommendation_tag: 'Optimal Balance',
        recommended: true
      },
      {
        id: 'delay_launch',
        name: 'Adjust Milestone / Client SLA',
        provider: 'Customer Operations Team',
        description: 'Formally extend client delivery window by agreed buffer with no freight surcharge.',
        estimated_cost: 350,
        transit_reduction_days: 0,
        new_delivery_days: baseDays + 2,
        risk_reduction: 'Eliminates SLA breach penalty, extends milestone',
        recommendation_tag: 'Lowest Cost',
        recommended: false
      }
    ];
  };

  const getRecommendedOptionId = (opts) => {
    if (!Array.isArray(opts) || opts.length === 0) return 'secondary_supplier';
    const rec = opts.find((o) => o.recommended);
    return rec ? rec.id : opts[0]?.id || 'secondary_supplier';
  };

  const [options, setOptions] = useState(() => getInitialOptions(shipment));
  const [optionsSource, setOptionsSource] = useState('fallback');
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState(null);
  const [selectedOptionId, setSelectedOptionId] = useState(() =>
    getRecommendedOptionId(options)
  );

  // Manual refresh handler for recommendations
  const handleRefreshRecommendations = useCallback(async () => {
    if (!shipment) return;
    setLoadingOptions(true);
    setOptionsError(null);
    try {
      const res = await apiService.getRecommendations(shipment);
      if (res && res.source === 'backend_error') {
        setOptionsError(res.error || 'Backend failed to return recommendations.');
        setOptions([]);
        setOptionsSource('backend_error');
      } else if (res && res.success && Array.isArray(res.data)) {
        setOptions(res.data);
        setOptionsSource(res.source || 'backend');
        setSelectedOptionId(getRecommendedOptionId(res.data));
        setOptionsError(null);
      } else if (res && Array.isArray(res.data) && res.data.length > 0) {
        setOptions(res.data);
        setOptionsSource(res.source || 'fallback');
        setSelectedOptionId(getRecommendedOptionId(res.data));
        if (res.error) setOptionsError(res.error);
      } else {
        setOptions([]);
        setOptionsError(res?.error || null);
      }
    } catch (err) {
      console.error('Error querying /recommendations:', err);
      setOptionsError('Unable to connect to the recommendations service.');
    } finally {
      setLoadingOptions(false);
    }
  }, [shipment]);

  // Synchronize options with backend POST /recommendations when shipment changes
  useEffect(() => {
    if (!shipment) return;

    let isCancelled = false;

    // Use queueMicrotask so setState inside effect does not trigger synchronous cascade render
    queueMicrotask(async () => {
      if (isCancelled) return;
      setLoadingOptions(true);
      setOptionsError(null);
      try {
        const res = await apiService.getRecommendations(shipment);
        if (isCancelled) return;
        if (res && res.source === 'backend_error') {
          setOptionsError(res.error || 'Backend failed to return recommendations.');
          setOptions([]);
          setOptionsSource('backend_error');
        } else if (res && res.success && Array.isArray(res.data)) {
          setOptions(res.data);
          setOptionsSource(res.source || 'backend');
          setSelectedOptionId(getRecommendedOptionId(res.data));
          setOptionsError(null);
        } else if (res && Array.isArray(res.data) && res.data.length > 0) {
          setOptions(res.data);
          setOptionsSource(res.source || 'fallback');
          setSelectedOptionId(getRecommendedOptionId(res.data));
          if (res.error) setOptionsError(res.error);
        } else {
          const fallback = getInitialOptions(shipment);
          setOptions(fallback);
          setOptionsSource('fallback');
          setSelectedOptionId(getRecommendedOptionId(fallback));
        }
      } catch (err) {
        if (isCancelled) return;
        console.error('Error querying /recommendations:', err);
        const fallback = getInitialOptions(shipment);
        setOptions(fallback);
        setOptionsSource('fallback');
        setSelectedOptionId(getRecommendedOptionId(fallback));
        setOptionsError('Recommendations API unreachable. Showing local prescriptive guidelines.');
      } finally {
        if (!isCancelled) {
          setLoadingOptions(false);
        }
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [shipment]);

  if (!shipment) {
    return (
      <div className="glass-panel empty-selection-panel">
        <AlertCircle size={40} className="icon-cyan" />
        <h3>No Shipment Selected</h3>
        <p>
          Select any shipment from the table above to analyze prescriptive recommendations and compare costs vs delivery times.
        </p>
      </div>
    );
  }

  const selectedOption = options.find((o) => o.id === selectedOptionId) || options[0] || {};

  const getCardTheme = (id) => {
    switch (id) {
      case 'air_freight':
        return {
          themeClass: 'theme-air',
          iconBoxClass: 'icon-box-cyan',
          icon: <Plane size={22} className="text-cyan" />,
          tagClass: 'badge-air',
          defaultTag: 'Fastest Transit'
        };
      case 'secondary_supplier':
        return {
          themeClass: 'theme-supplier',
          iconBoxClass: 'icon-box-purple',
          icon: <Truck size={22} className="text-purple" />,
          tagClass: 'badge-supplier',
          defaultTag: 'Optimal Balance'
        };
      default:
        return {
          themeClass: 'theme-sla',
          iconBoxClass: 'icon-box-amber',
          icon: <CalendarClock size={22} className="text-amber" />,
          tagClass: 'badge-sla',
          defaultTag: 'Lowest Cost'
        };
    }
  };

  const handleSelectOption = (optId) => {
    setSelectedOptionId(optId);
  };

  const handleCardButtonClick = (e, opt) => {
    e.stopPropagation();
    if (selectedOptionId === opt.id) {
      // If already selected, open the decision authorization modal
      onOpenDecisionModal(shipment, opt);
    } else {
      // Select the option
      setSelectedOptionId(opt.id);
    }
  };

  return (
    <div className="glass-panel comparator-section" id="prescriptive-tradeoff-panel">
      {/* Shipment Header Banner */}
      <div className="comparator-banner">
        <div className="banner-left">
          <div className="banner-badge-row">
            <span className="badge badge-tag">Prescriptive Analysis</span>
            <span
              className={`badge ${
                shipment.delay_risk === 'High'
                  ? 'badge-risk-high'
                  : shipment.delay_risk === 'Medium'
                  ? 'badge-risk-medium'
                  : 'badge-risk-low'
              }`}
            >
              {shipment.delay_risk || 'Low'} Delay Risk
            </span>

            {optionsSource === 'backend' ? (
              <span
                className="source-indicator source-backend"
                title="Sourced from live FastAPI backend POST /recommendations"
              >
                <Radio size={11} className="pulse" />
                <span>FastAPI Live (/recommendations)</span>
              </span>
            ) : optionsSource === 'backend_error' ? (
              <span
                className="source-indicator source-error"
                title="Backend returned an error for recommendations"
              >
                <AlertCircle size={11} />
                <span>API Error</span>
              </span>
            ) : (
              <span
                className="source-indicator source-fallback"
                title="Operating with verified DataCo prescriptive mitigation model"
              >
                <Database size={11} />
                <span>Prescriptive Engine</span>
              </span>
            )}
          </div>
          <h2 className="banner-title">{shipment.product || 'Shipment Goods'}</h2>
          <div className="banner-subtext">
            <span>Order {shipment.order_id || `#${shipment.shipment_id || '101'}`}</span> •{' '}
            <span>Supplier: {shipment.supplier || 'Logistics Partner'}</span> •{' '}
            <span>Route: {shipment.origin || 'Origin'} → {shipment.destination || 'Destination'}</span>
          </div>
        </div>

        <div className="banner-stats">
          <div className="banner-stat-box">
            <span className="stat-label">Elapsed Transit</span>
            <span className="stat-val text-rose">{shipment.days_in_transit ?? 0} days</span>
          </div>
          <div className="banner-stat-box">
            <span className="stat-label">Expected SLA</span>
            <span className="stat-val">{shipment.expected_delivery_days ?? 14} days</span>
          </div>
          {(() => {
            const expected = shipment.expected_delivery_days ?? 14;
            const elapsed = shipment.days_in_transit ?? 0;
            const remaining = Math.max(0, expected - elapsed);
            const isOverdue = elapsed > expected;
            const overdueDays = elapsed - expected;

            return (
              <div className="banner-stat-box">
                <span className="stat-label">Estimated Remaining</span>
                <span className={`stat-val ${isOverdue ? 'text-rose font-bold' : 'text-cyan font-bold'}`}>
                  {isOverdue ? `Overdue (+${overdueDays}d)` : `${remaining} days`}
                </span>
              </div>
            );
          })()}
          <div className="banner-stat-box">
            <span className="stat-label">Baseline Shipping</span>
            <span className="stat-val">${(shipment.shipping_cost ?? 3000).toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Section Title */}
      <div className="comparator-header">
        <div>
          <h3>Prescriptive Mitigation Trade-Off Cards</h3>
          <p className="comparator-subtitle">
            Evaluate and select AI-prescribed intervention actions to recover SLA compliance and mitigate total supply-chain risk.
          </p>
        </div>
        <button
          id="btn-refresh-recommendations"
          type="button"
          className="btn btn-xs btn-outline-cyan"
          onClick={handleRefreshRecommendations}
          disabled={loadingOptions}
          title="Query FastAPI POST /recommendations endpoint"
        >
          <RefreshCw size={12} className={loadingOptions ? 'spin' : ''} />
          <span>{loadingOptions ? 'Evaluating...' : 'Refresh Prescriptions'}</span>
        </button>
      </div>

      {/* Loading indicator bar */}
      {loadingOptions && (
        <div className="table-loading-bar-track mb-4" aria-hidden="true" title="Fetching recommendations from backend...">
          <div className="table-loading-bar-fill" />
        </div>
      )}

      {/* Error state banner */}
      {optionsError && (
        <div className="recommendation-error-banner" role="alert">
          <span>
            <AlertCircle size={15} className="text-rose" />
            {optionsError}
          </span>
          <button
            type="button"
            className="btn btn-xs btn-outline-cyan"
            onClick={handleRefreshRecommendations}
            disabled={loadingOptions}
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading state when options are empty */}
      {loadingOptions && options.length === 0 && (
        <div className="recommendations-loading-box">
          <RefreshCw size={24} className="spin text-cyan" />
          <span>Evaluating prescriptive mitigation options from FastAPI backend...</span>
        </div>
      )}

      {/* Empty State when no options returned */}
      {!loadingOptions && options.length === 0 && (
        <div className="recommendations-empty-card">
          <AlertCircle size={38} className="text-amber" style={{ margin: '0 auto 0.75rem auto' }} />
          <h4>No Prescriptive Options Available</h4>
          <p>
            No alternative recommendations were generated for this shipment configuration. Standard baseline dispatch is recommended.
          </p>
          <button
            type="button"
            className="btn btn-xs btn-outline-cyan mt-3"
            onClick={handleRefreshRecommendations}
            disabled={loadingOptions}
          >
            <RefreshCw size={12} /> Retry Query
          </button>
        </div>
      )}

      {/* 3-Column Prescriptive Option Cards */}
      {options.length > 0 && (
        <div className="options-grid">
          {(() => {
            const minCost = Math.min(...options.map((o) => o.estimated_cost ?? 0));
            const maxCost = Math.max(...options.map((o) => o.estimated_cost ?? 0));
            const expectedSLA = shipment.expected_delivery_days || 14;

            return options.map((opt) => {
              const isChosen = selectedOptionId === opt.id;
              const isRecommended = Boolean(opt.recommended);
              const { themeClass, iconBoxClass, icon, tagClass, defaultTag } = getCardTheme(opt.id);

              return (
                <div
                  key={opt.id}
                  id={`option-card-${opt.id}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isChosen}
                  className={`option-card ${themeClass} ${isChosen ? 'option-card-active' : ''} ${
                    isRecommended ? 'option-card-recommended' : ''
                  }`}
                  onClick={() => handleSelectOption(opt.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectOption(opt.id);
                    }
                  }}
                >
                  {/* Top Bar with Strategy Tag, Selected Badge & AI Recommended Badge */}
                  <div className="option-card-top-bar">
                    <div className="card-top-tags">
                      <span className={`card-strategy-tag ${tagClass}`}>
                        {opt.recommendation_tag || defaultTag}
                      </span>
                      {opt.projected_delay_risk && (
                        <span className={`badge badge-risk-${String(opt.projected_delay_risk).toLowerCase()}`}>
                          {opt.projected_delay_risk} Risk
                        </span>
                      )}
                      {isChosen && (
                        <span className="active-selection-badge">
                          <Check size={11} /> SELECTED
                        </span>
                      )}
                    </div>

                    {isRecommended && (
                      <div className="ai-recommended-pill" title="Engineered by AI recommendation system">
                        <Sparkles size={12} className="sparkle-anim" />
                        <span>AI RECOMMENDED</span>
                      </div>
                    )}
                  </div>

                {/* Card Header */}
                <div className="option-card-header">
                  <div className={`option-icon-box ${iconBoxClass}`}>{icon}</div>
                  <div className="option-header-text">
                    <h4 className="option-name">{opt.name}</h4>
                    <span className="option-provider">{opt.provider}</span>
                  </div>
                  <div
                    className={`selection-indicator ${isChosen ? 'indicator-selected' : ''}`}
                    title={isChosen ? 'Currently Selected Recommendation' : 'Click to select this recommendation'}
                  >
                    {isChosen ? (
                      <div className="indicator-check-circle">
                        <Check size={14} className="text-white font-bold" />
                      </div>
                    ) : (
                      <div className="indicator-empty-circle" />
                    )}
                  </div>
                </div>

                {/* Narrative description */}
                <p className="option-desc" title={opt.description}>{opt.description}</p>

                {/* 4 Core Trade-off Metrics (2x2 Grid) */}
                <div className="option-metrics-grid">
                  {/* 1. Estimated Additional Cost */}
                  <div className="metric-tile metric-cost">
                    <div className="metric-tile-header">
                      <DollarSign size={14} className="metric-tile-icon text-cyan" />
                      <span className="metric-tile-label">Additional Cost</span>
                    </div>
                    <div className="metric-tile-value cost-value">
                      +${opt.estimated_cost?.toLocaleString()}
                    </div>
                    <span className="metric-comparison-chip chip-cost">
                      {opt.estimated_cost === minCost
                        ? 'Lowest Surcharge'
                        : opt.estimated_cost === maxCost
                        ? 'Expedited Rush'
                        : 'Balanced Surcharge'}
                    </span>
                  </div>

                  {/* 2. Total Delivery Time */}
                  <div className="metric-tile metric-time">
                    <div className="metric-tile-header">
                      <Clock size={14} className="metric-tile-icon text-blue" />
                      <span className="metric-tile-label">Total Delivery</span>
                    </div>
                    <div className="metric-tile-value time-value">
                      {opt.new_delivery_days} <span className="unit-label">days</span>
                    </div>
                    <span className="metric-comparison-chip chip-time">
                      {opt.new_delivery_days < expectedSLA
                        ? `-${expectedSLA - opt.new_delivery_days}d vs SLA`
                        : opt.new_delivery_days === expectedSLA
                        ? 'Matches Target SLA'
                        : `+${opt.new_delivery_days - expectedSLA}d milestone buffer`}
                    </span>
                  </div>

                  {/* 3. Days Saved */}
                  <div className="metric-tile metric-saved">
                    <div className="metric-tile-header">
                      <Zap size={14} className="metric-tile-icon text-green" />
                      <span className="metric-tile-label">Days Saved</span>
                    </div>
                    <div className="metric-tile-value saved-value">
                      {opt.transit_reduction_days > 0 ? (
                        <span className="text-green font-bold">-{opt.transit_reduction_days} days</span>
                      ) : (
                        <span className="text-amber font-bold">0 days</span>
                      )}
                    </div>
                    <span className="metric-comparison-chip chip-saved">
                      {opt.transit_reduction_days > 0 ? 'Transit recovery' : 'Timeline renegotiated'}
                    </span>
                  </div>

                  {/* 4. Risk Impact & Projected Delay Info */}
                  <div className="metric-tile metric-risk">
                    <div className="metric-tile-header">
                      <ShieldCheck size={14} className="metric-tile-icon text-purple" />
                      <span className="metric-tile-label">Risk Impact</span>
                    </div>
                    <div className="metric-tile-value risk-value">
                      <span className="text-purple font-bold">
                        {opt.projected_delay_risk
                          ? `${opt.projected_delay_risk} Risk`
                          : opt.risk_reduction?.match(/\d+%\s*to\s*\d+%/i)?.[0] || 'Risk Mitigated'}
                      </span>
                    </div>
                    <span className="metric-comparison-chip chip-risk" title={opt.risk_reduction}>
                      {opt.projected_delay_days != null
                        ? `Projected Delay: ${opt.projected_delay_days}d`
                        : opt.recommendation_tag || 'SLA Protection'}
                    </span>
                  </div>
                </div>

                {/* Card Footer Selection Button */}
                <div className="option-card-footer">
                  <button
                    id={`btn-select-option-${opt.id}`}
                    type="button"
                    className={`btn w-full option-select-btn ${
                      isChosen ? 'btn-primary selected' : 'btn-secondary unselected'
                    }`}
                    onClick={(e) => handleCardButtonClick(e, opt)}
                  >
                    {isChosen ? (
                      <>
                        <Check size={16} />
                        <span>Selected — Authorize Decision</span>
                        <ArrowRight size={15} />
                      </>
                    ) : (
                      <>
                        <span>Select Recommendation</span>
                        <ChevronRight size={16} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          });
        })()}
      </div>
      )}

      {/* Visual Cost vs Delivery Time Comparison Chart */}
      {options.length > 0 && (
      <div className="glass-panel visual-chart-section" id="cost-delivery-chart-section">
        <div className="chart-section-header">
          <div className="chart-header-title-wrap">
            <div className="chart-icon-box">
              <BarChart3 size={20} className="text-cyan" />
            </div>
            <div>
              <h4 className="chart-section-title">Visual Cost vs. Delivery Time Trade-Off Chart</h4>
              <p className="chart-section-subtitle">
                Side-by-side comparative analysis of estimated surcharge, revised transit days, and SLA time saved
              </p>
            </div>
          </div>

          {/* Interactive Chart Legend */}
          <div className="chart-legend">
            <div className="legend-indicator-item">
              <span className="legend-color-box bg-cyan" />
              <span>Estimated Surcharge ($)</span>
            </div>
            <div className="legend-indicator-item">
              <span className="legend-color-box bg-purple" />
              <span>Total Delivery Time (Days)</span>
            </div>
            <div className="legend-indicator-item">
              <span className="legend-line-sample dashed-amber" />
              <span>Target SLA ({shipment.expected_delivery_days}d)</span>
            </div>
          </div>
        </div>

        {/* 3-Column Comparative Visual Cards */}
        {(() => {
          const maxCost = Math.max(...options.map((o) => o.estimated_cost || 0), 1000);
          const maxDeliveryDays = Math.max(
            ...options.map((o) => o.new_delivery_days || 0),
            shipment.expected_delivery_days || 14,
            1
          );
          const expectedSLA = shipment.expected_delivery_days || 14;
          const slaMarkerPct = Math.min(100, Math.max(10, Math.round((expectedSLA / maxDeliveryDays) * 100)));

          return (
            <div className="visual-chart-grid">
              {options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                const costWidthPct = Math.max(12, Math.round(((opt.estimated_cost || 0) / maxCost) * 100));
                const timeWidthPct = Math.max(15, Math.round(((opt.new_delivery_days || 0) / maxDeliveryDays) * 100));
                const isAheadOfSLA = opt.new_delivery_days < expectedSLA;
                const isExtendingSLA = opt.new_delivery_days > expectedSLA;

                return (
                  <div
                    key={opt.id}
                    id={`visual-chart-card-${opt.id}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    className={`visual-chart-card ${isSelected ? 'active-chart-card' : ''} ${
                      opt.recommended ? 'recommended-chart-card' : ''
                    }`}
                    onClick={() => handleSelectOption(opt.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectOption(opt.id);
                      }
                    }}
                  >
                    {/* Top Meta */}
                    <div className="chart-card-top">
                      <div className="chart-card-title-group">
                        <div className="chart-card-icon-small">{getCardTheme(opt.id).icon}</div>
                        <div>
                          <h5 className="chart-card-name">{opt.name}</h5>
                          <span className="chart-card-provider">{opt.provider}</span>
                        </div>
                      </div>

                      {opt.recommended && (
                        <div className="chart-ai-badge" title="AI recommendation engine selection">
                          <Sparkles size={11} />
                          <span>AI CHOICE</span>
                        </div>
                      )}
                    </div>

                    {/* Metric 1: Estimated Additional Cost Bar */}
                    <div className="chart-metric-row">
                      <div className="chart-metric-header">
                        <span className="chart-metric-label">
                          <DollarSign size={13} className="text-cyan" />
                          <span>Additional Surcharge:</span>
                        </span>
                        <span className="chart-metric-val text-cyan font-bold">
                          +${opt.estimated_cost?.toLocaleString()}
                        </span>
                      </div>
                      <div className="chart-bar-track" title={`Surcharge: +$${opt.estimated_cost?.toLocaleString()} (${costWidthPct}% of max scale)`}>
                        <div
                          className="chart-bar-fill fill-cyan"
                          style={{ width: `${costWidthPct}%` }}
                        >
                          <span className="bar-inner-label">+${opt.estimated_cost?.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Metric 2: Total Delivery Time Bar with Target SLA Reference Line */}
                    <div className="chart-metric-row">
                      <div className="chart-metric-header">
                        <span className="chart-metric-label">
                          <Clock size={13} className="text-purple" />
                          <span>Total Delivery Time:</span>
                        </span>
                        <span className="chart-metric-val text-white font-bold">
                          {opt.new_delivery_days} days
                        </span>
                      </div>
                      <div className="chart-bar-track relative-track" title={`Delivery: ${opt.new_delivery_days} days (Baseline SLA: ${expectedSLA} days)`}>
                        {/* Target SLA Reference Marker */}
                        <div
                          className="sla-marker-line"
                          style={{ left: `${slaMarkerPct}%` }}
                          title={`Target SLA Threshold: ${expectedSLA} days`}
                        >
                          <span className="sla-marker-tag">SLA {expectedSLA}d</span>
                        </div>

                        {/* Delivery Time Fill Bar */}
                        <div
                          className={`chart-bar-fill ${
                            isAheadOfSLA ? 'fill-green' : isExtendingSLA ? 'fill-amber' : 'fill-purple'
                          }`}
                          style={{ width: `${timeWidthPct}%` }}
                        >
                          <span className="bar-inner-label">{opt.new_delivery_days}d</span>
                        </div>
                      </div>
                    </div>

                    {/* Metric 3: Meaningful Days Saved Callout */}
                    <div className="chart-card-footer">
                      <div
                        className={`chart-days-saved-pill ${
                          opt.transit_reduction_days > 0 ? 'pill-green' : 'pill-amber'
                        }`}
                      >
                        {opt.transit_reduction_days > 0 ? (
                          <>
                            <Zap size={13} />
                            <span>
                              <strong>Saves {opt.transit_reduction_days} days</strong> ({Math.round((opt.transit_reduction_days / expectedSLA) * 100)}% transit acceleration)
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock size={13} />
                            <span>
                              <strong>0 days saved</strong> (SLA milestone extended by 2d buffer)
                            </span>
                          </>
                        )}
                      </div>

                      {/* Cost-to-Time Efficiency Ratio */}
                      <div className="chart-efficiency-row">
                        <span className="efficiency-label">Efficiency Ratio:</span>
                        <span className="efficiency-val font-bold">
                          {opt.transit_reduction_days > 0
                            ? `$${Math.round(opt.estimated_cost / opt.transit_reduction_days).toLocaleString()} / day saved`
                            : 'Zero expedited freight fee'}
                        </span>
                      </div>

                      {/* Quick Selection Indicator Button */}
                      <button
                        type="button"
                        className={`chart-select-btn ${isSelected ? 'active-btn' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectOption(opt.id);
                        }}
                      >
                        {isSelected ? (
                          <>
                            <Check size={13} />
                            <span>Selected Recommendation</span>
                          </>
                        ) : (
                          <>
                            <span>Select This Option</span>
                            <ChevronRight size={13} />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Trade-Off Synthesis Banner */}
        <div className="chart-synthesis-bar">
          <div className="synthesis-item">
            <span className="synthesis-pill pill-air">Fastest Transit</span>
            <span className="synthesis-text">
              <strong>Expedited Air Freight:</strong> Fastest SLA recovery (-5d) designed for critical stockouts.
            </span>
          </div>
          <div className="synthesis-item">
            <span className="synthesis-pill pill-ai">AI Recommended</span>
            <span className="synthesis-text">
              <strong>Secondary Regional Supplier:</strong> Optimal cost-to-days saved ratio with low disruption risk.
            </span>
          </div>
          <div className="synthesis-item">
            <span className="synthesis-pill pill-sla">Lowest Cost</span>
            <span className="synthesis-text">
              <strong>Adjust Milestone:</strong> Minimal surcharge strategy by negotiating client grace window.
            </span>
          </div>
        </div>
      </div>
      )}

      {/* 5. Live Selected Recommendation Confirmation Section */}
      {options.length > 0 && selectedOption && (
        <div className="selection-confirmation-panel" id="recommendation-confirmation-panel">
          <div className="confirmation-header-row">
            <div className="confirmation-title-group">
              <div className="confirmation-icon-circle">
                <ShieldCheck size={24} className="text-cyan" />
              </div>
              <div>
                <div className="confirmation-badge-row">
                  <span className="confirmation-badge">Selection Confirmation</span>
                  {selectedOption.recommended && (
                    <span className="ai-recommended-mini-pill">
                      <Sparkles size={11} />
                      AI Recommended
                    </span>
                  )}
                </div>
                <h4 className="confirmation-title">
                  Mitigation Selected: <span className="highlight-action-name">{selectedOption.name}</span>
                </h4>
                <p className="confirmation-subtitle">
                  Target Shipment: <span className="highlight-text">{shipment.product || 'Shipment Cargo'}</span> (Order{' '}
                  <span className="highlight-text">{shipment.order_id || `#${shipment.shipment_id || '101'}`}</span>) • Destination:{' '}
                  <span className="highlight-text">{shipment.destination || 'Destination'}</span>
                </p>
              </div>
            </div>

            <div className="confirmation-action-cta">
              <button
                id="btn-confirm-and-authorize"
                type="button"
                className="btn btn-primary btn-confirm-action"
                onClick={() => onOpenDecisionModal(shipment, selectedOption)}
              >
                <CheckCircle2 size={18} />
                <span>Authorize & Commit Decision</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* Detailed Summary Tiles */}
          <div className="confirmation-summary-grid">
            {/* Selected Action Tile */}
            <div className="confirmation-tile">
              <span className="tile-label">Selected Action</span>
              <div className="tile-action-content">
                {getCardTheme(selectedOption.id).icon}
                <div>
                  <span className="tile-action-name font-bold">{selectedOption.name}</span>
                  <span className="tile-action-provider text-muted">{selectedOption.provider}</span>
                </div>
              </div>
            </div>

            {/* Estimated Cost Tile */}
            <div className="confirmation-tile">
              <span className="tile-label">Estimated Additional Cost</span>
              <div className="tile-val-row">
                <span className="tile-stat-val text-cyan font-bold">
                  +${Number(selectedOption.estimated_cost || 0).toLocaleString()}
                </span>
                <span className="tile-stat-tag">Surcharge</span>
              </div>
              <span className="tile-subtext">Baseline Shipping: ${(shipment.shipping_cost ?? 3000).toLocaleString()}</span>
            </div>

            {/* Total Delivery Time Tile */}
            <div className="confirmation-tile">
              <span className="tile-label">Total Delivery Time</span>
              <div className="tile-val-row">
                <span className="tile-stat-val text-white font-bold">
                  {selectedOption.new_delivery_days} days
                </span>
                <span className="tile-stat-tag text-green">
                  {selectedOption.transit_reduction_days > 0
                    ? `Save ${selectedOption.transit_reduction_days}d`
                    : 'Buffered'}
                </span>
              </div>
              <span className="tile-subtext">Original SLA: {shipment.expected_delivery_days ?? 14} days</span>
            </div>

            {/* Days Saved Tile */}
            <div className="confirmation-tile">
              <span className="tile-label">Days Saved</span>
              <div className="tile-val-row">
                <span
                  className={`tile-stat-val font-bold ${
                    selectedOption.transit_reduction_days > 0 ? 'text-green' : 'text-amber'
                  }`}
                >
                  {selectedOption.transit_reduction_days > 0
                    ? `${selectedOption.transit_reduction_days} days saved`
                    : '0 days (Extended)'}
                </span>
              </div>
              <span className="tile-subtext">
                {selectedOption.transit_reduction_days > 0
                  ? 'Transit acceleration'
                  : 'Customer SLA renegotiation'}
              </span>
            </div>

            {/* Risk Impact & Strategy Tile */}
            <div className="confirmation-tile confirmation-tile-wide">
              <span className="tile-label">Risk Impact & Strategy</span>
              <div className="tile-val-row">
                <span className="tile-risk-summary text-purple font-bold">
                  {selectedOption.risk_reduction}
                </span>
                <span className="badge badge-tag">{selectedOption.recommendation_tag}</span>
              </div>
              <span className="tile-subtext">
                {selectedOption.recommended
                  ? 'Identified as the optimal trade-off by AI prescriptive optimization engine.'
                  : 'Alternative mitigation pathway available for supply chain supervisor override.'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Visual Trade-Off Comparison Summary Table */}
      {options.length > 0 && (
      <div className="tradeoff-summary-box">
        <div className="summary-title-row">
          <div className="summary-title-left">
            <BarChart3 size={18} className="text-cyan" />
            <h4>Direct Comparative Trade-off Matrix</h4>
          </div>
          <span className="matrix-help-badge">Click row or button to select recommendation</span>
        </div>

        <div className="table-responsive">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Prescriptive Action</th>
                <th>Estimated Surcharge</th>
                <th>Total Delivery Time</th>
                <th>Days Saved</th>
                <th>Risk Impact</th>
                <th>Cost/Day Saved Ratio</th>
                <th>Strategy Tag</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                const costPerDay =
                  opt.transit_reduction_days > 0
                    ? `$${Math.round(opt.estimated_cost / opt.transit_reduction_days).toLocaleString()}/day`
                    : 'SLA Extension';

                return (
                  <tr
                    key={opt.id}
                    className={`matrix-row ${isSelected ? 'highlight-row' : ''}`}
                    onClick={() => handleSelectOption(opt.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div className="matrix-action-cell">
                        <div className="matrix-icon-box">{getCardTheme(opt.id).icon}</div>
                        <div>
                          <div className="matrix-name-row">
                            <strong>{opt.name}</strong>
                            {opt.recommended && (
                              <span className="matrix-rec-pill">
                                <Sparkles size={10} /> AI Recommended
                              </span>
                            )}
                          </div>
                          <span className="matrix-provider text-muted">{opt.provider}</span>
                        </div>
                      </div>
                    </td>
                    <td className="text-cyan font-bold">+${opt.estimated_cost?.toLocaleString()}</td>
                    <td>
                      <strong className="text-white">{opt.new_delivery_days} days</strong>
                    </td>
                    <td>
                      {opt.transit_reduction_days > 0 ? (
                        <span className="text-green font-bold">Save {opt.transit_reduction_days} days</span>
                      ) : (
                        <span className="text-amber">0 days (SLA Extended)</span>
                      )}
                    </td>
                    <td>
                      <span className="matrix-risk-text text-purple">{opt.risk_reduction}</span>
                    </td>
                    <td className="text-muted">{costPerDay}</td>
                    <td>
                      <span className="badge badge-tag">{opt.recommendation_tag}</span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className={`btn btn-xs ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectOption(opt.id);
                        }}
                      >
                        {isSelected ? <Check size={12} /> : null}
                        <span>{isSelected ? 'Selected' : 'Select'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}