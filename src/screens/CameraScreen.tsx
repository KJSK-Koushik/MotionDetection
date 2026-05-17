import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Camera,
  type CameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { MotionOverlay } from '../components/MotionOverlay';
import { useMotionSocket } from '../hooks/useMotionSocket';

const CAPTURE_INTERVAL_MS = 100; // ~10 FPS
const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

function readFileAsBase64(filePath: string): Promise<string> {
  return fetch(`file://${filePath}`)
    .then(r => r.blob())
    .then(
      blob =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        }),
    );
}

// Poll until at least one camera is found (handles emulator slow init)
async function waitForCamera(maxRetries = 20, delayMs = 500): Promise<CameraDevice | null> {
  for (let i = 0; i < maxRetries; i++) {
    const all = await Camera.getAvailableCameraDevices();
    if (all.length > 0) {
      const back = all.find(d => d.position === 'back');
      return back ?? all[0];
    }
    await new Promise(r => setTimeout(r, delayMs));
  }
  return null;
}

export function CameraScreen() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const [device, setDevice] = useState<CameraDevice | null>(null);
  const [devStatus, setDevStatus] = useState('Searching for camera…');
  const cameraRef = useRef<Camera>(null);
  const captureTimer = useRef<ReturnType<typeof setInterval>>();
  const isCapturing = useRef(false);
  const [camSize, setCamSize] = useState({ width: 1280, height: 720 });

  const { status, lastResult, sendFrame, updateSensitivity } = useMotionSocket();

  // Request camera permission then discover device
  useEffect(() => {
    (async () => {
      let granted = hasPermission;
      if (!granted) {
        granted = await requestPermission();
      }
      if (!granted) {
        Alert.alert('Camera permission denied');
        return;
      }
      setDevStatus('Permission granted, detecting camera…');
      const found = await waitForCamera();
      if (found) {
        setDevice(found);
        setDevStatus(`Camera ready: ${found.id} (${found.position})`);
      } else {
        setDevStatus('No camera found after retries');
      }
    })();
  }, [hasPermission, requestPermission]);

  const captureAndSend = useCallback(async () => {
    if (isCapturing.current || !cameraRef.current || status !== 'connected') return;
    isCapturing.current = true;
    try {
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'speed',
        skipMetadata: true,
      });
      const base64 = await readFileAsBase64(photo.path);
      sendFrame(base64, photo.width, photo.height);
      setCamSize({ width: photo.width, height: photo.height });
    } catch {
      // skip frame
    } finally {
      isCapturing.current = false;
    }
  }, [status, sendFrame]);

  useEffect(() => {
    if (status === 'connected' && hasPermission && device) {
      captureTimer.current = setInterval(captureAndSend, CAPTURE_INTERVAL_MS);
    } else {
      clearInterval(captureTimer.current);
    }
    return () => clearInterval(captureTimer.current);
  }, [status, hasPermission, device, captureAndSend]);

  if (!device) {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>{devStatus}</Text>
      </View>
    );
  }

  const statusColor =
    status === 'connected' ? '#34C759' : status === 'connecting' ? '#FF9500' : '#FF3B30';
  const statusLabel =
    status === 'connected' ? 'Connected' : status === 'connecting' ? 'Connecting…' : 'Disconnected';

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        photo={true}
        photoQualityBalance="speed"
      />

      <MotionOverlay
        boxes={lastResult?.boxes ?? []}
        severity={lastResult?.severity ?? 'none'}
        score={lastResult?.score ?? 0}
        cameraWidth={camSize.width}
        cameraHeight={camSize.height}
        viewWidth={SCREEN_W}
        viewHeight={SCREEN_H}
      />

      <View style={styles.statusBar}>
        <View style={[styles.dot, { backgroundColor: statusColor }]} />
        <Text style={styles.statusText}>{statusLabel}</Text>
        {lastResult && <Text style={styles.frameText}>Frame #{lastResult.frameCount}</Text>}
      </View>

      <View style={styles.controls}>
        <Text style={styles.controlLabel}>Sensitivity</Text>
        <View style={styles.row}>
          {[{ label: 'Low', val: 2000 }, { label: 'Med', val: 500 }, { label: 'High', val: 100 }].map(
            ({ label, val }) => (
              <TouchableOpacity key={label} style={styles.chip} onPress={() => updateSensitivity(val)}>
                <Text style={styles.chipText}>{label}</Text>
              </TouchableOpacity>
            ),
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
  infoText: { color: '#fff', fontSize: 14, textAlign: 'center', paddingHorizontal: 32 },
  button: { backgroundColor: '#007AFF', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  statusBar: {
    position: 'absolute', top: 48, left: 16, flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, gap: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  frameText: { color: '#aaa', fontSize: 12 },
  controls: { position: 'absolute', bottom: 48, left: 0, right: 0, alignItems: 'center' },
  controlLabel: { color: '#fff', fontSize: 13, marginBottom: 8, fontWeight: '500' },
  row: { flexDirection: 'row', gap: 12 },
  chip: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20 },
  chipText: { color: '#fff', fontSize: 14, fontWeight: '500' },
});
