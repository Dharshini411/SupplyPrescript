import React, { useState, useRef } from 'react';
import {
  CheckCircle,
  PlusCircle,
  Award,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Radio,
  Database,
  TrendingDown,
  TrendingUp,
  Clock,
  DollarSign,
  Loader2,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { apiService } from '../services/api';

export default function DecisionHistory({
  decisions = [],
  outcomes = [],
  shipments = [],
  loading = false,
  error = null,
  dataSource = 'backend',
  onRefresh,
  onOutcomeRecorded
}) {
  const [activeDecisionId, setActiveDecisionId] = useState(null);
  const [actualCost, setActualCost] = useState('');
  const [actualDays, setActualDays] = useState('');
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [formError, setFormError] = useState(null);
  const [validationError, setValidationError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);

  const getOptionBadge = (optionKey) => {
    switch (optionKey) {
      case 'air_freight':
        return <span className="badge badge-air">Expedited Air Freight</span>;
      case 'secondary_supplier':
        return <span className="badge badge-supplier">Secondary Regional Supplier</span>;
      case 'delay_launch':
        return <span className="badge badge-sla">Adjust Milestone / Client SLA</span>;
      default:
        return <span className="badge badge-tag">{optionKey}</span>;
    }
  };

  const handleStartRecording = (dec, matchedShipment) => {
    setActiveDecisionId(dec.decision_id);
    setActualCost(dec.estimated_cost != null ? String(dec.estimated_cost) : '');
    setActualDays(
      matchedShipment?.expected_delivery_days != null
        ? String(matchedShipment.expected_delivery_days)
        : ''
    );
    setOutcomeNotes('');
    setFormError(null);
    setValidationError(null);
  };

  const handleCancelRecording = () => {
    setActiveDecisionId(null);
    setActualCost('');
    setActualDays('');
    setOutcomeNotes('');
    setFormError(null);
    setValidationError(null);
  };

  const handleRecordOutcome = async (decisionId) => {
    if (isSubmitting || submittingRef.current) return;
    setFormError(null);
    setValidationError(null);

    // Schema Validation
    if (actualCost === '' || isNaN(Number(actualCost))) {
      setValidationError('Actual cost is required and must be a valid number.');
      return;
    }
    const numCost = Number(actualCost);
    if (!isFinite(numCost) || numCost < 0) {
      setValidationError('Actual cost must be a non-negative number ($0 or greater).');
      return;
    }

    if (actualDays === '' || isNaN(Number(actualDays))) {
      setValidationError('Actual delivery days is required.');
      return;
    }
    const numDays = Number(actualDays);
    if (!Number.isInteger(numDays) || numDays < 0) {
      setValidationError('Actual delivery days must be a whole non-negative number (0 or greater).');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await apiService.recordOutcome(
        decisionId,
        numCost,
        numDays,
        outcomeNotes.trim()
      );

      if (res && res.success && res.outcome) {
        if (onOutcomeRecorded) {
          onOutcomeRecorded(res.outcome);
        }
        setSuccessNotice({
          decisionId,
          outcomeId: res.outcome.outcome_id,
          message: res.message || 'Shipment outcome recorded successfully in SQLite database.'
        });
        setActiveDecisionId(null);
        setActualCost('');
        setActualDays('');
        setOutcomeNotes('');
        setFormError(null);
        setValidationError(null);
      } else {
        setFormError(res?.error || 'Failed to record outcome. Please verify backend connection.');
      }
    } catch (err) {
      setFormError(err?.message || 'An unexpected error occurred while saving the outcome.');
    } finally {
      setIsSubmitting(false);
      submittingRef.current = false;
    }
  };

  // High-level metrics for closed-loop outcomes
  const verifiedCount = outcomes.length;
  const decisionsCount = decisions.length;
  const verifiedPct = decisionsCount ? Math.round((verifiedCount / decisionsCount) * 100) : 0;
  const totalAuthorized = decisions.reduce((sum, d) => sum + (Number(d.estimated_cost) || 0), 0);
  const totalActual = outcomes.reduce((sum, o) => sum + (Number(o.actual_cost) || 0), 0);

  return (
    <div className="glass-panel decisions-section" id="decision-audit-log">
      <div className="decisions-header">
        <div className="decisions-header-left">
          <h3>Closed-Loop Prescriptive Decision & Outcome Log</h3>
          <p className="decisions-subtitle">
            Audit history of manager interventions, authorized budgets, and verified post-delivery outcomes.
          </p>
        </div>

        <div className="decisions-header-actions">
          {dataSource === 'backend' ? (
            <span
              className="source-indicator source-backend"
              title="Sourced from live FastAPI database (GET /decisions & GET /outcomes)"
            >
              <Radio size={11} className="pulse" />
              <span>FastAPI Live (/decisions & /outcomes)</span>
            </span>
          ) : (
            <span
              className="source-indicator source-fallback"
              title="Operating with local offline storage"
            >
              <Database size={11} />
              <span>Local Storage</span>
            </span>
          )}

          <span className="badge badge-tag" title="Total Decisions Recorded">
            {decisions.length} {decisions.length === 1 ? 'Decision' : 'Decisions'}
          </span>

          <span className="badge badge-risk-low" title="Total Verified Outcomes">
            <CheckCircle2 size={12} />
            {verifiedCount} Verified {verifiedCount === 1 ? 'Outcome' : 'Outcomes'}
          </span>

          {onRefresh && (
            <button
              id="btn-refresh-decisions"
              type="button"
              className="btn btn-xs btn-outline-cyan"
              onClick={onRefresh}
              disabled={loading}
              title="Reload decisions and outcomes from backend"
            >
              <RefreshCw size={12} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh Log'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading Progress Bar */}
      {loading && (
        <div className="table-loading-bar-track mb-4" aria-hidden="true" title="Syncing decisions with FastAPI...">
          <div className="table-loading-bar-fill" />
        </div>
      )}

      {/* Global Success Banner */}
      {successNotice && (
        <div className="outcome-form-alert alert-success mb-4" role="status">
          <CheckCircle size={16} />
          <span style={{ flex: 1 }}>
            <strong>Outcome Verified: </strong>
            Decision #{successNotice.decisionId} logged with Audit ID #{successNotice.outcomeId}. {successNotice.message}
          </span>
          <button
            type="button"
            className="btn btn-xs btn-secondary"
            onClick={() => setSuccessNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Global Error state banner */}
      {error && (
        <div className="recommendation-error-banner mb-4" role="alert">
          <span>
            <AlertCircle size={15} className="text-rose" />
            {error}
          </span>
          {onRefresh && (
            <button
              type="button"
              className="btn btn-xs btn-outline-cyan"
              onClick={onRefresh}
              disabled={loading}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Closed-Loop KPI Overview Bar */}
      {decisions.length > 0 && (
        <div className="outcome-summary-bar">
          <div className="outcome-summary-item">
            <ShieldCheck size={16} className="text-cyan" />
            <span>Audit Fulfillment Rate:</span>
            <span className="outcome-summary-value">{verifiedPct}% ({verifiedCount}/{decisionsCount})</span>
          </div>
          <div className="outcome-summary-item">
            <DollarSign size={16} className="text-cyan" />
            <span>Total Authorized Budget:</span>
            <span className="outcome-summary-value">${totalAuthorized.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div className="outcome-summary-item">
            <DollarSign size={16} className="text-green" />
            <span>Verified Actual Incurred:</span>
            <span className="outcome-summary-value text-green">${totalActual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          {verifiedCount > 0 && (
            <div className="outcome-summary-item">
              <Sparkles size={16} className="text-cyan" />
              <span>Net Variance:</span>
              <span className={`outcome-summary-value ${totalActual <= totalAuthorized ? 'text-green' : 'text-rose'}`}>
                {totalActual <= totalAuthorized
                  ? `-$${(totalAuthorized - totalActual).toFixed(2)} (Savings)`
                  : `+$${(totalActual - totalAuthorized).toFixed(2)} (Over Budget)`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Loading state when decisions list is empty */}
      {loading && decisions.length === 0 && (
        <div className="recommendations-loading-box">
          <RefreshCw size={24} className="spin text-cyan" />
          <span>Loading prescriptive decisions and verified outcomes from FastAPI database...</span>
        </div>
      )}

      {/* Empty State when no decisions exist in DB */}
      {!loading && decisions.length === 0 && (
        <div className="empty-records-state py-12">
          <div className="empty-records-circle mb-3">
            <ShieldCheck size={28} className="text-cyan" />
          </div>
          <h4 className="empty-title">No Prescriptive Decisions Recorded Yet</h4>
          <p className="empty-desc">
            Select a shipment in the dashboard and authorize a prescriptive mitigation action to begin tracking decisions and closed-loop outcomes in SQLite.
          </p>
          {onRefresh && (
            <button
              type="button"
              className="btn btn-sm btn-outline-cyan mt-3"
              onClick={onRefresh}
              disabled={loading}
            >
              <RefreshCw size={13} className={loading ? 'spin' : ''} />
              <span>Check for Decisions</span>
            </button>
          )}
        </div>
      )}

      <div className="decisions-list">
        {decisions.map((dec) => {
          const matchedShipment = shipments.find((s) => s.shipment_id === dec.shipment_id);
          const outcome = outcomes.find((o) => o.decision_id === dec.decision_id);
          const isRecording = activeDecisionId === dec.decision_id;

          // Cost comparisons
          const estCost = Number(dec.estimated_cost) || 0;
          const actCost = outcome ? (Number(outcome.actual_cost) || 0) : null;
          const costDiff = outcome != null ? Number((actCost - estCost).toFixed(2)) : null;
          const costDiffAbs = costDiff != null ? Math.abs(costDiff) : null;
          const costPct = estCost > 0 && costDiffAbs != null ? Math.round((costDiffAbs / estCost) * 100) : 0;

          // Delivery time comparisons
          const targetDays = matchedShipment?.expected_delivery_days != null
            ? Number(matchedShipment.expected_delivery_days)
            : null;
          const actDays = outcome ? Number(outcome.actual_delivery_days) : null;
          const timeDiff = targetDays != null && actDays != null ? actDays - targetDays : null;

          return (
            <div key={dec.decision_id} className="decision-card">
              <div className="decision-card-top">
                <div className="decision-meta-left">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span className="decision-id-tag">Decision #{dec.decision_id}</span>
                    <span className="decision-id-tag text-muted">Shipment #{dec.shipment_id}</span>
                  </div>
                  <h4 className="decision-title">
                    {matchedShipment?.product || dec.product || `Shipment #${dec.shipment_id}`}
                  </h4>
                  {matchedShipment && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Order {matchedShipment.order_id || `#${matchedShipment.shipment_id}`} • {matchedShipment.origin} → {matchedShipment.destination}
                    </span>
                  )}
                  <div className="decision-badges">
                    {getOptionBadge(dec.selected_option)}
                    <span className="badge badge-risk-low">
                      <CheckCircle size={12} />
                      Authorized
                    </span>
                    {outcome && (
                      <span className="badge badge-tag" style={{ borderColor: 'rgba(52, 211, 153, 0.4)', color: '#34d399' }}>
                        <Award size={11} />
                        Outcome Verified
                      </span>
                    )}
                  </div>
                </div>

                <div className="decision-meta-right">
                  <div className="cost-tag">
                    <span className="cost-tag-label">Authorized Budget</span>
                    <span className="cost-tag-value">
                      ${estCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <span className="decision-timestamp">
                    {new Date(dec.recorded_at).toLocaleDateString()} {new Date(dec.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {dec.notes && (
                <p className="decision-notes">
                  <strong>Manager Rationale: </strong>
                  {dec.notes}
                </p>
              )}

              {/* Outcome Display or Closed-loop Entry Form */}
              <div className="outcome-section">
                {outcome ? (
                  <div className="outcome-card">
                    <div className="outcome-title-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Award size={18} className="text-cyan" />
                        <span className="outcome-title">Closed-Loop Verified Outcome</span>
                      </div>
                      <span className="decision-id-tag" style={{ color: '#34d399' }}>
                        Outcome ID #{outcome.outcome_id}
                      </span>
                    </div>

                    {/* Estimated vs Actual Cost & Delivery Time Comparisons */}
                    <div className="outcome-stats-grid">
                      {/* Cost Comparison Box */}
                      <div className="outcome-stat-box">
                        <span className="outcome-stat-label">Actual Cost Incurred</span>
                        <span className="outcome-stat-value text-cyan">
                          ${actCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="outcome-stat-sub text-muted">
                          Budget: ${estCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>

                      {/* Cost Variance Box */}
                      <div className="outcome-stat-box">
                        <span className="outcome-stat-label">Cost Variance</span>
                        <span className={`outcome-stat-value ${costDiff <= 0 ? 'text-green' : 'text-rose'}`}>
                          {costDiff <= 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
                          {costDiff < 0
                            ? `-$${costDiffAbs.toFixed(2)}`
                            : costDiff === 0
                            ? '$0.00'
                            : `+$${costDiff.toFixed(2)}`}
                        </span>
                        <span className={`outcome-stat-sub ${costDiff <= 0 ? 'text-green' : 'text-rose'}`}>
                          {costDiff < 0
                            ? `${costPct}% Under Budget`
                            : costDiff === 0
                            ? 'On Exact Budget'
                            : `${costPct}% Over Budget`}
                        </span>
                      </div>

                      {/* Delivery Time Comparison Box */}
                      <div className="outcome-stat-box">
                        <span className="outcome-stat-label">Actual Delivery Days</span>
                        <span className="outcome-stat-value text-green">
                          <Clock size={14} />
                          {outcome.actual_delivery_days} {outcome.actual_delivery_days === 1 ? 'day' : 'days'}
                        </span>
                        <span className="outcome-stat-sub text-muted">
                          {targetDays != null ? `Scheduled: ${targetDays} days` : 'Fulfillment Complete'}
                        </span>
                      </div>

                      {/* Schedule Variance Box */}
                      {timeDiff != null && (
                        <div className="outcome-stat-box">
                          <span className="outcome-stat-label">Schedule Variance</span>
                          <span className={`outcome-stat-value ${timeDiff <= 0 ? 'text-green' : 'text-rose'}`}>
                            {timeDiff < 0
                              ? `-${Math.abs(timeDiff)} ${Math.abs(timeDiff) === 1 ? 'day' : 'days'}`
                              : timeDiff === 0
                              ? '0 days'
                              : `+${timeDiff} ${timeDiff === 1 ? 'day' : 'days'}`}
                          </span>
                          <span className={`outcome-stat-sub ${timeDiff <= 0 ? 'text-green' : 'text-rose'}`}>
                            {timeDiff < 0
                              ? 'Ahead of Schedule'
                              : timeDiff === 0
                              ? 'On Schedule'
                              : 'Schedule Exceeded'}
                          </span>
                        </div>
                      )}
                    </div>

                    {outcome.notes && (
                      <p className="outcome-notes">
                        <strong>Resolution Notes: </strong>
                        {outcome.notes}
                      </p>
                    )}
                  </div>
                ) : isRecording ? (
                  <div className="outcome-form-card">
                    <div className="outcome-form-header">
                      <h5>Record Post-Delivery Outcome for Decision #{dec.decision_id}</h5>
                    </div>

                    {/* Inline Validation Alert */}
                    {validationError && (
                      <div className="outcome-form-alert alert-error" role="alert">
                        <AlertCircle size={15} />
                        <span>{validationError}</span>
                      </div>
                    )}

                    {/* Server Error Alert */}
                    {formError && (
                      <div className="outcome-form-alert alert-error" role="alert">
                        <AlertCircle size={15} />
                        <span>{formError}</span>
                      </div>
                    )}

                    <div className="outcome-form-grid">
                      <div className="form-group">
                        <label className="form-label" htmlFor={`actual-cost-${dec.decision_id}`}>
                          Actual Cost Incurred ($) *
                        </label>
                        <input
                          id={`actual-cost-${dec.decision_id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="e.g. 1650.00"
                          value={actualCost}
                          disabled={isSubmitting}
                          onChange={(e) => {
                            setActualCost(e.target.value);
                            setValidationError(null);
                            setFormError(null);
                          }}
                          className="form-input"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor={`actual-days-${dec.decision_id}`}>
                          Actual Delivery Days *
                        </label>
                        <input
                          id={`actual-days-${dec.decision_id}`}
                          type="number"
                          min="0"
                          step="1"
                          placeholder="e.g. 11"
                          value={actualDays}
                          disabled={isSubmitting}
                          onChange={(e) => {
                            setActualDays(e.target.value);
                            setValidationError(null);
                            setFormError(null);
                          }}
                          className="form-input"
                        />
                      </div>
                      <div className="form-group full-width">
                        <label className="form-label" htmlFor={`outcome-notes-${dec.decision_id}`}>
                          Resolution Notes (Optional)
                        </label>
                        <input
                          id={`outcome-notes-${dec.decision_id}`}
                          type="text"
                          placeholder="e.g. Delivered on schedule via air freight; customer SLA fulfilled."
                          value={outcomeNotes}
                          disabled={isSubmitting}
                          onChange={(e) => {
                            setOutcomeNotes(e.target.value);
                            setFormError(null);
                          }}
                          className="form-input"
                        />
                      </div>
                    </div>
                    <div className="outcome-form-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isSubmitting}
                        onClick={handleCancelRecording}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isSubmitting}
                        onClick={() => handleRecordOutcome(dec.decision_id)}
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 size={13} className="spin" />
                            <span>Saving Outcome...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle size={13} />
                            <span>Save Verified Outcome</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="outcome-placeholder-row">
                    <span className="text-muted text-sm">Outcome pending delivery fulfillment</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleStartRecording(dec, matchedShipment)}
                    >
                      <PlusCircle size={14} />
                      <span>Log Actual Outcome</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
