import { ReviewStatus } from "@madie/madie-models";
import { canAddInlineComments } from "./inlineCommentEligibility";

describe("canAddInlineComments", () => {
  it.each([
    ReviewStatus.READY_FOR_REVIEW,
    ReviewStatus.IN_PROGRESS,
    ReviewStatus.COMPLETE,
  ])("is true while the review is in process (%s)", (reviewStatus) => {
    expect(
      canAddInlineComments({
        canViewReviewComments: true,
        reviewStatus,
      })
    ).toBe(true);
  });

  it("is true when the review is not ready but comments already exist", () => {
    expect(
      canAddInlineComments({
        canViewReviewComments: true,
        reviewStatus: ReviewStatus.NOT_READY_FOR_REVIEW,
        hasComments: true,
      })
    ).toBe(true);
  });

  it.each([ReviewStatus.NOT_READY_FOR_REVIEW, null, undefined, ""])(
    "is false outside the review process (%s) without comments",
    (reviewStatus) => {
      expect(
        canAddInlineComments({
          canViewReviewComments: true,
          reviewStatus,
          hasComments: false,
        })
      ).toBe(false);
    }
  );

  it("is false for a user who cannot take part in the review", () => {
    expect(
      canAddInlineComments({
        canViewReviewComments: false,
        reviewStatus: ReviewStatus.IN_PROGRESS,
        hasComments: true,
      })
    ).toBe(false);
  });

  it("is false when eligibility is not supplied", () => {
    expect(canAddInlineComments({})).toBe(false);
  });
});
