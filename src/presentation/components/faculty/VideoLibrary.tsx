import { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';

import type { FacultyMedia } from '@domain/entities/Faculty';
import { formatDuration, videoEmbedUrl } from '@application/utils/media';
import { Modal } from '@presentation/components/UI';

export interface VideoLibraryProps {
  readonly items: readonly FacultyMedia[];
}

function youtubeThumb(embed: string | null): string | null {
  const id = embed ? /youtube-nocookie\.com\/embed\/([\w-]{11})/.exec(embed)?.[1] : null;
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** A teacher's videos as a grid; each opens in a player dialog (or its own site when not embeddable). */
export function VideoLibrary({ items }: VideoLibraryProps) {
  const [open, setOpen] = useState<FacultyMedia | null>(null);
  const embed = open?.source === 'link' ? videoEmbedUrl(open.mediaUrl) : null;

  return (
    <>
      <div className="fac-videos">
        {items.map((item) => {
          const itemEmbed = item.source === 'link' ? videoEmbedUrl(item.mediaUrl) : null;
          const external = item.source === 'link' && !itemEmbed;
          const thumb = youtubeThumb(itemEmbed);
          const body = (
            <>
              <div className="fac-video-thumb">
                {thumb && <img src={thumb} alt="" loading="lazy" />}
                <span className="fac-video-icon">
                  {external ? <ExternalLink className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </span>
              </div>
              <div className="fac-video-body">
                <p className="font-semibold leading-relaxed text-[#332D24]">{item.title}</p>
                <p className="mt-1 text-[12px] text-[#8A7F6C]">
                  {[item.collection, formatDuration(item.durationSeconds)].filter(Boolean).join(' — ')}
                </p>
              </div>
            </>
          );
          return external ? (
            <a key={item.id} href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="fac-video">
              {body}
            </a>
          ) : (
            <button key={item.id} type="button" className="fac-video" onClick={() => setOpen(item)}>
              {body}
            </button>
          );
        })}
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''} subtitle={open?.description || undefined} wide>
        {open && (
          <div className="overflow-hidden rounded-xl bg-black">
            {open.source === 'upload' ? (
              <video src={open.mediaUrl} controls autoPlay playsInline preload="metadata" className="aspect-video w-full" />
            ) : embed ? (
              <iframe
                src={embed}
                title={open.title}
                className="aspect-video w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : null}
          </div>
        )}
      </Modal>
    </>
  );
}
