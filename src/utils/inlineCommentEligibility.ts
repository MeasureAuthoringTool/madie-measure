import { ReviewStatus } from "@madie/madie-models";

// A measure/library is "in the review process" while it sits in one of these
// review states.
export const REVIEW_IN_PROCESS_STATUSES: string[] = [
  ReviewStatus.READY_FOR_REVIEW,
  ReviewStatus.IN_PROGRESS,
  ReviewStatus.COMPLETE,
];

export interface InlineCommentEligibilityArgs {
  // The user can take part in the review at all: Commenting feature flag is on
  // and they either have edit access or the MADiE-Reviewer role.
  canViewReviewComments?: boolean;
  reviewStatus?: string | null;
  hasComments?: boolean;
}

/**
 * Whether the CQL Editor should offer the Add Comment hover state: the user
 * can take part in the review AND the measure/library is in the review
 * process, or was previously and still carries comments.
 */
export const canAddInlineComments = ({
  canViewReviewComments,
  reviewStatus,
  hasComments,
}: InlineCommentEligibilityArgs): boolean =>
  Boolean(canViewReviewComments) &&
  (REVIEW_IN_PROCESS_STATUSES.includes(reviewStatus ?? "") ||
    Boolean(hasComments));
