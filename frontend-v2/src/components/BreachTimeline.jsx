import React from 'react';

export default function BreachTimeline({ events = [] }) {
  if (!events || events.length === 0) {
    return (
      <div className="empty surface">
        <h3>No chronological breach timeline detected</h3>
        <p>The matched records do not include dates, so they cannot be placed on a timeline.</p>
      </div>
    );
  }

  return (
    <section>
      <div className="t-meta">
        <span>Chronological exposure timeline</span>
        <span>{events.length} Historical Incident{events.length > 1 ? 's' : ''}</span>
      </div>
      <div className="timeline">
        {events.map((evt, idx) => {
          const sev = String(evt.severity || '').toLowerCase();
          return (
            <article className="t-item surface" key={idx}>
              <div className="t-top">
                <b>{evt.source}</b>
                <span className="t-year">{evt.year}</span>
              </div>
              <div className="tags" style={{ marginBottom: 6 }}>
                <span className="tag">{evt.category || 'Data breach'}</span>
                {sev && <span className={`sev ${sev}`}>{sev}</span>}
              </div>
              <p>{evt.description}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
