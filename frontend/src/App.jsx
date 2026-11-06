import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import KPICards from './components/KPICards';
import ShipmentTable from './components/ShipmentTable';
import RecommendationComparator from './components/RecommendationComparator';
import DecisionModal from './components/DecisionModal';
import DecisionHistory from './components/DecisionHistory';
import DelayPredictorModal from './components/DelayPredictorModal';
import { apiService } from './services/api';
import { Layers } from 'lucide-react';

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

  // Modals state
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [decisionModalTarget, setDecisionModalTarget] = useState({ shipment: null, option: null });
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);

  // Manual reload / retry handler triggered by user action
  const handleReload = useCallback(async () => {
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
      setError(shipmentRes.error || null);

      setDecisions(decisionRes.data || []);
      setOutcomes(outcomeRes.data || []);

      setSelectedShipment((prev) => {
        if (prev && list.some((s) => s.shipment_id === prev.shipment_id)) {
          return list.find((s) => s.shipment_id === prev.shipment_id);
        }
        const highRisk = list.find((s) => s.delay_risk === 'High');
        return highRisk || list[0] || null;
      });
    } catch (err) {
      console.error('Error reloading supply chain data:', err);
      setError(err.message || 'Failed to reload supply chain data');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load on mount
  useEffect(() => {
    let active = true;

    const initialFetch = async () => {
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
        setError(shipmentRes.error || null);

        setDecisions(decisionRes.data || []);
        setOutcomes(outcomeRes.data || []);

        setSelectedShipment((prev) => {
          if (prev && list.some((s) => s.shipment_id === prev.shipment_id)) {
            return list.find((s) => s.shipment_id === prev.shipment_id);
          }
          const highRisk = list.find((s) => s.delay_risk === 'High');
          return highRisk || list[0] || null;
        });
      } catch (err) {
        if (!active) return;
        console.error('Error during initial data fetch:', err);
        setError(err.message || 'Failed to load supply chain data');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    initialFetch();

    return () => {
      active = false;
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

  const handleDecisionSaved = (newDecision) => {
    setDecisions((prev) => [newDecision, ...prev]);
  };

  const handleOutcomeRecorded = (newOutcome) => {
    setOutcomes((prev) => [newOutcome, ...prev]);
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
        {/* KPI Summary Cards */}
        <KPICards shipments={shipments} decisions={decisions} loading={loading} />

        {/* Dynamic Views based on activeTab */}
        {activeTab === 'dashboard' && (
          <div className="view-container">
            <ShipmentTable
              shipments={shipments}
              onSelectShipment={handleSelectShipment}
              selectedShipmentId={selectedShipment?.shipment_id}
              loading={loading}
              error={error}
              dataSource={dataSource}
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
              onOutcomeRecorded={handleOutcomeRecorded}
            />
          </div>
        )}
      </main>

      {/* Decision Authorization Modal */}
      <DecisionModal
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
    </div>
  );
}
