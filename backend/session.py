import cv2


class MotionSession:
    def __init__(self, sensitivity: int = 500):
        self.bg_subtractor = cv2.createBackgroundSubtractorMOG2(
            history=500, varThreshold=50, detectShadows=True
        )
        self.min_area = sensitivity
        self.frame_count = 0
