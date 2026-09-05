import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  LayoutChangeEvent,
  Platform,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { ChartPoint } from '../types';
import { formatCurrency } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { SkeletonLoader } from './SkeletonLoader';

export interface StockChartProps {
  data: ChartPoint[];
  height?: number;
  loading?: boolean;
  currency?: string;
  onScrub?: (point: ChartPoint | null) => void;
}

const MIN_ZOOM = 1.0;
const MAX_ZOOM = 3.5;
const ZOOM_STEP = 0.5;
const TOOLTIP_WIDTH = 136;
const TOOLTIP_HIDE_DELAY = 2500;

/**
 * Format raw date string into clean, readable X-axis label
 */
function formatXAxisDate(dateStr: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  // If it's an intraday time (e.g. "09:15" or "14:30")
  if (/^\d{1,2}:\d{2}/.test(trimmed)) {
    return trimmed;
  }
  // If it's an ISO or YYYY-MM-DD date
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    try {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      }
    } catch {
      // ignore
    }
  }
  return trimmed;
}

/**
 * Format raw date into comprehensive tooltip date (e.g. "Wed, 14 Aug 2024" or time)
 */
function formatTooltipDate(dateStr: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (/^\d{1,2}:\d{2}/.test(trimmed)) {
    return `Today at ${trimmed}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    try {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    } catch {
      // ignore
    }
  }
  return trimmed;
}

/**
 * Premium Gifted-Charts style Line Area Chart:
 * - 1. Responsive X-Axis: dynamic spacing, edge-clamped labels (no cutting off)
 * - 2. Zoom In / Zoom Out / Reset controls: smooth horizontal scaling
 * - 3. Interactive Floating Tooltip: clamped within screen bounds, smooth scrubbing & tap
 * - 4. Smooth 60fps UX: native-safe rendering, area gradient, neon green curve (#00E676)
 * - 5. Fixed Right Y-axis & Horizontal Benchmark Reference Line
 */
export const StockChart: React.FC<StockChartProps> = ({
  data,
  height = 280,
  loading = false,
  currency = '₹',
  onScrub,
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [zoomLevel, setZoomLevel] = useState<number>(MIN_ZOOM);
  const [panOffset, setPanOffset] = useState<number>(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isTooltipVisible, setIsTooltipVisible] = useState<boolean>(false);

  // Animated opacity for smooth tooltip fade-in / fade-out
  const tooltipOpacity = useRef(new Animated.Value(0)).current;
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Touch tracking refs
  const lastTouchXRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);

  // Layout metrics
  const headerHeight = 56;
  const padding = { top: 16, bottom: 28, left: 14, right: 64 };
  const canvasHeight = Math.max(160, height - headerHeight);
  const chartHeight = canvasHeight - padding.top - padding.bottom;
  const chartWidth = Math.max(0, containerWidth - padding.left - padding.right);

  // Max pan offset allowed for current zoom
  const maxPanOffset = Math.max(0, (zoomLevel - 1) * chartWidth);

  // Clamp panOffset whenever zoom or width changes
  useEffect(() => {
    setPanOffset((prev) => Math.max(0, Math.min(maxPanOffset, prev)));
  }, [maxPanOffset]);

  // Reset zoom and selection when dataset changes (e.g. switching time period)
  useEffect(() => {
    setZoomLevel(MIN_ZOOM);
    setPanOffset(0);
    setActiveIndex(null);
  }, [data]);

  // Compute price bounds
  const { minPrice, maxPrice, priceRange, refPrice, endPrice } = useMemo(() => {
    if (!data || data.length === 0) {
      return {
        minPrice: 0,
        maxPrice: 100,
        priceRange: 100,
        refPrice: 0,
        endPrice: 0,
      };
    }
    const prices = data.map((d) => d.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const pad = (max - min) * 0.08 || (max * 0.05) || 5;
    const s = data[0].price;
    const e = data[data.length - 1].price;
    const ref = s || max;
    return {
      minPrice: Math.max(0, min - pad),
      maxPrice: max + pad,
      priceRange: (max + pad) - Math.max(0, min - pad) || 1,
      refPrice: ref,
      endPrice: e,
    };
  }, [data]);

  // Map all data points to virtual & visible coordinates
  const rawPoints = useMemo(() => {
    if (!data || data.length === 0 || chartWidth <= 0 || chartHeight <= 0) {
      return [];
    }
    const virtualWidth = chartWidth * zoomLevel;
    const count = data.length;

    return data.map((d, i) => {
      const progress = count === 1 ? 0.5 : i / (count - 1);
      const x = padding.left + progress * virtualWidth - panOffset;
      const y = padding.top + chartHeight - ((d.price - minPrice) / priceRange) * chartHeight;
      return { x, y, point: d, index: i };
    });
  }, [data, chartWidth, chartHeight, zoomLevel, panOffset, minPrice, priceRange, padding.left, padding.top]);

  // Smooth cosine-interpolated curve & area slices
  const { curveSegments, areaSlices } = useMemo(() => {
    if (rawPoints.length < 2 || chartWidth <= 0) {
      return { curveSegments: [], areaSlices: [] };
    }

    const segments: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    const slices: Array<{ x: number; top: number; width: number; height: number }> = [];
    const baselineY = padding.top + chartHeight;
    const steps = 3;

    for (let i = 0; i < rawPoints.length - 1; i++) {
      const p0 = rawPoints[i];
      const p1 = rawPoints[i + 1];

      // Windowing optimization: skip intervals completely outside the visible canvas
      if (
        (p0.x < padding.left - 30 && p1.x < padding.left - 30) ||
        (p0.x > padding.left + chartWidth + 30 && p1.x > padding.left + chartWidth + 30)
      ) {
        continue;
      }

      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const ft0 = (1 - Math.cos(t0 * Math.PI)) / 2;
        const ft1 = (1 - Math.cos(t1 * Math.PI)) / 2;

        const x0 = p0.x * (1 - t0) + p1.x * t0;
        const y0 = p0.y * (1 - ft0) + p1.y * ft0;
        const x1 = p0.x * (1 - t1) + p1.x * t1;
        const y1 = p0.y * (1 - ft1) + p1.y * ft1;

        segments.push({ x0, y0, x1, y1 });

        const sliceTop = Math.min(y0, y1);
        const sliceWidth = Math.max(1, x1 - x0 + 0.6);
        const sliceHeight = Math.max(0, baselineY - sliceTop);

        slices.push({
          x: x0,
          top: sliceTop,
          width: sliceWidth,
          height: sliceHeight,
        });
      }
    }

    return { curveSegments: segments, areaSlices: slices };
  }, [rawPoints, padding.left, padding.top, chartWidth, chartHeight]);

  // 1. Dynamic Responsive X-Axis Labels
  const xAxisLabels = useMemo(() => {
    if (rawPoints.length === 0 || chartWidth <= 0) return [];

    // Filter points within visible horizontal viewport
    const inViewIndices: number[] = [];
    for (let i = 0; i < rawPoints.length; i++) {
      const px = rawPoints[i].x;
      if (px >= padding.left - 10 && px <= padding.left + chartWidth + 10) {
        inViewIndices.push(i);
      }
    }

    if (inViewIndices.length === 0) return [];

    // Calculate dynamic label capacity (at least 72px per label to prevent overlap)
    const maxLabels = Math.max(3, Math.min(6, Math.floor(chartWidth / 72)));
    const selectedIndices: number[] = [];

    if (inViewIndices.length <= maxLabels) {
      selectedIndices.push(...inViewIndices);
    } else {
      for (let k = 0; k < maxLabels; k++) {
        const ratio = k / (maxLabels - 1);
        const targetIdx = inViewIndices[Math.round(ratio * (inViewIndices.length - 1))];
        if (!selectedIndices.includes(targetIdx)) {
          selectedIndices.push(targetIdx);
        }
      }
    }

    const labelWidth = 66;

    return selectedIndices.map((idx, k) => {
      const pt = rawPoints[idx];
      const dateText = formatXAxisDate(pt.point.date);
      const isFirst = k === 0;
      const isLast = k === selectedIndices.length - 1;

      // Crucial Fix for Clipping:
      // First label is strictly left-aligned with safe margin
      // Last label is strictly right-aligned with safe margin
      // Intermediate labels are centered at tick x
      let leftPos = pt.x - labelWidth / 2;
      let align: 'left' | 'center' | 'right' = 'center';

      if (isFirst) {
        leftPos = padding.left + 2;
        align = 'left';
      } else if (isLast) {
        leftPos = padding.left + chartWidth - labelWidth - 2;
        align = 'right';
      } else {
        // Clamp intermediate labels within boundaries
        leftPos = Math.max(
          padding.left + 36,
          Math.min(padding.left + chartWidth - labelWidth - 36, leftPos)
        );
      }

      return {
        key: `xlabel-${idx}-${k}`,
        text: dateText,
        left: leftPos,
        width: labelWidth,
        align,
      };
    });
  }, [rawPoints, chartWidth, padding.left]);

  // Tooltip Visibility Controls
  const showTooltip = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setIsTooltipVisible(true);
    Animated.timing(tooltipOpacity, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }, [tooltipOpacity]);

  const scheduleHideTooltip = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = setTimeout(() => {
      Animated.timing(tooltipOpacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start(() => {
        setIsTooltipVisible(false);
      });
    }, TOOLTIP_HIDE_DELAY);
  }, [tooltipOpacity]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  // Nearest point selection from touch X
  const handleTouchScrub = useCallback(
    (touchX: number) => {
      if (rawPoints.length === 0 || chartWidth <= 0) return;

      // Find point with minimum distance to touchX
      let closestIdx = 0;
      let minDistance = Infinity;

      for (let i = 0; i < rawPoints.length; i++) {
        const dist = Math.abs(rawPoints[i].x - touchX);
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = i;
        }
      }

      setActiveIndex(closestIdx);
      showTooltip();

      if (onScrub && rawPoints[closestIdx]) {
        onScrub(rawPoints[closestIdx].point);
      }
    },
    [rawPoints, chartWidth, onScrub, showTooltip]
  );

  // Pan gesture handler when zoomed in
  const handlePanMove = useCallback(
    (dx: number) => {
      if (zoomLevel <= MIN_ZOOM || chartWidth <= 0) return;
      setPanOffset((prev) => {
        const next = prev - dx;
        return Math.max(0, Math.min(maxPanOffset, next));
      });
    },
    [zoomLevel, chartWidth, maxPanOffset]
  );

  // PanResponder for touch scrubbing & horizontal panning
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        isDraggingRef.current = true;
        lastTouchXRef.current = evt.nativeEvent.locationX;
        handleTouchScrub(evt.nativeEvent.locationX);
      },
      onPanResponderMove: (evt, gestureState) => {
        const currentX = evt.nativeEvent.locationX;
        handleTouchScrub(currentX);

        // When zoomed in, dragging near edges or with gesture dx pans the viewport
        if (zoomLevel > MIN_ZOOM) {
          const deltaX = gestureState.dx;
          if (Math.abs(deltaX) > 4) {
            handlePanMove(gestureState.vx * 3);
          }
        }
        lastTouchXRef.current = currentX;
      },
      onPanResponderRelease: () => {
        isDraggingRef.current = false;
        scheduleHideTooltip();
      },
      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
        scheduleHideTooltip();
      },
    })
  ).current;

  // Zoom Controls
  const handleZoomIn = () => {
    setZoomLevel((prev) => {
      const next = Math.min(MAX_ZOOM, Math.round((prev + ZOOM_STEP) * 10) / 10);
      const newMaxPan = Math.max(0, (next - 1) * chartWidth);
      setPanOffset((curPan) => Math.max(0, Math.min(newMaxPan, curPan + chartWidth * 0.25)));
      return next;
    });
    showTooltip();
    scheduleHideTooltip();
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => {
      const next = Math.max(MIN_ZOOM, Math.round((prev - ZOOM_STEP) * 10) / 10);
      if (next === MIN_ZOOM) {
        setPanOffset(0);
      } else {
        const newMaxPan = Math.max(0, (next - 1) * chartWidth);
        setPanOffset((curPan) => Math.max(0, Math.min(newMaxPan, curPan - chartWidth * 0.25)));
      }
      return next;
    });
    showTooltip();
    scheduleHideTooltip();
  };

  const handleResetZoom = () => {
    setZoomLevel(MIN_ZOOM);
    setPanOffset(0);
    showTooltip();
    scheduleHideTooltip();
  };

  const onLayout = (e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  };

  if (loading) {
    return <SkeletonLoader type="graph" height={height} />;
  }

  // Active point for pointer, dot, and floating tooltip (defaults to latest point)
  const currentPointIndex =
    activeIndex !== null
      ? activeIndex
      : rawPoints.length > 0
      ? rawPoints.length - 1
      : null;

  const activePoint = currentPointIndex !== null ? rawPoints[currentPointIndex] : null;
  const displayDate = activePoint?.point?.date || data[data.length - 1]?.date || '';
  const displayPrice = activePoint?.point?.price ?? endPrice ?? 0;

  // Grid levels (5 horizontal bands)
  const gridLevels = [0.05, 0.28, 0.51, 0.74, 0.97];
  const vGridSteps = [0.25, 0.5, 0.75];

  // Benchmark horizontal reference line Y position
  const refY =
    refPrice > 0 && priceRange > 0
      ? padding.top + chartHeight - ((refPrice - minPrice) / priceRange) * chartHeight
      : null;

  // Format price for right-side Y axis
  const formatYAxisPrice = (val: number) => {
    if (val < 1) return val.toFixed(6);
    if (val < 10) return val.toFixed(3);
    if (val < 1000) return val.toFixed(2);
    return val.toFixed(0);
  };

  // 3. Floating Tooltip Positioning (Clamped within bounds)
  let tooltipLeft = 0;
  let tooltipTop = 0;
  let showBelow = false;

  if (activePoint && containerWidth > 0) {
    // Horizontally clamp so tooltip never overflows left or right edges
    tooltipLeft = Math.max(
      padding.left + 4,
      Math.min(padding.left + chartWidth - TOOLTIP_WIDTH - 4, activePoint.x - TOOLTIP_WIDTH / 2)
    );

    // If point is close to top canvas edge, flip tooltip below the point
    if (activePoint.y - 62 < padding.top) {
      showBelow = true;
      tooltipTop = activePoint.y + 14;
    } else {
      showBelow = false;
      tooltipTop = activePoint.y - 62;
    }
  }

  return (
    <View style={[styles.wrapper, { height }]} onLayout={onLayout}>
      {/* 1. Header Overview: Date + White Pill Badge with active/latest price */}
      <View style={styles.topTooltipContainer}>
        {displayDate ? (
          <Text style={styles.tooltipDateText}>{displayDate}</Text>
        ) : null}
        <View style={styles.whitePillBadge}>
          <Text style={styles.pillPriceText}>
            {formatCurrency(displayPrice, currency)}
          </Text>
        </View>
      </View>

      {/* 2. Chart Canvas Card with dark background */}
      <View
        style={[
          styles.chartCanvas,
          {
            height: canvasHeight,
            backgroundColor: '#000000',
            borderColor: isDarkMode ? '#1E293B' : '#0F172A',
          },
        ]}
        {...panResponder.panHandlers}
      >
        {/* 2. Compact Zoom Controls Toolbar (Top-Right inside Canvas) */}
        <View style={styles.zoomToolbar}>
          <TouchableOpacity
            style={[styles.zoomBtn, zoomLevel <= MIN_ZOOM && styles.zoomBtnDisabled]}
            onPress={handleZoomOut}
            disabled={zoomLevel <= MIN_ZOOM}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
          >
            <Text style={[styles.zoomBtnText, zoomLevel <= MIN_ZOOM && styles.zoomTextDisabled]}>
              −
            </Text>
          </TouchableOpacity>

          {zoomLevel > MIN_ZOOM ? (
            <TouchableOpacity
              style={styles.zoomResetPill}
              onPress={handleResetZoom}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Reset zoom"
            >
              <Text style={styles.zoomResetText}>{zoomLevel.toFixed(1)}x</Text>
              <Text style={styles.zoomResetSubText}>Reset</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.zoomLevelBadge}>
              <Text style={styles.zoomLevelText}>1.0x</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.zoomBtn, zoomLevel >= MAX_ZOOM && styles.zoomBtnDisabled]}
            onPress={handleZoomIn}
            disabled={zoomLevel >= MAX_ZOOM}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
          >
            <Text style={[styles.zoomBtnText, zoomLevel >= MAX_ZOOM && styles.zoomTextDisabled]}>
              +
            </Text>
          </TouchableOpacity>
        </View>

        {/* Horizontal Gridlines & Right-side Y-axis Price Labels */}
        {gridLevels.map((lvl, i) => {
          const yPos = padding.top + chartHeight * (1 - lvl);
          const priceVal = minPrice + priceRange * lvl;
          return (
            <React.Fragment key={`hgrid-${i}`}>
              <View
                style={[
                  styles.gridLineHorizontal,
                  {
                    top: yPos,
                    left: padding.left,
                    width: chartWidth,
                  },
                ]}
              />
              <Text
                style={[
                  styles.yAxisLabel,
                  {
                    top: yPos - 7,
                    left: padding.left + chartWidth + 6,
                  },
                ]}
              >
                {formatYAxisPrice(priceVal)}
              </Text>
            </React.Fragment>
          );
        })}

        {/* Vertical Gridlines */}
        {chartWidth > 0 &&
          vGridSteps.map((vx, i) => (
            <View
              key={`vgrid-${i}`}
              style={[
                styles.gridLineVertical,
                {
                  left: padding.left + chartWidth * vx,
                  top: padding.top,
                  height: chartHeight,
                },
              ]}
            />
          ))}

        {/* Horizontal Reference Line with Price Badge (e.g. baseline / previous close) */}
        {refY !== null && refY >= padding.top && refY <= padding.top + chartHeight && (
          <React.Fragment>
            <View
              style={[
                styles.refLine,
                {
                  top: refY,
                  left: padding.left,
                  width: chartWidth,
                },
              ]}
            />
            <View
              style={[
                styles.refPriceBadge,
                {
                  top: refY - 14,
                  right: padding.right + 6,
                },
              ]}
            >
              <Text style={styles.refPriceText}>
                {formatCurrency(refPrice, currency, { decimals: refPrice < 1 ? 6 : 2 })}
              </Text>
            </View>
          </React.Fragment>
        )}

        {/* Area Gradient Fill Slices */}
        {areaSlices.map((slice, i) => (
          <View
            key={`slice-${i}`}
            pointerEvents="none"
            style={[
              styles.areaSliceContainer,
              {
                left: slice.x,
                top: slice.top,
                width: slice.width,
                height: slice.height,
              },
            ]}
          >
            <View style={[styles.gradientLayer, { flex: 2, backgroundColor: 'rgba(0, 230, 118, 0.35)' }]} />
            <View style={[styles.gradientLayer, { flex: 3, backgroundColor: 'rgba(0, 230, 118, 0.18)' }]} />
            <View style={[styles.gradientLayer, { flex: 4, backgroundColor: 'rgba(0, 230, 118, 0.08)' }]} />
            <View style={[styles.gradientLayer, { flex: 5, backgroundColor: 'rgba(0, 230, 118, 0.02)' }]} />
          </View>
        ))}

        {/* Neon Green Curve Segments (#00E676) */}
        {curveSegments.map((seg, i) => {
          const dx = seg.x1 - seg.x0;
          const dy = seg.y1 - seg.y0;
          const length = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dy, dx);
          const midX = (seg.x0 + seg.x1) / 2;
          const midY = (seg.y0 + seg.y1) / 2;

          return (
            <View
              key={`seg-${i}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: midX - length / 2,
                top: midY - 1.25,
                width: length,
                height: 2.5,
                backgroundColor: '#00E676',
                borderRadius: 1.5,
                transform: [{ rotate: `${angle}rad` }],
              }}
            />
          );
        })}

        {/* Active Point Highlight: Vertical White Strip Line */}
        {activePoint && (
          <View
            pointerEvents="none"
            style={[
              styles.pointerStrip,
              {
                left: activePoint.x - 0.75,
                top: padding.top,
                height: chartHeight,
              },
            ]}
          />
        )}

        {/* Active Point Highlight: Pulsing Halo & Solid White Circle Dot */}
        {activePoint && (
          <React.Fragment>
            <View
              pointerEvents="none"
              style={[
                styles.pointerHalo,
                {
                  left: activePoint.x - 9,
                  top: activePoint.y - 9,
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.pointerDot,
                {
                  left: activePoint.x - 5,
                  top: activePoint.y - 5,
                },
              ]}
            />
          </React.Fragment>
        )}

        {/* 3. Floating Interactive Tooltip Card (Smooth Tracking & Clamped) */}
        {activePoint && isTooltipVisible && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.floatingTooltip,
              {
                left: tooltipLeft,
                top: tooltipTop,
                opacity: tooltipOpacity,
              },
            ]}
          >
            <Text style={styles.floatingDateText} numberOfLines={1}>
              {formatTooltipDate(activePoint.point.date)}
            </Text>
            <Text style={styles.floatingPriceText} numberOfLines={1}>
              {formatCurrency(activePoint.point.price, currency)}
            </Text>

            {/* Triangle indicator pointing toward the point */}
            <View
              style={[
                styles.tooltipArrow,
                showBelow ? styles.tooltipArrowTop : styles.tooltipArrowBottom,
                {
                  left: Math.max(
                    8,
                    Math.min(TOOLTIP_WIDTH - 16, activePoint.x - tooltipLeft - 4)
                  ),
                },
              ]}
            />
          </Animated.View>
        )}

        {/* 1. Responsive X-Axis Labels (No Cut-off, Dynamic Spacing) */}
        <View style={styles.xAxisContainer} pointerEvents="none">
          {xAxisLabels.map((lbl) => (
            <Text
              key={lbl.key}
              style={[
                styles.xAxisLabel,
                {
                  left: lbl.left,
                  width: lbl.width,
                  textAlign: lbl.align,
                },
              ]}
              numberOfLines={1}
            >
              {lbl.text}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  topTooltipContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    marginTop: 2,
    zIndex: 10,
  },
  tooltipDateText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontSize: 12.5,
    fontWeight: '500',
    color: '#E2E8F0',
    marginBottom: 5,
    letterSpacing: 0.3,
  },
  whitePillBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingVertical: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillPriceText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.3,
  },
  chartCanvas: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
  },
  // Zoom Controls Toolbar
  zoomToolbar: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    zIndex: 30,
  },
  zoomBtn: {
    width: 26,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  zoomBtnDisabled: {
    opacity: 0.35,
  },
  zoomBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 18,
  },
  zoomTextDisabled: {
    color: 'rgba(255, 255, 255, 0.4)',
  },
  zoomLevelBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  zoomLevelText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.75)',
  },
  zoomResetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 3,
  },
  zoomResetText: {
    fontFamily: Platform.select({
      ios: 'Poppins-SemiBold',
      android: 'Poppins-SemiBold',
      default: 'Poppins-SemiBold',
    }),
    fontSize: 10,
    fontWeight: '600',
    color: '#00E676',
  },
  zoomResetSubText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontSize: 9,
    fontWeight: '500',
    color: '#A7F3D0',
  },
  // Gridlines & Axis
  gridLineHorizontal: {
    position: 'absolute',
    height: 1,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderStyle: 'solid',
  },
  gridLineVertical: {
    position: 'absolute',
    width: 1,
    borderLeftWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    borderStyle: 'dashed',
  },
  yAxisLabel: {
    position: 'absolute',
    fontSize: 10,
    fontFamily: Platform.select({
      ios: 'Poppins-Regular',
      android: 'Poppins-Regular',
      default: 'Poppins-Regular',
    }),
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.55)',
  },
  xAxisContainer: {
    position: 'absolute',
    bottom: 5,
    left: 0,
    right: 0,
    height: 20,
    pointerEvents: 'none',
  },
  xAxisLabel: {
    position: 'absolute',
    bottom: 0,
    fontSize: 9.5,
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.55)',
  },
  refLine: {
    position: 'absolute',
    height: 1,
    borderTopWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderStyle: 'dashed',
  },
  refPriceBadge: {
    position: 'absolute',
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  refPriceText: {
    fontSize: 11,
    fontFamily: Platform.select({
      ios: 'Poppins-SemiBold',
      android: 'Poppins-SemiBold',
      default: 'Poppins-SemiBold',
    }),
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  areaSliceContainer: {
    position: 'absolute',
    flexDirection: 'column',
  },
  gradientLayer: {
    width: '100%',
  },
  pointerStrip: {
    position: 'absolute',
    width: 1.5,
    backgroundColor: '#FFFFFF',
    zIndex: 5,
  },
  pointerHalo: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0, 230, 118, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.6)',
    zIndex: 6,
  },
  pointerDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    zIndex: 7,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 6,
  },
  // 3. Floating Tooltip
  floatingTooltip: {
    position: 'absolute',
    width: TOOLTIP_WIDTH,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.45)',
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 25,
  },
  floatingDateText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontSize: 10,
    fontWeight: '500',
    color: '#94A3B8',
    marginBottom: 2,
    textAlign: 'center',
  },
  floatingPriceText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 14.5,
    fontWeight: '700',
    color: '#00E676',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  tooltipArrow: {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.45)',
    transform: [{ rotate: '45deg' }],
  },
  tooltipArrowBottom: {
    bottom: -5,
    borderTopWidth: 0,
    borderLeftWidth: 0,
  },
  tooltipArrowTop: {
    top: -5,
    borderBottomWidth: 0,
    borderRightWidth: 0,
  },
});
