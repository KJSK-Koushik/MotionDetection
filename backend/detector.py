import base64
from typing import Any

import cv2
import numpy as np

from session import MotionSession

PROCESS_W = 640
PROCESS_H = 480


class MotionDetector:
    def process_frame(
        self,
        session: MotionSession,
        frame_b64: str,
        orig_w: int,
        orig_h: int,
    ) -> dict[str, Any]:
        img_bytes = base64.b64decode(frame_b64)
        nparr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if frame is None:
            return {"error": "failed to decode frame"}

        proc = cv2.resize(frame, (PROCESS_W, PROCESS_H))
        gray = cv2.cvtColor(proc, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)

        fg_mask = session.bg_subtractor.apply(blurred)

        # Threshold: remove shadow pixels (127) keep only foreground (255)
        _, fg_mask = cv2.threshold(fg_mask, 200, 255, cv2.THRESH_BINARY)

        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        fg_mask = cv2.erode(fg_mask, kernel, iterations=1)
        fg_mask = cv2.dilate(fg_mask, kernel, iterations=2)

        contours, _ = cv2.findContours(
            fg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )

        sx = orig_w / PROCESS_W
        sy = orig_h / PROCESS_H

        boxes = []
        for contour in contours:
            area = cv2.contourArea(contour)
            if area < session.min_area:
                continue
            x, y, w, h = cv2.boundingRect(contour)
            boxes.append(
                {
                    "x": int(x * sx),
                    "y": int(y * sy),
                    "w": int(w * sx),
                    "h": int(h * sy),
                }
            )

        total_px = PROCESS_W * PROCESS_H
        fg_px = int(np.sum(fg_mask > 0))
        score = round(fg_px / total_px, 4)

        if score < 0.005:
            severity = "none"
        elif score < 0.03:
            severity = "low"
        else:
            severity = "high"

        session.frame_count += 1

        return {
            "boxes": boxes,
            "score": score,
            "severity": severity,
            "frameCount": session.frame_count,
        }
