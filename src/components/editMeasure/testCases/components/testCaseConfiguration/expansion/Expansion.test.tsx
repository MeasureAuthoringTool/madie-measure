import * as React from "react";
import { screen, render, waitFor, within } from "@testing-library/react";
import { Measure } from "@madie/madie-models";
import userEvent from "@testing-library/user-event";
// @ts-ignore
import {
  checkUserCanEdit,
  measureStore,
  MeasureServiceApi,
} from "@madie/madie-util";
import Expansion from "./Expansion";
import { QdmExecutionContextProvider } from "../../routes/qdm/QdmExecutionContext";
import {
  ApiContextProvider,
  ServiceConfig,
} from "../../../../../../api/ServiceContext";
import axios from "../../../../../../api/axios-instance";
import { QdmMeasureCQL } from "../../../../../common/QdmMeasureCQL";

const mockServiceConfig = {
  measureService: { baseUrl: "measure.url" },
  terminologyService: { baseUrl: "terminology.url" },
  qdmElmTranslationService: { baseUrl: "qdm-translator.url" },
  fhirElmTranslationService: { baseUrl: "fhir-translator.url" },
  excelExportService: { baseUrl: "excel-export.com" },
} as ServiceConfig;

const mockManifestList = [
  {
    fullUrl:
      "https://cts.nlm.nih.gov/fhir/Library/cms-pre-rulemaking-ecqm-2019-08-30",
    id: "cms-pre-rulemaking-ecqm-2019-08-30",
    title: "CMS Pre-rulemaking eCQM 2019-08-30",
  },
  {
    fullUrl: "https://cts.nlm.nih.gov/fhir/Library/mu2-update-2012-10-25",
    id: "mu2-update-2012-10-25",
    title: "MU2 Update 2012-10-25",
  },
  {
    fullUrl: "https://cts.nlm.nih.gov/fhir/Library/mu2-update-2012-12-21",
    id: "mu2-update-2012-12-21",
    title: "MU2 Update 2012-12-21",
  },
];

const measure = {
  id: "m1234",
  measureName: "the measure for testing",
  cqlLibraryName: "TestCqlLibraryName",
  ecqmTitle: "ecqmTitle",
  measurementPeriodStart: "01/01/2022",
  measurementPeriodEnd: "12/02/2022",
  createdBy: "john doe",
  measureSetId: "testMeasureId",
  acls: [{ userId: "othertestuser@example.com", roles: ["SHARED_WITH"] }],
} as unknown as Measure;

const measureWithTestCaseConfiguration = {
  ...measure,
  testCaseConfiguration: {
    id: "test-case-config-id",
    sdeIncluded: false,
    manifestExpansion: {
      fullUrl:
        "https://cts.nlm.nih.gov/fhir/Library/cms-pre-rulemaking-ecqm-2019-08-30",
      id: "cms-pre-rulemaking-ecqm-2019-08-30",
    },
  },
};

const mockMeasureServiceApi: MeasureServiceApi = {
  getReturnTypesForAllCqlFunctions: jest.fn(),
  getReturnTypesForAllCqlDefinitions: jest.fn(),
  fetchMeasure: jest.fn(),
  fetchMeasureBundle: jest.fn(),
  updateMeasure: jest.fn(),
  updateGroup: jest.fn(),
  deleteMeasureGroup: jest.fn(),
  updateMeasureTestCaseConfiguration: jest.fn(),
  getDraftValueSetOverrides: jest.fn().mockResolvedValue([]),
  updateDraftValueSetOverrides: jest.fn().mockResolvedValue([]),
} as unknown as MeasureServiceApi;
jest.mock("../../../../../../api/axios-instance");
const mockedAxios = axios as jest.Mocked<typeof axios>;

const mockGetManifestList = jest.fn();
const mockGetValueSetExpansion = jest.fn();

jest.mock("@madie/madie-editor", () => ({
  MadieJsonEditor: ({ value }) => (
    <textarea
      data-testid="value-set-expansion-editor"
      readOnly
      value={value}
      onChange={() => undefined}
    />
  ),
}));

jest.mock("@madie/madie-util", () => ({
  useMeasureServiceApi: jest.fn(() => mockMeasureServiceApi),
  useTerminologyServiceApi: jest.fn(() => ({
    getManifestList: (...args) => mockGetManifestList(...args),
    getValueSetExpansion: (...args) => mockGetValueSetExpansion(...args),
  })),
  measureStore: {
    updateMeasure: jest.fn((measure) => measure),
    state: jest.fn().mockImplementation(() => measure),
    initialState: jest.fn().mockImplementation(() => measure),
    subscribe: () => {
      return { unsubscribe: () => null };
    },
  },
  routeHandlerStore: {
    subscribe: (set) => {
      set();
      return { unsubscribe: () => null };
    },
    updateRouteHandlerState: () => null,
    state: { canTravel: true, pendingPath: "" },
    initialState: { canTravel: true, pendingPath: "" },
  },
  checkUserCanEdit: jest.fn().mockImplementation(() => true),
  useOktaTokens: () => ({
    getAccessToken: () => "test.jwt",
  }),
}));

const setExecutionContextReady = jest.fn();

function renderExpansionComponent() {
  return render(
    <ApiContextProvider value={mockServiceConfig}>
      <QdmExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          cqmMeasureState: [null, jest.fn()],
          executionContextReady: true,
          setExecutionContextReady: setExecutionContextReady,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <Expansion />
      </QdmExecutionContextProvider>
    </ApiContextProvider>
  );
}

describe("Expansion component", () => {
  it("Should display radio buttons for expansion type selection and display manifest dropdown as needed", async () => {
    mockMeasureServiceApi.updateMeasureTestCaseConfiguration = jest
      .fn()
      .mockResolvedValue(measureWithTestCaseConfiguration);
    mockGetManifestList.mockResolvedValue({
      data: mockManifestList,
      status: 200,
    });
    renderExpansionComponent();

    const latestRadioInput = screen.getByLabelText(
      "Latest"
    ) as HTMLInputElement;
    const manifestRadioInput = screen.getByLabelText(
      "Manifest"
    ) as HTMLInputElement;

    // Verify default selection
    expect(latestRadioInput).toBeChecked();
    expect(manifestRadioInput).not.toBeChecked();

    const saveButton = screen.getByRole("button", { name: "Save" });
    const discardButton = screen.getByRole("button", {
      name: "Discard Changes",
    });
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();

    // Update form
    userEvent.click(manifestRadioInput);
    const manifestSelectWrapperDiv = await screen.findByTestId(
      "manifest-select"
    );
    const manifestSelect = manifestSelectWrapperDiv.children[0];
    userEvent.click(manifestSelect);
    const manifestOptions = screen.getAllByRole("option");
    userEvent.click(manifestOptions[0]);
    await waitFor(() => {
      const manifestSelectInput = screen.getByTestId("manifest-select-input");
      expect(manifestSelectInput).toHaveValue(
        "CMS Pre-rulemaking eCQM 2019-08-30"
      );
      expect(saveButton).toBeEnabled();
      userEvent.click(saveButton);
    });
    expect(
      screen.getByTestId("manifest-expansion-success-text")
    ).toHaveTextContent("Expansion details Updated Successfully");
    expect(
      mockMeasureServiceApi.updateMeasureTestCaseConfiguration
    ).toHaveBeenCalledWith(
      {
        manifestExpansion: {
          fullUrl:
            "https://cts.nlm.nih.gov/fhir/Library/cms-pre-rulemaking-ecqm-2019-08-30",
          id: "cms-pre-rulemaking-ecqm-2019-08-30",
        },
      },
      measure.id
    );
  });

  it("Should disable save buttons when values match previously selected values from measure store", async () => {
    mockGetManifestList.mockResolvedValue({
      data: mockManifestList,
      status: 200,
    });
    renderExpansionComponent();

    const latestRadioInput = screen.getByLabelText(
      "Latest"
    ) as HTMLInputElement;
    const manifestRadioInput = screen.getByLabelText(
      "Manifest"
    ) as HTMLInputElement;

    // Verify default selection
    expect(latestRadioInput).toBeChecked();
    expect(manifestRadioInput).not.toBeChecked();

    const saveButton = screen.getByRole("button", { name: "Save" });
    const discardButton = screen.getByRole("button", {
      name: "Discard Changes",
    });
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();

    // Update form
    userEvent.click(manifestRadioInput);
    const manifestSelectWrapperDiv = await screen.findByTestId(
      "manifest-select"
    );
    const manifestSelect = manifestSelectWrapperDiv.children[0];
    userEvent.click(manifestSelect);
    const manifestOptions = screen.getAllByRole("option");
    expect(manifestOptions).toHaveLength(3);
    userEvent.click(manifestOptions[0]);
    await waitFor(() => {
      const manifestSelectInput = screen.getByTestId("manifest-select-input");
      expect(manifestSelectInput).toHaveValue(
        "CMS Pre-rulemaking eCQM 2019-08-30"
      );
      expect(saveButton).toBeEnabled();
    });
    userEvent.click(latestRadioInput);

    expect(latestRadioInput).toBeChecked();
    expect(manifestRadioInput).not.toBeChecked();
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();
  });

  it("Should throw a toast error when we are unable to fetch manifest list from service", async () => {
    mockGetManifestList.mockRejectedValue({
      response: {
        data: {
          message:
            "401 Unauthorized from GET https://uat-cts.nlm.nih.gov/fhir/Library",
        },
        status: 401,
      },
    });
    renderExpansionComponent();

    const latestRadioInput = screen.getByLabelText(
      "Latest"
    ) as HTMLInputElement;
    const manifestRadioInput = screen.getByLabelText(
      "Manifest"
    ) as HTMLInputElement;

    // Verify default selection
    expect(latestRadioInput).toBeChecked();
    expect(manifestRadioInput).not.toBeChecked();

    const saveButton = screen.getByRole("button", { name: "Save" });
    const discardButton = screen.getByRole("button", {
      name: "Discard Changes",
    });
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();

    // Update form
    userEvent.click(manifestRadioInput);
    expect(
      await screen.findByTestId("manifest-expansion-generic-error-text")
    ).toHaveTextContent(
      "Error fetching Manifest options : 401 Unauthorized from GET https://uat-cts.nlm.nih.gov/fhir/Library"
    );
  });

  it("Should display previously selected values from measure store", async () => {
    measureStore.state.mockImplementation(
      () => measureWithTestCaseConfiguration
    );
    mockGetManifestList.mockResolvedValue({
      data: mockManifestList,
      status: 200,
    });
    renderExpansionComponent();
    const latestRadioInput = screen.getByLabelText(
      "Latest"
    ) as HTMLInputElement;
    const manifestRadioInput = screen.getByLabelText(
      "Manifest"
    ) as HTMLInputElement;

    expect(latestRadioInput).not.toBeChecked();
    expect(manifestRadioInput).toBeChecked();

    const manifestSelectInput = await screen.findByTestId(
      "manifest-select-input"
    );
    await waitFor(() => {
      expect(manifestSelectInput).toHaveValue(
        "CMS Pre-rulemaking eCQM 2019-08-30"
      );
    });
  });

  it("Should discard changes", async () => {
    measureStore.state.mockImplementation(() => measure);
    renderExpansionComponent();

    const latestRadioInput = screen.getByLabelText(
      "Latest"
    ) as HTMLInputElement;
    const manifestRadioInput = screen.getByLabelText(
      "Manifest"
    ) as HTMLInputElement;

    // Verify default selection
    expect(latestRadioInput).toBeChecked();
    expect(manifestRadioInput).not.toBeChecked();

    const saveButton = screen.getByRole("button", { name: "Save" });
    const discardButton = screen.getByRole("button", {
      name: "Discard Changes",
    });
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();

    // Update form
    userEvent.click(manifestRadioInput);
    const manifestSelect = await screen.findByTestId("manifest-select");
    expect(manifestSelect).toBeInTheDocument();

    expect(latestRadioInput).not.toBeChecked();
    expect(manifestRadioInput).toBeChecked();

    // Save button is still disabled because custom expansion is not selected
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeEnabled();
    userEvent.click(discardButton);
    const continueButtonInDiscardDialog = await screen.findByRole("button", {
      name: "Yes, Discard All Changes",
    });
    userEvent.click(continueButtonInDiscardDialog);

    // radio group input selection reverted
    expect(latestRadioInput).toBeChecked();
    expect(manifestRadioInput).not.toBeChecked();
    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();
  });

  it("Should display input fields and action buttons for a non-owner but the form is disabled", async () => {
    (checkUserCanEdit as jest.Mock).mockClear().mockImplementation(() => {
      return false;
    });
    measureStore.state.mockImplementation(
      () => measureWithTestCaseConfiguration
    );
    renderExpansionComponent();

    const latestRadioInput = screen.getByRole("textbox", {
      name: "Choose Type",
    }) as HTMLInputElement;
    expect(latestRadioInput).toHaveValue("Manifest");
    expect(latestRadioInput).toHaveAttribute("readonly");

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: "Discard Changes",
      })
    ).toBeDisabled();
  });
});

describe("Expansion component - Draft Value Set Overrides table", () => {
  // Anthracycline Injectable, the first value set declared in the QDM CQL
  const firstValueSetOid = "2.16.840.1.113883.3.1444.5.244";
  const cancerOid = "2.16.840.1.113883.3.526.3.1010";
  const raceOid = "2.16.840.1.114222.4.11.836";

  const measureWithCql = {
    ...measureWithTestCaseConfiguration,
    cql: QdmMeasureCQL,
  };

  const savedOverride = {
    oid: cancerOid,
    url: null,
    name: "Cancer",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (checkUserCanEdit as jest.Mock).mockImplementation(() => true);
    measureStore.state.mockImplementation(() => measureWithCql);
    mockGetManifestList.mockResolvedValue({
      data: mockManifestList,
      status: 200,
    });
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockResolvedValue([]);
    mockMeasureServiceApi.updateDraftValueSetOverrides = jest
      .fn()
      .mockImplementation((measureId, overrides) => Promise.resolve(overrides));
    mockMeasureServiceApi.updateMeasureTestCaseConfiguration = jest
      .fn()
      .mockResolvedValue(measureWithCql);
  });

  it("displays every value set referenced in the measure CQL once a manifest is selected", async () => {
    renderExpansionComponent();

    expect(
      await screen.findByTestId("draft-value-set-overrides-table")
    ).toBeInTheDocument();
    expect(screen.getByText("Draft Valueset Overrides")).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Valueset Name/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /OID\/URL/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Include Draft/ })
    ).toBeInTheDocument();

    // The QDM CQL declares 15 value sets, 10 of which fit on the first page
    expect(
      within(
        screen.getByTestId("draft-value-set-overrides-table-body")
      ).getAllByRole("row")
    ).toHaveLength(10);
    expect(screen.getByText("1 - 10 of 15")).toBeInTheDocument();
    expect(
      screen.getByTestId(`value-set-identifier-${firstValueSetOid}`)
    ).toHaveTextContent(firstValueSetOid);
  });

  it("defaults the Include Draft toggle to off when no override is stored", async () => {
    renderExpansionComponent();

    const toggle = await screen.findByTestId(
      `include-draft-switch-${firstValueSetOid}`
    );
    expect(toggle).not.toBeChecked();
    expect(
      mockMeasureServiceApi.getDraftValueSetOverrides
    ).toHaveBeenCalledWith(measureWithCql.id);
  });

  it("shows the Include Draft toggle as on for a stored override", async () => {
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockResolvedValue([savedOverride]);
    renderExpansionComponent();

    expect(
      await screen.findByTestId(`include-draft-switch-${cancerOid}`)
    ).toBeChecked();
    expect(
      screen.getByTestId(`include-draft-switch-${firstValueSetOid}`)
    ).not.toBeChecked();
  });

  it("persists an override when a value set is toggled on and saved", async () => {
    renderExpansionComponent();

    const toggle = await screen.findByTestId(
      `include-draft-switch-${firstValueSetOid}`
    );
    userEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());

    const saveButton = screen.getByRole("button", { name: "Save" });
    await waitFor(() => expect(saveButton).toBeEnabled());
    userEvent.click(saveButton);

    await waitFor(() =>
      expect(
        mockMeasureServiceApi.updateDraftValueSetOverrides
      ).toHaveBeenCalledWith(measureWithCql.id, [
        {
          oid: firstValueSetOid,
          url: null,
          name: "Anthracycline Injectable",
        },
      ])
    );
    expect(
      await screen.findByTestId("manifest-expansion-success-text")
    ).toHaveTextContent("Expansion details Updated Successfully");
    // the saved toggle stays on once the stored overrides are reloaded
    expect(toggle).toBeChecked();
  });

  it("removes an override when a value set is toggled off and saved", async () => {
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockResolvedValue([savedOverride]);
    renderExpansionComponent();

    const toggle = await screen.findByTestId(
      `include-draft-switch-${cancerOid}`
    );
    await waitFor(() => expect(toggle).toBeChecked());
    userEvent.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());

    userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(
        mockMeasureServiceApi.updateDraftValueSetOverrides
      ).toHaveBeenCalledWith(measureWithCql.id, [])
    );
    expect(toggle).not.toBeChecked();
  });

  it("keeps unsaved toggle selections when navigating between pages", async () => {
    renderExpansionComponent();

    const firstPageToggle = await screen.findByTestId(
      `include-draft-switch-${firstValueSetOid}`
    );
    userEvent.click(firstPageToggle);
    await waitFor(() => expect(firstPageToggle).toBeChecked());

    // Race is declared last, so it only shows up on the second page
    expect(
      screen.queryByTestId(`include-draft-switch-${raceOid}`)
    ).not.toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: "Go to page 2" }));

    const secondPageToggle = await screen.findByTestId(
      `include-draft-switch-${raceOid}`
    );
    userEvent.click(secondPageToggle);
    await waitFor(() => expect(secondPageToggle).toBeChecked());

    userEvent.click(screen.getByRole("button", { name: "Go to page 1" }));
    expect(
      await screen.findByTestId(`include-draft-switch-${firstValueSetOid}`)
    ).toBeChecked();

    userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(
        mockMeasureServiceApi.updateDraftValueSetOverrides
      ).toHaveBeenCalledWith(
        measureWithCql.id,
        expect.arrayContaining([
          expect.objectContaining({ oid: firstValueSetOid }),
          expect.objectContaining({ oid: raceOid }),
        ])
      )
    );
    expect(
      mockMeasureServiceApi.updateDraftValueSetOverrides.mock.calls[0][1]
    ).toHaveLength(2);
  });

  it("flags a stored override that the measure CQL no longer references", async () => {
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockResolvedValue([
        { oid: "2.16.840.1.999", url: null, name: "Retired Value Set" },
      ]);
    renderExpansionComponent();

    expect(
      await screen.findByTestId("draft-value-set-overrides-table")
    ).toBeInTheDocument();
    // sort by Include Draft descending to bring the stored override into view
    userEvent.click(screen.getByTestId("sort-by-includeDraft"));
    userEvent.click(screen.getByTestId("sort-by-includeDraft"));

    expect(
      await screen.findByTestId("value-set-not-in-cql-text-2.16.840.1.999")
    ).toHaveTextContent("No longer used in measure CQL");
    expect(
      screen.getByTestId("value-set-not-in-cql-icon-2.16.840.1.999")
    ).toHaveAttribute(
      "aria-label",
      "Valueset no longer used in measure CQL. This valueset is no longer referenced in the measure CQL. The draft override does not affect the measure and can be removed."
    );
    expect(
      screen.getByTestId("include-draft-switch-2.16.840.1.999")
    ).toBeChecked();
  });

  it("removes the table and leaves the stored overrides alone when switching to Latest", async () => {
    renderExpansionComponent();

    expect(
      await screen.findByTestId("draft-value-set-overrides-table")
    ).toBeInTheDocument();

    userEvent.click(screen.getByLabelText("Latest") as HTMLInputElement);

    await waitFor(() =>
      expect(
        screen.queryByTestId("draft-value-set-overrides-table")
      ).not.toBeInTheDocument()
    );

    userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(
        mockMeasureServiceApi.updateMeasureTestCaseConfiguration
      ).toHaveBeenCalled()
    );
    expect(
      mockMeasureServiceApi.updateDraftValueSetOverrides
    ).not.toHaveBeenCalled();
  });

  it("renders the table read only for a user without edit rights", async () => {
    (checkUserCanEdit as jest.Mock).mockImplementation(() => false);
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockResolvedValue([savedOverride]);
    renderExpansionComponent();

    expect(
      await screen.findByTestId("draft-value-set-overrides-table")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(`include-draft-switch-${cancerOid}`)
    ).toBeDisabled();
    expect(
      screen.getByTestId(`include-draft-switch-${firstValueSetOid}`)
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("keeps Manifest selected when stored overrides arrive", async () => {
    measureStore.state.mockImplementation(() => ({
      ...measure,
      cql: QdmMeasureCQL,
      testCaseConfiguration: { id: "test-case-config-id", sdeIncluded: false },
    }));
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockResolvedValue([savedOverride]);
    renderExpansionComponent();

    const manifestRadio = screen.getByLabelText("Manifest") as HTMLInputElement;
    userEvent.click(manifestRadio);
    expect(manifestRadio).toBeChecked();

    await waitFor(() =>
      expect(
        mockMeasureServiceApi.getDraftValueSetOverrides
      ).toHaveBeenCalledWith(measure.id)
    );
    await waitFor(() => expect(manifestRadio).toBeChecked());
    expect(screen.getByLabelText("Latest")).not.toBeChecked();
  });

  it("toasts when the stored overrides cannot be fetched", async () => {
    mockMeasureServiceApi.getDraftValueSetOverrides = jest
      .fn()
      .mockRejectedValue(
        new Error("Unable to fetch draft value set overrides for measure m1234")
      );
    renderExpansionComponent();

    expect(
      await screen.findByTestId("manifest-expansion-generic-error-text")
    ).toHaveTextContent(
      "Error fetching draft value set overrides : Unable to fetch draft value set overrides for measure m1234"
    );
  });

  it("shows the expansion for a value set in a read only dialog", async () => {
    const expansion = {
      resourceType: "ValueSet",
      id: firstValueSetOid,
      expansion: { contains: [{ code: "1", display: "Without draft" }] },
    };
    mockGetValueSetExpansion.mockResolvedValue(expansion);
    renderExpansionComponent();

    userEvent.click(
      await screen.findByTestId(`view-expansion-${firstValueSetOid}`)
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByTestId("view-value-set-expansion-url-input")
    ).toHaveValue(`http://cts.nlm.nih.gov/fhir/ValueSet/${firstValueSetOid}`);
    expect(
      within(dialog).getByTestId("view-value-set-expansion-url-input")
    ).toHaveAttribute("readonly");
    await waitFor(() =>
      expect(
        within(dialog).getByTestId("value-set-expansion-editor")
      ).toHaveValue(JSON.stringify(expansion, null, 2))
    );
    expect(
      within(dialog).getByTestId("view-value-set-expansion-close-button")
    ).toHaveTextContent("Close");
    expect(within(dialog).queryByText("Save")).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText("Discard Changes")
    ).not.toBeInTheDocument();
    expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
      { oid: firstValueSetOid, url: null, includeDraft: false },
      {
        fullUrl: mockManifestList[0].fullUrl,
        id: mockManifestList[0].id,
      }
    );
  });

  it("expands against the saved manifest before the manifest list arrives", async () => {
    // getManifestList never settles, so the dropdown options stay empty while the
    // table is already rendered from the manifest saved on the measure
    mockGetManifestList.mockReturnValue(new Promise(() => undefined));
    mockGetValueSetExpansion.mockResolvedValue({ resourceType: "ValueSet" });
    renderExpansionComponent();

    userEvent.click(
      await screen.findByTestId(`view-expansion-${firstValueSetOid}`)
    );

    await waitFor(() =>
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
        { oid: firstValueSetOid, url: null, includeDraft: false },
        measureWithTestCaseConfiguration.testCaseConfiguration.manifestExpansion
      )
    );
  });

  it("expands against the saved manifest when the manifest list cannot be fetched", async () => {
    mockGetManifestList.mockRejectedValue({
      response: { data: { message: "VSAC is down" } },
    });
    mockGetValueSetExpansion.mockResolvedValue({ resourceType: "ValueSet" });
    renderExpansionComponent();

    userEvent.click(
      await screen.findByTestId(`view-expansion-${firstValueSetOid}`)
    );

    await waitFor(() =>
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
        { oid: firstValueSetOid, url: null, includeDraft: false },
        measureWithTestCaseConfiguration.testCaseConfiguration.manifestExpansion
      )
    );
  });

  it("updates the open dialog when the Include Draft toggle is changed", async () => {
    const withoutDraft = { resourceType: "ValueSet", withDraft: false };
    const withDraft = { resourceType: "ValueSet", withDraft: true };
    mockGetValueSetExpansion.mockResolvedValue(withoutDraft);
    renderExpansionComponent();

    userEvent.click(
      await screen.findByTestId(`view-expansion-${firstValueSetOid}`)
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(
        within(dialog).getByTestId("value-set-expansion-editor")
      ).toHaveValue(JSON.stringify(withoutDraft, null, 2))
    );

    mockGetValueSetExpansion.mockResolvedValue(withDraft);
    userEvent.click(
      screen.getByTestId(`include-draft-switch-${firstValueSetOid}`),
      undefined,
      { skipPointerEventsCheck: true }
    );

    await waitFor(() =>
      expect(mockGetValueSetExpansion).toHaveBeenLastCalledWith(
        { oid: firstValueSetOid, url: null, includeDraft: true },
        {
          fullUrl: mockManifestList[0].fullUrl,
          id: mockManifestList[0].id,
        }
      )
    );
    await waitFor(() =>
      expect(
        within(dialog).getByTestId("value-set-expansion-editor")
      ).toHaveValue(JSON.stringify(withDraft, null, 2))
    );
  });

  it("leaves the stored overrides alone when the dialog is closed", async () => {
    mockGetValueSetExpansion.mockResolvedValue({ resourceType: "ValueSet" });
    renderExpansionComponent();

    userEvent.click(
      await screen.findByTestId(`view-expansion-${firstValueSetOid}`)
    );
    userEvent.click(
      await screen.findByTestId("view-value-set-expansion-close-button")
    );

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(
      mockMeasureServiceApi.updateDraftValueSetOverrides
    ).not.toHaveBeenCalled();
    expect(
      screen.getByTestId(`include-draft-switch-${firstValueSetOid}`)
    ).not.toBeChecked();
  });

  it("reports in the dialog when the expansion cannot be retrieved", async () => {
    mockGetValueSetExpansion.mockRejectedValue(
      new Error("Value Set could not be expanded")
    );
    renderExpansionComponent();

    userEvent.click(
      await screen.findByTestId(`view-expansion-${firstValueSetOid}`)
    );

    expect(
      await screen.findByTestId("view-value-set-expansion-status")
    ).toHaveTextContent("Value Set could not be expanded");
  });

  it("toasts when the overrides cannot be saved", async () => {
    mockMeasureServiceApi.updateDraftValueSetOverrides = jest
      .fn()
      .mockRejectedValue(new Error("boom"));
    renderExpansionComponent();

    const toggle = await screen.findByTestId(
      `include-draft-switch-${firstValueSetOid}`
    );
    userEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
    userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByTestId("manifest-expansion-generic-error-text")
    ).toHaveTextContent("Error updating Expansion details: boom");
  });
});
