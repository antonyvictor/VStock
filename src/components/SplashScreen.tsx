import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  Animated,
  Dimensions,
  StatusBar,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SPLASH_STAGES } from '../assets/splash/splashImages';

interface SplashScreenProps {
  onFinish: () => void;
}

// Stage durations in ms (total sequence ~4.6s)
const STAGE_DURATIONS = [600, 600, 650, 800, 800];
const FADE_DURATION = 350;

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const opacityAnims = useRef(
    SPLASH_STAGES.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))
  ).current;
  const finishedRef = useRef(false);
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('screen');

  const handleFinish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    console.log('[SplashScreen] Sequence complete, switching to main dashboard');
    onFinish();
  };

  useEffect(() => {
    console.log('[SplashScreen] Sequence started with 5 hardware-accelerated layers');
    let isCancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    let accumulatedTime = 0;

    // Schedule transitions across stages 1 through 4 (0 is visible immediately)
    for (let i = 1; i < SPLASH_STAGES.length; i++) {
      accumulatedTime += STAGE_DURATIONS[i - 1];
      const targetStage = i;

      const timer = setTimeout(() => {
        if (isCancelled || finishedRef.current) return;
        console.log(`[SplashScreen] Native crossfade to Stage ${targetStage + 1}`);
        Animated.timing(opacityAnims[targetStage], {
          toValue: 1,
          duration: FADE_DURATION,
          useNativeDriver: true,
        }).start();
      }, accumulatedTime);

      timers.push(timer);
    }

    // Schedule final exit after the last stage completes
    accumulatedTime += STAGE_DURATIONS[SPLASH_STAGES.length - 1];
    const exitTimer = setTimeout(() => {
      if (!isCancelled && !finishedRef.current) {
        handleFinish();
      }
    }, accumulatedTime);
    timers.push(exitTimer);

    return () => {
      isCancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <TouchableWithoutFeedback onPress={handleFinish}>
        <View style={styles.imageContainer}>
          {SPLASH_STAGES.map((dataUri, index) => (
            <Animated.Image
              key={index}
              source={{ uri: dataUri }}
              style={[
                styles.image,
                {
                  width: SCREEN_WIDTH,
                  height: SCREEN_HEIGHT,
                  opacity: opacityAnims[index],
                },
              ]}
              resizeMode="cover"
            />
          ))}
        </View>
      </TouchableWithoutFeedback>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F8F6',
    width: '100%',
    height: '100%',
  },
  imageContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
