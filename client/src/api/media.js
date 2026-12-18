import axios from 'axios';
import api from './axios';

// Reads a video's length in the browser (from its metadata) before uploading.
function readVideoDuration(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(video.duration) ? Math.round(video.duration) : 0);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    video.src = url;
  });
}

// 1) Ask our API for a presigned upload  2) send the file straight to storage (MinIO).
// The file never passes through our API, and the storage secret never reaches the browser.
export async function uploadFile(file, kind, onProgress) {
  const { data } = await api.post('/media/upload-url', {
    kind,
    fileName: file.name,
    contentType: file.type,
    size: file.size,
  });
  const upload = data.data;
  const durationSec = kind === 'video' ? await readVideoDuration(file) : 0;

  // The signed fields must come first and the file last; storage checks them against the policy.
  const form = new FormData();
  Object.entries(upload.fields).forEach(([key, value]) => form.append(key, value));
  form.append('file', file);

  // Plain axios (not our api instance): no auth header or cookies go to storage.
  await axios.post(upload.uploadUrl, form, {
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });

  return { url: upload.fileUrl, key: upload.key, durationSec };
}
