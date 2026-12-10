import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Organization } from './models.js';

const sign = (org) => jwt.sign({ id: org.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicOrg = (o) => ({ id: o.id, name: o.name, email: o.email, logoUrl: o.logoUrl });

export function requireAuth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    req.orgId = jwt.verify(token, process.env.JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ message: 'Please log in' });
  }
}

export const authRouter = Router();

authRouter.post('/signup', async (req, res) => {
  const { name, email, phone, password, description, logoUrl } = req.body ?? {};
  if (typeof password !== 'string' || password.length < 8)
    return res.status(400).json({ message: 'Password needs at least 8 characters' });
  if (!/^\S+@\S+\.\S+$/.test(email ?? ''))
    return res.status(400).json({ message: 'Enter a valid email' });
  const passwordHash = await bcrypt.hash(password, 10);
  const org = await Organization.create({ name, email, phone, description, logoUrl, passwordHash });
  res.status(201).json({ token: sign(org), organization: publicOrg(org) });
});

authRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').toLowerCase().trim();
  const org = await Organization.findOne({ email }).select('+passwordHash');
  const ok = org && await bcrypt.compare(String(req.body?.password ?? ''), org.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Wrong email or password' });
  res.json({ token: sign(org), organization: publicOrg(org) });
});
