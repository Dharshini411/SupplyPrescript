import React, { useState, useEffect, useCallback, useRef } from 'react';
import Navbar from './components/Navbar';
import KPICards from './components/KPICards';
import ShipmentTable from './components/ShipmentTable';
import RecommendationComparator from './components/RecommendationComparator';
import DecisionModal from './components/DecisionModal';
import DecisionHistory from './components/DecisionHistory';
import OutcomeEvaluation from './components/OutcomeEvaluation';
import DecisionROI from './components/DecisionROI';
import AdvancedAnalytics from './components/AdvancedAnalytics';
import DelayPredictorModal from './components/DelayPredictorModal';
import ShipmentDetailsModal from './components/ShipmentDetailsModal';
import { apiService } from './services/api';
import { Layers, RefreshCw } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [shipments, setShipments] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [outcomes, setOutcomes] = useState([]);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [backendStatus, setBackendStatus] = useState({ isOnline: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dataSource, setDataSource] = useState('fallback');
  const [lastRefreshedAt, setLastRefreshedAt] = useState(() => new Date());

  // Prevent duplicate concurrent requests when refresh button is clicked repeatedly
  const isFetchingRef = useRef(false);

  // Modals state
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [decisionModalTarget, setDecisionModalTarget] = useState({ shipment: null, option: null });
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [detailsModalShipment, setDetailsModalShipment] = useState(null);

  // Manual reload / refresh handler triggered by user action
  const handleReload = useCallback(async () => {
    // Guard against duplicate requests if a fetch is already in flight
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setLoading(true);

    try {
      const [health, shipmentRes, decisionRes, outcomeRes] = await Promise.all([
        apiService.checkBackendHealth(),
        apiService.getShipments(),
        apiService.getDecisions(),
        apiService.getOutcomes()
      ]);

      setBackendStatus(health);
      const list = shipmentRes.data || [];
      setShipments(list);
      setDataSource(shipmentRes.source || 'fallback');
      setError(shipmentRes.error || (!health.isOnline ? health.error : null));
      setLastRefreshedAt(new Date());

      setDecisions(decisionRes.data || []);
      setOutcomes(outcomeRes.data || []);

      setSelectedShipment((prev) => {
        if (prev && list.some((s) => s.shipment_id === prev.shipment_id)) {
          return list.find((s) => s.shipment_id === prev.shipment_id);
        }
        const highRisk = list.find((s) => String(s?.delay_risk || '').toLowerCase() === 'high');
        return highRisk || list[0] || null;
      });
    } catch (err) {
      console.error('Error reloading supply chain data:', err);
      setError(err.message || 'Failed to reload supply chain data');
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, []);

  // Initial load on mount
  useEffect(() => {
    let active = true;

    const initialFetch = async () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;

      try {
        const [health, shipmentRes, decisionRes, outcomeRes] = await Promise.all([
          apiService.checkBackendHealth(),
          apiService.getShipments(),
          apiService.getDecisions(),
          apiService.getOutcomes()
        ]);

        if (!active) return;

        setBackendStatus(health);
        const list = shipmentRes.data || [];
        setShipments(list);
        setDataSource(shipmentRes.source || 'fallback');
        setError(shipmentRes.error || (!health.isOnline ? health.error : null));
        setLastRefreshedAt(new Date());

        setDecisions(decisionRes.data || []);
        setOutcomes(outcomeRes.data || []);

        setSelectedShipment((prev) => {
          if (prev && list.some((s) => s.shipment_id === prev.shipment_id)) {
            return list.find((s) => s.shipment_id === prev.shipment_id);
          }
          const highRisk = list.find((s) => String(s?.delay_risk || '').toLowerCase() === 'high');
          return highRisk || list[0] || null;
        });
      } catch (err) {
        if (!active) return;
        console.error('Error during initial data fetch:', err);
        setError(err.message || 'Failed to load supply chain data');
      } finally {
        if (active) {
          setLoading(false);
          isFetchingRef.current = false;
        }
      }
    };

    initialFetch();

    return () => {
      active = false;
      isFetchingRef.current = false;
    };
  }, []);

  const handleSelectShipment = (shipment) => {
    setSelectedShipment(shipment);
    setActiveTab('prescriptions');
    // Smooth scroll down to comparator
    setTimeout(() => {
      document.getElementById('prescriptive-tradeoff-panel')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleOpenDecisionModal = (shipment, option) => {
    setDecisionModalTarget({ shipment, option });
    setIsDecisionModalOpen(true);
  };

  const handleOpenShipmentDetails = useCallback((shipment) => {
    setDetailsModalShipment(shipment);
    setIsDetailsModalOpen(true);
    setSelectedShipment(shipment);
  }, []);

  const handleCloseShipmentDetails = useCallback(() => {
    setIsDetailsModalOpen(false);
  }, []);

  const handleDecisionSaved = (newDecision) => {
    setDecisions((prev) => [newDecision, ...prev]);
    // Resync decision history from backend to guarantee complete parity with SQLite
    apiService.getDecisions().then((res) => {
      if (res && Array.isArray(res.data)) {
        setDecisions(res.data);
      }
    }).catch((err) => {
      console.warn('Background sync of decisions after save:', err);
    });
  };

  const handleOutcomeRecorded = (newOutcome) => {
    setOutcomes((prev) => {
      const filtered = prev.filter(
        (o) => o.decision_id !== newOutcome.decision_id && o.outcome_id !== newOutcome.outcome_id
      );
      return [newOutcome, ...filtered];
    });
    // Resync outcome history from backend to guarantee complete parity with SQLite
    apiService.getOutcomes().then((res) => {
      if (res && Array.isArray(res.data)) {
        setOutcomes(res.data);
      }
    }).catch((err) => {
      console.warn('Background sync of outcomes after save:', err);
    });
  };

  return (
    <div className="app-container">
      {/* Navigation Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        backendStatus={{ ...backendStatus, dataSource, loading }}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
      />

      {/* Main Content Area */}
      <main className="main-content">
        {/* API Connection Status & Dashboard Data Refresh Bar */}
        <div className="glass-panel dashboard-status-bar" id="api-connection-status-bar">
          <div className="status-bar-left">
            <div
              className={`connection-status-pill ${backendStatus.isOnline ? 'status-online' : 'status-standalone'}`}
              title={
                backendStatus.isOnline
                  ? `FastAPI /health connected (${backendStatus.data?.status || 'healthy'})`
                  : backendStatus.error || 'FastAPI backend unreachable'
              }
            >
              <span className={`status-indicator-dot ${backendStatus.isOnline ? 'dot-pulse-online' : 'dot-standalone'}`} />
              <span className="status-indicator-text">
                {loading
                  ? 'Syncing with API...'
                  : backendStatus.isOnline
                  ? 'FastAPI Backend Online'
                  : 'FastAPI Backend Offline'}
              </span>
            </div>

            <div className="status-divider" />

            <div className="data-source-info">
              <span className="source-label">Active Source:</span>
              <span className={`source-value ${dataSource === 'backend' ? 'text-cyan font-bold' : 'text-purple font-bold'}`}>
                {dataSource === 'backend'
                  ? 'Live API (GET /shipments)'
                  : 'Offline Fallback (DataCo Sample Data)'}
              </span>
            </div>

            {lastRefreshedAt && (
              <>
                <div className="status-divider hide-mobile" />
                <span className="last-refreshed-time hide-mobile">
                  Last updated: {lastRefreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </>
            )}
          </div>

          <div className="status-bar-right">
            <button
              id="btn-refresh-data-top"
              type="button"
              className={`btn btn-sm btn-refresh-data ${loading ? 'btn-loading' : ''} ${
                dataSource === 'backend' ? 'btn-refresh-online' : 'btn-refresh-fallback'
              }`}
              onClick={handleReload}
              disabled={loading}
              title={
                loading
                  ? 'Refreshing shipment data...'
                  : 'Reload shipment data from the backend API'
              }
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
            </button>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <KPICards shipments={shipments} decisions={decisions} outcomes={outcomes} loading={loading} />

        {/* Dynamic Views based on activeTab */}
        {activeTab === 'dashboard' && (
          <div className="view-container">
            <ShipmentTable
              shipments={shipments}
              onSelectShipment={handleSelectShipment}
              onViewDetails={handleOpenShipmentDetails}
              selectedShipmentId={selectedShipment?.shipment_id}
              loading={loading}
              error={error}
              dataSource={dataSource}
              lastRefreshedAt={lastRefreshedAt}
              onRetry={handleReload}
            />
            {selectedShipment && (
              <div className="mt-8">
                <RecommendationComparator
                  shipment={selectedShipment}
                  onOpenDecisionModal={handleOpenDecisionModal}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'prescriptions' && (
          <div className="view-container">
            <div className="shipment-selector-bar glass-panel mb-6">
              <div className="selector-label">
                <Layers size={18} className="text-cyan" />
                <span>Active Target Shipment:</span>
              </div>
              <div className="selector-chips">
                {shipments.map((s) => (
                  <button
                    key={s.shipment_id}
                    className={`selector-chip ${
                      selectedShipment?.shipment_id === s.shipment_id ? 'active' : ''
                    } ${String(s.delay_risk || '').toLowerCase() === 'high' ? 'chip-danger' : ''}`}
                    onClick={() => setSelectedShipment(s)}
                  >
                    <span className="chip-id">{s.order_id || `#${s.shipment_id}`}</span>
                    <span className="chip-name">{(s.product || 'Shipment Cargo').split('(')[0]}</span>
                    <span className={`chip-risk-badge ${(s.delay_risk || 'low').toLowerCase()}`}>
                      {s.delay_risk || 'Low'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <RecommendationComparator
              shipment={selectedShipment}
              onOpenDecisionModal={handleOpenDecisionModal}
            />
          </div>
        )}

        {activeTab === 'decisions' && (
          <div className="view-container">
            <DecisionHistory
              decisions={decisions}
              outcomes={outcomes}
              shipments={shipments}
              loading={loading}
              error={error}
              dataSource={dataSource}
              onRefresh={handleReload}
              onOutcomeRecorded={handleOutcomeRecorded}
            />
          </div>
        )}

        {activeTab === 'evaluation' && (
          <div className="view-container">
            <OutcomeEvaluation
              decisions={decisions}
              outcomes={outcomes}
              shipments={shipments}
              loading={loading}
              error={error}
              dataSource={dataSource}
              onRefresh={handleReload}
              onOutcomeRecorded={handleOutcomeRecorded}
              onNavigateToDashboard={() => setActiveTab('dashboard')}
            />
          </div>
        )}

        {activeTab === 'roi' && (
          <div className="view-container">
            <DecisionROI
              decisions={decisions}
              outcomes={outcomes}
              shipments={shipments}
              loading={loading}
              error={error}
              dataSource={dataSource}
              onRefresh={handleReload}
              onNavigateToDashboard={() => setActiveTab('dashboard')}
            />
          </div>
        )}

        {activeTab === 'advanced' && (
          <div className="view-container">
            <AdvancedAnalytics
              shipments={shipments}
              decisions={decisions}
              outcomes={outcomes}
              loading={loading}
              error={error}
              dataSource={dataSource}
              onRefresh={handleReload}
              onNavigateToDashboard={() => setActiveTab('dashboard')}
            />
          </div>
        )}
      </main>

      {/* Decision Authorization Modal */}
      <DecisionModal
        key={isDecisionModalOpen ? `${decisionModalTarget.shipment?.shipment_id}_${decisionModalTarget.option?.id}` : 'closed'}
        isOpen={isDecisionModalOpen}
        onClose={() => setIsDecisionModalOpen(false)}
        shipment={decisionModalTarget.shipment}
        option={decisionModalTarget.option}
        onDecisionSaved={handleDecisionSaved}
      />

      {/* Delay Predictor Simulation Modal */}
      <DelayPredictorModal
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
      />

      {/* Interactive Shipment Details Modal (Day 10) */}
      <ShipmentDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={handleCloseShipmentDetails}
        shipment={detailsModalShipment}
        onSelectForPrescription={handleSelectShipment}
      />
    </div>
  );
}
