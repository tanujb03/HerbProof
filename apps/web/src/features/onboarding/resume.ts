// Onboarding resume rule (P58 step 2): the first incomplete step, derived from what the server
// already holds (me + site.list + org.members + spec.list) plus two local "skipped/sent" marks for
// the steps that leave no trace when skipped (team invites, starter catalog).

export interface ResumeFacts {
  hasOrg: boolean;
  orgState: string | null;
  siteCount: number;
  memberCount: number;
  hasTemplateSpec: boolean;
  marks: OnboardingMarks;
}

export interface OnboardingMarks {
  team?: boolean;
  catalog?: boolean;
}

/** 0 org · 1 site · 2 team · 3 catalog · 4 done. */
export function firstIncompleteStep(f: ResumeFacts): 0 | 1 | 2 | 3 | 4 {
  if (!f.hasOrg || !f.orgState) return 0;
  if (f.siteCount === 0) return 1;
  if (f.memberCount <= 1 && !f.marks.team) return 2;
  if (!f.hasTemplateSpec && !f.marks.catalog) return 3;
  return 4;
}

const key = (orgId: string) => `hp.onboarding.${orgId}`;

export function readMarks(orgId: string | null): OnboardingMarks {
  if (!orgId) return {};
  try {
    const raw = localStorage.getItem(key(orgId));
    return raw ? (JSON.parse(raw) as OnboardingMarks) : {};
  } catch {
    return {};
  }
}

export function writeMark(orgId: string, mark: keyof OnboardingMarks): void {
  try {
    localStorage.setItem(key(orgId), JSON.stringify({ ...readMarks(orgId), [mark]: true }));
  } catch {
    // Private mode: the step simply shows again next time.
  }
}
