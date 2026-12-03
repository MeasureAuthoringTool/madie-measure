import * as React from "react";
import {
  render,
  screen,
  act,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import TypeEditor from "./TypeEditor";
import useFhirDefinitionsServiceApi, {
  FhirDefinitionsServiceApi,
} from "../../../../../../../api/useFhirDefinitionsService";
import {
  useTerminologyServiceApi,
  type TerminologyServiceApi,
} from "@madie/madie-util";
import { FormikProvider, FormikContextType, FormikProps } from "formik";
import { RequiredFieldsProvider } from "./RequiredFieldsContext";
import mockRequiredFields from "./mockRequiredFields";
import mockFormInfo from "./mockFormInfo";
import { ExecutionContextProvider } from "../../../../../../routes/qiCore/ExecutionContext";
import { useQiCoreResource } from "../../../../../../../util/QiCorePatientProvider";
import fhirUtils from "../../../../../../../api/fhirDefinitionServiceUtilities";

const getNestedProperty = (obj, path) => {
  // Split on dots, then further split segments with array indices
  // e.g., "Patient.extension[0].url" -> ["Patient", "extension", "0", "url"]
  const keys = path.split(".").flatMap((key) => {
    const match = key.match(/^([^\[]+)\[(\d+)\]$/);
    if (match) {
      return [match[1], match[2]];
    }
    return [key];
  });
  return keys.reduce((current, key) => current && current[key], obj);
};

const claimResponseValues = {
  ClaimResponse: {
    id: "test",
    order: 12,
    time: "01:23:45",
    Coding: {
      code: "",
      id: "",
      extension: {},
      system: "",
      version: "",
      display: "",
      userSelected: false,
    },
  },
};
const mockSetFieldValue = jest.fn();

//@ts-ignore
const mockFormik: FormikContextType<any> = {
  values: claimResponseValues,
  touched: {},
  getFieldProps: (label) => {
    const value = getNestedProperty(claimResponseValues, label);
    return {
      value: value,
      name: label,
      onChange: jest.fn(),
      onBlur: jest.fn(),
    };
  },
  handleChange: () => {},
  setFieldValue: mockSetFieldValue,
  setFieldTouched: jest.fn(),
};

jest.mock("@madie/madie-util", () => ({
  useOktaTokens: () => ({
    getAccessToken: () => "test.jwt",
  }),
  useTerminologyServiceApi: jest.fn(),
}));

// jest.mock("./types/MoneyComponent", () => ({ label }: any) => (
//   <div data-testid={`money-component-${label}`}>MoneyComponent Mock</div>
// ));

// jest.mock("./types/QuantityComponent", () => ({ label }: any) => (
//   <div data-testid={`quantity-component-${label}`}>QuantityComponent Mock</div>
// ));

const codingDef = {
  path: "Coding",
  definition: { resourceType: "StructureDefinition", id: "Coding" },
};
const codingTopLevelElements = [
  {
    id: "ClaimResponse.Coding.code",
    path: "ClaimResponse.Coding.code",
  },
  {
    id: "ClaimResponse.Coding.id",
    path: "ClaimResponse.Coding.id",
  },
  {
    id: "ClaimResponse.Coding.extension",
    path: "ClaimResponse.Coding.extension",
  },
  {
    id: "ClaimResponse.Coding.system",
    path: "ClaimResponse.Coding.system",
  },
  {
    id: "ClaimResponse.Coding.version",
    path: "ClaimResponse.Coding.version",
  },
  {
    id: "ClaimResponse.Coding.display",
    path: "ClaimResponse.Coding.display",
  },
  {
    id: "ClaimResponse.Coding.userSelected",
    path: "ClaimResponse.Coding.userSelected",
  },
];

const mockValueSetDefinitionBirthSex = {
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
const valueSetExpansionBirthSex = [
  {
    resourceType: "ValueSet",
    id: "2.16.840.1.113762.1.4.1",
    name: "ONCAdministrativeSex",
    title: "ONC Administrative Sex",
    status: "active",
    expansion: {
      contains: [
        {
          system:
            "http://terminology.hl7.org/CodeSystem/v3-AdministrativeGender",
          inactive: true,
          version: "2023-02-01",
          code: "F",
          display: "Female",
        },
        {
          system:
            "http://terminology.hl7.org/CodeSystem/v3-AdministrativeGender",
          inactive: true,
          version: "2023-02-01",
          code: "M",
          display: "Male",
        },
      ],
    },
  },
  {
    resourceType: "ValueSet",
    id: "2.16.840.1.113762.1.4.1021.103",
    name: "OtherOrUnknownOrRefusedToAnswer",
    title: "Other or unknown or refused to answer",
    status: "active",
    expansion: {
      contains: [
        {
          code: "ASKU",
          display: "asked but unknown",
        },
        {
          code: "OTH",
          display: "other",
        },
        {
          code: "UNK",
          display: "unknown",
        },
      ],
    },
  },
];

const structureDefinitionForExtensionValue = {
  id: "Extension.value[x]",
  path: "Extension.value[x]",
  short: "Value of extension",
  type: [
    {
      code: "code",
    },
  ],
  binding: {
    strength: "required",
    description: "Code for sex assigned at birth",
    valueSet: "http://hl7.org/fhir/us/core/ValueSet/birthsex",
  },
};

const parentStructureDefinition = {
  resourceName: null,
  category: null,
  primaryCodePath: null,
  definition: {
    resourceType: "StructureDefinition",
    id: "us-core-birthsex",
    url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-birthsex",
    name: "USCoreBirthSexExtension",
    title: "US Core Birth Sex Extension",
    type: "Extension",
  },
};

jest.mock("../../../../../../../api/useFhirDefinitionsService");
const useFhirDefinitionsServiceApiMock =
  useFhirDefinitionsServiceApi as jest.Mock<FhirDefinitionsServiceApi>;
const fhirDefinitionsServiceApiMock = {
  getResourceTree: jest.fn().mockResolvedValue(codingDef),
  getValueSetDefinition: jest
    .fn()
    .mockResolvedValue(mockValueSetDefinitionBirthSex),
} as unknown as FhirDefinitionsServiceApi;
useFhirDefinitionsServiceApiMock.mockImplementation(
  () => fhirDefinitionsServiceApiMock
);

jest.mock("../../../../../../../util/QiCorePatientProvider", () => ({
  useQiCoreResource: jest.fn(),
}));
jest.mock("../../../../../../../api/fhirDefinitionServiceUtilities", () => {
  return {
    ...jest.requireActual(
      "../../../../../../../api/fhirDefinitionServiceUtilities"
    ),
    isComponentDataType: (_type: string) => true,
    getAllChildren: jest.fn().mockReturnValue(codingTopLevelElements),
    getTopLevelElements: jest.fn().mockReturnValue(codingTopLevelElements),
    updateChildrenPaths: jest.fn().mockReturnValue(codingTopLevelElements),
  };
});

const useTerminologyServiceApiMock =
  useTerminologyServiceApi as jest.Mock<TerminologyServiceApi>;
const terminologyServiceApiMock = {
  getValueSetsExpansionForUrls: jest.fn().mockResolvedValue([]),
  getValueSetExpansionByUrlAndVersion: jest
    .fn()
    .mockResolvedValue({ valueSetExpansion: undefined }),
} as unknown as TerminologyServiceApi;
useTerminologyServiceApiMock.mockImplementation(
  () => terminologyServiceApiMock
);
const mockBundle = {
  entry: [{ resource: { resourceType: "Patient", id: "patient-1" } }],
};
describe("TypeEditor Component", () => {
  beforeEach(() => {
    (useQiCoreResource as jest.Mock).mockReturnValue({
      state: { bundle: mockBundle },
    });
    // Restore default fhir definitions service mock before each test.
    // A fresh mock is needed because jest.resetAllMocks() (called in some tests)
    // clears the jest.fn() implementations on the original fhirDefinitionsServiceApiMock.
    useFhirDefinitionsServiceApiMock.mockImplementation(
      () =>
        ({
          getResourceTree: jest.fn().mockResolvedValue(codingDef),
          getValueSetDefinition: jest
            .fn()
            .mockResolvedValue(mockValueSetDefinitionBirthSex),
        } as unknown as FhirDefinitionsServiceApi)
    );
    // Restore default terminology service mock as well, since
    // jest.resetAllMocks() (called in some tests) also clears the jest.fn()
    // implementations on the original terminologyServiceApiMock object.
    useTerminologyServiceApiMock.mockImplementation(
      () =>
        ({
          getValueSetsExpansionForUrls: jest.fn().mockResolvedValue([]),
          getValueSetExpansionByUrlAndVersion: jest
            .fn()
            .mockResolvedValue({ valueSetExpansion: undefined }),
        } as unknown as TerminologyServiceApi)
    );
  });
  test("Should render String component", () => {
    // const handleChange = jest.fn();
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.id",
              path: "ClaimResponse.id",
              min: 0,
              max: "1",
              type: [
                {
                  extension: [
                    {
                      url: "http://hl7.org/fhir/StructureDefinition/structuredefinition-fhir-type",
                      valueUrl: "id",
                    },
                  ],
                  code: "http://hl7.org/fhirpath/System.String",
                },
              ],
            }}
            label={"ClaimResponse.id"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId(
      "string-field-input-ClaimResponse.id"
    ) as HTMLInputElement;
    expect(inputField).toBeInTheDocument();
    expect(inputField.value).toBe("test");
  });

  // can't update root id, going to fake a text
  test("Should render String component, should trigger setFieldValue and setFieldTouched", async () => {
    const setFieldValue = jest.fn();
    const setFieldTouched = jest.fn();
    const onChange = jest.fn();
    const stringFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: setFieldValue,
      getFieldProps: () => ({
        label: "ClaimResponse.test",
        name: "ClaimResponse.test",
        value: "1234-abcd-ABCD",
        onChange,
        onBlur: jest.fn(),
      }),
    };

    render(
      <FormikProvider value={stringFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.test",
              path: "ClaimResponse.test",
              min: 0,
              max: "1",
              type: [
                {
                  extension: [
                    {
                      url: "http://hl7.org/fhir/StructureDefinition/structuredefinition-fhir-type",
                      valueUrl: "test",
                    },
                  ],
                  code: "http://hl7.org/fhirpath/System.String",
                },
              ],
            }}
            label={"ClaimResponse.test"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId(
      "string-field-input-ClaimResponse.test"
    ) as HTMLInputElement;
    expect(inputField).toBeInTheDocument();
    expect(inputField.value).toBe("1234-abcd-ABCD");

    userEvent.type(inputField, "1234-abcd-ABCD-5678");
    expect(onChange).toHaveBeenCalled();
  });

  test("Should render Decimal component", async () => {
    const setFieldValue = jest.fn();
    const setFieldTouched = jest.fn();
    const onChange = jest.fn();
    const decimalFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: setFieldValue,
      getFieldProps: () => ({
        label: "ClaimResponse.addItem[0].factor",
        name: "ClaimResponse.addItem[0].factor",
        value: undefined,
        onChange,
        onBlur: jest.fn(),
      }),
    };

    render(
      <FormikProvider value={decimalFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.addItem[0].factor",
              path: "ClaimResponse.addItem[0].factor",
              min: 1,
              max: "1",
              type: [
                {
                  extension: [
                    {
                      url: "http://hl7.org/fhir/StructureDefinition/structuredefinition-fhir-type",
                      valueUrl: "test",
                    },
                  ],
                  code: "decimal",
                },
              ],
            }}
            label={"ClaimResponse.addItem[0].factor"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId(
      "decimal-field-input-ClaimResponse.addItem[0].factor"
    ) as HTMLInputElement;
    expect(inputField).toBeInTheDocument();
    expect(inputField.value).toBe("");

    await userEvent.type(inputField, "1.234");
    expect(onChange).toHaveBeenCalled();
    await userEvent.type(inputField, "{backspace}".repeat(4));
    expect(inputField.value).toBe("");
    await userEvent.type(inputField, "abcdef");
    expect(inputField.value).toBe("");
    fireEvent.wheel(inputField);
    expect(inputField).not.toHaveFocus();
  });

  test("Should render Decimal multiple cardinality, when values present", async () => {
    const formik = {
      handleChange: jest.fn(),
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };
    const arrayDecimalFormik = {
      ...formik,
      values: {
        ClaimResponse: {
          addItem: [
            {
              factor: [1.5, 2.5],
            },
          ],
        },
      },
      getFieldProps: (label: string) => {
        const match = label.match(/factor\[(\d+)]/);
        if (match) {
          const index = parseInt(match[1]);
          return {
            value: [1.5, 2.5][index],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        }
      },
    };
    render(
      <FormikProvider value={arrayDecimalFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.addItem[0].factor",
              path: "ClaimResponse.addItem[0].factor",
              min: 0,
              max: "*",
              type: [
                {
                  code: "decimal",
                },
              ],
            }}
            label={"ClaimResponse.addItem[0].factor"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const input1 = screen.getByTestId(
      "decimal-field-input-ClaimResponse.addItem[0].factor[0]"
    ) as HTMLInputElement;
    expect(input1).toBeInTheDocument();
    expect(input1.value).toBe("1.5");
    const input2 = screen.getByTestId(
      "decimal-field-input-ClaimResponse.addItem[0].factor[1]"
    ) as HTMLInputElement;
    expect(input2).toBeInTheDocument();
    expect(input2.value).toBe("2.5");
  });

  test("String field should display errors and helper text", () => {
    const touched = {
      ClaimResponse: {
        id: true,
      },
    };
    const errors = {
      ClaimResponse: {
        id: "This field is required",
      },
    };
    const errorFormik = { ...mockFormik, errors, touched };
    render(
      <FormikProvider value={errorFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.id",
              path: "ClaimResponse.id",
              min: 0,
              max: "1",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.String",
                },
              ],
            }}
            resource={null}
            label={"ClaimResponse.id"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId(
      "string-field-input-ClaimResponse.id"
    );
    expect(inputField).toBeInTheDocument();
    const errorText = screen.getByText("This field is required");
    expect(errorText).toBeInTheDocument();
  });

  test("Should render Period component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.preAuthPeriod",
              path: "ClaimResponse.preAuthPeriod",
              min: 0,
              max: "1",
              type: [
                {
                  code: "Period",
                },
              ],
            }}
            canEdit={true}
            label="preAuthPeriod"
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    expect(screen.getByText("Start Date")).toBeInTheDocument();
    expect(screen.getByText("End Date")).toBeInTheDocument();
  });

  test("Should render DateTime component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "1",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.DateTime",
                },
              ],
            }}
            resource={null}
            label="ClaimResponse.date"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputDate = screen.getByTestId(
      `date-time-format-selector-field-ClaimResponse.date`
    );
    expect(inputDate).toBeInTheDocument();
  });

  test("Should render DateTime component, should trigger onChange", async () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const updatedMockFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "ClaimResponse.date",
        value: "1992-01-01T00:00:00-08:00",
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    // need to figure out how to check this mock
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "1",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.DateTime",
                },
              ],
            }}
            resource={null}
            parentStructureDefinition={null}
            canEdit={true}
            label="ClaimResponse.date"
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const dateInput = screen.getByTestId(
      `YYYY-MM-DDTHH:mm:ssZ-field-ClaimResponse.date-input`
    ) as HTMLInputElement;

    userEvent.type(dateInput, "09-26-2024");

    expect(onChange).toHaveBeenCalledWith(
      "ClaimResponse.date",
      "2024-09-26T08:00:00+00:00"
    );

    const timeInput = screen.getByPlaceholderText("hh:mm:ss aa");
    userEvent.type(timeInput, "02:45:30 PM");

    expect(onChange).toHaveBeenCalledWith(
      "ClaimResponse.date",
      "2024-09-26T14:45:30+00:00"
    );
  });

  test("Should render DateTime component, should trigger setTouched", () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const updatedMockFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "ClaimResponse.date",
        value: "2024-09-262342342343423423",
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    // need to figure out how to check this mock
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "1",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.DateTime",
                },
              ],
            }}
            resource={null}
            label="ClaimResponse.date"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    expect(updatedMockFormik.setFieldTouched).toHaveBeenCalledWith(
      "ClaimResponse.date"
    );
  });

  test("Should render Date component, should trigger onChange", () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const dateFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "ClaimResponse.date",
        value: "2019-01-01",
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    // need to figure out how to check this mock
    render(
      <FormikProvider value={dateFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "1",
              type: [
                {
                  code: "date",
                },
              ],
            }}
            label="ClaimResponse.date"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const dateField = screen.getByTestId("YYYY-MM-DD-field-ClaimResponse.date");
    expect(dateField).toBeInTheDocument();
    const dateFieldInput = screen.getByTestId(
      "YYYY-MM-DD-field-ClaimResponse.date-input"
    ) as HTMLInputElement;
    expect(dateFieldInput.value).toBe("01-01-2019");

    const formatSelectorField = screen.getByRole("combobox", {
      name: "Date Precision Level",
    });
    expect(formatSelectorField).toBeInTheDocument();
    userEvent.click(formatSelectorField);
    userEvent.click(screen.getByRole("option", { name: "YYYY" }));
    expect(onChange).toHaveBeenCalledWith("ClaimResponse.date", "2019");
  });

  test("Should render DateTime component, should trigger setTouched", () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const updatedMockFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "ClaimResponse.date",
        value: "1992-01-2342301T00:00:00234-08:00a234234",
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    // need to figure out how to check this mock
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "1",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.DateTime",
                },
              ],
            }}
            resource={null}
            label="ClaimResponse.date"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    expect(updatedMockFormik.setFieldTouched).toHaveBeenCalledWith(
      "ClaimResponse.date"
    );
  });

  test("Should render Boolean component", () => {
    const updatedMockFormik = {
      ...mockFormik,
      getFieldProps: () => ({
        label: "MedicationAbsent.meta",
        name: "MedicationAbsent.meta",
        value: `true`,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "MedicationAbsent.meta",
              path: "MedicationAbsent.meta",
              min: 0,
              max: "1",
              type: [
                {
                  code: "boolean",
                },
              ],
            }}
            label={"MedicationAbsent.meta"}
            resource={null}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(
      screen.getByTestId("boolean-input-field-MedicationAbsent.meta")
    ).toBeInTheDocument();
  });

  test("Should update Boolean component value", async () => {
    const setFieldValue = jest.fn();
    let currentValue: any = "true"; // Track the current value

    const updatedMockFormik = {
      ...mockFormik,
      setFieldValue: (field: string, value: any) => {
        currentValue = value; // Update tracked value when setFieldValue is called
        setFieldValue(field, value);
      },
      getFieldProps: () => ({
        label: "MedicationAbsent.meta",
        name: "MedicationAbsent.meta",
        value: currentValue, // Use the tracked value
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    const { rerender } = render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "MedicationAbsent.meta",
              path: "MedicationAbsent.meta",
              min: 0,
              max: "1",
              type: [{ code: "boolean" }],
            }}
            label="MedicationAbsent.meta"
            resource={null}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const selectField = screen.getByRole("combobox", {
      name: "Meta",
    });
    expect(selectField).toBeInTheDocument();

    userEvent.click(selectField);

    const falseOption = screen.getByRole("option", { name: "false" });
    userEvent.click(falseOption);
    expect(setFieldValue).toHaveBeenCalledWith("MedicationAbsent.meta", false);

    // Manually trigger re-render with updated formik value
    rerender(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "MedicationAbsent.meta",
              path: "MedicationAbsent.meta",
              min: 0,
              max: "1",
              type: [{ code: "boolean" }],
            }}
            label="MedicationAbsent.meta"
            resource={null}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    userEvent.click(selectField);

    const trueOption = screen.getByRole("option", { name: "true" });
    userEvent.click(trueOption);
    expect(setFieldValue).toHaveBeenCalledWith("MedicationAbsent.meta", true);
  });

  test("Should render URI component", () => {
    const updatedMockFormik = {
      ...mockFormik,
      getFieldProps: () => ({
        label: "DiagnosticReport.presentedForm.uri",
        name: "DiagnosticReport.presentedForm.uri",
        value: `urn:oid:2.16.840.1.113883.6.238`,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Observation.uri",
              path: "Observation.uri",
              min: 0,
              max: "1",
              type: [
                {
                  code: "uri",
                },
              ],
            }}
            label={"DiagnosticReport.presentedForm.uri"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(
      screen.getByTestId("uri-input-field-DiagnosticReport.presentedForm.uri")
    ).toBeInTheDocument();
  });
  it("Should render URI component ( invalid input validation)", async () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Observation.uri",
              path: "Observation.uri",
              min: 0,
              max: "1",
              type: [
                {
                  code: "uri",
                },
              ],
            }}
            label={"DiagnosticReport.presentedForm.uri"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId(
      "uri-input-field-DiagnosticReport.presentedForm.uri"
    );
    expect(inputField).toBeInTheDocument();
    await act(async () => {
      userEvent.type(inputField, "urn:oid:AA");
    });
    expect(mockSetFieldValue).toHaveBeenCalled();
  });

  test("Should render URL component", () => {
    const updatedMockFormik = {
      ...mockFormik,
      getFieldProps: () => ({
        label: "Observation.url",
        name: "Observation.url",
        value: `http://hl7.org/fhir/us/core/StructureDefinition/uscdi-requirement`,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Observation.url",
              path: "Observation.url",
              min: 0,
              max: "1",
              type: [
                {
                  code: "url",
                },
              ],
            }}
            canEdit={true}
            label="Observation.url"
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(
      screen.getByTestId("url-input-field-Observation.url")
    ).toBeInTheDocument();
  });

  test("Should render canonical url type attribute", async () => {
    const canonicalUri = "https://example.com/blog";
    const updatedMockFormik = {
      ...mockFormik,
      getFieldProps: () => ({
        label: "Observation.issued",
        name: "Observation.issued",
        value: canonicalUri,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };
    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "Observation.issued",
              path: "Observation.issued",
              min: 0,
              max: "1",
              type: [
                {
                  code: "canonical",
                },
              ],
            }}
            resource={undefined}
            canEdit={true}
            label="Observation.issued"
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(
      screen.getByTestId("url-input-field-Observation.issued")
    ).toHaveValue(canonicalUri);
    userEvent.type(
      screen.getByTestId("url-input-field-Observation.issued"),
      "test"
    );
    await waitFor(() => {
      expect(updatedMockFormik.setFieldValue).toHaveBeenCalled();
      expect(updatedMockFormik.setFieldTouched).toHaveBeenCalled();
    });
  });

  test("Should render Instant component for valid format", () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const updatedMockFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "Observation.issued",
        name: "Observation.issued",
        value: "2025-02-04T00:00:00.000+00:00",
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };

    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "Observation.issued",
              path: "Observation.issued",
              min: 0,
              max: "1",
              type: [
                {
                  code: "instant",
                },
              ],
            }}
            resource={undefined}
            parentStructureDefinition={undefined}
            canEdit={true}
            label="Observation.issued"
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const dateInput = screen.getByTestId("Issued_instant-input");
    expect(dateInput).toBeInTheDocument();
    expect(dateInput.getAttribute("aria-invalid")).toBe("false");
  });

  test("Should render errors if Invalid Instant format", () => {
    const errors = {
      Observation: {
        issued: "Invalid instant format",
      },
    };
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const updatedMockFormik = {
      ...mockFormik,
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      errors: errors,
      getFieldProps: () => ({
        label: "Observation.issued",
        name: "Observation.issued",
        value: "2025-02-04T00:00:00.000+00:00test",
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    };

    render(
      <FormikProvider value={updatedMockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "Observation.issued",
              path: "Observation.issued",
              min: 0,
              max: "1",
              type: [
                {
                  code: "instant",
                },
              ],
            }}
            resource={undefined}
            parentStructureDefinition={undefined}
            canEdit={true}
            label="Observation.issued"
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const dateInput = screen.getByTestId("Issued_instant-input");
    expect(dateInput).toBeInTheDocument();
    expect(dateInput.getAttribute("aria-invalid")).toBe("true");
  });

  test("Instant validation should display field errors", () => {
    const touched = {
      Observation: {
        issued: true,
      },
    };
    const errors = {
      Observation: {
        issued: "This field is required",
      },
    };
    const formik = { ...mockFormik, errors, touched };
    render(
      <FormikProvider value={formik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "Observation.issued",
              path: "Observation.issued",
              min: 0,
              max: "1",
              type: [
                {
                  code: "instant",
                },
              ],
            }}
            resource={undefined}
            parentStructureDefinition={undefined}
            canEdit={true}
            label="Observation.issued"
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId("Issued_instant-input");
    expect(inputField).toBeInTheDocument();
    expect(inputField.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByTestId("Issued_instant-helper-text")).toHaveTextContent(
      errors.Observation.issued
    );
  });

  test("Should render Date component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "1",
              type: [
                {
                  code: "date",
                },
              ],
            }}
            label="ClaimResponse.date"
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputDate = screen.getByTestId(
      `date-format-selector-field-ClaimResponse.date`
    );
    expect(inputDate).toBeInTheDocument();
  });

  test("Should render Time component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.time",
              path: "ClaimResponse.time",
              min: 0,
              max: "1",
              type: [
                {
                  extension: [
                    {
                      url: "http://hl7.org/fhir/StructureDefinition/structuredefinition-fhir-type",
                      valueUrl: "id",
                    },
                  ],
                  code: `http://hl7.org/fhir/R4/datatypes.html#time`,
                },
              ],
            }}
            label="ClaimResponse.time"
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputTime = screen.getByPlaceholderText(
      "hh:mm:ss aa"
    ) as HTMLInputElement;
    expect(inputTime.value).toBe("01:23:45 AM");
    // Change the value of the first time component to trigger change event
    userEvent.type(inputTime, "082359AM");
    expect(inputTime).toHaveValue("08:23:59 AM");
  });

  test("Should render PositiveInt component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.order",
              path: "ClaimResponse.order",
              min: 0,
              max: "1",
              type: [
                {
                  code: "positiveInt",
                },
              ],
            }}
            label={"ClaimResponse.order"}
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const inputField = screen.getByTestId(
      "integer-field-input-ClaimResponse.order"
    ) as HTMLInputElement;
    expect(inputField.value).toBe("12");
  });

  test("Should render unsignedInt component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.order",
              path: "ClaimResponse.order",
              min: 0,
              max: "1",
              type: [
                {
                  code: `unsignedInt`,
                },
              ],
            }}
            resource={null}
            label={"ClaimResponse.order"}
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputField = screen.getByTestId(
      "integer-field-input-ClaimResponse.order"
    ) as HTMLInputElement;
    expect(inputField.value).toBe("12");
  });

  test("Should render unsignedInt component", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.order",
              path: "ClaimResponse.order",
              min: 0,
              max: "1",
              type: [
                {
                  code: `http://hl7.org/fhirpath/System.Integer`,
                },
              ],
            }}
            resource={null}
            label={"ClaimResponse.order"}
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputField = screen.getByTestId(
      "integer-field-input-ClaimResponse.order"
    ) as HTMLInputElement;
    expect(inputField.value).toBe("12");
  });

  test("Should render unsignedInt component with and without [0] already added", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.order",
              path: "ClaimResponse.order",
              min: 0,
              max: "*",
              type: [
                {
                  code: `http://hl7.org/fhirpath/System.Integer`,
                },
              ],
            }}
            resource={null}
            label={"ClaimResponse.order"}
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(screen.getByText("Order 1")).toBeInTheDocument();
  });
  test("Should render unsignedInt component with [0]", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.order[0]",
              path: "ClaimResponse.order",
              min: 0,
              max: "*",
              type: [
                {
                  code: `http://hl7.org/fhirpath/System.Integer`,
                },
              ],
            }}
            resource={null}
            label={"ClaimResponse.order[0]"}
            parentStructureDefinition={null}
            canEdit={true}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(screen.getByText("Order 1")).toBeInTheDocument();
  });

  test("Should display unsupported", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              type: [
                {
                  code: "test",
                },
              ],
            }}
            parentStructureDefinition={null}
            canEdit={true}
            label={"test-label"}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(screen.getByText(`Unsupported Type [test]`)).toBeInTheDocument();
    jest.resetAllMocks();
  });

  test("Should handle missing isComponentDataType", async () => {
    const fhirDefinitionsServiceApiMock = {
      getResourceTree: jest.fn().mockResolvedValue(codingDef),
      getAllChildren: jest.fn().mockReturnValue(codingTopLevelElements),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(
      () => fhirDefinitionsServiceApiMock
    );
    const handleChange = jest.fn();

    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            type="test"
            resource={null}
            required={false}
            value="test"
            onChange={handleChange}
            structureDefinition={null}
            parentStructureDefinition={null}
            canEdit={true}
            label="test-label"
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(
      screen.queryByText(`Unsupported Type [test]`)
    ).not.toBeInTheDocument();
  });
  test("Should handle render of !isComponentDataType", async () => {
    const fhirDefinitionsServiceApiMock = {
      getResourceTree: jest.fn().mockResolvedValue(codingDef),
      getAllChildren: jest.fn().mockReturnValue(codingTopLevelElements),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(
      () => fhirDefinitionsServiceApiMock
    );

    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              type: [
                {
                  code: "Meta",
                },
              ],
            }}
            parentStructureDefinition={{}}
            canEdit={true}
            label={"ClaimResponse.meta"}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    expect(
      screen.queryByText(`Unsupported Type [test]`)
    ).not.toBeInTheDocument();
  });

  /**
   * ===========================================================================================
   * Extension Type Tests
   * ===========================================================================================
   *
   * When the TypeEditor encounters type "Extension", it renders a profiled extension.
   *
   * How Extensions work in FHIR:
   * ----------------------------
   * A Patient resource can have an "extension" array. Each entry in that array is an Extension
   * object with a "url" (identifying which extension it is) and either a direct value or nested
   * sub-extensions.
   *
   * Example: us-core-race extension on a Patient:
   * {
   *   "resourceType": "Patient",
   *   "extension": [
   *     {
   *       "url": "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
   *       "extension": [
   *         { "url": "ombCategory", "valueCoding": { "code": "1002-5", ... } },
   *         { "url": "detailed",    "valueCoding": { "code": "1023-1", ... } },
   *         { "url": "text",        "valueString": "American Indian" }
   *       ]
   *     },
   *     {
   *       "url": "http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity",
   *       "extension": []
   *     }
   *   ]
   * }
   *
   * Each profiled extension (like us-core-race) has a StructureDefinition that describes:
   *  - Which slices (sub-extensions) it supports (e.g., ombCategory, detailed, text)
   *  - What type each slice's value[x] should be (e.g., Coding for ombCategory, string for text)
   *  - The fixed URL for each slice
   *
   * The TypeEditor's Extension case:
   *  1. Fetches the extension's StructureDefinition via getResourceTree
   *  2. Extracts editable sub-elements (slices) via getEditableExtensionSubElements
   *  3. Finds the extension's index in the resource's extension array (by matching url)
   *  4. Renders ExtensionNormalizer to reorder sub-extensions to match slice order
   *  5. Renders the extension URL (non-editable) and an ExtensionComponent per slice
   * ===========================================================================================
   */

  // ---- Mock data for Extension tests ----

  /**
   * This is what getResourceTree("us-core-race") returns - a StructureDefinitionDto.
   * The snapshot.element array contains all the elements defined by the extension profile.
   * Elements with a "sliceName" are the editable sub-extension slices (ombCategory, detailed, text).
   * Each slice has an id like "Extension.extension:ombCategory" and its own nested elements
   * (e.g., Extension.extension:ombCategory.url, Extension.extension:ombCategory.value[x]).
   */
  const mockRaceExtensionProfileDef = {
    definition: {
      resourceType: "StructureDefinition",
      id: "us-core-race",
      url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
      name: "USCoreRaceExtension",
      title: "US Core Race Extension",
      type: "Extension",
      snapshot: {
        element: [
          {
            id: "Extension",
            path: "Extension",
            short: "(QI-Core)(USCDI) US Core Race Extension",
          },
          // ombCategory slice: value type is Coding
          {
            id: "Extension.extension:ombCategory",
            path: "Extension.extension",
            sliceName: "ombCategory",
            short: "American Indian or Alaska Native|Asian|...",
            min: 0,
            max: "*",
            type: [{ code: "Extension" }],
          },
          {
            id: "Extension.extension:ombCategory.url",
            path: "Extension.extension.url",
            fixedUri: "ombCategory",
            type: [{ code: "uri" }],
          },
          {
            id: "Extension.extension:ombCategory.value[x]",
            path: "Extension.extension.value[x]",
            short: "OMB Race Category value",
            type: [{ code: "Coding" }],
            binding: {
              strength: "required",
              valueSet:
                "http://hl7.org/fhir/us/core/ValueSet/omb-race-category",
            },
          },
          // detailed slice: value type is also Coding
          {
            id: "Extension.extension:detailed",
            path: "Extension.extension",
            sliceName: "detailed",
            short: "Extended Race Codes",
            min: 0,
            max: "*",
            type: [{ code: "Extension" }],
          },
          {
            id: "Extension.extension:detailed.url",
            path: "Extension.extension.url",
            fixedUri: "detailed",
            type: [{ code: "uri" }],
          },
          {
            id: "Extension.extension:detailed.value[x]",
            path: "Extension.extension.value[x]",
            short: "Detailed Race value",
            type: [{ code: "Coding" }],
            binding: {
              strength: "required",
              valueSet: "http://hl7.org/fhir/us/core/ValueSet/detailed-race",
            },
          },
          // text slice: value type is string
          {
            id: "Extension.extension:text",
            path: "Extension.extension",
            sliceName: "text",
            short: "Race Text",
            min: 1,
            max: "1",
            type: [{ code: "Extension" }],
          },
          {
            id: "Extension.extension:text.url",
            path: "Extension.extension.url",
            fixedUri: "text",
            type: [{ code: "uri" }],
          },
          {
            id: "Extension.extension:text.value[x]",
            path: "Extension.extension.value[x]",
            short: "Race Text value",
            type: [{ code: "string" }],
          },
          // Extension.url - the fixed canonical URL for the extension itself
          {
            id: "Extension.url",
            path: "Extension.url",
            fixedUri:
              "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
            type: [{ code: "uri" }],
          },
        ],
      },
    },
  };

  /**
   * structureDefinition prop for the Race extension as it appears in the Patient's
   * snapshot (e.g. Patient.extension:race). This is what the tree/element list passes
   * to TypeEditor when the user clicks on the "Race" element.
   *
   * Key properties:
   *  - type[0].code = "Extension" → triggers the Extension case in the switch
   *  - type[0].profile = ["...us-core-race"] → tells TypeEditor which profile to fetch
   *  - sliceName = "race" → identifies this as a named slice
   *  - short → displayed as a heading in the UI
   */
  const raceStructureDefinition = {
    id: "Patient.extension:race",
    path: "Patient.extension",
    sliceName: "race",
    short: "(QI-Core)(USCDI) US Core Race Extension",
    min: 0,
    max: "1",
    type: [
      {
        code: "Extension",
        profile: [
          "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
        ],
      },
    ],
  };

  /**
   * Formik values representing a Patient with a race extension that has
   * ombCategory (Coding), detailed (Coding), and text (string) sub-extensions.
   */
  const patientWithRaceExtensionValues = {
    Patient: {
      resourceType: "Patient",
      id: "test-patient-1",
      extension: [
        {
          url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
          extension: [
            {
              url: "ombCategory",
              valueCoding: {
                system: "http://terminology.hl7.org/CodeSystem/v3-NullFlavor",
                code: "ASKU",
                display: "asked but unknown",
              },
            },
            {
              url: "detailed",
              valueCoding: {
                system: "urn:oid:2.16.840.1.113883.6.238",
                code: "1023-1",
                display: "Southern Arapaho",
              },
            },
            {
              url: "text",
              valueString: "Some race text",
            },
          ],
        },
      ],
    },
  };

  test("Extension type: renders extension URL and sub-extension slices when profile is loaded", async () => {
    /**
     * Scenario: User clicks on the Race extension element in the test case builder.
     * TypeEditor receives a structureDefinition with type "Extension" and a profile URL.
     * It fetches the profile definition (us-core-race) which describes 3 slices:
     *   - ombCategory (Coding)
     *   - detailed (Coding)
     *   - text (string)
     *
     * Expected: The extension URL is displayed (non-editable), and each slice's fixedUri
     * is rendered as a label identifying which sub-extension it is.
     */
    const localFhirApi = {
      getResourceTree: jest.fn().mockResolvedValue(mockRaceExtensionProfileDef),
      getValueSetDefinition: jest.fn().mockResolvedValue(null),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(() => localFhirApi);

    const extensionFormik = {
      ...mockFormik,
      values: patientWithRaceExtensionValues,
      dirty: false,
      resetForm: jest.fn(),
      getFieldProps: (label: string) => {
        const value = getNestedProperty(patientWithRaceExtensionValues, label);
        return {
          value,
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      },
    };

    render(
      <ExecutionContextProvider
        value={{
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
        }}
      >
        <FormikProvider value={extensionFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={{ resourceType: "Patient" }}
              structureDefinition={raceStructureDefinition}
              parentStructureDefinition={{}}
              canEdit={true}
              label={"Patient.extension:race"}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    // Wait for the async profile fetch to complete — findByText retries until found or timeout
    const heading = await screen.findByText(
      "(QI-Core)(USCDI) US Core Race Extension"
    );
    expect(heading).toBeInTheDocument();

    // The extension URL input should be rendered and display the Race extension URL
    const urlInput = screen.getByDisplayValue(
      "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race"
    );
    expect(urlInput).toBeInTheDocument();

    // Each slice's fixedUri should appear, identifying the sub-extension
    expect(screen.getByText("ombCategory")).toBeInTheDocument();
    expect(screen.getByText("detailed")).toBeInTheDocument();
    expect(screen.getByText("text")).toBeInTheDocument();
  });

  test("Extension type: renders empty fragment when no extensionProfileDef is loaded yet", async () => {
    /**
     * Scenario: TypeEditor is told the type is Extension, but the async profile fetch
     * hasn't completed yet (or returns null). In this case the Extension case falls through
     * to "else { return <></> }" and renders nothing.
     */
    const localFhirApi = {
      getResourceTree: jest.fn().mockResolvedValue(null),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(() => localFhirApi);

    const extensionFormik = {
      ...mockFormik,
      values: patientWithRaceExtensionValues,
      getFieldProps: (label: string) => ({
        value: getNestedProperty(patientWithRaceExtensionValues, label),
        name: label,
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    const { container } = render(
      <FormikProvider value={extensionFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={{ resourceType: "Patient" }}
            structureDefinition={raceStructureDefinition}
            parentStructureDefinition={{}}
            canEdit={true}
            label={"Patient.extension:race"}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // Should not render the extension heading or any slice labels
    expect(
      screen.queryByText("(QI-Core)(USCDI) US Core Race Extension")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("ombCategory")).not.toBeInTheDocument();
  });

  test("Extension type: shows error message when extension URL is not found in resource extensions array", async () => {
    /**
     * Scenario: The profile definition is loaded, but the resource's extension array
     * does not contain an entry with a matching URL. This can happen if the parent
     * extension hasn't been initialized yet.
     *
     * The code does: resourceExtensions.findIndex(el => el.url === extensionProfileDef.definition.url)
     * If the result is -1, it renders an error message.
     */
    const localFhirApi = {
      getResourceTree: jest.fn().mockResolvedValue(mockRaceExtensionProfileDef),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(() => localFhirApi);

    // Formik values have an extension array but no entry matches the race URL
    const noMatchingExtensionValues = {
      Patient: {
        resourceType: "Patient",
        id: "test-patient-1",
        extension: [
          {
            url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity",
            extension: [],
          },
        ],
      },
    };

    const extensionFormik = {
      ...mockFormik,
      values: noMatchingExtensionValues,
      getFieldProps: (label: string) => ({
        value: getNestedProperty(noMatchingExtensionValues, label),
        name: label,
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    await act(async () => {
      render(
        <FormikProvider value={extensionFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={{ resourceType: "Patient" }}
              structureDefinition={raceStructureDefinition}
              parentStructureDefinition={{}}
              canEdit={true}
              label={"Patient.extension:race"}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );
    });

    expect(
      screen.getByText(
        "Extension not found in resource. Please ensure the parent extension is properly initialized."
      )
    ).toBeInTheDocument();
  });

  test("Extension type: correctly computes extensionIndex when multiple extensions exist", async () => {
    /**
     * Scenario: The Patient has two extensions - ethnicity at index 0 and race at index 1.
     * When the user clicks on Race, the code must find the correct index (1) in the
     * extension array by matching the URL to the profile definition URL.
     *
     * This means formik labels will be:
     *   Patient.extension[1].url
     *   Patient.extension[1].extension[0] (ombCategory)
     *   Patient.extension[1].extension[1] (detailed)
     *   Patient.extension[1].extension[2] (text)
     */
    const localFhirApi = {
      getResourceTree: jest.fn().mockResolvedValue(mockRaceExtensionProfileDef),
      getValueSetDefinition: jest.fn().mockResolvedValue(null),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(() => localFhirApi);

    const multiExtensionValues = {
      Patient: {
        resourceType: "Patient",
        id: "test-patient-2",
        extension: [
          {
            url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity",
            extension: [],
          },
          {
            url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race",
            extension: [
              {
                url: "ombCategory",
                valueCoding: {
                  system: "http://terminology.hl7.org/CodeSystem/v3-NullFlavor",
                  code: "ASKU",
                  display: "asked but unknown",
                },
              },
              {
                url: "detailed",
                valueCoding: {
                  system: "urn:oid:2.16.840.1.113883.6.238",
                  code: "1023-1",
                  display: "Southern Arapaho",
                },
              },
              {
                url: "text",
                valueString: "test text",
              },
            ],
          },
        ],
      },
    };

    const extensionFormik = {
      ...mockFormik,
      values: multiExtensionValues,
      dirty: false,
      resetForm: jest.fn(),
      getFieldProps: (label: string) => {
        const value = getNestedProperty(multiExtensionValues, label);
        return {
          value,
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      },
    };

    render(
      <ExecutionContextProvider
        value={{
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
        }}
      >
        <FormikProvider value={extensionFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={{ resourceType: "Patient" }}
              structureDefinition={raceStructureDefinition}
              parentStructureDefinition={{}}
              canEdit={true}
              label={"Patient.extension:race"}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    // Wait for the async profile fetch to complete
    const urlInput = await screen.findByDisplayValue(
      "http://hl7.org/fhir/us/core/StructureDefinition/us-core-race"
    );
    expect(urlInput).toBeInTheDocument();

    // All slice labels should be present
    expect(screen.getByText("ombCategory")).toBeInTheDocument();
    expect(screen.getByText("detailed")).toBeInTheDocument();
    expect(screen.getByText("text")).toBeInTheDocument();
  });

  test("Extension type: shows error when resource has no extension array", async () => {
    /**
     * Scenario: Profile definition loads, but the resource has no extension array at all.
     * resourceExtensions will be undefined, Array.isArray returns false, extensionIndex = -1.
     */
    const localFhirApi = {
      getResourceTree: jest.fn().mockResolvedValue(mockRaceExtensionProfileDef),
      getValueSetDefinition: jest.fn().mockResolvedValue(null),
    } as unknown as FhirDefinitionsServiceApi;
    useFhirDefinitionsServiceApiMock.mockImplementation(() => localFhirApi);

    const noExtensionValues = {
      Patient: {
        resourceType: "Patient",
        id: "test-patient-3",
      },
    };

    const extensionFormik = {
      ...mockFormik,
      values: noExtensionValues,
      getFieldProps: (label: string) => ({
        value: getNestedProperty(noExtensionValues, label),
        name: label,
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    await act(async () => {
      render(
        <FormikProvider value={extensionFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={{ resourceType: "Patient" }}
              structureDefinition={raceStructureDefinition}
              parentStructureDefinition={{}}
              canEdit={true}
              label={"Patient.extension:race"}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );
    });

    expect(
      screen.getByText(
        "Extension not found in resource. Please ensure the parent extension is properly initialized."
      )
    ).toBeInTheDocument();
  });

  test("onChangeForExtension: string type calls onChangeForExtension on blur", async () => {
    const onChangeForExtension = jest.fn();
    const setFieldTouched = jest.fn();
    const onBlur = jest.fn();

    const extensionStringFormik = {
      ...mockFormik,
      values: { Patient: { extension: [{ url: "test", valueString: "" }] } },
      setFieldTouched,
      getFieldProps: () => ({
        name: "Patient.extension[0].valueString",
        value: "",
        onChange: jest.fn(),
        onBlur,
      }),
    };

    render(
      <FormikProvider value={extensionStringFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Extension.value[x]",
              path: "Extension.value[x]",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.String",
                  extension: [
                    {
                      url: "http://hl7.org/fhir/StructureDefinition/structuredefinition-fhir-type",
                      valueUrl: "string",
                    },
                  ],
                },
              ],
              min: 0,
              max: "1",
            }}
            label={"Patient.extension[0].valueString"}
            canEdit={true}
            parentStructureDefinition={{
              type: [{ code: "Extension" }],
            }}
            onChangeForExtension={onChangeForExtension}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputField = screen.getByTestId(
      "string-field-input-Patient.extension[0].valueString"
    ) as HTMLInputElement;
    expect(inputField).toBeInTheDocument();

    // For string type in extension context, onChangeForExtension fires on blur.
    // The onBlur handler reads e.target.value to pass to onChangeForExtension.
    fireEvent.blur(inputField, { target: { value: "hello extension" } });

    expect(onChangeForExtension).toHaveBeenCalledWith("hello extension");
  });

  test("onChangeForExtension: decimal type calls onChangeForExtension on blur with parsed float", async () => {
    const onChangeForExtension = jest.fn();
    const onBlur = jest.fn();

    const extensionDecimalFormik = {
      ...mockFormik,
      values: { Patient: { extension: [{ url: "test", valueDecimal: 0 }] } },
      setFieldTouched: jest.fn(),
      getFieldProps: () => ({
        name: "Patient.extension[0].valueDecimal",
        value: "",
        onChange: jest.fn(),
        onBlur,
      }),
    };

    render(
      <FormikProvider value={extensionDecimalFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Extension.value[x]",
              path: "Extension.value[x]",
              type: [{ code: "decimal" }],
              min: 0,
              max: "1",
            }}
            label={"Patient.extension[0].valueDecimal"}
            canEdit={true}
            parentStructureDefinition={{
              type: [{ code: "Extension" }],
            }}
            onChangeForExtension={onChangeForExtension}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputField = screen.getByTestId(
      "decimal-field-input-Patient.extension[0].valueDecimal"
    ) as HTMLInputElement;
    expect(inputField).toBeInTheDocument();

    // Decimal type in extension context calls onChangeForExtension on blur with parseFloat
    fireEvent.blur(inputField, { target: { value: "3.14" } });

    expect(onChangeForExtension).toHaveBeenCalledWith(3.14);
  });

  test("onChangeForExtension: boolean type calls onChangeForExtension on change", async () => {
    const onChangeForExtension = jest.fn();

    const extensionBoolFormik = {
      ...mockFormik,
      values: {
        Patient: { extension: [{ url: "test", valueBoolean: false }] },
      },
      setFieldTouched: jest.fn(),
      setFieldValue: jest.fn(),
      getFieldProps: () => ({
        name: "Patient.extension[0].valueBoolean",
        value: false,
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    render(
      <FormikProvider value={extensionBoolFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Extension.value[x]",
              path: "Extension.value[x]",
              type: [{ code: "boolean" }],
              min: 0,
              max: "1",
            }}
            label={"Patient.extension[0].valueBoolean"}
            canEdit={true}
            parentStructureDefinition={{
              type: [{ code: "Extension" }],
            }}
            onChangeForExtension={onChangeForExtension}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // Boolean renders a select with "true"/"false" options
    const selectEl = screen.getByRole("combobox");
    expect(selectEl).toBeInTheDocument();

    // Change the value to "true" — triggers onChangeForExtension(true)
    userEvent.click(selectEl);
    const trueOption = screen.getByRole("option", { name: "true" });
    userEvent.click(trueOption);

    expect(onChangeForExtension).toHaveBeenCalledWith(true);
    // Should NOT call formik.setFieldValue in extension context
    expect(extensionBoolFormik.setFieldValue).not.toHaveBeenCalled();
  });

  test("onChangeForExtension: dateTime type calls onChangeForExtension on change", async () => {
    const onChangeForExtension = jest.fn();

    const extensionDateTimeFormik = {
      ...mockFormik,
      values: {
        Patient: { extension: [{ url: "test", valueDateTime: "" }] },
      },
      setFieldTouched: jest.fn(),
      setFieldValue: jest.fn(),
      getFieldProps: () => ({
        name: "Patient.extension[0].valueDateTime",
        value: "",
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    render(
      <FormikProvider value={extensionDateTimeFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Extension.value[x]",
              path: "Extension.value[x]",
              type: [{ code: "dateTime" }],
              min: 0,
              max: "1",
            }}
            label={"Patient.extension[0].valueDateTime"}
            canEdit={true}
            parentStructureDefinition={{
              type: [{ code: "Extension" }],
            }}
            onChangeForExtension={onChangeForExtension}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // DateTime input renders with a specific placeholder
    const dateTimeInput = screen.getByPlaceholderText(
      "MM-DD-YYYY"
    ) as HTMLInputElement;
    expect(dateTimeInput).toBeInTheDocument();

    // Simulate a dateTime change
    fireEvent.change(dateTimeInput, {
      target: { value: "01-15-2025" },
    });

    // In extension context, onChangeForExtension should be called instead of formik.setFieldValue
    expect(onChangeForExtension).toHaveBeenCalled();
    expect(extensionDateTimeFormik.setFieldValue).not.toHaveBeenCalled();
  });

  test("onChangeForExtension: code type calls onChangeForExtension on change", async () => {
    const onChangeForExtension = jest.fn();

    useFhirDefinitionsServiceApiMock.mockImplementation(
      () =>
        ({
          getResourceTree: jest.fn().mockResolvedValue(codingDef),
          getValueSetDefinition: jest
            .fn()
            .mockResolvedValue(mockValueSetDefinitionBirthSex),
        } as unknown as FhirDefinitionsServiceApi)
    );
    useTerminologyServiceApiMock.mockImplementation(
      () =>
        ({
          getValueSetsExpansionForUrls: jest
            .fn()
            .mockResolvedValue(valueSetExpansionBirthSex),
          getValueSetExpansionByUrlAndVersion: jest.fn().mockResolvedValue({
            valueSetExpansion: JSON.stringify({
              resourceType: "ValueSet",
              id: "birthsex-expansion",
              expansion: {
                contains: valueSetExpansionBirthSex.flatMap(
                  (vs: any) => vs.expansion?.contains ?? []
                ),
              },
            }),
          }),
        } as unknown as TerminologyServiceApi)
    );

    const extensionCodeFormik = {
      ...mockFormik,
      values: {
        Patient: {
          extension: [
            {
              url: "http://hl7.org/fhir/us/core/StructureDefinition/us-core-birthsex",
              valueCode: "",
            },
          ],
        },
      },
      setFieldTouched: jest.fn(),
      setFieldValue: jest.fn(),
      getFieldProps: () => ({
        name: "Patient.extension[0].valueCode",
        value: "",
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    await act(async () => {
      render(
        <ExecutionContextProvider
          value={{
            measureState: [null, jest.fn()],
            bundleState: [null, jest.fn()],
            valueSetsState: [[], jest.fn()],
            executionContextReady: true,
            executing: false,
            setExecuting: jest.fn(),
            contextFailure: false,
          }}
        >
          <FormikProvider value={extensionCodeFormik}>
            <RequiredFieldsProvider
              requiredFields={mockRequiredFields}
              formInfo={mockFormInfo}
            >
              <TypeEditor
                resource={null}
                structureDefinition={structureDefinitionForExtensionValue}
                label={"Patient.extension[0].valueCode"}
                canEdit={true}
                parentStructureDefinition={{
                  type: [{ code: "Extension" }],
                }}
                onChangeForExtension={onChangeForExtension}
              />
            </RequiredFieldsProvider>
          </FormikProvider>
        </ExecutionContextProvider>
      );
    });

    // Wait for the code dropdown to render with value set options
    const codeSelect = await screen.findByRole("combobox");
    expect(codeSelect).toBeInTheDocument();

    // Select a value — triggers onChangeForExtension
    await userEvent.click(codeSelect);
    const maleOption = await screen.findByRole("option", { name: "Male" });
    await userEvent.click(maleOption);

    expect(onChangeForExtension).toHaveBeenCalled();
    // In extension context, formik.setFieldValue should NOT be called directly
    expect(extensionCodeFormik.setFieldValue).not.toHaveBeenCalled();
  });

  test("Should render Coding component", async () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const mockFormik = {
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "coding",
        name: "coding",
        value: undefined,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    } as unknown as FormikProps<any>;

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [null, jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider
            requiredFields={{ coding: true }}
            formInfo={[
              "coding",
              {
                id: "coding",
                required: true,
                canBeMultipleCardinality: false,
              },
            ]}
          >
            <TypeEditor
              structureDefinition={{
                id: "coding",
                path: "coding",
                min: 1,
                max: "1",
                type: [
                  {
                    code: "Coding",
                  },
                ],
              }}
              resource={null}
              label="coding"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    const valueSetSelector = screen.getByRole("combobox", {
      name: "Value Set / Direct Reference Code",
    });
    expect(valueSetSelector).toHaveTextContent("- Select -");
  });

  test("Should render CodeableConcept component and handle onChange", async () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const mockFormik = {
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "Encounter.type[0]",
        name: "Encounter.type[0]",
        value: undefined,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
    } as unknown as FormikProps<any>;

    const valueSets = [
      [
        {
          resourceType: "ValueSet",
          id: "2.16.840.1.113762.1.4.1111.143",
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1111.143",
          name: "ObservationServices",
          title: "Observation Services",
          status: "active",
          expansion: {
            identifier: "urn:uuid:8e6b5ea2-6181-4679-8e85-e681aca3b914",
            contains: [
              {
                system: "http://snomed.info/sct",
                inactive: false,
                version: "http://snomed.info/sct/731000124108/version/20250901",
                code: "448951000124107",
                display: "Admission to observation unit (procedure)",
              },
            ],
          },
        },
      ],
    ];
    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [valueSets, jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider
            requiredFields={{ "Encounter.type[0]": true }}
            formInfo={[
              "Encounter.type[0]",
              {
                id: "Encounter.type[0]",
                required: true,
                canBeMultipleCardinality: false,
              },
            ]}
          >
            <TypeEditor
              structureDefinition={{
                id: "Encounter.type[0]",
                path: "Encounter.type",
                min: 1,
                max: "*",
                type: [
                  {
                    code: "CodeableConcept",
                  },
                ],
              }}
              resource={null}
              label="Encounter.type[0]"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    const valueSetSelector = screen.getByRole("combobox", {
      name: "Value Set / Direct Reference Code",
    });
    expect(valueSetSelector).toHaveTextContent("- Select -");
    userEvent.click(valueSetSelector);
    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(2); // Including the default "- Select -" option

    userEvent.click(options[0]);

    expect(valueSetSelector).toHaveTextContent("Custom Code");

    const codeSystem = screen.getByTestId("custom-code-system-input");
    userEvent.type(codeSystem, "http://snomed.info/sct");
    expect(codeSystem).toHaveValue("http://snomed.info/sct");
    userEvent.tab();
    const codeValue = screen.getByTestId("custom-code-input");
    userEvent.type(codeValue, "448951000124107");
    expect(codeValue).toHaveValue("448951000124107");
    userEvent.tab();

    expect(onChange).toHaveBeenLastCalledWith("Encounter.type[0].coding[0]", {
      code: "448951000124107",
      display: "448951000124107",
      system: "http://snomed.info/sct",
    });
  });

  test("Should render CodeableConcept component under multiple cardinality conditions", async () => {
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const mockFormik = {
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "Observation.code",
        name: "Observation.code",
        value: undefined,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
      values: {
        Observation: {
          test: {
            code: [{}],
          },
        },
      },
    } as unknown as FormikProps<any>;

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [null, jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider
            requiredFields={{ "Observation.test.code": true }}
            formInfo={[
              "Observation.test.code",
              {
                id: "Observation.code",
                required: true,
                canBeMultipleCardinality: false,
              },
            ]}
          >
            <TypeEditor
              structureDefinition={{
                id: "Observation.test.code",
                path: "Observation.code",
                min: 1,
                max: "*",
                type: [
                  {
                    code: "CodeableConcept",
                  },
                ],
              }}
              resource={null}
              label="Observation.test.code"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    const valueSetSelector = screen.getByRole("combobox", {
      name: "Value Set / Direct Reference Code",
    });
    expect(valueSetSelector).toHaveTextContent("- Select -");
  });

  test("Should filter out excluded child types for '[x]' definitions", async () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "SomeResource.value[x]",
              path: "SomeResource.value[x]",
              min: 0,
              max: "1",
              type: [
                {
                  code: "base64Binary",
                },
                {
                  code: "Annotation",
                },
                {
                  code: "string",
                },
              ],
            }}
            label={"SomeResource.value[x]"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );
    const filteredChildDef = screen.getByTestId(
      "string-field-input-SomeResource.valueString"
    );
    expect(filteredChildDef).toBeInTheDocument();
    expect(filteredChildDef.value).toBe("");
    const valueInput = (await screen.findByTestId(
      "string-field-input-SomeResource.valueString"
    )) as HTMLInputElement;
    await userEvent.type(valueInput, "250");
  });

  test("Should render PeriodDateTimeComponent when label ends with .period and childDefs contain .start and .end", () => {
    const mockFormik = {
      ...jest.requireActual("formik"),
      touched: {},
      errors: {},
      getFieldProps: () => ({
        label: "ClaimResponse.period",
        name: "ClaimResponse.period",
        value: "",
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
      setFieldTouched: jest.fn(),
      setFieldValue: jest.fn(),
    };

    // childDefs are not used in this test but kept for reference
    // const childDefs = [
    //   { id: "ClaimResponse.period.start" },
    //   { id: "ClaimResponse.period.end" },
    // ];

    jest.spyOn(React, "useMemo").mockImplementationOnce((fn) => fn());
    jest.mocked = jest.fn();

    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider requiredFields={{}} formInfo={[]}>
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.period",
              path: "ClaimResponse.period",
              min: 0,
              max: "1",
              type: [{ code: "Period" }],
            }}
            label={"ClaimResponse.period"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    expect(screen.getByText("Start Date")).toBeInTheDocument();
    expect(screen.getByText("End Date")).toBeInTheDocument();
  });

  test("Should render PeriodDateTimeComponent for ClaimResponse.period with time format", () => {
    const mockFormik = {
      touched: {},
      errors: {},
      getFieldProps: (label: string) => ({
        label,
        name: label,
        value:
          label === "ClaimResponse.period"
            ? {
                start: "2024-09-26T08:00:00+00:00",
                end: "2024-09-27T14:45:30+00:00",
              }
            : "",
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
      setFieldTouched: jest.fn(),
      setFieldValue: jest.fn(),
    };

    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider requiredFields={{}} formInfo={[]}>
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "ClaimResponse.period",
              path: "ClaimResponse.period",
              min: 0,
              max: "1",
              type: [{ code: "Period" }],
            }}
            label={"ClaimResponse.period"}
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    expect(screen.getByText("Start Date")).toBeInTheDocument();
    expect(screen.getByText("End Date")).toBeInTheDocument();
    const timeInputs = screen.getAllByPlaceholderText("MM-DD-YYYYTHH:mm:ssZ");
    expect(timeInputs.length).toBeGreaterThanOrEqual(2);
  });

  test("TypeEditor renders IdentifierComponent fields for Identifier type", async () => {
    const mockFormik = {
      values: {},
      touched: {},
      errors: {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
      getFieldProps: jest.fn().mockReturnValue({
        value: "",
        onChange: jest.fn(),
        onBlur: jest.fn(),
        name: "MedicationRequest.identifier[0]",
      }),
    };

    const identifierElementDef = {
      id: "MedicationRequest.identifier[0]",
      path: "MedicationRequest.identifier",
      type: [{ code: "Identifier" }],
      min: 0,
      max: "*",
    };
    const mockFormInfo = [
      ["MedicationRequest.identifier", identifierElementDef],
      [
        "MedicationRequest.identifier.use",
        {
          id: "MedicationRequest.identifier.use",
          type: [{ code: "code" }],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "MedicationRequest.identifier.type",
        {
          id: "MedicationRequest.identifier.type",
          type: [{ code: "CodeableConcept" }],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "MedicationRequest.identifier.system",
        {
          id: "MedicationRequest.identifier.system",
          type: [{ code: "uri" }],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "MedicationRequest.identifier.value",
        {
          id: "MedicationRequest.identifier.value",
          type: [{ code: "string" }],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "MedicationRequest.identifier.period",
        {
          id: "MedicationRequest.identifier.period",
          type: [{ code: "Period" }],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "MedicationRequest.identifier.assigner",
        {
          id: "MedicationRequest.identifier.assigner",
          type: [
            {
              code: "Reference",
              targetProfile: [
                "http://hl7.org/fhir/StructureDefinition/Organization",
              ],
            },
          ],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
    ];

    // Override the global mock to return false for this test
    const fhirUtils = require("../../../../../../../api/fhirDefinitionServiceUtilities");
    jest
      .spyOn(fhirUtils, "isComponentDataType")
      .mockImplementation((type) => (type === "Identifier" ? false : true));

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [null, jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider requiredFields={{}} formInfo={mockFormInfo}>
            <TypeEditor
              label="MedicationRequest.identifier[0]"
              canEdit={true}
              resource={{ resourceType: "MedicationRequest" }}
              structureDefinition={identifierElementDef}
              fieldRequired={false}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    expect(await screen.findByLabelText("Use")).toBeInTheDocument();
    expect(
      await screen.findByLabelText("Value Set / Direct Reference Code")
    ).toBeInTheDocument();
    expect(await screen.findByLabelText("System")).toBeInTheDocument();
    expect(await screen.findByLabelText("Value")).toBeInTheDocument();
    expect(await screen.findByLabelText("Start Date")).toBeInTheDocument();
    expect(await screen.findByLabelText("End Date")).toBeInTheDocument();
    expect(screen.getByTestId("reference-type-select-0")).toBeInTheDocument();
  });

  test("TypeEditor renders TimingComponent fields for Timing type", async () => {
    const mockFormik = {
      values: {},
      touched: {},
      errors: {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
      getFieldProps: jest.fn().mockReturnValue({
        value: "",
        onChange: jest.fn(),
        onBlur: jest.fn(),
        name: "MedicationRequest.timing",
      }),
    };

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [null, jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider requiredFields={{}} formInfo={{}}>
            <TypeEditor
              label="MedicationRequest.timing"
              canEdit={true}
              resource={{}}
              structureDefinition={{
                id: "MedicationRequest.timing",
                path: "MedicationRequest.timing",
                type: [{ code: "Timing" }],
                min: 0,
                max: "*",
              }}
              fieldRequired={false}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );
    expect(await screen.findByText("Event[0]")).toBeInTheDocument();
    expect(await screen.findByLabelText("Repeat.Bounds")).toBeInTheDocument();
    expect(await screen.findByLabelText("Count")).toBeInTheDocument();
    expect(await screen.findByLabelText("Count Max")).toBeInTheDocument();
    expect(await screen.findByLabelText("Repeat.Duration")).toBeInTheDocument();
    expect(
      await screen.findByLabelText("Repeat.DurationMax")
    ).toBeInTheDocument();

    const repeatUnits = screen.getAllByLabelText("Unit(s)");
    expect(repeatUnits.length).toBe(2);

    expect(await screen.findByLabelText("Frequency")).toBeInTheDocument();
    expect(await screen.findByLabelText("Frequency Max")).toBeInTheDocument();
    expect(await screen.findByLabelText("Repeat.Period")).toBeInTheDocument();
    expect(
      await screen.findByLabelText("Repeat.PeriodMax")
    ).toBeInTheDocument();
    expect(
      await screen.findByLabelText("Repeat.Day of Week[0]")
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Repeat.Time of Day[0]")
    ).toBeInTheDocument();
    expect(await screen.findByLabelText("Repeat.When[0]")).toBeInTheDocument();
    expect(await screen.findByLabelText("Offset")).toBeInTheDocument();
    expect(await screen.findByText("Code")).toBeInTheDocument();
  });

  test("Should render Range component", async () => {
    const mockFormik: FormikContextType<any> = {
      values: {
        "Observation.referenceRange[0].age": {
          low: { value: "1" },
          high: { value: "10" },
        },
      },
      touched: {},
      getFieldProps: (label) => {
        const value = getNestedProperty(mockFormik.values, label);
        return { value, name: label, onChange: jest.fn(), onBlur: jest.fn() };
      },
      handleChange: () => {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider requiredFields={{}} formInfo={[]}>
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.referenceRange[0].age",
                type: [{ code: "Range" }],
                required: false,
                canBeMultipleCardinality: false,
                max: "1",
                min: 0,
              }}
              label="Observation.referenceRange[0].age"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    // Verify mocked QuantityComponents for Low and High
    const lowComponent = await screen.findByTestId(
      "decimal-field-Observation.referenceRange[0].age.low.value"
    );
    expect(lowComponent).toBeInTheDocument();

    const highComponent = await screen.findByTestId(
      "decimal-field-Observation.referenceRange[0].age.high.value"
    );
    expect(highComponent).toBeInTheDocument();

    // Assert Comparator is NOT present
    expect(screen.queryByLabelText(/Comparator/i)).not.toBeInTheDocument();
  });

  test("Should render Ratio component", async () => {
    const mockFormik: FormikContextType<any> = {
      values: {
        "Observation.valueRatio": {
          numerator: { value: "1" },
          denominator: { value: "10" },
        },
      },
      touched: {},
      getFieldProps: (label) => {
        const value = getNestedProperty(mockFormik.values, label);
        return { value, name: label, onChange: jest.fn(), onBlur: jest.fn() };
      },
      handleChange: () => {},
    } as unknown as FormikContextType<any>;

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider requiredFields={{}} formInfo={[]}>
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.value[x]",
                type: [{ code: "Ratio" }],
                required: false,
                canBeMultipleCardinality: false,
                max: "1",
                min: 0,
              }}
              label="Observation.valueRatio"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    const numeratorComponent = await screen.findByTestId(
      "decimal-field-Observation.valueRatio.numerator.value"
    );
    expect(numeratorComponent).toBeInTheDocument();

    const denominatorComponent = await screen.findByTestId(
      "decimal-field-Observation.valueRatio.denominator.value"
    );
    expect(denominatorComponent).toBeInTheDocument();

    expect(screen.queryByText("Comparator")).not.toBeInTheDocument();
  });

  test("renders QuantityComponent fields correctly", async () => {
    useFhirDefinitionsServiceApiMock.mockImplementation(
      () =>
        ({
          getValueSetDefinition: jest.fn().mockResolvedValue({
            resourceType: "ValueSet",
            url: "http://hl7.org/fhir/ValueSet/quantity-comparator",
            expansion: {
              contains: [
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: "<",
                  display: "Less than",
                },
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: "<=",
                  display: "Less or Equal to",
                },
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: ">=",
                  display: "Greater or Equal to",
                },
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: ">",
                  display: "Greater than",
                },
              ],
            },
          }),
        } as unknown as FhirDefinitionsServiceApi)
    );

    const mockFormikQuantity: FormikContextType<any> = {
      values: {
        "Observation.valueQuantity": {
          comparator: ">",
          value: 10,
          code: "mg",
          unit: "milligram",
          system: "http://unitsofmeasure.org",
        },
      },
      touched: {},
      getFieldProps: (label) => {
        const value = getNestedProperty(mockFormikQuantity.values, label);
        return { value, name: label, onChange: jest.fn(), onBlur: jest.fn() };
      },
      handleChange: () => {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormikQuantity}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.valueQuantity",
                path: "Observation.valueQuantity",
                min: 0,
                max: "1",
                type: [{ code: "Quantity" }],
              }}
              label="Observation.valueQuantity"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    // Comparator
    const comparator = await screen.findByLabelText("Comparator");
    expect(comparator).toBeInTheDocument();

    // Value input
    const valueInput = await screen.findByTestId(
      "decimal-field-input-Observation.valueQuantity.value"
    );
    expect(valueInput).toBeInTheDocument();

    // Code input
    const codeInput = await screen.findByTestId("code-input-input");
    expect(codeInput).toBeInTheDocument();
  });
  test("renders QuantityComponent fields correctly with multiple cardinality", async () => {
    useFhirDefinitionsServiceApiMock.mockImplementation(
      () =>
        ({
          getValueSetDefinition: jest.fn().mockResolvedValue({
            resourceType: "ValueSet",
            url: "http://hl7.org/fhir/ValueSet/quantity-comparator",
            expansion: {
              contains: [
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: "<",
                  display: "Less than",
                },
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: "<=",
                  display: "Less or Equal to",
                },
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: ">=",
                  display: "Greater or Equal to",
                },
                {
                  system: "http://hl7.org/fhir/quantity-comparator",
                  code: ">",
                  display: "Greater than",
                },
              ],
            },
          }),
        } as unknown as FhirDefinitionsServiceApi)
    );

    const mockFormikQuantity: FormikContextType<any> = {
      values: {
        "Observation.valueQuantity": {
          comparator: ">",
          value: 10,
          code: "mg",
          unit: "milligram",
          system: "http://unitsofmeasure.org",
        },
      },
      touched: {},
      getFieldProps: (label) => {
        const value = getNestedProperty(mockFormikQuantity.values, label);
        return { value, name: label, onChange: jest.fn(), onBlur: jest.fn() };
      },
      handleChange: () => {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormikQuantity}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.valueQuantity",
                path: "Observation.valueQuantity",
                min: 0,
                max: "*",
                type: [{ code: "Quantity" }],
              }}
              label="Observation.valueQuantity"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    // Comparator
    const comparator = await screen.findByLabelText("Comparator");
    expect(comparator).toBeInTheDocument();

    // Value input
    const valueInput = await screen.findByTestId(
      "decimal-field-input-Observation.valueQuantity[0].value"
    );

    expect(valueInput).toBeInTheDocument();

    // Code input
    const codeInput = await screen.findByTestId("code-input-input");
    expect(codeInput).toBeInTheDocument();
  });

  test("renders SimpleQuantityComponent fields correctly inside TypeEditor", async () => {
    const fhirDefinitionsServiceApiMock = {
      getResourceTree: jest.fn().mockResolvedValue(codingDef),
      getValueSetDefinition: jest.fn().mockResolvedValue({
        resourceType: "ValueSet",
        url: "http://hl7.org/fhir/ValueSet/quantity-comparator",
        expansion: {
          contains: [
            {
              system: "http://hl7.org/fhir/quantity-comparator",
              code: "<",
              display: "Less than",
            },
            {
              system: "http://hl7.org/fhir/quantity-comparator",
              code: "<=",
              display: "Less or Equal to",
            },
            {
              system: "http://hl7.org/fhir/quantity-comparator",
              code: ">=",
              display: "Greater or Equal to",
            },
            {
              system: "http://hl7.org/fhir/quantity-comparator",
              code: ">",
              display: "Greater than",
            },
          ],
        },
      }),
    } as unknown as FhirDefinitionsServiceApi;

    useFhirDefinitionsServiceApiMock.mockImplementation(
      () => fhirDefinitionsServiceApiMock
    );

    const mockFormikSimpleQuantity: FormikContextType<any> = {
      values: {
        "Observation.simpleQuantity": {
          value: 5,
          unit: "kg",
          system: "http://unitsofmeasure.org",
          code: "kg",
        },
      },
      touched: {},
      getFieldProps: (label) => {
        const value = getNestedProperty(mockFormikSimpleQuantity.values, label);
        return { value, name: label, onChange: jest.fn(), onBlur: jest.fn() };
      },
      handleChange: () => {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormikSimpleQuantity}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.simpleQuantity",
                path: "Observation.simpleQuantity",
                min: 0,
                max: "1",
                type: [
                  {
                    code: "Quantity",
                    profile: [
                      "http://hl7.org/fhir/StructureDefinition/SimpleQuantity",
                    ],
                  },
                ],
              }}
              label="Observation.simpleQuantity"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    // Value input
    const valueInput = await screen.findByTestId(
      "decimal-field-input-Observation.simpleQuantity.value"
    );
    expect(valueInput).toBeInTheDocument();

    // Code input
    const codeInput = await screen.findByTestId("code-input-input");
    expect(codeInput).toBeInTheDocument();

    // Comparator should NOT exist
    const comparator = screen.queryByLabelText("Comparator");
    expect(comparator).not.toBeInTheDocument();
  });

  test("updates Formik when MoneyComponent value or currency changes", async () => {
    useTerminologyServiceApiMock.mockImplementation(
      () =>
        ({
          getValueSetsExpansionForUrls: jest.fn().mockResolvedValue([]),
          getValueSetExpansionByUrlAndVersion: jest.fn().mockResolvedValue({
            valueSetExpansion: JSON.stringify({
              resourceType: "ValueSet",
              url: "http://hl7.org/fhir/ValueSet/currencies",
              expansion: {
                contains: [
                  {
                    system: "urn:iso:std:iso:4217",
                    code: "CAD",
                    display: "Canadian dollar",
                  },
                  {
                    system: "urn:iso:std:iso:4217",
                    code: "USD",
                    display: "United States dollar",
                  },
                  {
                    system: "urn:iso:std:iso:4217",
                    code: "USN",
                    display: "United States dollar (next day) (funds code)",
                  },
                ],
              },
            }),
          }),
        } as unknown as TerminologyServiceApi)
    );

    const claimResource = {
      id: "1",
      resourceType: "Claim",
      total: { value: 100, currency: "USD" },
    };

    const mockFormik: FormikContextType<any> = {
      values: { Claim: claimResource },
      touched: {},
      getFieldProps: (label) => {
        const value = getNestedProperty(mockFormik.values, label);
        return {
          value,
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      },
      handleChange: () => {},
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [[], jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Claim.total",
                path: "Claim.total",
                min: 0,
                max: "1",
                type: [
                  {
                    code: "Money",
                  },
                ],
              }}
              label="Claim.total"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );
    const valueInput = (await screen.findByTestId(
      "decimal-field-input-Claim.total.value"
    )) as HTMLInputElement;
    expect(valueInput).toBeInTheDocument();
    expect(valueInput.value).toBe("100");

    await userEvent.clear(valueInput);
    await userEvent.type(valueInput, "250");
    expect(valueInput);

    const currencySelect = await screen.findByLabelText("Currency");
    expect(currencySelect).toBeInTheDocument();

    userEvent.click(currencySelect);
    const cadOption = await screen.findByRole("option", {
      name: "Canadian dollar",
    });
    userEvent.click(cadOption);

    expect(mockFormik.setFieldValue).toHaveBeenCalledWith(
      "Claim.total.currency",
      "CAD"
    );
    await waitFor(() => {
      expect(currencySelect).toHaveTextContent("Canadian dollar");
    });
  });

  // ========== NEW TESTS FOR ARRAY RENDERING AND CARDINALITY ==========

  describe("Array rendering and multiple cardinality", () => {
    const formik = {
      handleChange: jest.fn(),
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
    };
    test("Should render multiple string components when values is an array with multiple cardinality", () => {
      const arrayFormik = {
        ...formik,
        values: {
          Patient: {
            name: [
              {
                family: "Doe",
                given: ["John", "Johnny", "Jonathan"],
              },
            ],
          },
        },
        getFieldProps: (label: string) => {
          const match = label.match(/given\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["John", "Johnny", "Jonathan"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={arrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Patient.name.given",
                path: "Patient.name.given",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "string",
                  },
                ],
              }}
              label="Patient.name[0].given"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Check values
      expect(
        (
          screen.getByTestId(
            "string-field-input-Patient.name[0].given[0]"
          ) as HTMLInputElement
        ).value
      ).toBe("John");
      expect(
        (
          screen.getByTestId(
            "string-field-input-Patient.name[0].given[1]"
          ) as HTMLInputElement
        ).value
      ).toBe("Johnny");
      expect(
        (
          screen.getByTestId(
            "string-field-input-Patient.name[0].given[2]"
          ) as HTMLInputElement
        ).value
      ).toBe("Jonathan");

      // Add button should only appear on the last element
      const addButtons = screen.getAllByText("Add Given");
      expect(addButtons).toHaveLength(1);
      // click the add button
      userEvent.click(addButtons[0]);

      // Should call setFieldValue
      expect(formik.setFieldValue).toHaveBeenCalled();
    });

    test("Should render DateTime components as array when multiple cardinality", () => {
      const dateTimeArrayFormik = {
        ...formik,
        values: {
          MedicationRequest: {
            dosageInstruction: [
              {
                timing: {
                  event: ["2024-01-01", "2024-02-01"],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/event\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["2024-01-01", "2024-02-01"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={dateTimeArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "MedicationRequest.dosageInstruction.timing.event",
                path: "MedicationRequest.dosageInstruction.timing.event",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "dateTime",
                  },
                ],
              }}
              label="MedicationRequest.dosageInstruction[0].timing.event"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      const datetime1 = screen.getByTestId(
        "YYYY-MM-DD-field-MedicationRequest.dosageInstruction[0].timing.event[0]-input"
      ) as HTMLInputElement;
      const datetime2 = screen.getByTestId(
        "YYYY-MM-DD-field-MedicationRequest.dosageInstruction[0].timing.event[1]"
      );
      // Should render 2 DateTime components
      expect(datetime1).toBeInTheDocument();
      expect(datetime2).toBeInTheDocument();

      // let's change the value of the first datetime component to trigger change event
      userEvent.type(datetime1, "09-02-2025");
      expect(datetime1.value).toEqual("09-02-2025");
      expect(formik.setFieldValue).toHaveBeenCalled();
      expect(formik.setFieldTouched).toHaveBeenCalled();
    });

    test("Should render Time components as array when multiple cardinality", () => {
      const timeArrayFormik = {
        ...formik,
        values: {
          MedicationRequest: {
            dosageInstruction: [
              {
                timing: {
                  timeOfDay: ["10:30:10", "11:30:10"],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/timeOfDay\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["10:30:10", "11:30:10"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={timeArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "MedicationRequest.dosageInstruction.timing.timeOfDay",
                path: "MedicationRequest.dosageInstruction.timing.timeOfDay",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "time",
                  },
                ],
              }}
              label="MedicationRequest.dosageInstruction[0].timing.timeOfDay"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );
      const times = screen.getAllByPlaceholderText("hh:mm:ss aa");
      expect(times.length).toEqual(2);
      // Change the value of the first time component to trigger change event
      userEvent.type(times[0], "082359AM");
      expect(times[0]).toHaveValue("08:23:59 AM");
      expect(formik.setFieldTouched).toHaveBeenCalled();
    });

    test("Should render Code components as array when multiple cardinality", () => {
      const codeArrayFormik = {
        ...formik,
        values: {
          MedicationRequest: {
            dosageInstruction: [
              {
                timing: {
                  dayOfWeek: ["mon", "tue"],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/dayOfWeek\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["mon", "tue"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={codeArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "MedicationRequest.dosageInstruction.timing.dayOfWeek",
                path: "MedicationRequest.dosageInstruction.timing.dayOfWeek",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "code",
                  },
                ],
              }}
              label="MedicationRequest.dosageInstruction[0].timing.dayOfWeek"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Should render 2 Code components
      const codeInput1 = screen.getByTestId(
        "code-selector-input-MedicationRequest.dosageInstruction[0].timing.dayOfWeek[0]"
      ) as HTMLInputElement;
      expect(codeInput1.value).toEqual("mon");
      const codeInput2 = screen.getByTestId(
        "code-selector-input-MedicationRequest.dosageInstruction[0].timing.dayOfWeek[1]"
      ) as HTMLInputElement;
      expect(codeInput2.value).toEqual("tue");
    });

    test("Should render Canonical/URL components as array when multiple cardinality", () => {
      const canonicalArrayFormik = {
        ...formik,
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesCanonical: [
                    "http://example.org/ActivityDefinition/1",
                    "http://example.org/ActivityDefinition/2",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesCanonical\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: [
                "http://example.org/ActivityDefinition/1",
                "http://example.org/ActivityDefinition/2",
              ][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={canonicalArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesCanonical",
                path: "CarePlan.activity.detail.instantiatesCanonical",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "canonical",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesCanonical"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Should render 2 URL components (canonical uses UrlComponent)
      const urlInput1 = screen.getByTestId(
        "url-input-field-CarePlan.activity[0].detail.instantiatesCanonical[0]"
      ) as HTMLInputElement;
      expect(urlInput1.value).toEqual(
        "http://example.org/ActivityDefinition/1"
      );
      const urlInput2 = screen.getByTestId(
        "url-input-field-CarePlan.activity[0].detail.instantiatesCanonical[1]"
      ) as HTMLInputElement;
      expect(urlInput2.value).toEqual(
        "http://example.org/ActivityDefinition/2"
      );

      // Add button should only appear on the last element
      const addButtons = screen.getAllByText("Add Instantiates Canonical");
      expect(addButtons).toHaveLength(1);
    });

    test("Should handle clicking add button for canonical arrays", () => {
      const canonicalArrayFormik = {
        ...formik,
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesCanonical: [
                    "http://example.org/ActivityDefinition/1",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesCanonical\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["http://example.org/ActivityDefinition/1"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={canonicalArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesCanonical",
                path: "CarePlan.activity.detail.instantiatesCanonical",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "canonical",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesCanonical"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      const addButtons = screen.getAllByText("Add Instantiates Canonical");
      expect(addButtons).toHaveLength(1);

      // Click the add button
      userEvent.click(addButtons[0]);

      // Should call setFieldValue to add new element
      expect(canonicalArrayFormik.setFieldValue).toHaveBeenCalled();
    });

    test("Should render URI components as array when multiple cardinality", () => {
      const uriArrayFormik = {
        ...formik,
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesUri: [
                    "http://example.org/uri/1",
                    "http://example.org/uri/2",
                    "http://example.org/uri/3",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesUri\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: [
                "http://example.org/uri/1",
                "http://example.org/uri/2",
                "http://example.org/uri/3",
              ][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={uriArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesUri",
                path: "CarePlan.activity.detail.instantiatesUri",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "uri",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesUri"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Should render 3 URI components
      const uriInput1 = screen.getByTestId(
        "uri-input-field-CarePlan.activity[0].detail.instantiatesUri[0]"
      ) as HTMLInputElement;
      expect(uriInput1.value).toEqual("http://example.org/uri/1");

      const uriInput2 = screen.getByTestId(
        "uri-input-field-CarePlan.activity[0].detail.instantiatesUri[1]"
      ) as HTMLInputElement;
      expect(uriInput2.value).toEqual("http://example.org/uri/2");

      const uriInput3 = screen.getByTestId(
        "uri-input-field-CarePlan.activity[0].detail.instantiatesUri[2]"
      ) as HTMLInputElement;
      expect(uriInput3.value).toEqual("http://example.org/uri/3");

      // Add button should only appear on the last element
      const addButtons = screen.getAllByText("Add Instantiates Uri");
      expect(addButtons).toHaveLength(1);
    });

    test("Should handle clicking add button for uri arrays", () => {
      const uriArrayFormik = {
        ...formik,
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesUri: ["http://example.org/uri/1"],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesUri\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["http://example.org/uri/1"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={uriArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesUri",
                path: "CarePlan.activity.detail.instantiatesUri",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "uri",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesUri"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      const addButtons = screen.getAllByText("Add Instantiates Uri");
      expect(addButtons).toHaveLength(1);

      // Click the add button
      userEvent.click(addButtons[0]);

      // Should call setFieldValue to add new element
      expect(uriArrayFormik.setFieldValue).toHaveBeenCalled();
    });

    test("Should show delete buttons for canonical arrays with multiple elements", () => {
      const canonicalArrayFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesCanonical: [
                    "http://example.org/ActivityDefinition/1",
                    "http://example.org/ActivityDefinition/2",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesCanonical\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: [
                "http://example.org/ActivityDefinition/1",
                "http://example.org/ActivityDefinition/2",
              ][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={canonicalArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesCanonical",
                path: "CarePlan.activity.detail.instantiatesCanonical",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "canonical",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesCanonical"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // All elements should have a delete button
      const deleteButtons = screen.queryAllByTestId(/delete-button-/);
      expect(deleteButtons).toHaveLength(2);

      const secondDeleteButton = screen.getByTestId(
        "delete-button-CarePlan.activity[0].detail.instantiatesCanonical[1]"
      );
      expect(secondDeleteButton).toBeInTheDocument();
    });

    test("Should handle clicking delete button for canonical arrays", () => {
      const canonicalArrayFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesCanonical: [
                    "http://example.org/ActivityDefinition/1",
                    "http://example.org/ActivityDefinition/2",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesCanonical\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: [
                "http://example.org/ActivityDefinition/1",
                "http://example.org/ActivityDefinition/2",
              ][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={canonicalArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesCanonical",
                path: "CarePlan.activity.detail.instantiatesCanonical",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "canonical",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesCanonical"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Only one delete button should be shown (for the second element)
      const deleteButtons = screen.getAllByLabelText(
        /^delete CarePlan\.activity\[0]\.detail\.instantiatesCanonical\[1]$/
      );
      expect(deleteButtons).toHaveLength(1);

      // Click the delete button (which belongs to the second element)
      userEvent.click(deleteButtons[0]);

      // Should call setFieldValue to remove the second element
      expect(canonicalArrayFormik.setFieldValue).toHaveBeenCalledWith(
        "CarePlan.activity[0].detail.instantiatesCanonical",
        ["http://example.org/ActivityDefinition/1"]
      );
    });

    test("Should show delete buttons for uri arrays with multiple elements", () => {
      const uriArrayFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesUri: [
                    "http://example.org/uri/1",
                    "http://example.org/uri/2",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesUri\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["http://example.org/uri/1", "http://example.org/uri/2"][
                index
              ],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={uriArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesUri",
                path: "CarePlan.activity.detail.instantiatesUri",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "uri",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesUri"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // All element should have a delete button
      const deleteButtons = screen.queryAllByTestId(/delete-button-/);
      expect(deleteButtons).toHaveLength(2);

      const secondDeleteButton = screen.getByTestId(
        "delete-button-CarePlan.activity[0].detail.instantiatesUri[1]"
      );
      expect(secondDeleteButton).toBeInTheDocument();
    });

    test("Should handle clicking delete button for uri arrays", () => {
      const uriArrayFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          CarePlan: {
            activity: [
              {
                detail: {
                  instantiatesUri: [
                    "http://example.org/uri/1",
                    "http://example.org/uri/2",
                  ],
                },
              },
            ],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/instantiatesUri\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["http://example.org/uri/1", "http://example.org/uri/2"][
                index
              ],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={uriArrayFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "CarePlan.activity.detail.instantiatesUri",
                path: "CarePlan.activity.detail.instantiatesUri",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "uri",
                  },
                ],
              }}
              label="CarePlan.activity[0].detail.instantiatesUri"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Only one delete button should be shown (for the second element)
      const deleteButtons = screen.getAllByLabelText(
        /^delete CarePlan\.activity\[0]\.detail\.instantiatesUri\[1]$/
      );
      expect(deleteButtons).toHaveLength(1);

      // Click the delete button (which belongs to the second element)
      userEvent.click(deleteButtons[0]);

      // Should call setFieldValue to remove the second element
      expect(uriArrayFormik.setFieldValue).toHaveBeenCalledWith(
        "CarePlan.activity[0].detail.instantiatesUri",
        ["http://example.org/uri/1"]
      );
    });

    test("Should render Quantity components as array when multiple cardinality", async () => {
      useFhirDefinitionsServiceApiMock.mockImplementation(
        () =>
          ({
            getValueSetDefinition: jest.fn().mockResolvedValue({
              resourceType: "ValueSet",
              url: "http://hl7.org/fhir/ValueSet/quantity-comparator",
              expansion: {
                contains: [
                  {
                    system: "http://hl7.org/fhir/quantity-comparator",
                    code: "<",
                    display: "Less than",
                  },
                  {
                    system: "http://hl7.org/fhir/quantity-comparator",
                    code: "<=",
                    display: "Less or Equal to",
                  },
                  {
                    system: "http://hl7.org/fhir/quantity-comparator",
                    code: ">=",
                    display: "Greater or Equal to",
                  },
                  {
                    system: "http://hl7.org/fhir/quantity-comparator",
                    code: ">",
                    display: "Greater than",
                  },
                ],
              },
            }),
          } as unknown as FhirDefinitionsServiceApi)
      );

      const quantityValues = {
        Device: {
          property: {
            valueQuantity: [
              {
                comparator: ">",
                value: 10,
                code: "mg",
                unit: "milligram",
                system: "http://unitsofmeasure.org",
              },
              {
                comparator: "<=",
                value: 20,
                code: "g",
                unit: "gram",
                system: "http://unitsofmeasure.org",
              },
            ],
          },
        },
      };

      //@ts-ignore
      const mockFormikQuantity: FormikContextType<any> = {
        values: quantityValues,
        touched: {},
        errors: {},
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        handleChange: jest.fn(),
        getFieldProps: jest.fn(),
      };

      mockFormikQuantity.getFieldProps.mockImplementation((path) => {
        const value = path
          .replace(/\[(\d+)]/g, ".$1")
          .split(".")
          .reduce(
            (obj, key) => (obj ? obj[key] : undefined),
            mockFormikQuantity.values
          );

        return {
          name: path,
          value,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      });

      render(
        <ExecutionContextProvider
          value={{
            measureState: [null, jest.fn()],
            bundleState: [null, jest.fn()],
            valueSetsState: [[], jest.fn()],
            executionContextReady: true,
            executing: false,
            setExecuting: jest.fn(),
            contextFailure: false,
          }}
        >
          <FormikProvider value={mockFormikQuantity}>
            <RequiredFieldsProvider
              requiredFields={mockRequiredFields}
              formInfo={mockFormInfo}
            >
              <TypeEditor
                resource={null}
                structureDefinition={{
                  id: "Device.property.valueQuantity",
                  path: "Device.property.valueQuantity",
                  min: 0,
                  max: "*",
                  type: [{ code: "Quantity" }],
                }}
                label="Device.property.valueQuantity"
                canEdit={true}
                parentStructureDefinition={null}
              />
            </RequiredFieldsProvider>
          </FormikProvider>
        </ExecutionContextProvider>
      );

      const valInput1 = await screen.findByTestId(
        "decimal-field-input-Device.property.valueQuantity[0].value"
      );
      expect(valInput1.value).toBe("10");

      const valInput2 = await screen.findByTestId(
        "decimal-field-input-Device.property.valueQuantity[1].value"
      );
      expect(valInput2.value).toBe("20");

      const codeInputs = await screen.findAllByTestId("code-input-input");
      const comparatorInputs = await screen.findAllByTestId(
        "code-selector-input-Comparator"
      );
      expect(codeInputs).toHaveLength(2);
      expect(comparatorInputs).toHaveLength(2);

      expect(comparatorInputs[0]).toHaveValue(">");
      expect(comparatorInputs[1]).toHaveValue("<=");

      expect(codeInputs[0]).toHaveValue("milligram");
      expect(codeInputs[1]).toHaveValue("gram");

      const addButtons = screen.getAllByText("Add Value Quantity");
      expect(addButtons).toHaveLength(1);

      userEvent.click(addButtons[0]);

      expect(mockFormikQuantity.setFieldValue).toHaveBeenCalled();
    });

    test("Should not show add button for root level elements", () => {
      const rootFormik = {
        ...mockFormik,
        values: {
          ClaimResponse: {
            id: ["id1", "id2"],
          },
        },
        getFieldProps: (label) => {
          if (label.includes("[")) {
            return {
              value: label.includes("[0]") ? "id1" : "id2",
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
          return {
            value: ["id1", "id2"],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      render(
        <FormikProvider value={rootFormik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "ClaimResponse.id",
                path: "ClaimResponse.id",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "string",
                  },
                ],
              }}
              label="ClaimResponse.id"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Should not show add button for root level elements (id is root level)
      const addButtons = screen.queryAllByText("Id");
      expect(addButtons).toHaveLength(0);
    });

    // Helper for Reference array tests
    const renderReferenceTypeEditor = (
      label: string,
      providerValues: any[],
      setFieldValueMock = jest.fn()
    ) => {
      (useQiCoreResource as jest.Mock).mockReturnValue({
        state: {
          bundle: {
            entry: [
              { resource: { resourceType: "Practitioner", id: "pract-1" } },
              { resource: { resourceType: "Practitioner", id: "pract-2" } },
            ],
          },
        },
        loading: false,
        error: null,
      });

      const referenceFormik = {
        ...mockFormik,
        values: { ClaimResponse: { addItem: [{ provider: providerValues }] } },
        setFieldValue: setFieldValueMock,
        getFieldProps: () => ({
          value: { reference: "Practitioner/pract-1" },
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        }),
      } as unknown as FormikProps<any>;

      return render(
        <ExecutionContextProvider
          value={{
            measureState: [null, jest.fn()],
            bundleState: [null, jest.fn()],
            valueSetsState: [null, jest.fn()],
            executionContextReady: true,
            executing: false,
            setExecuting: jest.fn(),
            contextFailure: false,
          }}
        >
          <FormikProvider value={referenceFormik}>
            <RequiredFieldsProvider
              requiredFields={{}}
              formInfo={[
                [
                  "ClaimResponse.addItem.provider",
                  { id: "ClaimResponse.addItem.provider", max: "*", min: 0 },
                ],
              ]}
            >
              <TypeEditor
                structureDefinition={{
                  id: "ClaimResponse.addItem.provider",
                  path: "ClaimResponse.addItem.provider",
                  min: 0,
                  max: "*",
                  type: [
                    {
                      code: "Reference",
                      targetProfile: [
                        "http://hl7.org/fhir/StructureDefinition/Practitioner",
                      ],
                    },
                  ],
                }}
                label={label}
                canEdit={true}
                parentStructureDefinition={null}
              />
            </RequiredFieldsProvider>
          </FormikProvider>
        </ExecutionContextProvider>
      );
    };

    test("Should render Reference components as array when multiple cardinality", () => {
      renderReferenceTypeEditor("ClaimResponse.addItem[0].provider", [
        { reference: "Practitioner/pract-1" },
        { reference: "Practitioner/pract-2" },
      ]);
      expect(screen.getByTestId("reference-type-select-0")).toBeInTheDocument();
      expect(screen.getByTestId("reference-type-select-1")).toBeInTheDocument();
    });

    test("Should render Reference with replaced trailing index when label already has index", () => {
      // Nested array to simulate label with trailing index resolving to array
      renderReferenceTypeEditor("ClaimResponse.addItem[0].provider[0]", [
        [
          { reference: "Practitioner/pract-1" },
          { reference: "Practitioner/pract-2" },
        ],
      ]);
      expect(screen.getByTestId("reference-type-select-0")).toBeInTheDocument();
      expect(screen.getByTestId("reference-type-select-1")).toBeInTheDocument();
    });

    test("Should handle clicking delete button for Reference arrays", async () => {
      const setFieldValueMock = jest.fn();
      renderReferenceTypeEditor(
        "ClaimResponse.addItem[0].provider",
        [
          { reference: "Practitioner/pract-1" },
          { reference: "Practitioner/pract-2" },
        ],
        setFieldValueMock
      );

      await userEvent.click(
        screen.getByTestId("delete-button-ClaimResponse.addItem[0].provider[1]")
      );

      expect(setFieldValueMock).toHaveBeenCalledWith(
        "ClaimResponse.addItem[0].provider",
        [{ reference: "Practitioner/pract-1" }]
      );
    });

    test("Should handle clicking Add button for Reference arrays", async () => {
      const setFieldValueMock = jest.fn();
      renderReferenceTypeEditor(
        "ClaimResponse.addItem[0].provider",
        [{ reference: "Practitioner/pract-1" }],
        setFieldValueMock
      );

      // Find and click the Add Provider button
      const addButton = screen.getByRole("button", { name: /add provider/i });
      expect(addButton).toBeInTheDocument();
      await userEvent.click(addButton);

      // setFieldValue should be called with the array path and new array with empty object
      expect(setFieldValueMock).toHaveBeenCalledWith(
        "ClaimResponse.addItem[0].provider",
        expect.arrayContaining([
          expect.objectContaining({ reference: "Practitioner/pract-1" }),
          expect.objectContaining({}),
        ])
      );
    });

    // Adding test cases for few component to test the delete sub element functionalities
    test("Should clear value when deleting the last StringComponent element", () => {
      const stringFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          Patient: {
            name: [{ given: ["John"] }],
          },
        },
        getFieldProps: (label) => {
          return {
            value: "John",
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      render(
        <FormikProvider value={stringFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Patient.name.given",
                path: "Patient.name.given",
                min: 0,
                max: "*",
                type: [{ code: "string" }],
              }}
              label="Patient.name[0].given"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Find and click the delete button for the only element
      const deleteButton = screen.getByTestId(
        "delete-button-Patient.name[0].given[0]"
      );
      userEvent.click(deleteButton);

      // Should call setFieldValue to clear the last element (set to empty array with empty string)
      expect(stringFormik.setFieldValue).toHaveBeenCalledWith(
        "Patient.name[0].given",
        [""]
      );
    });

    test("Should clear value when deleting the last DecimalComponent element", () => {
      const decimalFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          ClaimResponse: {
            addItem: [{ factor: [1.5] }],
          },
        },
        getFieldProps: (label) => {
          return {
            value: 1.5,
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      render(
        <FormikProvider value={decimalFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "ClaimResponse.addItem.factor",
                path: "ClaimResponse.addItem.factor",
                min: 0,
                max: "*",
                type: [{ code: "decimal" }],
              }}
              label="ClaimResponse.addItem[0].factor"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Find and click the delete button for the only element
      const deleteButton = screen.getByTestId(
        "delete-button-ClaimResponse.addItem[0].factor[0]"
      );
      userEvent.click(deleteButton);

      // Should call setFieldValue to clear the last element
      expect(decimalFormik.setFieldValue).toHaveBeenCalledWith(
        "ClaimResponse.addItem[0].factor",
        [""]
      );
    });

    test("Should clear value when deleting the last QuantityComponent element", () => {
      const quantityFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          Observation: {
            referenceRange: [
              {
                low: [{ value: 10, unit: "mg" }],
              },
            ],
          },
        },
        getFieldProps: (label) => {
          if (label.includes("value")) {
            return {
              value: 10,
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
          return {
            value: "mg",
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      render(
        <FormikProvider value={quantityFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.referenceRange.low",
                path: "Observation.referenceRange.low",
                min: 0,
                max: "*",
                type: [{ code: "Quantity" }],
              }}
              label="Observation.referenceRange[0].low"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Find and click the delete button for the only element
      const deleteButton = screen.getByTestId(
        "delete-button-Observation.referenceRange[0].low[0]"
      );
      userEvent.click(deleteButton);

      // Should call setFieldValue to clear the last element (Quantity gets empty object)
      expect(quantityFormik.setFieldValue).toHaveBeenCalledWith(
        "Observation.referenceRange[0].low",
        [{}]
      );
    });

    test("Should handle delete for StringComponent with multiple elements", () => {
      const stringFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          Patient: {
            name: [{ given: ["John", "Jane", "Bob"] }],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/given\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: ["John", "Jane", "Bob"][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={stringFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Patient.name.given",
                path: "Patient.name.given",
                min: 0,
                max: "*",
                type: [{ code: "string" }],
              }}
              label="Patient.name[0].given"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Find and click the delete button for the second element
      const deleteButton = screen.getByTestId(
        "delete-button-Patient.name[0].given[1]"
      );
      userEvent.click(deleteButton);

      // Should call setFieldValue to remove the second element
      expect(stringFormik.setFieldValue).toHaveBeenCalledWith(
        "Patient.name[0].given",
        ["John", "Bob"]
      );
    });

    test("Should handle delete for DecimalComponent with multiple elements", () => {
      const decimalFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          ClaimResponse: {
            addItem: [{ factor: [1.5, 2.0, 3.5] }],
          },
        },
        getFieldProps: (label) => {
          const match = label.match(/factor\[(\d+)]/);
          if (match) {
            const index = parseInt(match[1]);
            return {
              value: [1.5, 2.0, 3.5][index],
              name: label,
              onChange: jest.fn(),
              onBlur: jest.fn(),
            };
          }
        },
      };

      render(
        <FormikProvider value={decimalFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "ClaimResponse.addItem.factor",
                path: "ClaimResponse.addItem.factor",
                min: 0,
                max: "*",
                type: [{ code: "decimal" }],
              }}
              label="ClaimResponse.addItem[0].factor"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      // Find and click the delete button for the first element
      const deleteButton = screen.getByTestId(
        "delete-button-ClaimResponse.addItem[0].factor[0]"
      );
      userEvent.click(deleteButton);

      // Should call setFieldValue to remove the first element
      expect(decimalFormik.setFieldValue).toHaveBeenCalledWith(
        "ClaimResponse.addItem[0].factor",
        [2.0, 3.5]
      );
    });
  });
  test("Should render a reference component", () => {
    const mockBundle = {
      entry: [{ resource: { resourceType: "Patient", id: "patient-1" } }],
    };

    (useQiCoreResource as jest.Mock).mockReturnValue({
      state: { bundle: mockBundle },
      loading: false,
      error: null,
    });
    const onChange = jest.fn();
    const setFieldTouched = jest.fn();
    const mockFormik = {
      setFieldTouched: setFieldTouched,
      setFieldValue: onChange,
      getFieldProps: () => ({
        label: "Claim.patient",
        name: "Claim.patient",
        value: undefined,
        setFieldTouched: jest.fn(),
        setFieldValue: jest.fn(),
      }),
      values: {},
    } as unknown as FormikProps<any>;

    render(
      <ExecutionContextProvider
        value={{
          measureState: [null, jest.fn()],
          bundleState: [null, jest.fn()],
          valueSetsState: [null, jest.fn()],
          executionContextReady: true,
          executing: false,
          setExecuting: jest.fn(),
          contextFailure: false,
        }}
      >
        <FormikProvider value={mockFormik}>
          <RequiredFieldsProvider
            requiredFields={{ "Claim.patient": true }}
            formInfo={[
              "Claim.patient",
              {
                id: "Claim.patient",
                required: true,
                canBeMultipleCardinality: false,
              },
            ]}
          >
            <TypeEditor
              structureDefinition={{
                id: "Claim.patient",
                path: "Claim.patient",
                min: 0,
                max: "*",
                type: [
                  {
                    code: "Reference",
                    targetProfile: [
                      "http://hl7.org/fhir/StructureDefinition/Patient",
                    ],
                  },
                ],
              }}
              label="Claim.patient"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      </ExecutionContextProvider>
    );

    const referenceSelect = screen.getByRole("combobox", {
      name: "Reference Type",
    });
    expect(referenceSelect).toBeInTheDocument();
    expect(referenceSelect).toHaveTextContent("Select");
  });

  test("Should render Integer components as array when multiple cardinality", () => {
    //@ts-ignore
    const integerArrayFormik = {
      ...mockFormik,
      values: {
        Claim: {
          item: [
            {
              careTeamSequence: [1, 2, 3],
            },
          ],
        },
      },
      getFieldProps: (label: string) => {
        const match = label.match(/careTeamSequence\[(\d+)]/);
        if (match) {
          const index = parseInt(match[1]);
          return {
            value: [1, 2, 3][index],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        }
        return {
          value: "",
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      },
    };

    render(
      //@ts-ignore
      <FormikProvider value={integerArrayFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Claim.item.careTeamSequence",
              path: "Claim.item.careTeamSequence",
              min: 0,
              max: "*",
              type: [
                {
                  code: "positiveInt",
                },
              ],
            }}
            label="Claim.item[0].careTeamSequence"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // Check that all three integer inputs are rendered
    expect(
      screen.getByTestId(
        "integer-field-input-Claim.item[0].careTeamSequence[0]"
      )
    ).toBeInTheDocument();
    expect(
      (
        screen.getByTestId(
          "integer-field-input-Claim.item[0].careTeamSequence[0]"
        ) as HTMLInputElement
      ).value
    ).toBe("1");

    expect(
      screen.getByTestId(
        "integer-field-input-Claim.item[0].careTeamSequence[1]"
      )
    ).toBeInTheDocument();
    expect(
      (
        screen.getByTestId(
          "integer-field-input-Claim.item[0].careTeamSequence[1]"
        ) as HTMLInputElement
      ).value
    ).toBe("2");

    expect(
      screen.getByTestId(
        "integer-field-input-Claim.item[0].careTeamSequence[2]"
      )
    ).toBeInTheDocument();
    expect(
      (
        screen.getByTestId(
          "integer-field-input-Claim.item[0].careTeamSequence[2]"
        ) as HTMLInputElement
      ).value
    ).toBe("3");

    // Delete buttons should appear on all elements
    const deleteButtons = screen.getAllByRole("button", {
      name: /delete Claim.item\[0].careTeamSequence\[\d+]/,
    });
    expect(deleteButtons).toHaveLength(3); //All Elements should have delete buttons

    // Add button should only appear on the last element
    const addButtons = screen.getAllByText("Add Care Team Sequence");
    expect(addButtons).toHaveLength(1);

    // Click the add button
    userEvent.click(addButtons[0]);
    expect(integerArrayFormik.setFieldValue).toHaveBeenCalled();

    // Click a delete button
    userEvent.click(deleteButtons[0]);
    expect(integerArrayFormik.setFieldValue).toHaveBeenCalled();
  });

  test("Should render Boolean components as array when multiple cardinality", () => {
    //@ts-ignore
    const booleanArrayFormik = {
      ...mockFormik,
      values: {
        Observation: {
          component: [
            {
              valueBoolean: [true, false, true],
            },
          ],
        },
      },
      getFieldProps: (label: string) => {
        const match = label.match(/valueBoolean\[(\d+)]/);
        if (match) {
          const index = parseInt(match[1]);
          return {
            value: [true, false, true][index],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        }
        return {
          value: "",
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      },
    };

    render(
      //@ts-ignore
      <FormikProvider value={booleanArrayFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={null}
            structureDefinition={{
              id: "Observation.component.valueBoolean",
              path: "Observation.component.valueBoolean",
              min: 0,
              max: "*",
              type: [
                {
                  code: "boolean",
                },
              ],
            }}
            label="Observation.component[0].valueBoolean"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // Check that all three boolean selects are rendered
    expect(
      screen.getByTestId(
        "boolean-field-Observation.component[0].valueBoolean[0]"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(
        "boolean-field-Observation.component[0].valueBoolean[1]"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByTestId(
        "boolean-field-Observation.component[0].valueBoolean[2]"
      )
    ).toBeInTheDocument();

    // Delete buttons should appear on all elements
    const deleteButtons = screen.getAllByRole("button", {
      name: /delete Observation.component\[0].valueBoolean\[\d+]/,
    });
    expect(deleteButtons).toHaveLength(3);

    // Add button should only appear on the last element
    const addButtons = screen.getAllByText("Add Value Boolean");
    expect(addButtons).toHaveLength(1);

    // Click the add button
    userEvent.click(addButtons[0]);
    expect(booleanArrayFormik.setFieldValue).toHaveBeenCalled();

    // Click a delete button
    userEvent.click(deleteButtons[0]);
    expect(booleanArrayFormik.setFieldValue).toHaveBeenCalled();
  });

  test("Should render DateTime component, multiple cardinality", () => {
    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            structureDefinition={{
              id: "ClaimResponse.date",
              path: "ClaimResponse.date",
              min: 0,
              max: "*",
              type: [
                {
                  code: "http://hl7.org/fhirpath/System.DateTime",
                },
              ],
            }}
            resource={null}
            label="ClaimResponse.date"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    const inputDate = screen.getByTestId(
      `date-time-format-selector-field-ClaimResponse.date[0]`
    );
    expect(inputDate).toBeInTheDocument();
  });

  test("Should render first level ContentReferenceType attribute", () => {
    const adjudicationElementDef = {
      id: "ClaimResponse.adjudication",
      type: [],
      max: "*",
      min: 0,
      canBeMultipleCardinality: true,
      contentReference: "#ClaimResponse.item.adjudication",
    };
    const mockFormInfo = [
      ["ClaimResponse.adjudication", adjudicationElementDef],
      [
        "ClaimResponse.item.adjudication",
        {
          id: "ClaimResponse.item.adjudication",
          type: [{ code: "BackboneElement" }],
          max: "1",
          min: 1,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "ClaimResponse.item.adjudication.category",
        {
          id: "ClaimResponse.item.adjudication.category",
          type: [{ code: "CodeableConcept" }],
          max: "1",
          min: 1,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "ClaimResponse.item.adjudication.reason",
        {
          id: "ClaimResponse.item.adjudication.reason",
          type: [{ code: "CodeableConcept" }],
          max: "1",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "ClaimResponse.item.adjudication.reasonTime",
        {
          id: "ClaimResponse.item.adjudication.reasonTime",
          type: [{ code: "CodeableConcept" }],
          max: "0",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "ClaimResponse.item.adjudication.response",
        {
          id: "ClaimResponse.item.adjudication.response",
          type: [{ code: "CodeableConcept" }],
          max: "*",
          min: 0,
          canBeMultipleCardinality: false,
        },
      ],
    ];
    // Override the global mock to return false for this test
    const fhirUtils = require("../../../../../../../api/fhirDefinitionServiceUtilities");
    jest.spyOn(fhirUtils, "isComponentDataType").mockReturnValue(false);

    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider requiredFields={{}} formInfo={mockFormInfo}>
          <TypeEditor
            resource={{ resourceType: "ClaimResponse" }}
            structureDefinition={adjudicationElementDef}
            label="ClaimResponse.adjudication"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // "Category" and "Reason" elements from the referenced definition must be rendered
    expect(screen.queryByText("Category")).toBeInTheDocument();
    expect(screen.queryByText("Reason")).toBeInTheDocument();
    expect(screen.queryByText("ReasonTime")).not.toBeInTheDocument();
    expect(screen.queryByText("Response 1")).toBeInTheDocument();
    // Restore the original mock
    jest.restoreAllMocks();
  });

  test("Should render ContentReferenceType when childDef has contentReference", () => {
    const mockFormInfo = [
      [
        "QuestionnaireResponse.item",
        {
          id: "QuestionnaireResponse.item",
          type: [{ code: "BackboneElement" }],
          max: "*",
          min: 0,
          canBeMultipleCardinality: true,
        },
      ],
      [
        "QuestionnaireResponse.item.linkId",
        {
          id: "QuestionnaireResponse.item.linkId",
          type: [{ code: "string" }],
          max: "1",
          min: 1,
          canBeMultipleCardinality: false,
        },
      ],
      [
        "QuestionnaireResponse.item.item",
        {
          id: "QuestionnaireResponse.item.item",
          max: "*",
          min: "1",
          canBeMultipleCardinality: true,
          contentReference: "#QuestionnaireResponse.item",
        },
      ],
    ];
    // Override the global mock to return false for this test
    const fhirUtils = require("../../../../../../../api/fhirDefinitionServiceUtilities");
    jest.spyOn(fhirUtils, "isComponentDataType").mockReturnValue(false);

    render(
      <FormikProvider value={mockFormik}>
        <RequiredFieldsProvider requiredFields={{}} formInfo={mockFormInfo}>
          <TypeEditor
            resource={{ resourceType: "QuestionnaireResponse" }}
            structureDefinition={{
              id: "QuestionnaireResponse.item",
              path: "QuestionnaireResponse.item",
              type: [{ code: "BackboneElement" }],
            }}
            label="QuestionnaireResponse.item"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // The component will render an ElementSection with "Item 1" title
    expect(screen.queryByText("Item")).toBeInTheDocument();
    // Restore the original mock
    jest.restoreAllMocks();
  });

  test("Should render complex element with multiple cardinality and handle add element", () => {
    const complexElementFormik = {
      handleChange: jest.fn(),
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
      values: {
        MedicationRequest: {
          dosageInstruction: [
            {
              doseAndRate: [
                {
                  type: {
                    coding: [
                      {
                        system: "http://loinc.org",
                        code: "38267-1",
                        display: "DXA Lumbar spine [T-score] Bone density",
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      },
      getFieldProps: jest.fn().mockReturnValue({
        value: undefined,
        name: "MedicationRequest.dosageInstruction[0]",
        onChange: jest.fn(),
        onBlur: jest.fn(),
      }),
    };

    const mockFormInfo = [
      [
        "MedicationRequest.dosageInstruction",
        {
          id: "MedicationRequest.dosageInstruction",
          required: false,
          canBeMultipleCardinality: true,
        },
      ],
      [
        "MedicationRequest.dosageInstruction.doseAndRate",
        {
          id: "MedicationRequest.dosageInstruction.doseAndRate",
          max: "*",
          min: "0",
          canBeMultipleCardinality: true,
          contentReference: undefined,
        },
      ],
    ];

    const fhirUtils = require("../../../../../../../api/fhirDefinitionServiceUtilities");
    jest.spyOn(fhirUtils, "isComponentDataType").mockReturnValue(false);

    render(
      <FormikProvider value={complexElementFormik as any}>
        <RequiredFieldsProvider
          requiredFields={mockRequiredFields}
          formInfo={mockFormInfo}
        >
          <TypeEditor
            resource={{ resourceType: "MedicationRequest" }}
            structureDefinition={{
              id: "MedicationRequest.dosageInstruction",
              path: "MedicationRequest.dosageInstruction",
              min: 0,
              max: "*",
              type: [
                {
                  code: "Dosage",
                },
              ],
            }}
            label="MedicationRequest.dosageInstruction[0]"
            canEdit={true}
            parentStructureDefinition={null}
          />
        </RequiredFieldsProvider>
      </FormikProvider>
    );

    // screen.debug();
    expect(screen.queryByText("Dose And Rate 1")).toBeInTheDocument();
    expect(screen.queryByText("Dose And Rate 2")).not.toBeInTheDocument();

    const addButton = screen.queryByRole("button", { name: "Add Element" });

    userEvent.click(addButton);
    expect(complexElementFormik.setFieldValue).toHaveBeenCalled();

    waitFor(() =>
      expect(screen.queryByText("Dose And Rate 2")).toHaveBeenCalledWith(
        "MedicationRequest.dosageInstruction[0].doseAndRate",
        expect.objectContaining({
          type: {
            coding: [
              {
                system: "http://loinc.org",
                code: "38267-1",
                display: "DXA Lumbar spine [T-score] Bone density",
              },
            ],
          },
        }),
        expect.objectContaining({ type: undefined })
      )
    );
  });

  describe("handleDeleteElement", () => {
    beforeEach(() => {
      jest.spyOn(fhirUtils, "isComponentDataType").mockReturnValue(true);
    });

    const makeStringFormik = (values: string[]) => ({
      handleChange: jest.fn(),
      setFieldValue: jest.fn(),
      setFieldTouched: jest.fn(),
      values: {
        Patient: { name: [{ given: values }] },
      },
      getFieldProps: (label: string) => {
        const match = label.match(/given\[(\d+)]/);
        const index = match ? parseInt(match[1]) : 0;
        return {
          value: values[index],
          name: label,
          onChange: jest.fn(),
          onBlur: jest.fn(),
        };
      },
    });

    const renderGivenNameEditor = (formik: any) =>
      render(
        <FormikProvider value={formik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Patient.name.given",
                path: "Patient.name.given",
                min: 0,
                max: "*",
                type: [{ code: "string" }],
              }}
              label="Patient.name[0].given"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

    test("deleting index 0 shifts later values up and persists the filtered array", () => {
      const formik = makeStringFormik(["Male", "Female"]);
      renderGivenNameEditor(formik);

      userEvent.click(
        screen.getByTestId("delete-button-Patient.name[0].given[0]")
      );

      expect(formik.setFieldValue).toHaveBeenCalledWith(
        "Patient.name[0].given",
        ["Female"]
      );
    });

    test("deleting a middle index preserves the order of the surrounding values", () => {
      const formik = makeStringFormik(["A", "B", "C", "D"]);
      renderGivenNameEditor(formik);

      userEvent.click(
        screen.getByTestId("delete-button-Patient.name[0].given[1]")
      );

      expect(formik.setFieldValue).toHaveBeenCalledWith(
        "Patient.name[0].given",
        ["A", "C", "D"]
      );
    });

    test("deleting the last index trims the array without disturbing earlier values", () => {
      const formik = makeStringFormik(["A", "B", "C"]);
      renderGivenNameEditor(formik);

      userEvent.click(
        screen.getByTestId("delete-button-Patient.name[0].given[2]")
      );

      expect(formik.setFieldValue).toHaveBeenCalledWith(
        "Patient.name[0].given",
        ["A", "B"]
      );
    });

    test("deleting the only remaining element clears it with an empty string instead of removing it", () => {
      const formik = makeStringFormik(["Solo"]);
      renderGivenNameEditor(formik);

      userEvent.click(
        screen.getByTestId("delete-button-Patient.name[0].given[0]")
      );

      expect(formik.setFieldValue).toHaveBeenCalledWith(
        "Patient.name[0].given",
        [""]
      );
    });

    test("delete handler is wired up for every row when multiple elements are present", () => {
      const formik = makeStringFormik(["X", "Y", "Z"]);
      renderGivenNameEditor(formik);

      expect(
        screen.getByTestId("delete-button-Patient.name[0].given[0]")
      ).toBeInTheDocument();
      expect(
        screen.getByTestId("delete-button-Patient.name[0].given[1]")
      ).toBeInTheDocument();
      expect(
        screen.getByTestId("delete-button-Patient.name[0].given[2]")
      ).toBeInTheDocument();
    });

    test("deleting a Boolean element from a multi-cardinality array filters the array", () => {
      const booleanFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          Observation: { component: [{ valueBoolean: [true, false, true] }] },
        },
        getFieldProps: (label: string) => {
          const match = label.match(/valueBoolean\[(\d+)]/);
          const index = match ? parseInt(match[1]) : 0;
          return {
            value: [true, false, true][index],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      render(
        <FormikProvider value={booleanFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Observation.component.valueBoolean",
                path: "Observation.component.valueBoolean",
                min: 0,
                max: "*",
                type: [{ code: "boolean" }],
              }}
              label="Observation.component[0].valueBoolean"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      userEvent.click(
        screen.getByTestId(
          "delete-button-Observation.component[0].valueBoolean[0]"
        )
      );

      expect(booleanFormik.setFieldValue).toHaveBeenCalledWith(
        "Observation.component[0].valueBoolean",
        [false, true]
      );
    });

    test("deleting an Integer element from a multi-cardinality array filters the array", () => {
      const integerFormik = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn(),
        setFieldTouched: jest.fn(),
        values: {
          ClaimResponse: { item: [{ noteNumber: [1, 2, 3] }] },
        },
        getFieldProps: (label: string) => {
          const match = label.match(/noteNumber\[(\d+)]/);
          const index = match ? parseInt(match[1]) : 0;
          return {
            value: [1, 2, 3][index],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      render(
        <FormikProvider value={integerFormik as any}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "ClaimResponse.item.noteNumber",
                path: "ClaimResponse.item.noteNumber",
                min: 0,
                max: "*",
                type: [{ code: "integer" }],
              }}
              label="ClaimResponse.item[0].noteNumber"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      userEvent.click(
        screen.getByTestId("delete-button-ClaimResponse.item[0].noteNumber[1]")
      );

      expect(integerFormik.setFieldValue).toHaveBeenCalledWith(
        "ClaimResponse.item[0].noteNumber",
        [1, 3]
      );
    });

    test("consecutive deletes on the same array each filter from the latest formik state", () => {
      // any stale-closure regression in handleDeleteElement.
      let givenValues = ["A", "B", "C"];
      const formik: any = {
        handleChange: jest.fn(),
        setFieldValue: jest.fn((path: string, next: string[]) => {
          if (path === "Patient.name[0].given") {
            givenValues = next;
            formik.values = {
              Patient: { name: [{ given: givenValues }] },
            };
          }
        }),
        setFieldTouched: jest.fn(),
        values: { Patient: { name: [{ given: givenValues }] } },
        getFieldProps: (label: string) => {
          const match = label.match(/given\[(\d+)]/);
          const index = match ? parseInt(match[1]) : 0;
          return {
            value: givenValues[index],
            name: label,
            onChange: jest.fn(),
            onBlur: jest.fn(),
          };
        },
      };

      const { rerender } = renderGivenNameEditor(formik);

      userEvent.click(
        screen.getByTestId("delete-button-Patient.name[0].given[0]")
      );
      expect(formik.setFieldValue).toHaveBeenNthCalledWith(
        1,
        "Patient.name[0].given",
        ["B", "C"]
      );

      // Re-render with the updated formik values so the second click sees the
      // post-first-delete state — the delete handler reads from formik.values.
      rerender(
        <FormikProvider value={formik}>
          <RequiredFieldsProvider
            requiredFields={mockRequiredFields}
            formInfo={mockFormInfo}
          >
            <TypeEditor
              resource={null}
              structureDefinition={{
                id: "Patient.name.given",
                path: "Patient.name.given",
                min: 0,
                max: "*",
                type: [{ code: "string" }],
              }}
              label="Patient.name[0].given"
              canEdit={true}
              parentStructureDefinition={null}
            />
          </RequiredFieldsProvider>
        </FormikProvider>
      );

      userEvent.click(
        screen.getByTestId("delete-button-Patient.name[0].given[0]")
      );
      expect(formik.setFieldValue).toHaveBeenNthCalledWith(
        2,
        "Patient.name[0].given",
        ["C"]
      );
    });
  });
});
