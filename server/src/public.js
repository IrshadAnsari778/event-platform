import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import { Event, Registration } from './models.js';

const router = Router();
const EMAIL = /^\S+@\S+\.\S+$/;
const PHONE = /^\+?[0-9\s-]{7,15}$/;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

function validateAnswers(fields, input = {}) {
  const clean = {};
  for (const f of fields) {
    const value = input[f.key];
    const empty = value === undefined || value === '' || (Array.isArray(value) && !value.length);
    if (empty) {
      if (f.required) throw fail(`${f.label} is required`);
      continue;
    }
    const values = f.type === 'checkbox' ? [value].flat() : [value];
    if (values.some((v) => !['string', 'number'].includes(typeof v) || String(v).length > 2000))
      throw fail(`${f.label} is invalid`);
    if (f.type === 'email' && !EMAIL.test(value)) throw fail(`${f.label}: invalid email`);
    if (f.type === 'phone' && !PHONE.test(value)) throw fail(`${f.label}: invalid phone`);
    if (f.type === 'number' && !Number.isFinite(Number(value))) throw fail(`${f.label}: not a number`);
    if (f.type === 'date' && Number.isNaN(Date.parse(value))) throw fail(`${f.label}: invalid date`);
    if (['dropdown', 'radio', 'checkbox'].includes(f.type) && values.some((v) => !f.options.includes(v)))
      throw fail(`${f.label}: invalid option`);
    clean[f.key] = value;
  }
  return clean;
}

async function sendConfirmation(reg, event) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST) return;
  const mailer = nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT), auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await mailer.sendMail({
    from: SMTP_USER, to: reg.email, subject: `Registered: ${event.name}`,
    text: `Hi ${reg.name}, your registration ID is ${reg.registrationId}.`,
  });
}

router.get('/events/:slug', async (req, res) => {
  const event = await Event.findOne({ slug: req.params.slug, status: { $in: ['published', 'closed'] } })
    .select('-organization');
  if (!event) throw fail('Event not found', 404);
  res.json(event);
});

router.post('/events/:slug/register', async (req, res) => {
  const { name, email, phone, ticketCategory, answers } = req.body ?? {};
  const event = await Event.findOne({ slug: req.params.slug, status: 'published' });
  if (!event) throw fail('Registrations are not open', 404);

  const now = new Date();
  if (event.registrationStart && now < event.registrationStart) throw fail('Registration has not started');
  if (event.registrationEnd && now > event.registrationEnd) throw fail('Registration has ended');
  if (typeof name !== 'string' || !name.trim()) throw fail('Name is required');
  if (typeof email !== 'string' || !EMAIL.test(email)) throw fail('Valid email is required');
  if (phone && !PHONE.test(phone)) throw fail('Invalid phone');
  if (!event.ticketCategories.id(ticketCategory)) throw fail('Choose a ticket category');
  const clean = validateAnswers(event.formFields, answers);

  // Check and reserve a seat in ONE atomic operation, so two people can't take the last seat
  const ticketId = new mongoose.Types.ObjectId(ticketCategory);
  const reserved = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: 'published',
      $expr: { $and: [
        { $lt: ['$registeredCount', '$maxRegistrations'] },
        { $anyElementTrue: [{ $map: { input: '$ticketCategories', as: 't',
          in: { $and: [{ $eq: ['$$t._id', ticketId] }, { $lt: ['$$t.registered', '$$t.capacity'] }] } } }] },
      ] },
    },
    { $inc: { registeredCount: 1, 'ticketCategories.$[t].registered': 1, __v: 1 } },
    { arrayFilters: [{ 't._id': ticketId }] },
  );
  if (!reserved) throw fail('Sorry, no seats left', 409);

  let reg;
  try {
    reg = await Registration.create({
      registrationId: 'REG-' + crypto.randomBytes(5).toString('hex').toUpperCase(),
      event: event._id, ticketCategory: ticketId, name, email, phone, answers: clean,
    });
  } catch (err) {
    // Give the seat back if saving fails (e.g. same email twice)
    await Event.updateOne(
      { _id: event._id },
      { $inc: { registeredCount: -1, 'ticketCategories.$[t].registered': -1, __v: 1 } },
      { arrayFilters: [{ 't._id': ticketId }] },
    );
    throw err.code === 11000 ? fail('This email is already registered', 409) : err;
  }

  sendConfirmation(reg, event).catch((e) => console.error('Email failed:', e.message));
  res.status(201).json({ registrationId: reg.registrationId });
});

export default router;
