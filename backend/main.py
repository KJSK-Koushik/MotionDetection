import asyncio
import json
import time
from concurrent.futures import ThreadPoolExecutor

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from detector import MotionDetector
from session import MotionSession

app = FastAPI(title="Motion Detection Server")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

detector = MotionDetector()
executor = ThreadPoolExecutor(max_workers=4)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    session = MotionSession()
    print("[+] Client connected")

    try:
        while True:
            raw = await ws.receive_text()
            msg = json.loads(raw)
            event = msg.get("event")

            if event == "ping":
                await ws.send_text(json.dumps({"event": "pong", "ts": int(time.time() * 1000)}))

            elif event == "config":
                session.min_area = int(msg.get("sensitivity", 500))
                await ws.send_text(json.dumps({"event": "config_ack", "sensitivity": session.min_area}))

            elif event == "frame":
                frame_data = msg.get("frameData", "")
                width = int(msg.get("width", 1280))
                height = int(msg.get("height", 720))
                ts = msg.get("ts", int(time.time() * 1000))

                loop = asyncio.get_event_loop()
                result = await loop.run_in_executor(
                    executor,
                    detector.process_frame,
                    session,
                    frame_data,
                    width,
                    height,
                )

                if "error" in result:
                    await ws.send_text(json.dumps({"event": "error", "message": result["error"]}))
                    continue

                result["event"] = "motion_result" if result["severity"] != "none" else "no_motion"
                result["ts"] = ts
                await ws.send_text(json.dumps(result))

    except WebSocketDisconnect:
        print("[-] Client disconnected")
    except Exception as exc:
        print(f"[!] Error: {exc}")
        try:
            await ws.send_text(json.dumps({"event": "error", "message": str(exc)}))
        except Exception:
            pass


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
