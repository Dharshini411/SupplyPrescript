import React from 'react';
import { Package, AlertTriangle, DollarSign, CheckCircle2 } from 'lucide-react';

export default function KPICards({ shipments, decisions }) {
  const totalShipments = shipments.length;
  const highRiskCount = shipments.filter((s) => s.delay_risk === 'High').length;
  const mediumRiskCount = shipments.filter((s) => s.delay_risk === 'Medium').length;

  // Calculate value at risk
  const valueAtRisk = shipments
    .filter((s) => s.delay_risk === 'High')
    .reduce((acc, curr) => acc + (curr.order_value || 0), 0);

  const decisionsCount = decisions.length;

  const formattedValueAtRisk =
    valueAtRisk >= 1000
      ? `$${(valueAtRisk / 1000).toFixed(1)}k`
      : `$${valueAtRisk.toLocaleString()}`;

  return (
    <section className="kpi-grid" aria-label="Key Performance Indicators">
      {/* 1. Active Shipments */}
      <div className="glass-panel kpi-card kpi-card-cyan">
        <div className="kpi-card-header">
          <div className="kpi-icon-wrapper cyan">
            <Package size={20} />
          </div>
          <span className="kpi-pill cyan">Live Tracking</span>
        </div>
        <div className="kpi-info">
          <span className="kpi-label">Active Shipments</span>
          <div className="kpi-value-row">
            <span className="kpi-value">{totalShipments}</span>
            <span className="kpi-unit">orders</span>
          </div>
          <span className="kpi-subtext">Monitored in supply pipeline</span>
        </div>
      </div>

      {/* 2. High Delay Risk */}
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
            <span className="kpi-value text-rose">{highRiskCount}</span>
            <span className="kpi-unit">critical</span>
          </div>
          <span className="kpi-subtext">Requires immediate prescription</span>
        </div>
      </div>

      {/* 3. Value at Delay Risk */}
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
            <span className="kpi-value text-amber">{formattedValueAtRisk}</span>
          </div>
          <span className="kpi-subtext">Exposure across high-risk orders</span>
        </div>
      </div>

      {/* 4. Prescriptions Applied */}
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
            <span className="kpi-value text-purple">{decisionsCount}</span>
            <span className="kpi-unit">logged</span>
          </div>
          <span className="kpi-subtext">Decisions logged & tracked</span>
        </div>
      </div>
    </section>
  );
}
