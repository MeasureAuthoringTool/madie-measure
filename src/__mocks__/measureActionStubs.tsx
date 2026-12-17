import * as React from "react";

// Stubs for the shared action-center components that live in @madie/madie-util.
// Spread into a test's inline `jest.mock("@madie/madie-util", ...)` factory —
// import as `mockMeasureActionStubs` (the mock* prefix satisfies jest hoisting).
export const exportMeasure = jest.fn();
export const downloadZipFile = jest.fn();
export const parseErrorMessageFromBlob = jest.fn();
export const generateTimestampedFileName = jest.fn(
  (baseName: string, extension: string) => `${baseName}_timestamp.${extension}`
);
export const REVIEW_STATUS_OPTIONS = ["Ready", "In Progress", "Complete"];
export const EXPORT_FAILURE_MESSAGE =
  "Unable to Export measure. Package could not be generated. Please try again and contact the Help Desk if the problem persists.";
export const getNewestMeasureInstance = jest.fn(
  (measures: any[]) => measures?.[0]
);
export const ExportAction = ({ onClick }: any) => {
  const [open, setOpen] = React.useState(false);
  return (
    <div>
      <button
        type="button"
        data-testid="export-action-btn"
        onClick={() => {
          setOpen(true);
        }}
      >
        Export
      </button>
      {open &&
        ["Executable Export", "Publishable Export"].map((type) => (
          <button
            key={type}
            type="button"
            data-testid={`${type.toLowerCase().replace(" ", "-")}-option`}
            onClick={() => onClick?.(type)}
          >
            {type}
          </button>
        ))}
    </div>
  );
};
export const ViewHRAction = ({ onClick }: any) => (
  <button data-testid="view-hr-action-btn" onClick={onClick}>
    View HR Action
  </button>
);
export const HistoryAction = ({ onClick }: any) => (
  <button data-testid="history-action-btn" onClick={onClick}>
    History Action
  </button>
);
export const CompareVersionsAction = ({ onClick }: any) => (
  <button data-testid="compare-versions-action-btn" onClick={onClick}>
    Compare Versions Action
  </button>
);
export const ChangeVersionAction = ({ measures, canEdit, onClick }: any) => (
  <button
    data-testid="change-version-action-btn"
    disabled={!canEdit || measures?.length !== 1}
    onClick={onClick}
  >
    Change Version #
  </button>
);
export const ChangeVersionDialog = ({
  measures,
  open,
  onClose,
  onSubmit,
  isSubmitting,
}: any) =>
  open ? (
    <div data-testid="change-version-dialog">
      {measures[0]?.measureName}
      <button data-testid="change-version-cancel-button" onClick={onClose}>
        Cancel
      </button>
      <button
        data-testid="change-version-save-button"
        disabled={!onSubmit || isSubmitting}
        onClick={() =>
          onSubmit &&
          onSubmit({
            measure: measures[0],
            inCorrectVersion: measures[0]?.version,
            draftVersion: "3.1.999",
            intendedFinalVersion: "3.3.000",
          })
        }
      >
        Save
      </button>
    </div>
  ) : null;
export const ExportDialog = ({ open }: any) =>
  open ? <div data-testid="export-dialog">Export Dialog</div> : null;
export const ExportIcon = () => <span data-testid="export-icon" />;
export const ViewHRModal = ({ open, onClose }: any) =>
  open ? (
    <div data-testid="view-human-readable-modal">
      View HR Modal
      <button data-testid="view-hr-close-btn" onClick={onClose}>
        Close
      </button>
    </div>
  ) : null;
export const ViewMeasureHistoryDialog = ({ open, onClose }: any) =>
  open ? (
    <div data-testid="view-measure-history-dialog">
      Measure History
      <button data-testid="view-history-close-btn" onClick={onClose}>
        Close
      </button>
    </div>
  ) : null;
export const CompareVersionsDialog = ({ open }: any) =>
  open ? (
    <div data-testid="compare-versions-dialog">Compare Versions</div>
  ) : null;
export const ShareAction = ({ measures, activeTab, onClick }: any) => {
  const options = activeTab === 1 ? ["Unshare"] : ["Share With", "Unshare"];
  return (
    <div>
      <button data-testid="share-action-btn" disabled={!measures?.length}>
        Share
      </button>
      {options.map((option: string) => (
        <div
          key={option}
          role="menuitem"
          tabIndex={0}
          onClick={() => onClick && onClick(option)}
        >
          {option}
        </div>
      ))}
    </div>
  );
};
export const ShareDialog = ({ open }: any) =>
  open ? <div data-testid="share-dialog">Share Dialog</div> : null;
export const TransferAction = ({ measures, onClick }: any) => (
  <button
    data-testid="transfer-action-btn"
    disabled={!measures?.length}
    onClick={() => onClick && onClick()}
  >
    Transfer
  </button>
);
export const TransferDialog = ({ open }: any) =>
  open ? <div data-testid="transfer-dialog">Transfer Dialog</div> : null;
export const ManageReviewDialog = ({ open }: any) =>
  open ? (
    <div data-testid="manage-review-dialog">Manage Review Dialog</div>
  ) : null;
