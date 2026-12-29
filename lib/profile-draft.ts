import { allOf, type ProfileInput } from "@/lib/profile-rules"

/** The sign-up answers so far. Without the photo, which is too big to keep here. */
export interface ProfileDraft {
  stepIndex: number
  answers: Partial<ProfileInput>
}

// Only in this tab, and gone when it closes, because a phone or computer may be shared.
const keyFor = (userId: string) => `bondii-profile-draft-${userId}`

export function readDraft(userId: string): ProfileDraft {
  try {
    const saved = sessionStorage.getItem(keyFor(userId))
    if (saved) {
      const draft: ProfileDraft = JSON.parse(saved)
      const { lookingFor } = draft.answers
      if (lookingFor) draft.answers.lookingFor = allOf(lookingFor)
      return draft
    }
  } catch {
    // Storage is turned off or unreadable, so start from the beginning.
  }
  return { stepIndex: 0, answers: {} }
}

export function saveDraft(userId: string, draft: ProfileDraft) {
  try {
    sessionStorage.setItem(keyFor(userId), JSON.stringify(draft))
  } catch {
    // Storage is turned off or full. Sign-up still works, only a refresh loses the answers.
  }
}

export function clearDraft(userId: string) {
  try {
    sessionStorage.removeItem(keyFor(userId))
  } catch {
    // Nothing was kept.
  }
}
