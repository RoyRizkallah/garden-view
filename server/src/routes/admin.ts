import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db';
import { requireAuth, requireRole } from '../auth/middleware';
import { readActivity } from '../activity';
import { datePublished } from '../letterDate';
import { AdminFileError, removeAdminFile, saveAdminFile } from '../adminFiles';
import { dateError, isStale, publicationError, publicationSchema } from '../balances';
import { YEAR, chargesFor, statementFor, statementOn } from '../installments';
import { tallyResponses, unitShares } from '../voteShares';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

// ---------- Overview ----------
adminRouter.get('/overview', async (_req, res) => {
  const now = new Date();
  const [
    units,
    residentAccounts,
    openVotes,
    openRequests,
    inProgressRequests,
    newInquiries,
    activeProjects,
    pendingListings,
    liveListings,
    unpaid,
    latestRequests,
    latestListings,
    latestInquiries,
    closingVotes,
  ] = await Promise.all([
    prisma.unit.count(),
    prisma.account.count({ where: { role: 'RESIDENT' } }),
    prisma.vote.count({ where: { status: 'OPEN' } }),
    prisma.request.count({ where: { status: 'OPEN' } }),
    prisma.request.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.inquiry.count({ where: { status: 'NEW' } }),
    prisma.project.count({ where: { progressPct: { lt: 100 } } }),
    prisma.listingRequest.count({ where: { status: { in: ['PENDING', 'REVIEWING'] } } }),
    prisma.listingRequest.count({ where: { status: 'APPROVED', photos: { some: {} } } }),
    prisma.charge.findMany({ where: { status: { not: 'PAID' } }, select: { amountDue: true, amountPaid: true, dueDate: true } }),
    prisma.request.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      take: 4,
      select: { id: true, type: true, category: true, createdAt: true, unit: { select: { block: true, number: true } } },
    }),
    prisma.listingRequest.findMany({
      where: { status: { in: ['PENDING', 'REVIEWING'] } },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { id: true, type: true, status: true, askingPrice: true, createdAt: true, unit: { select: { block: true, number: true } }, _count: { select: { photos: true } } },
    }),
    prisma.inquiry.findMany({
      where: { status: 'NEW' },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { id: true, name: true, interest: true, createdAt: true },
    }),
    prisma.vote.findMany({
      where: { status: 'OPEN' },
      orderBy: { closesAt: 'asc' },
      take: 3,
      select: { id: true, title: true, closesAt: true, _count: { select: { responses: true } } },
    }),
  ]);
  const outstanding = unpaid.reduce((sum, c) => sum + Math.max(0, c.amountDue - c.amountPaid), 0);
  const overdueCharges = unpaid.filter((c) => c.dueDate < now).length;
  res.json({
    units,
    residentAccounts,
    openVotes,
    openRequests,
    inProgressRequests,
    newInquiries,
    activeProjects,
    pendingListings,
    liveListings,
    outstanding,
    overdueCharges,
    latestRequests,
    latestListings: latestListings.map(({ _count, ...l }) => ({ ...l, photoCount: _count.photos })),
    latestInquiries,
    closingVotes: closingVotes.map(({ _count, ...v }) => ({ ...v, responses: _count.responses })),
  });
});

// ---------- Projects ----------
adminRouter.get('/projects', async (_req, res) => {
  const projects = await prisma.project.findMany({
    include: { milestones: { orderBy: { order: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ projects });
});

const projectSchema = z.object({
  title: z.string().min(1),
  category: z.string().min(1),
  description: z.string().optional(),
  progressPct: z.number().int().min(0).max(100),
  startDate: z.string().optional(),
  eta: z.string().optional(),
  budget: z.number().positive().optional(),
  contractor: z.string().optional(),
  milestones: z.array(z.string().min(1)).optional(),
});

adminRouter.post('/projects', async (req, res) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing or invalid project fields' });
    return;
  }
  const { eta, startDate, milestones, ...rest } = parsed.data;
  const project = await prisma.project.create({
    data: {
      ...rest,
      startDate: startDate ? new Date(startDate) : null,
      eta: eta ? new Date(eta) : null,
      milestones: milestones
        ? { create: milestones.map((title, order) => ({ title, order })) }
        : undefined,
    },
    include: { milestones: { orderBy: { order: 'asc' } } },
  });
  res.status(201).json({ project });
});

adminRouter.patch('/projects/:id', async (req, res) => {
  const parsed = projectSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project fields' });
    return;
  }
  const { eta, startDate, milestones, ...rest } = parsed.data;
  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: {
      ...rest,
      ...(eta !== undefined ? { eta: eta ? new Date(eta) : null } : {}),
      ...(startDate !== undefined ? { startDate: startDate ? new Date(startDate) : null } : {}),
    },
  });
  res.json({ project });
});

adminRouter.delete('/projects/:id', async (req, res) => {
  await prisma.project.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

const milestoneSchema = z.object({ title: z.string().min(1) });

adminRouter.post('/projects/:id/milestones', async (req, res) => {
  const parsed = milestoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Milestone title required' });
    return;
  }
  const count = await prisma.projectMilestone.count({ where: { projectId: req.params.id } });
  const milestone = await prisma.projectMilestone.create({
    data: { projectId: req.params.id, title: parsed.data.title, order: count },
  });
  res.status(201).json({ milestone });
});

adminRouter.patch('/milestones/:id', async (req, res) => {
  const parsed = z.object({ done: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid milestone update' });
    return;
  }
  const milestone = await prisma.projectMilestone.update({
    where: { id: req.params.id },
    data: { done: parsed.data.done, completedAt: parsed.data.done ? new Date() : null },
  });
  res.json({ milestone });
});

// ---------- Votes ----------
adminRouter.get('/votes', async (_req, res) => {
  const [votes, shares] = await Promise.all([
    prisma.vote.findMany({
      include: { responses: true },
      orderBy: { createdAt: 'desc' },
    }),
    unitShares(),
  ]);
  const shaped = votes.map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description,
    status: v.status,
    closesAt: v.closesAt,
    // the homes that voted each way, and the shares of the building they vote with
    ...tallyResponses(v.responses, shares),
  }));
  res.json({ votes: shaped });
});

const voteSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  closesAt: z.string().min(1),
});

adminRouter.post('/votes', async (req, res) => {
  const parsed = voteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing or invalid proposal fields' });
    return;
  }
  const vote = await prisma.vote.create({
    data: { ...parsed.data, closesAt: new Date(parsed.data.closesAt) },
  });
  res.status(201).json({ vote });
});

adminRouter.patch('/votes/:id/close', async (req, res) => {
  const vote = await prisma.vote.update({
    where: { id: req.params.id },
    data: { status: 'CLOSED' },
  });
  res.json({ vote });
});

// ---------- Requests (all residents) ----------
adminRouter.get('/requests', async (_req, res) => {
  const requests = await prisma.request.findMany({
    include: { unit: true, account: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ requests });
});

const requestStatusSchema = z.object({ status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']) });

adminRouter.patch('/requests/:id', async (req, res) => {
  const parsed = requestStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const request = await prisma.request.update({
    where: { id: req.params.id },
    data: { status: parsed.data.status },
  });
  res.json({ request });
});

// ---------- Activity: where residents spend their time ----------
const activityPeriods = ['7', '30', '365'];

adminRouter.get('/activity', async (req, res) => {
  const days = String(req.query.days ?? '30');
  if (!activityPeriods.includes(days)) {
    res.status(400).json({ error: 'Choose 7 days, 30 days or 12 months' });
    return;
  }
  res.json(await readActivity(Number(days), new Date()));
});

// ---------- Residents directory ----------
adminRouter.get('/residents', async (_req, res) => {
  const units = await prisma.unit.findMany({
    include: {
      account: { select: { id: true, name: true, email: true, role: true, mustChangePassword: true, lastLoginAt: true } },
    },
    orderBy: [{ block: 'asc' }, { number: 'asc' }],
  });
  res.json({ units });
});

const newAccountSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().optional(),
});

adminRouter.post('/units/:id/account', async (req, res) => {
  const parsed = newAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email and a password of at least 8 characters' });
    return;
  }

  const unit = await prisma.unit.findUnique({ where: { id: req.params.id }, include: { account: true } });
  if (!unit) {
    res.status(404).json({ error: 'Unit not found' });
    return;
  }
  if (unit.account) {
    res.status(409).json({ error: 'This unit already has a portal account' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.account.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const account = await prisma.account.create({
    data: {
      email,
      passwordHash,
      name: parsed.data.name?.trim() || unit.ownerName || `Unit ${unit.block}-${unit.number} Resident`,
      role: 'RESIDENT',
      unitId: unit.id,
      mustChangePassword: true,
    },
  });

  res.status(201).json({ account: { id: account.id, name: account.name, email: account.email } });
});

// Load or refresh the owner directory (the 41 registered homes and their owners). Used to seed a
// fresh production database from management's directory; it only adds or updates homes by block
// and number, never deletes one, and never touches accounts. The data itself is never in the
// repository (it is personal); it arrives here from the admin's own machine.
const directorySchema = z.object({
  units: z
    .array(
      z.object({
        block: z.enum(['A', 'B', 'C']),
        number: z.string().trim().min(1).max(20),
        registrationNo: z.string().max(40).nullable().optional(),
        sizeSqm: z.number().positive().max(2000).nullable().optional(),
        ownerName: z.string().max(300).nullable().optional(),
        ownerPhone: z.string().max(300).nullable().optional(),
        ownerEmail: z.string().max(500).nullable().optional(),
        dataNotes: z.string().max(1000).nullable().optional(),
      }),
    )
    .min(1)
    .max(200),
});

adminRouter.post('/units/import', async (req, res) => {
  const parsed = directorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'The directory rows are invalid' });
    return;
  }
  let created = 0;
  let updated = 0;
  for (const { block, number, ...details } of parsed.data.units) {
    const existing = await prisma.unit.findUnique({ where: { block_number: { block, number } } });
    await prisma.unit.upsert({ where: { block_number: { block, number } }, create: { block, number, ...details }, update: details });
    if (existing) updated++;
    else created++;
  }
  res.json({ created, updated, total: await prisma.unit.count() });
});

// Give many owners portal access at once. Each row names a home without an account and the email
// to sign in with; the server makes a strong temporary password for each, and returns it once so
// management can send the sign-in details. Rows that cannot be created are reported, not fatal.
const bulkAccountsSchema = z.object({
  accounts: z
    .array(z.object({ unitId: z.string().min(1), email: z.string().email(), name: z.string().max(200).optional() }))
    .min(1)
    .max(100),
});

function temporaryPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(randomBytes(12), (b) => chars[b % chars.length]).join('');
}

adminRouter.post('/accounts/bulk', async (req, res) => {
  const parsed = bulkAccountsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Each row needs a home and a valid email' });
    return;
  }
  const results: Array<{ unitId: string; email: string; status: 'created' | 'skipped'; reason?: string; password?: string }> = [];
  const seen = new Set<string>();
  for (const row of parsed.data.accounts) {
    const email = row.email.trim().toLowerCase();
    const skip = (reason: string) => results.push({ unitId: row.unitId, email, status: 'skipped', reason });
    if (seen.has(email)) {
      skip('This email is already used for another home in this batch');
      continue;
    }
    const unit = await prisma.unit.findUnique({ where: { id: row.unitId }, include: { account: true } });
    if (!unit) {
      skip('Home not found');
      continue;
    }
    if (unit.account) {
      skip('This home already has an account');
      continue;
    }
    if (await prisma.account.findUnique({ where: { email } })) {
      skip('An account with this email already exists');
      continue;
    }
    const password = temporaryPassword();
    await prisma.account.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 10),
        name: row.name?.trim() || unit.ownerName || `Residence ${unit.number}`,
        role: 'RESIDENT',
        unitId: unit.id,
        mustChangePassword: true,
      },
    });
    seen.add(email);
    results.push({ unitId: unit.id, email, status: 'created', password });
  }
  res.status(201).json({ results });
});

// A resident forgot their password: management sets a new temporary one and sends it to them.
const resetPasswordSchema = z.object({ password: z.string().min(8).max(200) });

adminRouter.post('/units/:id/account/password', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'The new password must be at least 8 characters' });
    return;
  }
  const account = await prisma.account.findFirst({ where: { unitId: req.params.id } });
  if (!account) {
    res.status(404).json({ error: 'This home has no portal account' });
    return;
  }
  await prisma.account.update({
    where: { id: account.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.password, 10), mustChangePassword: true },
  });
  res.json({ ok: true, email: account.email });
});

// Send everyone (or the homes chosen) their sign-in: a new temporary password for each resident
// account, returned once so management can send it; each resident then chooses their own when
// they first sign in. Their previous password stops working.
const temporaryPasswordsSchema = z.object({ unitIds: z.array(z.string().min(1)).min(1).max(200) });

adminRouter.post('/accounts/temporary-passwords', async (req, res) => {
  const parsed = temporaryPasswordsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Choose at least one home' });
    return;
  }
  const accounts = await prisma.account.findMany({
    where: { unitId: { in: parsed.data.unitIds }, role: 'RESIDENT' },
    select: { id: true, email: true, name: true, unitId: true },
  });
  const results: Array<{ unitId: string; email: string; name: string; password: string }> = [];
  for (const account of accounts) {
    const password = temporaryPassword();
    await prisma.account.update({
      where: { id: account.id },
      data: { passwordHash: await bcrypt.hash(password, 10), mustChangePassword: true },
    });
    results.push({ unitId: account.unitId!, email: account.email, name: account.name, password });
  }
  res.json({ results });
});

const unitUpdateSchema = z.object({ floorPlanUrl: z.string().url().or(z.literal('')).optional() });

adminRouter.patch('/units/:id', async (req, res) => {
  const parsed = unitUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid unit fields' });
    return;
  }
  const unit = await prisma.unit.update({
    where: { id: req.params.id },
    data: { floorPlanUrl: parsed.data.floorPlanUrl || null },
  });
  res.json({ unit });
});

// ---------- Block images ----------
adminRouter.get('/block-images', async (_req, res) => {
  const blockImages = await prisma.blockImage.findMany({ orderBy: [{ block: 'asc' }, { order: 'asc' }] });
  res.json({ blockImages });
});

const blockImageSchema = z
  .object({
    block: z.enum(['A', 'B', 'C']),
    url: z.string().url().optional(),
    /** an uploaded photo, resized in the browser */
    dataUrl: z.string().max(6 * 1024 * 1024).optional(),
    caption: z.string().max(140).optional(),
  })
  .refine((d) => d.url || d.dataUrl, { message: 'Add a photo or a link' });

adminRouter.post('/block-images', async (req, res) => {
  const parsed = blockImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing or invalid image fields' });
    return;
  }
  const { dataUrl, url, ...rest } = parsed.data;
  let stored = url ?? '';
  if (dataUrl) {
    try {
      stored = await saveAdminFile('block-photos', dataUrl);
    } catch (err) {
      res.status(400).json({ error: err instanceof AdminFileError ? err.message : 'Could not save the photo.' });
      return;
    }
  }
  const count = await prisma.blockImage.count({ where: { block: parsed.data.block } });
  const blockImage = await prisma.blockImage.create({ data: { ...rest, url: stored, order: count } });
  res.status(201).json({ blockImage });
});

adminRouter.delete('/block-images/:id', async (req, res) => {
  const image = await prisma.blockImage.delete({ where: { id: req.params.id } });
  await removeAdminFile(image.url);
  res.json({ ok: true });
});

// ---------- Building documents (bylaws, minutes, financial summaries...) ----------
adminRouter.get('/documents', async (_req, res) => {
  const documents = await prisma.document.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ documents });
});

const documentSchema = z.object({
  title: z.string().trim().min(1).max(140),
  category: z.string().trim().min(1).max(40),
  dataUrl: z.string().max(28 * 1024 * 1024),
  /** the date written on it; when left out it is read from the PDF */
  datedOn: z.iso.date().optional(),
});

adminRouter.post('/documents', async (req, res) => {
  const parsed = documentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Add a title, a category and a file.' });
    return;
  }
  let fileUrl: string;
  try {
    fileUrl = await saveAdminFile('documents', parsed.data.dataUrl);
  } catch (err) {
    res.status(400).json({ error: err instanceof AdminFileError ? err.message : 'Could not save the file.' });
    return;
  }
  const { title, category } = parsed.data;
  const datedOn = parsed.data.datedOn ?? (await datePublished(fileUrl, new Date()));
  const document = await prisma.document.create({ data: { title, category, fileUrl, datedOn } });
  res.status(201).json({ document });
});

// the date written on a document, when it could not be read or was read wrongly
adminRouter.patch('/documents/:id', async (req, res) => {
  const parsed = z.object({ datedOn: z.iso.date() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Choose the date written on the letter.' });
    return;
  }
  const { count } = await prisma.document.updateMany({ where: { id: req.params.id }, data: { datedOn: parsed.data.datedOn } });
  if (count === 0) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  res.json({ document: await prisma.document.findUnique({ where: { id: req.params.id } }) });
});

adminRouter.delete('/documents/:id', async (req, res) => {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }
  await prisma.document.delete({ where: { id: document.id } });
  await removeAdminFile(document.fileUrl);
  res.json({ ok: true });
});

// ---------- Listing requests (sell / rent) ----------
adminRouter.get('/listing-requests', async (_req, res) => {
  const listingRequests = await prisma.listingRequest.findMany({
    include: { unit: true, account: { select: { name: true, email: true } }, photos: { orderBy: { order: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ listingRequests });
});

const listingStatusSchema = z.object({ status: z.enum(['PENDING', 'REVIEWING', 'APPROVED', 'DECLINED', 'WITHDRAWN']) });

adminRouter.patch('/listing-requests/:id', async (req, res) => {
  const parsed = listingStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const listingRequest = await prisma.listingRequest.update({
    where: { id: req.params.id },
    data: { status: parsed.data.status },
  });
  res.json({ listingRequest });
});

// ---------- Payments towards the year's charges ----------
// Every home's statement for the year: its charges (from management's sheets), what it has paid
// towards each, and what is left. Management records a payment when the money is received.
adminRouter.get('/payments', async (_req, res) => {
  const [units, payments, balances] = await Promise.all([
    prisma.unit.findMany({ select: { id: true, block: true, number: true, ownerName: true } }),
    prisma.payment.findMany({ where: { line: { startsWith: `${YEAR}-` } } }),
    // a balance of another year does not tell what was paid for this one
    prisma.balance.findMany({ where: { asOf: { gte: new Date(`${YEAR}-01-01T00:00:00Z`), lt: new Date(`${YEAR + 1}-01-01T00:00:00Z`) } } }),
  ]);
  const balanceOf = new Map(balances.map((balance) => [balance.unitId, balance]));
  const homes = units.flatMap((unit) => {
    const charges = chargesFor(unit.block, unit.number);
    if (!charges) return [];
    const own = payments.filter((payment) => payment.unitId === unit.id);
    const balance = balanceOf.get(unit.id);
    const statement = balance ? statementOn(charges, balance, own) : statementFor(charges, own, true);
    return [{ unitId: unit.id, block: unit.block, number: unit.number, ownerName: unit.ownerName, statement }];
  });
  res.json({ year: YEAR, homes, asOf: balances[0]?.asOf.toISOString().slice(0, 10) ?? null });
});

const paymentSchema = z.object({
  unitId: z.string().min(1),
  line: z.string().min(1),
  amount: z.number().positive().max(10_000_000),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  method: z.string().trim().max(60).optional(),
  note: z.string().trim().max(500).optional(),
});

adminRouter.post('/payments', async (req, res) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter the amount received and the date it was paid' });
    return;
  }
  const unit = await prisma.unit.findUnique({ where: { id: parsed.data.unitId }, select: { id: true, block: true, number: true } });
  const charges = unit ? chargesFor(unit.block, unit.number) : null;
  const lines = charges ? [...charges.installments, ...charges.extras].map((line) => line.id) : [];
  if (!unit || !lines.includes(parsed.data.line)) {
    res.status(400).json({ error: 'This home has no such charge' });
    return;
  }
  const admin = await prisma.account.findUnique({ where: { id: req.user!.accountId }, select: { name: true } });
  const payment = await prisma.payment.create({
    data: {
      unitId: unit.id,
      line: parsed.data.line,
      amount: parsed.data.amount,
      paidOn: new Date(`${parsed.data.paidOn}T12:00:00Z`),
      method: parsed.data.method || null,
      note: parsed.data.note || null,
      recordedBy: admin?.name ?? null,
    },
  });
  res.status(201).json({ payment });
});

// a payment entered by mistake
adminRouter.delete('/payments/:id', async (req, res) => {
  const { count } = await prisma.payment.deleteMany({ where: { id: req.params.id } });
  if (count === 0) {
    res.status(404).json({ error: 'Payment not found' });
    return;
  }
  res.status(204).end();
});

// ---------- Due payments ----------
// What every home still has to pay, from management's balance sheets. The whole list is published
// again every week; each owner sees their own home's.
adminRouter.get('/balances', async (_req, res) => {
  const units = await prisma.unit.findMany({ select: { id: true, block: true, number: true, ownerName: true, balance: true } });
  const latest = units.map((unit) => unit.balance).find((balance) => balance !== null);
  res.json({
    asOf: latest?.asOf.toISOString().slice(0, 10) ?? null,
    publishedBy: latest?.publishedBy ?? null,
    version: latest?.createdAt.toISOString() ?? null,
    homes: units.map(({ id, block, number, ownerName, balance }) => ({
      unitId: id,
      block,
      number,
      ownerName,
      balance: balance && {
        maintenance: balance.maintenance,
        fuel: balance.fuel,
        fuelAdditional: balance.fuelAdditional,
        fuelAdvance: balance.fuelAdvance,
      },
    })),
  });
});

adminRouter.put('/balances', async (req, res) => {
  const parsed = publicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Give the date, and an amount of 0 or more for every home' });
    return;
  }
  const { asOf, version, balances } = parsed.data;
  const units = await prisma.unit.findMany({ select: { id: true } });
  const problem =
    dateError(asOf, new Date()) ??
    publicationError(
      balances.map((balance) => balance.unitId),
      units.map((unit) => unit.id),
    );
  if (problem) {
    res.status(400).json({ error: problem });
    return;
  }
  const admin = await prisma.account.findUnique({ where: { id: req.user!.accountId }, select: { name: true } });
  const published = { asOf: new Date(`${asOf}T12:00:00Z`), publishedBy: admin?.name ?? null, createdAt: new Date() };
  // The list replaces the one before it as a whole: all of it is published, or none of it. It must
  // have been made from the list in force, or it would put back amounts someone else has updated.
  const done = await prisma.$transaction(async (tx) => {
    // one publication at a time: the second waits here, then finds that its list is stale
    await tx.$executeRaw`LOCK TABLE "Balance" IN SHARE ROW EXCLUSIVE MODE`;
    const current = await tx.balance.findFirst({ select: { createdAt: true } });
    if (isStale(version, current?.createdAt ?? null)) return false;
    await tx.balance.deleteMany();
    await tx.balance.createMany({ data: balances.map((balance) => ({ ...balance, ...published })) });
    return true;
  });
  if (!done) {
    res.status(409).json({ error: 'The due payments were published again since you opened this page. Reload it, then make your changes.' });
    return;
  }
  res.json({ ok: true, homes: balances.length });
});

// ---------- Charges ----------
adminRouter.get('/charges', async (_req, res) => {
  const charges = await prisma.charge.findMany({
    include: { unit: { select: { block: true, number: true } } },
    orderBy: [{ period: 'desc' }, { unit: { block: 'asc' } }, { unit: { number: 'asc' } }],
  });
  res.json({ charges });
});

const bulkChargeSchema = z.object({
  period: z.string().min(1),
  amountDue: z.number().positive(),
  dueDate: z.string().min(1),
  block: z.enum(['ALL', 'A', 'B', 'C']).default('ALL'),
});

adminRouter.post('/charges/bulk', async (req, res) => {
  const parsed = bulkChargeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing or invalid charge fields' });
    return;
  }
  const { period, amountDue, dueDate, block } = parsed.data;
  const units = await prisma.unit.findMany({ where: block === 'ALL' ? {} : { block } });
  const existing = await prisma.charge.findMany({
    where: { period, unitId: { in: units.map((u) => u.id) } },
    select: { unitId: true },
  });
  const existingIds = new Set(existing.map((c) => c.unitId));
  const toCreate = units.filter((u) => !existingIds.has(u.id));

  await prisma.charge.createMany({
    data: toCreate.map((u) => ({
      unitId: u.id,
      period,
      amountDue,
      dueDate: new Date(dueDate),
      status: 'DUE' as const,
    })),
  });

  res.status(201).json({ created: toCreate.length, skipped: units.length - toCreate.length });
});

const chargeUpdateSchema = z.object({
  amountPaid: z.number().min(0).optional(),
  amountDue: z.number().positive().optional(),
  status: z.enum(['DUE', 'PAID', 'OVERDUE']).optional(),
});

adminRouter.patch('/charges/:id', async (req, res) => {
  const parsed = chargeUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid charge update' });
    return;
  }
  const charge = await prisma.charge.update({ where: { id: req.params.id }, data: parsed.data });
  res.json({ charge });
});

adminRouter.delete('/charges/:id', async (req, res) => {
  await prisma.charge.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

// ---------- Inquiries ----------
adminRouter.get('/inquiries', async (_req, res) => {
  const inquiries = await prisma.inquiry.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ inquiries });
});

const inquiryStatusSchema = z.object({ status: z.enum(['NEW', 'CONTACTED', 'CLOSED']) });

adminRouter.patch('/inquiries/:id', async (req, res) => {
  const parsed = inquiryStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const inquiry = await prisma.inquiry.update({
    where: { id: req.params.id },
    data: { status: parsed.data.status },
  });
  res.json({ inquiry });
});

// ---------- Home services ----------
adminRouter.get('/service-requests', async (_req, res) => {
  const requests = await prisma.serviceRequest.findMany({
    include: {
      unit: { select: { block: true, number: true } },
      account: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ requests });
});

const serviceUpdateSchema = z.object({
  status: z.enum(['SUBMITTED', 'IN_REVIEW', 'SCHEDULED', 'DONE', 'DECLINED']),
  managementNote: z.string().trim().max(2000).optional(),
});

adminRouter.patch('/service-requests/:id', async (req, res) => {
  const parsed = serviceUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid service request' });
    return;
  }
  const request = await prisma.serviceRequest.update({
    where: { id: req.params.id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.managementNote !== undefined ? { managementNote: parsed.data.managementNote || null } : {}),
    },
  });
  res.json({ request });
});

// a request made by mistake or as a test: gone for management and for the resident
adminRouter.delete('/service-requests/:id', async (req, res) => {
  const { count } = await prisma.serviceRequest.deleteMany({ where: { id: req.params.id } });
  if (count === 0) {
    res.status(404).json({ error: 'Service request not found' });
    return;
  }
  res.status(204).end();
});

// ---------- Meetings & agendas ----------
const agendaItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  detail: z.string().trim().max(1000).optional(),
});

const meetingSchema = z.object({
  title: z.string().trim().min(1).max(200),
  startsAt: z.string().min(1),
  location: z.string().trim().max(200).optional(),
  summary: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(8000).optional(),
  status: z.enum(['SCHEDULED', 'HELD', 'CANCELLED']).optional(),
  agenda: z.array(agendaItemSchema).max(30).default([]),
});

function meetingData(parsed: z.infer<typeof meetingSchema>) {
  return {
    title: parsed.title,
    startsAt: new Date(parsed.startsAt),
    location: parsed.location || null,
    summary: parsed.summary || null,
    notes: parsed.notes || null,
    status: parsed.status ?? 'SCHEDULED',
  };
}

adminRouter.get('/meetings', async (_req, res) => {
  const meetings = await prisma.meeting.findMany({
    include: { agenda: { orderBy: { order: 'asc' } } },
    orderBy: { startsAt: 'desc' },
  });
  res.json({ meetings });
});

adminRouter.post('/meetings', async (req, res) => {
  const parsed = meetingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the meeting details' });
    return;
  }
  if (Number.isNaN(new Date(parsed.data.startsAt).getTime())) {
    res.status(400).json({ error: 'Enter a valid date and time' });
    return;
  }
  const meeting = await prisma.meeting.create({
    data: {
      ...meetingData(parsed.data),
      agenda: {
        create: parsed.data.agenda.map((item, order) => ({
          title: item.title,
          detail: item.detail || null,
          order,
        })),
      },
    },
    include: { agenda: { orderBy: { order: 'asc' } } },
  });
  res.status(201).json({ meeting });
});

adminRouter.patch('/meetings/:id', async (req, res) => {
  const parsed = meetingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check the meeting details' });
    return;
  }
  if (Number.isNaN(new Date(parsed.data.startsAt).getTime())) {
    res.status(400).json({ error: 'Enter a valid date and time' });
    return;
  }
  const existing = await prisma.meeting.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404).json({ error: 'Meeting not found' });
    return;
  }
  const meeting = await prisma.$transaction(async (tx) => {
    await tx.agendaItem.deleteMany({ where: { meetingId: existing.id } });
    return tx.meeting.update({
      where: { id: existing.id },
      data: {
        ...meetingData(parsed.data),
        agenda: {
          create: parsed.data.agenda.map((item, order) => ({
            title: item.title,
            detail: item.detail || null,
            order,
          })),
        },
      },
      include: { agenda: { orderBy: { order: 'asc' } } },
    });
  });
  res.json({ meeting });
});

adminRouter.delete('/meetings/:id', async (req, res) => {
  await prisma.meeting.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});
