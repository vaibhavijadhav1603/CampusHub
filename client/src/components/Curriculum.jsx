import { useState } from 'react';
import { formatDuration } from '../utils/format';

// Accordion list of sections -> lectures, used on the course detail page.
export default function Curriculum({ sections, onPreview }) {
  const [open, setOpen] = useState(() => new Set(sections.slice(0, 1).map((s) => s.id)));

  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="card divide-y divide-gray-200 overflow-hidden">
      {sections.map((section) => (
        <div key={section.id}>
          <button
            onClick={() => toggle(section.id)}
            className="flex w-full items-center justify-between bg-gray-50 px-4 py-3 text-left font-medium text-gray-900 hover:bg-gray-100"
          >
            <span>
              <span className="mr-2 text-gray-400">{open.has(section.id) ? '▾' : '▸'}</span>
              {section.title}
            </span>
            <span className="text-sm font-normal text-gray-500">
              {section.lectures.length} lectures
            </span>
          </button>
          {open.has(section.id) && (
            <ul>
              {section.lectures.map((lecture) => (
                <li
                  key={lecture.id}
                  className="flex items-center justify-between gap-3 px-6 py-2.5 text-sm"
                >
                  <span className="flex items-center gap-2 text-gray-700">
                    <span>{lecture.type === 'PDF' ? '📄' : '▶️'}</span>
                    {lecture.title}
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-gray-500">
                    {lecture.isPreview && lecture.mediaUrl && onPreview && (
                      <button
                        onClick={() => onPreview(lecture)}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        Preview
                      </button>
                    )}
                    {!lecture.mediaUrl && <span title="Enroll to unlock">🔒</span>}
                    {lecture.type === 'VIDEO' &&
                      lecture.durationSec > 0 &&
                      formatDuration(lecture.durationSec)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
