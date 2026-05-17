/**
 * Backend WebSocket URL.
 *
 * Android emulator → host machine:  ws://10.0.2.2:8000/ws  (default)
 * Physical device on same Wi-Fi:    ws://<your-machine-ip>:8000/ws
 *   e.g. ws://192.168.1.100:8000/ws
 *
 * Find your machine IP with:
 *   Windows: ipconfig  (look for IPv4 under your Wi-Fi adapter)
 *   macOS/Linux: ifconfig or ip addr
 */
export const WS_URL = 'ws://10.0.2.2:8000/ws';
