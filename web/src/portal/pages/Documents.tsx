import { useEffect, useMemo, useState } from 'react';
import { api, mediaUrl, type GvDocument } from '../api';
import { byDate, dateNote } from '../documentDates';
import PageHeader from '../PageHeader';
import { BigRow, MainCard, type RowTone } from '../facade/ui';
import { IconDocument, IconMail, IconSparkle, IconPieChart } from '../../components/Icons';
import { categoryRank } from '../../data/documentCategories';

const CATEGORY: Record<string, { icon: typeof IconDocument; tone: RowTone }> = {
  'Quarterly letters': { icon: IconMail, tone: 'gold' },
  Updates: { icon: IconSparkle, tone: 'sky' },
  Budget: { icon: IconPieChart, tone: 'green' },
};
const OTHER = { icon: IconDocument, tone: 'stone' as RowTone };

/**
 * Letters and budget: what building management has published, under plain headings (the
 * quarterly letters, then updates, then the budget), newest first; each a row with the date
 * written on it, that opens the file. The latest quarterly letter is also given at the top.
 */
export default function Documents() {
  const [documents, setDocuments] = useState<GvDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ documents: GvDocument[] }>('/resident/documents')
      .then((res) => setDocuments(res.documents))
      .catch((err) => setError(err.message));
  }, []);

  // the quarterly letters, then the updates, then anything filed under an older category; newest first
  const grouped = useMemo(() => {
    const map = new Map<string, GvDocument[]>();
    for (const document of documents ?? []) {
      const list = map.get(document.category) ?? [];
      list.push(document);
      map.set(document.category, list);
    }
    for (const list of map.values()) list.sort(byDate);
    return Array.from(map.entries()).sort(([a], [b]) => categoryRank(a) - categoryRank(b));
  }, [documents]);

  const latestLetter = grouped.find(([category]) => category === 'Quarterly letters')?.[1].find((d) => d.fileUrl) ?? null;

  return (
    <div className="rs-page">
      <PageHeader title="Letters and budget" lede="What building management has published, to open or keep." />

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      {!documents && !error && <p className="fc-note">Reading the documents…</p>}

      {documents && documents.length === 0 && (
        <section className="fc-empty">
          <h2>No documents published yet</h2>
          <p>Building management publishes the quarterly letters, updates and budget here. You will be able to open each one.</p>
        </section>
      )}

      <div className="fc-split">
        {latestLetter && (
          <MainCard
            label="Latest quarterly letter"
            figure={<span className="fc-maincard-words">{latestLetter.title}</span>}
            note={`${dateNote(latestLetter)}.`}
            action={{ href: mediaUrl(latestLetter.fileUrl), label: 'Open the letter' }}
          />
        )}

        <div className="fc-split-main">
          {grouped.map(([category, docs]) => {
            const look = CATEGORY[category] ?? OTHER;
            return (
              <section key={category} aria-label={category}>
                <h2 className="fc-h2">{category}</h2>
                <div className="fc-rows">
                  {docs.map((document) =>
                    document.fileUrl ? (
                      <BigRow
                        key={document.id}
                        href={mediaUrl(document.fileUrl)}
                        external
                        icon={look.icon}
                        tone={look.tone}
                        title={document.title}
                        date={document.datedOn ? dateNote(document) : undefined}
                        note={document.datedOn ? undefined : dateNote(document)}
                        go="Open"
                      />
                    ) : (
                      <div key={document.id} className="fc-row is-waiting">
                        <span className="fc-row-icon is-stone" aria-hidden="true">
                          <look.icon size={26} />
                        </span>
                        <span className="fc-row-text">
                          <span className="fc-row-title">{document.title}</span>
                          <span className="fc-row-note">{dateNote(document)}. The file is not available yet.</span>
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
