import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { authRouter, requireAuth } from './auth.js';
import eventRouter from './events.js';
import publicRouter from './public.js';
import { dashboard, participantsRouter } from './participants.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json({ limit: '200kb' }));

app.use('/api/auth', authRouter);
app.use('/api/events', requireAuth, eventRouter);
app.use('/api/public', publicRouter);
app.get('/api/dashboard', requireAuth, dashboard);
app.use('/api/events/:id/registrations', requireAuth, participantsRouter);

// Express 5 sends errors from async handlers here
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError')
    return res.status(400).json({ message: err.message });
  if (err.name === 'VersionError')
    return res.status(409).json({ message: 'Event changed while saving. Please retry.' });
  if (err.code === 11000) return res.status(409).json({ message: 'Already exists' });
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Server error' });
});

await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API on ${port}`));
