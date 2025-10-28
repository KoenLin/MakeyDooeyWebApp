// src/services/usbService.ts

import type { TotemStatus, USBConnectionEvent } from '../types/totem';

// Web Serial API type definitions
interface SerialPort {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: SerialOptions): Promise<void>;
  close(): Promise<void>;
  getInfo(): SerialPortInfo;
}

interface SerialOptions {
  baudRate: number;
  dataBits?: number;
  stopBits?: number;
  parity?: 'none' | 'even' | 'odd';
}

interface SerialPortInfo {
  usbVendorId?: number;
  usbProductId?: number;
}

interface Serial {
  requestPort(options?: SerialPortRequestOptions): Promise<SerialPort>;
  getPorts(): Promise<SerialPort[]>;
  addEventListener(type: 'connect' | 'disconnect', listener: (event: any) => void): void;
  removeEventListener(type: 'connect' | 'disconnect', listener: (event: any) => void): void;
}

interface SerialPortRequestOptions {
  filters?: Array<{
    usbVendorId?: number;
    usbProductId?: number;
  }>;
}

declare global {
  interface Navigator {
    serial?: Serial;
  }
}

class USBDetectionService {
  private connectedPorts: Map<SerialPort, TotemStatus> = new Map();
  private listeners: ((event: USBConnectionEvent) => void)[] = [];
  private isMonitoring: boolean = false;

  /**
   * Check if Web Serial API is supported
   */
  isSupported(): boolean {
    return 'serial' in navigator;
  }

  /**
   * Request permission to access serial ports
   */
  async requestPermission(): Promise<boolean> {
    if (!this.isSupported()) {
      console.error('Web Serial API not supported in this browser');
      return false;
    }

    try {
      // Request user to select a port
      const port = await navigator.serial!.requestPort({
        filters: [
          { usbVendorId: 0x2341 }, // Arduino VID (example)
          { usbVendorId: 0x0483 }, // STM32 VID (example)
        ]
      });

      return port !== null;
    } catch (error) {
      console.error('User denied serial port access:', error);
      return false;
    }
  }

  /**
   * Start monitoring for USB connections
   */
  async startMonitoring(): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('Web Serial API not supported');
    }

    if (this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;

    // Scan for already connected ports
    const ports = await navigator.serial!.getPorts();
    for (const port of ports) {
      await this.handleConnection(port);
    }

    // Listen for new connections
    navigator.serial!.addEventListener('connect', (event: any) => {
      this.handleConnection(event.target);
    });

    navigator.serial!.addEventListener('disconnect', (event: any) => {
      this.handleDisconnection(event.target);
    });

    console.log('USB monitoring started');
  }

  /**
   * Stop monitoring USB connections
   */
  stopMonitoring(): void {
    this.isMonitoring = false;
    console.log('USB monitoring stopped');
  }

  /**
   * Get list of connected totems
   */
  getConnectedTotems(): TotemStatus[] {
    return Array.from(this.connectedPorts.values());
  }

  /**
   * Subscribe to connection events
   */
  subscribe(callback: (event: USBConnectionEvent) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  /**
   * Identify totem type from serial communication
   */
  private async identifyTotem(port: SerialPort): Promise<TotemStatus> {
    try {
      await port.open({ baudRate: 115200 });

      // Send identification command
      const writer = port.writable!.getWriter();
      const command = new TextEncoder().encode('TOTEM_IDENTIFY\n');
      await writer.write(command);
      writer.releaseLock();

      // Read response (with timeout)
      const reader = port.readable!.getReader();
      const timeout = setTimeout(() => reader.cancel(), 2000);
      
      const { value } = await reader.read();
      clearTimeout(timeout);
      reader.releaseLock();

      if (value) {
        const response = new TextDecoder().decode(value);
        return this.parseIdentifyResponse(response, port);
      }
    } catch (error) {
      console.error('Failed to identify totem:', error);
    }

    return this.createDefaultTotem(port);
  }

  /**
   * Parse identification response from totem
   */
  private parseIdentifyResponse(response: string, port: SerialPort): TotemStatus {
    const info = port.getInfo();
    
    try {
      const match = response.match(/TOTEM:type=([^,]+),serial=([^,]+),addr=(0x[0-9A-F]+)/i);
      
      if (match) {
        const [, type, serial, addr] = match;
        
        return {
          id: `totem-${serial}`,
          position: 0,
          type: type as any,
          name: `${type} (${serial})`,
          serialNumber: serial,
          connected: true,
          busAddress: parseInt(addr),
          powerState: 'powered',
          programmingState: 'not-programmed',
          runtimeState: 'idle',
          softwareFault: 'none',
          hardwareFault: 'none',
          capabilities: {
            hasADC: true,
            hasPWM: true,
            hasUART: true,
            hasI2C: true,
            gpioCount: 16
          }
        };
      }
    } catch (error) {
      console.error('Failed to parse totem response:', error);
    }

    return this.createDefaultTotem(port);
  }

  /**
   * Create default totem when identification fails
   */
  private createDefaultTotem(port: SerialPort): TotemStatus {
    const info = port.getInfo();
    const id = `totem-${info.usbVendorId}-${info.usbProductId}-${Date.now()}`;
    
    return {
      id,
      position: 0,
      type: 'unknown',
      name: 'Unknown Totem',
      serialNumber: id,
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
        hasUART: false,
        hasI2C: false,
        gpioCount: 0
      }
    };
  }

  /**
   * Handle new USB connection
   */
  private async handleConnection(port: SerialPort): Promise<void> {
    try {
      const totem = await this.identifyTotem(port);
      this.connectedPorts.set(port, totem);

      const event: USBConnectionEvent = {
        action: 'connected',
        totem,
        timestamp: new Date()
      };

      this.notifyListeners(event);
      console.log('Totem connected:', totem);
    } catch (error) {
      console.error('Failed to handle connection:', error);
    }
  }

  /**
   * Handle USB disconnection
   */
  private handleDisconnection(port: SerialPort): void {
    const totem = this.connectedPorts.get(port);
    
    if (totem) {
      this.connectedPorts.delete(port);

      const event: USBConnectionEvent = {
        action: 'disconnected',
        totem: { ...totem, connected: false },
        timestamp: new Date()
      };

      this.notifyListeners(event);
      console.log('Totem disconnected:', totem);
    }
  }

  /**
   * Notify all listeners of connection event
   */
  private notifyListeners(event: USBConnectionEvent): void {
    this.listeners.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        console.error('Listener error:', error);
      }
    });
  }

  /**
   * Send command to specific totem
   */
  async sendCommand(totemId: string, command: string): Promise<string> {
    for (const [port, totem] of this.connectedPorts.entries()) {
      if (totem.id === totemId) {
        try {
          const writer = port.writable!.getWriter();
          const encoded = new TextEncoder().encode(command + '\n');
          await writer.write(encoded);
          writer.releaseLock();

          const reader = port.readable!.getReader();
          const { value } = await reader.read();
          reader.releaseLock();

          if (value) {
            return new TextDecoder().decode(value);
          }
        } catch (error) {
          console.error('Failed to send command:', error);
          throw error;
        }
      }
    }

    throw new Error(`Totem ${totemId} not found`);
  }
}

export const usbService = new USBDetectionService();
export default usbService;