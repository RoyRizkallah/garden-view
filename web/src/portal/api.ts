const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

/** Files the API serves itself (owner-uploaded listing photos: "/uploads/..."), made absolute. */
export const mediaUrl = (path: string): string => (/^https?:/.test(path) ? path : `${API_URL.replace(/\/api\/?$/, '')}${path}`);

export class ApiError extends Error {}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(body.error ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data?: unknown, options?: Pick<RequestInit, 'keepalive'>) =>
    request<T>(path, { ...options, method: 'POST', body: data ? JSON.stringify(data) : undefined }),
  put: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'PUT', body: data ? JSON.stringify(data) : undefined }),
  patch: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'PATCH', body: data ? JSON.stringify(data) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export type Role = 'RESIDENT' | 'ACCOUNTANT' | 'ADMIN';

export type Account = {
  id: string;
  name: string;
  email: string;
  role: Role;
  unit?: { block: string; number: string } | null;
  /** on a temporary password: choose your own before anything else */
  mustChangePassword?: boolean;
};

export type ChargeStatus = 'DUE' | 'PAID' | 'OVERDUE';
export type Charge = {
  id: string;
  period: string;
  amountDue: number;
  amountPaid: number;
  status: ChargeStatus;
  dueDate: string;
};

export type AdminCharge = Charge & { unit: { block: string; number: string } };

/** a home's maintenance for the year, from management's installments sheet (ISO dates) */
export type Installment = { id: string; label: string; from: string; to: string; amount: number };
export type ExtraCharge = { id: string; label: string; note: string; amount: number };

/** PAID, PART (part paid), DUE, or NOT_RECORDED while management has not started recording payments */
export type LineStatus = 'PAID' | 'PART' | 'DUE' | 'NOT_RECORDED';
export type StatementLine = {
  id: string;
  label: string;
  from?: string;
  to?: string;
  note?: string;
  amount: number;
  paid: number;
  balance: number;
  status: LineStatus;
};
export type StatementPayment = {
  id: string;
  line: string;
  lineLabel: string;
  amount: number;
  /** YYYY-MM-DD */
  paidOn: string;
  method: string | null;
  note: string | null;
};
/** a home's year: each charge, what was paid towards it and what is left, and the payments */
export type Statement = {
  year: number;
  lines: StatementLine[];
  due: number;
  paid: number;
  balance: number;
  /** what the home has paid is known, from its balance or its recorded payments; until then nothing is called unpaid */
  recorded: boolean;
  /** still due beyond what the year was charged, such as an older debt; only a balance tells it */
  beyond: number;
  payments: StatementPayment[];
};
/** what a home still has to pay, as management last published it (every week) */
export type DueBalance = {
  /** the day the amounts stand at, "2026-12-02" */
  asOf: string;
  /** what the amount due is made of; what is not owed is left out */
  lines: { id: string; label: string; amount: number }[];
  total: number;
  /** asked in advance for fuel 9/10; not part of the total */
  advance: number;
};
/** a home's charges for the year, its statement, and what it still has to pay */
export type ResidentCharges = {
  charges: HomeCharges | null;
  statement: Statement | null;
  balance: DueBalance | null;
  /** where to transfer; null when the server has no account it can show */
  bank: BankAccount | null;
};
/** the building's bank account, as the bank's letter gives it */
export type BankAccount = {
  accountHolder: string;
  /** unspaced */
  iban: string;
  swift: string;
  accountNumber: string;
  currency: string;
  bank: string;
  branch: string;
};
/** every home's due payments, for management's table */
export type AdminBalances = {
  /** the day the published amounts stand at; null when nothing is published */
  asOf: string | null;
  publishedBy: string | null;
  /** which publication this is, sent back when publishing the next */
  version: string | null;
  homes: {
    unitId: string;
    block: string;
    number: string;
    ownerName: string | null;
    balance: { maintenance: number; fuel: number; fuelAdditional: number; fuelAdvance: number } | null;
  }[];
};
export type AdminPaymentsHome = { unitId: string; block: string; number: string; ownerName: string | null; statement: Statement };
export type HomeCharges = {
  year: number;
  sharePerThousand: number;
  /** the year's maintenance, paid in the two installments */
  maintenance: number;
  installments: Installment[];
  /** charges on top of the maintenance, such as the additional fuel */
  extras: ExtraCharge[];
  /** everything for the year */
  total: number;
};

/** the installment whose half of the year today falls in */
export const currentInstallment = (charges: HomeCharges | null | undefined): Installment | null => {
  const today = new Date().toISOString().slice(0, 10);
  return charges?.installments.find((item) => item.from <= today && today <= item.to) ?? null;
};

export type ProjectMilestone = {
  id: string;
  title: string;
  done: boolean;
  order: number;
  completedAt: string | null;
};
export type Project = {
  id: string;
  title: string;
  category: string;
  description: string | null;
  progressPct: number;
  startDate: string | null;
  eta: string | null;
  budget: number | null;
  contractor: string | null;
  milestones?: ProjectMilestone[];
};

export type VoteChoice = 'YES' | 'NO' | 'ABSTAIN';
/** How a proposal's ballots add up. A home's vote weighs its share of the building, so the shares are added up as well as the homes. */
export type VoteResult = {
  /** homes that voted each way */
  tally: Record<string, number>;
  /** homes that voted */
  totalVotes: number;
  /** the shares (per thousand) of the homes that voted each way, added up */
  shares: Record<string, number>;
  sharesVoted: number;
  /** every home's share added up, which the shares above are a part of; null when the shares cannot be read */
  totalShares: number | null;
  /** homes that voted and have no share, so their ballot adds no weight */
  unweighted: number;
};
export type VoteSummary = VoteResult & {
  id: string;
  title: string;
  description: string | null;
  status: 'OPEN' | 'CLOSED';
  closesAt: string;
  myChoice: VoteChoice | null;
};

export type ResidentRequest = {
  id: string;
  type: 'ISSUE' | 'RENOVATION';
  category: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
};

export type ServiceCategory = 'ELECTRICIAN' | 'PLUMBER' | 'AIR_CONDITIONING' | 'CLEANING' | 'HANDYMAN' | 'OTHER';
export type ServiceStatus = 'SUBMITTED' | 'IN_REVIEW' | 'SCHEDULED' | 'DONE' | 'DECLINED';
export type ServiceRequest = {
  id: string;
  category: ServiceCategory;
  description: string;
  timing: string | null;
  status: ServiceStatus;
  managementNote: string | null;
  createdAt: string;
  updatedAt: string;
};
export type AdminServiceRequest = ServiceRequest & {
  unit: { block: string; number: string };
  account: { name: string; email: string };
};

export type MeetingStatus = 'SCHEDULED' | 'HELD' | 'CANCELLED';
export type AgendaItem = { id: string; title: string; detail: string | null; order: number };
export type ResidentMeeting = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  summary: string | null;
  status: MeetingStatus;
  notes: string | null;
  agenda: AgendaItem[];
};
export type AdminMeeting = ResidentMeeting & { notes: string | null };

export type GvDocument = {
  id: string;
  title: string;
  category: string;
  fileUrl: string;
  /** the date written on it, "YYYY-MM-DD"; null when it has none */
  datedOn: string | null;
  createdAt: string;
};

export type AmenitySpace = { id: string; name: string };
export type AmenityBooking = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  space: AmenitySpace;
};

export type Overview = {
  balance: number;
  overdueCount: number;
  nextCharge: { period: string; amount: number; dueDate: string } | null;
  openVotesCount: number;
  /** open proposals this unit has not voted on yet, closing soonest first */
  awaitingVotes: { id: string; title: string; closesAt: string }[];
  awaitingVotesCount: number;
  activeRequestsCount: number;
  activeRequests: { id: string; type: 'ISSUE' | 'RENOVATION'; category: string; status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; updatedAt: string }[];
  recentProjects: Project[];
  listing: { id: string; type: 'SALE' | 'RENT'; status: 'PENDING' | 'REVIEWING' | 'APPROVED' } | null;
  latestDocuments: GvDocument[];
};

// ---------- Admin ----------
export type AdminOverview = {
  units: number;
  residentAccounts: number;
  openVotes: number;
  openRequests: number;
  inProgressRequests: number;
  newInquiries: number;
  activeProjects: number;
  pendingListings: number;
  liveListings: number;
  outstanding: number;
  overdueCharges: number;
  latestRequests: { id: string; type: 'ISSUE' | 'RENOVATION'; category: string; createdAt: string; unit: { block: string; number: string } }[];
  latestListings: { id: string; type: 'SALE' | 'RENT'; status: string; askingPrice: number | null; createdAt: string; unit: { block: string; number: string }; photoCount: number }[];
  latestInquiries: { id: string; name: string; interest: string | null; createdAt: string }[];
  closingVotes: { id: string; title: string; closesAt: string; responses: number }[];
};

export type AdminVote = VoteResult & {
  id: string;
  title: string;
  description: string | null;
  status: 'OPEN' | 'CLOSED';
  closesAt: string;
};

export type AdminRequest = {
  id: string;
  type: 'ISSUE' | 'RENOVATION';
  category: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
  unit: { block: string; number: string };
  account: { name: string; email: string };
};

export type ResidentUnit = {
  id: string;
  block: string;
  number: string;
  sizeSqm: number | null;
  floorPlanUrl: string | null;
  registrationNo: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  ownerEmail: string | null;
  dataNotes: string | null;
  account: {
    id: string;
    name: string;
    email: string;
    role: Role;
    /** still on a temporary password */
    mustChangePassword: boolean;
    lastLoginAt: string | null;
  } | null;
};

export type Inquiry = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  interest: string | null;
  message: string;
  status: 'NEW' | 'CONTACTED' | 'CLOSED';
  createdAt: string;
};

// ---------- My Residence ----------
export type BlockImage = { id: string; block: string; url: string; caption: string | null; order: number };

export type ListingType = 'SALE' | 'RENT';
export type ListingStatus = 'PENDING' | 'REVIEWING' | 'APPROVED' | 'DECLINED' | 'WITHDRAWN';
export type ListingPhoto = { id: string; url: string; width: number; height: number; order: number };
export type Furnished = 'FURNISHED' | 'SEMI_FURNISHED' | 'UNFURNISHED';

export type ListingRequest = {
  id: string;
  type: ListingType;
  askingPrice: number | null;
  availableFrom: string | null;
  leaseDuration: string | null;
  furnished: Furnished | null;
  /** Shown on the public listing once approved. */
  description: string | null;
  /** For building management only. */
  notes: string | null;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
  photos: ListingPhoto[];
};

export type AdminListingRequest = ListingRequest & {
  unit: { block: string; number: string };
  account: { name: string; email: string };
};

export type MyResidence = {
  unit: { id: string; block: string; number: string; sizeSqm: number | null; floorPlanUrl: string | null };
  blockImages: BlockImage[];
  listingRequests: ListingRequest[];
};
