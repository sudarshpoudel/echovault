/**
 * Memory Timeline — chronological view of all memories in a vault.
 * Groups memories by decade, shows location and person filters.
 */

import { Mic, Image as ImageIcon, Clock, MapPin } from 'lucide-react';
import Link from 'next/link';

const timelineData = [
  {
    decade: '1980s',
    memories: [
      { id: '10', year: 1985, title: "Grandpa's arrival in Kathmandu from village", person: 'Grandpa', location: 'Kathmandu, Nepal', type: 'audio', duration: '8m 45s', hasPhoto: true },
      { id: '11', year: 1987, title: "Dad's first day of university", person: 'Dad', location: 'Kathmandu, Nepal', type: 'audio', duration: '4m 32s', hasPhoto: false },
      { id: '12', year: 1989, title: "Mom and Dad's wedding day", person: 'Mom & Dad', location: 'Bhaktapur, Nepal', type: 'photo', hasPhoto: true },
    ],
  },
  {
    decade: '1990s',
    memories: [
      { id: '20', year: 1990, title: "Mom's story about the people's movement", person: 'Mom', location: 'Kathmandu, Nepal', type: 'audio', duration: '12m 18s', hasPhoto: false },
      { id: '21', year: 1995, title: 'Our first family photo after Darsan was born', person: 'Family', location: 'Kathmandu, Nepal', type: 'photo', hasPhoto: true },
    ],
  },
  {
    decade: '2000s',
    memories: [
      { id: '30', year: 2003, title: 'Family trip to Pokhara — the lake, the mountains', person: 'Family', location: 'Pokhara, Nepal', type: 'photo', hasPhoto: true },
      { id: '31', year: 2008, title: "Dad's story about leaving Nepal for work", person: 'Dad', location: 'Kathmandu, Nepal', type: 'audio', duration: '22m 10s', hasPhoto: false },
    ],
  },
];

export default function TimelinePage() {
  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--foreground)' }}>
          Family Timeline
        </h1>
        <p style={{ color: 'var(--text-muted)' }}>
          The full story of your family, from the beginning.
        </p>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-10 flex-wrap">
        {['All', 'Mom', 'Dad', 'Family', 'Grandpa'].map((filter) => (
          <button
            key={filter}
            className="px-4 py-1.5 rounded-full text-xs border transition-all"
            style={{ borderColor: 'var(--border-warm)', color: filter === 'All' ? 'var(--accent-gold)' : 'var(--text-muted)', background: filter === 'All' ? 'rgba(201,168,76,0.1)' : 'transparent' }}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-[27px] top-4 bottom-4 w-0.5 timeline-line" />

        <div className="flex flex-col gap-12">
          {timelineData.map(({ decade, memories }) => (
            <div key={decade}>
              {/* Decade header */}
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-full flex items-center justify-center text-sm font-bold z-10 border-2 flex-shrink-0" style={{ background: 'var(--background)', borderColor: 'var(--accent-gold)', color: 'var(--accent-gold)' }}>
                  {decade.slice(0, 4)}
                </div>
                <h2 className="text-xl font-semibold" style={{ color: 'var(--foreground)' }}>{decade}</h2>
              </div>

              {/* Memories in decade */}
              <div className="ml-20 flex flex-col gap-4">
                {memories.map((memory) => (
                  <Link
                    key={memory.id}
                    href={`/vault/memory/${memory.id}`}
                    className="memory-glow p-5 rounded-2xl border flex items-start gap-4 transition-all"
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium mb-1.5" style={{ color: 'var(--foreground)' }}>
                        {memory.title}
                      </p>
                      <div className="flex flex-wrap gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span className="flex items-center gap-1">
                          <Clock size={11} /> {memory.year}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin size={11} /> {memory.location}
                        </span>
                        <span>{memory.person}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {memory.type === 'audio' && (
                        <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(201,168,76,0.1)', color: 'var(--accent-gold)' }}>
                          <Mic size={10} /> {memory.duration}
                        </span>
                      )}
                      {memory.hasPhoto && (
                        <ImageIcon size={14} style={{ color: 'var(--text-muted)' }} />
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
