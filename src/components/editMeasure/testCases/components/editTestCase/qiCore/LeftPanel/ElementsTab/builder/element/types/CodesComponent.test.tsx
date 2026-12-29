import * as React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import CodesComponent from "./CodesComponent";
import userEvent from "@testing-library/user-event";
import {
  ApiContextProvider,
  ServiceConfig,
} from "../../../../../../../../../../../api/ServiceContext";
import { ElementDefinition } from "fhir/r4";
import { Model } from "@madie/madie-models";
import { ExecutionContextProvider } from "../../../../../../../routes/qiCore/ExecutionContext";
import { VALUE_SET_EXPANSION_ERROR_MESSAGES } from "./TypeUtil";

const mockGetValueSetExpansion = jest.fn();
jest.mock("@madie/madie-util", () => ({
  useTerminologyServiceApi: () => ({
    getValueSetExpansionByUrlAndVersion: mockGetValueSetExpansion,
  }),
  useOktaTokens: () => ({ getAccessToken: () => "test.jwt" }),
}));

const mockConfig = {
  fhirService: {
    baseUrl: "fhirService.com",
  },
  terminologyService: {
    baseUrl: "terminology-service.com",
  },
} as unknown as ServiceConfig;

const valueSetUrl = "http://hl7.org/fhir/ValueSet/administrative-gender";
const structureDefinition = {
  binding: {
    strength: "required",
    valueSet: valueSetUrl,
  },
} as ElementDefinition;

const mockExpansionResponse = {
  expansion: {
    contains: [
      { code: "male", display: "Male" },
      { code: "female", display: "Female" },
      { code: "other", display: "Other" },
      { code: "unknown", display: "Unknown" },
    ],
  },
};

const mockNestedExpansionResponse = {
  expansion: {
    contains: [
      {
        code: "parent",
        display: "Parent",
        contains: [
          { code: "child-a", display: "Child A" },
          {
            code: "child-b",
            display: "Child B",
            contains: [{ code: "grandchild", display: "Grandchild" }],
          },
        ],
      },
    ],
  },
};

const structureDefinitionWithExtension = {
  id: "Extension.value[x]",
  path: "Extension.value[x]",
  short: "Value of extension",
  definition:
    "Value of extension - must be one of a constrained set of the data types (see [Extensibility](http://hl7.org/fhir/R4/extensibility.html) for a list).",
  min: 1,
  max: "1",
  base: {
    path: "Extension.value[x]",
    min: 0,
    max: "1",
  },
  type: [
    {
      code: "code",
    },
  ],
  constraint: [
    {
      key: "ele-1",
      severity: "error",
      human: "All FHIR elements must have a @value or children",
      expression: "hasValue() or (children().count() > id.count())",
      xpath: "@value|f:*|h:div",
      source: "http://hl7.org/fhir/StructureDefinition/Element",
    },
  ],
  isModifier: false,
  isSummary: false,
  binding: {
    strength: "required",
    description: "Code for sex assigned at birth",
    valueSet: "http://hl7.org/fhir/us/core/ValueSet/birthsex",
  },
  mapping: [
    {
      identity: "rim",
      map: "N/A",
    },
  ],
} as ElementDefinition;

const resource = {
  resourceType: "Patient",
  id: "446b20b5-dd46-415e-9b9f-9eba6b260743",
  meta: {
    profile: [
      "http://hl7.org/fhir/us/qicore/StructureDefinition/qicore-patient",
    ],
  },
  extension: [
    {
      url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
      extension: [
        {
          url: "ombCategory",
          valueCoding: {
            code: "1002-5",
            system: "urn:oid:2.16.840.1.113883.6.238",
            display: "American Indian or Alaska Native",
            userSelected: true,
          },
        },
        {
          url: "text",
          valueString: "American Indian or Alaska Native",
        },
      ],
    },
    {
      url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity",
      extension: [
        {
          url: "ombCategory",
          valueCoding: {
            code: "2135-2",
            system: "urn:oid:2.16.840.1.113883.6.238",
            display: "Hispanic or Latino",
            userSelected: true,
          },
        },
        {
          url: "text",
          valueString: "Hispanic or Latino",
        },
      ],
    },
    {
      url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-birthsex",
      valueCode: "M",
    },
  ],
  identifier: [
    {
      type: {
        coding: [
          {
            code: "MR",
            system: "http://terminology.hl7.org/CodeSystem/v2-0203",
          },
        ],
      },
      system: "https://madie.cms.gov/",
      value: "NotscreRefAsseNotmNodxNocp",
    },
  ],
  active: true,
  name: [
    {
      use: "usual",
      text: "NotscreRefAsseNotmNodxNocp",
      family: "denompass2",
      given: ["NotscreRefAsseNotmNodxNocpdenompass2"],
    },
  ],
  gender: "male",
  birthDate: "1952-01-01",
  address: [
    {
      text: "NotscreRefAsseNotmNodxNocp, Screened Not at risk Assessed Severely Malnourished Diagnosed Care Plan, ID=NotscreRefAsseNotmNodxNocp, DOB: 01 Jan 1952",
    },
  ],
} as any;

const mockExpansionResponseWithExtension = {
  resourceType: "ValueSet",
  id: "birthsex",
  url: "http://hl7.org/fhir/us/core/ValueSet/birthsex",
  name: "BirthSex",
  title: "Birth Sex",
  status: "active",
  experimental: false,
  compose: {
    include: [
      {
        valueSet: [
          "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1",
        ],
      },
      {
        valueSet: [
          "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1021.103",
        ],
      },
    ],
  },
};

const onChangeMock = jest.fn();

const renderWithExecutionContext = (ui: React.ReactElement) =>
  render(
    <ExecutionContextProvider
      value={
        { measureState: [{ model: Model.QICORE } as any, jest.fn()] } as any
      }
    >
      {ui}
    </ExecutionContextProvider>
  );

describe("Codes Component", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });
  beforeEach(() => {
    mockGetValueSetExpansion.mockResolvedValue({
      valueSetExpansion: JSON.stringify(mockExpansionResponse),
    });
  });
  it("Should render codes component with appropriate options retrieved from API", async () => {
    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );
    await waitFor(() => {
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(valueSetUrl, "");
    });

    const codeSelectInput = screen.getByTestId("code-selector-input-Gender");
    expect(codeSelectInput).toHaveValue("female");

    const codeSelect = screen.getByRole("combobox", { name: "Gender" });

    userEvent.click(codeSelect);

    await waitFor(async () => {
      expect(await screen.getAllByRole("option")).toHaveLength(4);
    });
  });

  it("Should use the code when a concept has no display name", async () => {
    mockGetValueSetExpansion.mockResolvedValue({
      valueSetExpansion: JSON.stringify({
        expansion: {
          contains: [
            { code: "POA-Y", display: null },
            { code: "POA-1", display: "" },
            { code: "POA-2" },
            { code: "POA-3", display: "   " },
          ],
        },
      }),
    });

    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Present On Admission"}
          value={"POA-Y"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );

    expect(await screen.findByText("POA-Y")).toBeInTheDocument();

    userEvent.click(
      screen.getByRole("combobox", { name: "Present On Admission" })
    );

    for (const code of ["POA-Y", "POA-1", "POA-2", "POA-3"]) {
      expect(
        await screen.findByRole("option", { name: code })
      ).toBeInTheDocument();
    }
  });

  it("Should ignore generating the options when expansion call fails", async () => {
    mockGetValueSetExpansion.mockRejectedValue(new Error("expand failed"));

    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );

    await waitFor(() => {
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(valueSetUrl, "");
    });

    const codeSelectInput = screen.getByTestId("code-selector-input-Gender");
    expect(codeSelectInput).toHaveValue("female");

    const codeSelect = screen.getByRole("combobox", { name: "Gender" });
    userEvent.click(codeSelect);

    await waitFor(() => {
      const options = screen.queryAllByRole("option");
      expect(options).toHaveLength(0);
    });
  });

  it("Should display an error message when the expansion call fails", async () => {
    mockGetValueSetExpansion.mockRejectedValue(new Error("expand failed"));

    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );

    await waitFor(() => {
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(valueSetUrl, "");
    });

    expect(
      await screen.findByTestId("code-selector-Gender-helper-text")
    ).toHaveTextContent(VALUE_SET_EXPANSION_ERROR_MESSAGES.GENERIC_FAILURE);
  });

  it("Should display expansion errorCode and ignore returned expansion content", async () => {
    mockGetValueSetExpansion.mockResolvedValue({
      errorCode: "NOT_FOUND",
      valueSetExpansion: JSON.stringify(mockExpansionResponse),
    });

    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={undefined}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );

    expect(
      await screen.findByTestId("code-selector-Gender-helper-text")
    ).toHaveTextContent(VALUE_SET_EXPANSION_ERROR_MESSAGES.NOT_FOUND);

    userEvent.click(screen.getByRole("combobox", { name: "Gender" }));
    await waitFor(() => {
      expect(screen.queryAllByRole("option")).toHaveLength(0);
    });
  });

  it("Should flatten nested contains entries into the options list", async () => {
    mockGetValueSetExpansion.mockResolvedValue({
      valueSetExpansion: JSON.stringify(mockNestedExpansionResponse),
    });

    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={"parent"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );

    const codeSelect = screen.getByRole("combobox", { name: "Gender" });
    userEvent.click(codeSelect);

    expect(await screen.findByTestId("code-option-parent")).toBeInTheDocument();
    expect(screen.getByTestId("code-option-child-a")).toBeInTheDocument();
    expect(screen.getByTestId("code-option-child-b")).toBeInTheDocument();
    expect(screen.getByTestId("code-option-grandchild")).toBeInTheDocument();
  });

  it("Should disable the input if user cannot edit", async () => {
    renderWithExecutionContext(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={false}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
        />
      </ApiContextProvider>
    );

    await waitFor(() => {
      expect(mockGetValueSetExpansion).toHaveBeenCalledWith(valueSetUrl, "");
    });

    const codeSelect = screen.getByRole("textbox", { name: "Gender" });
    expect(codeSelect).toHaveTextContent("female");
    expect(codeSelect).toHaveAttribute("readonly");
  });

  describe("Test CodesComponent for simple extension codes", () => {
    beforeEach(() => {
      mockGetValueSetExpansion.mockResolvedValue({
        valueSetExpansion: JSON.stringify(mockExpansionResponseWithExtension),
      });
    });

    it("should fetch value set expansion for the binding value set", async () => {
      renderWithExecutionContext(
        <ApiContextProvider value={mockConfig}>
          <CodesComponent
            canEdit={true}
            label={"Patient.extension[2].value[x]"}
            value={undefined}
            onChange={onChangeMock}
            fieldRequired
            structureDefinition={structureDefinitionWithExtension}
            resource={resource}
          />
        </ApiContextProvider>
      );

      await waitFor(() => {
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          "http://hl7.org/fhir/us/core/ValueSet/birthsex",
          ""
        );
      });
    });

    it("should render the codes component with the value derived from the resource extension", async () => {
      render(
        <ApiContextProvider value={mockConfig}>
          <CodesComponent
            canEdit={true}
            label={"Patient.extension[2].value[x]"}
            value={"M"}
            onChange={onChangeMock}
            fieldRequired
            structureDefinition={structureDefinitionWithExtension}
            resource={resource}
          />
        </ApiContextProvider>
      );

      const codeSelectInput = screen.getByTestId(
        "code-selector-input-Patient.extension[2].value[x]"
      );
      expect(codeSelectInput).toHaveValue("M");
    });

    it("sets no codes when value set expansion does not contain an expansion (only compose.include)", async () => {
      renderWithExecutionContext(
        <ApiContextProvider value={mockConfig}>
          <CodesComponent
            canEdit={true}
            label={"Patient.extension[2].value[x]"}
            value={undefined}
            onChange={onChangeMock}
            fieldRequired
            structureDefinition={structureDefinitionWithExtension}
            resource={resource}
          />
        </ApiContextProvider>
      );

      await waitFor(() => {
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          "http://hl7.org/fhir/us/core/ValueSet/birthsex",
          ""
        );
      });

      const birthSexInput = screen.getByTestId(
        "code-selector-input-Patient.extension[2].value[x]"
      );
      expect(birthSexInput).toBeInTheDocument();
      expect(birthSexInput).toHaveValue("");
    });

    it("handles rejection when fetching value set expansion for the binding", async () => {
      mockGetValueSetExpansion.mockRejectedValue(new Error("error"));

      renderWithExecutionContext(
        <ApiContextProvider value={mockConfig}>
          <CodesComponent
            canEdit={true}
            label={"Patient.extension[2].value[x]"}
            value={undefined}
            onChange={onChangeMock}
            fieldRequired
            structureDefinition={structureDefinitionWithExtension}
            resource={resource}
          />
        </ApiContextProvider>
      );

      await waitFor(() => {
        expect(mockGetValueSetExpansion).toHaveBeenCalledWith(
          "http://hl7.org/fhir/us/core/ValueSet/birthsex",
          ""
        );
      });
    });

    it("when structureDefinition does not have binding", async () => {
      const structureDefinitionWithoutBinding = {
        ...structureDefinitionWithExtension,
        binding: undefined,
      } as ElementDefinition;
      render(
        <ApiContextProvider value={mockConfig}>
          <CodesComponent
            canEdit={true}
            label={"Patient.extension[2].value[x]"}
            value={undefined}
            onChange={onChangeMock}
            fieldRequired
            structureDefinition={structureDefinitionWithoutBinding}
            resource={resource}
          />
        </ApiContextProvider>
      );
      const birthSexInput = screen.getByTestId(
        "code-selector-input-Patient.extension[2].value[x]"
      );
      expect(birthSexInput).toBeInTheDocument();
      expect(birthSexInput).toHaveValue("");
    });
  });

  it("Should render delete button and handle delete action when showDeleteButton is true", async () => {
    const handleDeleteElement = jest.fn();
    render(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
          showDeleteButton={true}
          handleDeleteElement={handleDeleteElement}
        />
      </ApiContextProvider>
    );

    const deleteButton = screen.getByTestId("delete-button-Gender");
    expect(deleteButton).toBeInTheDocument();
    expect(deleteButton).toHaveAttribute("aria-label", "delete Gender");

    userEvent.click(deleteButton);
    await waitFor(() => {
      expect(handleDeleteElement).toHaveBeenCalledTimes(1);
    });
  });

  it("Should render add button and handle add action when showAddAttributeButton is true", async () => {
    const handleAddElement = jest.fn();
    render(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={true}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
          showAddAttributeButton={true}
          addTitle="Codes"
          handleAddElement={handleAddElement}
        />
      </ApiContextProvider>
    );

    const addButton = screen.getByText("Add Codes");
    expect(addButton).toBeInTheDocument();

    userEvent.click(addButton);
    await waitFor(() => {
      expect(handleAddElement).toHaveBeenCalledTimes(1);
    });
  });

  it("Should not render delete and add buttons when canEdit is false", async () => {
    const handleDeleteElement = jest.fn();
    const handleAddElement = jest.fn();
    render(
      <ApiContextProvider value={mockConfig}>
        <CodesComponent
          canEdit={false}
          label={"Gender"}
          value={"female"}
          onChange={onChangeMock}
          fieldRequired
          structureDefinition={structureDefinition}
          showDeleteButton={true}
          handleDeleteElement={handleDeleteElement}
          showAddAttributeButton={true}
          addTitle="Codes"
          handleAddElement={handleAddElement}
        />
      </ApiContextProvider>
    );

    const deleteButton = screen.queryByTestId("delete-button-Gender");
    expect(deleteButton).not.toBeInTheDocument();

    const addButton = screen.queryByText("Add Codes");
    expect(addButton).not.toBeInTheDocument();
  });
});
