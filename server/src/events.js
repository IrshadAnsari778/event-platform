import { Router } from 'express';
import crypto from 'node:crypto';
import { Event, Registration } from './models.js';

const router = Router();

// Only these can be set by the client (never organization, slug or counters)
const EDITABLE = ['name', 'description', 'category', 'date', 'startTime', 'endTime', 'venue', 'mode',
  'organizerDetails', 'contactInfo', 'bannerUrl', 'logoUrl', 'status', 'theme', 'sections',
  'formFields', 'maxRegistrations', 'registrationStart', 'registrationEnd'];
const pick = (body = {}) =>
  Object.fromEntries(EDITABLE.filter((k) => k in body).map((k) => [k, body[k]]));

const slugify = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'event';

// Access control: the query always includes the logged-in organization
async function findOwned(req) {
  const event = await Event.findOne({ _id: req.params.id, organization: req.orgId });
  if (!event) throw Object.assign(new Error('Event not found'), { status: 404 });
  return event;
}

// Keeps seat counts on the server's side when categories are edited
function mergeTickets(event, incoming) {
  const old = new Map(event.ticketCategories.map((t) => [t.id, t]));
  const next = incoming.map(({ _id, name, capacity }) => {
    const registered = old.get(_id)?.registered ?? 0;
    if (Number(capacity) < registered)
      throw Object.assign(new Error(`${name}: capacity is below registrations`), { status: 400 });
    return { ...(old.has(_id) && { _id }), name, capacity, registered };
  });
  const kept = new Set(next.map((t) => t._id));
  if ([...old.values()].some((t) => t.registered > 0 && !kept.has(t.id)))
    throw Object.assign(new Error('Cannot remove a category that has registrations'), { status: 400 });
  return next;
}

router.get('/', async (req, res) => {
  res.json(await Event.find({ organization: req.orgId }).sort({ date: -1 }));
});

router.post('/', async (req, res) => {
  let slug = slugify(req.body?.name);
  if (await Event.exists({ slug })) slug += '-' + crypto.randomBytes(3).toString('hex');
  const event = await Event.create({ ...pick(req.body), status: 'draft', slug, organization: req.orgId });
  res.status(201).json(event);
});

router.get('/:id', async (req, res) => res.json(await findOwned(req)));

router.patch('/:id', async (req, res) => {
  const event = await findOwned(req);
  event.set(pick(req.body));
  if (Array.isArray(req.body?.ticketCategories))
    event.ticketCategories = mergeTickets(event, req.body.ticketCategories);
  res.json(await event.save());
});

router.delete('/:id', async (req, res) => {
  const event = await findOwned(req);
  await Registration.deleteMany({ event: event._id });
  await event.deleteOne();
  res.status(204).end();
});

export default router;
