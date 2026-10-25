import React, { useState } from 'react';
import { X, Sliders, Play, AlertTriangle, ShieldCheck, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { apiService } from '../services/api';

export default function DelayPredictorModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  const [expectedDays, setExpectedDays] = useState(14);
  const [daysElapsed, setDaysElapsed] = useState(12);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);

  const handlePredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await apiService.predictDelay(expectedDays, daysElapsed);
      setPrediction(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-box">
            <Sliders size={24} className="icon-cyan" />
            <div>
              <h3>Delay Prediction Simulator</h3>
              <p className="modal-subtitle">
                Test predictive ML logic on transit duration vs SLA expected delivery days
              </p>
            </div>
          </div>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handlePredict} className="predictor-form">
          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="sim-expected-days" className="form-label">
                Scheduled / Expected Delivery (Days)
              </label>
              <input
                id="sim-expected-days"
                type="number"
                min="1"
                max="60"
                value={expectedDays}
                onChange={(e) => setExpectedDays(Number(e.target.value))}
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="sim-elapsed-days" className="form-label">
                Actual Days in Transit
              </label>
              <input
                id="sim-elapsed-days"
                type="number"
                min="0"
                max="60"
                value={daysElapsed}
                onChange={(e) => setDaysElapsed(Number(e.target.value))}
                className="form-input"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            id="btn-run-simulation"
            className="btn btn-primary w-full"
            disabled={loading}
          >
            <Play size={16} />
            <span>{loading ? 'Evaluating Model...' : 'Run Delay Prediction'}</span>
          </button>
        </form>

        {/* Prediction Results */}
        {prediction && (
          <div className="prediction-result-box">
            <div className="prediction-header">
              <span className="pred-subtitle">Model Output & Recommendation:</span>
              <span
                className={`badge ${
                  prediction.delay_risk === 'High'
                    ? 'badge-risk-high'
                    : prediction.delay_risk === 'Medium'
                    ? 'badge-risk-medium'
                    : 'badge-risk-low'
                }`}
              >
                {prediction.delay_risk === 'High' ? (
                  <ShieldAlert size={14} />
                ) : prediction.delay_risk === 'Medium' ? (
                  <AlertTriangle size={14} />
                ) : (
                  <ShieldCheck size={14} />
                )}
                {prediction.delay_risk} Risk
              </span>
            </div>

            <p className="prediction-msg">{prediction.message}</p>

            <div className="pred-stats-grid">
              <div className="pred-stat-card">
                <span className="stat-name">SLA Ratio</span>
                <span className="stat-number">
                  {Math.round((daysElapsed / expectedDays) * 100)}%
                </span>
              </div>
              <div className="pred-stat-card">
                <span className="stat-name">Delay Probability</span>
                <span className="stat-number text-cyan">
                  {prediction.delay_probability || (prediction.delay_risk === 'High' ? 88 : 25)}%
                </span>
              </div>
              <div className="pred-stat-card">
                <span className="stat-name">Backend Source</span>
                <span className="stat-number text-muted">
                  {prediction.source === 'backend' ? 'FastAPI API' : 'Client Model'}
                </span>
              </div>
            </div>

            <div className="pred-recommended-action">
              <strong>Prescriptive Guideline: </strong>
              {prediction.delay_risk === 'High'
                ? 'High probability of SLA breach. Recommend activating Expedited Air Freight or Secondary Supplier immediately.'
                : prediction.delay_risk === 'Medium'
                ? 'Approaching SLA threshold. Recommend evaluating regional buffer inventory dispatch.'
                : 'Shipment is tracking normally. Standard freight corridor is optimal.'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
