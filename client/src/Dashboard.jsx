import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { api } from './api.js';

const day = (d) => new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' });

function List({ title, items, empty }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {items.length ? <ul>{items.map(([id, main, side]) =>
        <li key={id}><span>{main}</span><span>{side}</span></li>)}</ul> : <p>{empty}</p>}
    </section>
  );
}

export default function Dashboard() {
  const { org, logout } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  const events = (list) =>
    list.map((e) => [e._id, <Link to={`/events/${e._id}`}>{e.name}</Link>, `${day(e.date)}, ${e.status}`]);

  return (
    <main>
      <header><h1>{org.name}</h1><button onClick={logout}>Log out</button></header>
      <p><Link to="/events/new">Create a new event</Link></p>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p>Loading your events…</p>}
      {data && <>
        <div className="stats">
          {[['Events', data.totalEvents], ['Active', data.activeEvents], ['Registrations', data.totalRegistrations]]
            .map(([label, n]) => <div className="card" key={label}><strong>{n}</strong>{label}</div>)}
        </div>
        <List title="Upcoming events" items={events(data.upcoming)} empty="No upcoming events yet." />
        <List title="Past events" items={events(data.past)} empty="No past events." />
        <List title="Recent registrations" empty="Nobody has registered yet."
          items={data.recent.map((r) => [r._id, r.name, r.event?.name])} />
      </>}
    </main>
  );
}
