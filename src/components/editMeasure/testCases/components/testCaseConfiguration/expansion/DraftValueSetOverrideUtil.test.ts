import {
  buildDraftValueSetOverrideRows,
  buildOverridesToSave,
  getDisplayIdentifier,
  getOverriddenIdentifiers,
  getValueSetIdentifier,
  getValueSetsFromCql,
  getValueSetUrl,
  removeUrnOidPrefix,
} from "./DraftValueSetOverrideUtil";
import { MeasureCQL } from "../../../../../common/MeasureCQL";
import { QdmMeasureCQL } from "../../../../../common/QdmMeasureCQL";

describe("DraftValueSetOverrideUtil", () => {
  describe("removeUrnOidPrefix", () => {
    it("removes the urn:oid: prefix regardless of case", () => {
      expect(removeUrnOidPrefix("urn:oid:2.16.840.1.1")).toEqual(
        "2.16.840.1.1"
      );
      expect(removeUrnOidPrefix("URN:OID:2.16.840.1.1")).toEqual(
        "2.16.840.1.1"
      );
    });

    it("leaves a bare oid untouched and normalizes empty values to null", () => {
      expect(removeUrnOidPrefix("2.16.840.1.1")).toEqual("2.16.840.1.1");
      expect(removeUrnOidPrefix("   ")).toBeNull();
      expect(removeUrnOidPrefix(undefined)).toBeNull();
    });
  });

  describe("getValueSetIdentifier", () => {
    it("prefers the oid", () => {
      expect(
        getValueSetIdentifier({
          oid: "urn:oid:2.16.840.1.1",
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/9.9.9",
          name: "VS",
        })
      ).toEqual("2.16.840.1.1");
    });

    it("falls back to the oid embedded in the url", () => {
      expect(
        getValueSetIdentifier({
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1110.48",
        })
      ).toEqual("2.16.840.1.113762.1.4.1110.48");
    });

    it("falls back to the url itself when it holds no oid", () => {
      expect(
        getValueSetIdentifier({ url: "http://example.org/ValueSet/Custom" })
      ).toEqual("http://example.org/valueset/custom");
    });

    it("returns null when the value set has no identity", () => {
      expect(getValueSetIdentifier(null)).toBeNull();
      expect(getValueSetIdentifier({ name: "nameless" })).toBeNull();
    });
  });

  describe("getDisplayIdentifier", () => {
    it("shows the url for url based value sets", () => {
      expect(
        getDisplayIdentifier({
          oid: "2.16.840.1.1",
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.1",
          name: "VS",
        })
      ).toEqual("http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.1");
    });

    it("shows the bare oid for oid based value sets", () => {
      expect(
        getDisplayIdentifier({
          oid: "urn:oid:2.16.840.1.1",
          url: null,
          name: "VS",
        })
      ).toEqual("2.16.840.1.1");
    });

    it("returns an empty string when there is nothing to show", () => {
      expect(getDisplayIdentifier({ name: "nameless" } as any)).toEqual("");
    });
  });

  describe("getValueSetUrl", () => {
    it("keeps the declared url for url based value sets", () => {
      expect(
        getValueSetUrl({
          oid: "2.16.840.1.1",
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.1",
          name: "VS",
        })
      ).toEqual("http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.1");
    });

    it("builds the canonical VSAC url for oid based value sets", () => {
      expect(
        getValueSetUrl({
          oid: "urn:oid:2.16.840.1.1",
          url: null,
          name: "VS",
        })
      ).toEqual("http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.1");
    });

    it("builds the canonical VSAC url from an oid embedded in a non url value", () => {
      expect(
        getValueSetUrl({ oid: null, url: "urn:oid:2.16.840.1.1", name: "VS" })
      ).toEqual("http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.1");
    });

    it("returns an empty string when there is nothing to show", () => {
      expect(getValueSetUrl({ name: "nameless" } as any)).toEqual("");
    });
  });

  describe("getValueSetsFromCql", () => {
    it("returns url based value sets for a QI-Core measure", () => {
      const valueSets = getValueSetsFromCql(MeasureCQL);

      expect(valueSets).toHaveLength(6);
      expect(valueSets[0]).toEqual({
        name: "Device Application",
        oid: "2.16.840.1.113762.1.4.1110.48",
        url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1110.48",
      });
    });

    it("returns oid based value sets for a QDM measure", () => {
      const valueSets = getValueSetsFromCql(QdmMeasureCQL);

      expect(valueSets.length).toBeGreaterThan(10);
      expect(valueSets[0]).toEqual({
        name: "Anthracycline Injectable",
        oid: "2.16.840.1.113883.3.1444.5.244",
        url: null,
      });
    });

    it("does not pick up code systems or codes", () => {
      const names = getValueSetsFromCql(QdmMeasureCQL).map((vs) => vs.name);
      expect(names).not.toContain("RXNORM");
    });

    it("de-duplicates value sets declared more than once", () => {
      const cql = `library Dupes version '0.0.000'

using QDM version '5.6'

valueset "Office Visit": 'urn:oid:2.16.840.1.113883.3.464.1003.101.12.1001'
valueset "Office Visit (1)": 'urn:oid:2.16.840.1.113883.3.464.1003.101.12.1001'
`;
      const valueSets = getValueSetsFromCql(cql);
      expect(valueSets).toHaveLength(1);
      expect(valueSets[0].name).toEqual("Office Visit");
    });

    it("returns an empty list for missing or blank cql", () => {
      expect(getValueSetsFromCql(undefined)).toEqual([]);
      expect(getValueSetsFromCql("   ")).toEqual([]);
    });
  });

  describe("buildDraftValueSetOverrideRows", () => {
    const cqlValueSets = [
      {
        name: "Office Visit",
        oid: "2.16.840.1.113883.3.464.1003.101.12.1001",
        url: null,
      },
      { name: "Payer", oid: "2.16.840.1.114222.4.11.3591", url: null },
    ];

    it("marks every value set in the cql as in use", () => {
      const rows = buildDraftValueSetOverrideRows(cqlValueSets, []);
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.inCql)).toBe(true);
      expect(rows[0].identifier).toEqual(
        "2.16.840.1.113883.3.464.1003.101.12.1001"
      );
      expect(rows[0].displayIdentifier).toEqual(
        "2.16.840.1.113883.3.464.1003.101.12.1001"
      );
    });

    it("appends stored overrides the cql no longer references", () => {
      const rows = buildDraftValueSetOverrideRows(cqlValueSets, [
        {
          name: "Office Visit",
          oid: "2.16.840.1.113883.3.464.1003.101.12.1001",
          url: null,
        },
        { name: "Removed Value Set", oid: "2.16.840.1.999", url: null },
      ]);

      expect(rows).toHaveLength(3);
      expect(rows[2]).toEqual(
        expect.objectContaining({
          name: "Removed Value Set",
          identifier: "2.16.840.1.999",
          inCql: false,
        })
      );
    });

    it("ignores overrides with no identity and tolerates empty inputs", () => {
      expect(
        buildDraftValueSetOverrideRows(null, [{ name: "x" } as any])
      ).toEqual([]);
    });
  });

  describe("getOverriddenIdentifiers", () => {
    it("returns a sorted, de-duplicated list of identifiers", () => {
      expect(
        getOverriddenIdentifiers([
          { name: "b", oid: "2.16.840.1.2", url: null },
          { name: "a", oid: "urn:oid:2.16.840.1.1", url: null },
          { name: "a again", oid: "2.16.840.1.1", url: null },
          { name: "nameless", oid: null, url: null },
        ])
      ).toEqual(["2.16.840.1.1", "2.16.840.1.2"]);
    });

    it("returns an empty list when nothing is stored", () => {
      expect(getOverriddenIdentifiers(null)).toEqual([]);
    });
  });

  describe("buildOverridesToSave", () => {
    const rows = buildDraftValueSetOverrideRows(
      [
        {
          name: "Device Application",
          oid: "2.16.840.1.113762.1.4.1110.48",
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1110.48",
        },
        { name: "Payer", oid: "2.16.840.1.114222.4.11.3591", url: null },
      ],
      []
    );

    it("keeps only the value sets whose toggle is on", () => {
      expect(
        buildOverridesToSave(rows, ["2.16.840.1.114222.4.11.3591"])
      ).toEqual([
        {
          name: "Payer",
          oid: "2.16.840.1.114222.4.11.3591",
          url: null,
        },
      ]);
    });

    it("sends the url so a QI-Core expansion can match the override", () => {
      expect(
        buildOverridesToSave(rows, ["2.16.840.1.113762.1.4.1110.48"])
      ).toEqual([
        {
          name: "Device Application",
          oid: "2.16.840.1.113762.1.4.1110.48",
          url: "http://cts.nlm.nih.gov/fhir/ValueSet/2.16.840.1.113762.1.4.1110.48",
        },
      ]);
    });

    it("returns an empty list when nothing is toggled on", () => {
      expect(buildOverridesToSave(rows, [])).toEqual([]);
      expect(buildOverridesToSave(null, ["anything"])).toEqual([]);
    });
  });
});
