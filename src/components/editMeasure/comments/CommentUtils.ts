import { Measure, TestCase } from "@madie/madie-models";
import type {
  CommentSection,
  CommentSubSectionItem,
  CommentSectionLocation as NavigationLocation,
} from "@madie/madie-util";

type CommentMeasure = Pick<
  Measure,
  "model" | "groups" | "testCases" | "measureMetaData"
>;
type CommentTestCase = Pick<TestCase, "id" | "title" | "name" | "series">;

export const COMMENT_MAIN_SECTIONS = {
  DETAILS: "Details",
  CQL_EDITOR: "CQL Editor",
  POPULATION_CRITERIA: "Population Criteria",
  TEST_CASES: "Test Cases",
} as const;

export type CommentMainSection =
  (typeof COMMENT_MAIN_SECTIONS)[keyof typeof COMMENT_MAIN_SECTIONS];

const FALLBACK_SECTION_NAME = "Current section";

export interface CommentSectionLocation {
  // undefined when the route isn't one that can be commented on
  activeMainSection?: CommentMainSection;
  activeSubSection: string;
  activeSubSectionId?: string;
}

const UNKNOWN_SECTION: CommentSectionLocation = {
  activeSubSection: FALLBACK_SECTION_NAME,
};

type SectionScope = "qdm" | "fhir";

interface SubSectionDefinition {
  route: string;
  name: string;
  scope?: SectionScope;
  // a few screens drop out of the nav for composite measures
  hiddenForComposite?: boolean;
}

interface MeasureContext {
  isQdm: boolean;
  isComposite: boolean;
}

const isPlaceholder = (route: string) => route.startsWith("__");

/*
  Routes and labels mirror the edit measure side navs (MeasureDetails,
  PopulationCriteriaSideNav, the test case list). Keep them in step when a nav
  entry is renamed, or stored comments detach from their row.
*/
const DETAILS_SUB_SECTIONS: SubSectionDefinition[] = [
  { route: "", name: "Name, Version & ID" },
  { route: "model&measurement-period", name: "Model & Measurement Period" },
  { route: "measure-steward", name: "Steward & Developers" },
  { route: "measure-description", name: "Description" },
  { route: "measure-rationale", name: "Rationale" },
  { route: "measure-purpose", name: "Purpose", scope: "fhir" },
  { route: "measure-guidance", name: "Guidance (Usage)" },
  { route: "measure-definition", name: "Definition", scope: "qdm" },
  {
    route: "measure-clinical-recommendation",
    name: "Clinical Recommendation",
  },
  { route: "measure-references", name: "References" },
  {
    route: "measure-authoritative-source",
    name: "Authoritative Source",
    scope: "fhir",
  },
  { route: "measure-definition", name: "Definition", scope: "fhir" },
  { route: "transmission-format", name: "Transmission Format", scope: "qdm" },
  { route: "measure-set", name: "Measure Set", scope: "qdm" },
  { route: "measure-limitations", name: "Limitations", scope: "fhir" },
  { route: "measure-trending-issues", name: "Trending Issues", scope: "fhir" },
  { route: "measure-copyright", name: "Copyright" },
  { route: "measure-disclaimer", name: "Disclaimer" },
];

const CRITERIA_PLACEHOLDER = "__criteria__";
const POPULATION_CRITERIA_PLACEHOLDER = "__population_criteria__";

const POPULATION_CRITERIA_SUB_SECTIONS: SubSectionDefinition[] = [
  { route: "base-configuration", name: "Base Configuration", scope: "qdm" },
  { route: CRITERIA_PLACEHOLDER, name: CRITERIA_PLACEHOLDER },
  { route: "reporting", name: "Reporting", scope: "qdm" },
  { route: "supplemental-data", name: "Supplemental Data" },
  { route: "risk-adjustment", name: "Risk Adjustment" },
];

const TEST_CASE_LIST_SUB_SECTIONS: SubSectionDefinition[] = [
  {
    route: POPULATION_CRITERIA_PLACEHOLDER,
    name: POPULATION_CRITERIA_PLACEHOLDER,
  },
  { route: "sde", name: "SDE", hiddenForComposite: true },
  { route: "rav", name: "RAV", hiddenForComposite: true },
  { route: "expansion", name: "Expansion" },
  { route: "execution-options", name: "Execution Options" },
  { route: "test-case-data", name: "Test Case Data" },
];

const toNameByRoute = (definitions: SubSectionDefinition[]) =>
  definitions
    .filter((definition) => !isPlaceholder(definition.route))
    .reduce<Record<string, string>>((names, definition) => {
      names[definition.route] = definition.name;
      return names;
    }, {});

const DETAILS_SECTIONS = toNameByRoute(DETAILS_SUB_SECTIONS);
const POPULATION_CRITERIA_SECTIONS = toNameByRoute(
  POPULATION_CRITERIA_SUB_SECTIONS
);
const TEST_CASE_LIST_SECTIONS = toNameByRoute(TEST_CASE_LIST_SUB_SECTIONS);

const isQdmMeasure = (measure?: CommentMeasure | null) =>
  Boolean(measure?.model?.includes("QDM"));

const namesInScope = (
  definitions: SubSectionDefinition[],
  { isQdm, isComposite }: MeasureContext
): string[] =>
  definitions
    .filter(
      (definition) =>
        (!definition.scope || definition.scope === (isQdm ? "qdm" : "fhir")) &&
        !(definition.hiddenForComposite && isComposite)
    )
    .map((definition) => definition.name);

/*
  A measure with no groups still shows Criteria 1, matching the population criteria side nav.
*/
const getCriteriaNames = (
  measure: CommentMeasure | null | undefined,
  label: string
): string[] => {
  const groupCount = measure?.groups?.length || 1;
  return Array.from(
    { length: groupCount },
    (_group, index) => `${label} ${index + 1}`
  );
};

const getTestCaseLabel = (testCase: CommentTestCase): string => {
  const title = testCase.title ?? testCase.name ?? "Test Case";
  return testCase.series ? `${testCase.series} - ${title}` : title;
};

const toTestCaseSubSections = (
  measure?: CommentMeasure | null
): CommentSubSectionItem[] =>
  (measure?.testCases ?? [])
    .filter((testCase) => Boolean(testCase?.id))
    .map((testCase) => ({ id: testCase.id, name: getTestCaseLabel(testCase) }));

const getGroupNumber = (
  groupId: string | undefined,
  groups: CommentMeasure["groups"] | undefined
): number | undefined => {
  if (!groupId || !groups?.length) {
    return undefined;
  }

  const index = groups.findIndex((group) => group.id === groupId);
  return index >= 0 ? index + 1 : undefined;
};

export const getCommentSections = (
  measure?: CommentMeasure | null
): CommentSection[] => {
  const context: MeasureContext = {
    isQdm: isQdmMeasure(measure),
    isComposite: Boolean(measure?.measureMetaData?.composite),
  };
  const criteriaNames = getCriteriaNames(measure, "Criteria");
  const populationCriteriaNames = getCriteriaNames(
    measure,
    "Population Criteria"
  );

  const expandPlaceholders = (names: string[]) =>
    names.flatMap((name) => {
      if (name === CRITERIA_PLACEHOLDER) {
        return criteriaNames;
      }
      return name === POPULATION_CRITERIA_PLACEHOLDER
        ? populationCriteriaNames
        : name;
    });

  const sections: CommentSection[] = [
    {
      name: COMMENT_MAIN_SECTIONS.DETAILS,
      subSections: namesInScope(DETAILS_SUB_SECTIONS, context),
    },
    {
      name: COMMENT_MAIN_SECTIONS.CQL_EDITOR,
      subSections: ["CQL Editor"],
    },
    {
      name: COMMENT_MAIN_SECTIONS.POPULATION_CRITERIA,
      subSections: expandPlaceholders(
        namesInScope(POPULATION_CRITERIA_SUB_SECTIONS, context)
      ),
    },
    {
      name: COMMENT_MAIN_SECTIONS.TEST_CASES,
      subSections: [
        ...expandPlaceholders(
          namesInScope(TEST_CASE_LIST_SUB_SECTIONS, context)
        ),
        ...toTestCaseSubSections(measure),
      ],
    },
  ];

  // composite measures have no CQL Editor tab, so they get no header for it
  return context.isComposite
    ? sections.filter(
        (section) => section.name !== COMMENT_MAIN_SECTIONS.CQL_EDITOR
      )
    : sections;
};

const getTestCasesLocation = (
  subsection: string,
  identifier: string,
  measure?: CommentMeasure | null
): CommentSectionLocation => {
  if (subsection === "list-page") {
    if (!identifier) {
      return {
        activeMainSection: COMMENT_MAIN_SECTIONS.TEST_CASES,
        activeSubSection: "Population Criteria 1",
      };
    }

    const listSectionName = TEST_CASE_LIST_SECTIONS[identifier];
    if (listSectionName) {
      return {
        activeMainSection: COMMENT_MAIN_SECTIONS.TEST_CASES,
        activeSubSection: listSectionName,
      };
    }

    // anything else on the list page is a group id, shown by its position
    const groupNumber = getGroupNumber(identifier, measure?.groups);
    return groupNumber
      ? {
          activeMainSection: COMMENT_MAIN_SECTIONS.TEST_CASES,
          activeSubSection: `Population Criteria ${groupNumber}`,
        }
      : UNKNOWN_SECTION;
  }

  const testCase = measure?.testCases?.find(
    (candidate) => candidate.id === subsection
  );
  if (!testCase) {
    return UNKNOWN_SECTION;
  }

  return {
    activeMainSection: COMMENT_MAIN_SECTIONS.TEST_CASES,
    activeSubSection: getTestCaseLabel(testCase),
    activeSubSectionId: testCase.id,
  };
};

/*
  Resolves the measure edit route the user is on into the main header and
  sub-section their comment would be attached to.
*/
export const getCommentSectionLocation = (
  pathname: string,
  measure?: CommentMeasure | null
): CommentSectionLocation => {
  const path = (pathname ?? "").replace(/\/+$/, "");
  const editIndex = path.indexOf("/edit/");
  const editPath = editIndex >= 0 ? path.slice(editIndex + 6) : "";
  const segments = editPath.split("/").filter(Boolean);
  const [section, subsection, identifier] = segments;
  const isQdm = isQdmMeasure(measure);

  if (section === "details") {
    const detailsName = DETAILS_SECTIONS[subsection ?? ""];
    return detailsName
      ? {
          activeMainSection: COMMENT_MAIN_SECTIONS.DETAILS,
          activeSubSection: detailsName,
        }
      : UNKNOWN_SECTION;
  }

  if (section === "cql-editor") {
    return {
      activeMainSection: COMMENT_MAIN_SECTIONS.CQL_EDITOR,
      activeSubSection: "CQL Editor",
    };
  }

  if (section === "groups") {
    const groupNumber = Number(subsection);
    return Number.isInteger(groupNumber) && groupNumber > 0
      ? {
          activeMainSection: COMMENT_MAIN_SECTIONS.POPULATION_CRITERIA,
          activeSubSection: `Criteria ${groupNumber}`,
        }
      : UNKNOWN_SECTION;
  }

  if (POPULATION_CRITERIA_SECTIONS[section]) {
    const definition = POPULATION_CRITERIA_SUB_SECTIONS.find(
      (candidate) => candidate.route === section
    );
    // Base Configuration and Reporting only exist on QDM measures
    return !definition.scope || definition.scope === (isQdm ? "qdm" : "fhir")
      ? {
          activeMainSection: COMMENT_MAIN_SECTIONS.POPULATION_CRITERIA,
          activeSubSection: definition.name,
        }
      : UNKNOWN_SECTION;
  }

  if (section === "test-cases") {
    return getTestCasesLocation(subsection, identifier, measure);
  }

  return UNKNOWN_SECTION;
};

export const getCommentSectionName = (
  pathname: string,
  measure?: CommentMeasure | null
): string => getCommentSectionLocation(pathname, measure).activeSubSection;

export const getCommentSectionRoute = (
  location: NavigationLocation,
  measure?: CommentMeasure | null
): string | undefined => {
  const { activeMainSection, activeSubSection, activeSubSectionId } = location;
  const section = getCommentSections(measure).find(
    (candidate) => candidate.name === activeMainSection
  );
  const destination = section?.subSections.find((entry) =>
    typeof entry === "string"
      ? !activeSubSectionId && entry === activeSubSection
      : activeSubSectionId
      ? entry.id === activeSubSectionId
      : entry.name === activeSubSection
  );
  if (!destination) {
    return undefined;
  }

  if (activeMainSection === COMMENT_MAIN_SECTIONS.DETAILS) {
    const route = DETAILS_SUB_SECTIONS.find(
      (entry) => entry.name === activeSubSection
    )?.route;
    return route ? `details/${route}` : "details";
  }
  if (activeMainSection === COMMENT_MAIN_SECTIONS.CQL_EDITOR) {
    return "cql-editor";
  }
  if (activeMainSection === COMMENT_MAIN_SECTIONS.POPULATION_CRITERIA) {
    const criteria = /^Criteria (\d+)$/.exec(activeSubSection);
    return criteria
      ? `groups/${criteria[1]}`
      : POPULATION_CRITERIA_SUB_SECTIONS.find(
          (entry) => entry.name === activeSubSection
        )?.route;
  }
  if (activeMainSection === COMMENT_MAIN_SECTIONS.TEST_CASES) {
    if (typeof destination !== "string") {
      return `test-cases/${destination.id}`;
    }
    const criteria = /^Population Criteria (\d+)$/.exec(activeSubSection);
    if (criteria) {
      const group = measure?.groups?.[Number(criteria[1]) - 1];
      return group?.id
        ? `test-cases/list-page/${group.id}`
        : "test-cases/list-page";
    }
    const route = TEST_CASE_LIST_SUB_SECTIONS.find(
      (entry) => entry.name === activeSubSection
    )?.route;
    return route ? `test-cases/list-page/${route}` : undefined;
  }
  return undefined;
};
