import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export interface ConsentRecord {
  id: string;
  ownerUid: string;
  purpose: "profile_storage" | "partner_referral";
  policyVersion: string;
  language: string;
  grantedAt: string;
  revokedAt: string | null;
}

export interface StoredProfileRecord {
  id: string;
  ownerUid: string;
  consentId: string;
  profile: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

export interface ReferralRecord {
  id: string;
  refCode: string;
  ownerUid: string;
  profileId: string;
  schemeSlug: string;
  schemeTitle: string;
  applicantName: string;
  requestedAmount: number;
  partnerId: string | null;
  partnerName: string;
  platformStatus: "draft" | "prepared" | "referral_sent" | "partner_received" | "closed";
  externalStatus: string | null;
  statusSource: string;
  events: Array<{
    oldStatus: string | null;
    newStatus: string;
    source: string;
    reason: string;
    createdAt: string;
  }>;
  documentAuditSummary?: {
    overallStatus: "VERIFIED" | "NEEDS_REVIEW" | "INVALID";
    passedCount: number;
    totalCount: number;
  };
  createdAt: string;
  updatedAt: string;
}

const LOCAL_UID_KEY = "schemelens_v32_guest_uid";
const LOCAL_CONSENTS_KEY = "schemelens_v32_consents";
const LOCAL_PROFILES_KEY = "schemelens_v32_profiles";
const LOCAL_REFERRALS_KEY = "schemelens_v32_referrals";

const memoryFallbackStore = new Map<string, string>();
const safeStorage = {
  getItem(key: string): string | null {
    if (typeof localStorage !== "undefined") return localStorage.getItem(key);
    return memoryFallbackStore.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    } else {
      memoryFallbackStore.set(key, value);
    }
  },
  clearAll(): void {
    if (typeof localStorage !== "undefined") localStorage.clear();
    if (typeof sessionStorage !== "undefined") sessionStorage.clear();
    memoryFallbackStore.clear();
  },
};

/**
 * Ensures the guest user has a real auth.uid() via Supabase Anonymous Auth,
 * or a cryptographic local guest UID when running in offline/local mode.
 * Never accepts owner_uid from caller input.
 */
export async function getAuthenticatedGuestUid(): Promise<string> {
  if (supabase) {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user?.id) {
        return sessionData.session.user.id;
      }
      const { data: anonData, error } = await supabase.auth.signInAnonymously();
      if (!error && anonData?.user?.id) {
        return anonData.user.id;
      }
    } catch {
      // Fallback to local vault UID if offline
    }
  }

  let uid = safeStorage.getItem(LOCAL_UID_KEY);
  if (!uid) {
    uid = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    safeStorage.setItem(LOCAL_UID_KEY, uid);
  }
  return uid;
}

/**
 * Grants a purpose-specific consent bound to the current authenticated auth.uid().
 */
export async function grantPurposeConsent(
  purpose: "profile_storage" | "partner_referral",
  language = "en",
  policyVersion = "v3.2-2026-11"
): Promise<ConsentRecord> {
  const ownerUid = await getAuthenticatedGuestUid();
  const now = new Date().toISOString();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("consents")
        .insert({
          owner_uid: ownerUid,
          purpose,
          policy_version: policyVersion,
          language,
        })
        .select()
        .single();

      if (!error && data) {
        return {
          id: data.id,
          ownerUid: data.owner_uid,
          purpose: data.purpose,
          policyVersion: data.policy_version,
          language: data.language,
          grantedAt: data.granted_at,
          revokedAt: data.revoked_at,
        };
      }
    } catch {
      // Continue to local consenting vault fallback
    }
  }

  const allConsents = loadLocalConsents();
  const record: ConsentRecord = {
    id: `consent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ownerUid,
    purpose,
    policyVersion,
    language,
    grantedAt: now,
    revokedAt: null,
  };
  allConsents.push(record);
  safeStorage.setItem(LOCAL_CONSENTS_KEY, JSON.stringify(allConsents));
  return record;
}

/**
 * Enforces RLS-equivalent ownership and active consent verification before saving any profile.
 * Strips raw Aadhaar numbers or raw image blobs if accidentally present.
 */
export async function saveConsentedProfile(
  profileInput: Record<string, unknown>,
  consentId: string,
  explicitCallerUidForTesting?: string
): Promise<StoredProfileRecord> {
  const activeAuthUid = await getAuthenticatedGuestUid();
  const ownerUid = explicitCallerUidForTesting || activeAuthUid;

  // 1. Verify ownerUid matches active session (prevents owner spoofing)
  if (ownerUid !== activeAuthUid) {
    throw new Error("RLS_VIOLATION: Client cannot spoof owner_uid for another guest.");
  }

  // 2. Verify active, non-revoked consent for 'profile_storage' owned by ownerUid
  const consents = await listOwnConsents();
  const validConsent = consents.find(
    (c) =>
      c.id === consentId &&
      c.ownerUid === activeAuthUid &&
      c.purpose === "profile_storage" &&
      c.revokedAt === null
  );
  if (!validConsent) {
    throw new Error("RLS_CONSENT_REQUIRED: Valid non-revoked profile_storage consent is required before saving.");
  }

  // 3. Sanitize sensitive fields: never store raw Aadhaar or raw image data URLs
  const sanitizedProfile = { ...profileInput };
  delete sanitizedProfile.rawAadhaarNumber;
  delete sanitizedProfile.rawDocumentImage;
  if (typeof sanitizedProfile.idNumber === "string" && /^\d{12}$/.test(sanitizedProfile.idNumber.replace(/\D/g, ""))) {
    const digits = sanitizedProfile.idNumber.replace(/\D/g, "");
    sanitizedProfile.idNumber = `XXXX-XXXX-${digits.slice(-4)}`;
  }

  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const allProfiles = loadAllLocalProfilesRaw();
  const record: StoredProfileRecord = {
    id: `prof-${Date.now()}`,
    ownerUid: activeAuthUid,
    consentId,
    profile: sanitizedProfile,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };

  const filtered = allProfiles.filter((p) => p.ownerUid !== activeAuthUid);
  filtered.push(record);
  safeStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(filtered));
  return record;
}

/**
 * Reads only the current authenticated guest's own profile (RLS isolated).
 */
export async function readOwnProfile(targetOwnerUid?: string): Promise<StoredProfileRecord | null> {
  const activeAuthUid = await getAuthenticatedGuestUid();
  if (targetOwnerUid && targetOwnerUid !== activeAuthUid) {
    throw new Error("RLS_VIOLATION: Guest A cannot read Guest B's profile.");
  }
  const all = loadAllLocalProfilesRaw();
  return all.find((p) => p.ownerUid === activeAuthUid) || null;
}

export async function listOwnConsents(): Promise<ConsentRecord[]> {
  const activeAuthUid = await getAuthenticatedGuestUid();
  return loadLocalConsents().filter((c) => c.ownerUid === activeAuthUid);
}

/**
 * Withdraws all consents and permanently deletes all stored profiles and referrals for the current guest.
 */
export async function withdrawConsentAndDeleteMyData(): Promise<void> {
  const activeAuthUid = await getAuthenticatedGuestUid();
  const now = new Date().toISOString();

  const updatedConsents = loadLocalConsents().map((c) =>
    c.ownerUid === activeAuthUid ? { ...c, revokedAt: now } : c
  );
  safeStorage.setItem(LOCAL_CONSENTS_KEY, JSON.stringify(updatedConsents));

  const remainingProfiles = loadAllLocalProfilesRaw().filter((p) => p.ownerUid !== activeAuthUid);
  safeStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(remainingProfiles));

  const remainingReferrals = loadAllLocalReferralsRaw().filter((r) => r.ownerUid !== activeAuthUid);
  safeStorage.setItem(LOCAL_REFERRALS_KEY, JSON.stringify(remainingReferrals));

  if (typeof sessionStorage !== "undefined") {
    sessionStorage.clear();
  }
}

export async function createPartnerReferral(params: {
  profileId: string;
  schemeSlug: string;
  schemeTitle: string;
  applicantName: string;
  requestedAmount: number;
  partnerId: string | null;
  partnerName: string;
  documentAuditSummary?: ReferralRecord["documentAuditSummary"];
}): Promise<ReferralRecord> {
  const activeAuthUid = await getAuthenticatedGuestUid();
  const now = new Date().toISOString();
  const refCode = `REF-SIH26-${Math.floor(1000 + Math.random() * 9000)}`;

  const referral: ReferralRecord = {
    id: `ref-${Date.now()}`,
    refCode,
    ownerUid: activeAuthUid,
    profileId: params.profileId,
    schemeSlug: params.schemeSlug,
    schemeTitle: params.schemeTitle,
    applicantName: params.applicantName,
    requestedAmount: params.requestedAmount,
    partnerId: params.partnerId,
    partnerName: params.partnerName,
    platformStatus: "referral_sent",
    externalStatus: null,
    statusSource: "platform_applicant",
    events: [
      {
        oldStatus: null,
        newStatus: "prepared",
        source: "SchemeLens Readiness Checklist",
        reason: "Applicant completed 3-Gate eligibility, affordability, and document readiness checklist.",
        createdAt: now,
      },
      {
        oldStatus: "prepared",
        newStatus: "referral_sent",
        source: "SchemeLens Partner Router",
        reason: `Sample referral packet prepared for ${params.partnerName}. Note: This is a platform referral record, not an official government loan sanction.`,
        createdAt: now,
      },
    ],
    documentAuditSummary: params.documentAuditSummary,
    createdAt: now,
    updatedAt: now,
  };

  const all = loadAllLocalReferralsRaw();
  all.unshift(referral);
  safeStorage.setItem(LOCAL_REFERRALS_KEY, JSON.stringify(all));
  return referral;
}

export async function appendReferralStatusEvent(
  referralId: string,
  newStatus: ReferralRecord["platformStatus"],
  reason: string,
  source = "Partner Officer Console (P1 Demo)"
): Promise<ReferralRecord | null> {
  const all = loadAllLocalReferralsRaw();
  const idx = all.findIndex((r) => r.id === referralId || r.refCode === referralId);
  if (idx === -1) return null;

  const target = all[idx];
  const now = new Date().toISOString();
  const updated: ReferralRecord = {
    ...target,
    platformStatus: newStatus,
    statusSource: source,
    updatedAt: now,
    events: [
      ...target.events,
      {
        oldStatus: target.platformStatus,
        newStatus,
        source,
        reason,
        createdAt: now,
      },
    ],
  };
  all[idx] = updated;
  safeStorage.setItem(LOCAL_REFERRALS_KEY, JSON.stringify(all));
  return updated;
}

export function listAllReferralsForDemo(): ReferralRecord[] {
  const stored = loadAllLocalReferralsRaw();
  if (stored.length > 0) return stored;
  return [
    {
      id: "ref-demo-1",
      refCode: "REF-SIH26-8401",
      ownerUid: "sample-demo-owner",
      profileId: "prof-demo-1",
      schemeSlug: "mahila-samriddhi-yojana",
      schemeTitle: "Mahila Samriddhi Yojana (NSFDC Micro-Credit)",
      applicantName: "Sunita Devi (SAMPLE)",
      requestedAmount: 120000,
      partnerId: "sca-mh-mumbai-01",
      partnerName: "MPBCDC Mumbai Suburban Branch",
      platformStatus: "partner_received",
      externalStatus: "Awaiting SCA Nodal Verification",
      statusSource: "MPBCDC District Desk (Demo)",
      events: [
        {
          oldStatus: null,
          newStatus: "prepared",
          source: "SchemeLens Readiness",
          reason: "Sample dossier prepared with 5/5 checklist items.",
          createdAt: "2026-11-28T10:15:00Z",
        },
        {
          oldStatus: "prepared",
          newStatus: "referral_sent",
          source: "Applicant Referral Action",
          reason: "Routed to MPBCDC Mumbai Suburban Branch.",
          createdAt: "2026-11-28T10:18:00Z",
        },
        {
          oldStatus: "referral_sent",
          newStatus: "partner_received",
          source: "SCA Officer Demo Queue",
          reason: "Pre-screened lead logged for physical document inspection.",
          createdAt: "2026-11-29T14:30:00Z",
        },
      ],
      documentAuditSummary: {
        overallStatus: "VERIFIED",
        passedCount: 5,
        totalCount: 5,
      },
      createdAt: "2026-11-28T10:15:00Z",
      updatedAt: "2026-11-29T14:30:00Z",
    },
  ];
}

function loadLocalConsents(): ConsentRecord[] {
  try {
    const raw = safeStorage.getItem(LOCAL_CONSENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadAllLocalProfilesRaw(): StoredProfileRecord[] {
  try {
    const raw = safeStorage.getItem(LOCAL_PROFILES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadAllLocalReferralsRaw(): ReferralRecord[] {
  try {
    const raw = safeStorage.getItem(LOCAL_REFERRALS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function resetLocalVaultForTests(): void {
  safeStorage.clearAll();
}
