import { useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';

interface SignaturePadProps {
  onChange: (svgDataUri: string | null) => void;
  onDrawingChange?: (drawing: boolean) => void;
  height?: number;
}

function buildSvgDataUri(paths: string[], width: number, height: number): string {
  const safeW = Math.max(Math.round(width), 300);
  const safeH = Math.max(Math.round(height), 150);
  const pathTags = paths
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="#0F172A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}">${pathTags}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function SignaturePad({
  onChange,
  onDrawingChange,
  height = 170,
}: SignaturePadProps) {
  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState<string>('');
  const sizeRef = useRef({ width: 320, height });
  const pathsRef = useRef<string[]>([]);
  const activePathRef = useRef<string>('');

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (width > 0 && h > 0) {
      sizeRef.current = { width, height: h };
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onDrawingChange?.(true);
          const { locationX, locationY } = evt.nativeEvent;
          const x = Math.round(locationX * 10) / 10;
          const y = Math.round(locationY * 10) / 10;
          const start = `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
          activePathRef.current = start;
          setCurrentPath(start);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const x = Math.round(locationX * 10) / 10;
          const y = Math.round(locationY * 10) / 10;
          const next = `${activePathRef.current} L ${x} ${y}`;
          activePathRef.current = next;
          setCurrentPath(next);
        },
        onPanResponderRelease: () => {
          onDrawingChange?.(false);
          if (activePathRef.current) {
            const committed = [...pathsRef.current, activePathRef.current];
            pathsRef.current = committed;
            activePathRef.current = '';
            setPaths(committed);
            setCurrentPath('');
            onChange(buildSvgDataUri(committed, sizeRef.current.width, sizeRef.current.height));
          }
        },
        onPanResponderTerminate: () => {
          onDrawingChange?.(false);
          if (activePathRef.current) {
            const committed = [...pathsRef.current, activePathRef.current];
            pathsRef.current = committed;
            activePathRef.current = '';
            setPaths(committed);
            setCurrentPath('');
            onChange(buildSvgDataUri(committed, sizeRef.current.width, sizeRef.current.height));
          }
        },
      }),
    [onChange, onDrawingChange]
  );

  const handleUndo = () => {
    if (pathsRef.current.length === 0) return;
    const next = pathsRef.current.slice(0, -1);
    pathsRef.current = next;
    setPaths(next);
    onChange(
      next.length > 0
        ? buildSvgDataUri(next, sizeRef.current.width, sizeRef.current.height)
        : null
    );
  };

  const handleClear = () => {
    pathsRef.current = [];
    activePathRef.current = '';
    setPaths([]);
    setCurrentPath('');
    onChange(null);
  };

  const hasStrokes = paths.length > 0 || currentPath.length > 0;

  return (
    <View style={styles.container}>
      <View
        style={[styles.canvas, { height }]}
        onLayout={handleLayout}
        {...panResponder.panHandlers}
      >
        {!hasStrokes ? (
          <View style={styles.hintOverlay} pointerEvents="none">
            <Ionicons name="create-outline" size={20} color="#94A3B8" />
            <Text style={styles.hintText}>Draw your signature here</Text>
          </View>
        ) : null}
        <Svg style={StyleSheet.absoluteFill}>
          {paths.map((d, idx) => (
            <Path
              key={idx}
              d={d}
              fill="none"
              stroke={COLORS.navy}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {currentPath ? (
            <Path
              d={currentPath}
              fill="none"
              stroke={COLORS.navy}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
        </Svg>
        <View style={styles.baseline} pointerEvents="none" />
      </View>

      <View style={styles.toolbar}>
        <Pressable
          style={[styles.toolBtn, !hasStrokes && styles.toolBtnDisabled]}
          onPress={handleUndo}
          disabled={!hasStrokes}
        >
          <Ionicons name="arrow-undo-outline" size={14} color={COLORS.navy} />
          <Text style={styles.toolBtnText}>Undo</Text>
        </Pressable>
        <Pressable
          style={[styles.toolBtn, !hasStrokes && styles.toolBtnDisabled]}
          onPress={handleClear}
          disabled={!hasStrokes}
        >
          <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
          <Text style={[styles.toolBtnText, { color: COLORS.danger }]}>Clear</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  canvas: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    overflow: 'hidden',
    position: 'relative',
  },
  hintOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  hintText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  baseline: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 28,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toolBtnDisabled: {
    opacity: 0.45,
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy,
  },
});
