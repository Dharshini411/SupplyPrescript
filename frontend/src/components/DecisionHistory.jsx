import React, { useState } from 'react';
import {
  CheckCircle,
  PlusCircle,
  Award,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Radio,
  Database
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
  const [submitting, setSubmitting] = useState(false);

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

  const handleRecordOutcome = async (decisionId) => {
    if (!actualCost || !actualDays || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiService.recordOutcome(
        decisionId,
        Number(actualCost),
        Number(actualDays),
        outcomeNotes
      );
      if (res.success) {
        onOutcomeRecorded(res.outcome);
        setActiveDecisionId(null);
        setActualCost('');
        setActualDays('');
        setOutcomeNotes('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="glass-panel decisions-section" id="decision-audit-log">
      <div className="decisions-header">
        <div>
          <h3>Closed-Loop Prescriptive Decision Log</h3>
          <p className="decisions-subtitle">
            Audit history of manager interventions, authorized budgets, and verified post-delivery outcomes.
          </p>
        </div>

        <div className="decisions-header-actions">
          {dataSource === 'backend' ? (
            <span
              className="source-indicator source-backend"
              title="Sourced from live FastAPI database (GET /decisions)"
            >
              <Radio size={11} className="pulse" />
              <span>FastAPI Live (/decisions)</span>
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

          {onRefresh && (
            <button
              id="btn-refresh-decisions"
              type="button"
              className="btn btn-xs btn-outline-cyan"
              onClick={onRefresh}
              disabled={loading}
              title="Reload decisions from GET /decisions"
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

      {/* Error state banner */}
      {error && (
        <div className="recommendation-error-banner" role="alert">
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

      {/* Loading state when decisions list is empty */}
      {loading && decisions.length === 0 && (
        <div className="recommendations-loading-box">
          <RefreshCw size={24} className="spin text-cyan" />
          <span>Loading prescriptive decisions from FastAPI database...</span>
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
            Select a shipment in the dashboard and authorize a prescriptive mitigation action to begin tracking decisions in SQLite.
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
                  </div>
                </div>

                <div className="decision-meta-right">
                  <div className="cost-tag">
                    <span className="cost-tag-label">Authorized Budget</span>
                    <span className="cost-tag-value">${dec.estimated_cost?.toLocaleString()}</span>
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
                    <div className="outcome-title-row">
                      <Award size={16} className="text-cyan" />
                      <span className="outcome-title">Closed-Loop Verified Outcome</span>
                    </div>
                    <div className="outcome-stats">
                      <div className="outcome-stat">
                        <span className="stat-label">Actual Cost Incurred:</span>
                        <span className="stat-val font-bold text-cyan">
                          ${outcome.actual_cost?.toLocaleString()}
                        </span>
                      </div>
                      <div className="outcome-stat">
                        <span className="stat-label">Actual Delivery Days:</span>
                        <span className="stat-val font-bold text-green">
                          {outcome.actual_delivery_days} days
                        </span>
                      </div>
                      <div className="outcome-stat">
                        <span className="stat-label">Variance:</span>
                        <span className={`stat-val font-bold ${outcome.actual_cost <= dec.estimated_cost ? 'text-green' : 'text-rose'}`}>
                          {outcome.actual_cost <= dec.estimated_cost
                            ? `-$${dec.estimated_cost - outcome.actual_cost} (Under Budget)`
                            : `+$${outcome.actual_cost - dec.estimated_cost} (Over Budget)`}
                        </span>
                      </div>
                    </div>
                    {outcome.notes && <p className="outcome-notes">{outcome.notes}</p>}
                  </div>
                ) : isRecording ? (
                  <div className="outcome-form-card">
                    <div className="outcome-form-header">
                      <h5>Record Post-Delivery Outcome for Decision #{dec.decision_id}</h5>
                    </div>
                    <div className="outcome-form-grid">
                      <div className="form-group">
                        <label className="form-label">Actual Cost Incurred ($)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 1650"
                          value={actualCost}
                          onChange={(e) => setActualCost(e.target.value)}
                          className="form-input"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Actual Delivery Days</label>
                        <input
                          type="number"
                          min="1"
                          placeholder="e.g. 11"
                          value={actualDays}
                          onChange={(e) => setActualDays(e.target.value)}
                          className="form-input"
                        />
                      </div>
                      <div className="form-group full-width">
                        <label className="form-label">Resolution Notes</label>
                        <input
                          type="text"
                          placeholder="e.g. Delivered on time; factory SLA maintained without delay penalty."
                          value={outcomeNotes}
                          onChange={(e) => setOutcomeNotes(e.target.value)}
                          className="form-input"
                        />
                      </div>
                    </div>
                    <div className="outcome-form-actions">
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setActiveDecisionId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={submitting || !actualCost || !actualDays}
                        onClick={() => handleRecordOutcome(dec.decision_id)}
                      >
                        Save Verified Outcome
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="outcome-placeholder-row">
                    <span className="text-muted text-sm">Outcome pending delivery fulfillment</span>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setActiveDecisionId(dec.decision_id);
                        setActualCost(dec.estimated_cost);
                        setActualDays('');
                      }}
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
