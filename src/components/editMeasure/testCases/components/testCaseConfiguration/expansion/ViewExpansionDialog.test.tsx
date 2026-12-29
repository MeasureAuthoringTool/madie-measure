import * as React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
// @ts-ignore
import { useTerminologyServiceApi } from "@madie/madie-util";
import ViewExpansionDialog, {
  EXPANSION_ERROR_MESSAGE,
  LOADING_EXPANSION_MESSAGE,
  NO_EXPANSION_MESSAGE,
} from "./ViewExpansionDialog";
import { DraftValueSetOverrideRow } from "./DraftValueSetOverrideUtil";

jest.mock("@madie/madie-editor", () => ({
  MadieJsonEditor: ({ value, readOnly }) => (
    <textarea
      data-testid="value-set-expansion-editor"
      readOnly={readOnly}
      value={value}
      onChange={() => undefined}
    />
  ),
}));

const mockGetValueSetExpansion = jest.fn();
const mockUseTerminologyServiceApi =
  useTerminologyServiceApi as unknown as jest.Mock;

const manifestExpansion = {
  fullUrl: "https://cts.nlm.nih.gov/fhir/Library/mu2-update-2012-10-25",
  id: "mu2-update-2012-10-25",
};

const oidValueSet: DraftValueSetOverrideRow = {
  name: "Cancer",
  oid: "2.16.840.1.113883.3.526.3.1010",
  url: null,
  identifier: "2.16.840.1.113883.3.526.3.1010",
  displayIdentifier: "2.16.840.1.113883.3.526.3.1010",
  inCql: true,
};

const expansionWithDraft = {
  resourceType: "ValueSet",
  id: oidValueSet.oid,
  expansion: { contains: [{ code: "1", display: "Draft code" }] },
};

const expansionWithoutDraft = {
  resourceType: "ValueSet",
  id: oidValueSet.oid,
  expansion: { contains: [] },
};

const renderDialog = (
  props: Partial<React.ComponentProps<typeof ViewExpansionDialog>> = {}
) => {
  const onClose = jest.fn();
  const view = render(
    <ViewExpansionDialog
      open={true}
      valueSet={oidValueSet}
      includeDraft={false}
      manifestExpansion={manifestExpansion}
      onClose={onClose}
      {...props}
    />
  );
  return { ...view, onClose };
};

describe("ViewExpansionDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetValueSetExpansion.mockResolvedValue(expansionWithoutDraft);
    mockUseTerminologyServiceApi.mockImplementation(() => ({
      getValueSetExpansion: mockGetValueSetExpansion,
    }));
  });

  it("shows the value set url and its expansion, both read only", async () => {
    renderDialog();

    const urlInput = await screen.findByTestId(
      "view-value-set-expansion-url-input"
    );
    expect(urlInput).toHaveValue(
      "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113883.3.526.3.1010"
    );
    expect(urlInput).toHaveAttribute("readonly");

    const editor = await screen.findByTestId("value-set-expansion-editor");
    expect(editor).toHaveValue(JSON.stringify(expansionWithoutDraft, null, 2));
    expect(editor).toHaveAttribute("readonly");
  });

  it("offers only a Close button", async () => {
    renderDialog();

    expect(
      await screen.findByTestId("view-value-set-expansion-close-button")
    ).toHaveTextContent("Close");
    expect(screen.queryByText("Discard Changes")).not.toBeInTheDocument();
    expect(screen.queryByText("Save")).not.toBeInTheDocument();
  });

  it("closes without changing the value set when Close is selected", async () => {
    const { onClose } = renderDialog();

    userEvent.click(
      await screen.findByTestId("view-value-set-expansion-close-button")
    );

    expect(onClose).toHaveBeenCalled();
  });

  it("requests the expansion without draft content when Include Draft is off", async () => {
    renderDialog({ includeDraft: false });

    await waitFor(() =>
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
        {
          oid: oidValueSet.oid,
          url: null,
          includeDraft: false,
        },
        manifestExpansion
      )
    );
  });

  it("requests the expansion with draft content when Include Draft is on", async () => {
    renderDialog({ includeDraft: true });

    await waitFor(() =>
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
        {
          oid: oidValueSet.oid,
          url: null,
          includeDraft: true,
        },
        manifestExpansion
      )
    );
  });

  it("updates the expansion in place when Include Draft is changed while open", async () => {
    mockGetValueSetExpansion.mockResolvedValueOnce(expansionWithoutDraft);
    const { rerender } = renderDialog({ includeDraft: false });

    expect(await screen.findByTestId("value-set-expansion-editor")).toHaveValue(
      JSON.stringify(expansionWithoutDraft, null, 2)
    );

    mockGetValueSetExpansion.mockResolvedValueOnce(expansionWithDraft);
    rerender(
      <ViewExpansionDialog
        open={true}
        valueSet={oidValueSet}
        includeDraft={true}
        manifestExpansion={manifestExpansion}
        onClose={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(screen.getByTestId("value-set-expansion-editor")).toHaveValue(
        JSON.stringify(expansionWithDraft, null, 2)
      )
    );
    expect(mockGetValueSetExpansion).toHaveBeenCalledTimes(2);
  });

  it("expands a QI-Core value set by its declared url", async () => {
    const urlValueSet: DraftValueSetOverrideRow = {
      name: "Office Visit",
      oid: "2.16.840.1.113883.3.464.1003.101.12.1001",
      url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113883.3.464.1003.101.12.1001",
      identifier: "2.16.840.1.113883.3.464.1003.101.12.1001",
      displayIdentifier:
        "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113883.3.464.1003.101.12.1001",
      inCql: true,
    };
    renderDialog({ valueSet: urlValueSet });

    expect(
      await screen.findByTestId("view-value-set-expansion-url-input")
    ).toHaveValue(urlValueSet.url);
    await waitFor(() =>
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
        {
          oid: urlValueSet.oid,
          url: urlValueSet.url,
          includeDraft: false,
        },
        manifestExpansion
      )
    );
  });

  it("reports when the expansion cannot be retrieved", async () => {
    mockGetValueSetExpansion.mockRejectedValue(new Error("VSAC is down"));

    renderDialog();

    expect(
      await screen.findByTestId("view-value-set-expansion-status")
    ).toHaveTextContent("VSAC is down");
    expect(
      screen.queryByTestId("value-set-expansion-editor")
    ).not.toBeInTheDocument();
  });

  it("falls back to a generic message when the failure has no message", async () => {
    mockGetValueSetExpansion.mockRejectedValue({});

    renderDialog();

    expect(
      await screen.findByTestId("view-value-set-expansion-status")
    ).toHaveTextContent(EXPANSION_ERROR_MESSAGE);
  });

  it("reports when there is no expansion to show", async () => {
    mockGetValueSetExpansion.mockResolvedValue(null);

    renderDialog();

    expect(
      await screen.findByTestId("view-value-set-expansion-status")
    ).toHaveTextContent(NO_EXPANSION_MESSAGE);
  });

  it("shows a loading message while the expansion is fetched", async () => {
    let resolveExpansion;
    mockGetValueSetExpansion.mockReturnValue(
      new Promise((resolve) => {
        resolveExpansion = resolve;
      })
    );

    renderDialog();

    expect(
      await screen.findByTestId("view-value-set-expansion-status")
    ).toHaveTextContent(LOADING_EXPANSION_MESSAGE);

    resolveExpansion(expansionWithoutDraft);
    expect(await screen.findByTestId("value-set-expansion-editor")).toHaveValue(
      JSON.stringify(expansionWithoutDraft, null, 2)
    );
  });

  it("does not request an expansion while closed", () => {
    renderDialog({ open: false });

    expect(mockGetValueSetExpansion).not.toHaveBeenCalled();
    expect(
      screen.queryByTestId("view-value-set-expansion-url-input")
    ).not.toBeInTheDocument();
  });
});
