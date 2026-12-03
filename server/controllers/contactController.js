import { timingSafeEqual } from 'node:crypto';
import { validationResult } from 'express-validator';
import nodemailer from 'nodemailer';
import Contact from '../models/Contact.js';
import { isDBConnected } from '../config/db.js';

const RECIPIENT = process.env.RECEIVE_EMAIL || 'kolabhavaniprasad@gmail.com';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const deliverContactEmail = async (contact) => {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Email service is not configured.');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === undefined ? port === 465 : process.env.SMTP_SECURE === 'true',
    auth: { user, pass }
  });
  const submittedAt = new Date(contact.createdAt || Date.now());
  const dateText = submittedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'long' });
  const name = escapeHtml(contact.name);
  const email = escapeHtml(contact.email);
  const message = escapeHtml(contact.message).replace(/\r?\n/g, '<br>');
  const delivery = await transporter.sendMail({
    from: `Portfolio Contact Form <${user}>`,
    to: RECIPIENT,
    replyTo: contact.email,
    subject: 'New portfolio contact message',
    text: `Name: ${contact.name}\nEmail: ${contact.email}\nSubmitted: ${dateText}\n\nMessage:\n${contact.message}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px;color:#172033"><h2 style="color:#0369a1">New portfolio message</h2><table style="border-collapse:collapse;width:100%"><tr><td style="padding:8px 0;color:#64748b">Name</td><td style="padding:8px 0"><strong>${name}</strong></td></tr><tr><td style="padding:8px 0;color:#64748b">Email</td><td style="padding:8px 0"><a href="mailto:${email}">${email}</a></td></tr><tr><td style="padding:8px 0;color:#64748b">Submitted</td><td style="padding:8px 0">${escapeHtml(dateText)}</td></tr></table><div style="margin-top:20px;padding:18px;background:#f0f7ff;border-left:3px solid #0284c7;line-height:1.6;white-space:normal">${message}</div></div>`
  });
  const accepted = (delivery.accepted || []).some((address) => String(address).toLowerCase() === RECIPIENT.toLowerCase());
  if (!accepted) throw new Error('SMTP did not accept the configured recipient.');
};

export const handleContactSubmit = async (req, res, next) => {
  try {
    if (req.body?.website_hp || req.body?._gotcha) {
      return res.status(200).json({ success: true, message: 'Your message has been received successfully.', data: { emailSent: true } });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: errors.array()[0].msg, errors: errors.array() });
    }
    if (!isDBConnected()) {
      return res.status(503).json({ success: false, error: 'Message storage is unavailable. Please try again shortly.' });
    }

    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const message = req.body.message.trim();
    let contact;
    try {
      contact = await Contact.create({ name, email, message });
    } catch (error) {
      console.error(`Contact storage failed (${error.name || 'database error'}).`);
      return res.status(503).json({ success: false, error: 'Unable to save your message. Please try again.' });
    }

    try {
      await deliverContactEmail(contact);
    } catch (error) {
      contact.emailStatus = 'failed';
      contact.emailError = String(error.code || error.name || 'SMTP error').slice(0, 100);
      await contact.save().catch((saveError) => console.error(`Contact delivery status update failed (${saveError.name || 'database error'}).`));
      console.error(`Contact email delivery failed (${error.code || error.name || 'SMTP error'}).`);
      return res.status(503).json({ success: false, error: 'Your message was saved, but email delivery failed. Please retry later or contact me directly.', data: { id: contact.id, emailSent: false } });
    }

    contact.emailStatus = 'sent';
    contact.emailSentAt = new Date();
    contact.emailError = null;
    try {
      await contact.save();
    } catch (error) {
      // SMTP accepted the email, so tell the visitor the truth even if the
      // delivery-status write could not be recorded after the send.
      console.error(`Contact email status update failed (${error.name || 'database error'}); email was accepted by SMTP.`);
    }
    return res.status(201).json({ success: true, message: 'Message sent successfully. Thank you for contacting me.', data: { id: contact.id, emailSent: true } });
  } catch (error) {
    next(error);
  }
};

export const retryContactEmail = async (req, res) => {
  const expected = process.env.CONTACT_RETRY_TOKEN || '';
  const supplied = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  if (!expected || expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.status(401).json({ success: false, error: 'Unauthorized.' });
  }

  let contact;
  try {
    if (!isDBConnected()) return res.status(503).json({ success: false, error: 'Message storage is unavailable.' });
    contact = await Contact.findById(req.params.id);
    if (!contact) return res.status(404).json({ success: false, error: 'Contact message not found.' });
    if (contact.emailStatus === 'sent') return res.status(409).json({ success: false, error: 'This message has already been delivered.' });
    await deliverContactEmail(contact);
  } catch (error) {
    if (contact) {
      contact.emailStatus = 'failed';
      contact.emailError = String(error.code || error.name || 'SMTP error').slice(0, 100);
      await contact.save().catch((saveError) => console.error(`Contact retry status update failed (${saveError.name || 'database error'}).`));
    }
    console.error(`Contact email retry failed (${error.code || error.name || 'delivery error'}).`);
    return res.status(503).json({ success: false, error: 'Email delivery failed. The saved message can be retried.' });
  }

  contact.emailStatus = 'sent';
  contact.emailSentAt = new Date();
  contact.emailError = null;
  await contact.save().catch((error) => console.error(`Contact retry status update failed (${error.name || 'database error'}); email was accepted by SMTP.`));
  return res.status(200).json({ success: true, message: 'Email delivered.' });
};
