import * as React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useTerminologyServiceApi } from "@madie/madie-util";
import DraftValueSetOverridesTable, {
  NOT_IN_CQL_MESSAGE,
  NOT_IN_CQL_TOOLTIP,
} from "./DraftValueSetOverridesTable";
import { DraftValueSetOverrideRow } from "./DraftValueSetOverrideUtil";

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

const manifestExpansion = {
  fullUrl: "https://cts.nlm.nih.gov/fhir/Library/mu2-update-2012-10-25",
  id: "mu2-update-2012-10-25",
};

const mockGetValueSetExpansion = jest
  .fn()
  .mockResolvedValue({ resourceType: "ValueSet" });
(useTerminologyServiceApi as unknown as jest.Mock).mockImplementation(() => ({
  getValueSetExpansion: mockGetValueSetExpansion,
}));

const buildRow = (
  index: number,
  overrides: Partial<DraftValueSetOverrideRow> = {}
): DraftValueSetOverrideRow => {
  const oid = `2.16.840.1.${index}`;
  return {
    name: `Value Set ${String(index).padStart(2, "0")}`,
    oid,
    url: null,
    identifier: oid,
    displayIdentifier: oid,
    inCql: true,
    ...overrides,
  };
};

const buildRows = (count: number): DraftValueSetOverrideRow[] =>
  Array.from({ length: count }, (_unused, index) => buildRow(index + 1));

const renderTable = (
  props: Partial<React.ComponentProps<typeof DraftValueSetOverridesTable>> = {}
) => {
  const onToggleIncludeDraft = jest.fn();
  const view = render(
    <DraftValueSetOverridesTable
      valueSets={buildRows(3)}
      includedIdentifiers={[]}
      onToggleIncludeDraft={onToggleIncludeDraft}
      canEdit={true}
      manifestExpansion={manifestExpansion}
      {...props}
    />
  );
  return { ...view, onToggleIncludeDraft };
};

const getRowNames = () =>
  within(screen.getByTestId("draft-value-set-overrides-table-body"))
    .getAllByRole("row")
    .map((row) => row.querySelector("td")?.textContent);

describe("DraftValueSetOverridesTable", () => {
  it("displays the Valueset Name, OID/URL and Include Draft columns", () => {
    renderTable();

    expect(
      screen.getByRole("columnheader", { name: /Valueset Name/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /OID\/URL/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /Include Draft/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "View Expansion" })
    ).toBeInTheDocument();
  });

  it("renders a row per value set with its name and identifier", () => {
    renderTable();

    expect(screen.getByTestId("value-set-name-2.16.840.1.1")).toHaveTextContent(
      "Value Set 01"
    );
    expect(
      screen.getByTestId("value-set-identifier-2.16.840.1.1")
    ).toHaveTextContent("2.16.840.1.1");
    expect(getRowNames()).toHaveLength(3);
  });

  it("defaults the Include Draft toggle to off and shows it on for existing overrides", () => {
    renderTable({ includedIdentifiers: ["2.16.840.1.2"] });

    expect(
      screen.getByTestId("include-draft-switch-2.16.840.1.1")
    ).not.toBeChecked();
    expect(
      screen.getByTestId("include-draft-switch-2.16.840.1.2")
    ).toBeChecked();
  });

  it("reports toggling a value set on and back off", () => {
    const { onToggleIncludeDraft } = renderTable({
      includedIdentifiers: ["2.16.840.1.2"],
    });

    userEvent.click(screen.getByTestId("include-draft-switch-2.16.840.1.1"));
    expect(onToggleIncludeDraft).toHaveBeenCalledWith("2.16.840.1.1", true);

    userEvent.click(screen.getByTestId("include-draft-switch-2.16.840.1.2"));
    expect(onToggleIncludeDraft).toHaveBeenCalledWith("2.16.840.1.2", false);
  });

  it("is read only when the user cannot edit the measure", () => {
    const { onToggleIncludeDraft } = renderTable({ canEdit: false });

    const toggle = screen.getByTestId("include-draft-switch-2.16.840.1.1");
    expect(toggle).toBeDisabled();
    userEvent.click(toggle, undefined, { skipPointerEventsCheck: true });
    expect(onToggleIncludeDraft).not.toHaveBeenCalled();
  });

  it("flags stored overrides the measure CQL no longer references", async () => {
    renderTable({
      valueSets: [
        buildRow(1),
        buildRow(2, { name: "Removed Value Set", inCql: false }),
      ],
    });

    expect(
      screen.getByTestId("value-set-not-in-cql-text-2.16.840.1.2")
    ).toHaveTextContent(NOT_IN_CQL_MESSAGE);
    expect(
      screen.queryByTestId("value-set-not-in-cql-text-2.16.840.1.1")
    ).not.toBeInTheDocument();

    const icon = screen.getByTestId("value-set-not-in-cql-icon-2.16.840.1.2");
    expect(icon).toHaveAttribute("aria-label", NOT_IN_CQL_TOOLTIP);

    userEvent.hover(icon);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      NOT_IN_CQL_TOOLTIP
    );
  });

  it("shows 10 value sets per page by default and allows 25 and 50", () => {
    renderTable({ valueSets: buildRows(60) });

    expect(getRowNames()).toHaveLength(10);
    expect(screen.getByText("1 - 10 of 60")).toBeInTheDocument();

    const limitSelect = screen
      .getAllByRole("combobox")
      .find((select) => select.id === "pagination-limit-select");
    userEvent.click(limitSelect);
    expect(
      screen.getAllByTestId("limit-option").map((option) => option.textContent)
    ).toEqual(["10", "25", "50"]);

    userEvent.click(screen.getByRole("option", { name: "25" }));
    expect(getRowNames()).toHaveLength(25);
    expect(screen.getByText("1 - 25 of 60")).toBeInTheDocument();
  });

  it("navigates between pages", () => {
    renderTable({ valueSets: buildRows(25) });

    expect(getRowNames()[0]).toContain("Value Set 01");

    userEvent.click(screen.getByRole("button", { name: "Go to page 3" }));

    expect(getRowNames()).toHaveLength(5);
    expect(getRowNames()[0]).toContain("Value Set 21");
    expect(screen.getByText("21 - 25 of 25")).toBeInTheDocument();
  });

  it("sorts by a column header, ascending then descending", () => {
    renderTable({
      valueSets: [
        buildRow(1, { name: "Beta" }),
        buildRow(2, { name: "Alpha" }),
        buildRow(3, { name: "Charlie" }),
      ],
    });

    expect(getRowNames()).toEqual(["Beta", "Alpha", "Charlie"]);

    userEvent.click(screen.getByTestId("sort-by-name"));
    expect(getRowNames()).toEqual(["Alpha", "Beta", "Charlie"]);
    expect(
      screen.getByRole("columnheader", { name: /Valueset Name/ })
    ).toHaveAttribute("aria-sort", "ascending");

    userEvent.click(screen.getByTestId("sort-by-name"));
    expect(getRowNames()).toEqual(["Charlie", "Beta", "Alpha"]);
    expect(
      screen.getByRole("columnheader", { name: /Valueset Name/ })
    ).toHaveAttribute("aria-sort", "descending");
  });

  it("sorts by the Include Draft column", () => {
    renderTable({
      valueSets: buildRows(3),
      includedIdentifiers: ["2.16.840.1.3"],
    });

    userEvent.click(screen.getByTestId("sort-by-includeDraft"));
    expect(getRowNames()).toEqual([
      "Value Set 01",
      "Value Set 02",
      "Value Set 03",
    ]);

    userEvent.click(screen.getByTestId("sort-by-includeDraft"));
    expect(getRowNames()[0]).toEqual("Value Set 03");
  });

  describe("view expansion", () => {
    beforeEach(() => {
      mockGetValueSetExpansion.mockClear();
    });

    it("opens a read only expansion dialog for the selected value set", async () => {
      renderTable();

      const viewButton = screen.getByRole("button", {
        name: "View expansion for Value Set 02",
      });
      expect(viewButton).toHaveTextContent("View");
      userEvent.click(viewButton);

      expect(
        await screen.findByTestId("view-value-set-expansion-url-input")
      ).toHaveValue("http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.2");
      expect(
        screen.getByTestId("view-value-set-expansion-close-button")
      ).toHaveTextContent("Close");
      expect(screen.queryByText("Discard Changes")).not.toBeInTheDocument();
      expect(screen.queryByText("Save")).not.toBeInTheDocument();
      await waitFor(() =>
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          { oid: "2.16.840.1.2", url: null, includeDraft: false },
          manifestExpansion
        )
      );
    });

    it("requests the expansion with draft content for an included value set", async () => {
      renderTable({ includedIdentifiers: ["2.16.840.1.1"] });

      userEvent.click(screen.getByTestId("view-expansion-2.16.840.1.1"));

      await waitFor(() =>
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          { oid: "2.16.840.1.1", url: null, includeDraft: true },
          manifestExpansion
        )
      );
    });

    it("refetches the expansion when Include Draft changes while the dialog is open", async () => {
      const { rerender } = renderTable();

      userEvent.click(screen.getByTestId("view-expansion-2.16.840.1.1"));
      await waitFor(() =>
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          { oid: "2.16.840.1.1", url: null, includeDraft: false },
          manifestExpansion
        )
      );

      rerender(
        <DraftValueSetOverridesTable
          valueSets={buildRows(3)}
          includedIdentifiers={["2.16.840.1.1"]}
          onToggleIncludeDraft={jest.fn()}
          canEdit={true}
          manifestExpansion={manifestExpansion}
        />
      );

      await waitFor(() =>
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          { oid: "2.16.840.1.1", url: null, includeDraft: true },
          manifestExpansion
        )
      );
      expect(
        screen.getByTestId("view-value-set-expansion-url-input")
      ).toBeInTheDocument();
    });

    it("closes the dialog when Close is selected", async () => {
      renderTable();

      userEvent.click(screen.getByTestId("view-expansion-2.16.840.1.1"));
      userEvent.click(
        await screen.findByTestId("view-value-set-expansion-close-button")
      );

      await waitFor(() =>
        expect(
          screen.queryByTestId("view-value-set-expansion-url-input")
        ).not.toBeInTheDocument()
      );
    });

    it("lets a user without edit rights view the expansion", async () => {
      renderTable({ canEdit: false });

      const viewButton = screen.getByTestId("view-expansion-2.16.840.1.1");
      expect(viewButton).toBeEnabled();
      userEvent.click(viewButton);

      expect(
        await screen.findByTestId("view-value-set-expansion-url-input")
      ).toBeInTheDocument();
    });

    it("does not request an expansion until a value set is selected", () => {
      renderTable();

      expect(mockGetValueSetExpansion).not.toHaveBeenCalled();
      expect(
        screen.queryByTestId("view-value-set-expansion-url-input")
      ).not.toBeInTheDocument();
    });
  });

  it("shows an empty message when the measure CQL has no value sets", () => {
    renderTable({ valueSets: [] });

    expect(
      screen.getByTestId("draft-value-set-overrides-empty")
    ).toHaveTextContent(
      "There are no value sets referenced in the measure CQL"
    );
  });

  it("shows a loading message while the stored overrides are fetched", () => {
    renderTable({ valueSets: [], loading: true });

    expect(
      screen.getByTestId("draft-value-set-overrides-empty")
    ).toHaveTextContent("Loading value sets...");
  });
});
