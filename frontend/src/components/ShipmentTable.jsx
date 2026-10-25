import React, { useState } from 'react';
import { Search, Filter, ArrowRight, ShieldAlert, Clock, ChevronRight, Zap } from 'lucide-react';

export default function ShipmentTable({ shipments, onSelectShipment, selectedShipmentId }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');

  const filtered = shipments.filter((item) => {
    const matchesSearch =
      item.product.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.order_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.supplier.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.destination.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRisk =
      riskFilter === 'ALL' || item.delay_risk?.toUpperCase() === riskFilter.toUpperCase();

    return matchesSearch && matchesRisk;
  });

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
              placeholder="Search product, order ID, supplier..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>

          {/* Risk Level Pills */}
          <div className="risk-pills">
            {['ALL', 'HIGH', 'MEDIUM', 'LOW'].map((risk) => (
              <button
                key={risk}
                id={`filter-${risk.toLowerCase()}`}
                className={`risk-pill-btn ${riskFilter === risk ? 'active' : ''} ${risk.toLowerCase()}`}
                onClick={() => setRiskFilter(risk)}
              >
                {risk === 'ALL' ? 'All Risks' : risk}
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
              <th>Shipment & Product</th>
              <th>Route & Supplier</th>
              <th>Transit Progress</th>
              <th>Delay Risk</th>
              <th>Status</th>
              <th className="text-right">Prescriptive Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state-cell">
                  No shipments matched your search criteria.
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
                        <span className="product-name">{s.product}</span>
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
                          <span>{s.origin || 'Origin'}</span>
                          <ArrowRight size={13} className="route-arrow" />
                          <span className="destination">{s.destination || 'Destination'}</span>
                        </div>
                        <span className="supplier-name">{s.supplier}</span>
                      </div>
                    </td>

                    {/* Transit Progress */}
                    <td>
                      <div className="cell-progress">
                        <div className="progress-labels">
                          <span>
                            <strong>{s.days_in_transit}d</strong> elapsed
                          </span>
                          <span>{s.expected_delivery_days}d expected</span>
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
                          <ShieldAlert size={12} />
                          {s.delay_risk} Risk
                        </span>
                        {s.delay_probability && (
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
                          {s.status || 'Active'}
                        </span>
                        <span className="shipping-mode">{s.shipping_mode}</span>
                      </div>
                    </td>

                    {/* Action Button */}
                    <td className="text-right">
                      <button
                        id={`btn-prescribe-${s.shipment_id}`}
                        className={`btn btn-sm ${
                          isSelected ? 'btn-purple' : 'btn-outline-cyan'
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectShipment(s);
                        }}
                      >
                        <Zap size={14} />
                        <span>{isSelected ? 'Prescription Active' : 'Prescribe'}</span>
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
