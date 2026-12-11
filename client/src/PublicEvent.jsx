import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from './api.js';

const INPUT = { text: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' };

// Draws one input from a saved field definition
function Field({ field }) {
  const { key, label, type, required, options } = field;
  if (type === 'radio' || type === 'checkbox')
    return <fieldset><legend>{label}</legend>
      {options.map((o) => <div key={o}>
        <input type={type} name={key} value={o} id={key + o} required={required && type === 'radio'} style={{ width: 'auto' }} />{' '}
        <span>{o}</span></div>)}
    </fieldset>;
  return <label>{label}{required ? ' *' : ''}
    {type === 'textarea' ? <textarea name={key} required={required} />
      : type === 'dropdown' ? <select name={key} required={required}>
          <option value="">Choose one</option>{options.map((o) => <option key={o}>{o}</option>)}</select>
      : <input name={key} type={INPUT[type]} required={required} />}
  </label>;
}

export default function PublicEvent() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [regId, setRegId] = useState('');

  const load = () => api(`/public/events/${slug}`).then(setEvent);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [slug]);

  if (!event) return <main><p className={error ? 'error' : ''}>{error || 'Loading event…'}</p></main>;

  const eventLeft = Math.max(0, event.maxRegistrations - event.registeredCount);
  const left = (t) => Math.min(eventLeft, Math.max(0, t.capacity - t.registered));
  const now = new Date();
  const closed =
    event.status === 'closed' ? 'Registrations are closed.'
    : event.registrationStart && now < new Date(event.registrationStart) ? 'Registration has not started yet.'
    : event.registrationEnd && now > new Date(event.registrationEnd) ? 'Registration has ended.'
    : !event.ticketCategories.some(left) ? 'All seats are taken.' : '';

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const data = new FormData(e.target);
    const answers = Object.fromEntries(event.formFields.map((f) =>
      [f.key, f.type === 'checkbox' ? data.getAll(f.key) : data.get(f.key) ?? '']));
    const body = { answers };
    for (const k of ['name', 'email', 'phone', 'ticketCategory']) body[k] = data.get(k);
    // Fixed fields are named name/email/phone, so custom field keys must differ
    try {
      const res = await api(`/public/events/${slug}/register`, { method: 'POST', body });
      setRegId(res.registrationId);
      await load();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  const theme = event.theme || {};
  return (
    <div style={{ background: theme.backgroundColor, fontFamily: theme.font, minHeight: '100vh' }}>
      <main>
        {event.bannerUrl && <img src={event.bannerUrl} alt="" style={{ width: '100%', borderRadius: 10 }} />}
        <h1 style={{ color: theme.primaryColor }}>{event.name}</h1>
        <p>{new Date(event.date).toLocaleDateString('en-IN', { dateStyle: 'full' })} {event.startTime}
          {event.endTime && ` to ${event.endTime}`}<br />{event.venue} ({event.mode})</p>
        {event.description && <section className="card"><h2>About the event</h2><p>{event.description}</p></section>}
        {event.sections.map((s, i) =>
          <section className="card" key={i}><h2>{s.title}</h2>
            <p style={{ whiteSpace: 'pre-line' }}>{String(s.content || '')}</p></section>)}
        {event.contactInfo && <section className="card"><h2>Contact</h2><p>{event.contactInfo}</p></section>}

        {regId ? <section className="card" role="status">
            <h2>You are registered</h2><p>Your registration ID is <b>{regId}</b>. Keep it for the event.</p>
          </section>
          : closed ? <section className="card"><h2>{closed}</h2></section>
          : <form className="card" onSubmit={submit}>
            <h2>Register</h2>
            <label>Ticket category
              <select name="ticketCategory" required>
                {event.ticketCategories.map((t) =>
                  <option key={t._id} value={t._id} disabled={!left(t)}>{t.name} ({left(t)} seats left)</option>)}
              </select>
            </label>
            <label>Full name *<input name="name" required /></label>
            <label>Email *<input name="email" type="email" required /></label>
            <label>Phone<input name="phone" type="tel" /></label>
            {event.formFields.map((f) => <Field key={f.key} field={f} />)}
            {error && <p className="error" role="alert">{error}</p>}
            <button disabled={busy} style={{ background: theme.primaryColor }}>{busy ? 'Registering…' : 'Register'}</button>
          </form>}
      </main>
    </div>
  );
}
