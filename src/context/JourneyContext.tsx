import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import type { ApplicantProfile, SchemeVersionRecord } from "@/packages/engine/rules";
import { evaluateAllSchemes, type EvaluatedSchemeResult } from "@/packages/engine/eligibility";
import {
  syncWithGovernmentOpenDataApi,
  type GovernmentApiSyncResult,
} from "@/packages/engine/schemeSyncEngine";
import { SCHEME_VERSIONS_SEED, PARTNERS_SEED, SAMPLE_PERSONAS } from "@/data/seedData";
import type { PartnerRecord } from "@/packages/engine/geo";
import {
  getAuthenticatedGuestUid,
  grantPurposeConsent,
  saveConsentedProfile,
  listOwnConsents,
  withdrawConsentAndDeleteMyData,
  type ConsentRecord,
} from "@/lib/supabaseAdapter";

export interface AuthenticatedCitizenUser {
  identifier: string;
  name: string;
  method: "mobile" | "email";
  signedInAt: string;
}

interface JourneyContextValue {
  guestUid: string;
  authUser: AuthenticatedCitizenUser | null;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (v: boolean) => void;
  signInUser: (params: {
    identifier: string;
    name: string;
    method: "mobile" | "email";
  }) => Promise<void>;
  signOutUser: () => void;
  schemes: SchemeVersionRecord[];
  setSchemes: React.Dispatch<React.SetStateAction<SchemeVersionRecord[]>>;
  partners: PartnerRecord[];
  profile: ApplicantProfile;
  setProfile: React.Dispatch<React.SetStateAction<ApplicantProfile>>;
  updateProfileFields: (patch: Partial<ApplicantProfile>, sourceTag?: string) => void;
  fieldSources: Record<string, string>;
  loadSamplePersona: (personaId: string) => void;
  clearSampleMode: () => void;
  evaluatedResults: EvaluatedSchemeResult[];
  selectedSchemeSlug: string;
  setSelectedSchemeSlug: (slug: string) => void;
  selectedScheme: SchemeVersionRecord;
  checkedDocumentIds: Record<string, boolean>;
  toggleDocumentChecked: (docId: string) => void;
  consents: ConsentRecord[];
  hasStorageConsent: boolean;
  hasReferralConsent: boolean;
  grantAndSaveProfile: (purposes: { storage: boolean; referral: boolean }, lang: string) => Promise<void>;
  deleteAllUserData: () => Promise<void>;
  enableSuitabilityRanking: boolean;
  setEnableSuitabilityRanking: (v: boolean) => void;
  hasPreparedReferral: boolean;
  markReferralPrepared: () => void;
  schemeSearchQuery: string;
  setSchemeSearchQuery: (q: string) => void;
  syncGovernmentSchemes: () => Promise<GovernmentApiSyncResult>;
  applicationModalScheme: SchemeVersionRecord | null;
  openApplicationModal: (scheme?: SchemeVersionRecord) => void;
  closeApplicationModal: () => void;
  comparedSchemeSlugs: string[];
  toggleCompareScheme: (slug: string) => void;
  clearComparedSchemes: () => void;
  isCompareModalOpen: boolean;
  setIsCompareModalOpen: (v: boolean) => void;
  hasCompletedFindScheme: boolean;
  markFindSchemeCompleted: () => void;
}

const DEFAULT_PROFILE: ApplicantProfile = {
  fullName: "",
  age: 30,
  state: "Maharashtra",
  district: "Mumbai Suburban",
  isRural: false,
  userType: "entrepreneur",
  category: "SC",
  gender: "Female",
  hasCasteCertificate: true,
  annualIncome: 180000,
  requestedLoan: 120000,
  projectCost: 130000,
  ownContribution: 10000,
  existingBusiness: false,
  businessSector: "Artisan/Handicraft",
  businessStage: "startup",
  courseType: "Engineering",
  fullTimeCourse: true,
  recognizedCourse: true,
  courseFee: 800000,
  preferredLanguage: "en",
  isSamplePersona: false,
};

const JourneyContext = createContext<JourneyContextValue | null>(null);

export function JourneyProvider({ children }: { children: React.ReactNode }) {
  const [guestUid, setGuestUid] = useState<string>("initializing...");
  const [schemes, setSchemes] = useState<SchemeVersionRecord[]>(() => {
    try {
      const cached = localStorage.getItem("schemelens_v32_schemes_v5");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length >= SCHEME_VERSIONS_SEED.length) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return SCHEME_VERSIONS_SEED;
  });

  const [partners] = useState<PartnerRecord[]>(PARTNERS_SEED);
  const [profile, setProfile] = useState<ApplicantProfile>(() => {
    try {
      const saved = sessionStorage.getItem("schemelens_v32_active_profile");
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [fieldSources, setFieldSources] = useState<Record<string, string>>({});
  const [selectedSchemeSlug, setSelectedSchemeSlug] = useState<string>(
    SCHEME_VERSIONS_SEED[0].slug
  );
  const [checkedDocumentIds, setCheckedDocumentIds] = useState<Record<string, boolean>>({});
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [enableSuitabilityRanking, setEnableSuitabilityRanking] = useState<boolean>(true);
  const [schemeSearchQuery, setSchemeSearchQuery] = useState<string>("");
  const [applicationModalScheme, setApplicationModalScheme] =
    useState<SchemeVersionRecord | null>(null);
  const [comparedSchemeSlugs, setComparedSchemeSlugs] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState<boolean>(false);
  const [hasCompletedFindScheme, setHasCompletedFindScheme] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<AuthenticatedCitizenUser | null>(() => {
    try {
      const saved = localStorage.getItem("schemelens_v32_auth_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const signInUser = async (params: {
    identifier: string;
    name: string;
    method: "mobile" | "email";
  }) => {
    const newUser: AuthenticatedCitizenUser = {
      identifier: params.identifier,
      name: params.name,
      method: params.method,
      signedInAt: new Date().toISOString(),
    };
    setAuthUser(newUser);
    updateProfileFields({ fullName: params.name });
    try {
      localStorage.setItem("schemelens_v32_auth_user", JSON.stringify(newUser));
    } catch {
      // ignore
    }
  };

  const signOutUser = () => {
    setAuthUser(null);
    try {
      localStorage.removeItem("schemelens_v32_auth_user");
    } catch {
      // ignore
    }
  };

  const markFindSchemeCompleted = () => {
    setHasCompletedFindScheme(true);
  };

  const toggleCompareScheme = (slug: string) => {
    setComparedSchemeSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), slug];
      }
      return [...prev, slug];
    });
  };

  const clearComparedSchemes = () => {
    setComparedSchemeSlugs([]);
    setIsCompareModalOpen(false);
  };
  const [hasPreparedReferral, setHasPreparedReferral] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("schemelens_v32_referral_prepared") === "true";
    } catch {
      return false;
    }
  });

  const markReferralPrepared = () => {
    setHasPreparedReferral(true);
    try {
      sessionStorage.setItem("schemelens_v32_referral_prepared", "true");
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    getAuthenticatedGuestUid().then(setGuestUid);
    listOwnConsents().then(setConsents);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem("schemelens_v32_active_profile", JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem("schemelens_v32_schemes_v5", JSON.stringify(schemes));
    } catch {
      // ignore
    }
  }, [schemes]);

  const updateProfileFields = (patch: Partial<ApplicantProfile>, sourceTag?: string) => {
    setProfile((prev) => ({
      ...prev,
      ...patch,
      isSamplePersona: patch.isSamplePersona ?? prev.isSamplePersona,
    }));
    if (sourceTag) {
      setFieldSources((prev) => {
        const next = { ...prev };
        Object.keys(patch).forEach((k) => {
          next[k] = sourceTag;
        });
        return next;
      });
    }
  };

  const loadSamplePersona = (personaId: string) => {
    const found = SAMPLE_PERSONAS.find((p) => p.id === personaId);
    if (!found) return;
    setProfile({ ...found.profile, isSamplePersona: true, samplePersonaId: found.id });
    setHasCompletedFindScheme(true);
    const tags: Record<string, string> = {};
    Object.keys(found.profile).forEach((k) => {
      tags[k] = "SAMPLE Persona";
    });
    setFieldSources(tags);
  };

  const clearSampleMode = () => {
    setProfile((prev) => ({ ...prev, isSamplePersona: false, samplePersonaId: undefined }));
    setFieldSources({});
    setHasCompletedFindScheme(false);
  };

  const evaluatedResults = useMemo(() => {
    const all = evaluateAllSchemes(profile, schemes, {
      enableSuitabilityRanking,
      includeDemoSeeds: true,
    });
    const q = schemeSearchQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(({ scheme }) => {
      const hay = `${scheme.title.en} ${scheme.title.hi} ${scheme.summary.en} ${scheme.ministry} ${scheme.nodalAgency} ${scheme.slug} ${scheme.eligibleSectors.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [profile, schemes, enableSuitabilityRanking, schemeSearchQuery]);

  const selectedScheme = useMemo(
    () =>
      schemes.find((s) => s.slug === selectedSchemeSlug) ||
      evaluatedResults[0]?.scheme ||
      schemes[0],
    [schemes, selectedSchemeSlug, evaluatedResults]
  );

  const toggleDocumentChecked = (docId: string) => {
    setCheckedDocumentIds((prev) => ({ ...prev, [docId]: !prev[docId] }));
  };

  const hasStorageConsent = consents.some(
    (c) => c.purpose === "profile_storage" && c.revokedAt === null
  );
  const hasReferralConsent = consents.some(
    (c) => c.purpose === "partner_referral" && c.revokedAt === null
  );

  const grantAndSaveProfile = async (
    purposes: { storage: boolean; referral: boolean },
    lang: string
  ) => {
    let storageConsent = consents.find(
      (c) => c.purpose === "profile_storage" && c.revokedAt === null
    );
    if (purposes.storage && !storageConsent) {
      storageConsent = await grantPurposeConsent("profile_storage", lang);
    }
    if (purposes.referral && !hasReferralConsent) {
      await grantPurposeConsent("partner_referral", lang);
    }
    const updatedConsents = await listOwnConsents();
    setConsents(updatedConsents);

    if (storageConsent && !profile.isSamplePersona) {
      await saveConsentedProfile(profile as Record<string, unknown>, storageConsent.id);
    }
  };

  const deleteAllUserData = async () => {
    await withdrawConsentAndDeleteMyData();
    setConsents([]);
    setProfile(DEFAULT_PROFILE);
    setFieldSources({});
    setCheckedDocumentIds({});
    setHasPreparedReferral(false);
    setAuthUser(null);
    try {
      localStorage.removeItem("schemelens_v32_auth_user");
    } catch {
      // ignore
    }
  };

  const syncGovernmentSchemes = async (): Promise<GovernmentApiSyncResult> => {
    const { mergedSchemes, result } = await syncWithGovernmentOpenDataApi(schemes);
    setSchemes(mergedSchemes);
    return result;
  };

  const openApplicationModal = (scheme?: SchemeVersionRecord) => {
    setApplicationModalScheme(scheme || selectedScheme || schemes[0]);
  };

  const closeApplicationModal = () => {
    setApplicationModalScheme(null);
  };

  return (
    <JourneyContext.Provider
      value={{
        guestUid,
        authUser,
        isAuthModalOpen,
        setIsAuthModalOpen,
        signInUser,
        signOutUser,
        schemes,
        setSchemes,
        partners,
        profile,
        setProfile,
        updateProfileFields,
        fieldSources,
        loadSamplePersona,
        clearSampleMode,
        evaluatedResults,
        selectedSchemeSlug,
        setSelectedSchemeSlug,
        selectedScheme,
        checkedDocumentIds,
        toggleDocumentChecked,
        consents,
        hasStorageConsent,
        hasReferralConsent,
        grantAndSaveProfile,
        deleteAllUserData,
        enableSuitabilityRanking,
        setEnableSuitabilityRanking,
        hasPreparedReferral,
        markReferralPrepared,
        schemeSearchQuery,
        setSchemeSearchQuery,
        syncGovernmentSchemes,
        applicationModalScheme,
        openApplicationModal,
        closeApplicationModal,
        comparedSchemeSlugs,
        toggleCompareScheme,
        clearComparedSchemes,
        isCompareModalOpen,
        setIsCompareModalOpen,
        hasCompletedFindScheme,
        markFindSchemeCompleted,
      }}
    >
      {children}
    </JourneyContext.Provider>
  );
}

export function useJourney() {
  const ctx = useContext(JourneyContext);
  if (!ctx) throw new Error("useJourney must be used within JourneyProvider");
  return ctx;
}
