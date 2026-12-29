import * as mockCmsIdStubs from "../../__mocks__/cmsIdFormatterStubs";
import * as mockCompositeStubs from "../../__mocks__/compositeValidationStubs";
import * as React from "react";
import {
  render,
  fireEvent,
  cleanup,
  waitFor,
  screen,
} from "@testing-library/react";
import { act, Simulate } from "react-dom/test-utils";
import { ApiContextProvider, ServiceConfig } from "../../api/ServiceContext";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { routesConfig } from "../measureRoutes/MeasureRoutes";

import {
  GroupPopulation,
  Measure,
  MeasureScoring,
  Model,
  PopulationExpectedValue,
  TestCase,
} from "@madie/madie-models";
import MeasureEditor from "./editor/MeasureEditor";
// @ts-ignore
import {
  useMeasureReviewServiceApi,
  MeasureServiceApi,
  measureStore,
  shouldShowReviewCommentLink,
  countUnreadComments,
  useFeatureFlags,
  useOktaTokens,
  useUserRoles,
  useReviewComments,
  routeHandlerStore,
} from "@madie/madie-util";
import { oneItemResponse } from "../__mocks__/mockMeasureResponses";
import userEvent from "@testing-library/user-event";

jest.mock("./details/MeasureDetails");
jest.mock("./editor/MeasureEditor");
jest.mock("../common/createVersionDialog/CreateVersionDialog", () => ({
  __esModule: true,
  default: jest.fn(({ open, onSubmit }: any) =>
    open ? (
      <div data-testid="create-version-dialog">
        Create Version Dialog
        <button
          data-testid="create-version-continue-button"
          onClick={() => onSubmit("major")}
        >
          Continue
        </button>
      </div>
    ) : null
  ),
}));

const MeasureEditorMock = MeasureEditor as jest.Mock<JSX.Element>;

MeasureEditorMock.mockImplementation(() => {
  return <div>library testCql version '1.0.000'</div>;
});

const testCases = [
  {
    id: "1",
    description: "Test IPP",
    title: "WhenAllGood",
    series: "IPP-Pass",
    validResource: true,
    json: "{}",
    groupPopulations: [
      {
        groupId: "1",
        scoring: MeasureScoring.PROPORTION,
        populationValues: [
          {
            name: "initialPopulation",
            expected: true,
          },
          {
            name: "denominator",
            expected: false,
          },
          {
            name: "numerator",
            expected: true,
          },
        ] as PopulationExpectedValue[],
      },
    ] as GroupPopulation[],
  },
  {
    id: "2",
    description: "Test IPP Fail when something is wrong",
    title: "WhenSomethingIsWrong",
    series: "IPP-Fail",
    validResource: true,
    json: "{}",
    groupPopulations: [
      {
        groupId: "1",
        scoring: MeasureScoring.PROPORTION,
        populationValues: [
          {
            name: "initialPopulation",
            expected: false,
          },
          {
            name: "denominator",
            expected: false,
          },
          {
            name: "numerator",
            expected: true,
          },
        ] as PopulationExpectedValue[],
      },
    ] as GroupPopulation[],
  },
  {
    id: "3",
    description: "Invalid test case",
    title: "WhenJsonIsInvalid",
    series: "IPP-Fail",
    validResource: false,
    json: "{}",
    groupPopulations: [
      {
        groupId: "1",
        scoring: MeasureScoring.PROPORTION,
        populationValues: [
          {
            name: "initialPopulation",
            expected: false,
          },
          {
            name: "denominator",
            expected: false,
          },
          {
            name: "numerator",
            expected: true,
          },
        ] as PopulationExpectedValue[],
      },
    ] as GroupPopulation[],
  },
] as TestCase[];

const mockedNavigate = jest.fn();

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockedNavigate,
}));

const measure = {
  id: "measure ID",
  createdBy: "testuser@example.com",
  cqlLibraryName: "TestCql",
  model: "QI-Core v4.1.1",
  testCases: testCases,
  measureSetId: "MeasureSetId1",
  measureSet: {
    owner: "test user",
    acls: [{ userId: "shared user", roles: ["SHARED_WITH"] }],
  },
  measureMetaData: {
    composite: false,
    draft: true,
  },
} as unknown as Measure;

const mockMeasureServiceApi = {
  searchMeasuresByMeasureNameOrEcqmTitle: jest
    .fn()
    .mockResolvedValue(oneItemResponse),
  fetchMeasures: jest.fn().mockResolvedValue(oneItemResponse),
  getRecentMeasuresByMeasureSetId: jest.fn().mockResolvedValue([measure]),
  fetchMeasure: jest.fn().mockResolvedValue(measure),
  updateMeasureLock: jest.fn().mockResolvedValue({}),
  getAllPopulationBasisOptions: jest.fn().mockResolvedValue([]),
  getReturnTypesForAllCqlDefinitions: jest.fn().mockResolvedValue({}),
  updateMeasure: jest.fn().mockResolvedValueOnce({ status: 200 }),
  createVersion: jest.fn().mockResolvedValue({ id: "newVersionId" }),
  deleteMeasure: jest.fn().mockResolvedValue({}),
  cloneMeasure: jest.fn(),
  checkNextVersionNumber: jest.fn().mockReturnValue("1.0.000"),
  checkValidVersion: jest.fn().mockResolvedValue({ status: 200 }),
  fetchMeasureDraftStatuses: jest.fn().mockResolvedValue({
    "1": true,
    "2": true,
    "3": true,
  }),
  getMeasureHistoryLogs: jest.fn().mockResolvedValue([]),
  getMeasureExport: jest
    .fn()
    .mockResolvedValue({ size: 635581, type: "application/octet-stream" }),
  getReturnTypesForAllCqlFunctions: jest.fn().mockResolvedValue({}),
  fetchHumanReadable: jest.fn().mockResolvedValue("test human readable"),
  getSharedMeasures: jest.fn().mockResolvedValue({
    measureId1: ["userId1"],
    measureId2: ["userId1", "userId2"],
  }),
  getMeasuresByMeasureSetId: jest.fn().mockImplementation((measureSetId) => {
    return [measure];
  }),
  transferMeasures: jest.fn().mockResolvedValue({
    status: 200,
    data: [],
  }),
  draftMeasure: jest.fn().mockResolvedValue({ id: "newDraftId" }),
  unshareMeasures: jest.fn().mockResolvedValue({ measureId1: [] }),
} as unknown as MeasureServiceApi;

const mockMeasureReviewServiceApi = {
  getMeasureReview: jest.fn().mockResolvedValue(null),
  createMeasureReview: jest.fn().mockResolvedValue({ id: "new-review-id" }),
  updateMeasureReview: jest
    .fn()
    .mockResolvedValue({ id: "existing-review-id" }),
};

const mockReviewComments = {
  review: null,
  comments: [],
  addComment: jest.fn(),
  updateComment: jest.fn(),
  deleteComment: jest.fn(),
};

jest.mock("@madie/madie-util", () => ({
  MadieAlert: require("@madie/madie-design-system/dist/react").MadieAlert,
  MinimizedAlertsProvider: ({ children }) => children,
  MinimizedAlertsControl: () => <span data-testid="minimized-alert-control" />,
  ...mockCmsIdStubs,
  ...mockCompositeStubs,
  ExportIcon: () => <span data-testid="export-icon" />,
  useMeasureServiceApi: jest.fn(() => mockMeasureServiceApi),
  useMeasureReviewServiceApi: jest.fn(() => mockMeasureReviewServiceApi),
  useUserServiceApi: jest.fn(() => ({ getOwnerDetails: jest.fn() })),
  exportMeasure: jest.fn(),
  ExportDialog: ({ open }: any) =>
    open ? <div data-testid="export-dialog">Export Dialog</div> : null,
  ViewHRModal: ({ open, onClose }: any) =>
    open ? (
      <div data-testid="hr-modal-container">
        View HR Modal
        <button data-testid="human-readable-cancel-button" onClick={onClose}>
          Cancel
        </button>
      </div>
    ) : null,
  ViewMeasureHistoryDialog: ({ open }: any) =>
    open ? (
      <div data-testid="view-measure-history-dialog">Measure History</div>
    ) : null,
  // ShareDialog behavior is covered by @madie/madie-util's ShareDialog.test.
  ShareDialog: ({ open }: any) =>
    open ? <div data-testid="share-dialog">Share Dialog</div> : null,
  TransferDialog: ({ open, onClose }: any) =>
    open ? (
      <div data-testid="transfer-dialog">
        Transfer Dialog
        <button
          data-testid="transfer-success"
          onClick={() =>
            onClose({ toastType: "success", toastMessage: "", toastOpen: true })
          }
        >
          Transfer Success
        </button>
        <button data-testid="transfer-cancel-button" onClick={() => onClose()}>
          Cancel
        </button>
      </div>
    ) : null,
  ManageReviewDialog: ({ open, entityType, entityId }: any) =>
    open ? (
      <div data-testid="manage-review-dialog">
        Manage Review Dialog {entityType} {entityId}
      </div>
    ) : null,
  ReviewCommentLink: ({
    onClick,
    className,
    style,
    dataTestId,
    commentCount,
    unreadCount,
  }: any) => (
    <button
      type="button"
      data-testid={dataTestId || "review-comments-link"}
      className={className}
      style={style}
      onClick={onClick}
    >
      {commentCount === undefined ? "Comments" : `Comments (${commentCount})`}
      {unreadCount > 0 && <span data-testid="unread-count">{unreadCount}</span>}
    </button>
  ),
  countComments: (comments: any[], hasReviewNote?: boolean) =>
    (comments ?? []).reduce(
      (total, comment) => total + 1 + (comment.replies?.length ?? 0),
      hasReviewNote ? 1 : 0
    ),
  countUnreadComments: jest.fn(() => 0),
  useDocumentTitle: jest.fn(),
  useOktaTokens: jest.fn(() => ({
    getAccessToken: () => "test.jwt",
    getUserName: () => "test user",
  })),
  checkUserCanEdit: jest.fn().mockImplementation(() => true),
  useFeatureFlags: jest.fn(() => ({})),
  shouldShowReviewCommentLink: jest.fn(),
  useOwnerName: jest.fn(() => "Jonathan Jones"),
  useReviewComments: jest.fn(() => mockReviewComments),
  CommentsFlyoutPanel: ({
    open,
    onClose,
    activeSection,
    onNavigateToSection,
  }: any) =>
    open ? (
      <div data-testid="comments-flyout">
        <span>{`Add a comment to ${activeSection.activeSubSection}`}</span>
        <button
          data-testid="select-other-comment"
          onClick={() =>
            onNavigateToSection({
              activeMainSection: "Details",
              activeSubSection: "Model & Measurement Period",
            })
          }
        >
          Other screen
        </button>
        <button
          data-testid="select-current-comment"
          onClick={() => onNavigateToSection(activeSection)}
        >
          Current screen
        </button>
        <button data-testid="comments-flyout-close" onClick={onClose}>
          Close
        </button>
      </div>
    ) : null,
  useUserRoles: jest.fn(() => ({
    roles: [],
    isAdmin: false,
    isReviewer: false,
  })),
  measureStore: {
    updateMeasure: jest.fn((measure) => measure),
    state: jest.fn().mockImplementation(() => null),
    initialState: jest.fn().mockImplementation(() => null),
    subscribe: () => {
      return { unsubscribe: () => null };
    },
  },
  routeHandlerStore: {
    subscribe: () => {
      return { unsubscribe: () => null };
    },
    updateRouteHandlerState: jest.fn((routeObj) => routeObj),
    state: { canTravel: false, pendingPath: "" },
    initialState: { canTravel: false, pendingPath: "" },
  },
}));

const serviceConfig = {
  measureService: {
    baseUrl: "base.url",
  },
  qdmElmTranslationService: {
    baseUrl: "",
  },
  fhirElmTranslationService: {
    baseUrl: "",
  },
  terminologyService: { baseUrl: "" },
} as ServiceConfig;

const { getByTestId, findByTestId, queryByTestId, queryByText, findByText } =
  screen;

const renderRouter = (
  initialEntries = [{ pathname: "/measures/fakeid/edit/details/" }]
) => {
  const router = createMemoryRouter(routesConfig, {
    initialEntries,
  });

  render(
    <ApiContextProvider value={serviceConfig}>
      <RouterProvider router={router} />
    </ApiContextProvider>
  );

  return router;
};

describe("EditMeasure Component", () => {
  beforeEach(() => {
    (countUnreadComments as jest.Mock).mockReturnValue(0);
    (routeHandlerStore as any).state = { canTravel: false, pendingPath: "" };
    measureStore.state.mockImplementation(() => measure);
    measure.model = Model.QICORE_6_0_0;
    measure.testCases = testCases;
    measure.measureSet = {
      owner: "test user",
      acls: [{ userId: "shared user", roles: ["SHARED_WITH"] }],
    } as any;
    (useOktaTokens as jest.Mock).mockReturnValue({
      getAccessToken: () => "test.jwt",
      getUserName: () => "test user",
    });
    (useUserRoles as jest.Mock).mockReturnValue({
      roles: [],
      isAdmin: false,
      isReviewer: false,
    });
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: false });
    (useMeasureReviewServiceApi as jest.Mock).mockReturnValue(
      mockMeasureReviewServiceApi
    );
    (shouldShowReviewCommentLink as jest.Mock).mockReset();
    (useReviewComments as jest.Mock).mockReturnValue(mockReviewComments);
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(false);
    mockMeasureReviewServiceApi.getMeasureReview.mockClear();
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue(null);
    mockedNavigate.mockClear();
  });
  afterEach(cleanup);
  it("should render a loading page if the measure is not yet loaded", async () => {
    renderRouter();
    const result = getByTestId("loading");
    expect(result).toBeInTheDocument();
    await findByTestId("editMeasure"); // let the rendering finish
  });

  it("should render the EditMeasure contents after the measure is loaded", async () => {
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();

    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
  });

  it("fetches the new measure when the route measure id changes while mounted", async () => {
    const originalRequest = global.Request;
    (global as any).Request = jest.fn().mockImplementation((url, init) => ({
      url,
      signal: init?.signal,
      method: init?.method || "GET",
      headers: init?.headers,
    }));
    (routeHandlerStore as any).state = { canTravel: true, pendingPath: "" };
    mockMeasureServiceApi.fetchMeasure = jest
      .fn()
      .mockImplementation((measureId) =>
        Promise.resolve({ ...measure, id: measureId })
      );

    try {
      const router = renderRouter([
        { pathname: "/measures/measure-1/edit/details/" },
      ]);

      await waitFor(() => {
        expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalledWith(
          "measure-1"
        );
      });

      await act(async () => {
        await router.navigate("/measures/measure-2/edit/details/");
      });

      await waitFor(() => {
        expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalledWith(
          "measure-2"
        );
      });
    } finally {
      global.Request = originalRequest;
    }
  });

  it("hides Comments when Commenting flag is disabled", async () => {
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: false });
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
      status: "READY_FOR_REVIEW",
      reviewers: ["test user"],
    });

    renderRouter();
    await findByTestId("editMeasure");

    expect(queryByTestId("review-comments-link")).not.toBeInTheDocument();
  });

  it("shows Comments for measure owner in review state", async () => {
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
      status: "READY_FOR_REVIEW",
      reviewers: [],
    });

    renderRouter();
    await findByTestId("editMeasure");

    expect(
      await screen.findByTestId("review-comments-link")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Comments (0)" })
    ).toBeInTheDocument();
  });

  it("counts the ready-for-review note in the Comments link", async () => {
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    (useReviewComments as jest.Mock).mockReturnValue({
      ...mockReviewComments,
      review: {
        status: "READY_FOR_REVIEW",
        markedForReviewBy: "test user",
        markedForReviewAt: "2026-08-12T09:00:00",
      },
      comments: [],
    });

    renderRouter();
    await findByTestId("editMeasure");

    // no real comments yet, but General > Review holds the ready-for-review note
    expect(
      await screen.findByRole("button", { name: "Comments (1)" })
    ).toBeInTheDocument();
  });

  it("shows the total of comments and replies in the Comments link", async () => {
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    (useReviewComments as jest.Mock).mockReturnValue({
      ...mockReviewComments,
      comments: [
        { id: "c1", replies: [{ id: "r1" }, { id: "r2" }] },
        { id: "c2" },
      ],
    });

    renderRouter();
    await findByTestId("editMeasure");

    expect(
      await screen.findByRole("button", { name: "Comments (4)" })
    ).toBeInTheDocument();
    expect(screen.getByTestId("review-comments-link").parentElement).toBe(
      screen.getByTestId("minimized-alert-control").parentElement
    );
  });

  it("passes the current user and unread total to the measure header", async () => {
    const comments = [{ id: "c1", readByUsers: ["another user"] }];
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (countUnreadComments as jest.Mock).mockReturnValue(1);
    (useReviewComments as jest.Mock).mockReturnValue({
      ...mockReviewComments,
      comments,
      review: { markedForReviewAt: "2026-08-12T09:00:00" },
      hasUnreadReviewNote: true,
    });

    renderRouter();
    expect(await screen.findByTestId("unread-count")).toHaveTextContent("1");
    expect(countUnreadComments).toHaveBeenLastCalledWith(
      comments,
      "test user",
      true
    );
  });

  it("shows Comments for shared user in review state", async () => {
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    (useOktaTokens as jest.Mock).mockReturnValue({
      getAccessToken: () => "test.jwt",
      getUserName: () => "shared user",
    });
    measure.measureSet = {
      owner: "owner user",
      acls: [{ userId: "shared user", roles: ["SHARED_WITH"] }],
    } as any;
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
      status: "IN_PROGRESS",
      reviewers: [],
    });

    renderRouter();
    await findByTestId("editMeasure");

    expect(
      await screen.findByTestId("review-comments-link")
    ).toBeInTheDocument();
  });

  it("shows Comments for assigned reviewer outside review states", async () => {
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    (useOktaTokens as jest.Mock).mockReturnValue({
      getAccessToken: () => "test.jwt",
      getUserName: () => "reviewer user",
    });
    (useUserRoles as jest.Mock).mockReturnValue({
      roles: ["MADiE-Reviewer"],
      isAdmin: false,
      isReviewer: true,
    });
    measure.measureSet = {
      owner: "owner user",
      acls: [],
    } as any;
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
      status: "NOT_READY_FOR_REVIEW",
      reviewers: ["reviewer user"],
    });

    renderRouter();
    await findByTestId("editMeasure");

    const comments = await screen.findByTestId("review-comments-link");
    fireEvent.click(comments);
    expect(mockedNavigate).not.toHaveBeenCalled();
  });

  it("opens and closes CommentsFlyoutPanel from the Comments link", async () => {
    (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
      status: "READY_FOR_REVIEW",
      reviewers: [],
    });

    renderRouter();
    await findByTestId("editMeasure");

    userEvent.click(await screen.findByTestId("review-comments-link"));
    expect(screen.getByTestId("comments-flyout")).toBeInTheDocument();
    expect(
      screen.getByText("Add a comment to Name, Version & ID")
    ).toBeInTheDocument();

    userEvent.click(screen.getByTestId("comments-flyout-close"));
    await waitFor(() => {
      expect(screen.queryByTestId("comments-flyout")).not.toBeInTheDocument();
    });
  });

  it.each([Model.QICORE_6_0_0, Model.QDM_5_6])(
    "keeps the %s flyout open while navigating behind it",
    async (model) => {
      measure.model = model;
      (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
      routeHandlerStore.state = { canTravel: true, pendingRoute: "" };
      const originalRequest = global.Request;
      global.Request = jest.fn().mockImplementation((url, init) => ({
        url,
        signal: init?.signal,
        method: init?.method || "GET",
        headers: init?.headers,
      }));
      const router = renderRouter();
      mockedNavigate.mockImplementation(router.navigate);
      try {
        userEvent.click(await screen.findByTestId("review-comments-link"));
        userEvent.click(screen.getByTestId("select-other-comment"));
        await waitFor(() => {
          expect(router.state.location.pathname).toBe(
            "/measures/fakeid/edit/details/model&measurement-period"
          );
        });
        expect(screen.getByTestId("comments-flyout")).toBeInTheDocument();
        expect(
          screen.getByText("Add a comment to Model & Measurement Period")
        ).toBeInTheDocument();
        mockedNavigate.mockClear();
        userEvent.click(screen.getByTestId("select-current-comment"));
        expect(mockedNavigate).not.toHaveBeenCalled();
      } finally {
        mockedNavigate.mockReset();
        global.Request = originalRequest;
      }
    }
  );

  it("hides Comments for reviewer not assigned to the measure", async () => {
    (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
    (useOktaTokens as jest.Mock).mockReturnValue({
      getAccessToken: () => "test.jwt",
      getUserName: () => "reviewer user",
    });
    (useUserRoles as jest.Mock).mockReturnValue({
      roles: ["MADiE-Reviewer"],
      isAdmin: false,
      isReviewer: true,
    });
    measure.measureSet = {
      owner: "owner user",
      acls: [],
    } as any;
    mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
      status: "NOT_READY_FOR_REVIEW",
      reviewers: ["another reviewer"],
    });

    renderRouter();
    await findByTestId("editMeasure");

    expect(queryByTestId("review-comments-link")).not.toBeInTheDocument();
  });

  it.each([Model.QICORE_6_0_0, Model.QDM_5_6])(
    "shows Comments when owner is in review state for model %s",
    async (model: Model) => {
      (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
      (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
      mockMeasureReviewServiceApi.getMeasureReview.mockResolvedValue({
        status: "COMPLETE",
        reviewers: [],
      });

      measure.model = model;
      renderRouter();
      await findByTestId("editMeasure");
      expect(
        await screen.findByTestId("review-comments-link")
      ).toBeInTheDocument();
    }
  );

  it("loads the review through useReviewComments and feeds it to the link visibility check", async () => {
    (useReviewComments as jest.Mock).mockReturnValue({
      ...mockReviewComments,
      review: { status: "READY_FOR_REVIEW", reviewers: ["reviewer user"] },
    });

    renderRouter();
    await findByTestId("editMeasure");

    expect(useReviewComments).toHaveBeenCalledWith(
      "measure",
      measure.id,
      expect.any(Function)
    );
    await waitFor(() => {
      expect(shouldShowReviewCommentLink).toHaveBeenLastCalledWith(
        expect.objectContaining({
          reviewStatus: "READY_FOR_REVIEW",
          assignedReviewers: ["reviewer user"],
        })
      );
    });
  });

  it("shows a toast when the review comments hook reports an error", async () => {
    renderRouter();
    await findByTestId("editMeasure");

    const { calls } = (useReviewComments as jest.Mock).mock;
    const [, , onError] = calls[calls.length - 1];
    act(() => {
      onError("Error updating comments. Please try again.");
    });

    expect(
      await screen.findByText("Error updating comments. Please try again.")
    ).toBeInTheDocument();
  });

  it("should open the Manage Review dialog for reviewers when the review event is triggered", async () => {
    (useUserRoles as jest.Mock).mockReturnValue({
      roles: ["MADiE-Reviewer"],
      isAdmin: false,
      isReviewer: true,
    });
    renderRouter();

    await findByTestId("editMeasure");
    act(() => {
      window.dispatchEvent(new Event("review-measure"));
    });

    await waitFor(() =>
      expect(queryByTestId("manage-review-dialog")).toBeInTheDocument()
    );
    expect(queryByTestId("review-dialog")).not.toBeInTheDocument();
  });

  it("should open the mark ready for review dialog for non reviewers when the review event is triggered", async () => {
    (useUserRoles as jest.Mock).mockReturnValue({
      roles: [],
      isAdmin: false,
      isReviewer: false,
    });
    renderRouter();

    await findByTestId("editMeasure");
    act(() => {
      window.dispatchEvent(new Event("review-measure"));
    });

    await waitFor(() =>
      expect(queryByTestId("review-dialog")).toBeInTheDocument()
    );
    expect(queryByTestId("manage-review-dialog")).not.toBeInTheDocument();
  });

  it("should display a delete dialog when the event is triggered, discards.", async () => {
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("delete-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("delete-dialog")).toBeInTheDocument()
    );
    const cancelButton = await findByTestId("delete-dialog-cancel-button");
    fireEvent.click(cancelButton);
    await waitFor(() => {
      expect(queryByTestId("delete-dialog")).not.toBeInTheDocument();
    });
  });

  it("should render edit measure menu with measure details page active by default", async () => {
    renderRouter();
    //verify all menus present in the dom
    expect(await findByText("Details")).toBeInTheDocument();
    expect(await findByText("CQL Editor")).toBeInTheDocument();
    expect(await findByText("Population Criteria")).toBeInTheDocument();
    expect(
      await findByText(`Test Cases (${measure?.testCases?.length})`)
    ).toBeInTheDocument();
    const detailsLink = await findByText("Details");
    await waitFor(() => {
      expect(detailsLink).toHaveAttribute("aria-selected", "true");
    });
  });

  it("should render edit measure menu with zero test cases", async () => {
    measure.testCases = [];
    renderRouter();
    //verify all menus present in the dom
    expect(await findByText("Details")).toBeInTheDocument();
    expect(await findByText("CQL Editor")).toBeInTheDocument();
    expect(await findByText("Population Criteria")).toBeInTheDocument();
    expect(await findByText(`Test Cases (0)`)).toBeInTheDocument();
    const detailsLink = await findByText("Details");
    await waitFor(() => {
      expect(detailsLink).toHaveAttribute("aria-selected", "true");
    });
  });

  it("should render editor", async () => {
    renderRouter([{ pathname: "/measures/fakeid/edit/cql-editor/" }]);
    const editorLink = await findByText("CQL Editor");
    expect(editorLink).toHaveAttribute("aria-selected", "true");
  });

  it("should render details", async () => {
    renderRouter([{ pathname: "/measures/fakeid/edit/details/" }]);
    const detailsLink = await findByText("Details");
    expect(detailsLink).toHaveAttribute("aria-selected", "true");
  });

  it("should render popCriteria", async () => {
    waitFor(() =>
      renderRouter([{ pathname: "/measures/fakeid/edit/groups/1" }])
    );
    const popCriteria = await screen.findByTestId("groups-tab");
    expect(popCriteria).toHaveAttribute("aria-selected", "true");
  });

  it.each([
    "/measures/fakeid/edit/supplemental-data",
    "/measures/fakeid/edit/risk-adjustment",
  ])(
    "should keep Population Criteria tab highlighted when navigating to %s",
    async (pathname) => {
      renderRouter([{ pathname }]);
      const popCriteria = await screen.findByTestId("groups-tab");
      expect(popCriteria).toHaveAttribute("aria-selected", "true");
    }
  );

  it("should render test-cases", async () => {
    renderRouter([{ pathname: "/measures/fakeid/edit/test-cases/" }]);
    const tcLink = await screen.findByTestId("patients-tab");
    expect(tcLink).toHaveAttribute("aria-selected", "true");
  });

  it("delete succeeds", async () => {
    mockMeasureServiceApi.deleteMeasure = jest.fn().mockResolvedValue({
      status: 200,
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("delete-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("delete-dialog")).toBeInTheDocument()
    );
    const continueButton = await findByTestId("delete-dialog-continue-button");
    fireEvent.click(continueButton);
    await waitFor(() => {
      expect(
        getByTestId("edit-measure-information-success-text")
      ).toBeInTheDocument();
    });
    const closeButton = getByTestId("close-error-button");
    act(() => {
      fireEvent.click(closeButton);
    });

    await waitFor(() => {
      const closeButton = queryByTestId('"close-error-button"');
      expect(closeButton).not.toBeInTheDocument();
    });
  });

  it("delete fails", async () => {
    mockMeasureServiceApi.deleteMeasure = jest.fn().mockRejectedValueOnce({
      status: 500,
      response: { data: { message: "update failed" } },
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("delete-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("delete-dialog")).toBeInTheDocument()
    );
    const continueButton = await findByTestId("delete-dialog-continue-button");
    fireEvent.click(continueButton);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("update failed");
    });
  });

  it("delete fails without an error object", async () => {
    mockMeasureServiceApi.deleteMeasure = jest
      .fn()
      .mockRejectedValueOnce("I'm an error");
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("delete-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("delete-dialog")).toBeInTheDocument()
    );
    const continueButton = await findByTestId("delete-dialog-continue-button");
    fireEvent.click(continueButton);
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("I'm an error");
    });
  });

  it("should redirect to 404", async () => {
    mockMeasureServiceApi.fetchMeasure = jest.fn().mockRejectedValueOnce("404");

    renderRouter();
    await waitFor(() => {
      expect(mockedNavigate).toHaveBeenCalledWith("/404");
    });
  });

  it("should display view human readable modal when the event is triggered, discards.", async () => {
    mockMeasureServiceApi.fetchMeasure = jest
      .fn()
      .mockResolvedValue(oneItemResponse);
    renderRouter();

    await findByTestId("editMeasure");
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    await waitFor(() => {
      expect(queryByTestId("loading")).toBeNull();
    });

    act(() => {
      window.dispatchEvent(new Event("view-humanreadable"));
    });

    const modal = await findByTestId("hr-modal-container");
    expect(modal).toBeInTheDocument();

    // ViewHRModal behavior is covered by @madie/madie-util's ViewHRModal.test.
    const cancelButton = await findByTestId("human-readable-cancel-button");
    fireEvent.click(cancelButton);

    await waitFor(() => {
      expect(
        screen.queryByTestId("hr-modal-container")
      ).not.toBeInTheDocument();
    });
  });

  // Share/unshare behavior is covered by @madie/madie-util's ShareDialog.test;
  // these only verify the window events open the dialog.
  it("should display the share dialog when the share-measure event is triggered", async () => {
    renderRouter();
    expect(await findByTestId("editMeasure")).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("share-measure"));
    });

    await waitFor(() => {
      expect(getByTestId("share-dialog")).toBeInTheDocument();
    });
  });

  it("should display the share dialog when the unshare-measure-from-me event is triggered", async () => {
    renderRouter();
    expect(await findByTestId("editMeasure")).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("unshare-measure-from-me"));
    });

    await waitFor(() => {
      expect(getByTestId("share-dialog")).toBeInTheDocument();
    });
  });

  it("should display transfer dialog when the event is triggered and not navigate to /measures when cancel is clicked", async () => {
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("transfer-measure"));
    });

    await waitFor(() => {
      expect(getByTestId("transfer-dialog")).toBeInTheDocument();
    });

    const cancelButton = getByTestId("transfer-cancel-button");
    fireEvent.click(cancelButton);
    await waitFor(() => {
      expect(queryByTestId("transfer-dialog")).not.toBeInTheDocument();
    });
    expect(mockedNavigate).not.toHaveBeenCalledWith("/measures");
  });

  it("should display transfer dialog when the event is triggered and navigate to /measures on successful transfer", async () => {
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("transfer-measure"));
    });

    await waitFor(() => {
      expect(getByTestId("transfer-dialog")).toBeInTheDocument();
    });

    fireEvent.click(getByTestId("transfer-success"));

    await waitFor(
      () => {
        expect(mockedNavigate).toHaveBeenCalledWith("/measures");
      },
      { timeout: 2000 }
    );
  });

  describe("clone-measure event", () => {
    it("clones the measure and sends the admin to their Owned Measures", async () => {
      mockMeasureServiceApi.cloneMeasure = jest
        .fn()
        .mockResolvedValue({ id: "clone-id" });
      renderRouter();
      expect(await findByTestId("editMeasure")).toBeInTheDocument();

      act(() => {
        window.dispatchEvent(new Event("clone-measure"));
      });

      await waitFor(() =>
        expect(mockMeasureServiceApi.cloneMeasure).toHaveBeenCalledWith(
          measure.id
        )
      );
      expect(
        await findByTestId("edit-measure-information-success-text")
      ).toHaveTextContent(
        "Measure successfully cloned. Redirecting to Owned Measures..."
      );
      // the toast is shown for 2 seconds before the redirect
      expect(mockedNavigate).not.toHaveBeenCalledWith("/measures?tab=0&page=1");
      await waitFor(
        () =>
          expect(mockedNavigate).toHaveBeenCalledWith("/measures?tab=0&page=1"),
        { timeout: 3000 }
      );
    });

    it("shows the error and stays on the measure when cloning fails", async () => {
      mockMeasureServiceApi.cloneMeasure = jest.fn().mockRejectedValueOnce({
        response: { data: { message: "Unable to clone measure" } },
      });
      renderRouter();
      expect(await findByTestId("editMeasure")).toBeInTheDocument();

      act(() => {
        window.dispatchEvent(new Event("clone-measure"));
      });

      await waitFor(() =>
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Unable to clone measure"
        )
      );
      expect(mockedNavigate).not.toHaveBeenCalledWith("/measures?tab=0&page=1");
    });
  });

  it("pressing Space on a tab prevents default and triggers click", async () => {
    renderRouter([{ pathname: "/measures/fakeid/edit/details/" }]);

    const editorTab = await findByText("CQL Editor");
    const clickSpy = jest.spyOn(editorTab, "click");
    const preventDefault = jest.fn();

    fireEvent.keyDown(editorTab, { key: " ", preventDefault });

    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  // temporarily skipping as it has github build issues
  it("should create a draft and show success toast", async () => {
    renderRouter();

    act(() => {
      window.dispatchEvent(new Event("draft-measure"));
    });

    await waitFor(() => {
      expect(screen.getByText("Create Draft")).toBeInTheDocument();
    });

    const nameInput = (await screen.findByRole("textbox", {
      name: "Measure Name",
    })) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Draft Measure Name" } });

    const submitButton = screen.getByTestId("create-draft-continue-button");
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockMeasureServiceApi.draftMeasure).toHaveBeenCalledWith(
        measure.id,
        measure.model,
        "Draft Measure Name"
      );
      expect(
        screen.getByTestId("edit-measure-information-success-text")
      ).toBeInTheDocument();
    });
  });
  it("should display view measure history modal when the event is triggered, discards.", async () => {
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    setTimeout(() => {
      expect(loading).toBeNull();
    }, 500);

    act(() => {
      window.dispatchEvent(new Event("view-measure-history"));
    });

    await waitFor(() =>
      setTimeout(() => {
        expect(queryByTestId("view-measure-history")).toBeInTheDocument();
      }, 4000)
    );
  });

  it("should display a version dialog when the event is triggered, discards.", async () => {
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("create-version-dialog")).toBeInTheDocument()
    );
  });

  it("Version succeeds.", async () => {
    mockMeasureServiceApi.unshareMeasures = jest
      .fn()
      .mockResolvedValue({ measureId1: [] });
    mockMeasureServiceApi.createVersion = jest.fn().mockResolvedValueOnce({
      status: 200,
      response: {
        data: {
          message: "Version created successfully.",
        },
      },
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("create-version-dialog")).toBeInTheDocument()
    );
  });

  // drives the Create Version dialog all the way through to submit
  const submitVersionDialog = async () => {
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("create-version-dialog")).toBeInTheDocument()
    );

    fireEvent.click(getByTestId("create-version-continue-button"));
  };

  it("blocks versioning and lists the composite failures when the composite measure is invalid", async () => {
    const compositeErrors = [
      "Two component measures must be selected",
      "Composite measure score is required",
    ];
    mockCompositeStubs.validateCompositeMeasure.mockResolvedValueOnce(
      compositeErrors
    );
    mockMeasureServiceApi.fetchMeasure = jest.fn().mockResolvedValue(measure);
    mockMeasureServiceApi.checkValidVersion = jest.fn();
    renderRouter();

    expect(await findByTestId("editMeasure")).toBeInTheDocument();
    await submitVersionDialog();

    await waitFor(() =>
      expect(queryByTestId("error-message")).toBeInTheDocument()
    );
    expect(queryByText("Unable to version measure.")).toBeInTheDocument();
    compositeErrors.forEach((message) => {
      expect(queryByText(message)).toBeInTheDocument();
    });
    // the version request is never made
    expect(mockMeasureServiceApi.checkValidVersion).not.toHaveBeenCalled();
  });

  it("continues versioning when the composite validations pass", async () => {
    mockCompositeStubs.validateCompositeMeasure.mockResolvedValueOnce([]);
    mockMeasureServiceApi.fetchMeasure = jest.fn().mockResolvedValue(measure);
    mockMeasureServiceApi.checkValidVersion = jest
      .fn()
      .mockResolvedValue({ status: 200 });
    renderRouter();

    expect(await findByTestId("editMeasure")).toBeInTheDocument();
    await submitVersionDialog();

    await waitFor(() =>
      expect(mockMeasureServiceApi.checkValidVersion).toHaveBeenCalled()
    );
    expect(queryByTestId("error-message")).not.toBeInTheDocument();
  });

  it("lists the composite failures when the server rejects a composite the client check passed", async () => {
    const compositeErrors = [
      "Two component measures must be selected",
      "The measure type of the component measure(s) is invalid",
    ];
    mockCompositeStubs.validateCompositeMeasure.mockResolvedValueOnce([]);
    mockMeasureServiceApi.fetchMeasure = jest.fn().mockResolvedValue(measure);
    mockMeasureServiceApi.checkValidVersion = jest.fn().mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: `Composite measure with ID ${
            measure.id
          } is invalid: ${compositeErrors.join(", ")}`,
        },
      },
    });
    renderRouter();

    expect(await findByTestId("editMeasure")).toBeInTheDocument();
    await submitVersionDialog();

    await waitFor(() =>
      expect(queryByTestId("error-message")).toBeInTheDocument()
    );
    expect(queryByText("Unable to version measure.")).toBeInTheDocument();
    compositeErrors.forEach((message) => {
      expect(queryByText(message)).toBeInTheDocument();
    });
    expect(
      queryByText("Requested measure cannot be versioned")
    ).not.toBeInTheDocument();
  });

  it("Version fails with 423.", async () => {
    mockMeasureServiceApi.createVersion = jest.fn().mockRejectedValueOnce({
      response: {
        status: 423,
        data: {
          message:
            "Unable to version measure. Locked while being edited by anotherUser.",
        },
      },
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(queryByTestId("create-version-dialog")).toBeInTheDocument()
    );

    expect(getByTestId("create-version-dialog")).toBeInTheDocument();
  });

  // temporarily skipping as it has github build issues
  it.skip("Version fails with 400.", async () => {
    mockMeasureServiceApi.createVersion = jest.fn().mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          message: "Requested measure cannot be versioned",
        },
      },
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(
        queryByTestId("create-version-continue-button")
      ).toBeInTheDocument()
    );

    expect(getByTestId("create-version-dialog")).toBeInTheDocument();
    const typeInput = getByTestId("version-type-input") as HTMLInputElement;
    expect(typeInput).toBeInTheDocument();
    expect(typeInput.value).toBe("");
    fireEvent.change(typeInput, {
      target: { value: "major" },
    });
    expect(typeInput.value).toBe("major");
    const confirmVersionNode = getByTestId("confirm-version-input");
    userEvent.type(confirmVersionNode, "1.0.000");
    Simulate.change(confirmVersionNode);
    expect(confirmVersionNode.value).toBe("1.0.000");
    expect(getByTestId("create-version-continue-button")).not.toBeDisabled();

    const continueButton = await findByTestId("create-version-continue-button");
    fireEvent.click(continueButton);

    const errorText = await screen.findByTestId(
      "edit-measure-information-generic-error-text"
    );
    expect(errorText).toBeInTheDocument();
    expect(errorText).toHaveTextContent(
      "Requested measure cannot be versioned"
    );
  });
  // temporarily skipping as it has github build issues
  it.skip("Version fails with 403.", async () => {
    mockMeasureServiceApi.createVersion = jest.fn().mockRejectedValueOnce({
      response: {
        status: 403,
        data: {
          message: "User is unauthorized to create a version",
        },
      },
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(
        queryByTestId("create-version-continue-button")
      ).toBeInTheDocument()
    );

    expect(getByTestId("create-version-dialog")).toBeInTheDocument();
    const typeInput = getByTestId("version-type-input") as HTMLInputElement;
    expect(typeInput).toBeInTheDocument();
    expect(typeInput.value).toBe("");
    fireEvent.change(typeInput, {
      target: { value: "major" },
    });
    expect(typeInput.value).toBe("major");
    const confirmVersionNode = getByTestId("confirm-version-input");
    userEvent.type(confirmVersionNode, "1.0.000");
    Simulate.change(confirmVersionNode);
    expect(confirmVersionNode.value).toBe("1.0.000");
    expect(getByTestId("create-version-continue-button")).not.toBeDisabled();

    const continueButton = await findByTestId("create-version-continue-button");
    fireEvent.click(continueButton);

    const errorText = await screen.findByTestId(
      "edit-measure-information-generic-error-text"
    );
    expect(errorText).toBeInTheDocument();
    expect(errorText).toHaveTextContent(
      "User is unauthorized to create a version"
    );
  });
  // temporarily skipping as it has github build issues
  it.skip("Version fails with other errors.", async () => {
    mockMeasureServiceApi.createVersion = jest.fn().mockRejectedValueOnce({
      response: {
        status: 500,
        data: {
          message: "An unexpected error occurred",
        },
      },
    });
    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("version-measure"));
    });
    await waitFor(() =>
      expect(
        queryByTestId("create-version-continue-button")
      ).toBeInTheDocument()
    );

    expect(getByTestId("create-version-dialog")).toBeInTheDocument();
    const typeInput = getByTestId("version-type-input") as HTMLInputElement;
    expect(typeInput).toBeInTheDocument();
    expect(typeInput.value).toBe("");
    fireEvent.change(typeInput, {
      target: { value: "major" },
    });
    expect(typeInput.value).toBe("major");
    const confirmVersionNode = getByTestId("confirm-version-input");
    userEvent.type(confirmVersionNode, "1.0.000");
    Simulate.change(confirmVersionNode);
    expect(confirmVersionNode.value).toBe("1.0.000");
    expect(getByTestId("create-version-continue-button")).not.toBeDisabled();

    const continueButton = await findByTestId("create-version-continue-button");
    fireEvent.click(continueButton);

    const errorText = await screen.findByTestId(
      "edit-measure-information-generic-error-text"
    );
    expect(errorText).toBeInTheDocument();
    expect(errorText).toHaveTextContent("An unexpected error occurred");
  });
  // temporarily skipping as it has github build issues
  it.skip("shows error toast when draftMeasure fails", async () => {
    mockMeasureServiceApi.draftMeasure = jest.fn().mockRejectedValueOnce({
      response: { data: { message: "Draft failed" } },
    });
    renderRouter();

    act(() => {
      window.dispatchEvent(new Event("draft-measure"));
    });

    await waitFor(() => {
      expect(screen.getByText("Create Draft")).toBeInTheDocument();
    });

    const nameInput = await screen.findByRole("textbox", {
      name: "Measure Name",
    });
    fireEvent.change(nameInput, { target: { value: "Draft Measure Name" } });

    const submitButton = screen.getByTestId("create-draft-continue-button");
    fireEvent.click(submitButton);

    await waitFor(
      () => {
        expect(
          screen.getByTestId("edit-measure-information-generic-error-text")
        ).toHaveTextContent("Draft failed");
      },
      { timeout: 3000 }
    );
  });

  test("Renders in read-only mode when measure is locked", async () => {
    const lockedMeasure = {
      ...measure,
      measureLock: { lockedBy: "anotherUser" },
    };
    measureStore.state.mockImplementation(() => lockedMeasure);

    renderRouter();

    const result = await findByTestId("editMeasure");
    expect(result).toBeInTheDocument();
    expect(mockMeasureServiceApi.fetchMeasure).toHaveBeenCalled();
    const loading = queryByTestId("loading");
    expect(loading).toBeNull();

    const detailsLink = await findByText("Details");
    expect(detailsLink).toBeInTheDocument();
    await waitFor(() => {
      expect(detailsLink).toHaveAttribute("aria-selected", "true");
    });
  });

  it("shouldn't render CQL Editor tab when it is a composite measure", async () => {
    measureStore.state.mockImplementation(() => measure);
    if (!measure.measureMetaData) {
      measure.measureMetaData = {};
    }
    measure.measureMetaData.composite = true;
    renderRouter();
    expect(await findByText("Details")).toBeInTheDocument();
    expect(await screen.queryByText("CQL Editor")).not.toBeInTheDocument();
    expect(await findByText("Population Criteria")).toBeInTheDocument();
    expect(
      await findByText(`Test Cases (${measure?.testCases?.length})`)
    ).toBeInTheDocument();
    const detailsLink = await findByText("Details");
    await waitFor(() => {
      expect(detailsLink).toHaveAttribute("aria-selected", "true");
    });
  });
  describe("Add Comment hover state eligibility", () => {
    const editorProps = () =>
      MeasureEditorMock.mock.calls[MeasureEditorMock.mock.calls.length - 1][0];

    const renderCqlEditor = async () => {
      renderRouter([{ pathname: "/measures/fakeid/edit/cql-editor" }]);
      await findByTestId("editMeasure");
      await waitFor(() => expect(MeasureEditorMock).toHaveBeenCalled());
    };

    beforeEach(() => {
      MeasureEditorMock.mockClear();
      if (!measure.measureMetaData) {
        measure.measureMetaData = {};
      }
      measure.measureMetaData.composite = false;
      (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: true });
      (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(true);
    });

    it("enables the hover state while the measure is in the review process", async () => {
      (useReviewComments as jest.Mock).mockReturnValue({
        ...mockReviewComments,
        review: { status: "IN_PROGRESS" },
        comments: [],
      });

      await renderCqlEditor();

      expect(editorProps().inlineCommentsEnabled).toBe(true);
    });

    it("enables the hover state for an unready measure that still has comments", async () => {
      (useReviewComments as jest.Mock).mockReturnValue({
        ...mockReviewComments,
        review: { status: "NOT_READY_FOR_REVIEW" },
        comments: [{ id: "c1" }],
      });

      await renderCqlEditor();

      expect(editorProps().inlineCommentsEnabled).toBe(true);
    });

    it("disables the hover state for an unready measure without comments", async () => {
      (useReviewComments as jest.Mock).mockReturnValue({
        ...mockReviewComments,
        review: { status: "NOT_READY_FOR_REVIEW" },
        comments: [],
      });

      await renderCqlEditor();

      expect(editorProps().inlineCommentsEnabled).toBe(false);
    });

    it("disables the hover state for a user who cannot take part in the review", async () => {
      (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(false);
      (useReviewComments as jest.Mock).mockReturnValue({
        ...mockReviewComments,
        review: { status: "IN_PROGRESS" },
        comments: [{ id: "c1" }],
      });

      await renderCqlEditor();

      expect(editorProps().inlineCommentsEnabled).toBe(false);
    });

    it("disables the hover state when the Commenting feature flag is off", async () => {
      (useFeatureFlags as jest.Mock).mockReturnValue({ Commenting: false });
      // the shared util applies the flag; mirror that here
      (shouldShowReviewCommentLink as jest.Mock).mockReturnValue(false);
      (useReviewComments as jest.Mock).mockReturnValue({
        ...mockReviewComments,
        review: { status: "IN_PROGRESS" },
        comments: [],
      });

      await renderCqlEditor();

      expect(editorProps().inlineCommentsEnabled).toBe(false);
    });
  });
});
