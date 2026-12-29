import { ValueSetExpansionErrorCodes } from "@madie/madie-util";
import {
  getExpansionErrorMessage,
  getMultipleCardinalityLabel,
  VALUE_SET_EXPANSION_ERROR_MESSAGES,
} from "./TypeUtil";

describe("getExpansionErrorMessage", () => {
  it("should return an empty string when errorCode is undefined", () => {
    expect(getExpansionErrorMessage(undefined)).toEqual("");
  });

  it("should return an empty string when errorCode is not present", () => {
    expect(getExpansionErrorMessage({} as any)).toEqual("");
  });

  it("should return NOT_FOUND message for NOT_FOUND error code", () => {
    expect(
      getExpansionErrorMessage({
        errorCode: ValueSetExpansionErrorCodes.NOT_FOUND,
      } as any)
    ).toEqual(VALUE_SET_EXPANSION_ERROR_MESSAGES.NOT_FOUND);
  });

  it("should return TOO_COSTLY message for TOO_COSTLY error code", () => {
    expect(
      getExpansionErrorMessage({
        errorCode: ValueSetExpansionErrorCodes.TOO_COSTLY,
      } as any)
    ).toEqual(VALUE_SET_EXPANSION_ERROR_MESSAGES.TOO_COSTLY);
  });

  it("should return generic failure message for any other error code", () => {
    expect(
      getExpansionErrorMessage({
        errorCode: ValueSetExpansionErrorCodes.BUSINESS_RULE,
      } as any)
    ).toEqual(VALUE_SET_EXPANSION_ERROR_MESSAGES.GENERIC_FAILURE);
  });
});

describe("getMultipleCardinalityLabel", () => {
  it("should return an empty string for empty input", () => {
    const input = "";
    const expectedOutput = "";
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("Should return original label if it includes 'Repeat.When['", () => {
    const input = "Repeat.When[1]";
    const expectedOutput = input;
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("Should return original label if it includes 'Repeat.Day of Week['", () => {
    const input = "Repeat.Day of Week[1]";
    const expectedOutput = input;
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("Should return original label if it includes 'Repeat.Time of Day['", () => {
    const input = "Repeat.Time of Day[1]";
    const expectedOutput = input;
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("should return the correct label for a given input with multiple cardinality", () => {
    const input = "ClaimResponse.addItem[1].itemSequence[0]";
    const expectedOutput = "Item Sequence 1";
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("should format property after array index", () => {
    const input = "ClaimResponse.addItem[0].itemSequence";
    const expectedOutput = "Item Sequence";
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("should format nested array property", () => {
    const input = "ClaimResponse.item[0].adjudication[0].category";
    const expectedOutput = "Category";
    expect(getMultipleCardinalityLabel(input)).toEqual(expectedOutput);
  });

  it("should preserve acronyms", () => {
    expect(getMultipleCardinalityLabel("Patient.identifier.URI")).toEqual(
      "URI"
    );
  });

  it("should format an array property with a camel-case name", () => {
    expect(
      getMultipleCardinalityLabel("ClaimResponse.item[0].itemSequence")
    ).toEqual("Item Sequence");
  });

  it("should use a simple final path segment", () => {
    expect(getMultipleCardinalityLabel("Patient.name.family")).toEqual(
      "Family"
    );
  });
});
