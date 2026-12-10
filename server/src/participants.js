import { Router } from 'express';
import { Event, Registration } from './models.js';

export async function dashboard(req, res) {
  const events = await Event.find({ organization: req.orgId }).sort({ date: 1 });
  // "Today" in India, in the same form event dates are stored
  const today = new Date(new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10));
  const recent = await Registration.find({ event: { $in: events.map((e) => e._id) } })
    .sort({ createdAt: -1 }).limit(5).populate('event', 'name');

  res.json({
    totalEvents: events.length,
    activeEvents: events.filter((e) => e.status === 'published').length,
    totalRegistrations: events.reduce((sum, e) => sum + e.registeredCount, 0),
    upcoming: events.filter((e) => e.date >= today),
    past: events.filter((e) => e.date < today).reverse(),
    recent,
  });
}

// Finds participants of ONE event, only if the logged-in organization owns it
async function findParticipants(req) {
  const event = await Event.findOne({ _id: req.params.id, organization: req.orgId });
  if (!event) throw Object.assign(new Error('Event not found'), { status: 404 });

  const { q, category, from, to } = req.query;
  const filter = { event: event._id };
  if (q) {
    // Escape special characters so the search text is not run as a pattern
    const text = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: text }, { email: text }, { phone: text }];
  }
  if (category) filter.ticketCategory = String(category);
  if (from || to) {
    filter.createdAt = {
      ...(from && { $gte: new Date(`${from}T00:00:00+05:30`) }),
      ...(to && { $lte: new Date(`${to}T23:59:59.999+05:30`) }),
    };
  }
  const people = await Registration.find(filter).sort({ createdAt: -1 });
  return { event, people };
}

// Quotes each value; the leading ' stops spreadsheets running it as a formula
const cell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const participantsRouter = Router({ mergeParams: true });

participantsRouter.get('/', async (req, res) => {
  const { event, people } = await findParticipants(req);
  res.json({
    total: event.registeredCount,
    seatsRemaining: Math.max(0, event.maxRegistrations - event.registeredCount),
    categories: event.ticketCategories,
    participants: people,
  });
});

participantsRouter.get('/csv', async (req, res) => {
  const { event, people } = await findParticipants(req);
  const header = ['Registration ID', 'Name', 'Email', 'Phone', 'Ticket', 'Registered at',
    ...event.formFields.map((f) => f.label)];
  const rows = people.map((p) => [
    p.registrationId, p.name, p.email, p.phone,
    event.ticketCategories.id(p.ticketCategory)?.name,
    p.createdAt.toISOString(),
    ...event.formFields.map((f) => [p.answers?.[f.key] ?? ''].flat().join('; ')),
  ]);
  const csv = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
  res.attachment(`${event.slug}.csv`).type('text/csv').send('\uFEFF' + csv);
});
