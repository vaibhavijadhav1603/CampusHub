import axios from 'axios';
import api from './axios';

// 1) Ask our server for a signature  2) upload the file straight to Cloudinary.
// The file never passes through our server, and the API secret never reaches the browser.
export async function uploadToCloudinary(file, kind, onProgress) {
  const { data } = await api.post('/media/signature', { kind });
  const sig = data.data;

  const ext = file.name.split('.').pop().toLowerCase();
  if (!sig.acceptedFormats.includes(ext)) {
    throw new Error(`Only ${sig.acceptedFormats.join(', ')} files are allowed`);
  }
  if (file.size > sig.maxBytes) {
    throw new Error(`File is too large (max ${Math.round(sig.maxBytes / 1024 / 1024)} MB)`);
  }

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', sig.timestamp);
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  if (sig.allowedFormats) form.append('allowed_formats', sig.allowedFormats);

  // Plain axios (not our api instance): no auth header or cookies go to Cloudinary.
  const res = await axios.post(sig.uploadUrl, form, {
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  });

  return {
    url: res.data.secure_url,
    publicId: res.data.public_id,
    durationSec: Math.round(res.data.duration || 0),
  };
}
