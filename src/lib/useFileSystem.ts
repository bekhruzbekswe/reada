/**
 * Drop-in replacement for `@epubjs-react-native/expo-file-system`'s `useFileSystem`.
 *
 * Why we ship our own: the published adapter (v1.1.4) reads `readAsStringAsync`,
 * `documentDirectory`, `createDownloadResumable`, etc. from the DEFAULT
 * `expo-file-system` export. Expo SDK 54+ removed those from the default export
 * (they now throw at runtime). The legacy API is still shipped at
 * `expo-file-system/legacy`, so we back the exact same interface with it.
 *
 * Pass this hook to <Reader fileSystem={useFileSystem} />.
 */
import { useCallback, useState } from 'react';
import * as FS from 'expo-file-system/legacy';

export function useFileSystem() {
  const [file, setFile] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [size, setSize] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const downloadFile = useCallback(async (fromUrl: string, toFile: string) => {
    try {
      setDownloading(true);
      const dest = `${FS.documentDirectory}${toFile}`;
      const task = FS.createDownloadResumable(fromUrl, dest, { cache: true }, (p) => {
        setProgress(Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100));
      });
      const result = await task.downloadAsync();
      if (!result) throw new Error('Download failed');
      const len = result.headers['Content-Length'];
      if (len) setSize(Number(len));
      setSuccess(true);
      setError(null);
      setFile(result.uri);
      return { uri: result.uri, mimeType: result.mimeType ?? null };
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error downloading file');
      return { uri: null, mimeType: null };
    } finally {
      setDownloading(false);
    }
  }, []);

  const getFileInfo = useCallback(async (fileUri: string) => {
    const info = await FS.getInfoAsync(fileUri);
    return {
      uri: info.uri,
      exists: info.exists,
      isDirectory: info.exists ? info.isDirectory : false,
      size: info.exists ? info.size : 0,
    };
  }, []);

  const readAsStringAsync = useCallback(
    (fileUri: string, options?: { encoding?: 'utf8' | 'base64' }) =>
      FS.readAsStringAsync(fileUri, options as FS.ReadingOptions),
    []
  );
  const writeAsStringAsync = useCallback(
    (fileUri: string, contents: string, options?: { encoding?: 'utf8' | 'base64' }) =>
      FS.writeAsStringAsync(fileUri, contents, options as FS.WritingOptions),
    []
  );
  const deleteAsync = useCallback((fileUri: string) => FS.deleteAsync(fileUri), []);

  return {
    file,
    progress,
    downloading,
    size,
    error,
    success,
    documentDirectory: FS.documentDirectory,
    cacheDirectory: FS.cacheDirectory,
    bundleDirectory: FS.bundleDirectory ?? undefined,
    readAsStringAsync,
    writeAsStringAsync,
    deleteAsync,
    downloadFile,
    getFileInfo,
  };
}
