import React, { useEffect, useMemo, useState, Suspense, useRef } from "react";
import {
  useBlocker,
  Route,
  Routes,
  useParams,
  useNavigate,
  useLocation,
} from "react-router-dom";

import "styled-components/macro";
import EditMeasureNav from "./EditMeasureNav";
import MeasureDetails from "./details/MeasureDetails";
import MeasureEditor from "./editor/MeasureEditor";
import { Measure, Model } from "@madie/madie-models";
import { canAddInlineComments } from "../../utils/inlineCommentEligibility";

import {
  measureStore,
  routeHandlerStore,
  useMeasureServiceApi,
  useReviewComments,
  checkUserCanEdit,
  useFeatureFlags,
  useUserRoles,
  useOktaTokens,
  ExportDialog,
  ViewHRModal,
  ViewMeasureHistoryDialog,
  exportMeasure,
  ShareDialog,
  TransferDialog,
  validateCompositeMeasure,
  getCompositeValidationErrors,
  ManageReviewDialog,
  shouldShowReviewCommentLink,
  CommentsFlyoutPanel,
  useOwnerName,
  ReviewCommentLink,
  countComments,
  countUnreadComments,
  MadieAlert,
  MinimizedAlertsProvider,
  MinimizedAlertsControl,
} from "@madie/madie-util";
import CreateVersionDialog from "../common/createVersionDialog/CreateVersionDialog";
import InvalidTestCaseDialog from "../common/invalidTestCaseDialog/InvalidTestCaseDialog";

import versionErrorHelper from "../../utils/versionErrorHelper";

import getLibraryNameErrors from "../measureLanding/measureList/versioningErrorDialog/getLibraryNameErrors";
import VersioningErrorDialog from "../measureLanding/measureList/versioningErrorDialog/VersioningErrorDialog";
import {
  Toast,
  MadieDeleteDialog,
  MadieDiscardDialog,
  MadieSpinner,
} from "@madie/madie-design-system/dist/react";
import NotFound from "../notfound/NotFound";
import ReviewInfo from "./reviewInfo/ReviewInfo";
import "./EditMeasure.scss";
import PopulationCriteriaWrapper from "./populationCriteria/PopulationCriteriaWrapper";

import DraftMeasureDialog from "../common/draftMeasureDialog/DraftMeasureDialog";

import TestCases from "./testCases/TestCases";
import { AxiosResponse } from "axios";
import ReviewDialog from "../common/reviewDialog/ReviewDialog";
import StatusHandler, { INITIAL_STATUS_HANDLER } from "./editor/StatusHandler";
import {
  getCommentSectionLocation,
  getCommentSections,
  getCommentSectionRoute,
} from "./comments/CommentUtils";

const OBJECT_ID_REGEX = /\/[a-f0-9]{24}/g;

export interface RouteHandlerState {
  canTravel: boolean;
  pendingRoute: string;
}

export default function EditMeasure() {
  const { measureId } = useParams();
  return (
    <MinimizedAlertsProvider key={measureId}>
      <EditMeasureContent />
    </MinimizedAlertsProvider>
  );
}

function EditMeasureContent() {
  const { measureId } = useParams();
  const measureServiceApi = useMeasureServiceApi();
  const { updateMeasure } = measureStore;
  const [loading, setLoading] = useState<boolean>(true);
  let navigate = useNavigate();
  const location = useLocation();
  const [currentMeasureId, setCurrentMeasureId] = useState<string | undefined>(
    measureId
  );
  const userRoles = useUserRoles();
  const featureFlags = useFeatureFlags();

  // Required by every single spa application that has internal routing
  // This will block user from navigating inside madie-measure when the current form is dirty
  const { updateRouteHandlerState } = routeHandlerStore;
  const [routeHandlerState, setRouteHandlerState] = useState<RouteHandlerState>(
    routeHandlerStore.state
  );
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  useEffect(() => {
    const subscription = routeHandlerStore.subscribe(setRouteHandlerState);
    return () => {
      subscription.unsubscribe();
    };
  }, []);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (
      !routeHandlerState?.canTravel &&
      currentLocation.pathname !== nextLocation.pathname
    ) {
      setDialogOpen(true);
      return true;
    }
    setDialogOpen(false);
    return false;
  });
  const onContinue = () => {
    setDialogOpen(false);
    updateRouteHandlerState({
      canTravel: true,
      pendingRoute: "",
    });
    blocker.proceed();
  };
  const onClose = () => {
    setDialogOpen(false);
    blocker.reset();
  };

  useEffect(() => {
    if (measureId && measureId !== currentMeasureId) {
      setLoading(true);
      setCurrentMeasureId(measureId);
    }
  }, [measureId, currentMeasureId]);

  useEffect(() => {
    if (currentMeasureId) {
      loadMeasure();
    }
  }, [currentMeasureId]);

  const loadMeasure = () => {
    if (!currentMeasureId) {
      return;
    }
    measureServiceApi
      .fetchMeasure(currentMeasureId)
      .then((value: Measure) => {
        updateMeasure(value);
        setLoading(false);
      })
      .catch((err) => {
        if (err.toString().includes("404")) {
          navigate("/404");
        }
      });
  };

  // Delete utilities
  const [deleteOpen, setDeleteOpen] = useState<boolean>(false);
  const [shareDialog, setShareDialog] = useState({ open: false, option: "" });
  const [createVersionDialog, setCreateVersionDialog] = useState({
    open: false,
    measureId: "",
  });
  const [draftMeasureDialog, setDraftMeasureDialog] = useState({
    open: false,
  });
  const [viewHumanReadableModal, setViewHumanReadableModal] = useState({
    open: false,
    measureId: "",
  });
  const [transferDialog, setTransferDialog] = useState({
    open: false,
    measures: [],
    isAdminTransfer: false,
  });
  const [viewMeasureHistoryDialog, setViewMeasureHistoryDialog] =
    useState(false);
  const [reviewDialog, setReviewDialog] = useState({
    open: false,
  });

  const [versionHelperText, setVersionHelperText] = useState("");
  const [invalidTestCaseOpen, setInvalidTestCaseOpen] =
    useState<boolean>(false);
  const [versionErrorDialogOpen, setVersionErrorDialogOpen] =
    useState<boolean>(false);
  const [versionErrors, setVersionErrors] = useState<string[]>([]);
  const [versionType, setVersionType] = useState<string>(null);
  const [toastOpen, setToastOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>("");
  const [toastType, setToastType] = useState<string>("danger");
  const [statusHandler, setStatusHandler] = useState(INITIAL_STATUS_HANDLER);
  const [measure, setMeasure] = useState<any>(measureStore.state);
  const [commentsPanelOpen, setCommentsPanelOpen] = useState(false);
  const showErrorToast = (message: string) => {
    setToastType("danger");
    setToastMessage(message);
    setToastOpen(true);
  };
  const {
    review: measureReview,
    comments: reviewComments,
    addComment,
    updateComment,
    deleteComment,
    addReply,
    updateReply,
    deleteReply,
    reloadReview,
    markCommentsRead,
    hasUnreadReviewNote,
    markReviewNoteRead,
  } = useReviewComments("measure", measure?.id, showErrorToast);

  const [downloadState, setDownloadState] = useState(null);
  const [failureMessage, setFailureMessage] = useState(null);
  const abortController = useRef(null);
  // Holds the ref to any redirect (transfer/delete/draft)
  // so it can be cleared on unmount and never fires navigate() on an unmounted
  // component (which would also leak the timer across tests).
  const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, []);

  const measureCanEdit: boolean = checkUserCanEdit(
    measure?.measureSet?.owner,
    measure?.measureSet?.acls,
    measure?.measureMetaData?.draft
  );

  const measureCanReview: boolean = checkUserCanEdit(
    measure?.measureSet?.owner,
    measure?.measureSet?.acls
  );

  const { getUserName } = useOktaTokens();
  const userName = getUserName();
  const commentAuthorName = useOwnerName(userName);
  const measureLockedBy =
    measure?.measureLock?.lockedBy?.toLowerCase() !== userName.toLowerCase()
      ? measure?.measureLock?.lockedBy
      : undefined;

  useEffect(() => {
    const deleteListener = () => {
      setDeleteOpen(true);
    };
    window.addEventListener("delete-measure", deleteListener, false);
    return () => {
      window.removeEventListener("delete-measure", deleteListener, false);
    };
  }, []);

  useEffect(() => {
    const shareListener = () => {
      setShareDialog({
        open: true,
        option: "Share With",
      });
    };
    window.addEventListener("share-measure", shareListener, {
      passive: true,
    });
    return () => {
      window.removeEventListener("share-measure", shareListener);
    };
  }, []);

  useEffect(() => {
    const unshareListener = () => {
      setShareDialog({
        open: true,
        option: "Unshare",
      });
    };
    window.addEventListener("unshare-measure", unshareListener, {
      passive: true,
    });
    return () => {
      window.removeEventListener("unshare-measure", unshareListener);
    };
  }, []);

  useEffect(() => {
    const unshareFromMeListener = () => {
      setShareDialog({
        open: true,
        option: "UnshareFromMe",
      });
    };
    window.addEventListener("unshare-measure-from-me", unshareFromMeListener, {
      passive: true,
    });
    return () => {
      window.removeEventListener(
        "unshare-measure-from-me",
        unshareFromMeListener
      );
    };
  }, []);

  useEffect(() => {
    const versionListener = () => {
      setCreateVersionDialog({
        open: true,
        measureId: measure?.id,
      });
    };
    window.addEventListener("version-measure", versionListener, {
      passive: true,
    });
    return () => {
      window.removeEventListener("version-measure", versionListener);
    };
  }, []); // only mount and unmount on initial render

  useEffect(() => {
    const draftListener = () => {
      setDraftMeasureDialog({
        open: true,
      });
    };
    window.addEventListener("draft-measure", draftListener, false);
    return () => {
      window.removeEventListener("draft-measure", draftListener, false);
    };
  }, []);

  useEffect(() => {
    const transferListener = () => {
      // Check if user is admin and doesn't own the measure
      const isOwner = checkUserCanEdit(measure?.measureSet?.owner, []);
      const isAdminTransfer = userRoles?.isAdmin && !isOwner;
      setTransferDialog({
        open: true,
        measures: [measure],
        isAdminTransfer: isAdminTransfer,
      });
    };
    window.addEventListener("transfer-measure", transferListener, false);
    return () => {
      window.removeEventListener("transfer-measure", transferListener, false);
    };
  }, [measure, userRoles]);

  useEffect(() => {
    const cloneListener = () => {
      setLoading(true);
      measureServiceApi
        .cloneMeasure(measure?.id)
        .then(() => {
          setLoading(false);
          setToastType("success");
          setToastMessage(
            "Measure successfully cloned. Redirecting to Owned Measures..."
          );
          setToastOpen(true);

          redirectTimeoutRef.current = setTimeout(() => {
            navigate("/measures?tab=0&page=1");
          }, 2000);
        })
        .catch((error) => {
          setLoading(false);
          setToastType("danger");
          setToastMessage(
            error?.response?.data?.message ||
              "An error occurred, please try again. If the error persists, please contact the help desk."
          );
          setToastOpen(true);
        });
    };
    window.addEventListener("clone-measure", cloneListener, false);
    return () => {
      window.removeEventListener("clone-measure", cloneListener, false);
    };
  }, [measure, measureServiceApi, navigate]);

  useEffect(() => {
    const subscription = measureStore.subscribe(setMeasure);
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const exportListener = async (event: CustomEvent) => {
      if (event instanceof CustomEvent && event.detail) {
        const { elmErrorSeverity, bundleType } = event.detail;
        try {
          const measure = await measureServiceApi.fetchMeasure(measureId);
          await exportMeasure(
            setFailureMessage,
            setDownloadState,
            abortController,
            measure,
            measureServiceApi,
            setToastOpen,
            setToastType,
            setToastMessage,
            elmErrorSeverity,
            bundleType
          );
        } catch (error) {
          console.error("Error fetching measure:", error);
          setFailureMessage("Failed to fetch measure");
        }
      }
    };
    window.addEventListener("export-measure", exportListener, false);
    return () => {
      window.removeEventListener("export-measure", exportListener, false);
    };
  }, [
    measureId,
    setFailureMessage,
    setDownloadState,
    abortController,
    measureServiceApi,
    setToastOpen,
    setToastType,
    setToastMessage,
  ]);

  useEffect(() => {
    const viewHRListener = () => {
      setViewHumanReadableModal({
        open: true,
        measureId: measure?.id,
      });
    };
    window.addEventListener("view-humanreadable", viewHRListener, {
      passive: true,
    });
    return () => {
      window.removeEventListener("view-humanreadable", viewHRListener);
    };
  }, []);

  useEffect(() => {
    const viewMeasureHistoryListener = () => {
      setViewMeasureHistoryDialog(true);
    };
    window.addEventListener(
      "view-measure-history",
      viewMeasureHistoryListener,
      {
        passive: true,
      }
    );
    return () => {
      window.removeEventListener(
        "view-measure-history",
        viewMeasureHistoryListener
      );
    };
  }, []);

  useEffect(() => {
    const reviewMeasureListener = () => {
      setReviewDialog({
        open: true,
      });
    };
    window.addEventListener("review-measure", reviewMeasureListener, {
      passive: true,
    });
    return () => {
      window.removeEventListener("review-measure", reviewMeasureListener);
    };
  }, []);

  // whenever measureID changes we need to update all pagination items except for limit which should be retained as a user preference
  useEffect(() => {
    return () => {
      const testCasePageOptions = JSON.parse(
        window.localStorage.getItem("testCasesPageOptions")
      );
      localStorage.setItem(
        "testCasesPageOptions",
        JSON.stringify({
          page: 0,
          limit: testCasePageOptions?.limit ? testCasePageOptions?.limit : 10,
          filter: "",
          search: "",
        })
      );
    };
  }, [currentMeasureId]);

  const handleCreateVersionError = (error) => {
    const errorData = error?.response;
    const message = errorData?.data?.message;

    // the server re-runs the composite validations, so list its failures the
    // same way the client side check does
    const compositeErrors = getCompositeValidationErrors(message);
    if (compositeErrors.length > 0) {
      showVersionErrors(compositeErrors);
      return;
    }

    setToastOpen(true);
    setLoading(false);
    if (errorData?.status === 400) {
      setToastMessage("Requested measure cannot be versioned");
    } else if (errorData?.status === 403) {
      setToastMessage("User is unauthorized to create a version");
    } else if (errorData?.status === 423) {
      setToastMessage(`${errorData?.data?.message}`);
    } else {
      setToastMessage(
        message ||
          "Requested operation could not be completed. Please contact the Help Desk."
      );
    }

    if (message) {
      setVersionHelperText(versionErrorHelper(message));
    }
  };

  const handleDialogClose = () => {
    setInvalidTestCaseOpen(false);
    setVersionErrorDialogOpen(false);
    setVersionErrors([]);
    setCreateVersionDialog({
      open: false,
      measureId: "",
    });
    setDraftMeasureDialog({
      open: false,
    });
    setVersionHelperText("");
    setViewHumanReadableModal({
      open: false,
      measureId: "",
    });
    setTransferDialog({
      open: false,
      measures: [],
      isAdminTransfer: false,
    });
    setViewMeasureHistoryDialog(false);
    setReviewDialog({
      open: false,
    });
  };

  const handleReviewDialogClose = () => {
    setReviewDialog({
      open: false,
    });
  };

  const handleShareDialogClose = () => {
    setShareDialog({
      open: false,
      option: "",
    });
  };

  const handleShareDialogSave = ({
    toastType = "danger",
    toastMessage = "",
    toastOpen = false,
  } = {}) => {
    handleShareDialogClose();
    handleToast(toastType, toastMessage, toastOpen);
  };

  const createVersion = (versionType: string) => {
    setLoading(true);
    measureServiceApi
      .createVersion(measure.id, versionType)
      .then((response: AxiosResponse<Measure>) => {
        handleDialogClose();
        setToastOpen(true);
        setToastType("success");
        setLoading(false);
        setToastMessage("New version of measure is Successfully created");
        updateMeasure(response.data);
      })
      .catch((error) => {
        handleCreateVersionError(error);
      });
  };
  // given a version and target, check if possible
  const checkCreateVersion = async (versionType: string) => {
    setLoading(true);
    if (
      versionType !== "major" &&
      versionType !== "minor" &&
      versionType !== "patch"
    ) {
      setCreateVersionDialog({
        open: true,
        measureId: measure.id,
      });
      setLoading(false);
    } else {
      measureServiceApi
        .checkValidVersion(measure.id, versionType)
        .then((successResponse) => {
          setLoading(false);
          // if we get a 202, we have invalid test cases, but no other issues so we can create it
          if (successResponse?.status === 202) {
            setVersionType(versionType);
            setInvalidTestCaseOpen(true);
          }
          // we assume standard 200 success case, we create the version
          else {
            createVersion(versionType);
          }
        })
        .catch((error) => {
          handleCreateVersionError(error);
          setLoading(false);
        });
    }
  };

  const showVersionErrors = (errors: string[]) => {
    setLoading(false);
    setVersionErrors(errors);
    setVersionErrorDialogOpen(true);
    setCreateVersionDialog((prevState) => ({
      ...prevState,
      open: false,
    }));
  };

  const handleVersionSubmit = async (versionType: string) => {
    setLoading(true);
    try {
      const result = await measureServiceApi?.fetchMeasure(measure.id);
      if (result) {
        const versionErrors = [
          ...getLibraryNameErrors(result.cqlLibraryName, result.model as Model),
          ...(await validateCompositeMeasure(result, measureServiceApi)),
        ];
        if (versionErrors.length > 0) {
          showVersionErrors(versionErrors);
          return;
        }
        checkCreateVersion(versionType);
      }
    } catch (e) {
      setToastMessage(
        "An error occurred, please try again. If the error persists, please contact the help desk."
      );
      setLoading(false);
    }
  };
  const draftMeasure = async (measureName: string, model: Model) => {
    setLoading(true);
    measureServiceApi
      .draftMeasure(measure.id, model, measureName)
      .then((response) => {
        setLoading(false);
        // remove the old ids from url and split urls into parts
        // e.g. /measures/673f9da22d51c65a00afb8a2/edit/test-cases/list-page/673f9da22d51c65a00afb89f
        const routeParts = location.pathname
          .replace(OBJECT_ID_REGEX, "")
          .split("/edit");
        // results into ["/measures", "/test-cases/list-page"]
        const subRoute = routeParts.length > 1 ? routeParts[1] : "";
        handleDialogClose();
        setToastOpen(true);
        setToastType("success");
        setToastMessage("New draft created successfully.");
        setCurrentMeasureId(response.data.id);
        redirectTimeoutRef.current = setTimeout(() => {
          navigate(`/measures/${response.data.id}/edit${subRoute}`);
        }, 3000);
      })
      .catch((error) => {
        setLoading(false);
        const errorOb = error?.response?.data;
        setToastOpen(true);
        if (errorOb?.message) {
          setToastMessage(errorOb.message);
        } else {
          setToastMessage(
            "An error occurred, please try again. If the error persists, please contact the help desk."
          );
        }
      });
  };
  const deleteMeasure = async () => {
    const deletedMeasure: Measure = { ...measure, active: false };
    try {
      const result = await measureServiceApi.deleteMeasure(deletedMeasure.id);
      if (result.status === 200) {
        handleToast("success", "Measure successfully deleted", true);
        redirectTimeoutRef.current = setTimeout(() => {
          navigate("/measures");
        }, 1000);
      }
    } catch (e) {
      if (e?.response?.data) {
        console.error(e);
        const { message } = e.response.data;
        handleToast("danger", `${message}`, true);
        setDeleteOpen(false);
      } else {
        handleToast("danger", e.toString(), true);
        setDeleteOpen(false);
      }
    }
  };

  const handleTransferDialogClose = ({
    toastType = "danger",
    toastMessage = "",
    toastOpen = false,
  } = {}) => {
    handleDialogClose();
    handleToast(toastType, toastMessage, toastOpen);

    if (toastType === "success") {
      redirectTimeoutRef.current = setTimeout(() => {
        navigate("/measures");
      }, 1000);
    }
  };

  const onToastClose = () => {
    setToastType("danger");
    setToastMessage("");
    setToastOpen(false);
  };
  const handleToast = (type, message, open) => {
    setToastType(type);
    setToastMessage(message);
    setToastOpen(open);
  };
  const handleContinueDialog = () => {
    setDownloadState(null);
    setFailureMessage(null);
  };
  const handleHumanReadableDialog = () => {
    setViewHumanReadableModal({
      open: false,
      measureId: "",
    });
  };
  const handleCancelDialog = () => {
    abortController.current && abortController.current.abort();
    handleContinueDialog();
  };
  // At this time it appears only possible to have a single error at a time because of the way state is updated.
  const [errorMessage, setErrorMessage] = useState<string>("");
  const isQDM = measure?.model?.includes("QDM");
  const showReviewCommentLink = shouldShowReviewCommentLink({
    commentingEnabled: Boolean(featureFlags?.Commenting),
    currentUser: userName,
    canEdit: measureCanReview,
    reviewStatus: measureReview?.status,
    hasReviewerRole: Boolean(userRoles?.isReviewer),
    assignedReviewers: measureReview?.reviewers,
    hasComments: reviewComments.length > 0,
  });
  // The CQL Editor's Add Comment hover state follows the same user
  // eligibility as the Comments link, and additionally requires the measure to
  // be in the review process (or to have been, and still carry comments).
  const inlineCommentsEnabled = canAddInlineComments({
    canViewReviewComments: showReviewCommentLink,
    reviewStatus: measureReview?.status,
    hasComments: reviewComments.length > 0,
  });
  // Review carries a ready-for-review note once the measure is marked
  const hasReviewNote = Boolean(measureReview?.markedForReviewAt);

  const commentLocation = useMemo(
    () => getCommentSectionLocation(location.pathname, measure),
    [location.pathname, measure]
  );
  const commentSections = useMemo(() => getCommentSections(measure), [measure]);

  return (
    <div data-testid="editMeasure">
      {loading ? (
        <div data-testid="loading">
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <MadieSpinner style={{ height: 50, width: 50 }} />
          </div>
        </div>
      ) : (
        <>
          <div style={{ marginTop: "-48px" }} className="mm:relative">
            <div className="edit-measure-header">
              <EditMeasureNav isQDM={isQDM} />
              <div className="edit-measure-header-actions">
                {showReviewCommentLink && (
                  <ReviewCommentLink
                    onClick={() => setCommentsPanelOpen(true)}
                    commentCount={countComments(reviewComments, hasReviewNote)}
                    unreadCount={countUnreadComments(
                      reviewComments,
                      userName,
                      hasUnreadReviewNote
                    )}
                  />
                )}
                <MinimizedAlertsControl />
              </div>
            </div>
            <div
              style={{
                marginLeft: "2rem",
                marginRight: "2rem",
                marginTop: 16,
              }}
            >
              {errorMessage && (
                <MadieAlert
                  type="error"
                  content={
                    <>
                      <h5 className="mm:py-1">Error found</h5>
                      <p data-testid="edit-measure-alert">{errorMessage}</p>
                    </>
                  }
                  canClose={false}
                  copyButton={true}
                />
              )}

              <StatusHandler {...statusHandler} />
            </div>
            <Routes>
              {/* root nav links with wild card operators. We always want these displayed regardless of deeper navigation */}
              <Route
                path="/details/*"
                element={
                  <MeasureDetails
                    setErrorMessage={setErrorMessage}
                    isQDM={isQDM}
                    measureCanEdit={measureCanEdit}
                    measureLockedBy={measureLockedBy}
                  />
                }
              />
              <Route
                path={`/cql-editor`}
                element={
                  <MeasureEditor
                    measureCanEdit={measureCanEdit}
                    measureLockedBy={measureLockedBy}
                    inlineCommentsEnabled={inlineCommentsEnabled}
                  />
                }
              />
              <Route
                path={`/test-cases/*`}
                element={
                  <Suspense fallback={<div>loading</div>}>
                    <TestCases />
                  </Suspense>
                }
              />
              <Route
                path={`/groups/:groupNumber`}
                element={
                  <PopulationCriteriaWrapper
                    measureCanEdit={measureCanEdit}
                    measureLockedBy={measureLockedBy}
                    displayLockedMeasurePopup={isQDM ? false : true}
                  />
                }
              />
              <Route
                path={`/supplemental-data`}
                element={
                  <PopulationCriteriaWrapper
                    measureCanEdit={measureCanEdit && !measureLockedBy}
                  />
                }
              />
              <Route
                path={`/risk-adjustment`}
                element={
                  <PopulationCriteriaWrapper
                    measureCanEdit={measureCanEdit && !measureLockedBy}
                  />
                }
              />
              <Route
                path={`/base-configuration`}
                element={
                  <PopulationCriteriaWrapper
                    measureCanEdit={measureCanEdit}
                    measureLockedBy={measureLockedBy}
                  />
                }
              />
              <Route
                path={`/reporting`}
                element={
                  <PopulationCriteriaWrapper
                    measureCanEdit={measureCanEdit && !measureLockedBy}
                  />
                }
              />
              <Route path={`/review-info`} element={<ReviewInfo />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
          <MadieDeleteDialog
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            onContinue={deleteMeasure}
            dialogTitle="Delete Measure"
            statement
            customDialogBody={
              <>
                Are you sure you want to delete draft of{" "}
                <span className="strong">{measure?.measureName}</span>
              </>
            }
          />

          <ShareDialog
            measures={[measure]}
            open={shareDialog.open}
            option={shareDialog.option}
            onClose={handleShareDialogClose}
            onSave={handleShareDialogSave}
            isAdmin={userRoles?.isAdmin}
          />

          <InvalidTestCaseDialog
            open={invalidTestCaseOpen}
            onContinue={createVersion}
            onClose={handleDialogClose}
            versionType={versionType}
            loading={loading}
          />
          <VersioningErrorDialog
            open={versionErrorDialogOpen}
            onClose={handleDialogClose}
            measureName={measure?.measureName}
            errors={versionErrors}
          />
          <DraftMeasureDialog
            open={draftMeasureDialog.open}
            onClose={handleDialogClose}
            onSubmit={draftMeasure}
            loading={loading}
            measure={measure}
          />
          <CreateVersionDialog
            currentVersion={measure?.version}
            open={createVersionDialog.open}
            onClose={handleDialogClose}
            onSubmit={handleVersionSubmit}
            versionHelperText={versionHelperText}
            loading={loading}
            measureId={measure?.id}
          />
          <ExportDialog
            failureMessage={failureMessage}
            measureName={measure?.measureName}
            downloadState={downloadState}
            open={Boolean(downloadState)}
            handleContinueDialog={handleContinueDialog}
            handleCancelDialog={handleCancelDialog}
          />
          <ViewHRModal
            measureId={measure?.id}
            onClose={handleDialogClose}
            exportMeasure={handleHumanReadableDialog}
            open={viewHumanReadableModal.open}
          />
          <TransferDialog
            measures={[measure]}
            open={transferDialog.open}
            onClose={handleTransferDialogClose}
            setStatusHandler={setStatusHandler}
            isAdminTransfer={transferDialog.isAdminTransfer}
          />
          <ViewMeasureHistoryDialog
            measures={[measure]}
            open={viewMeasureHistoryDialog}
            onClose={handleDialogClose}
          />
          {userRoles?.isReviewer ? (
            <ManageReviewDialog
              open={reviewDialog.open}
              entityType="measure"
              entityId={measure?.id}
              entitySetId={measure?.measureSetId}
              onClose={handleReviewDialogClose}
            />
          ) : (
            <ReviewDialog
              open={reviewDialog.open}
              measure={measure}
              onClose={handleReviewDialogClose}
            />
          )}
          <Toast
            toastKey="measure-information-toast"
            aria-live="polite"
            toastType={toastType}
            testId={
              toastType === "danger"
                ? "edit-measure-information-generic-error-text"
                : "edit-measure-information-success-text"
            }
            closeButtonProps={{
              "data-testid": "close-error-button",
            }}
            open={toastOpen}
            message={toastMessage}
            onClose={onToastClose}
            autoHideDuration={6000}
          />
          <MadieDiscardDialog
            open={dialogOpen}
            onContinue={onContinue}
            onClose={onClose}
          />
          <CommentsFlyoutPanel
            open={commentsPanelOpen}
            onClose={() => setCommentsPanelOpen(false)}
            entityType="measure"
            sections={commentSections}
            comments={reviewComments}
            currentUserName={commentAuthorName}
            currentUserId={userName}
            onAddComment={addComment}
            onUpdateComment={updateComment}
            onDeleteComment={deleteComment}
            onAddReply={addReply}
            onOpen={reloadReview}
            onMarkCommentsRead={markCommentsRead}
            reviewNoteUnread={hasUnreadReviewNote}
            onMarkReviewNoteRead={markReviewNoteRead}
            onUpdateReply={updateReply}
            onDeleteReply={deleteReply}
            activeSection={commentLocation}
            onNavigateToSection={(target) => {
              const route = getCommentSectionRoute(target, measure);
              if (!route) {
                showErrorToast(
                  "The screen associated with this comment is no longer available."
                );
                return;
              }
              const destination = `/measures/${measureId}/edit/${route}`;
              if (location.pathname.replace(/\/+$/, "") !== destination) {
                navigate(destination);
              }
            }}
            markedForReviewBy={measureReview?.markedForReviewBy}
            markedForReviewAt={measureReview?.markedForReviewAt}
          />
        </>
      )}
    </div>
  );
}
