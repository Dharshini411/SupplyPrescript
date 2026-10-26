import React, { useState } from 'react';
import {
  Search,
  Filter,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Clock,
  Zap,
  X,
  RotateCcw
} from 'lucide-react';

export default function ShipmentTable({ shipments, onSelectShipment, selectedShipmentId }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');

  const filtered = shipments.filter((item) => {
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      (item.product && item.product.toLowerCase().includes(term)) ||
      (item.order_id && item.order_id.toLowerCase().includes(term)) ||
      (item.supplier && item.supplier.toLowerCase().includes(term)) ||
      (item.destination && item.destination.toLowerCase().includes(term)) ||
      (item.origin && item.origin.toLowerCase().includes(term)) ||
      (item.shipping_mode && item.shipping_mode.toLowerCase().includes(term));

    const matchesRisk =
      riskFilter === 'ALL' || item.delay_risk?.toUpperCase() === riskFilter.toUpperCase();

    return matchesSearch && matchesRisk;
  });

  const counts = {
    ALL: shipments.length,
    HIGH: shipments.filter((s) => s.delay_risk?.toUpperCase() === 'HIGH').length,
    MEDIUM: shipments.filter((s) => s.delay_risk?.toUpperCase() === 'MEDIUM').length,
    LOW: shipments.filter((s) => s.delay_risk?.toUpperCase() === 'LOW').length
  };

  return (
    <div className="glass-panel table-section">
      {/* Controls Header */}
      <div className="table-controls">
        <div className="table-header-title">
          <h3>Shipment Delay Predictions</h3>
          <p className="table-header-desc">
            Real-time pipeline monitoring with machine learning delay probability scores
          </p>
        </div>

        <div className="filter-group">
          {/* Search bar */}
          <div className="search-input-wrapper">
            <Search size={16} className="search-icon" />
            <input
              id="shipment-search-input"
              type="text"
              placeholder="Search product, order, supplier, route..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
              aria-label="Search shipments"
            />
            {searchTerm && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchTerm('')}
                title="Clear search"
                aria-label="Clear search input"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Risk Level Pills */}
          <div className="risk-pills">
            {[
              { key: 'ALL', label: 'All Risks', count: counts.ALL },
              { key: 'HIGH', label: 'High', count: counts.HIGH },
              { key: 'MEDIUM', label: 'Medium', count: counts.MEDIUM },
              { key: 'LOW', label: 'Low', count: counts.LOW }
            ].map(({ key, label, count }) => (
              <button
                key={key}
                id={`filter-${key.toLowerCase()}`}
                className={`risk-pill-btn ${riskFilter === key ? 'active' : ''} ${key.toLowerCase()}`}
                onClick={() => setRiskFilter(key)}
              >
                <span>{label}</span>
                <span className="filter-count">{count}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Shipments Grid / Table */}
      <div className="table-responsive">
        <table className="custom-table" id="shipments-data-table">
          <thead>
            <tr>
              <th style={{ width: '26%' }}>Shipment & Product</th>
              <th style={{ width: '21%' }}>Route & Supplier</th>
              <th style={{ width: '18%' }}>Transit Progress</th>
              <th style={{ width: '14%' }}>Delay Risk</th>
              <th style={{ width: '11%' }}>Status</th>
              <th style={{ width: '10%' }} className="text-right">
                Prescriptive Action
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state-cell">
                  <div className="table-empty-state">
                    <Filter size={28} className="empty-icon" />
                    <p className="empty-title">No matching shipments found</p>
                    <p className="empty-desc">
                      No shipments matched your search criteria or selected risk filter.
                    </p>
                    <button
                      className="btn btn-outline-cyan btn-sm empty-reset-btn"
                      onClick={() => {
                        setSearchTerm('');
                        setRiskFilter('ALL');
                      }}
                    >
                      <RotateCcw size={13} />
                      <span>Reset Filters</span>
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((s) => {
                const isSelected = selectedShipmentId === s.shipment_id;
                const progressPct = Math.min(
                  100,
                  Math.round((s.days_in_transit / s.expected_delivery_days) * 100)
                );

                return (
                  <tr
                    key={s.shipment_id}
                    className={`table-row ${isSelected ? 'row-selected' : ''}`}
                    onClick={() => onSelectShipment(s)}
                  >
                    {/* Product & Order */}
                    <td>
                      <div className="cell-product">
                        <span className="product-name" title={s.product}>
                          {s.product}
                        </span>
                        <div className="product-meta">
                          <span className="meta-badge">{s.order_id || `#${s.shipment_id}`}</span>
                          <span className="meta-category">{s.category || 'Standard Goods'}</span>
                        </div>
                      </div>
                    </td>

                    {/* Route */}
                    <td>
                      <div className="cell-route">
                        <div className="route-endpoints">
                          <span className="origin-city">{s.origin || 'Origin'}</span>
                          <ArrowRight size={13} className="route-arrow" />
                          <span className="destination-city">{s.destination || 'Destination'}</span>
                        </div>
                        <span className="supplier-name">{s.supplier}</span>
                      </div>
                    </td>

                    {/* Transit Progress */}
                    <td>
                      <div className="cell-progress">
                        <div className="progress-labels">
                          <span className="progress-days">
                            <strong>{s.days_in_transit}d</strong> / {s.expected_delivery_days}d
                          </span>
                          <span className="progress-pct-label">{progressPct}%</span>
                        </div>
                        <div className="progress-bar-track">
                          <div
                            className={`progress-bar-fill ${
                              s.delay_risk === 'High'
                                ? 'fill-danger'
                                : s.delay_risk === 'Medium'
                                ? 'fill-warning'
                                : 'fill-success'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Delay Risk */}
                    <td>
                      <div className="cell-risk">
                        <span
                          className={`badge ${
                            s.delay_risk === 'High'
                              ? 'badge-risk-high'
                              : s.delay_risk === 'Medium'
                              ? 'badge-risk-medium'
                              : 'badge-risk-low'
                          }`}
                        >
                          {s.delay_risk === 'High' ? (
                            <ShieldAlert size={12} className="badge-icon" />
                          ) : s.delay_risk === 'Medium' ? (
                            <Clock size={12} className="badge-icon" />
                          ) : (
                            <ShieldCheck size={12} className="badge-icon" />
                          )}
                          <span>{s.delay_risk} Risk</span>
                        </span>
                        {s.delay_probability !== undefined && (
                          <span className="risk-pct">{s.delay_probability}% probability</span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td>
                      <div className="cell-status">
                        <span className="status-indicator">
                          <span
                            className={`status-dot ${
                              s.delay_risk === 'High'
                                ? 'dot-red'
                                : s.delay_risk === 'Medium'
                                ? 'dot-amber'
                                : 'dot-green'
                            }`}
                          />
                          <span>{s.status || 'Active'}</span>
                        </span>
                        <span className="shipping-mode">{s.shipping_mode}</span>
                      </div>
                    </td>

                    {/* Action Button */}
                    <td className="text-right">
                      <button
                        id={`btn-prescribe-${s.shipment_id}`}
                        className={`btn btn-sm ${
                          isSelected ? 'btn-purple active-prescribe' : 'btn-outline-cyan'
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectShipment(s);
                        }}
                        title={
                          isSelected
                            ? 'Selected for prescriptive trade-off analysis'
                            : 'Analyze prescriptive options'
                        }
                      >
                        <Zap size={14} />
                        <span>{isSelected ? 'Active' : 'Prescribe'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
