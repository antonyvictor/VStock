import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Keyboard,
  Dimensions,
  LayoutChangeEvent,
  Image,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing, formatCurrency } from '../theme';
import { AIIcon } from '../components/Icons';
import { FyersAuthModal } from '../components/FyersAuthModal';
import { AIMessage, AIMarketDataPayload } from '../types';
import { askVStockAI } from '../services/aiService';
import { buildAIMarketContext } from '../utils/aiMarketContext';
import { storage, STORAGE_KEYS } from '../services/storage';

const AI_AVATAR = require('../assets/ai_avatar.png');

const INITIAL_GREETING: AIMessage = {
  id: 'greeting_1',
  sender: 'ai',
  text: "Hi! I'm VStock AI.\nI can help you understand Indian stock market data, compare equities, and explain market trends.",
  timestamp: Date.now(),
};

const SUGGESTIONS = [
  'Compare TCS & Infosys',
  "Today's top gainers",
  'What is NIFTY 50?',
  'What is TCS price?',
  'How is Reliance performing today?',
  'What is P/E ratio?',
];

export const VStockAIScreen: React.FC = () => {
  const { headerPaddingTop, safeBottom } = useAppInsets();
  const {
    isDarkMode,
    isFyersConnected,
    fyersQuotes,
    marketStatus,
  } = useApp();
  const { navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const [messages, setMessages] = useState<AIMessage[]>([INITIAL_GREETING]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [containerHeight, setContainerHeight] = useState(0);
  const initialHeightRef = useRef(0);

  const flatListRef = useRef<FlatList>(null);

  // Smooth keyboard tracking for Android & iOS
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setIsKeyboardVisible(true);
      setKeyboardHeight(e.endCoordinates.height);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 50);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const onContainerLayout = (e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    if (initialHeightRef.current === 0 && height > 0) {
      initialHeightRef.current = height;
    }
    setContainerHeight(height);
  };

  // Determine if Android natively resized the window
  const didNativeResize =
    initialHeightRef.current > 0 &&
    containerHeight > 0 &&
    keyboardHeight > 0 &&
    initialHeightRef.current - containerHeight > keyboardHeight * 0.4;

  // On Android, physical/system 3-button navigation bar sits below the keyboard
  const androidNavBarClearance = Platform.OS === 'android'
    ? Math.max(safeBottom, Dimensions.get('screen').height - Dimensions.get('window').height, 48)
    : 0;

  const dynamicPaddingBottom = Platform.OS === 'android' && keyboardHeight > 0
    ? (didNativeResize ? 0 : keyboardHeight + androidNavBarClearance)
    : 0;

  // Restore recent chat history from storage on mount
  useEffect(() => {
    let isMounted = true;
    storage
      .getJSON<AIMessage[]>(STORAGE_KEYS.AI_CHAT_HISTORY, [INITIAL_GREETING])
      .then((saved) => {
        if (isMounted && Array.isArray(saved) && saved.length > 0) {
          setMessages(saved);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Save messages to storage whenever updated
  const saveMessages = useCallback(async (newMessages: AIMessage[]) => {
    setMessages(newMessages);
    // Keep the latest 40 messages to avoid large payloads
    const truncated = newMessages.slice(-40);
    await storage.setJSON(STORAGE_KEYS.AI_CHAT_HISTORY, truncated);
  }, []);

  const handleClearHistory = async () => {
    await saveMessages([INITIAL_GREETING]);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 120);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || isTyping) return;

    setInputText('');

    // Construct grounded market context from actual FYERS / app data
    const marketData = buildAIMarketContext({
      message: query,
      fyersQuotes,
      isFyersConnected,
      isMarketOpen: marketStatus.isOpen,
    });

    const userMessage: AIMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: Date.now(),
      marketData: marketData || undefined,
    };

    const updatedWithUser = [...messages, userMessage];
    setMessages(updatedWithUser);
    setIsTyping(true);
    scrollToBottom();

    // Call Cloudflare Worker (Gemini API key is kept secure on server)
    const result = await askVStockAI(query, marketData);

    const aiMessage: AIMessage = {
      id: `ai_${Date.now()}`,
      sender: 'ai',
      text: result.answer,
      timestamp: Date.now(),
      marketData: marketData || undefined,
      isError: !result.success,
    };

    const updatedWithAI = [...updatedWithUser, aiMessage];
    await saveMessages(updatedWithAI);
    setIsTyping(false);
    scrollToBottom();
  };

  // Render market data attachment card underneath messages
  const renderMarketDataCard = (marketData: AIMarketDataPayload) => {
    if (!marketData) return null;

    // Multi-stock comparison card
    if ('stocks' in marketData && Array.isArray(marketData.stocks)) {
      return (
        <View
          style={[
            styles.marketCard,
            {
              backgroundColor: isDarkMode ? '#1E293B' : '#F1F5F9',
              borderColor: isDarkMode ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <Text style={[styles.marketCardTitle, { color: theme.textMuted }]}>
            Referenced Market Data
          </Text>
          {marketData.stocks.map((stk) => {
            const isPos = (stk.changePercent || 0) >= 0;
            return (
              <TouchableOpacity
                key={stk.symbol}
                style={styles.comparisonItem}
                onPress={() => navigateToStock(stk.symbol)}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stockSymbolText, { color: theme.textPrimary }]}>
                    {stk.companyName || stk.symbol}
                  </Text>
                  <Text style={[styles.stockSubText, { color: theme.textMuted }]}>
                    {stk.symbol} • {stk.dataStatus}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.stockPriceText, { color: theme.textPrimary }]}>
                    {formatCurrency(stk.ltp, '₹')}
                  </Text>
                  <Text
                    style={[
                      styles.stockChangeText,
                      { color: isPos ? theme.positive : theme.negative },
                    ]}
                  >
                    {isPos ? '+' : ''}
                    {stk.changePercent.toFixed(2)}%
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }

    // Single stock card
    if ('symbol' in marketData) {
      const isPos = marketData.changePercent >= 0;
      return (
        <TouchableOpacity
          style={[
            styles.marketCard,
            {
              backgroundColor: isDarkMode ? '#1E293B' : '#F1F5F9',
              borderColor: isDarkMode ? '#334155' : '#E2E8F0',
            },
          ]}
          onPress={() => navigateToStock(marketData.symbol)}
          activeOpacity={0.7}
        >
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.stockSymbolText, { color: theme.textPrimary }]}>
                {marketData.companyName}
              </Text>
              <Text style={[styles.stockSubText, { color: theme.textMuted }]}>
                {marketData.symbol}
              </Text>
            </View>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor:
                    marketData.dataStatus === 'LIVE'
                      ? theme.positiveBg
                      : theme.surfaceHighlight,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  {
                    color:
                      marketData.dataStatus === 'LIVE'
                        ? theme.positive
                        : theme.textMuted,
                  },
                ]}
              >
                {marketData.dataStatus === 'LIVE' ? '● LIVE' : marketData.dataStatus}
              </Text>
            </View>
          </View>

          <View style={styles.priceRow}>
            <Text style={[styles.cardPriceText, { color: theme.textPrimary }]}>
              {formatCurrency(marketData.ltp, '₹')}
            </Text>
            <Text
              style={[
                styles.cardChangeText,
                { color: isPos ? theme.positive : theme.negative },
              ]}
            >
              {isPos ? '+' : ''}
              {marketData.change.toFixed(2)} ({isPos ? '+' : ''}
              {marketData.changePercent.toFixed(2)}%)
            </Text>
          </View>

          {marketData.open !== undefined && (
            <View style={styles.ohlcRow}>
              <Text style={[styles.ohlcText, { color: theme.textMuted }]}>
                O: {marketData.open} • H: {marketData.high} • L: {marketData.low}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      );
    }

    return null;
  };

  // Helper to render formatted Markdown text (bold, bullet points)
  const renderMessageText = (text: string, isUser: boolean) => {
    if (isUser) {
      return <Text style={styles.userMessageText}>{text}</Text>;
    }

    // Split text by lines to handle bullet points and standard lines
    const lines = text.split('\n');

    return (
      <View>
        {lines.map((line, idx) => {
          const isBullet = line.trim().startsWith('* ') || line.trim().startsWith('- ');
          const cleanLine = isBullet ? line.trim().substring(2) : line;

          // Simple bold parser for **bold text**
          const parts = cleanLine.split(/(\*\*.*?\*\*)/g);

          return (
            <View key={idx} style={isBullet ? styles.bulletRow : styles.textLine}>
              {isBullet && (
                <Text style={[styles.bulletDot, { color: theme.accent }]}>•</Text>
              )}
              <Text style={[styles.aiMessageText, { color: theme.textPrimary }]}>
                {parts.map((part, pIdx) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return (
                      <Text
                        key={pIdx}
                        style={[styles.boldText, { color: theme.textPrimary }]}
                      >
                        {part.slice(2, -2)}
                      </Text>
                    );
                  }
                  return part;
                })}
              </Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderMessageItem = ({ item }: { item: AIMessage }) => {
    const isUser = item.sender === 'user';

    return (
      <View
        style={[
          styles.messageRow,
          isUser ? styles.userRow : styles.aiRow,
        ]}
      >
        {!isUser && (
          <Image
            source={AI_AVATAR}
            style={styles.messageAvatar}
            resizeMode="cover"
          />
        )}

        <View
          style={[
            styles.bubble,
            isUser
              ? [styles.userBubble, { backgroundColor: theme.accent }]
              : [
                  styles.aiBubble,
                  {
                    backgroundColor: theme.surface,
                    borderColor: item.isError ? theme.negative : theme.border,
                  },
                ],
          ]}
        >
          {renderMessageText(item.text, isUser)}
          {!isUser && item.marketData && renderMarketDataCard(item.marketData)}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        { backgroundColor: theme.background },
        dynamicPaddingBottom > 0 && { paddingBottom: dynamicPaddingBottom },
      ]}
      onLayout={onContainerLayout}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: headerPaddingTop,
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={styles.headerTitleRow}>
          <Image
            source={AI_AVATAR}
            style={styles.headerAvatar}
            resizeMode="cover"
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
              VStock AI
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>
              Your Indian market assistant
            </Text>
          </View>

          {/* FYERS Live Connection Indicator */}
          <TouchableOpacity
            style={[
              styles.liveIndicator,
              {
                backgroundColor: isFyersConnected ? theme.positiveBg : theme.surfaceSubtle,
                borderColor: isFyersConnected ? theme.positiveBorder : theme.border,
              },
            ]}
            onPress={() => setIsAuthModalVisible(true)}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.liveDot,
                { backgroundColor: isFyersConnected ? theme.positive : theme.textMuted },
              ]}
            />
            <Text
              style={[
                styles.liveText,
                { color: isFyersConnected ? theme.positive : theme.textMuted },
              ]}
            >
              {isFyersConnected ? (marketStatus.isOpen ? 'LIVE DATA' : 'CLOSED') : 'DEMO DATA'}
            </Text>
          </TouchableOpacity>

          {/* Clear history button */}
          <TouchableOpacity
            style={[styles.clearBtn, { backgroundColor: theme.surfaceSubtle }]}
            onPress={handleClearHistory}
            activeOpacity={0.7}
            accessibilityLabel="Clear chat history"
          >
            <Text style={[styles.clearBtnText, { color: theme.textMuted }]}>Clear</Text>
          </TouchableOpacity>
        </View>

        {/* Disclaimer Banner */}
        <View style={[styles.disclaimerBar, { backgroundColor: theme.surfaceSubtle }]}>
          <Text style={[styles.disclaimerText, { color: theme.textMuted }]}>
            Market data is provided for informational purposes only and should not be considered financial advice.
          </Text>
        </View>
      </View>

      {/* Chat Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessageItem}
        contentContainerStyle={styles.messagesList}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={scrollToBottom}
        ListFooterComponent={
          isTyping ? (
            <View style={styles.typingContainer}>
              <Image
                source={AI_AVATAR}
                style={styles.messageAvatar}
                resizeMode="cover"
              />
              <View
                style={[
                  styles.typingBubble,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <ActivityIndicator size="small" color={theme.accent} />
                <Text style={[styles.typingText, { color: theme.textMuted }]}>
                  Analyzing market data...
                </Text>
              </View>
            </View>
          ) : undefined
        }
      />

      {/* Suggested Questions Chips (shown when keyboard is closed) */}
      {!isKeyboardVisible && (
        <View style={[styles.suggestionsWrapper, { borderTopColor: theme.border }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.suggestionsScroll}
          >
            {SUGGESTIONS.map((suggestion) => (
              <TouchableOpacity
                key={suggestion}
                style={[
                  styles.chip,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => handleSendMessage(suggestion)}
                activeOpacity={0.7}
                disabled={isTyping}
              >
                <Text style={[styles.chipText, { color: theme.accent }]}>
                  {suggestion}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Input Bar */}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
          },
        ]}
      >
        <TextInput
          style={[
            styles.textInput,
            {
              backgroundColor: theme.surfaceSubtle,
              color: theme.textPrimary,
              borderColor: theme.border,
            },
          ]}
          placeholder="Ask about any stock (e.g. TCS, NIFTY 50)..."
          placeholderTextColor={theme.textMuted}
          value={inputText}
          onChangeText={setInputText}
          multiline={false}
          numberOfLines={1}
          maxLength={350}
          editable={!isTyping}
          returnKeyType="send"
          onSubmitEditing={() => handleSendMessage()}
          blurOnSubmit={false}
          autoCapitalize="sentences"
          autoCorrect={false}
          cursorColor={theme.accent}
          selectionColor={theme.accent + '33'}
          onFocus={() => {
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }, 80);
          }}
        />

        <TouchableOpacity
          style={[
            styles.sendButton,
            {
              backgroundColor:
                inputText.trim().length > 0 && !isTyping
                  ? theme.accent
                  : theme.surfaceHighlight,
            },
          ]}
          onPress={() => handleSendMessage()}
          disabled={inputText.trim().length === 0 || isTyping}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          <Text
            style={[
              styles.sendButtonText,
              {
                color:
                  inputText.trim().length > 0 && !isTyping
                    ? '#FFFFFF'
                    : theme.textMuted,
              },
            ]}
          >
            ↑
          </Text>
        </TouchableOpacity>
      </View>

      {/* FYERS Auth Modal */}
      <FyersAuthModal
        visible={isAuthModalVisible}
        onClose={() => setIsAuthModalVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: spacing.sm,
    borderWidth: 1.5,
    borderColor: '#0EA5E9',
    backgroundColor: '#1E293B',
  },
  headerTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
  },
  headerSubtitle: {
    fontSize: typography.sizes.xs,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    marginRight: spacing.xs,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  liveText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.md,
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: typography.weights.medium,
  },
  disclaimerBar: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    marginTop: 4,
  },
  disclaimerText: {
    fontSize: 9.5,
    textAlign: 'center',
  },
  messagesList: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    alignItems: 'flex-start',
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  aiRow: {
    justifyContent: 'flex-start',
  },
  messageAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: spacing.xs,
    marginTop: 2,
    borderWidth: 1,
    borderColor: 'rgba(14, 165, 233, 0.4)',
    backgroundColor: '#1E293B',
  },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.lg,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  userMessageText: {
    color: '#FFFFFF',
    fontSize: typography.sizes.base,
    lineHeight: 22,
  },
  aiMessageText: {
    fontSize: typography.sizes.base,
    lineHeight: 22,
  },
  boldText: {
    fontWeight: typography.weights.bold,
  },
  textLine: {
    marginBottom: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  bulletDot: {
    marginRight: 6,
    fontSize: 14,
    lineHeight: 22,
  },
  marketCard: {
    marginTop: spacing.sm,
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  marketCardTitle: {
    fontSize: 10,
    fontWeight: typography.weights.semibold,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stockSymbolText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  stockSubText: {
    fontSize: 10,
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  statusPillText: {
    fontSize: 9,
    fontWeight: typography.weights.bold,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
    gap: 8,
  },
  cardPriceText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
  },
  cardChangeText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  ohlcRow: {
    marginTop: 4,
  },
  ohlcText: {
    fontSize: 9.5,
  },
  comparisonItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(150, 150, 150, 0.2)',
  },
  stockPriceText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  stockChangeText: {
    fontSize: 11,
    fontWeight: typography.weights.semibold,
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 8,
  },
  typingText: {
    fontSize: typography.sizes.xs,
  },
  suggestionsWrapper: {
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
  },
  suggestionsScroll: {
    paddingHorizontal: spacing.base,
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  textInput: {
    flex: 1,
    height: 44,
    borderRadius: radius.full,
    paddingHorizontal: spacing.base,
    paddingVertical: Platform.OS === 'android' ? 0 : spacing.xs,
    fontSize: 12,
    fontFamily: typography.fontFamily,
    borderWidth: 1,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonText: {
    fontSize: 22,
    fontWeight: typography.weights.bold,
    lineHeight: 24,
    textAlign: 'center',
  },
});
