import React, { useState } from 'react';
import {
  Clock,
  DollarSign,
  TrendingDown,
  Plane,
  Truck,
  CalendarClock,
  Check,
  AlertCircle,
  BarChart3,
  Award
} from 'lucide-react';

export default function RecommendationComparator({ shipment, onOpenDecisionModal }) {
  const [selectedOptionId, setSelectedOptionId] = useState(
    shipment?.prescriptive_options?.find(o => o.recommended)?.id || 'secondary_supplier'
  );

  if (!shipment) {
    return (
      <div className="glass-panel empty-selection-panel">
        <AlertCircle size={40} className="icon-cyan" />
        <h3>No Shipment Selected</h3>
        <p>Select any shipment from the table above to analyze prescriptive recommendations and compare costs vs delivery times.</p>
      </div>
    );
  }

  const options = shipment.prescriptive_options || [];
  const selectedOption = options.find(o => o.id === selectedOptionId) || options[0];

  const getOptionIcon = (id) => {
    switch (id) {
      case 'air_freight':
        return <Plane size={20} className="text-cyan" />;
      case 'secondary_supplier':
        return <Truck size={20} className="text-purple" />;
      default:
        return <CalendarClock size={20} className="text-amber" />;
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
              {shipment.delay_risk} Risk
            </span>
          </div>
          <h2 className="banner-title">{shipment.product}</h2>
          <div className="banner-subtext">
            <span>Order {shipment.order_id}</span> • <span>Supplier: {shipment.supplier}</span> •{' '}
            <span>Destination: {shipment.destination}</span>
          </div>
        </div>

        <div className="banner-stats">
          <div className="banner-stat-box">
            <span className="stat-label">Elapsed Transit</span>
            <span className="stat-val text-rose">{shipment.days_in_transit} days</span>
          </div>
          <div className="banner-stat-box">
            <span className="stat-label">Expected SLA</span>
            <span className="stat-val">{shipment.expected_delivery_days} days</span>
          </div>
          <div className="banner-stat-box">
            <span className="stat-label">Baseline Shipping</span>
            <span className="stat-val">${shipment.shipping_cost?.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Section Title */}
      <div className="comparator-header">
        <div>
          <h3>Compare Cost vs Delivery Time Trade-Offs</h3>
          <p className="comparator-subtitle">
            Evaluate prescriptive mitigation interventions to recover SLA compliance and minimize total supply-chain cost.
          </p>
        </div>
      </div>

      {/* 3-Column Prescriptive Option Cards */}
      <div className="options-grid">
        {options.map((opt) => {
          const isChosen = selectedOptionId === opt.id;
          const isRecommended = opt.recommended;

          return (
            <div
              key={opt.id}
              id={`option-card-${opt.id}`}
              className={`option-card ${isChosen ? 'option-card-active' : ''} ${
                isRecommended ? 'option-card-recommended' : ''
              }`}
              onClick={() => setSelectedOptionId(opt.id)}
            >
              {isRecommended && (
                <div className="recommended-badge">
                  <Award size={12} />
                  <span>AI Recommended</span>
                </div>
              )}

              <div className="option-card-header">
                <div className="option-icon-box">{getOptionIcon(opt.id)}</div>
                <div>
                  <h4 className="option-name">{opt.name}</h4>
                  <span className="option-provider">{opt.provider}</span>
                </div>
              </div>

              <p className="option-desc">{opt.description}</p>

              {/* Trade-off Metrics Comparison */}
              <div className="option-metrics">
                {/* Cost metric */}
                <div className="metric-row">
                  <div className="metric-label">
                    <DollarSign size={14} className="metric-icon" />
                    <span>Estimated Cost</span>
                  </div>
                  <span className="metric-value cost-val">
                    +${opt.estimated_cost?.toLocaleString()}
                  </span>
                </div>

                {/* Delivery Time metric */}
                <div className="metric-row">
                  <div className="metric-label">
                    <Clock size={14} className="metric-icon" />
                    <span>Total Transit</span>
                  </div>
                  <span className="metric-value time-val">
                    {opt.new_delivery_days} days
                    {opt.transit_reduction_days > 0 && (
                      <span className="time-savings">
                        (-{opt.transit_reduction_days}d)
                      </span>
                    )}
                  </span>
                </div>

                {/* Risk Mitigation */}
                <div className="metric-row">
                  <div className="metric-label">
                    <TrendingDown size={14} className="metric-icon" />
                    <span>Risk Impact</span>
                  </div>
                  <span className="metric-value risk-val">
                    {opt.risk_reduction}
                  </span>
                </div>
              </div>

              {/* Select & Action Trigger */}
              <div className="option-card-footer">
                <button
                  id={`btn-select-option-${opt.id}`}
                  className={`btn btn-sm w-full ${
                    isChosen ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedOptionId(opt.id);
                    onOpenDecisionModal(shipment, opt);
                  }}
                >
                  {isChosen ? (
                    <>
                      <Check size={14} />
                      <span>Select Recommendation</span>
                    </>
                  ) : (
                    <span>Choose Option</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Visual Trade-Off Comparison Summary Table */}
      <div className="tradeoff-summary-box">
        <div className="summary-title-row">
          <BarChart3 size={18} className="text-cyan" />
          <h4>Direct Comparative Trade-off Matrix</h4>
        </div>

        <div className="table-responsive">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Prescriptive Action</th>
                <th>Estimated Surcharge</th>
                <th>Days Saved</th>
                <th>Revised Delivery</th>
                <th>Cost/Day Saved Ratio</th>
                <th>SLA Recovery</th>
              </tr>
            </thead>
            <tbody>
              {options.map((opt) => {
                const costPerDay =
                  opt.transit_reduction_days > 0
                    ? `$${Math.round(opt.estimated_cost / opt.transit_reduction_days)}/day`
                    : 'SLA Extension';

                return (
                  <tr
                    key={opt.id}
                    className={selectedOptionId === opt.id ? 'highlight-row' : ''}
                  >
                    <td>
                      <div className="matrix-action-cell">
                        {getOptionIcon(opt.id)}
                        <strong>{opt.name}</strong>
                      </div>
                    </td>
                    <td className="text-cyan font-bold">+${opt.estimated_cost}</td>
                    <td>
                      {opt.transit_reduction_days > 0
                        ? `Save ${opt.transit_reduction_days} days`
                        : '0 days (Extend deadline)'}
                    </td>
                    <td>
                      <strong>{opt.new_delivery_days} days</strong>
                    </td>
                    <td className="text-muted">{costPerDay}</td>
                    <td>
                      <span className="badge badge-tag">{opt.recommendation_tag}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
