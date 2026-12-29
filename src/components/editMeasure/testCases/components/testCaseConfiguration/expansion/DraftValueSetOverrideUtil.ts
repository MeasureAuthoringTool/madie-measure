import { CqlAntlr } from "@madie/cql-antlr-parser/dist/src";
import { DraftValueSetOverride } from "@madie/madie-models";

const URN_OID_PREFIX = "urn:oid:";
export const VSAC_VALUE_SET_URL_PREFIX =
  "http://cts.nlm.nih.gov/fhir/ValueSet/";
const OID_PATTERN = /\d+(?:\.\d+)+/g;
const WHOLE_OID_PATTERN = /^(?:urn:oid:)?(\d+(?:\.\d+)+)$/i;

export interface DraftValueSetOverrideRow extends DraftValueSetOverride {
  identifier: string;
  displayIdentifier: string;
  inCql: boolean;
}

const trimToNull = (value?: string): string => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const stripQuotes = (value?: string): string =>
  trimToNull(value?.replace(/^['"]+|['"]+$/g, ""));

export const removeUrnOidPrefix = (oid?: string): string => {
  if (oid?.toLowerCase().startsWith(URN_OID_PREFIX)) {
    return trimToNull(oid.substring(URN_OID_PREFIX.length));
  }
  return trimToNull(oid);
};

const extractOid = (value: string): string => {
  const matches = value?.match(OID_PATTERN);
  return matches?.length ? matches[matches.length - 1] : null;
};

export const getValueSetIdentifier = (
  valueSet: Partial<DraftValueSetOverride>
): string => {
  if (!valueSet) {
    return null;
  }
  const oid = removeUrnOidPrefix(trimToNull(valueSet.oid));
  if (oid) {
    return oid.toLowerCase();
  }
  const url = trimToNull(valueSet.url);
  if (!url) {
    return null;
  }
  return (extractOid(url) ?? url).toLowerCase();
};

/** Value rendered in the OID/URL column */
export const getDisplayIdentifier = (
  valueSet: Partial<DraftValueSetOverride>
): string => {
  const url = trimToNull(valueSet?.url);
  if (url?.includes("://")) {
    return url;
  }
  return removeUrnOidPrefix(trimToNull(valueSet?.oid)) ?? url ?? "";
};

export const getValueSetUrl = (
  valueSet: Partial<DraftValueSetOverride>
): string => {
  const url = trimToNull(valueSet?.url);
  if (url?.includes("://")) {
    return url;
  }
  const oid = removeUrnOidPrefix(trimToNull(valueSet?.oid)) ?? extractOid(url);
  return oid ? `${VSAC_VALUE_SET_URL_PREFIX}${oid}` : url ?? "";
};

/**
 * Value sets declared in the measure CQL, in the shape the measure service
 * stores overrides in. QDM declares value sets by OID, QI-Core by url.
 */
export const getValueSetsFromCql = (cql?: string): DraftValueSetOverride[] => {
  if (!trimToNull(cql)) {
    return [];
  }
  let parsedValueSets = [];
  try {
    parsedValueSets = new CqlAntlr(cql).parse()?.valueSets ?? [];
  } catch (error) {
    console.error("Unable to parse value sets from the measure CQL", error);
    return [];
  }

  const valueSets: DraftValueSetOverride[] = [];
  const seen = new Set<string>();
  parsedValueSets.forEach((parsedValueSet) => {
    const declared = stripQuotes(parsedValueSet?.url);
    if (!declared) {
      return;
    }
    const wholeOid = declared.match(WHOLE_OID_PATTERN);
    const valueSet: DraftValueSetOverride = {
      name: stripQuotes(parsedValueSet?.name) ?? declared,
      oid: wholeOid ? wholeOid[1] : extractOid(declared),
      url: wholeOid ? null : declared,
    };
    const identifier = getValueSetIdentifier(valueSet);
    if (!identifier || seen.has(identifier)) {
      return;
    }
    seen.add(identifier);
    valueSets.push(valueSet);
  });
  return valueSets;
};

export const buildDraftValueSetOverrideRows = (
  cqlValueSets: DraftValueSetOverride[],
  savedOverrides: DraftValueSetOverride[]
): DraftValueSetOverrideRow[] => {
  const rows: DraftValueSetOverrideRow[] = (cqlValueSets ?? [])
    .map((valueSet) => ({
      ...valueSet,
      identifier: getValueSetIdentifier(valueSet),
      displayIdentifier: getDisplayIdentifier(valueSet),
      inCql: true,
    }))
    .filter((row) => !!row.identifier);

  const identifiersInCql = new Set(rows.map((row) => row.identifier));
  (savedOverrides ?? []).forEach((override) => {
    const identifier = getValueSetIdentifier(override);
    if (!identifier || identifiersInCql.has(identifier)) {
      return;
    }
    identifiersInCql.add(identifier);
    rows.push({
      ...override,
      identifier,
      displayIdentifier: getDisplayIdentifier(override),
      inCql: false,
    });
  });

  return rows;
};

export const getOverriddenIdentifiers = (
  savedOverrides: DraftValueSetOverride[]
): string[] =>
  Array.from(
    new Set(
      (savedOverrides ?? [])
        .map((override) => getValueSetIdentifier(override))
        .filter((identifier) => !!identifier)
    )
  ).sort();

export const buildOverridesToSave = (
  rows: DraftValueSetOverrideRow[],
  includedIdentifiers: string[]
): DraftValueSetOverride[] => {
  const included = new Set(includedIdentifiers ?? []);
  return (rows ?? [])
    .filter((row) => included.has(row.identifier))
    .map((row) => ({
      oid: row.oid ?? null,
      url: row.url ?? null,
      name: row.name ?? null,
    }));
};
