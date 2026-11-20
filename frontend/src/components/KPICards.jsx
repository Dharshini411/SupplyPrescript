import React, { useState, useMemo } from 'react';
import {
  Package,
  AlertTriangle,
  DollarSign,
  CheckCircle2,
  TrendingUp,
  ArrowUpRight,
  ShieldAlert,
  PieChart,
  ShieldCheck,
  Activity
} from 'lucide-react';

export default function KPICards({ shipments = [], decisions = [], outcomes = [], loading = false }) {
  const [activeSegment, setActiveSegment] = useState(null);

  const isInitialLoading = loading && shipments.length === 0;

  // Memoize metric calculations to avoid re-renders when hovering/interacting with chart segments
  const metrics = useMemo(() => {
    const totalShipments = shipments.length;
    const highRiskShipments = shipments.filter((s) => String(s?.delay_risk || '').toLowerCase() === 'high');
    const mediumRiskShipments = shipments.filter((s) => String(s?.delay_risk || '').toLowerCase() === 'medium');
    const lowRiskShipments = shipments.filter((s) => {
      const r = String(s?.delay_risk || '').toLowerCase();
      return r === 'low' || (r !== 'high' && r !== 'medium');
    });

    const highRiskCount = highRiskShipments.length;
    const mediumRiskCount = mediumRiskShipments.length;
    const lowRiskCount = lowRiskShipments.length;

    const highRiskPct = totalShipments ? Math.round((highRiskCount / totalShipments) * 100) : 0;
    const mediumRiskPct = totalShipments ? Math.round((mediumRiskCount / totalShipments) * 100) : 0;
    const lowRiskPct = totalShipments ? Math.max(0, 100 - highRiskPct - mediumRiskPct) : 0;

    // Financial Exposure calculations with safe numerical parsing
    const totalExposure = shipments.reduce(
      (acc, curr) => acc + (Number(curr?.order_value) || (Number(curr?.shipping_cost) ? Number(curr.shipping_cost) * 12 : 0)),
      0
    );

    const highRiskExposure = highRiskShipments.reduce(
      (acc, curr) => acc + (Number(curr?.order_value) || (Number(curr?.shipping_cost) ? Number(curr.shipping_cost) * 12 : 0)),
      0
    );

    const mediumRiskExposure = mediumRiskShipments.reduce(
      (acc, curr) => acc + (Number(curr?.order_value) || (Number(curr?.shipping_cost) ? Number(curr.shipping_cost) * 12 : 0)),
      0
    );

    const lowRiskExposure = lowRiskShipments.reduce(
      (acc, curr) => acc + (Number(curr?.order_value) || (Number(curr?.shipping_cost) ? Number(curr.shipping_cost) * 12 : 0)),
      0
    );

    const riskExposurePct = totalExposure ? Math.round((highRiskExposure / totalExposure) * 100) : 0;
    const mediumExposurePct = totalExposure ? Math.round((mediumRiskExposure / totalExposure) * 100) : 0;
    const lowExposurePct = totalExposure ? Math.max(0, 100 - riskExposurePct - mediumExposurePct) : 0;

    const decisionsCount = decisions.length;
    const outcomesCount = outcomes.length;
    const prescriptionCoveragePct = highRiskCount
      ? Math.min(100, Math.round((decisionsCount / highRiskCount) * 100))
      : 100;

    // Native SVG Donut parameters
    const radius = 44;
    const circumference = 2 * Math.PI * radius; // ~276.46
    const gap = totalShipments > 1 ? 2.5 : 0;

    const highStroke = totalShipments ? Math.max(0, (highRiskCount / totalShipments) * circumference - gap) : 0;
    const mediumStroke = totalShipments ? Math.max(0, (mediumRiskCount / totalShipments) * circumference - gap) : 0;
    const lowStroke = totalShipments ? Math.max(0, (lowRiskCount / totalShipments) * circumference - gap) : 0;

    const highOffset = 0;
    const mediumOffset = -(highStroke + gap);
    const lowOffset = -(highStroke + gap + mediumStroke + gap);

    return {
      totalShipments,
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      highRiskPct,
      mediumRiskPct,
      lowRiskPct,
      totalExposure,
      highRiskExposure,
      mediumRiskExposure,
      lowRiskExposure,
      riskExposurePct,
      mediumExposurePct,
      lowExposurePct,
      decisionsCount,
      prescriptionCoveragePct,
      radius,
      circumference,
      highStroke,
      mediumStroke,
      lowStroke,
      highOffset,
      mediumOffset,
      lowOffset,
      outcomesCount
    };
  }, [shipments, decisions, outcomes]);

  const {
    totalShipments,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    highRiskPct,
    mediumRiskPct,
    lowRiskPct,
    totalExposure,
    highRiskExposure,
    mediumRiskExposure,
    lowRiskExposure,
    riskExposurePct,
    mediumExposurePct,
    lowExposurePct,
    decisionsCount,
    outcomesCount,
    prescriptionCoveragePct,
    radius,
    circumference,
    highStroke,
    mediumStroke,
    lowStroke,
    highOffset,
    mediumOffset,
    lowOffset
  } = metrics;

  const formatCurrency = (val) => {
    if (val >= 1000000) return `$${(val / 1000000).toFixed(2)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(1)}k`;
    return `$${val.toLocaleString()}`;
  };

  return (
    <section className="kpi-section" aria-label="Key Performance Indicators and Risk Visualizations">
      {/* 1. Top 4 KPI Summary Cards with Meaningful Trend Indicators */}
      <div className="kpi-grid">
        {/* KPI 1: Active Shipments */}
        <div className="glass-panel kpi-card kpi-card-cyan">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper cyan">
              <Package size={20} />
            </div>
            <span className="kpi-pill cyan">Live Pipeline</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Active Shipments</span>
            <div className="kpi-value-row">
              <span className={`kpi-value ${isInitialLoading ? 'kpi-loading-shimmer' : ''}`}>
                {isInitialLoading ? '—' : totalShipments}
              </span>
              <span className="kpi-unit">orders</span>
            </div>
            {/* Meaningful Trend Indicator */}
            <div className="kpi-trend trend-cyan" title="All shipments monitored with live transit telemetry">
              <TrendingUp size={12} />
              <span>100% active pipeline tracking</span>
            </div>
            <span className="kpi-subtext">Global transit orders in progress</span>
          </div>
        </div>

        {/* KPI 2: High Delay Risk */}
        <div className="glass-panel kpi-card kpi-card-rose highlight-danger">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper rose">
              <AlertTriangle size={20} />
            </div>
            <span className="kpi-pill rose">{mediumRiskCount} Warning</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">High Delay Risk</span>
            <div className="kpi-value-row">
              <span className={`kpi-value text-rose ${isInitialLoading ? 'kpi-loading-shimmer' : ''}`}>
                {isInitialLoading ? '—' : highRiskCount}
              </span>
              <span className="kpi-unit">critical</span>
            </div>
            {/* Meaningful Trend Indicator */}
            <div className="kpi-trend trend-rose" title={`${highRiskPct}% of all active shipments exceed acceptable delay risk thresholds`}>
              <ArrowUpRight size={12} />
              <span>{highRiskPct}% of total orders at risk</span>
            </div>
            <span className="kpi-subtext">Requires immediate prescriptive intervention</span>
          </div>
        </div>

        {/* KPI 3: Value at Delay Risk */}
        <div className="glass-panel kpi-card kpi-card-amber highlight-amber">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper amber">
              <DollarSign size={20} />
            </div>
            <span className="kpi-pill amber">Critical SLA</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Value at Delay Risk</span>
            <div className="kpi-value-row">
              <span className={`kpi-value text-amber ${isInitialLoading ? 'kpi-loading-shimmer' : ''}`}>
                {isInitialLoading ? '—' : formatCurrency(highRiskExposure)}
              </span>
            </div>
            {/* Meaningful Trend Indicator */}
            <div className="kpi-trend trend-amber" title={`${riskExposurePct}% of total financial exposure is concentrated in high-risk shipments`}>
              <ShieldAlert size={12} />
              <span>{riskExposurePct}% of {formatCurrency(totalExposure)} total exposure</span>
            </div>
            <span className="kpi-subtext">Direct exposure across high-risk orders</span>
          </div>
        </div>

        {/* KPI 4: Prescriptions Applied */}
        <div className="glass-panel kpi-card kpi-card-purple highlight-purple">
          <div className="kpi-card-header">
            <div className="kpi-icon-wrapper purple">
              <CheckCircle2 size={20} />
            </div>
            <span className="kpi-pill purple">Closed-Loop</span>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Prescriptions Applied</span>
            <div className="kpi-value-row">
              <span className={`kpi-value text-purple ${isInitialLoading ? 'kpi-loading-shimmer' : ''}`}>
                {isInitialLoading ? '—' : decisionsCount}
              </span>
              <span className="kpi-unit">authorized</span>
            </div>
            {/* Meaningful Trend Indicator */}
            <div className="kpi-trend trend-purple" title="Prescriptive mitigation coverage against high-risk bottlenecks">
              <ShieldCheck size={12} />
              <span>{prescriptionCoveragePct}% high-risk mitigated</span>
            </div>
            <span className="kpi-subtext">
              {outcomesCount > 0
                ? `${decisionsCount} committed • ${outcomesCount} verified outcomes`
                : 'Decisions committed & audit-tracked'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Responsive Risk Distribution & Total Shipment Exposure Command Center */}
      <div className="glass-panel risk-analytics-panel" id="risk-distribution-dashboard">
        {/* Left Column: Responsive Risk Distribution Chart */}
        <div className="chart-column">
          <div className="analytics-card-header">
            <div className="header-title-wrap">
              <div className="analytics-icon-badge cyan">
                <PieChart size={18} />
              </div>
              <div>
                <h4 className="analytics-title">Shipment Risk Distribution</h4>
                <p className="analytics-subtitle">Breakdown of active pipeline by delay risk severity</p>
              </div>
            </div>
            <span className="analytics-tag">
              <Activity size={12} className="text-cyan pulse" />
              <span>ML Predictive Model</span>
            </span>
          </div>

          <div className="donut-chart-container">
            {/* Native Lightweight SVG Donut Chart */}
            <div className="donut-wrapper">
              <svg viewBox="0 0 120 120" className="donut-svg" role="img" aria-label="Risk Distribution Donut Chart">
                {/* Background Ring */}
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  className="donut-bg-circle"
                  strokeWidth="14"
                  fill="none"
                />

                {/* High Risk Segment (Rose) */}
                {highStroke > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    className={`donut-segment seg-high ${activeSegment === 'High' ? 'segment-active' : ''}`}
                    strokeWidth={activeSegment === 'High' ? '17' : '14'}
                    strokeDasharray={`${highStroke} ${circumference - highStroke}`}
                    strokeDashoffset={highOffset}
                    transform="rotate(-90 60 60)"
                    fill="none"
                    onMouseEnter={() => setActiveSegment('High')}
                    onMouseLeave={() => setActiveSegment(null)}
                  />
                )}

                {/* Medium Risk Segment (Amber) */}
                {mediumStroke > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    className={`donut-segment seg-medium ${activeSegment === 'Medium' ? 'segment-active' : ''}`}
                    strokeWidth={activeSegment === 'Medium' ? '17' : '14'}
                    strokeDasharray={`${mediumStroke} ${circumference - mediumStroke}`}
                    strokeDashoffset={mediumOffset}
                    transform="rotate(-90 60 60)"
                    fill="none"
                    onMouseEnter={() => setActiveSegment('Medium')}
                    onMouseLeave={() => setActiveSegment(null)}
                  />
                )}

                {/* Low Risk Segment (Emerald) */}
                {lowStroke > 0 && (
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    className={`donut-segment seg-low ${activeSegment === 'Low' ? 'segment-active' : ''}`}
                    strokeWidth={activeSegment === 'Low' ? '17' : '14'}
                    strokeDasharray={`${lowStroke} ${circumference - lowStroke}`}
                    strokeDashoffset={lowOffset}
                    transform="rotate(-90 60 60)"
                    fill="none"
                    onMouseEnter={() => setActiveSegment('Low')}
                    onMouseLeave={() => setActiveSegment(null)}
                  />
                )}

                {/* Center Label */}
                <text x="60" y="55" textAnchor="middle" className="donut-center-number">
                  {totalShipments}
                </text>
                <text x="60" y="70" textAnchor="middle" className="donut-center-label">
                  ORDERS
                </text>
              </svg>
            </div>

            {/* Interactive Donut Legend Cards */}
            <div className="donut-legend-list">
              {/* High Risk Item */}
              <div
                className={`legend-card legend-high ${activeSegment === 'High' ? 'active' : ''}`}
                onMouseEnter={() => setActiveSegment('High')}
                onMouseLeave={() => setActiveSegment(null)}
              >
                <div className="legend-indicator dot-rose" />
                <div className="legend-info">
                  <div className="legend-row">
                    <span className="legend-name">High Risk</span>
                    <span className="legend-val text-rose font-bold">
                      {highRiskCount} <span className="legend-pct">({highRiskPct}%)</span>
                    </span>
                  </div>
                  <span className="legend-caption">Late delivery threat / SLA penalty risk</span>
                </div>
              </div>

              {/* Medium Risk Item */}
              <div
                className={`legend-card legend-medium ${activeSegment === 'Medium' ? 'active' : ''}`}
                onMouseEnter={() => setActiveSegment('Medium')}
                onMouseLeave={() => setActiveSegment(null)}
              >
                <div className="legend-indicator dot-amber" />
                <div className="legend-info">
                  <div className="legend-row">
                    <span className="legend-name">Medium Risk</span>
                    <span className="legend-val text-amber font-bold">
                      {mediumRiskCount} <span className="legend-pct">({mediumRiskPct}%)</span>
                    </span>
                  </div>
                  <span className="legend-caption">Approaching delivery deadline</span>
                </div>
              </div>

              {/* Low Risk Item */}
              <div
                className={`legend-card legend-low ${activeSegment === 'Low' ? 'active' : ''}`}
                onMouseEnter={() => setActiveSegment('Low')}
                onMouseLeave={() => setActiveSegment(null)}
              >
                <div className="legend-indicator dot-green" />
                <div className="legend-info">
                  <div className="legend-row">
                    <span className="legend-name">Low Risk</span>
                    <span className="legend-val text-green font-bold">
                      {lowRiskCount} <span className="legend-pct">({lowRiskPct}%)</span>
                    </span>
                  </div>
                  <span className="legend-caption">On schedule within standard SLA buffer</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Total Shipment Exposure Analysis */}
        <div className="exposure-column">
          <div className="analytics-card-header">
            <div className="header-title-wrap">
              <div className="analytics-icon-badge amber">
                <DollarSign size={18} />
              </div>
              <div>
                <h4 className="analytics-title">Total Shipment Exposure</h4>
                <p className="analytics-subtitle">Cumulative financial inventory value across monitored supply chains</p>
              </div>
            </div>
            <div className="exposure-aggregate-badge">
              <span className="exposure-aggregate-label">Total Value:</span>
              <span className="exposure-aggregate-val font-bold text-cyan">{formatCurrency(totalExposure)}</span>
            </div>
          </div>

          {/* Segmented Exposure Distribution Bar */}
          <div className="exposure-bar-wrap">
            <div className="exposure-bar-labels">
              <span className="exposure-bar-caption">Pipeline Financial Value Allocation:</span>
              <span className="exposure-bar-ratio">
                <strong className="text-rose">{riskExposurePct}%</strong> at risk
              </span>
            </div>
            <div className="segmented-exposure-track" role="progressbar" aria-valuenow={riskExposurePct} aria-valuemin="0" aria-valuemax="100">
              <div
                className="seg-bar seg-rose"
                style={{ width: `${riskExposurePct}%` }}
                title={`High Risk Exposure: ${formatCurrency(highRiskExposure)} (${riskExposurePct}%)`}
              />
              <div
                className="seg-bar seg-amber"
                style={{ width: `${mediumExposurePct}%` }}
                title={`Medium Risk Exposure: ${formatCurrency(mediumRiskExposure)} (${mediumExposurePct}%)`}
              />
              <div
                className="seg-bar seg-green"
                style={{ width: `${lowExposurePct}%` }}
                title={`Low Risk / Protected Exposure: ${formatCurrency(lowRiskExposure)} (${lowExposurePct}%)`}
              />
            </div>
          </div>

          {/* 3 Exposure Breakdown Cards */}
          <div className="exposure-breakdown-grid">
            {/* Critical Exposure Card */}
            <div className="exposure-metric-card border-rose">
              <div className="metric-card-top">
                <div className="metric-card-dot bg-rose" />
                <span className="metric-card-tag text-rose">Critical At-Risk</span>
              </div>
              <div className="metric-card-val text-rose font-bold">
                {formatCurrency(highRiskExposure)}
              </div>
              <div className="metric-card-sub">
                <span>{riskExposurePct}% of pipeline</span> • <span>{highRiskCount} orders</span>
              </div>
            </div>

            {/* Warning Exposure Card */}
            <div className="exposure-metric-card border-amber">
              <div className="metric-card-top">
                <div className="metric-card-dot bg-amber" />
                <span className="metric-card-tag text-amber">Warning Buffer</span>
              </div>
              <div className="metric-card-val text-amber font-bold">
                {formatCurrency(mediumRiskExposure)}
              </div>
              <div className="metric-card-sub">
                <span>{mediumExposurePct}% of pipeline</span> • <span>{mediumRiskCount} orders</span>
              </div>
            </div>

            {/* Protected Exposure Card */}
            <div className="exposure-metric-card border-green">
              <div className="metric-card-top">
                <div className="metric-card-dot bg-green" />
                <span className="metric-card-tag text-green">Protected / On-Track</span>
              </div>
              <div className="metric-card-val text-green font-bold">
                {formatCurrency(lowRiskExposure)}
              </div>
              <div className="metric-card-sub">
                <span>{lowExposurePct}% of pipeline</span> • <span>{lowRiskCount} orders</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}