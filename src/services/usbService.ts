import { platformService } from './platform';
import type { TotemStatus, USBConnectionEvent } from '../types/totem';

class UnifiedUSBService {
  private connectedTotems: Map<string, TotemStatus> = new Map();
  private listeners: ((event: USBConnectionEvent) => void)[] = [];
  private isMonitoring: boolean = false;
  private scanInterval: number | null = null;

  isSupported(): boolean {
    // Check if platform supports serial communication
    if (platformService.isElectron()) {
      return true; // Electron always supports serial
    } else {
      // Check for Web Serial API
      return 'serial' in navigator;
    }
  }

  async requestPermission(): Promise<boolean> {
    if (platformService.isElectron()) {
      return true; // No permission needed in Electron
    }

    // Web Serial requires user gesture
    try {
      await platformService.openSerialPort('temp', 115200);
      return true;
    } catch (error) {
      return false;
    }
  }

  async startMonitoring(): Promise<void> {
    if (this.isMonitoring) return;

    this.isMonitoring = true;

    // Initial scan
    await this.scanDevices();

    // Periodic scanning
    this.scanInterval = window.setInterval(() => {
      this.scanDevices();
    }, 2000);

    console.log(`USB monitoring started (${platformService.getPlatform()})`);
  }

  stopMonitoring(): void {
    this.isMonitoring = false;
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }

    // Close all ports
    this.connectedTotems.forEach((totem) => {
      platformService.closeSerialPort(totem.id);
    });

    this.connectedTotems.clear();
    console.log('USB monitoring stopped');
  }

  private async scanDevices(): Promise<void> {
    try {
      const devices = await platformService.listSerialDevices();
      
      const currentIds = new Set(this.connectedTotems.keys());
      const scannedIds = new Set(devices.map(d => d.id));

      // New connections
      for (const device of devices) {
        if (!currentIds.has(device.id)) {
          await this.handleConnection(device);
        }
      }

      // Disconnections
      for (const id of currentIds) {
        if (!scannedIds.has(id)) {
          this.handleDisconnection(id);
        }
      }
    } catch (error) {
      console.error('Error scanning devices:', error);
    }
  }

  private async handleConnection(device: any): Promise<void> {
    try {
      await platformService.openSerialPort(device.id, 115200);

      // Listen for data
      platformService.onSerialData(device.id, (data) => {
        console.log(`Data from ${device.id}:`, data);
      });

      // Identify totem
      const totem = await this.identifyTotem(device);
      this.connectedTotems.set(device.id, totem);

      const event: USBConnectionEvent = {
        action: 'connected',
        totem,
        timestamp: new Date()
      };

      this.notifyListeners(event);
    } catch (error) {
      console.error('Connection error:', error);
    }
  }

  private handleDisconnection(deviceId: string): void {
    const totem = this.connectedTotems.get(deviceId);
    if (totem) {
      this.connectedTotems.delete(deviceId);
      platformService.closeSerialPort(deviceId);

      const event: USBConnectionEvent = {
        action: 'disconnected',
        totem: { ...totem, connected: false },
        timestamp: new Date()
      };

      this.notifyListeners(event);
    }
  }

  private async identifyTotem(device: any): Promise<TotemStatus> {
    // Send identification command
    await platformService.writeSerial(device.id, 'TOTEM_IDENTIFY\n');

    // Default totem if no response
    return {
      id: device.id,
      position: 0,
      type: 'unknown',
      name: device.name || 'Unknown Totem',
      serialNumber: device.id,
      connected: true,
      busAddress: 0,
      powerState: 'powered',
      programmingState: 'not-programmed',
      runtimeState: 'idle',
      softwareFault: 'none',
      hardwareFault: 'none',
      capabilities: {
        hasADC: false,
        hasPWM: false,
        hasUART: true,
        hasI2C: false,
        gpioCount: 0
      }
    };
  }

  getConnectedTotems(): TotemStatus[] {
    return Array.from(this.connectedTotems.values());
  }

  subscribe(callback: (event: USBConnectionEvent) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  private notifyListeners(event: USBConnectionEvent): void {
    this.listeners.forEach(cb => {
      try {
        cb(event);
      } catch (error) {
        console.error('Listener error:', error);
      }
    });
  }

  async sendCommand(totemId: string, command: string): Promise<string> {
    await platformService.writeSerial(totemId, command + '\n');
    return 'OK'; // Simplified
  }
}

export const usbService = new UnifiedUSBService();
export default usbService;