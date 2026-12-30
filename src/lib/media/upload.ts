import {
  measureAudioDurationMs,
  stripImageExifAndMeasure,
  type MediaBucket,
  validateMediaForBucket,
} from './validate';

export interface UploadedMediaResult {
  bucket: MediaBucket;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  file_name: string;
  kind: 'image' | 'audio';
}

interface UploadOptions {
  file: File;
  bucket: MediaBucket;
  conversationId?: string;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}

function putFileWithProgress(
  signedUrl: string,
  blob: Blob,
  mimeType: string,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.setRequestHeader('x-upsert', 'false');

    if (signal) {
      if (signal.aborted) {
        reject(new Error('Upload cancelled'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading file.'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(blob);
  });
}

export async function uploadPrivateMedia({
  file,
  bucket,
  conversationId,
  onProgress,
  signal,
}: UploadOptions): Promise<UploadedMediaResult> {
  const preCheck = validateMediaForBucket(bucket, file.type, file.size);
  if (!preCheck.ok || !preCheck.kind) {
    throw new Error(preCheck.error || 'Unsupported file.');
  }

  let uploadBlob: Blob = file;
  let mimeType = file.type.toLowerCase();
  let width: number | null = null;
  let height: number | null = null;
  let durationMs: number | null = null;

  onProgress?.(5);

  if (preCheck.kind === 'image') {
    const processed = await stripImageExifAndMeasure(
      file,
      bucket === 'avatars' ? 768 : 2048
    );
    uploadBlob = processed.blob;
    mimeType = processed.mimeType;
    width = processed.width || null;
    height = processed.height || null;
  } else {
    durationMs = await measureAudioDurationMs(file);
  }

  const sizeBytes = uploadBlob.size;
  const postCheck = validateMediaForBucket(bucket, mimeType, sizeBytes);
  if (!postCheck.ok) {
    throw new Error(postCheck.error || 'File failed validation after processing.');
  }

  const res = await fetch('/api/media/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      bucket,
      conversation_id: conversationId,
      mime_type: mimeType,
      size_bytes: sizeBytes,
      file_name: file.name,
    }),
  });

  const data = (await res.json()) as {
    error?: string;
    signed_url?: string;
    storage_path?: string;
    file_name?: string;
    kind?: 'image' | 'audio';
  };

  if (!res.ok || !data.signed_url || !data.storage_path) {
    throw new Error(data.error || 'Could not authorize upload.');
  }

  onProgress?.(15);

  await putFileWithProgress(
    data.signed_url,
    uploadBlob,
    mimeType,
    (pct) => onProgress?.(Math.max(15, pct)),
    signal
  );

  return {
    bucket,
    storage_path: data.storage_path,
    mime_type: mimeType,
    size_bytes: sizeBytes,
    width,
    height,
    duration_ms: durationMs,
    file_name: data.file_name || file.name,
    kind: data.kind || preCheck.kind,
  };
}
