import React from 'react';
import { Activity, ShieldCheck, Cpu, Sliders, History, Award, TrendingUp, PieChart, Radio, RefreshCw } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, backendStatus, onOpenSimulator }) {
  const isOnline = Boolean(backendStatus?.isOnline);
  const isLoading = Boolean(backendStatus?.loading);

  return (
    <header className="navbar-container">
      <div className="navbar-inner">
        {/* Brand */}
        <div className="navbar-brand">
          <div className="brand-logo-icon">
            <Cpu className="icon-cyan" size={24} />
          </div>
          <div>
            <div className="brand-title">
              Supply<span>Prescript</span>
            </div>
            <div className="brand-subtitle">
              Closed-Loop Prescriptive Delay Mitigation
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="nav-tabs">
          <button
            id="nav-tab-dashboard"
            className={`nav-tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <Activity size={16} />
            <span>Delay Dashboard</span>
          </button>

          <button
            id="nav-tab-prescriptions"
            className={`nav-tab-btn ${activeTab === 'prescriptions' ? 'active' : ''}`}
            onClick={() => setActiveTab('prescriptions')}
          >
            <ShieldCheck size={16} />
            <span>Prescriptive Trade-offs</span>
          </button>

          <button
            id="nav-tab-decisions"
            className={`nav-tab-btn ${activeTab === 'decisions' ? 'active' : ''}`}
            onClick={() => setActiveTab('decisions')}
          >
            <History size={16} />
            <span>Decision Log</span>
          </button>

          <button
            id="nav-tab-evaluation"
            className={`nav-tab-btn ${activeTab === 'evaluation' ? 'active' : ''}`}
            onClick={() => setActiveTab('evaluation')}
          >
            <Award size={16} />
            <span>Outcome Evaluation</span>
          </button>

          <button
            id="nav-tab-roi"
            className={`nav-tab-btn ${activeTab === 'roi' ? 'active' : ''}`}
            onClick={() => setActiveTab('roi')}
          >
            <TrendingUp size={16} />
            <span>Decision ROI</span>
          </button>

          <button
            id="nav-tab-advanced"
            className={`nav-tab-btn ${activeTab === 'advanced' ? 'active' : ''}`}
            onClick={() => setActiveTab('advanced')}
          >
            <PieChart size={16} />
            <span>Advanced Analytics</span>
          </button>
        </nav>

        {/* Right Actions */}
        <div className="navbar-actions">
          <button
            id="btn-open-simulator"
            className="btn btn-secondary btn-sm"
            onClick={onOpenSimulator}
            title="Simulate Delay ML Model"
          >
            <Sliders size={15} />
            <span>Simulate Prediction</span>
          </button>

          <div
            className={`backend-pill ${isOnline ? 'online' : 'standalone'}`}
            title={
              isOnline
                ? 'Connected to FastAPI backend (http://localhost:8000)'
                : 'Running with local verified DataCo supply-chain dataset'
            }
          >
            {isLoading ? (
              <RefreshCw size={12} className="spin" />
            ) : (
              <Radio size={12} className={isOnline ? 'pulse' : ''} />
            )}
            <span>
              {isLoading
                ? 'Syncing...'
                : isOnline
                ? 'Backend Online'
                : 'Standalone Mode'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
