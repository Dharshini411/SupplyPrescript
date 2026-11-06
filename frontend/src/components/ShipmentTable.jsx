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
  RotateCcw,
  Package,
  Cpu,
  Monitor,
  Building2,
  Plane,
  Truck,
  Ship,
  CheckCircle2,
  AlertTriangle,
  Boxes,
  Activity,
  Check,
  RefreshCw,
  Radio,
  Database
} from 'lucide-react';

export default function ShipmentTable({
  shipments = [],
  onSelectShipment,
  selectedShipmentId,
  loading = false,
  error = null,
  dataSource = 'fallback',
  lastRefreshedAt = null,
  onRetry
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');

  const filtered = shipments.filter((item) => {
    if (!item) return false;
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      String(item.product || '').toLowerCase().includes(term) ||
      String(item.order_id || '').toLowerCase().includes(term) ||
      String(item.supplier || '').toLowerCase().includes(term) ||
      String(item.destination || '').toLowerCase().includes(term) ||
      String(item.origin || '').toLowerCase().includes(term) ||
      String(item.shipping_mode || '').toLowerCase().includes(term) ||
      String(item.category || '').toLowerCase().includes(term) ||
      String(item.status || '').toLowerCase().includes(term);

    const matchesRisk =
      riskFilter === 'ALL' || String(item.delay_risk || '').toUpperCase() === riskFilter.toUpperCase();

    return matchesSearch && matchesRisk;
  });

  const counts = {
    ALL: shipments.length,
    HIGH: shipments.filter((s) => String(s?.delay_risk || '').toUpperCase() === 'HIGH').length,
    MEDIUM: shipments.filter((s) => String(s?.delay_risk || '').toUpperCase() === 'MEDIUM').length,
    LOW: shipments.filter((s) => String(s?.delay_risk || '').toUpperCase() === 'LOW').length
  };

  const getCategoryIcon = (category) => {
    const cat = (category || '').toLowerCase();
    if (cat.includes('semiconductor') || cat.includes('chip')) return <Cpu size={15} />;
    if (cat.includes('electronic') || cat.includes('display')) return <Monitor size={15} />;
    if (cat.includes('energy') || cat.includes('battery')) return <Zap size={15} />;
    if (
      cat.includes('industrial') ||
      cat.includes('equipment') ||
      cat.includes('valve') ||
      cat.includes('machinery')
    ) {
      return <Boxes size={15} />;
    }
    if (
      cat.includes('health') ||
      cat.includes('bio') ||
      cat.includes('medical') ||
      cat.includes('sensor')
    ) {
      return <Activity size={15} />;
    }
    return <Package size={15} />;
  };

  const getShippingModeIcon = (mode) => {
    const m = (mode || '').toLowerCase();
    if (m.includes('first') || m.includes('air') || m.includes('express')) {
      return <Plane size={11} className="mode-icon" />;
    }
    if (m.includes('second') || m.includes('truck') || m.includes('ground')) {
      return <Truck size={11} className="mode-icon" />;
    }
    return <Ship size={11} className="mode-icon" />;
  };

  const getStatusMeta = (status) => {
    const norm = (status || '').toLowerCase();
    if (norm.includes('late') || norm.includes('risk')) {
      return {
        className: 'status-late-risk',
        dotClass: 'dot-red',
        icon: <AlertTriangle size={12} className="status-badge-icon text-rose" />,
        label: status || 'Late Delivery Risk'
      };
    }
    if (norm.includes('approach') || norm.includes('warning') || norm.includes('deadline')) {
      return {
        className: 'status-approaching',
        dotClass: 'dot-amber',
        icon: <Clock size={12} className="status-badge-icon text-amber" />,
        label: status || 'Approaching Deadline'
      };
    }
    return {
      className: 'status-on-schedule',
      dotClass: 'dot-green',
      icon: <CheckCircle2 size={12} className="status-badge-icon text-green" />,
      label: status || 'On Schedule'
    };
  };

  return (
    <div className="glass-panel table-section">
      {/* Controls Header */}
      <div className="table-controls">
        <div className="table-header-title">
          <div className="title-with-badge">
            <h3>Shipment Delay Predictions</h3>
            <span className="shipments-count-pill" title="Matching shipments count">
              {filtered.length} {filtered.length === 1 ? 'Shipment' : 'Shipments'}
            </span>
            {dataSource === 'backend' ? (
              <span
                className="source-indicator source-backend"
                title={`Synchronized with live FastAPI backend GET /shipments${
                  lastRefreshedAt ? ` (at ${lastRefreshedAt.toLocaleTimeString()})` : ''
                }`}
              >
                <Radio size={11} className="pulse" />
                <span>FastAPI Live</span>
              </span>
            ) : (
              <span
                className="source-indicator source-fallback"
                title={`Using verified offline sample dataset${
                  lastRefreshedAt ? ` (at ${lastRefreshedAt.toLocaleTimeString()})` : ''
                }`}
              >
                <Database size={11} />
                <span>Offline Dataset</span>
              </span>
            )}
          </div>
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

          {/* Refresh Data button */}
          {onRetry && (
            <button
              id="btn-refresh-data"
              type="button"
              className={`btn btn-sm btn-sync-action ${loading ? 'loading' : ''} ${
                dataSource === 'backend' ? 'online' : 'standalone'
              }`}
              onClick={onRetry}
              disabled={loading}
              title={
                loading
                  ? 'Refreshing shipment data...'
                  : dataSource === 'backend'
                  ? 'FastAPI backend is online. Click to refresh live shipments.'
                  : 'Backend is offline. Click to refresh and retry connecting to GET /shipments.'
              }
            >
              <RefreshCw size={13} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Loading Progress Bar Indicator */}
      {loading && (
        <div className="table-loading-bar-track" aria-hidden="true" title="Refreshing shipment data...">
          <div className="table-loading-bar-fill" />
        </div>
      )}

      {/* Integration Notice Banner when Backend is Offline or Encountered Warning */}
      {error && (
        <div className="table-integration-notice" role="alert">
          <div className="notice-icon-box">
            <AlertTriangle size={16} className="text-amber" />
          </div>
          <div className="notice-body">
            <div className="notice-header-line">
              <span className="notice-title">FastAPI Backend Unavailable — Operating with Fallback Sample Data</span>
              <span className="notice-badge">Offline Fallback Active</span>
            </div>
            <p className="notice-text">
              Could not establish connection to the backend API at <code className="endpoint-code">http://localhost:8000/shipments</code> ({error}).
              The dashboard is seamlessly operating with verified DataCo fallback sample data ({shipments.length} active shipments).
              All risk predictions, search, risk filters, prescriptive trade-offs, and decisions remain fully functional.
            </p>
          </div>
          {onRetry && (
            <button
              id="btn-retry-backend-banner"
              type="button"
              className="btn btn-xs btn-notice-retry"
              onClick={onRetry}
              disabled={loading}
              title="Retry reloading shipment data from FastAPI backend (GET /shipments)"
            >
              <RotateCcw size={12} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
            </button>
          )}
        </div>
      )}

      {/* Shipments Grid / Table */}
      <div className="table-responsive">
        <table className="custom-table" id="shipments-data-table">
          <thead>
            <tr>
              <th style={{ width: '25%' }}>Shipment & Product</th>
              <th style={{ width: '22%' }}>Route & Supplier</th>
              <th style={{ width: '18%' }}>Transit Progress</th>
              <th style={{ width: '13%' }}>Delay Risk</th>
              <th style={{ width: '12%' }}>Status</th>
              <th style={{ width: '10%' }} className="text-right">
                Prescriptive Action
              </th>
            </tr>
          </thead>
          <tbody>
            {loading && shipments.length === 0 ? (
              <>
                <tr className="table-loading-banner-row">
                  <td colSpan="6">
                    <div className="table-loading-shimmer-msg">
                      <RefreshCw size={18} className="spin text-cyan" />
                      <span>Connecting to FastAPI backend GET /shipments (localhost:8000)...</span>
                    </div>
                  </td>
                </tr>
                {[1, 2, 3, 4].map((i) => (
                  <tr key={`skeleton-${i}`} className="table-row skeleton-row" aria-hidden="true">
                    <td>
                      <div className="cell-product skeleton-cell">
                        <div className="skeleton-box skeleton-avatar" />
                        <div className="skeleton-lines">
                          <div className="skeleton-line skeleton-w-75" />
                          <div className="skeleton-line skeleton-w-50" />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="cell-route skeleton-cell">
                        <div className="skeleton-lines">
                          <div className="skeleton-line skeleton-w-90" />
                          <div className="skeleton-line skeleton-w-60" />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="cell-progress skeleton-cell">
                        <div className="skeleton-lines">
                          <div className="skeleton-line skeleton-w-60" />
                          <div className="skeleton-track" />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="skeleton-pill skeleton-w-60" />
                    </td>
                    <td>
                      <div className="skeleton-pill skeleton-w-75" />
                    </td>
                    <td className="text-right">
                      <div className="skeleton-btn" />
                    </td>
                  </tr>
                ))}
              </>
            ) : !loading && filtered.length === 0 && shipments.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state-cell">
                  <div className="table-empty-state error-empty-state">
                    <div className="error-icon-circle">
                      <AlertTriangle size={36} className="text-rose" />
                    </div>
                    <p className="empty-title">FastAPI Backend Unavailable</p>
                    <p className="empty-desc">
                      Could not retrieve shipment records from <code className="endpoint-code">GET /shipments</code> at <code className="endpoint-code">http://localhost:8000</code>.
                    </p>
                    <p className="error-technical-msg">{error || 'Server connection timed out or refused.'}</p>
                    {onRetry && (
                      <button
                        id="btn-retry-empty-state"
                        type="button"
                        className="btn btn-primary btn-sm retry-btn-prominent"
                        onClick={onRetry}
                      >
                        <RotateCcw size={14} />
                        <span>Retry Connection</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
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
              filtered.map((s, idx) => {
                const sId = s.shipment_id ?? idx + 101;
                const isSelected = selectedShipmentId === sId;
                const daysInTransit = Math.max(0, Number(s.days_in_transit) || 0);
                const expectedDays = Math.max(1, Number(s.expected_delivery_days) || 14);
                const rawPct = Math.round((daysInTransit / expectedDays) * 100);
                const progressPct = Math.min(100, Math.max(0, rawPct));
                const isOverdue = daysInTransit > expectedDays;
                const isDueToday = daysInTransit === expectedDays;
                const remainingDays = Math.max(0, expectedDays - daysInTransit);
                const statusMeta = getStatusMeta(s.status);
                const delayProb =
                  s.delay_probability != null && !isNaN(s.delay_probability)
                    ? Number(s.delay_probability)
                    : isOverdue
                    ? 85
                    : 20;

                return (
                  <tr
                    key={sId}
                    className={`table-row ${isSelected ? 'row-selected' : ''}`}
                    onClick={() => onSelectShipment(s)}
                  >
                    {/* Product & Order */}
                    <td data-label="Shipment & Product">
                      <div className="cell-product">
                        <div className="product-title-row">
                          <div
                            className="product-icon-avatar"
                            title={`Category: ${s.category || 'Product'}`}
                          >
                            {getCategoryIcon(s.category)}
                          </div>
                          <div className="product-name-col">
                            <span className="product-name" title={s.product || 'Shipment Goods'}>
                              {s.product || 'Shipment Goods'}
                            </span>
                            {s.customer_segment && (
                              <span className="product-customer-segment" title="Customer Segment">
                                {s.customer_segment}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="product-meta">
                          <span className="meta-badge" title="Order Tracking ID">
                            {s.order_id || `#${sId}`}
                          </span>
                          <span
                            className="meta-category"
                            title={`Category: ${s.category || 'Standard Goods'}`}
                          >
                            {s.category || 'Standard Goods'}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Route & Supplier */}
                    <td data-label="Route & Supplier">
                      <div className="cell-route">
                        <div className="route-flow">
                          <div className="route-origin" title={`Origin Port/City: ${s.origin || 'Origin'}`}>
                            <span className="route-dot origin-dot" />
                            <span className="origin-city">{s.origin || 'Origin'}</span>
                          </div>
                          <div className="route-line-wrapper">
                            <div className="route-dotted-line" />
                            <ArrowRight size={12} className="route-arrow" />
                          </div>
                          <div
                            className="route-destination"
                            title={`Destination Port/City: ${s.destination || 'Destination'}`}
                          >
                            <span className="route-dot destination-dot" />
                            <span className="destination-city">{s.destination || 'Destination'}</span>
                          </div>
                        </div>
                        <div className="route-supplier" title={`Supplier: ${s.supplier || 'Partner Carrier'}`}>
                          <Building2 size={12} className="supplier-icon" />
                          <span className="supplier-prefix">Supplier:</span>
                          <span className="supplier-name">{s.supplier || 'Partner Carrier'}</span>
                        </div>
                      </div>
                    </td>

                    {/* Transit Progress */}
                    <td data-label="Transit Progress">
                      <div className="cell-progress">
                        <div className="progress-labels">
                          <span
                            className="progress-days"
                            title={`${daysInTransit} days elapsed out of ${expectedDays} expected days`}
                          >
                            <span className="days-current">{daysInTransit}d</span>
                            <span className="days-separator">/</span>
                            <span className="days-total">{expectedDays}d</span>
                            <span className="days-unit-label">elapsed</span>
                          </span>
                          <span
                            className={`progress-pct-badge ${
                              isOverdue ? 'pct-danger' : isDueToday ? 'pct-warning' : 'pct-normal'
                            }`}
                          >
                            {rawPct}%
                          </span>
                        </div>
                        <div className={`progress-bar-track ${isOverdue ? 'track-overdue' : ''}`}>
                          <div
                            className={`progress-bar-fill ${
                              isOverdue || s.delay_risk === 'High'
                                ? 'fill-danger'
                                : isDueToday || s.delay_risk === 'Medium'
                                ? 'fill-warning'
                                : 'fill-success'
                            } ${isOverdue ? 'fill-overdue-striped' : ''}`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="progress-footer-caption">
                          {isOverdue ? (
                            <span className="transit-caption text-rose">
                              <AlertTriangle size={11} />
                              <span>+{daysInTransit - expectedDays}d overdue</span>
                            </span>
                          ) : isDueToday ? (
                            <span className="transit-caption text-amber">
                              <Clock size={11} />
                              <span>Deadline today</span>
                            </span>
                          ) : (
                            <span className="transit-caption text-muted">
                              <Check size={11} />
                              <span>{remainingDays}d remaining</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Delay Risk */}
                    <td data-label="Delay Risk">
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
                          <span>{s.delay_risk || 'Low'} Risk</span>
                        </span>
                        {delayProb !== undefined && (
                          <div
                            className="risk-probability-block"
                            title={`Predicted delay probability: ${delayProb}%`}
                          >
                            <div className="probability-labels">
                              <span className="prob-label">ML Prob:</span>
                              <span
                                className={`prob-number ${
                                  s.delay_risk === 'High'
                                    ? 'text-rose'
                                    : s.delay_risk === 'Medium'
                                    ? 'text-amber'
                                    : 'text-green'
                                }`}
                              >
                                {delayProb}%
                              </span>
                            </div>
                            <div className="mini-prob-track">
                              <div
                                className={`mini-prob-fill ${
                                  s.delay_risk === 'High'
                                    ? 'fill-danger'
                                    : s.delay_risk === 'Medium'
                                    ? 'fill-warning'
                                    : 'fill-success'
                                }`}
                                style={{ width: `${delayProb}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td data-label="Delivery Status">
                      <div className="cell-status">
                        <div className={`status-pill ${statusMeta.className}`}>
                          <span className={`status-dot ${statusMeta.dotClass}`} />
                          {statusMeta.icon}
                          <span className="status-text">{statusMeta.label}</span>
                        </div>
                        {s.shipping_mode && (
                          <span
                            className="shipping-mode-badge"
                            title={`Shipping Class: ${s.shipping_mode}`}
                          >
                            {getShippingModeIcon(s.shipping_mode)}
                            <span>{s.shipping_mode}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Action Button */}
                    <td data-label="Prescriptive Action" className="text-right">
                      <button
                        id={`btn-prescribe-${sId}`}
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
                        <Zap size={14} className={isSelected ? 'text-cyan' : ''} />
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
