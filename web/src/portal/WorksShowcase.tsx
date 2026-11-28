import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WORKS, workImage, type Work, type WorkPhoto } from '../data/works';
import { IconChevronLeft, IconChevronRight, IconClose } from '../components/Icons';

/** a photo with the word shown on it ("Before", "After", "Photo 2") and what it shows */
type Shot = { photo: WorkPhoto; tag: string; kind: 'before' | 'after' | 'more'; caption: string };

/** every photo of a work in viewing order, each with what it shows */
function shotsOf(work: Work): Shot[] {
  const where = (label?: string) => (label ? `${work.title}, ${label}` : work.title);
  return [
    ...work.pairs.flatMap((pair): Shot[] => [
      { photo: pair.before, tag: 'Before', kind: 'before', caption: `Before: ${where(pair.label)}` },
      { photo: pair.after, tag: 'After', kind: 'after', caption: `After: ${where(pair.label)}` },
    ]),
    ...work.more.map((photo, index): Shot => ({ photo, tag: `Photo ${index + 1}`, kind: 'more', caption: work.title })),
  ];
}

/** a photo in a card, with its word on it: pressing it opens the viewer at that photo */
function Thumb({ shot, onOpen }: { shot: Shot; onOpen: () => void }) {
  return (
    <button type="button" className="fc-shot" onClick={onOpen} aria-label={`See larger. ${shot.caption}`}>
      <img src={workImage(shot.photo, 640)} alt="" width={shot.photo.w} height={shot.photo.h} loading="lazy" decoding="async" />
      <span className={`fc-shot-tag is-${shot.kind}`}>{shot.tag}</span>
    </button>
  );
}

/** the enlarged photo, with worded buttons to close it and to go to the work's other photos */
function Viewer({ shots, index, onIndex, onClose }: { shots: Shot[]; index: number; onIndex: (next: number) => void; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const step = useCallback((by: number) => onIndex((index + by + shots.length) % shots.length), [index, onIndex, shots.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  // while open: the page behind does not scroll, and the keyboard starts on Close; afterwards it returns to the photo pressed
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  const shot = shots[index];
  // on the page itself, above the bars and everything else
  return createPortal(
    <div className="fc fc-viewer" role="dialog" aria-modal="true" aria-label={shot.caption} onClick={onClose}>
      <div className="fc-viewer-top" onClick={(event) => event.stopPropagation()}>
        <p>
          Photo {index + 1} of {shots.length}
        </p>
        <button ref={closeButton} type="button" className="fc-viewer-btn" onClick={onClose}>
          <IconClose size={20} />
          Close
        </button>
      </div>
      <figure onClick={(event) => event.stopPropagation()}>
        <img src={workImage(shot.photo, 1600)} alt={shot.caption} width={shot.photo.w} height={shot.photo.h} />
        <figcaption>{shot.caption}</figcaption>
      </figure>
      {shots.length > 1 && (
        <div className="fc-viewer-steps" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="fc-viewer-btn" onClick={() => step(-1)}>
            <IconChevronLeft size={20} />
            Previous
          </button>
          <button type="button" className="fc-viewer-btn" onClick={() => step(1)}>
            Next
            <IconChevronRight size={20} />
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}

/**
 * Works done on the building, before and after: one card per work, its photographs large, each
 * marked "Before" or "After" in words (side by side where there is room, one above the other on
 * a phone), with any further photos below. Any photo opens larger.
 */
export default function WorksShowcase() {
  const [open, setOpen] = useState<{ work: Work; index: number } | null>(null);

  return (
    <section aria-labelledby="works-title">
      <h2 id="works-title" className="fc-h2">
        Done in 2026
      </h2>
      <p className="fc-note">Photographed by building management. Press a photo to see it larger.</p>

      <div className="fc-work-list">
        {WORKS.map((work) => {
          const shots = shotsOf(work);
          const openAt = (index: number) => () => setOpen({ work, index });
          return (
            <article key={work.id} className="fc-work">
              <header>
                <h3>{work.title}</h3>
                <p className="fc-work-place">{work.place}</p>
                <p className="fc-work-summary">{work.summary}</p>
              </header>

              {work.pairs.map((pair, pairIndex) => (
                <figure key={pair.before.slug} className="fc-pair">
                  <div className="fc-pair-photos">
                    <Thumb shot={shots[pairIndex * 2]} onOpen={openAt(pairIndex * 2)} />
                    <Thumb shot={shots[pairIndex * 2 + 1]} onOpen={openAt(pairIndex * 2 + 1)} />
                  </div>
                  {pair.label && <figcaption>{pair.label}</figcaption>}
                </figure>
              ))}

              {work.more.length > 0 && (
                <div className="fc-more-photos">
                  {work.more.map((photo, moreIndex) => {
                    const index = work.pairs.length * 2 + moreIndex;
                    return <Thumb key={photo.slug} shot={shots[index]} onOpen={openAt(index)} />;
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {open && (
        <Viewer
          shots={shotsOf(open.work)}
          index={open.index}
          onIndex={(index) => setOpen({ work: open.work, index })}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
