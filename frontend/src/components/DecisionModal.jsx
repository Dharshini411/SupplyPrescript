import React, { useState, useRef, useEffect } from 'react';
import { X, CheckCircle, AlertCircle, DollarSign, ShieldCheck, Loader2 } from 'lucide-react';
import { apiService } from '../services/api';

export default function DecisionModal({
  isOpen,
  onClose,
  shipment,
  option,
  onDecisionSaved
}) {
  const [cost, setCost] = useState(option?.estimated_cost || 0);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const [prevTargetKey, setPrevTargetKey] = useState(null);
  const currentTargetKey = option ? `${shipment?.shipment_id}_${option?.id}` : null;

  if (currentTargetKey && currentTargetKey !== prevTargetKey) {
    setPrevTargetKey(currentTargetKey);
    setCost(option?.estimated_cost || 0);
    setNotes('');
    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(false);
  }

  useEffect(() => {
    isSubmittingRef.current = false;
  }, [currentTargetKey]);

  if (!isOpen || !shipment || !option) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setError(null);

    try {
      const shipmentId = Number(shipment.shipment_id);
      if (!shipmentId || isNaN(shipmentId)) {
        setError('Invalid shipment identifier.');
        setIsSubmitting(false);
        isSubmittingRef.current = false;
        return;
      }

      const numericCost = Number(cost);
      if (isNaN(numericCost) || numericCost < 0) {
        setError('Estimated cost must be a non-negative number.');
        setIsSubmitting(false);
        isSubmittingRef.current = false;
        return;
      }

      // Map option ID to backend Literal: "air_freight" | "secondary_supplier" | "delay_launch"
      let backendOption = 'secondary_supplier';
      const optId = String(option.id || '').toLowerCase();
      if (optId.includes('air')) {
        backendOption = 'air_freight';
      } else if (optId.includes('delay') || optId.includes('sla')) {
        backendOption = 'delay_launch';
      } else {
        backendOption = 'secondary_supplier';
      }

      const res = await apiService.saveDecision(
        shipmentId,
        backendOption,
        numericCost,
        notes
      );

      if (res.success) {
        setSuccessMessage(res.message || 'Prescription decision committed to closed-loop database!');
        setTimeout(() => {
          onDecisionSaved({
            ...res.decision,
            product: shipment.product,
            option_title: option.name,
            notes: notes || res.decision?.notes
          });
          onClose();
        }, 1200);
      } else {
        setError(res.error || 'Failed to record decision. Please check backend status.');
      }
    } catch (err) {
      setError(err.message || 'An error occurred while saving.');
    } finally {
      setIsSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-box">
            <ShieldCheck size={24} className="icon-cyan" />
            <div>
              <h3>Confirm Prescriptive Decision</h3>
              <p className="modal-subtitle">
                Commit delay mitigation action to closed-loop decision registry
              </p>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {/* Success / Error notification */}
        {successMessage ? (
          <div className="alert-box alert-success">
            <CheckCircle size={18} />
            <span>{successMessage}</span>
          </div>
        ) : error ? (
          <div className="alert-box alert-danger">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="decision-form">
          {/* Target Shipment Summary */}
          <div className="form-summary-card">
            <div className="form-summary-row">
              <span className="summary-label">Target Shipment:</span>
              <span className="summary-value font-bold">{shipment.product}</span>
            </div>
            <div className="form-summary-row">
              <span className="summary-label">Order Identifier:</span>
              <span className="summary-value">{shipment.order_id || `#${shipment.shipment_id}`}</span>
            </div>
            <div className="form-summary-row">
              <span className="summary-label">Selected Mitigation:</span>
              <span className="summary-value text-cyan font-bold">{option.name}</span>
            </div>
            <div className="form-summary-row">
              <span className="summary-label">Estimated Additional Cost:</span>
              <span className="summary-value text-cyan font-bold">+${Number(option.estimated_cost || 0).toLocaleString()}</span>
            </div>
            <div className="form-summary-row">
              <span className="summary-label">Total Delivery Time:</span>
              <span className="summary-value text-white font-bold">{option.new_delivery_days} days</span>
            </div>
            <div className="form-summary-row">
              <span className="summary-label">Days Saved:</span>
              <span className="summary-value text-green font-bold">
                {option.transit_reduction_days > 0
                  ? `${option.transit_reduction_days} days saved`
                  : '0 days (SLA Extended)'}
              </span>
            </div>
            <div className="form-summary-row">
              <span className="summary-label">Risk Impact:</span>
              <span className="summary-value text-purple font-bold">{option.risk_reduction}</span>
            </div>
          </div>

          {/* Negotiated / Estimated Cost input */}
          <div className="form-group">
            <label htmlFor="decision-cost-input" className="form-label">
              Estimated / Negotiated Extra Cost ($)
            </label>
            <div className="input-with-icon">
              <DollarSign size={16} className="input-icon" />
              <input
                id="decision-cost-input"
                type="number"
                min="0"
                step="10"
                required
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="form-input"
              />
            </div>
            <span className="form-hint">
              Baseline quote is ${option.estimated_cost}. You can adjust with supplier-negotiated rates.
            </span>
          </div>

          {/* Justification & Notes */}
          <div className="form-group">
            <label htmlFor="decision-notes-input" className="form-label">
              Manager Decision Notes & Justification (Optional)
            </label>
            <textarea
              id="decision-notes-input"
              rows="3"
              placeholder="e.g. Authorized expedited dispatch to prevent $64k assembly line stoppage."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="form-textarea"
            />
          </div>

          {/* Modal Footer Buttons */}
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              id="btn-confirm-decision"
              className="btn btn-primary"
              disabled={isSubmitting || !!successMessage}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>Recording Decision...</span>
                </>
              ) : (
                <>
                  <CheckCircle size={16} />
                  <span>Authorize & Save Decision</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
