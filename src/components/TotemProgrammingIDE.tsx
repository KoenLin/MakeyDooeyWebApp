// src/components/TotemProgrammingIDE.tsx

import React, { useState, useRef } from 'react';
import type { TotemStatus } from '../types/totem';
import demoModeService from '../services/platform/demoModeService';

interface TotemProgrammingIDEProps {
  totem: TotemStatus;
  onClose: () => void;
  onProgramSuccess: (totemId: string) => void;
}

export const TotemProgrammingIDE: React.FC<TotemProgrammingIDEProps> = ({
  totem,
  onClose,
  onProgramSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'flash' | 'config' | 'monitor' | 'debug'>('flash');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProgramming, setIsProgramming] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [serialOutput, setSerialOutput] = useState<string[]>([
    '[SYSTEM] Waiting for connection...',
    '[SYSTEM] Ready to receive commands',
  ]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState({
    baudRate: 115200,
    clockSpeed: 16000000,
    verifyAfterFlash: true,
    autoStart: true,
    eraseFlash: false,
  });

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, `[${timestamp}] ${message}`]);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      addLog(`Selected file: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`);
    }
  };

  const handleFlashFirmware = async () => {
    if (!selectedFile) {
      alert('Please select a firmware file first');
      return;
    }

    setIsProgramming(true);
    setProgress(0);
    addLog('Starting firmware flash...');

    try {
      const steps = [
        { progress: 10, message: 'Connecting to totem...' },
        { progress: 20, message: 'Erasing flash memory...' },
        { progress: 40, message: 'Writing firmware (page 1/10)...' },
        { progress: 50, message: 'Writing firmware (page 5/10)...' },
        { progress: 70, message: 'Writing firmware (page 10/10)...' },
        { progress: 85, message: 'Verifying firmware...' },
        { progress: 95, message: 'Resetting totem...' },
        { progress: 100, message: 'Complete!' },
      ];

      for (const step of steps) {
        await new Promise(resolve => setTimeout(resolve, 500));
        setProgress(step.progress);
        addLog(step.message);
      }
      
      addLog('✅ Firmware flashed successfully');
      await demoModeService.simulateProgramming(totem.id);
      onProgramSuccess(totem.id);
    } catch (error: any) {
      addLog(`❌ Flash failed: ${error.message}`);
    } finally {
      setIsProgramming(false);
    }
  };

  const handleCompile = async () => {
    addLog('Compiling code...');
    setIsProgramming(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      addLog('✅ Compilation successful');
      addLog('Binary size: 4,562 bytes (14% of flash)');
    } catch (error: any) {
      addLog(`❌ Compilation failed: ${error.message}`);
    } finally {
      setIsProgramming(false);
    }
  };

  const handleStartExecution = async () => {
    addLog('Starting program execution...');
    await new Promise(resolve => setTimeout(resolve, 500));
    demoModeService.simulateStart(totem.id);
    addLog('✅ Program started');
    setSerialOutput(prev => [...prev, '[TOTEM] Program initialized...']);
  };

  const handleStopExecution = async () => {
    addLog('Stopping program execution...');
    await new Promise(resolve => setTimeout(resolve, 500));
    demoModeService.simulateStop(totem.id);
    addLog('✅ Program stopped');
  };

  const handleResetTotem = async () => {
    addLog('Resetting totem...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    addLog('✅ Totem reset complete');
  };

  const handleClearFaults = () => {
    demoModeService.clearFaults(totem.id);
    addLog('Cleared fault flags');
  };

  const renderFlashTab = () => (
    <div style={styles.tabContent}>
      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Firmware File</h4>
        <div style={styles.fileSelectArea}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".hex,.bin,.elf"
            style={{ display: 'none' }}
            onChange={handleFileSelect}
          />
          <button 
            style={styles.btnPrimary} 
            onClick={() => fileInputRef.current?.click()}
            disabled={isProgramming}
          >
            📁 Select Firmware File
          </button>
          {selectedFile && (
            <div style={styles.selectedFile}>
              <span>📄 {selectedFile.name}</span>
              <span style={styles.fileSize}>
                {(selectedFile.size / 1024).toFixed(2)} KB
              </span>
            </div>
          )}
        </div>

        <div style={styles.optionsList}>
          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={config.verifyAfterFlash}
              onChange={(e) => setConfig({ ...config, verifyAfterFlash: e.target.checked })}
            />
            Verify after flash
          </label>
          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={config.autoStart}
              onChange={(e) => setConfig({ ...config, autoStart: e.target.checked })}
            />
            Auto-start after programming
          </label>
          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={config.eraseFlash}
              onChange={(e) => setConfig({ ...config, eraseFlash: e.target.checked })}
            />
            Erase entire flash before programming
          </label>
        </div>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Programming Actions</h4>
        <div style={styles.actionButtons}>
          <button
            style={styles.btnSuccess}
            onClick={handleFlashFirmware}
            disabled={isProgramming || !selectedFile}
          >
            {isProgramming ? '⏳ Programming...' : '💾 Flash Firmware'}
          </button>
          <button
            style={styles.btnSecondary}
            onClick={handleResetTotem}
            disabled={isProgramming}
          >
            🔄 Reset Totem
          </button>
        </div>

        {isProgramming && (
          <div style={styles.progressBar}>
            <div style={{ ...styles.progressFill, width: `${progress}%` }} />
            <span style={styles.progressText}>{progress}%</span>
          </div>
        )}
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Programming Log</h4>
        <div style={styles.logOutput}>
          {logs.map((log, index) => (
            <div key={index} style={styles.logLine}>{log}</div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderConfigTab = () => (
    <div style={styles.tabContent}>
      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Communication Settings</h4>
        <div style={styles.configGrid}>
          <div style={styles.configItem}>
            <label style={styles.configLabel}>Baud Rate</label>
            <select
              style={styles.selectInput}
              value={config.baudRate}
              onChange={(e) => setConfig({ ...config, baudRate: parseInt(e.target.value) })}
            >
              <option value="9600">9600</option>
              <option value="19200">19200</option>
              <option value="38400">38400</option>
              <option value="57600">57600</option>
              <option value="115200">115200</option>
              <option value="230400">230400</option>
            </select>
          </div>

          <div style={styles.configItem}>
            <label style={styles.configLabel}>Clock Speed</label>
            <select
              style={styles.selectInput}
              value={config.clockSpeed}
              onChange={(e) => setConfig({ ...config, clockSpeed: parseInt(e.target.value) })}
            >
              <option value="8000000">8 MHz</option>
              <option value="16000000">16 MHz</option>
              <option value="20000000">20 MHz</option>
              <option value="24000000">24 MHz</option>
            </select>
          </div>
        </div>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Totem Capabilities</h4>
        <div style={styles.capabilitiesGrid}>
          <CapabilityBadge label="ADC" enabled={totem.capabilities.hasADC} />
          <CapabilityBadge label="PWM" enabled={totem.capabilities.hasPWM} />
          <CapabilityBadge label="UART" enabled={totem.capabilities.hasUART} />
          <CapabilityBadge label="I2C" enabled={totem.capabilities.hasI2C} />
          <CapabilityBadge label={`${totem.capabilities.gpioCount} GPIO`} enabled={true} />
        </div>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Pin Configuration</h4>
        <div style={styles.pinGrid}>
          {Array.from({ length: Math.min(16, totem.capabilities.gpioCount) }, (_, i) => (
            <div key={i} style={styles.pinItem}>
              <div style={styles.pinNumber}>PIN {i}</div>
              <select style={styles.pinSelect}>
                <option>GPIO</option>
                <option>ADC</option>
                <option>PWM</option>
                <option>UART_TX</option>
                <option>UART_RX</option>
                <option>I2C_SDA</option>
                <option>I2C_SCL</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderMonitorTab = () => (
    <div style={styles.tabContent}>
      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Serial Monitor</h4>
        <div style={styles.controlBar}>
          <button style={styles.btnSmall} onClick={() => setSerialOutput([])}>
            Clear
          </button>
          <button style={styles.btnSmall}>Autoscroll</button>
          <select style={styles.selectSmall} value={config.baudRate}>
            <option value="9600">9600 baud</option>
            <option value="115200">115200 baud</option>
          </select>
        </div>
        <div style={styles.serialOutput}>
          {serialOutput.map((line, index) => (
            <div key={index} style={styles.serialLine}>{line}</div>
          ))}
        </div>
        <div style={styles.serialInput}>
          <input
            type="text"
            placeholder="Send command to totem..."
            style={styles.commandInput}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                const input = e.currentTarget.value;
                setSerialOutput(prev => [...prev, `> ${input}`, `[TOTEM] Command received: ${input}`]);
                e.currentTarget.value = '';
              }
            }}
          />
          <button style={styles.btnPrimary}>Send</button>
        </div>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Live Sensor Data</h4>
        <div style={styles.sensorGrid}>
          <SensorDisplay label="Voltage" value={totem.voltage ? `${totem.voltage.toFixed(2)}V` : 'N/A'} />
          <SensorDisplay label="Current" value={totem.current ? `${totem.current.toFixed(1)}mA` : 'N/A'} />
          <SensorDisplay label="Uptime" value={totem.uptime ? `${Math.floor(totem.uptime / 60)}m` : 'N/A'} />
          <SensorDisplay label="State" value={totem.runtimeState} />
        </div>
      </div>
    </div>
  );

  const renderDebugTab = () => (
    <div style={styles.tabContent}>
      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Execution Control</h4>
        <div style={styles.actionButtons}>
          <button style={styles.btnSuccess} onClick={handleStartExecution}>
            ▶️ Start
          </button>
          <button style={styles.btnWarning}>⏸️ Pause</button>
          <button style={styles.btnDanger} onClick={handleStopExecution}>
            ⏹️ Stop
          </button>
          <button style={styles.btnSecondary} onClick={handleResetTotem}>
            🔄 Reset
          </button>
        </div>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Runtime Status</h4>
        <div style={styles.statusGrid}>
          <StatusField label="State" value={totem.runtimeState} color={getRuntimeColor(totem.runtimeState)} />
          <StatusField label="Uptime" value={totem.uptime ? `${Math.floor(totem.uptime / 60)}m ${totem.uptime % 60}s` : 'N/A'} />
          <StatusField label="SW Fault" value={totem.softwareFault} color={totem.softwareFault !== 'none' ? '#FF9800' : '#4CAF50'} />
          <StatusField label="HW Fault" value={totem.hardwareFault} color={totem.hardwareFault !== 'none' ? '#F44336' : '#4CAF50'} />
        </div>
      </div>

      {(totem.softwareFault !== 'none' || totem.hardwareFault !== 'none') && (
        <div style={styles.section}>
          <h4 style={styles.sectionTitle}>⚠️ Fault Details</h4>
          <div style={styles.faultBox}>
            {totem.softwareFault !== 'none' && (
              <div style={styles.faultItem}>
                <span style={styles.faultIcon}>⚠️</span>
                <div>
                  <div style={styles.faultType}>Software Fault: {totem.softwareFault}</div>
                  {totem.faultDetails && <div style={styles.faultDetails}>{totem.faultDetails}</div>}
                  {totem.faultTimestamp && (
                    <div style={styles.faultTime}>
                      Occurred: {totem.faultTimestamp.toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            )}
            {totem.hardwareFault !== 'none' && (
              <div style={styles.faultItem}>
                <span style={styles.faultIcon}>🔧</span>
                <div>
                  <div style={styles.faultType}>Hardware Fault: {totem.hardwareFault}</div>
                  {totem.faultDetails && <div style={styles.faultDetails}>{totem.faultDetails}</div>}
                </div>
              </div>
            )}
            <button style={styles.btnWarning} onClick={handleClearFaults}>
              Clear Faults
            </button>
          </div>
        </div>
      )}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Memory Inspector</h4>
        <div style={styles.memoryView}>
          <div style={styles.memorySection}>
            <div style={styles.memorySectionTitle}>Flash Memory</div>
            <div style={styles.memoryBar}>
              <div style={{ ...styles.memoryUsed, width: '14%' }} />
            </div>
            <div style={styles.memoryStats}>4,562 / 32,768 bytes (14%)</div>
          </div>
          <div style={styles.memorySection}>
            <div style={styles.memorySectionTitle}>SRAM</div>
            <div style={styles.memoryBar}>
              <div style={{ ...styles.memoryUsed, width: '32%', backgroundColor: '#FF9800' }} />
            </div>
            <div style={styles.memoryStats}>819 / 2,560 bytes (32%)</div>
          </div>
        </div>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Breakpoints</h4>
        <div style={styles.breakpointList}>
          <div style={styles.emptyMessage}>No breakpoints set. (Feature coming soon)</div>
        </div>
      </div>
    </div>
  );

  return (
    <div style={styles.overlay}>
      <div style={styles.ideContainer}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <span style={styles.totemEmoji}>{getTotemEmoji(totem.type)}</span>
            <div>
              <h2 style={styles.ideTitle}>{totem.name}</h2>
              <div style={styles.ideSub}>
                {totem.type} • S/N: {totem.serialNumber} • Pos {totem.position}
              </div>
            </div>
          </div>
          <button style={styles.closeButton} onClick={onClose}>✕</button>
        </div>

        {/* Tab Bar */}
        <div style={styles.tabBar}>
          <button
            style={activeTab === 'flash' ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab('flash')}
          >
            💾 Flash Firmware
          </button>
          <button
            style={activeTab === 'config' ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab('config')}
          >
            ⚙️ Configuration
          </button>
          <button
            style={activeTab === 'monitor' ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab('monitor')}
          >
            📡 Monitor
          </button>
          <button
            style={activeTab === 'debug' ? styles.tabActive : styles.tab}
            onClick={() => setActiveTab('debug')}
          >
            🐛 Debug
          </button>
        </div>

        {/* Content Area */}
        <div style={styles.contentArea}>
          {activeTab === 'flash' && renderFlashTab()}
          {activeTab === 'config' && renderConfigTab()}
          {activeTab === 'monitor' && renderMonitorTab()}
          {activeTab === 'debug' && renderDebugTab()}
        </div>
      </div>
    </div>
  );
};

// Helper Components
const CapabilityBadge: React.FC<{ label: string; enabled: boolean }> = ({ label, enabled }) => (
  <div style={{
    ...styles.capabilityBadge,
    backgroundColor: enabled ? '#2d4a2d' : '#2d2d2d',
    borderColor: enabled ? '#4CAF50' : '#555',
  }}>
    {enabled ? '✅' : '❌'} {label}
  </div>
);

const SensorDisplay: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={styles.sensorCard}>
    <div style={styles.sensorLabel}>{label}</div>
    <div style={styles.sensorValue}>{value}</div>
  </div>
);

const StatusField: React.FC<{ label: string; value: string; color?: string }> = ({ label, value, color }) => (
  <div style={styles.statusField}>
    <div style={styles.statusFieldLabel}>{label}</div>
    <div style={{ ...styles.statusFieldValue, color: color || '#fff' }}>{value}</div>
  </div>
);

// Helper functions
function getTotemEmoji(type: string): string {
  const emojiMap: Record<string, string> = {
    'mcu-controller': '🖥️',
    'sensor-temp': '🌡️',
    'sensor-voltage': '⚡',
    'actuator-pwm': '📡',
    'actuator-relay': '🔌',
    'comm-uart': '📤',
    'comm-i2c': '🔗',
    'power-mppt': '🔋',
    'unknown': '❓'
  };
  return emojiMap[type] || '📦';
}

function getRuntimeColor(state: string): string {
  switch (state) {
    case 'running': return '#4CAF50';
    case 'paused': return '#FF9800';
    case 'stopped': return '#888';
    case 'fault': return '#F44336';
    case 'idle': return '#2196F3';
    default: return '#888';
  }
}

// Styles
const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3000,
  },
  ideContainer: {
    width: '90%',
    height: '90%',
    maxWidth: '1400px',
    maxHeight: '900px',
    backgroundColor: '#1e1e1e',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.5)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 30px',
    backgroundColor: '#252526',
    borderBottom: '1px solid #333',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
  },
  totemEmoji: {
    fontSize: '48px',
  },
  ideTitle: {
    margin: 0,
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#fff',
  },
  ideSub: {
    fontSize: '14px',
    color: '#888',
    marginTop: '4px',
  },
  closeButton: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '28px',
    cursor: 'pointer',
    padding: '5px 10px',
  },
  tabBar: {
    display: 'flex',
    backgroundColor: '#2d2d2d',
    borderBottom: '1px solid #333',
  },
  tab: {
    padding: '12px 24px',
    backgroundColor: 'transparent',
    border: 'none',
    color: '#888',
    fontSize: '14px',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
  },
  tabActive: {
    padding: '12px 24px',
    backgroundColor: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '14px',
    cursor: 'pointer',
    borderBottom: '2px solid #007acc',
    fontWeight: 'bold',
  },
  contentArea: {
    flex: 1,
    overflow: 'auto',
    padding: '20px',
  },
  tabContent: {
    maxWidth: '1200px',
    margin: '0 auto',
  },
  section: {
    marginBottom: '30px',
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#007acc',
    marginBottom: '15px',
  },
  fileSelectArea: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  selectedFile: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px',
    backgroundColor: '#2d2d2d',
    borderRadius: '6px',
    border: '1px solid #444',
  },
  fileSize: {
    color: '#888',
    fontSize: '13px',
  },
  optionsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginTop: '15px',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#ccc',
    fontSize: '14px',
    cursor: 'pointer',
  },
  actionButtons: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },
  btnPrimary: {
    backgroundColor: '#007acc',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  btnSuccess: {
    backgroundColor: '#4CAF50',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  btnSecondary: {
    backgroundColor: '#6c757d',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  btnWarning: {
    backgroundColor: '#FF9800',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  btnDanger: {
    backgroundColor: '#F44336',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  btnSmall: {
    backgroundColor: '#37373d',
    color: 'white',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '4px',
    fontSize: '12px',
    cursor: 'pointer',
  },
  progressBar: {
    position: 'relative',
    width: '100%',
    height: '30px',
    backgroundColor: '#2d2d2d',
    borderRadius: '6px',
    overflow: 'hidden',
    marginTop: '15px',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
    transition: 'width 0.3s',
  },
  progressText: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    color: '#fff',
    fontSize: '14px',
    fontWeight: 'bold',
  },
  logOutput: {
    backgroundColor: '#0d0d0d',
    border: '1px solid #333',
    borderRadius: '6px',
    padding: '15px',
    maxHeight: '300px',
    overflowY: 'auto',
    fontFamily: 'monospace',
    fontSize: '13px',
  },
  logLine: {
    color: '#0f0',
    marginBottom: '4px',
  },
  configGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '15px',
  },
  configItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  configLabel: {
    fontSize: '13px',
    color: '#ccc',
    fontWeight: '500',
  },
  selectInput: {
    backgroundColor: '#2d2d2d',
    border: '1px solid #444',
    borderRadius: '4px',
    padding: '8px',
    color: '#fff',
    fontSize: '14px',
  },
  selectSmall: {
    backgroundColor: '#2d2d2d',
    border: '1px solid #444',
    borderRadius: '4px',
    padding: '4px 8px',
    color: '#fff',
    fontSize: '12px',
  },
  capabilitiesGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '10px',
  },
  capabilityBadge: {
    padding: '8px 16px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: '500',
    border: '1px solid',
  },
  pinGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    gap: '10px',
  },
  pinItem: {
    backgroundColor: '#2d2d2d',
    padding: '10px',
    borderRadius: '6px',
    border: '1px solid #444',
  },
  pinNumber: {
    fontSize: '11px',
    color: '#888',
    marginBottom: '5px',
  },
  pinSelect: {
    backgroundColor: '#1e1e1e',
    border: '1px solid #555',
    borderRadius: '4px',
    padding: '4px',
    color: '#fff',
    fontSize: '12px',
    width: '100%',
  },
  controlBar: {
    display: 'flex',
    gap: '10px',
    marginBottom: '10px',
  },
  serialOutput: {
    backgroundColor: '#0d0d0d',
    border: '1px solid #333',
    borderRadius: '6px',
    padding: '15px',
    height: '300px',
    overflowY: 'auto',
    fontFamily: 'monospace',
    fontSize: '13px',
    marginBottom: '10px',
  },
  serialLine: {
    color: '#0f0',
    marginBottom: '4px',
  },
  serialInput: {
    display: 'flex',
    gap: '10px',
  },
  commandInput: {
    flex: 1,
    backgroundColor: '#2d2d2d',
    border: '1px solid #444',
    borderRadius: '4px',
    padding: '8px 12px',
    color: '#fff',
    fontSize: '14px',
  },
  sensorGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '15px',
  },
  sensorCard: {
    backgroundColor: '#2d2d2d',
    padding: '15px',
    borderRadius: '8px',
    border: '1px solid #444',
    textAlign: 'center',
  },
  sensorLabel: {
    fontSize: '12px',
    color: '#888',
    marginBottom: '8px',
  },
  sensorValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: '4px',
  },
  statusGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '15px',
  },
  statusField: {
    backgroundColor: '#2d2d2d',
    padding: '12px',
    borderRadius: '6px',
    border: '1px solid #444',
  },
  statusFieldLabel: {
    fontSize: '12px',
    color: '#888',
    marginBottom: '6px',
  },
  statusFieldValue: {
    fontSize: '18px',
    fontWeight: 'bold',
  },
  faultBox: {
    backgroundColor: '#2d2d2d',
    padding: '20px',
    borderRadius: '8px',
    border: '1px solid #F44336',
  },
  faultItem: {
    display: 'flex',
    gap: '15px',
    marginBottom: '15px',
  },
  faultIcon: {
    fontSize: '32px',
  },
  faultType: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#F44336',
    marginBottom: '5px',
  },
  faultDetails: {
    fontSize: '14px',
    color: '#ccc',
    marginBottom: '5px',
  },
  faultTime: {
    fontSize: '12px',
    color: '#888',
  },
  memoryView: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  memorySection: {
    backgroundColor: '#2d2d2d',
    padding: '15px',
    borderRadius: '8px',
    border: '1px solid #444',
  },
  memorySectionTitle: {
    fontSize: '14px',
    fontWeight: 'bold',
    marginBottom: '10px',
    color: '#ccc',
  },
  memoryBar: {
    position: 'relative',
    width: '100%',
    height: '24px',
    backgroundColor: '#1e1e1e',
    borderRadius: '4px',
    overflow: 'hidden',
    marginBottom: '8px',
  },
  memoryUsed: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  memoryStats: {
    fontSize: '13px',
    color: '#888',
  },
  breakpointList: {
    backgroundColor: '#2d2d2d',
    padding: '20px',
    borderRadius: '6px',
    border: '1px solid #444',
  },
  emptyMessage: {
    color: '#888',
    fontSize: '14px',
    textAlign: 'center',
  },
};

export default TotemProgrammingIDE;