import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as SplashScreen from 'expo-splash-screen';

const SPLASH_VIDEO = require('./assets/splash.mp4');
const SPLASH_BG = '#CFD5DC';

export default function VideoSplashOverlay({ onFinish }) {
  const opacityAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const finishedRef = useRef(false);

  const finishSplash = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 420,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(scaleAnim, {
        toValue: 1.05,
        duration: 420,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true
      })
    ]).start(() => {
      if (onFinish) onFinish();
    });
  };

  const player = useVideoPlayer(SPLASH_VIDEO, (p) => {
    p.loop = false;
    p.muted = true; // Kullanıcının çalan müziğini kesmez
    p.play();
  });

  useEffect(() => {
    // Video oynatıcı hazır olunca native splash'ı gizle
    const hideTimer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 80);

    // Video bitince yumuşakça uygulamaya geç
    const endSub = player.addListener('playToEnd', () => {
      finishSplash();
    });

    // Oynatma hatası olursa kullanıcıyı bekletmeden geç
    const statusSub = player.addListener('statusChange', (event) => {
      if (event && event.status === 'error') {
        finishSplash();
      }
    });

    // Güvenlik kilidi: Herhangi bir gecikmede en fazla 4.5 sn sonra geç
    const safetyTimer = setTimeout(() => {
      finishSplash();
    }, 4500);

    return () => {
      clearTimeout(hideTimer);
      clearTimeout(safetyTimer);
      endSub.remove();
      statusSub.remove();
    };
  }, [player]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFillObject,
        {
          backgroundColor: SPLASH_BG,
          zIndex: 9999,
          opacity: opacityAnim,
          transform: [{ scale: scaleAnim }]
        }
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={SPLASH_BG} />
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />
    </Animated.View>
  );
}
