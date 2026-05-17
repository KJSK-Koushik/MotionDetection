# MotionDetection

A real-time motion detection system: a React Native Android app streams live camera frames over WebSocket to a Python backend running OpenCV MOG2 background subtraction, which returns bounding boxes drawn as an overlay on the live feed.

```
[Android App] --JPEG frames--> [Python Backend]
              <--bounding boxes--
```

## Architecture

| Layer | Tech |
|-------|------|
| Mobile app | React Native 0.76 (New Architecture / Fabric) |
| Camera | react-native-vision-camera v4 |
| Transport | WebSocket (ws://) |
| Backend | FastAPI + uvicorn |
| Detection | OpenCV MOG2 background subtraction |

## Prerequisites

- **Node.js** >= 18
- **Python** >= 3.9
- **Android Studio** with:
  - Android SDK API 34
  - An AVD (emulator) **or** a physical Android device with USB debugging

---

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd MotionDetection
npm install          # automatically applies Vision Camera patch via postinstall
```

### 2. Python backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
python main.py       # starts on http://0.0.0.0:8000
```

Verify it's running: open `http://localhost:8000/health` in a browser — you should see `{"status":"ok"}`.

### 3. Configure the WebSocket URL

Open `src/config.ts` and set `WS_URL` to match how your device connects:

| Setup | URL |
|-------|-----|
| Android **emulator** (default) | `ws://10.0.2.2:8000/ws` |
| Physical device on same Wi-Fi | `ws://<your-machine-ip>:8000/ws` |

To find your machine IP on Windows: run `ipconfig` and look for the IPv4 Address under your Wi-Fi adapter.

### 4. Run the app

**Terminal 1 — Metro bundler:**
```bash
npx react-native start
```

**Terminal 2 — build and install:**
```bash
# Required for emulator — forward ports from device to host
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8000 tcp:8000

npx react-native run-android
```

Grant camera permission if prompted, or run:
```bash
adb shell pm grant com.motiondetection android.permission.CAMERA
```

---

## Emulator webcam setup (optional)

To use your laptop webcam as the emulator's back camera:

1. Open Android Virtual Device Manager in Android Studio
2. Edit your AVD → Advanced Settings → Back Camera → **Webcam0**
3. Start the emulator with:
   ```
   emulator -avd <YourAVDName> -camera-back webcam0 -no-snapshot -gpu swiftshader_indirect -noaudio -no-boot-anim
   ```

---

## How it works

1. The app captures a JPEG photo every ~100 ms via `react-native-vision-camera`
2. Each frame is base64-encoded and sent as a WebSocket message `{ event: "frame", frameData, width, height }`
3. The Python backend decodes the JPEG, resizes to 640x480, runs MOG2 background subtraction, finds contours, and returns:
   - `motion_result` with `boxes`, `score`, `severity` ("low" / "high")
   - `no_motion` when nothing is detected
4. The app draws `View` borders over detected regions, scaled to screen size

### Sensitivity controls

Tap **Low / Med / High** in the app to change the minimum contour area threshold:

| Button | Min area (px^2) |
|--------|-----------------|
| Low | 2000 |
| Med | 500 |
| High | 100 |

---

## Technical notes

- `patches/react-native-vision-camera+4.7.3.patch` fixes a race condition in `CameraDevicesManager.kt` where `sendAvailableDevicesChangedEvent()` was never called after `ProcessCameraProvider` and `ExtensionsManager` finished initializing. This caused `getAvailableCameraDevices()` to always return an empty array. `patch-package` applies this fix automatically on `npm install`.
- The Gradle wrapper is pinned to **8.8** (`android/gradle/wrapper/gradle-wrapper.properties`) to avoid an atomic-rename bug in Gradle 8.10+ on Windows.
- New Architecture (`newArchEnabled=true`) is required — Vision Camera v4 events depend on Fabric/Bridgeless mode.
