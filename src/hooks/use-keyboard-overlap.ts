import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, type View } from 'react-native';

/**
 * How much of a view the keyboard is covering, so it can keep that much room free. Some phones shrink the whole
 * app for the keyboard and others draw it on top. Measuring what's really covered is right for both, where
 * assuming one of them leaves either a hidden button or a page with no room left.
 * Give `ref` and `onLayout` to a view whose own size doesn't depend on the answer.
 */
export function useKeyboardOverlap() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);

  function measure() {
    const top = keyboardTop.current;
    if (top === null) return setOverlap(0);
    // Not measureInWindow: on Android it leaves out the status bar, which the keyboard's position includes.
    ref.current?.measure((_x, _y, _width, height, _pageX, pageY) => setOverlap(Math.max(0, pageY + height - top)));
  }

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      measure();
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      measure();
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return { ref, onLayout: measure, overlap };
}
