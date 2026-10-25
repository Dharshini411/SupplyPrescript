import React from 'react';
import { Package, AlertTriangle, DollarSign, CheckCircle2, TrendingUp } from 'lucide-react';

export default function KPICards({ shipments, decisions }) {
  const totalShipments = shipments.length;
  const highRiskCount = shipments.filter(s => s.delay_risk === 'High').length;
  const mediumRiskCount = shipments.filter(s => s.delay_risk === 'Medium').length;
  
  // Calculate value at risk
  const valueAtRisk = shipments
    .filter(s => s.delay_risk === 'High')
    .reduce((acc, curr) => acc + (curr.order_value || 0), 0);

  const decisionsCount = decisions.length;

  return (
    <section className="kpi-grid" aria-label="Key Performance Indicators">
      {/* Total Shipments */}
      <div className="glass-panel kpi-card">
        <div className="kpi-icon-wrapper cyan">
          <Package size={22} />
        </div>
        <div className="kpi-info">
          <span className="kpi-label">Active Shipments</span>
          <div className="kpi-value-row">
            <span className="kpi-value">{totalShipments}</span>
            <span className="kpi-pill cyan">Live Tracking</span>
          </div>
          <span className="kpi-subtext">Monitored in supply pipeline</span>
        </div>
      </div>

      {/* High Delay Risk */}
      <div className="glass-panel kpi-card highlight-danger">
        <div className="kpi-icon-wrapper rose">
          <AlertTriangle size={22} />
        </div>
        <div className="kpi-info">
          <span className="kpi-label">High Delay Risk</span>
          <div className="kpi-value-row">
            <span className="kpi-value text-rose">{highRiskCount}</span>
            <span className="kpi-pill rose">{mediumRiskCount} Warning</span>
          </div>
          <span className="kpi-subtext">Requires immediate prescription</span>
        </div>
      </div>

      {/* At-Risk Cargo Value */}
      <div className="glass-panel kpi-card">
        <div className="kpi-icon-wrapper amber">
          <DollarSign size={22} />
        </div>
        <div className="kpi-info">
          <span className="kpi-label">Value at Delay Risk</span>
          <div className="kpi-value-row">
            <span className="kpi-value">
              ${(valueAtRisk / 1000).toFixed(1)}k
            </span>
            <span className="kpi-pill amber">Critical SLA</span>
          </div>
          <span className="kpi-subtext">Exposure across high-risk orders</span>
        </div>
      </div>

      {/* Closed-loop Prescriptions */}
      <div className="glass-panel kpi-card highlight-purple">
        <div className="kpi-icon-wrapper purple">
          <CheckCircle2 size={22} />
        </div>
        <div className="kpi-info">
          <span className="kpi-label">Prescriptions Applied</span>
          <div className="kpi-value-row">
            <span className="kpi-value text-purple">{decisionsCount}</span>
            <span className="kpi-pill purple">Closed-Loop</span>
          </div>
          <span className="kpi-subtext">Decisions logged & tracked</span>
        </div>
      </div>
    </section>
  );
}
