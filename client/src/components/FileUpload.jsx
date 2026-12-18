import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { uploadFile } from '../api/media';
import { getErrorMessage } from '../api/axios';

const ACCEPT = {
  thumbnail: 'image/jpeg,image/png,image/webp',
  video: 'video/mp4,video/webm,video/quicktime',
  pdf: 'application/pdf',
};

// Upload button with a progress bar. Calls onUploaded({ url, key, durationSec }).
export default function FileUpload({ kind, label = 'Upload file', onUploaded, disabled }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);

  async function handleChange(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;

    setProgress(0);
    try {
      const result = await uploadFile(file, kind, setProgress);
      await onUploaded(result);
      toast.success('Upload complete');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Upload failed'));
    } finally {
      setProgress(null);
    }
  }

  const uploading = progress !== null;

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT[kind]}
        className="hidden"
        onChange={handleChange}
      />
      <button
        type="button"
        className="btn-secondary"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? `Uploading ${progress}%` : label}
      </button>
      {uploading && (
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
