import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Package,
  Calendar,
  Clock,
  Truck,
  DollarSign,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Building2,
  MapPin,
  ArrowRight,
  Zap,
  Boxes,
  Plane,
  Ship,
  FileText,
  RefreshCw,
  Radio,
  Database,
  Activity
} from 'lucide-react';
import { apiService } from '../services/api';

export default function ShipmentDetailsModal({
  isOpen,
  onClose,
  shipment,
  onSelectForPrescription
}) {
  const [predictionData, setPredictionData] = useState(null);
  const [loadingPrediction, setLoadingPrediction] = useState(false);
  const [predictionError, setPredictionError] = useState(null);

  const runLivePrediction = useCallback(async (targetShipment) => {
    if (!targetShipment) return;
    const expected = Number(
      targetShipment.scheduled_shipping_days ??
      targetShipment.expected_delivery_days ??
      targetShipment['Days for shipment (scheduled)'] ??
      14
    );
    const elapsed = Number(
      targetShipment.actual_shipping_days ??
      targetShipment.days_in_transit ??
      targetShipment['Days for shipping (real)'] ??
      0
    );

    const context = {
      shipping_mode: targetShipment.shipping_mode,
      sales: targetShipment.sales ?? targetShipment.order_value,
      customer_segment: targetShipment.customer_segment,
      market: targetShipment.market,
      order_region: targetShipment.order_region,
      department_name: targetShipment.category ?? targetShipment.department_name
    };

    setLoadingPrediction(true);
    setPredictionError(null);

    try {
      const res = await apiService.predictDelay(expected, elapsed, context);
      if (res && !res.success && !res.delay_risk) {
        setPredictionData(null);
        setPredictionError(res.error || 'Unable to compute delay prediction.');
      } else {
        setPredictionData(res);
        if (res?.error) {
          setPredictionError(res.error);
        }
      }
    } catch {
      setPredictionError('Unable to reach the delay prediction service.');
    } finally {
      setLoadingPrediction(false);
    }
  }, []);

  // Automatically fetch individual delay prediction when modal opens for a shipment
  useEffect(() => {
    if (!isOpen || !shipment) return;
    let isCancelled = false;

    queueMicrotask(async () => {
      if (isCancelled) return;
      await runLivePrediction(shipment);
    });

    return () => {
      isCancelled = true;
    };
  }, [isOpen, shipment, runLivePrediction]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !shipment) return null;

  // Format currency helper
  const formatCurrency = (val) => {
    if (val == null || val === '' || isNaN(Number(val))) return null;
    const num = Number(val);
    return `$${num.toLocaleString()}`;
  };

  // Extract core fields safely
  const shipmentId = shipment.shipment_id ?? shipment.id;
  const orderId = shipment.order_id;
  const shippingMode = shipment.shipping_mode;
  const deliveryStatus = shipment.status;

  const scheduledDays =
    shipment.scheduled_shipping_days ??
    shipment.expected_delivery_days ??
    shipment['Days for shipment (scheduled)'];

  const actualDays =
    shipment.actual_shipping_days ??
    shipment.days_in_transit ??
    shipment['Days for shipping (real)'];

  const delayRisk = predictionData?.delay_risk ?? shipment.delay_risk;
  const delayProbability = predictionData?.delay_probability ?? shipment.delay_probability;
  const predictionMessage = predictionData?.message ?? shipment.prediction_message;
  const predictionSource = predictionData?.source ?? shipment.prediction_source ?? 'fallback';
  const modelName = predictionData?.model_name ?? shipment.model_name;

  const sales =
    shipment.sales ??
    shipment.Sales ??
    shipment.order_value ??
    shipment.orderValue;

  const profit =
    shipment.profit ??
    shipment.benefit_per_order ??
    shipment.order_profit_per_order ??
    shipment['Benefit per order'] ??
    shipment['Order Profit Per Order'];

  const shippingCost = shipment.shipping_cost;

  // Determine if shipment is delayed
  const isDelayed =
    (actualDays != null && scheduledDays != null && Number(actualDays) > Number(scheduledDays)) ||
    String(deliveryStatus || '').toLowerCase().includes('late') ||
    String(delayRisk || '').toLowerCase() === 'high';

  const daysOverdue =
    actualDays != null && scheduledDays != null
      ? Math.max(0, Number(actualDays) - Number(scheduledDays))
      : 0;

  const isDueToday =
    actualDays != null && scheduledDays != null && Number(actualDays) === Number(scheduledDays);

  const remainingDays =
    actualDays != null && scheduledDays != null
      ? Math.max(0, Number(scheduledDays) - Number(actualDays))
      : 0;

  const getShippingModeIcon = (mode) => {
    const m = (mode || '').toLowerCase();
    if (m.includes('first') || m.includes('air') || m.includes('express')) {
      return <Plane size={14} className="mode-icon-modal" />;
    }
    if (m.includes('second') || m.includes('truck') || m.includes('ground')) {
      return <Truck size={14} className="mode-icon-modal" />;
    }
    return <Ship size={14} className="mode-icon-modal" />;
  };

  const handlePrescribeAction = () => {
    if (onSelectForPrescription) {
      onSelectForPrescription(shipment);
    }
    onClose();
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipment-details-title"
    >
      <div
        className="modal-content shipment-details-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-box">
            <div className="modal-title-icon-wrapper">
              <Package size={22} className="text-cyan" />
            </div>
            <div>
              <h3 id="shipment-details-title" className="modal-heading">
                Shipment Details — #{shipmentId || 'Record'}
              </h3>
              <p className="modal-subtitle">
                {shipment.product ? shipment.product : 'Logistics Cargo Telemetry & Risk Profile'}
              </p>
            </div>
          </div>
          <button
            id="btn-close-shipment-details"
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close shipment details view"
            title="Close (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        {/* Delayed Shipment Highlight Banner (Requirement 4) */}
        {isDelayed ? (
          <div className="shipment-alert-banner banner-delayed" role="alert">
            <div className="alert-banner-icon-box">
              <AlertTriangle size={20} className="text-rose animate-pulse" />
            </div>
            <div className="alert-banner-text">
              <div className="alert-banner-title">
                <span>Delayed Shipment Detected</span>
                <span className="alert-banner-pill-delayed">Delayed SLA</span>
              </div>
              <p className="alert-banner-desc">
                {daysOverdue > 0 ? (
                  <>
                    Actual transit time of <strong>{actualDays} days</strong> exceeds the scheduled timeline of{' '}
                    <strong>{scheduledDays} days</strong> by <span className="highlight-overdue">+{daysOverdue} day(s)</span>.
                  </>
                ) : (
                  <>
                    This shipment is flagged with a high delay risk score of{' '}
                    <strong>{delayProbability ? `${delayProbability}%` : 'High'}</strong> and requires proactive mitigation.
                  </>
                )}
              </p>
            </div>
          </div>
        ) : isDueToday ? (
          <div className="shipment-alert-banner banner-approaching" role="alert">
            <div className="alert-banner-icon-box">
              <Clock size={20} className="text-amber" />
            </div>
            <div className="alert-banner-text">
              <div className="alert-banner-title">
                <span>Approaching SLA Deadline</span>
                <span className="alert-banner-pill-warning">Due Today</span>
              </div>
              <p className="alert-banner-desc">
                Transit duration has reached the scheduled window of <strong>{scheduledDays} days</strong>. Monitor final mile handoff.
              </p>
            </div>
          </div>
        ) : (
          <div className="shipment-alert-banner banner-on-schedule" role="status">
            <div className="alert-banner-icon-box">
              <CheckCircle2 size={20} className="text-green" />
            </div>
            <div className="alert-banner-text">
              <div className="alert-banner-title">
                <span>Shipment On Schedule</span>
                <span className="alert-banner-pill-normal">Within SLA</span>
              </div>
              <p className="alert-banner-desc">
                Transit progress is operating within the committed delivery threshold. {remainingDays} day(s) remaining.
              </p>
            </div>
          </div>
        )}

        {/* Modal Body / Information Grid */}
        <div className="shipment-details-body">
          {/* Live Delay Prediction Insight (POST /predict-delay) */}
          <div className="details-prediction-panel" id="shipment-prediction-panel">
            <div className="prediction-panel-header">
              <div className="prediction-panel-title-group">
                <Activity size={15} className="text-cyan" />
                <span className="prediction-panel-title">Live Delay Prediction</span>
                {predictionSource === 'backend' ? (
                  <span
                    className="source-indicator source-backend"
                    title={modelName ? `Evaluated by FastAPI with ${modelName}` : "Evaluated by FastAPI POST /predict-delay endpoint"}
                  >
                    <Radio size={10} className="pulse" />
                    <span>FastAPI Live{modelName ? ` (${modelName})` : ''}</span>
                  </span>
                ) : (
                  <span
                    className="source-indicator source-fallback"
                    title="Using offline risk model fallback data"
                  >
                    <Database size={10} />
                    <span>Offline Fallback</span>
                  </span>
                )}
              </div>

              <button
                id="btn-recheck-prediction"
                type="button"
                className="btn btn-xs btn-outline-cyan"
                onClick={() => runLivePrediction(shipment)}
                disabled={loadingPrediction}
                title="Run delay prediction via POST /predict-delay"
              >
                <RefreshCw size={12} className={loadingPrediction ? 'spin' : ''} />
                <span>{loadingPrediction ? 'Predicting...' : 'Run Prediction'}</span>
              </button>
            </div>

            {loadingPrediction ? (
              <div className="prediction-loading-row" role="status" aria-live="polite">
                <RefreshCw size={15} className="spin text-cyan" />
                <span>Evaluating delay prediction for Shipment #{shipmentId}...</span>
              </div>
            ) : (
              <>
                {predictionError && (
                  <div className="prediction-notice-banner" role="alert">
                    <AlertTriangle size={14} className="text-amber" />
                    <span>{predictionError}</span>
                  </div>
                )}

                {delayRisk && (
                  <div className={`prediction-panel-result risk-${String(delayRisk).toLowerCase()}`}>
                    <div className="prediction-badges-wrap">
                      <span
                        className={`badge ${
                          String(delayRisk).toLowerCase() === 'high'
                            ? 'badge-risk-high'
                            : String(delayRisk).toLowerCase() === 'medium'
                            ? 'badge-risk-medium'
                            : 'badge-risk-low'
                        }`}
                      >
                        {String(delayRisk).toLowerCase() === 'high' ? (
                          <ShieldAlert size={12} className="badge-icon" />
                        ) : String(delayRisk).toLowerCase() === 'medium' ? (
                          <Clock size={12} className="badge-icon" />
                        ) : (
                          <ShieldCheck size={12} className="badge-icon" />
                        )}
                        <span>{delayRisk} Risk</span>
                      </span>

                      {delayProbability != null ? (
                        <span className="badge badge-tag" title="Predicted Delay Probability">
                          <strong>{delayProbability}%</strong> Delay Probability
                        </span>
                      ) : (
                        <span className="badge badge-unavailable" title="Delay probability not provided">
                          Probability Unavailable
                        </span>
                      )}

                      {modelName ? (
                        <span className="badge badge-model" title="Trained Classifier Architecture">
                          <strong>Model:</strong> {modelName}
                        </span>
                      ) : (
                        <span className="badge badge-unavailable" title="Model name not provided">
                          Model Unavailable
                        </span>
                      )}
                    </div>

                    <p className="prediction-panel-message">
                      {predictionMessage || 'No prediction message available.'}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Section 1: Core Shipment & Order Identifiers */}
          <div className="details-section">
            <h4 className="details-section-title">
              <FileText size={15} className="text-cyan" />
              <span>Core Identification & Transit Schedule</span>
            </h4>
            <div className="details-cards-grid">
              {/* Shipment ID */}
              <div className="details-field-card">
                <span className="details-field-label">Shipment ID</span>
                <div className="details-field-value font-mono">
                  {shipmentId != null ? `#${shipmentId}` : <span className="value-not-available">Not Available</span>}
                </div>
              </div>

              {/* Order ID */}
              <div className="details-field-card">
                <span className="details-field-label">Order ID</span>
                <div className="details-field-value font-mono">
                  {orderId ? orderId : <span className="value-not-available">Not Available</span>}
                </div>
              </div>

              {/* Scheduled Shipping Days */}
              <div className="details-field-card">
                <span className="details-field-label">Scheduled Shipping Days</span>
                <div className="details-field-value">
                  {scheduledDays != null ? (
                    <span className="days-badge scheduled-days">
                      <Calendar size={13} />
                      <span>{scheduledDays} Days</span>
                    </span>
                  ) : (
                    <span className="value-not-available">Not Available</span>
                  )}
                </div>
              </div>

              {/* Actual Shipping Days */}
              <div className={`details-field-card ${isDelayed ? 'card-highlight-delayed' : ''}`}>
                <span className="details-field-label">Actual Shipping Days</span>
                <div className="details-field-value">
                  {actualDays != null ? (
                    <span className={`days-badge ${isDelayed ? 'actual-days-delayed' : 'actual-days-normal'}`}>
                      <Clock size={13} />
                      <span>{actualDays} Days</span>
                      {daysOverdue > 0 && <span className="overdue-tag">+{daysOverdue}d</span>}
                    </span>
                  ) : (
                    <span className="value-not-available">Not Available</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Delivery Status & Risk Classification */}
          <div className="details-section">
            <h4 className="details-section-title">
              <ShieldAlert size={15} className="text-rose" />
              <span>Delivery Status & Late Risk Classification</span>
            </h4>
            <div className="details-cards-grid">
              {/* Shipping Mode */}
              <div className="details-field-card">
                <span className="details-field-label">Shipping Mode</span>
                <div className="details-field-value">
                  {shippingMode ? (
                    <span className="shipping-mode-pill">
                      {getShippingModeIcon(shippingMode)}
                      <span>{shippingMode}</span>
                    </span>
                  ) : (
                    <span className="value-not-available">Not Available</span>
                  )}
                </div>
              </div>

              {/* Delivery Status */}
              <div className="details-field-card">
                <span className="details-field-label">Delivery Status</span>
                <div className="details-field-value">
                  {deliveryStatus ? (
                    <span
                      className={`status-pill ${
                        isDelayed
                          ? 'status-late-risk'
                          : isDueToday
                          ? 'status-approaching'
                          : 'status-on-schedule'
                      }`}
                    >
                      <span
                        className={`status-dot ${
                          isDelayed ? 'dot-red' : isDueToday ? 'dot-amber' : 'dot-green'
                        }`}
                      />
                      <span>{deliveryStatus}</span>
                    </span>
                  ) : (
                    <span className="value-not-available">Not Available</span>
                  )}
                </div>
              </div>

              {/* Late Delivery Risk Badge */}
              <div className="details-field-card">
                <span className="details-field-label">Late Delivery Risk</span>
                <div className="details-field-value">
                  {delayRisk ? (
                    <span
                      className={`badge ${
                        String(delayRisk).toLowerCase() === 'high'
                          ? 'badge-risk-high'
                          : String(delayRisk).toLowerCase() === 'medium'
                          ? 'badge-risk-medium'
                          : 'badge-risk-low'
                      }`}
                    >
                      {String(delayRisk).toLowerCase() === 'high' ? (
                        <ShieldAlert size={12} className="badge-icon" />
                      ) : String(delayRisk).toLowerCase() === 'medium' ? (
                        <Clock size={12} className="badge-icon" />
                      ) : (
                        <ShieldCheck size={12} className="badge-icon" />
                      )}
                      <span>{delayRisk} Risk</span>
                    </span>
                  ) : (
                    <span className="value-not-available">Not Available</span>
                  )}
                </div>
              </div>

              {/* ML Predicted Delay Probability */}
              <div className="details-field-card">
                <span className="details-field-label">Delay Probability (ML Score)</span>
                <div className="details-field-value">
                  {delayProbability != null ? (
                    <div className="details-prob-wrapper">
                      <span
                        className={`prob-text ${
                          String(delayRisk).toLowerCase() === 'high'
                            ? 'text-rose'
                            : String(delayRisk).toLowerCase() === 'medium'
                            ? 'text-amber'
                            : 'text-green'
                        }`}
                      >
                        {delayProbability}%
                      </span>
                      <div className="mini-prob-track details-prob-bar">
                        <div
                          className={`mini-prob-fill ${
                            String(delayRisk).toLowerCase() === 'high'
                              ? 'fill-danger'
                              : String(delayRisk).toLowerCase() === 'medium'
                              ? 'fill-warning'
                              : 'fill-success'
                          }`}
                          style={{ width: `${Math.min(100, delayProbability)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <span className="value-not-available">Unavailable</span>
                  )}
                </div>
              </div>

              {/* Prediction Engine & ML Model Architecture */}
              <div className="details-field-card">
                <span className="details-field-label">Prediction Engine / Model</span>
                <div className="details-field-value">
                  {modelName ? (
                    <span className="badge badge-model" title="Trained Classifier Model">
                      {modelName}
                    </span>
                  ) : (
                    <span className="value-not-available">Unavailable</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Financial Overview (Sales and Profit information, if available) */}
          <div className="details-section">
            <h4 className="details-section-title">
              <DollarSign size={15} className="text-green" />
              <span>Financial Overview & Order Value</span>
            </h4>
            <div className="details-cards-grid details-cards-grid-3">
              {/* Sales / Order Value */}
              <div className="details-field-card">
                <span className="details-field-label">Sales / Order Value</span>
                <div className="details-field-value text-cyan font-bold">
                  {sales != null ? formatCurrency(sales) : <span className="value-not-available">Not Available</span>}
                </div>
              </div>

              {/* Profit Information */}
              <div className="details-field-card">
                <span className="details-field-label">Order Profit</span>
                <div className="details-field-value text-green font-bold">
                  {profit != null ? formatCurrency(profit) : <span className="value-not-available">Not Available</span>}
                </div>
              </div>

              {/* Shipping Cost */}
              <div className="details-field-card">
                <span className="details-field-label">Shipping Freight Cost</span>
                <div className="details-field-value font-bold">
                  {shippingCost != null ? formatCurrency(shippingCost) : <span className="value-not-available">Not Available</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Routing & Product Context */}
          <div className="details-section">
            <h4 className="details-section-title">
              <MapPin size={15} className="text-purple" />
              <span>Logistics Route & Supplier</span>
            </h4>
            <div className="details-route-box">
              <div className="details-route-flow">
                <div className="route-node">
                  <span className="route-node-dot origin-dot" />
                  <span className="route-node-label">Origin:</span>
                  <strong className="route-node-val">{shipment.origin || 'Not Available'}</strong>
                </div>
                <div className="route-flow-arrow">
                  <div className="route-flow-line" />
                  <ArrowRight size={14} className="text-cyan" />
                </div>
                <div className="route-node">
                  <span className="route-node-dot destination-dot" />
                  <span className="route-node-label">Destination:</span>
                  <strong className="route-node-val">{shipment.destination || 'Not Available'}</strong>
                </div>
              </div>

              <div className="details-meta-row">
                <div className="details-meta-item">
                  <Building2 size={13} className="text-muted" />
                  <span className="meta-item-label">Supplier:</span>
                  <strong>{shipment.supplier || 'Not Available'}</strong>
                </div>
                <div className="details-meta-item">
                  <Boxes size={13} className="text-muted" />
                  <span className="meta-item-label">Category:</span>
                  <strong>{shipment.category || 'Not Available'}</strong>
                </div>
                {shipment.customer_segment && (
                  <div className="details-meta-item">
                    <span className="meta-item-label">Segment:</span>
                    <strong>{shipment.customer_segment}</strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer shipment-details-footer">
          <button
            id="btn-close-details-footer"
            type="button"
            className="btn btn-outline-cyan btn-sm"
            onClick={onClose}
          >
            <span>Close</span>
          </button>

          {onSelectForPrescription && (
            <button
              id="btn-details-prescribe-action"
              type="button"
              className="btn btn-primary btn-sm btn-prescribe-action"
              onClick={handlePrescribeAction}
              title="Select this shipment and view prescriptive mitigation options"
            >
              <Zap size={14} />
              <span>Analyze Prescriptions</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
