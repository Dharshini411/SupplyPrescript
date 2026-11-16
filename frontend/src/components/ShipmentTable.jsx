import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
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
  Database,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download
} from 'lucide-react';
import {
  buildShipmentsCSV,
  generateExportFilename,
  triggerCSVDownload
} from '../utils/csvExport';

export default function ShipmentTable({
  shipments = [],
  onSelectShipment,
  onViewDetails,
  selectedShipmentId,
  loading = false,
  error = null,
  dataSource = 'fallback',
  lastRefreshedAt = null,
  onRetry
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [sortField, setSortField] = useState('shipment_id');
  const [sortDirection, setSortDirection] = useState('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Memoized handlers to avoid unnecessary component re-renders
  const handleSort = useCallback((field) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
        return prevField;
      } else {
        setSortDirection(field === 'delay_risk' ? 'desc' : 'asc');
        return field;
      }
    });
    setCurrentPage(1);
  }, []);

  const handleSearchChange = useCallback((val) => {
    setSearchTerm(val);
    setCurrentPage(1);
  }, []);

  const handleKeyDownSearch = useCallback((e) => {
    if (e.key === 'Escape') {
      setSearchTerm('');
      setCurrentPage(1);
    }
  }, []);

  const handleRiskFilterChange = useCallback((val) => {
    setRiskFilter(val);
    setCurrentPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchTerm('');
    setRiskFilter('ALL');
    setCurrentPage(1);
  }, []);

  // Memoize counts calculation so it only recomputes when shipments change
  const counts = useMemo(() => ({
    ALL: shipments.length,
    HIGH: shipments.filter((s) => String(s?.delay_risk || '').toUpperCase() === 'HIGH').length,
    MEDIUM: shipments.filter((s) => String(s?.delay_risk || '').toUpperCase() === 'MEDIUM').length,
    LOW: shipments.filter((s) => String(s?.delay_risk || '').toUpperCase() === 'LOW').length
  }), [shipments]);

  // Memoize filtered shipments
  const filtered = useMemo(() => {
    if (!Array.isArray(shipments)) return [];
    const term = searchTerm.toLowerCase().trim();
    const upperRisk = riskFilter.toUpperCase();

    return shipments.filter((item) => {
      if (!item) return false;

      const matchesSearch =
        !term ||
        String(item.product || '').toLowerCase().includes(term) ||
        String(item.order_id || '').toLowerCase().includes(term) ||
        String(item.shipment_id || '').toLowerCase().includes(term) ||
        String(item.supplier || '').toLowerCase().includes(term) ||
        String(item.destination || '').toLowerCase().includes(term) ||
        String(item.origin || '').toLowerCase().includes(term) ||
        String(item.shipping_mode || '').toLowerCase().includes(term) ||
        String(item.category || '').toLowerCase().includes(term) ||
        String(item.status || '').toLowerCase().includes(term);

      const matchesRisk =
        upperRisk === 'ALL' || String(item.delay_risk || '').toUpperCase() === upperRisk;

      return matchesSearch && matchesRisk;
    });
  }, [shipments, searchTerm, riskFilter]);

  // Memoize sorted shipments
  const sorted = useMemo(() => {
    if (!filtered.length) return [];
    if (!sortField) return filtered;

    return [...filtered].sort((a, b) => {
      let res = 0;

      switch (sortField) {
        case 'shipment_id': {
          const idA = a.shipment_id ?? a.order_id ?? '';
          const idB = b.shipment_id ?? b.order_id ?? '';
          const numA = typeof idA === 'number' ? idA : parseInt(String(idA).replace(/\D/g, ''), 10);
          const numB = typeof idB === 'number' ? idB : parseInt(String(idB).replace(/\D/g, ''), 10);
          if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
            res = numA - numB;
          } else {
            res = String(idA).localeCompare(String(idB));
          }
          break;
        }
        case 'shipping_mode': {
          const modeA = String(a.shipping_mode || '').trim();
          const modeB = String(b.shipping_mode || '').trim();
          res = modeA.localeCompare(modeB);
          break;
        }
        case 'status': {
          const statusA = String(a.status || '').trim();
          const statusB = String(b.status || '').trim();
          res = statusA.localeCompare(statusB);
          break;
        }
        case 'delay_risk': {
          const riskRank = { HIGH: 3, MEDIUM: 2, LOW: 1 };
          const rankA = riskRank[String(a.delay_risk || '').toUpperCase()] || 0;
          const rankB = riskRank[String(b.delay_risk || '').toUpperCase()] || 0;
          if (rankA !== rankB) {
            res = rankA - rankB;
          } else {
            const probA = Number(a.delay_probability) || 0;
            const probB = Number(b.delay_probability) || 0;
            res = probA - probB;
          }
          break;
        }
        default:
          res = 0;
      }

      return sortDirection === 'asc' ? res : -res;
    });
  }, [filtered, sortField, sortDirection]);

  // Pagination calculation memoization
  const totalItems = sorted.length;
  const totalPages = useMemo(() => Math.max(1, Math.ceil(totalItems / pageSize)), [totalItems, pageSize]);
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const paginatedShipments = useMemo(() => {
    return sorted.slice(startIndex, startIndex + pageSize);
  }, [sorted, startIndex, pageSize]);

  // CSV Export Feedback State
  const [exportMessage, setExportMessage] = useState(null);
  const exportTimerRef = useRef(null);

  // Clear export timeout on component unmount
  useEffect(() => {
    return () => {
      if (exportTimerRef.current) {
        clearTimeout(exportTimerRef.current);
      }
    };
  }, []);

  // Handle Export CSV respecting filtered, sorted shipments
  const handleExportCSV = useCallback(() => {
    if (exportTimerRef.current) {
      clearTimeout(exportTimerRef.current);
    }

    if (!sorted || sorted.length === 0) {
      setExportMessage({
        type: 'warning',
        text: 'No shipment records match the current filters. Adjust your search query or reset risk filters to export.'
      });
      exportTimerRef.current = setTimeout(() => {
        setExportMessage(null);
      }, 5000);
      return;
    }

    try {
      const csvContent = buildShipmentsCSV(sorted);
      const filename = generateExportFilename('SupplyPrescript_Shipments');
      const success = triggerCSVDownload(csvContent, filename);

      if (success) {
        setExportMessage({
          type: 'success',
          text: `Successfully exported ${sorted.length} shipment ${sorted.length === 1 ? 'record' : 'records'} (${filename})`
        });
      } else {
        setExportMessage({
          type: 'warning',
          text: 'Unable to start download. Please check your browser download permissions.'
        });
      }
    } catch (err) {
      console.error('Export CSV error:', err);
      setExportMessage({
        type: 'warning',
        text: 'Failed to generate shipment CSV file.'
      });
    }

    exportTimerRef.current = setTimeout(() => {
      setExportMessage(null);
    }, 4500);
  }, [sorted]);

  const getCategoryIcon = useCallback((category) => {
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
  }, []);

  const getShippingModeIcon = useCallback((mode) => {
    const m = (mode || '').toLowerCase();
    if (m.includes('first') || m.includes('air') || m.includes('express')) {
      return <Plane size={11} className="mode-icon" />;
    }
    if (m.includes('second') || m.includes('truck') || m.includes('ground')) {
      return <Truck size={11} className="mode-icon" />;
    }
    return <Ship size={11} className="mode-icon" />;
  }, []);

  const getStatusMeta = useCallback((status) => {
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
  }, []);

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
          {/* Search bar with clear button & shortcut */}
          <div className="search-input-wrapper">
            <Search size={16} className="search-icon" />
            <input
              id="shipment-search-input"
              type="text"
              placeholder="Search product, order, supplier, route... (Esc to clear)"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={handleKeyDownSearch}
              className="search-input"
              aria-label="Search shipments"
            />
            {searchTerm && (
              <div className="search-actions-inline">
                <span className="search-match-count" title={`${filtered.length} matching shipment${filtered.length === 1 ? '' : 's'}`}>
                  {filtered.length} {filtered.length === 1 ? 'match' : 'matches'}
                </span>
                <button
                  id="btn-clear-search-input"
                  type="button"
                  className="search-clear-btn"
                  onClick={() => handleSearchChange('')}
                  title="Clear search (Esc)"
                  aria-label="Clear search input"
                >
                  <X size={13} />
                </button>
              </div>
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
                onClick={() => handleRiskFilterChange(key)}
              >
                <span>{label}</span>
                <span className="filter-count">{count}</span>
              </button>
            ))}
          </div>

          {/* Action Buttons: Export CSV & Refresh Data */}
          <div className="table-actions-group">
            <button
              id="btn-export-csv"
              type="button"
              className="btn btn-sm btn-export-csv"
              onClick={handleExportCSV}
              disabled={loading}
              title={
                sorted.length === 0
                  ? 'No shipment records match current filters to export'
                  : `Export ${sorted.length} filtered shipment ${sorted.length === 1 ? 'record' : 'records'} to CSV`
              }
              aria-label="Export filtered shipments to CSV"
            >
              <Download size={13} className="btn-export-icon" />
              <span>Export CSV</span>
              <span className="export-count-badge" title={`${sorted.length} matching shipments ready for export`}>
                {sorted.length}
              </span>
            </button>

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
      </div>

      {/* Export Feedback Banner */}
      {exportMessage && (
        <div
          className={`export-feedback-banner ${
            exportMessage.type === 'warning' ? 'feedback-warning' : 'feedback-success'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="feedback-content">
            {exportMessage.type === 'warning' ? (
              <AlertTriangle size={15} className="feedback-icon text-amber" />
            ) : (
              <CheckCircle2 size={15} className="feedback-icon text-green" />
            )}
            <span className="feedback-text">{exportMessage.text}</span>
          </div>
          <button
            type="button"
            className="feedback-dismiss-btn"
            onClick={() => setExportMessage(null)}
            title="Dismiss message"
            aria-label="Dismiss export notice"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Shipment Sorting Controls Bar */}
      <div className="table-sort-bar" id="table-sort-controls">
        <div className="sort-bar-left">
          <div className="sort-label">
            <ArrowUpDown size={14} className="text-cyan" />
            <span>Sort By:</span>
          </div>
          <div className="sort-pills">
            <button
              id="sort-btn-shipment_id"
              type="button"
              className={`sort-pill ${sortField === 'shipment_id' ? 'active' : ''}`}
              onClick={() => handleSort('shipment_id')}
              title={`Sort by Shipment ID (${sortField === 'shipment_id' ? (sortDirection === 'asc' ? 'Ascending' : 'Descending') : 'Click to sort'})`}
            >
              <span>Shipment ID</span>
              {sortField === 'shipment_id' ? (
                sortDirection === 'asc' ? <ArrowUp size={12} className="sort-icon-active" /> : <ArrowDown size={12} className="sort-icon-active" />
              ) : (
                <ArrowUpDown size={11} className="sort-icon-muted" />
              )}
            </button>
            <button
              id="sort-btn-shipping_mode"
              type="button"
              className={`sort-pill ${sortField === 'shipping_mode' ? 'active' : ''}`}
              onClick={() => handleSort('shipping_mode')}
              title={`Sort by Shipping Mode (${sortField === 'shipping_mode' ? (sortDirection === 'asc' ? 'Ascending' : 'Descending') : 'Click to sort'})`}
            >
              <span>Shipping Mode</span>
              {sortField === 'shipping_mode' ? (
                sortDirection === 'asc' ? <ArrowUp size={12} className="sort-icon-active" /> : <ArrowDown size={12} className="sort-icon-active" />
              ) : (
                <ArrowUpDown size={11} className="sort-icon-muted" />
              )}
            </button>
            <button
              id="sort-btn-status"
              type="button"
              className={`sort-pill ${sortField === 'status' ? 'active' : ''}`}
              onClick={() => handleSort('status')}
              title={`Sort by Delivery Status (${sortField === 'status' ? (sortDirection === 'asc' ? 'Ascending' : 'Descending') : 'Click to sort'})`}
            >
              <span>Delivery Status</span>
              {sortField === 'status' ? (
                sortDirection === 'asc' ? <ArrowUp size={12} className="sort-icon-active" /> : <ArrowDown size={12} className="sort-icon-active" />
              ) : (
                <ArrowUpDown size={11} className="sort-icon-muted" />
              )}
            </button>
            <button
              id="sort-btn-delay_risk"
              type="button"
              className={`sort-pill ${sortField === 'delay_risk' ? 'active' : ''}`}
              onClick={() => handleSort('delay_risk')}
              title={`Sort by Delay Risk severity (${sortField === 'delay_risk' ? (sortDirection === 'asc' ? 'Low to High' : 'High to Low') : 'Click to sort'})`}
            >
              <span>Delay Risk</span>
              {sortField === 'delay_risk' ? (
                sortDirection === 'asc' ? <ArrowUp size={12} className="sort-icon-active" /> : <ArrowDown size={12} className="sort-icon-active" />
              ) : (
                <ArrowUpDown size={11} className="sort-icon-muted" />
              )}
            </button>
          </div>
        </div>

        <div className="sort-bar-right">
          <button
            id="btn-quick-export-csv"
            type="button"
            className="btn-quick-export hide-mobile"
            onClick={handleExportCSV}
            title={
              sorted.length === 0
                ? 'No shipment records match current filters to export'
                : `Quick export ${sorted.length} filtered records to CSV`
            }
          >
            <Download size={12} className="text-cyan" />
            <span>Export CSV ({sorted.length})</span>
          </button>

          <button
            id="btn-toggle-sort-direction"
            type="button"
            className="btn-sort-dir-toggle"
            onClick={() => {
              setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
              setCurrentPage(1);
            }}
            title={`Current order: ${sortDirection === 'asc' ? 'Ascending' : 'Descending'}. Click to toggle.`}
          >
            {sortDirection === 'asc' ? (
              <>
                <ArrowUp size={13} className="text-cyan" />
                <span>Ascending (A–Z / Low–High)</span>
              </>
            ) : (
              <>
                <ArrowDown size={13} className="text-rose" />
                <span>Descending (Z–A / High–Low)</span>
              </>
            )}
          </button>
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
              Could not reach the backend shipments endpoint ({error}).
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
              <th
                style={{ width: '25%' }}
                className={`sortable-th ${sortField === 'shipment_id' ? 'active' : ''}`}
                onClick={() => handleSort('shipment_id')}
                title="Click to sort by Shipment ID"
                aria-sort={sortField === 'shipment_id' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                <div className="th-flex">
                  <span>Shipment & Product</span>
                  <span className="th-sort-icon">
                    {sortField === 'shipment_id' ? (
                      sortDirection === 'asc' ? <ArrowUp size={12} className="text-cyan" /> : <ArrowDown size={12} className="text-cyan" />
                    ) : (
                      <ArrowUpDown size={11} className="sort-icon-muted" />
                    )}
                  </span>
                </div>
              </th>
              <th style={{ width: '22%' }}>Route & Supplier</th>
              <th style={{ width: '18%' }}>Transit Progress</th>
              <th
                style={{ width: '13%' }}
                className={`sortable-th ${sortField === 'delay_risk' ? 'active' : ''}`}
                onClick={() => handleSort('delay_risk')}
                title="Click to sort by Delay Risk severity"
                aria-sort={sortField === 'delay_risk' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                <div className="th-flex">
                  <span>Delay Risk</span>
                  <span className="th-sort-icon">
                    {sortField === 'delay_risk' ? (
                      sortDirection === 'asc' ? <ArrowUp size={12} className="text-rose" /> : <ArrowDown size={12} className="text-rose" />
                    ) : (
                      <ArrowUpDown size={11} className="sort-icon-muted" />
                    )}
                  </span>
                </div>
              </th>
              <th
                style={{ width: '12%' }}
                className={`sortable-th ${sortField === 'status' || sortField === 'shipping_mode' ? 'active' : ''}`}
                onClick={() => handleSort(sortField === 'status' ? 'shipping_mode' : 'status')}
                title={`Click to sort by ${sortField === 'status' ? 'Shipping Mode' : 'Delivery Status'}`}
                aria-sort={sortField === 'status' || sortField === 'shipping_mode' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                <div className="th-flex">
                  <span>{sortField === 'shipping_mode' ? 'Mode / Status' : 'Status & Mode'}</span>
                  <span className="th-sort-icon">
                    {sortField === 'status' || sortField === 'shipping_mode' ? (
                      sortDirection === 'asc' ? <ArrowUp size={12} className="text-cyan" /> : <ArrowDown size={12} className="text-cyan" />
                    ) : (
                      <ArrowUpDown size={11} className="sort-icon-muted" />
                    )}
                  </span>
                </div>
              </th>
              <th style={{ width: '10%' }} className="text-right">
                Prescriptive Action
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <>
                <tr className="table-loading-banner-row">
                  <td colSpan="6">
                    <div className="table-loading-shimmer-msg">
                      <RefreshCw size={18} className="spin text-cyan" />
                      <span>
                        {shipments.length === 0
                          ? 'Connecting to FastAPI backend GET /shipments (localhost:8000)...'
                          : 'Synchronizing latest shipment telemetry from API...'}
                      </span>
                    </div>
                  </td>
                </tr>
                {[1, 2, 3, 4, 5].map((i) => (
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
            ) : !loading && error && shipments.length === 0 ? (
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
            ) : !loading && shipments.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state-cell">
                  <div className="table-empty-state empty-records-state">
                    <div className="empty-icon-circle empty-records-circle">
                      <Package size={34} className="text-cyan" />
                    </div>
                    <p className="empty-title">No Shipment Records Available</p>
                    <p className="empty-desc">
                      There are currently no active shipments registered in the supply chain pipeline.
                      New shipment records will automatically appear here once synchronized.
                    </p>
                    {onRetry && (
                      <button
                        id="btn-refresh-empty-records"
                        type="button"
                        className="btn btn-outline-cyan btn-sm empty-reset-btn"
                        onClick={onRetry}
                      >
                        <RefreshCw size={13} />
                        <span>Check for Shipments</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state-cell">
                  <div className="table-empty-state">
                    <Filter size={32} className="empty-icon text-cyan" />
                    <p className="empty-title">No matching shipments found</p>
                    <p className="empty-desc">
                      No shipments matched your search criteria
                      {searchTerm && <span className="empty-filter-tag"> "{searchTerm}"</span>}
                      {riskFilter !== 'ALL' && (
                        <span>
                          {' '}with risk level <span className="empty-filter-tag">{riskFilter}</span>
                        </span>
                      )}
                      . Try adjusting your query or reset the filters.
                    </p>
                    <div className="empty-actions-row">
                      {searchTerm && (
                        <button
                          id="btn-clear-search-empty"
                          type="button"
                          className="btn btn-outline-cyan btn-sm empty-reset-btn"
                          onClick={() => handleSearchChange('')}
                        >
                          <X size={13} />
                          <span>Clear Search</span>
                        </button>
                      )}
                      <button
                        id="btn-empty-reset-filters"
                        type="button"
                        className="btn btn-outline-purple btn-sm empty-reset-btn"
                        onClick={handleResetFilters}
                      >
                        <RotateCcw size={13} />
                        <span>Reset All Filters</span>
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedShipments.map((s, idx) => {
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
                const hasDelayProbability =
                  s.delay_probability != null && !isNaN(Number(s.delay_probability));
                const delayProb = hasDelayProbability
                  ? Math.round(Number(s.delay_probability))
                  : null;

                return (
                  <tr
                    key={sId}
                    className={`table-row ${isSelected ? 'row-selected' : ''}`}
                    onClick={() => (onViewDetails ? onViewDetails(s) : onSelectShipment(s))}
                    title="Click row to view full shipment details"
                    tabIndex={0}
                    role="button"
                    aria-label={`View details for shipment ${sId}, ${s.product || 'cargo'}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (onViewDetails) onViewDetails(s);
                        else onSelectShipment(s);
                      }
                    }}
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
                          <span className="view-details-hint" aria-hidden="true">
                            Predict & Details →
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
                        {delayProb !== null ? (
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
                                style={{ width: `${Math.min(100, Math.max(0, delayProb))}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div
                            className="risk-probability-block"
                            title="Delay probability unavailable for this shipment"
                          >
                            <div className="probability-labels">
                              <span className="prob-label">ML Prob:</span>
                              <span className="prob-number text-muted" style={{ fontSize: '0.68rem' }}>
                                Unavailable
                              </span>
                            </div>
                          </div>
                        )}
                        {s.prediction_message && (
                          <span
                            className="row-prediction-msg"
                            title={s.prediction_message}
                          >
                            {s.prediction_message}
                          </span>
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

                    {/* Action Buttons */}
                    <td data-label="Prescriptive Action" className="text-right">
                      <div className="row-action-btns">
                        {onViewDetails && (
                          <button
                            id={`btn-predict-row-${sId}`}
                            type="button"
                            className="btn btn-xs btn-row-predict"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewDetails(s);
                            }}
                            title="Run live delay prediction & view details"
                          >
                            <Activity size={12} />
                            <span>Predict</span>
                          </button>
                        )}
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
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Pagination Controls */}
      {!loading && shipments.length > 0 && filtered.length > 0 && (
        <div className="table-pagination-footer" id="table-pagination-controls">
          <div className="pagination-summary">
            <span className="pagination-range-text">
              Showing <strong className="text-cyan">{totalItems > 0 ? startIndex + 1 : 0}–{Math.min(startIndex + pageSize, totalItems)}</strong> of{' '}
              <strong>{totalItems}</strong> shipments
            </span>
            <span className="pagination-page-badge" id="pagination-page-info">
              Page <strong className="text-cyan">{validCurrentPage}</strong> of <strong>{totalPages}</strong>
            </span>
          </div>

          <div className="pagination-actions">
            <div className="page-size-selector">
              <label htmlFor="select-page-size" className="page-size-label">
                Show:
              </label>
              <select
                id="select-page-size"
                className="page-size-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Shipments per page"
              >
                <option value={5}>5 / page</option>
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>

            <div className="pagination-nav-group">
              <button
                id="btn-pagination-prev"
                type="button"
                className="pagination-btn pagination-prev-btn"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validCurrentPage <= 1 || totalItems === 0 || loading}
                title={validCurrentPage <= 1 ? 'First page reached' : 'Go to previous page'}
                aria-label="Previous page"
              >
                <ChevronLeft size={15} />
                <span>Previous</span>
              </button>

              <div className="pagination-pages-list">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    id={`btn-page-${pageNum}`}
                    type="button"
                    className={`pagination-number-btn ${pageNum === validCurrentPage ? 'active' : ''}`}
                    onClick={() => setCurrentPage(pageNum)}
                    aria-label={`Page ${pageNum}`}
                    aria-current={pageNum === validCurrentPage ? 'page' : undefined}
                  >
                    {pageNum}
                  </button>
                ))}
              </div>

              <button
                id="btn-pagination-next"
                type="button"
                className="pagination-btn pagination-next-btn"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validCurrentPage >= totalPages || totalItems === 0 || loading}
                title={validCurrentPage >= totalPages ? 'Last page reached' : 'Go to next page'}
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
