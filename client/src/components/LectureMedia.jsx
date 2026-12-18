// Renders a lecture: a <video> player for videos, an embedded viewer for PDFs.
export default function LectureMedia({ lecture, onEnded }) {
  if (!lecture?.mediaUrl) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-lg bg-gray-900 text-gray-400">
        This lecture has no media yet.
      </div>
    );
  }

  if (lecture.type === 'PDF') {
    return (
      <div className="space-y-2">
        <iframe
          src={lecture.mediaUrl}
          title={lecture.title}
          className="h-[70vh] w-full rounded-lg border border-gray-200 bg-white"
        />
        <a
          href={lecture.mediaUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-indigo-600 hover:underline"
        >
          Open PDF in a new tab ↗
        </a>
      </div>
    );
  }

  return (
    <video
      key={lecture.id}
      src={lecture.mediaUrl}
      controls
      controlsList="nodownload"
      onEnded={onEnded}
      className="aspect-video w-full rounded-lg bg-black"
    />
  );
}
