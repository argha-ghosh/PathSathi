// hooks/useDocumentPicker.ts
// Picks one file for a verification document: camera photo, gallery photo
// or PDF. Checks the type and the 5 MB limit before anything is uploaded.
//
// - Camera permission is asked only when "Take Photo" is tapped.
// - If it is refused, cameraDenied becomes true and the screen shows the
//   "Camera access is off…" panel. Nothing crashes.
// - Cancelling the camera or a picker is not an error: nothing changes.
// - Photos are compressed with quality 0.7.

import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import type { PickedFile } from '../types/tutor';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // must match the server
const PHOTO_QUALITY = 0.7;

type AllowedMime = PickedFile['mimeType'];

// Work out the type from the picker's mimeType, or else the file extension.
function resolveMime(mimeType: string | null | undefined, nameOrUri: string): AllowedMime | null {
  const mime = (mimeType ?? '').toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'image/jpeg';
  if (mime === 'image/png')                          return 'image/png';
  if (mime === 'application/pdf')                    return 'application/pdf';

  const ext = nameOrUri.split('?')[0].split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png')                   return 'image/png';
  if (ext === 'pdf')                   return 'application/pdf';
  return null;
}

/** Returns an error message, or null if the file may be uploaded. */
export function validatePickedFile(file: PickedFile): string | null {
  if (file.size !== null && file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `This file is ${mb} MB. The limit is 5 MB.`;
  }
  return null;
}

function fromImageAsset(asset: ImagePicker.ImagePickerAsset): PickedFile | string {
  const mimeType = resolveMime(asset.mimeType, asset.fileName ?? asset.uri);
  if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') {
    return 'Please choose a JPG or PNG photo.';
  }
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  return {
    uri: asset.uri,
    name: asset.fileName ?? `photo-${Date.now()}.${ext}`,
    mimeType,
    size: asset.fileSize ?? null,
    kind: 'image',
  };
}

export function useDocumentPicker() {
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [cameraDenied, setCameraDenied] = useState(false);

  // Validate, then keep the file (or show why it can't be used).
  const accept = useCallback((result: PickedFile | string) => {
    if (typeof result === 'string') {
      setPickError(result);
      return;
    }
    const error = validatePickedFile(result);
    if (error) {
      setPickError(error);
      return;
    }
    setPickError(null);
    setPicked(result);
  }, []);

  const takePhoto = useCallback(async () => {
    try {
      // Asked here, only when the tutor taps Take Photo.
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setCameraDenied(true);
        return;
      }
      setCameraDenied(false);

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: PHOTO_QUALITY,
      });
      if (result.canceled) return; // not an error
      accept(fromImageAsset(result.assets[0]));
    } catch {
      setPickError('Could not open the camera. Try choosing from your gallery instead.');
    }
  }, [accept]);

  const chooseFromGallery = useCallback(async () => {
    try {
      // The system photo picker needs no permission prompt.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: PHOTO_QUALITY,
      });
      if (result.canceled) return;
      setCameraDenied(false);
      accept(fromImageAsset(result.assets[0]));
    } catch {
      setPickError('Could not open your gallery. Please try again.');
    }
  }, [accept]);

  const choosePdf = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true, // so the upload can read the file
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (resolveMime(asset.mimeType, asset.name) !== 'application/pdf') {
        setPickError('Please choose a PDF file.');
        return;
      }
      accept({
        uri: asset.uri,
        name: asset.name,
        mimeType: 'application/pdf',
        size: asset.size ?? null,
        kind: 'pdf',
      });
    } catch {
      setPickError('Could not open the file picker. Please try again.');
    }
  }, [accept]);

  const clear = useCallback(() => {
    setPicked(null);
    setPickError(null);
  }, []);

  return {
    picked,
    pickError,
    cameraDenied,
    dismissCameraDenied: () => setCameraDenied(false),
    takePhoto,
    chooseFromGallery,
    choosePdf,
    clear,
  };
}
