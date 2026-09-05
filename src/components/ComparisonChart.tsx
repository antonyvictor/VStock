import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  LayoutChangeEvent,
  Platform,
  TouchableOpacity,
  Modal,
  Dimensions,
  BackHandler,
  StatusBar,
  ScrollView,
} from 'react-native';
import { WebView } from 'react-native-webview';
const EChartsWebView = WebView as any;
import { Stock, TimePeriod } from '../types';
import { formatPercent } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { CandlestickLoader } from './CandlestickLoader';
import { CloseIcon } from './Icons';

export interface ComparisonChartProps {
  stocks: Stock[];
  period: TimePeriod;
  height?: number;
  loading?: boolean;
  title?: string;
}

const SERIES_PALETTES = [
  // Radiant Blue
  '#0088FF',
  // Radiant Coral / Pink-Red
  '#FF5A5F',
  // Emerald Green
  '#10B981',
  // Warm Amber
  '#F59E0B',
  // Purple
  '#8B5CF6',
];

/**
 * Format raw date or time string into clean X-axis and tooltip labels
 */
function formatComparisonDate(str: string, period: TimePeriod, isDetailed = false): string {
  if (!str) return '';
  const trimmed = str.trim();

  // Intraday HH:mm format (e.g. 09:15 -> 9:15 AM)
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
    const [hStr, mStr] = trimmed.split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    if (h > 12) h -= 12;
    if (h === 0) h = 12;
    return isDetailed ? `Today at ${h}:${mStr} ${ampm}` : `${h}:${mStr} ${ampm}`;
  }

  // ISO or YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    try {
      const d = new Date(trimmed);
      if (!isNaN(d.getTime())) {
        if (period === '1Y' || period === '5Y') {
          return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        }
        return isDetailed
          ? d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
          : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      }
    } catch {
      // fallback
    }
  }

  return trimmed;
}

/**
 * Fullscreen / Rotate icon
 */
const FullscreenIcon: React.FC<{ color?: string; size?: number }> = ({
  color = '#94A3B8',
  size = 16,
}) => {
  const arm = Math.max(3, Math.round(size * 0.32));
  const stroke = 1.8;
  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      {/* Top-left */}
      <View style={{ position: 'absolute', top: 0, left: 0, width: arm, height: stroke, backgroundColor: color }} />
      <View style={{ position: 'absolute', top: 0, left: 0, width: stroke, height: arm, backgroundColor: color }} />
      {/* Top-right */}
      <View style={{ position: 'absolute', top: 0, right: 0, width: arm, height: stroke, backgroundColor: color }} />
      <View style={{ position: 'absolute', top: 0, right: 0, width: stroke, height: arm, backgroundColor: color }} />
      {/* Bottom-left */}
      <View style={{ position: 'absolute', bottom: 0, left: 0, width: arm, height: stroke, backgroundColor: color }} />
      <View style={{ position: 'absolute', bottom: 0, left: 0, width: stroke, height: arm, backgroundColor: color }} />
      {/* Bottom-right */}
      <View style={{ position: 'absolute', bottom: 0, right: 0, width: arm, height: stroke, backgroundColor: color }} />
      <View style={{ position: 'absolute', bottom: 0, right: 0, width: stroke, height: arm, backgroundColor: color }} />
    </View>
  );
};

/**
 * Generate standalone HTML for Apache ECharts 5 with offline asset & CDN fallback
 */
function generateEChartsHTML(isDarkMode: boolean): string {
  const bgColor = isDarkMode ? '#0F172A' : '#FFFFFF';
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      -webkit-user-select: none;
    }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${bgColor};
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }
    #chart-container {
      width: 100%;
      height: 100%;
    }
  </style>
  <script src="file:///android_asset/echarts.min.js"></script>
  <script src="echarts.min.js"></script>
  <script>
    if (typeof echarts === 'undefined') {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js';
      document.head.appendChild(s);
    }
  </script>
</head>
<body>
  <div id="chart-container"></div>
  <script>
    var myChart = null;
    var pendingOption = null;

    function initChart() {
      if (typeof echarts === 'undefined') {
        setTimeout(initChart, 30);
        return;
      }
      var dom = document.getElementById('chart-container');
      if (!dom) return;

      if (!myChart) {
        myChart = echarts.init(dom, null, {
          renderer: 'canvas',
          devicePixelRatio: window.devicePixelRatio || 2
        });

        window.addEventListener('resize', function() {
          if (myChart) myChart.resize();
        });

        // Highlight intersection dots on all stock lines when crosshair moves
        var isHighlighting = false;
        myChart.on('updateAxisPointer', function(event) {
          if (isHighlighting) return;
          if (event && event.seriesDataIndices && event.seriesDataIndices.length) {
            isHighlighting = true;
            try {
              myChart.dispatchAction({ type: 'downplay' });
              for (var i = 0; i < event.seriesDataIndices.length; i++) {
                var sItem = event.seriesDataIndices[i];
                myChart.dispatchAction({
                  type: 'highlight',
                  seriesIndex: sItem.seriesIndex,
                  dataIndex: sItem.dataIndex
                });
              }
            } finally {
              isHighlighting = false;
            }
          }
        });

        myChart.on('globalout', function() {
          myChart.dispatchAction({ type: 'downplay' });
        });

        // Double tap to reset zoom
        var lastTap = 0;
        dom.addEventListener('touchend', function(e) {
          var now = Date.now();
          if (now - lastTap < 300) {
            resetZoom();
          }
          lastTap = now;
        });
      }

      if (pendingOption) {
        myChart.setOption(pendingOption, true);
        pendingOption = null;
      }
    }

    function setEChartsOption(optionJsonStr) {
      try {
        var opt = typeof optionJsonStr === 'string' ? JSON.parse(optionJsonStr) : optionJsonStr;
        var dom = document.getElementById('chart-container');
        var isLandscape = window.innerWidth > 500;

        // Attach custom tooltip positioning and formatting
        if (opt.tooltip) {
          opt.tooltip.confine = true;
          opt.tooltip.hideDelay = 3500;
          opt.tooltip.position = function (point, params, dom, rect, size) {
            var x = point[0];
            var y = point[1];
            var boxWidth = (size && size.contentSize && size.contentSize[0]) || 140;
            var boxHeight = (size && size.contentSize && size.contentSize[1]) || 80;
            var viewWidth = (size && size.viewSize && size.viewSize[0]) || 300;
            var viewHeight = (size && size.viewSize && size.viewSize[1]) || 200;

            // Auto-reposition left or right to avoid clipping
            var posX = 0;
            if (x > viewWidth / 2) {
              posX = x - boxWidth - 14;
              if (posX < 8) posX = 8;
            } else {
              posX = x + 14;
              if (posX + boxWidth > viewWidth - 8) {
                posX = viewWidth - boxWidth - 8;
              }
            }

            // Auto-reposition vertically inside chart
            var posY = y - boxHeight / 2;
            if (posY < 8) posY = 8;
            if (posY + boxHeight > viewHeight - 8) {
              posY = viewHeight - boxHeight - 8;
            }

            return [posX, posY];
          };

          opt.tooltip.formatter = function (params) {
            if (!params || !params.length) return '';
            var dateHeader = params[0].name || '';
            var headerColor = '${isDarkMode ? '#CBD5E1' : '#475569'}';
            var stockNameColor = '${isDarkMode ? '#F8FAFC' : '#0F172A'}';
            var html = '<div style="font-family:-apple-system,BlinkMacSystemFont,sans-serif; min-width:130px;">' +
              '<div style="font-weight:700; font-size:11.5px; margin-bottom:6px; color:' + headerColor + ';">' + dateHeader + '</div>';

            for (var i = 0; i < params.length; i++) {
              var p = params[i];
              var val = typeof p.value === 'number' ? p.value : 0;
              var isPos = val >= 0;
              var sign = isPos ? '+' : '';
              var valColor = isPos ? '#10B981' : '#EF4444';

              html += '<div style="display:flex; align-items:center; justify-content:space-between; margin-top:4px; gap:14px;">' +
                '<div style="display:flex; align-items:center; gap:6px;">' +
                  '<span style="display:inline-block; width:7.5px; height:7.5px; border-radius:4px; background:' + p.color + ';"></span>' +
                  '<span style="font-size:11.5px; font-weight:600; color:' + stockNameColor + ';">' + p.seriesName + '</span>' +
                '</div>' +
                '<span style="font-size:11.5px; font-weight:700; color:' + valColor + ';">' + sign + val.toFixed(2) + '%</span>' +
              '</div>';
            }
            html += '</div>';
            return html;
          };
        }

        // Dynamic, uniform X-axis spacing: first & last always shown, zero crowding
        if (opt.xAxis) {
          var xAxes = Array.isArray(opt.xAxis) ? opt.xAxis : [opt.xAxis];
          xAxes.forEach(function (x) {
            if (x.data && x.data.length > 0) {
              var total = x.data.length;
              var isLandscape = (dom && dom.clientWidth > 500);
              var numTicks = isLandscape ? 7 : 5;
              if (total <= numTicks) {
                if (!x.axisLabel) x.axisLabel = {};
                x.axisLabel.interval = 0;
              } else {
                var tickIndices = {};
                for (var k = 0; k <= numTicks; k++) {
                  var idx = Math.round((k / numTicks) * (total - 1));
                  tickIndices[idx] = true;
                }
                if (!x.axisLabel) x.axisLabel = {};
                x.axisLabel.interval = function (index) {
                  return !!tickIndices[index];
                };
              }
            }
          });
        }

        // Attach custom Y-axis percentage formatting
        if (opt.yAxis) {
          var yAxes = Array.isArray(opt.yAxis) ? opt.yAxis : [opt.yAxis];
          yAxes.forEach(function (y) {
            if (!y.axisLabel) y.axisLabel = {};
            y.axisLabel.formatter = function (val) {
              return (val > 0 ? '+' : '') + Math.round(val) + '%';
            };
          });
        }

        if (myChart) {
          myChart.setOption(opt, true);
        } else {
          pendingOption = opt;
          initChart();
        }
      } catch (err) {
        console.error("Failed to parse/set option", err);
      }
    }

    function zoomChart(delta) {
      if (!myChart) return;
      var opt = myChart.getOption();
      var dz = (opt.dataZoom && opt.dataZoom[0]) || { start: 0, end: 100 };
      var range = dz.end - dz.start;
      var newRange = Math.max(15, Math.min(100, range + delta));
      var center = (dz.start + dz.end) / 2;
      var newStart = Math.max(0, center - newRange / 2);
      var newEnd = Math.min(100, newStart + newRange);
      if (newEnd === 100) newStart = Math.max(0, 100 - newRange);
      myChart.dispatchAction({
        type: 'dataZoom',
        start: newStart,
        end: newEnd
      });
    }

    function resetZoom() {
      if (!myChart) return;
      myChart.dispatchAction({
        type: 'dataZoom',
        start: 0,
        end: 100
      });
    }

    function resizeChart() {
      if (myChart) {
        myChart.resize();
      }
    }

    // Handle messages from React Native
    window.addEventListener('message', function(e) {
      try {
        var data = JSON.parse(e.data);
        if (data.type === 'SET_OPTION') {
          setEChartsOption(data.option);
        } else if (data.type === 'ZOOM') {
          zoomChart(data.delta);
        } else if (data.type === 'RESET_ZOOM') {
          resetZoom();
        } else if (data.type === 'RESIZE') {
          resizeChart();
        }
      } catch (err) {}
    });

    document.addEventListener('message', function(e) {
      try {
        var data = JSON.parse(e.data);
        if (data.type === 'SET_OPTION') {
          setEChartsOption(data.option);
        } else if (data.type === 'ZOOM') {
          zoomChart(data.delta);
        } else if (data.type === 'RESET_ZOOM') {
          resetZoom();
        } else if (data.type === 'RESIZE') {
          resizeChart();
        }
      } catch (err) {}
    });

    window.onload = initChart;
  </script>
</body>
</html>`;
}

/**
 * Production-ready Apache ECharts Compare Stocks Chart:
 * - 1. Built using Apache ECharts line series (smooth curves, existing stock colors)
 * - 2. Tooltip strictly inside the chart with dynamic repositioning (matching reference image)
 * - 3. Vertical dashed crosshair (axisPointer) with highlighted circular points on each line
 * - 4. Responsive X-axis with dynamic spacing (never clips 3 Sept or first date)
 * - 5. 1D Intraday support with time labels (9:15 AM, 10:30 AM, etc.)
 * - 6. Zoom In, Zoom Out, Reset Zoom, and double-tap to reset
 * - 7. Fullscreen landscape modal view with chart.resize() and Android BackHandler
 */
export const ComparisonChart: React.FC<ComparisonChartProps> = ({
  stocks,
  period,
  height = 325,
  loading = false,
  title = 'Performance Comparison',
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const [_containerWidth, setContainerWidth] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [zoomRatio, setZoomRatio] = useState<number>(1.0);

  const portraitWebViewRef = useRef<any>(null);
  const fullscreenWebViewRef = useRef<any>(null);

  // Normalize each stock series to 0% return at t=0
  const normalizedSeries = useMemo(() => {
    if (!stocks || stocks.length === 0) return [];

    return stocks.map((stock, index) => {
      const history = stock.historical[period] || [];
      const color =
        (theme.comparisonColors && theme.comparisonColors[index % theme.comparisonColors.length]) ||
        SERIES_PALETTES[index % SERIES_PALETTES.length];

      if (history.length === 0) {
        return {
          stock,
          color,
          points: [],
          latestReturn: 0,
        };
      }

      const initialPrice = history[0].price || 1;
      const points = history.map((pt) => {
        const returnPct = ((pt.price - initialPrice) / initialPrice) * 100;
        return {
          date: pt.date,
          price: pt.price,
          returnPct: Math.round(returnPct * 100) / 100,
        };
      });

      const latestReturn = points[points.length - 1]?.returnPct ?? 0;
      return { stock, color, points, latestReturn };
    });
  }, [stocks, period, theme.comparisonColors]);

  // Unified X-axis timestamps & date range
  const { categories, dateRange } = useMemo(() => {
    if (normalizedSeries.length === 0) return { categories: [], dateRange: '' };

    // Find the series with the maximum points as the reference timeline
    let bestSeries = normalizedSeries[0];
    normalizedSeries.forEach((s) => {
      if (s.points.length > bestSeries.points.length) {
        bestSeries = s;
      }
    });

    const dates = bestSeries.points.map((p) => formatComparisonDate(p.date, period, false));
    const sDate = bestSeries.points[0]?.date || '';
    const eDate = bestSeries.points[bestSeries.points.length - 1]?.date || '';

    const formattedRange =
      sDate && eDate
        ? `${formatComparisonDate(sDate, period)} - ${formatComparisonDate(eDate, period)}`
        : '';

    return {
      categories: dates,
      dateRange: formattedRange,
    };
  }, [normalizedSeries, period]);

  // Construct Apache ECharts option JSON object
  const buildEChartsOption = useCallback(
    (isLandscape: boolean) => {
      const grid = isLandscape
        ? {
            top: 25,
            bottom: 30,
            left: 55,
            right: 35,
            containLabel: false,
          }
        : {
            top: 18,
            bottom: 26,
            left: 46,
            right: 32,
            containLabel: false,
          };

      const seriesList = normalizedSeries.map((s) => {
        return {
          name: s.stock.symbol,
          type: 'line',
          smooth: true,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 8,
          emphasis: {
            scale: 1.5,
            focus: 'none',
            itemStyle: {
              borderWidth: 2,
              borderColor: '#FFFFFF',
              color: s.color,
            },
          },
          lineStyle: {
            width: 2.2,
            color: s.color,
          },
          itemStyle: {
            color: s.color,
            borderWidth: 2,
            borderColor: '#FFFFFF',
          },
          data: s.points.map((p) => p.returnPct),
        };
      });

      return {
        animation: true,
        animationDuration: 400,
        grid: grid,
        tooltip: {
          trigger: 'axis',
          confine: true, // Guarantees tooltip stays strictly inside chart container
          hideDelay: 3500,
          backgroundColor: isDarkMode ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.96)',
          borderColor: isDarkMode ? '#334155' : '#E2E8F0',
          borderWidth: 1,
          padding: [8, 12],
          extraCssText: 'box-shadow: 0 4px 14px rgba(0,0,0,0.15); border-radius: 8px;',
          axisPointer: {
            type: 'line',
            lineStyle: {
              type: 'dashed',
              width: 1.2,
              color: isDarkMode ? '#94A3B8' : '#64748B',
            },
            label: { show: false },
          },
        },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: categories,
          axisLine: {
            lineStyle: {
              color: isDarkMode ? '#334155' : '#E2E8F0',
            },
          },
          axisTick: {
            show: true,
            alignWithLabel: true,
            lineStyle: {
              color: isDarkMode ? '#334155' : '#CBD5E1',
            },
          },
          axisLabel: {
            color: isDarkMode ? '#94A3B8' : '#64748B',
            fontSize: 9.5,
            interval: 'auto',
            hideOverlap: true,
            showMinLabel: true,
            showMaxLabel: true,
          },
        },
        yAxis: {
          type: 'value',
          scale: true,
          boundaryGap: ['6%', '6%'],
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: {
            show: true,
            lineStyle: {
              type: 'dashed',
              color: isDarkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
            },
          },
          axisLabel: {
            color: isDarkMode ? '#94A3B8' : '#64748B',
            fontSize: 9.5,
          },
        },
        dataZoom: [
          {
            type: 'inside',
            xAxisIndex: 0,
            zoomLock: false,
            minSpan: 15,
            maxSpan: 100,
          },
        ],
        series: seriesList,
      };
    },
    [normalizedSeries, categories, isDarkMode]
  );

  // Send updated option to portrait WebView
  useEffect(() => {
    if (portraitWebViewRef.current) {
      const opt = buildEChartsOption(false);
      const msg = JSON.stringify({ type: 'SET_OPTION', option: opt });
      portraitWebViewRef.current.postMessage(msg);
    }
  }, [buildEChartsOption]);

  // Send updated option to fullscreen WebView
  useEffect(() => {
    if (isFullscreen && fullscreenWebViewRef.current) {
      const opt = buildEChartsOption(true);
      const msg = JSON.stringify({ type: 'SET_OPTION', option: opt });
      fullscreenWebViewRef.current.postMessage(msg);
      fullscreenWebViewRef.current.injectJavaScript('if (typeof resizeChart === "function") resizeChart(); true;');
    }
  }, [isFullscreen, buildEChartsOption]);

  // Android BackHandler for Fullscreen Modal
  useEffect(() => {
    if (!isFullscreen) return;
    const backAction = () => {
      setIsFullscreen(false);
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [isFullscreen]);

  // Zoom helpers
  const handleZoomIn = () => {
    setZoomRatio((prev) => Math.min(3.5, Math.round((prev + 0.5) * 10) / 10));
    const msg = JSON.stringify({ type: 'ZOOM', delta: -20 });
    portraitWebViewRef.current?.postMessage(msg);
    fullscreenWebViewRef.current?.postMessage(msg);
  };

  const handleZoomOut = () => {
    setZoomRatio((prev) => Math.max(1.0, Math.round((prev - 0.5) * 10) / 10));
    const msg = JSON.stringify({ type: 'ZOOM', delta: 20 });
    portraitWebViewRef.current?.postMessage(msg);
    fullscreenWebViewRef.current?.postMessage(msg);
  };

  const handleResetZoom = () => {
    setZoomRatio(1.0);
    const msg = JSON.stringify({ type: 'RESET_ZOOM' });
    portraitWebViewRef.current?.postMessage(msg);
    fullscreenWebViewRef.current?.postMessage(msg);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  };

  const windowDims = Dimensions.get('window');
  const isPortraitMode = windowDims.height > windowDims.width;
  const fsWidth = isPortraitMode ? windowDims.height : windowDims.width;
  const fsHeight = isPortraitMode ? windowDims.width : windowDims.height;
  const webViewHTML = useMemo(() => generateEChartsHTML(isDarkMode), [isDarkMode]);

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          {
            height,
            backgroundColor: theme.surface,
            borderColor: theme.border,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <CandlestickLoader size="medium" color={isDarkMode ? '#FFFFFF' : '#000000'} />
      </View>
    );
  }

  // Legend component
  const renderLegend = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.legendScroll}
    >
      {normalizedSeries.map((s) => (
        <View key={s.stock.symbol} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: s.color }]} />
          <Text style={[styles.legendLabel, { color: theme.textSecondary }]}>
            {s.stock.symbol}
          </Text>
          <Text
            style={[
              styles.legendReturn,
              {
                color: s.latestReturn >= 0 ? theme.positive : theme.negative,
              },
            ]}
          >
            {formatPercent(s.latestReturn, true)}
          </Text>
        </View>
      ))}
    </ScrollView>
  );

  return (
    <View
      style={[
        styles.container,
        {
          height,
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
      onLayout={onLayout}
    >
      {/* Header: Title, Subtitle, Zoom & Fullscreen Controls */}
      <View style={styles.cardHeader}>
        <View style={styles.titleWrapper}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>{title}</Text>
          {dateRange ? (
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>{dateRange}</Text>
          ) : null}
        </View>

        {/* Controls Toolbar: Zoom Out, Zoom Reset Badge, Zoom In, Fullscreen */}
        <View
          style={[
            styles.toolbar,
            {
              backgroundColor: isDarkMode ? 'rgba(30, 41, 59, 0.8)' : 'rgba(241, 245, 249, 0.9)',
              borderColor: theme.border,
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.toolBtn, zoomRatio <= 1.0 && styles.toolBtnDisabled]}
            onPress={handleZoomOut}
            disabled={zoomRatio <= 1.0}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Zoom out comparison"
          >
            <Text style={[styles.toolBtnText, { color: theme.textPrimary }]}>−</Text>
          </TouchableOpacity>

          {zoomRatio > 1.0 ? (
            <TouchableOpacity
              style={styles.resetBadge}
              onPress={handleResetZoom}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Reset comparison zoom"
            >
              <Text style={styles.resetBadgeText}>{zoomRatio.toFixed(1)}x</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.zoomBadge}>
              <Text style={[styles.zoomBadgeText, { color: theme.textMuted }]}>1.0x</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.toolBtn, zoomRatio >= 3.5 && styles.toolBtnDisabled]}
            onPress={handleZoomIn}
            disabled={zoomRatio >= 3.5}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Zoom in comparison"
          >
            <Text style={[styles.toolBtnText, { color: theme.textPrimary }]}>+</Text>
          </TouchableOpacity>

          <View style={[styles.toolDivider, { backgroundColor: theme.border }]} />

          {/* Rotate / Fullscreen Button */}
          <TouchableOpacity
            style={styles.toolBtn}
            onPress={() => setIsFullscreen(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Fullscreen comparison chart"
          >
            <FullscreenIcon color={theme.textPrimary} size={15} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Portrait Chart Area via Apache ECharts WebView */}
      <View style={styles.chartWrapper}>
        <EChartsWebView
          ref={portraitWebViewRef}
          originWhitelist={['*']}
          source={{ html: webViewHTML, baseUrl: 'file:///android_asset/' }}
          style={[styles.webView, { backgroundColor: isDarkMode ? '#0F172A' : '#FFFFFF' }]}
          scrollEnabled={false}
          bounces={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          allowFileAccess={true}
          allowFileAccessFromFileURLs={true}
          allowUniversalAccessFromFileURLs={true}
          androidLayerType="hardware"
          onLoadEnd={() => {
            const opt = buildEChartsOption(false);
            const msg = JSON.stringify({ type: 'SET_OPTION', option: opt });
            portraitWebViewRef.current?.postMessage(msg);
          }}
        />
      </View>

      {/* Divider */}
      <View style={[styles.divider, { backgroundColor: theme.border }]} />

      {/* Legend */}
      {renderLegend()}

      {/* Fullscreen Landscape Modal View with Apache ECharts */}
      <Modal
        visible={isFullscreen}
        transparent={false}
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setIsFullscreen(false)}
      >
        <StatusBar hidden={true} />
        <View style={[styles.modalRoot, { backgroundColor: theme.background }]}>
          <View
            style={[
              isPortraitMode
                ? {
                    width: fsWidth,
                    height: fsHeight,
                    transform: [{ rotate: '90deg' }],
                    position: 'absolute',
                    top: (fsWidth - fsHeight) / 2,
                    left: -(fsWidth - fsHeight) / 2,
                  }
                : {
                    width: fsWidth,
                    height: fsHeight,
                  },
              {
                backgroundColor: theme.background,
                paddingTop: 12,
                paddingBottom: 14,
                paddingLeft: isPortraitMode
                  ? (Platform.OS === 'android' ? 44 : 24)
                  : 14,
                paddingRight: isPortraitMode
                  ? (Platform.OS === 'android' ? 88 : 50)
                  : (Platform.OS === 'android' ? 64 : 24),
              },
            ]}
          >
            {/* Fullscreen Header */}
            <View style={styles.fsHeader}>
              <View style={styles.fsTitleRow}>
                <Text style={[styles.fsTitle, { color: theme.textPrimary }]}>{title}</Text>
                <View
                  style={[
                    styles.fsPeriodBadge,
                    { backgroundColor: theme.primary + '20', borderColor: theme.primary },
                  ]}
                >
                  <Text style={[styles.fsPeriodText, { color: theme.primary }]}>{period}</Text>
                </View>
                {dateRange ? (
                  <Text style={[styles.fsSubtitle, { color: theme.textMuted }]}>
                    {dateRange}
                  </Text>
                ) : null}
              </View>

              <View style={styles.fsActions}>
                {/* Zoom Controls inside Fullscreen */}
                <View
                  style={[
                    styles.toolbar,
                    {
                      backgroundColor: isDarkMode
                        ? 'rgba(30, 41, 59, 0.8)'
                        : 'rgba(241, 245, 249, 0.9)',
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={[styles.toolBtn, zoomRatio <= 1.0 && styles.toolBtnDisabled]}
                    onPress={handleZoomOut}
                    disabled={zoomRatio <= 1.0}
                  >
                    <Text style={[styles.toolBtnText, { color: theme.textPrimary }]}>−</Text>
                  </TouchableOpacity>

                  {zoomRatio > 1.0 ? (
                    <TouchableOpacity style={styles.resetBadge} onPress={handleResetZoom}>
                      <Text style={styles.resetBadgeText}>{zoomRatio.toFixed(1)}x Reset</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.zoomBadge}>
                      <Text style={[styles.zoomBadgeText, { color: theme.textMuted }]}>1.0x</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[styles.toolBtn, zoomRatio >= 3.5 && styles.toolBtnDisabled]}
                    onPress={handleZoomIn}
                    disabled={zoomRatio >= 3.5}
                  >
                    <Text style={[styles.toolBtnText, { color: theme.textPrimary }]}>+</Text>
                  </TouchableOpacity>
                </View>

                {/* Close Fullscreen Button */}
                <TouchableOpacity
                  style={[
                    styles.fsCloseBtn,
                    {
                      backgroundColor: isDarkMode ? '#1E293B' : '#E2E8F0',
                      borderColor: theme.border,
                    },
                  ]}
                  onPress={() => setIsFullscreen(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel="Close fullscreen chart"
                >
                  <CloseIcon color={theme.textPrimary} size={15} />
                  <Text style={[styles.fsCloseText, { color: theme.textPrimary }]}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Fullscreen Canvas with Expanded Usable Area */}
            <View style={{ flex: 1, marginVertical: 4 }}>
              <EChartsWebView
                ref={fullscreenWebViewRef}
                originWhitelist={['*']}
                source={{ html: webViewHTML, baseUrl: 'file:///android_asset/' }}
                style={[styles.webView, { backgroundColor: isDarkMode ? '#0F172A' : '#FFFFFF' }]}
                scrollEnabled={false}
                bounces={false}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                allowFileAccess={true}
                allowFileAccessFromFileURLs={true}
                allowUniversalAccessFromFileURLs={true}
                androidLayerType="hardware"
                onLoadEnd={() => {
                  const opt = buildEChartsOption(true);
                  const msg = JSON.stringify({ type: 'SET_OPTION', option: opt });
                  fullscreenWebViewRef.current?.postMessage(msg);
                  fullscreenWebViewRef.current?.injectJavaScript('if (typeof resizeChart === "function") resizeChart(); true;');
                }}
              />
            </View>

            {/* Fullscreen Legend */}
            <View style={{ marginTop: 4 }}>{renderLegend()}</View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
    marginBottom: 4,
  },
  titleWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  cardSubtitle: {
    fontFamily: Platform.select({
      ios: 'Poppins-Regular',
      android: 'Poppins-Regular',
      default: 'Poppins-Regular',
    }),
    fontSize: 10.5,
    marginTop: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 2,
  },
  toolBtn: {
    width: 24,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  toolBtnDisabled: {
    opacity: 0.35,
  },
  toolBtnText: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 16,
  },
  toolDivider: {
    width: 1,
    height: 14,
    marginHorizontal: 2,
  },
  zoomBadge: {
    paddingHorizontal: 4,
  },
  zoomBadgeText: {
    fontSize: 10,
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontWeight: '600',
  },
  resetBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  resetBadgeText: {
    fontSize: 9.5,
    fontFamily: Platform.select({
      ios: 'Poppins-SemiBold',
      android: 'Poppins-SemiBold',
      default: 'Poppins-SemiBold',
    }),
    fontWeight: '600',
    color: '#10B981',
  },
  chartWrapper: {
    flex: 1,
    width: '100%',
    minHeight: 180,
    overflow: 'hidden',
    borderRadius: 12,
  },
  webView: {
    flex: 1,
    width: '100%',
    height: '100%',
    opacity: 0.99,
  },
  divider: {
    height: 1,
    width: '100%',
    marginVertical: 8,
  },
  legendScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontFamily: Platform.select({
      ios: 'Poppins-Medium',
      android: 'Poppins-Medium',
      default: 'Poppins-Medium',
    }),
    fontSize: 11.5,
    fontWeight: '500',
  },
  legendReturn: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 11.5,
    fontWeight: '700',
  },
  // Modal Fullscreen
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  fsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fsTitle: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 15,
    fontWeight: '700',
  },
  fsPeriodBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  fsPeriodText: {
    fontSize: 10,
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontWeight: '700',
  },
  fsSubtitle: {
    fontFamily: Platform.select({
      ios: 'Poppins-Regular',
      android: 'Poppins-Regular',
      default: 'Poppins-Regular',
    }),
    fontSize: 11,
  },
  fsActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fsCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  fsCloseText: {
    fontFamily: Platform.select({
      ios: 'Poppins-SemiBold',
      android: 'Poppins-SemiBold',
      default: 'Poppins-SemiBold',
    }),
    fontSize: 11,
    fontWeight: '600',
  },
});
