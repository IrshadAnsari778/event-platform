import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from './api.js';

// [name, label, input type, required]
const FIELDS = [
  ['name', 'Event name', 'text', true], ['category', 'Category'], ['date', 'Date', 'date', true],
  ['startTime', 'Start time', 'time'], ['endTime', 'End time', 'time'], ['venue', 'Venue or meeting link'],
  ['organizerDetails', 'Organizer details'], ['contactInfo', 'Contact information'],
  ['bannerUrl', 'Banner image link', 'url'], ['logoUrl', 'Event logo link', 'url'],
];

// Converts a saved UTC time into the format a datetime-local input needs
const toLocal = (d) =>
  d ? new Date(new Date(d) - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';

export default function EventEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(id ? null : {});
  const [tickets, setTickets] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id) api(`/events/${id}`)
      .then((e) => { setEvent(e); setTickets(e.ticketCategories); })
      .catch((e) => setError(e.message));
  }, [id]);

  // Runs an API call and handles busy, success and error states in one place
  async function run(action, success) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); setMessage(success); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }

  function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    if (!id) return run(async () => {
      const created = await api('/events', { method: 'POST', body });
      navigate(`/events/${created._id}`);
    }, '');
    for (const key of ['registrationStart', 'registrationEnd'])
      body[key] = body[key] ? new Date(body[key]).toISOString() : null;
    run(async () => {
      const saved = await api(`/events/${id}`, { method: 'PATCH', body: { ...body, ticketCategories: tickets } });
      setEvent(saved); setTickets(saved.ticketCategories);
    }, 'Changes saved');
  }

  const setStatus = (status) => run(async () =>
    setEvent(await api(`/events/${id}`, { method: 'PATCH', body: { status } })), `Event is now ${status}`);

  const remove = () => window.confirm('Delete this event and all its registrations?') &&
    run(async () => { await api(`/events/${id}`, { method: 'DELETE' }); navigate('/dashboard'); }, '');

  const editTicket = (i, key, value) =>
    setTickets(tickets.map((t, n) => (n === i ? { ...t, [key]: value } : t)));

  if (!event) return <main>{error ? <p className="error">{error}</p> : <p>Loading event…</p>}</main>;

  return (
    <main>
      <Link to="/dashboard">Back to dashboard</Link>
      <h1>{id ? event.name : 'New event'}</h1>

      {id && <section className="card">
        <p>Status: <b>{event.status}</b>. Public address: /event/{event.slug}</p>
        <button disabled={busy || !event.ticketCategories.length} onClick={() => setStatus('published')}>Publish</button>{' '}
        <button disabled={busy} onClick={() => setStatus('draft')}>Unpublish</button>{' '}
        <button disabled={busy} onClick={() => setStatus('closed')}>Close registrations</button>{' '}
        <button disabled={busy} onClick={() => setStatus('cancelled')}>Cancel event</button>{' '}
        <button disabled={busy} onClick={remove}>Delete</button>
        {!event.ticketCategories.length && <p>Add a ticket category and save before publishing.</p>}
      </section>}

      <form className="card" onSubmit={save}>
        {FIELDS.map(([name, label, type = 'text', required]) =>
          <label key={name}>{label}
            <input name={name} type={type} required={required}
              defaultValue={name === 'date' ? event.date?.slice(0, 10) : event[name]} />
          </label>)}
        <label>Mode
          <select name="mode" defaultValue={event.mode || 'offline'}>
            <option value="offline">Offline</option><option value="online">Online</option>
          </select>
        </label>
        <label>Description<textarea name="description" rows="4" defaultValue={event.description} /></label>

        {id && <>
          <h2>Tickets</h2>
          <label>Maximum registrations for the event
            <input name="maxRegistrations" type="number" min="1" required defaultValue={event.maxRegistrations} />
          </label>
          <label>Registration opens<input name="registrationStart" type="datetime-local" defaultValue={toLocal(event.registrationStart)} /></label>
          <label>Registration closes<input name="registrationEnd" type="datetime-local" defaultValue={toLocal(event.registrationEnd)} /></label>
          {tickets.map((t, i) =>
            <fieldset key={t._id || i}>
              <label>Category name<input required value={t.name || ''} onChange={(e) => editTicket(i, 'name', e.target.value)} /></label>
              <label>Seats<input type="number" min="1" required value={t.capacity || ''} onChange={(e) => editTicket(i, 'capacity', e.target.value)} /></label>
              <button type="button" onClick={() => setTickets(tickets.filter((_, n) => n !== i))}>Remove category</button>
            </fieldset>)}
          <button type="button" onClick={() => setTickets([...tickets, { name: '', capacity: 50 }])}>Add ticket category</button>
        </>}

        {error && <p className="error" role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : id ? 'Save changes' : 'Create event'}</button>
      </form>
    </main>
  );
}
