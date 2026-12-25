// hooks/useKeyboardHeight.ts
// Current on-screen keyboard height in pixels (0 when hidden).
//
// On Android (edge-to-edge, Expo SDK 54) the window no longer shrinks for the
// keyboard, so screens add this height as bottom space in their ScrollView.
// iOS has "will" events, so the space appears together with the keyboard;
// Android only has "did" events.
// Used by the post detail screen and the preferences screen.

import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hideSub = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  return height;
}
