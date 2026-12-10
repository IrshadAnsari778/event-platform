import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const orgSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  logoUrl: String,
  description: String,
}, { timestamps: true });

const ticketSchema = new Schema({
  name: { type: String, required: true },
  capacity: { type: Number, required: true, min: 1 },
  registered: { type: Number, default: 0 },
});

const fieldSchema = new Schema({
  key: { type: String, required: true },
  label: { type: String, required: true },
  type: { type: String, required: true,
    enum: ['text', 'textarea', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date'] },
  required: { type: Boolean, default: false },
  options: [String],
}, { _id: false });

const eventSchema = new Schema({
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  description: String, category: String,
  date: { type: Date, required: true },
  startTime: String, endTime: String, venue: String,
  mode: { type: String, enum: ['online', 'offline'], default: 'offline' },
  organizerDetails: String, contactInfo: String,
  bannerUrl: String, logoUrl: String,
  status: { type: String, enum: ['draft', 'published', 'closed', 'cancelled'], default: 'draft' },
  theme: { primaryColor: String, backgroundColor: String, font: String },
  sections: [{ _id: false, type: { type: String }, title: String, content: Schema.Types.Mixed }],
  formFields: [fieldSchema],
  ticketCategories: [ticketSchema],
  maxRegistrations: { type: Number, default: 100, min: 1 },
  registeredCount: { type: Number, default: 0 },
  registrationStart: Date,
  registrationEnd: Date,
}, { timestamps: true, optimisticConcurrency: true });

const registrationSchema = new Schema({
  registrationId: { type: String, required: true, unique: true },
  event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  ticketCategory: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true },
  phone: String,
  answers: Schema.Types.Mixed,
}, { timestamps: true });
registrationSchema.index({ event: 1, email: 1 }, { unique: true });

export const Organization = model('Organization', orgSchema);
export const Event = model('Event', eventSchema);
export const Registration = model('Registration', registrationSchema);
