import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Long enough to look sharp on a phone, short enough to upload quickly. */
const LONGEST_SIDE = 1600;

/** Opens the phone's photos. Returns null if they changed their mind. */
export async function pickPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
  return result.canceled ? null : result.assets[0].uri;
}

/** Opens the camera. Returns null if they changed their mind. */
export async function takePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error('Allow the camera in your phone settings, or choose a photo instead.');
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] });
  return result.canceled ? null : result.assets[0].uri;
}

/**
 * Makes a smaller JPEG. Drawing the picture again also leaves behind everything hidden in the
 * original file, such as where and when it was taken.
 */
export async function shrinkPhoto(uri: string, longestSide = LONGEST_SIDE): Promise<string> {
  // The limits apply while loading, so a huge photo never sits in memory at full size.
  const picture = await ImageManipulator.manipulate(uri, { maxWidth: longestSide, maxHeight: longestSide }).renderAsync();
  const saved = await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return saved.uri;
}
