import type { IPlatformService, SerialDevice } from '../../types/platform';

export class WebPlatformService implements IPlatformService {
  private ports: Map<string, any> = new Map();
  private readers: Map<string, any> = new Map();

  isElectron(): boolean {
    return false;
  }

  isWeb(): boolean {
    return true;
  }

  getPlatform(): 'web' {
    return 'web';
  }

  // Web Serial API implementation
  async listSerialDevices(): Promise<SerialDevice[]> {
    if (!('serial' in navigator)) {
      console.warn('Web Serial API not supported');
      return [];
    }

    try {
      const ports = await (navigator as any).serial.getPorts();
      return ports.map((port: any, index: number) => ({
        id: `web-serial-${index}`,
        name: `Serial Port ${index}`,
        vendorId: port.getInfo()?.usbVendorId?.toString(16),
        productId: port.getInfo()?.usbProductId?.toString(16),
      }));
    } catch (error) {
      console.error('Error listing serial devices:', error);
      return [];
    }
  }

  async openSerialPort(deviceId: string, baudRate: number): Promise<void> {
    if (!('serial' in navigator)) {
      throw new Error('Web Serial API not supported');
    }

    try {
      const port = await (navigator as any).serial.requestPort();
      await port.open({ baudRate });
      this.ports.set(deviceId, port);
    } catch (error) {
      console.error('Error opening serial port:', error);
      throw error;
    }
  }

  async closeSerialPort(deviceId: string): Promise<void> {
    const port = this.ports.get(deviceId);
    if (port) {
      await port.close();
      this.ports.delete(deviceId);
    }
  }

  async writeSerial(deviceId: string, data: string): Promise<void> {
    const port = this.ports.get(deviceId);
    if (!port) {
      throw new Error('Port not open');
    }

    const writer = port.writable.getWriter();
    const encoder = new TextEncoder();
    await writer.write(encoder.encode(data));
    writer.releaseLock();
  }

  onSerialData(deviceId: string, callback: (data: string) => void): void {
    const port = this.ports.get(deviceId);
    if (!port) return;

    const reader = port.readable.getReader();
    const decoder = new TextDecoder();

    const readLoop = async () => {
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          callback(decoder.decode(value));
        }
      } catch (error) {
        console.error('Error reading serial data:', error);
      } finally {
        reader.releaseLock();
      }
    };

    readLoop();
  }

  removeSerialDataListener(deviceId: string): void {
    const reader = this.readers.get(deviceId);
    if (reader) {
      reader.cancel().catch(() => {});
      this.readers.delete(deviceId);
    }
  }

  // LocalStorage-based storage for web
  async setItem(key: string, value: any): Promise<void> {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error('Error setting item:', error);
    }
  }

  async getItem(key: string): Promise<any> {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error('Error getting item:', error);
      return null;
    }
  }

  async removeItem(key: string): Promise<void> {
    localStorage.removeItem(key);
  }

  async clear(): Promise<void> {
    localStorage.clear();
  }

  // File operations not available in web (gracefully degrade)
  async saveFile(filename: string, data: string): Promise<void> {
    // Use download mechanism
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async openFile(): Promise<string | null> {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.onchange = (e: any) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            resolve(event.target?.result as string);
          };
          reader.readAsText(file);
        } else {
          resolve(null);
        }
      };
      input.click();
    });
  }
}