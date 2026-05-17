import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BoundingBox, Severity } from '../hooks/useMotionSocket';

interface Props {
  boxes: BoundingBox[];
  severity: Severity;
  score: number;
  cameraWidth: number;
  cameraHeight: number;
  viewWidth: number;
  viewHeight: number;
}

const BOX_COLOR: Record<Severity, string> = {
  none: 'transparent',
  low: '#FFA500',
  high: '#FF3B30',
};

const BADGE_BG: Record<Severity, string> = {
  none: 'transparent',
  low: 'rgba(255,165,0,0.25)',
  high: 'rgba(255,59,48,0.25)',
};

export function MotionOverlay({
  boxes,
  severity,
  score,
  cameraWidth,
  cameraHeight,
  viewWidth,
  viewHeight,
}: Props) {
  if (severity === 'none' || boxes.length === 0) {
    return null;
  }

  const sx = viewWidth / cameraWidth;
  const sy = viewHeight / cameraHeight;
  const color = BOX_COLOR[severity];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Bounding boxes */}
      {boxes.map((box, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: box.x * sx,
            top: box.y * sy,
            width: box.w * sx,
            height: box.h * sy,
            borderWidth: 2.5,
            borderColor: color,
            backgroundColor: 'transparent',
          }}
        />
      ))}

      {/* Motion score badge */}
      <View style={[styles.badge, { backgroundColor: BADGE_BG[severity] }]}>
        <Text style={[styles.badgeText, { color }]}>
          {severity.toUpperCase()}  {(score * 100).toFixed(1)}%
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
