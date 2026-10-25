import React, { useState } from 'react';
import { History, CheckCircle, Clock, DollarSign, PlusCircle, ArrowUpRight, Award } from 'lucide-react';
import { apiService } from '../services/api';

export default function DecisionHistory({ decisions, outcomes, onOutcomeRecorded }) {
  const [activeDecisionId, setActiveDecisionId] = useState(null);
  const [actualCost, setActualCost] = useState('');
  const [actualDays, setActualDays] = useState('');
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const getOptionBadge = (optionKey) => {
    switch (optionKey) {
      case 'air_freight':
        return <span className="badge badge-tag">Expedited Air Freight</span>;
      case 'secondary_supplier':
        return <span className="badge badge-tag">Secondary Supplier</span>;
      case 'delay_launch':
        return <span className="badge badge-tag">Adjust Milestone</span>;
      default:
        return <span className="badge badge-tag">{optionKey}</span>;
    }
  };

  const handleRecordOutcome = async (decisionId) => {
    if (!actualCost || !actualDays) return;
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
      </div>

      <div className="decisions-list">
        {decisions.length === 0 ? (
          <div className="empty-state-cell py-8">
            No prescriptive decisions have been authorized yet. Use the delay dashboard to select and authorize interventions.
          </div>
        ) : (
          decisions.map((dec) => {
            const outcome = outcomes.find((o) => o.decision_id === dec.decision_id);
            const isRecording = activeDecisionId === dec.decision_id;

            return (
              <div key={dec.decision_id} className="decision-card">
                <div className="decision-card-top">
                  <div className="decision-meta-left">
                    <span className="decision-id-tag">Decision #{dec.decision_id}</span>
                    <h4 className="decision-title">
                      {dec.product || `Shipment #${dec.shipment_id}`}
                    </h4>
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
          })
        )}
      </div>
    </div>
  );
}
