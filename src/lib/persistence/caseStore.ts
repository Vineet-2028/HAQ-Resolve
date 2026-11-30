import { SavedCaseSchema, type SavedCase } from "../intent/schema";
import type { CaseSnapshot } from "../workflow/types";

const STORAGE_KEY = "haq_resolve_saved_case_v2";

export function isStorageAvailable(): boolean {
  if (typeof window === "undefined" || !window.localStorage) {
    return false;
  }
  try {
    const testKey = "__haq_storage_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function saveCaseWithConsent(snapshot: CaseSnapshot): boolean {
  if (!isStorageAvailable() || !snapshot.savedConsentGiven) {
    return false;
  }

  try {
    const confirmedKeys: string[] = [];
    for (const [key, fact] of Object.entries(snapshot.facts)) {
      if (fact.status === "confirmed") {
        confirmedKeys.push(key);
      }
    }

    const payload: SavedCase = {
      schemaVersion: "3.0.0",
      caseId: snapshot.caseId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      issueCategory: snapshot.facts.issueCategory.value,
      beneficiaryRole: snapshot.facts.beneficiaryRole.value,
      district: snapshot.facts.district.value,
      delayMonths: snapshot.facts.delayMonths.value,
      delayMonthsUnknown: snapshot.facts.delayMonths.status === "explicitly_unknown",
      paymentStatusChecked: snapshot.facts.paymentStatusChecked.value,
      reportedPaymentOutcome: snapshot.facts.reportedPaymentOutcome.value,
      pensionScheme: snapshot.facts.pensionScheme.value,
      actionsAttempted: snapshot.facts.actionsAttempted.value,
      confirmedFactKeys: confirmedKeys,
      guidancePath: snapshot.guidancePath,
      step: snapshot.step,
      responseLanguage: snapshot.responseLanguage ?? "hindi",
      assistance: snapshot.assistance,
    };

    const parsed = SavedCaseSchema.parse(payload);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedCase(): SavedCase | null {
  if (!isStorageAvailable()) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const json = JSON.parse(raw);
    const validated = SavedCaseSchema.safeParse(json);
    if (validated.success) {
      return validated.data;
    }
    // Incompatible or corrupt schema version -> safely remove
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

export function deleteSavedCase(): void {
  if (isStorageAvailable()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage deletion errors
    }
  }
}

export function hasSavedCase(): boolean {
  return loadSavedCase() !== null;
}
