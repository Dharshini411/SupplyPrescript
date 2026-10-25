import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import KPICards from './components/KPICards';
import ShipmentTable from './components/ShipmentTable';
import RecommendationComparator from './components/RecommendationComparator';
import DecisionModal from './components/DecisionModal';
import DecisionHistory from './components/DecisionHistory';
import DelayPredictorModal from './components/DelayPredictorModal';
import { apiService } from './services/api';
import { RefreshCw, Layers } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [shipments, setShipments] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [outcomes, setOutcomes] = useState([]);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [backendStatus, setBackendStatus] = useState({ isOnline: false });
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [decisionModalTarget, setDecisionModalTarget] = useState({ shipment: null, option: null });
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);

  // Initial data load
  const loadData = async () => {
    setLoading(true);
    try {
      const [health, shipmentRes, decisionRes, outcomeRes] = await Promise.all([
        apiService.checkBackendHealth(),
        apiService.getShipments(),
        apiService.getDecisions(),
        apiService.getOutcomes()
      ]);

      setBackendStatus(health);
      setShipments(shipmentRes.data || []);
      setDecisions(decisionRes.data || []);
      setOutcomes(outcomeRes.data || []);

      // Default select the first high-risk shipment if none selected
      if (!selectedShipment && shipmentRes.data?.length > 0) {
        const highRisk = shipmentRes.data.find(s => s.delay_risk === 'High');
        setSelectedShipment(highRisk || shipmentRes.data[0]);
      }
    } catch (err) {
      console.error('Error loading supply chain data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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
        backendStatus={backendStatus}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
      />

      {/* Main Content Area */}
      <main className="main-content">
        {/* KPI Summary Cards */}
        <KPICards shipments={shipments} decisions={decisions} />

        {/* Dynamic Views based on activeTab */}
        {activeTab === 'dashboard' && (
          <div className="view-container">
            <ShipmentTable
              shipments={shipments}
              onSelectShipment={handleSelectShipment}
              selectedShipmentId={selectedShipment?.shipment_id}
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
                    } ${s.delay_risk === 'High' ? 'chip-danger' : ''}`}
                    onClick={() => setSelectedShipment(s)}
                  >
                    <span className="chip-id">{s.order_id || `#${s.shipment_id}`}</span>
                    <span className="chip-name">{s.product.split('(')[0]}</span>
                    <span className={`chip-risk-badge ${s.delay_risk?.toLowerCase()}`}>
                      {s.delay_risk}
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
