import React, { useEffect, useRef, useState } from "react";

import "styled-components/macro";
import {
  ReadOnlyTextField,
  Select,
  TextField,
} from "@madie/madie-design-system/dist/react";
import { IconButton, MenuItem, Tooltip } from "@mui/material";
import useExecutionContext from "../../../../../../../routes/qiCore/useExecutionContext";
import { Coding, Extension, ValueSet } from "fhir/r4";
import { getValueSetUrlAndVersion } from "../../../../../../../../api/fhirDefinitionServiceUtilities";
import AddElementButton from "../../../../../../../common/UIOnlyModelAgnostic/AddElementButton";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useTerminologyServiceApi } from "@madie/madie-util";
import {
  getExpansionErrorMessage,
  VALUE_SET_EXPANSION_ERROR_MESSAGES,
} from "./TypeUtil";

const placeHolder = (label: string) => (
  <span style={{ color: "#717171" }}>{label}</span>
);

enum ExpansionStatusType {
  EXPANDING,
  EXPANDED,
  EXPANSION_FAILED,
}
const CodingComponent = ({
  canEdit,
  structureDefinition,
  label,
  value,
  onChange,
  showAddAttributeButton,
  addTitle,
  includePrev = true,
  handleAddElement,
  showDeleteButton = false,
  handleDeleteElement,
}) => {
  const [allValueSets, setAllValueSets] = useState<ValueSet[]>();
  const [selectedValueSet, setSelectedValueSet] = useState<ValueSet>();
  const [selectedConcept, setSelectedConcept] = useState<Coding>();
  const [expansionStatus, setExpansionStatus] = useState<ExpansionStatusType>();
  const [expansionErrorMessage, setExpansionErrorMessage] =
    useState<string>(null);

  const terminologyService = useRef(useTerminologyServiceApi());
  const { valueSetsState, executionContextReady } = useExecutionContext();

  const isBindingRequired =
    structureDefinition.binding?.strength === "required";

  useEffect(() => {
    setSelectedConcept(value);
    if (!value || Object.keys(value).length === 0) {
      setSelectedValueSet(undefined);
      return;
    }
    if (allValueSets && selectedValueSet?.name !== "Custom Code") {
      const valueSetUrl = value?.extension?.[0]?.valueUri;
      let valueSet = valueSetUrl
        ? allValueSets.find((vs) => vs.url === valueSetUrl)
        : undefined;
      // Direct Reference Codes have no extension, so fall back to matching
      // by code + system so the right value set still shows after a delete.
      if (!valueSet && value?.code && value?.system) {
        valueSet = allValueSets.find(
          (vs) =>
            vs.id?.startsWith("drc-") &&
            vs.expansion?.contains?.some(
              (c) => c.code === value.code && c.system === value.system
            )
        );
      }
      if (valueSet && valueSet?.name !== selectedValueSet?.name) {
        setSelectedValueSet(valueSet);
      }
    }
  }, [structureDefinition, allValueSets, value]);

  useEffect(() => {
    const [valueSets] = valueSetsState;
    if (!isBindingRequired && valueSets) {
      // value sets that are used in measure CQL
      setAllValueSets((prev) => {
        if (prev) {
          return [...prev, ...valueSets];
        }
        return valueSets;
      });
    }
  }, [executionContextReady, valueSetsState]);

  useEffect(() => {
    if (structureDefinition) {
      // fetch expansion for binding if present
      if (structureDefinition.binding) {
        const valueSetMeta = getValueSetUrlAndVersion(
          structureDefinition.binding.valueSet
        );
        setExpansionStatus(ExpansionStatusType.EXPANDING);
        setExpansionErrorMessage(null);
        terminologyService.current
          .getValueSetExpansionByUrlAndVersion(
            valueSetMeta.url,
            valueSetMeta.version
          )
          .then((valueSetExpansionResult) => {
            if (!valueSetExpansionResult.errorCode) {
              if (valueSetExpansionResult.valueSetExpansion) {
                const valueSet = JSON.parse(
                  valueSetExpansionResult.valueSetExpansion
                );
                setAllValueSets((prev) => {
                  if (prev && includePrev) {
                    const combined = [...prev, valueSet];
                    // remove duplicates
                    const unique = combined.filter(
                      (vs, index, self) =>
                        index === self.findIndex((t) => t.title === vs.title)
                    );
                    return unique;
                  }
                  return [valueSet];
                });
                setExpansionErrorMessage(null);
              }
            } else if (isBindingRequired) {
              setExpansionErrorMessage(
                getExpansionErrorMessage(valueSetExpansionResult)
              );
            } else {
              setExpansionErrorMessage(
                VALUE_SET_EXPANSION_ERROR_MESSAGES.BINDING_NOT_REQUIRED
              );
            }
            setExpansionStatus(ExpansionStatusType.EXPANDED);
          })
          .catch((error) => {
            setExpansionStatus(ExpansionStatusType.EXPANSION_FAILED);
            if (isBindingRequired) {
              setExpansionErrorMessage(
                VALUE_SET_EXPANSION_ERROR_MESSAGES.GENERIC_FAILURE
              );
            }
            console.error(
              `An error occurred while fetching binding valueSet: [${valueSetMeta.url}]`,
              error
            );
          });
      }
    }
  }, [structureDefinition]);

  // Change handlers
  const handleValueSetChange = (value: string) => {
    // clear code system and code
    setSelectedConcept(undefined);
    setExpansionErrorMessage(null);
    // Write a marker to Formik so Yup validation catches the incomplete state
    onChange({ system: "", code: "", display: "" });
    if (value === "Custom Code") {
      setSelectedValueSet({
        title: "Custom Code",
        name: "Custom Code",
      } as ValueSet);
    } else {
      const valueSet = allValueSets.find((vs) => vs.name === value);
      setSelectedValueSet(valueSet);
    }
  };

  const handleCodeSystemChange = (codeSystem: string) => {
    const isCustomCode = selectedValueSet?.title === "Custom Code";
    const partial = {
      system: codeSystem,
      code: isCustomCode ? selectedConcept?.code || "" : "",
      display: isCustomCode ? selectedConcept?.display || "" : "",
    };
    setSelectedConcept(partial);
    // Push partial coding to Formik so Yup rejects it (system set, code missing)
    onChange(partial);
  };

  const handleCodeChange = (code: string) => {
    let coding: Coding;
    if (selectedValueSet.title === "Custom Code") {
      coding = {
        system: selectedConcept?.system,
        code: code,
        display: code,
      } as Coding;
    } else {
      const concept = selectedValueSet?.expansion?.contains?.find(
        (concept) =>
          concept.code === code && concept.system === selectedConcept.system
      );
      coding = {
        system: concept.system,
        code: concept.code,
        display: concept.display,
      } as Coding;

      if (!selectedValueSet.id?.startsWith("drc")) {
        coding.extension = [
          {
            url: "http://hl7.org/fhir/StructureDefinition/valueset-reference",
            valueUri: selectedValueSet.url,
          },
        ] as Extension[];
      }
    }
    setSelectedConcept(coding);
    if (coding?.code && coding?.system) {
      onChange(coding);
    }
  };

  // Helper function to sort menu items alphabetically by display value
  const sortMenuItems = (
    items: JSX.Element[],
    getDisplayValue: (item: JSX.Element) => string,
    customCodeFirst: boolean = false
  ): JSX.Element[] => {
    if (!items || items.length === 0) return items;

    const customCodeItem = customCodeFirst
      ? items.find((item) => getDisplayValue(item) === "Custom Code")
      : null;
    const otherItems = customCodeFirst
      ? items.filter((item) => getDisplayValue(item) !== "Custom Code")
      : items;

    const uniqueItems = otherItems.filter(
      (item, index, self) =>
        index ===
        self.findIndex((t) => getDisplayValue(t) === getDisplayValue(item))
    );

    const sortedOtherItems = uniqueItems.sort((a, b) => {
      const aDisplay = (getDisplayValue(a) ?? "").toLowerCase();
      const bDisplay = (getDisplayValue(b) ?? "").toLowerCase();
      return aDisplay.localeCompare(bDisplay);
    });

    return customCodeItem
      ? [customCodeItem, ...sortedOtherItems]
      : sortedOtherItems;
  };

  // Menu options
  const getValueSetMenuOptions = () => {
    if (expansionStatus == ExpansionStatusType.EXPANDING) {
      return [
        <MenuItem value="" data-testid="value-set-option-loading">
          Loading...
        </MenuItem>,
      ];
    }
    if (
      expansionStatus == ExpansionStatusType.EXPANSION_FAILED &&
      isBindingRequired
    ) {
      return [
        <MenuItem value="" data-testid="value-set-option-loading">
          Valueset failed to expand
        </MenuItem>,
      ];
    }

    const menuOptions =
      allValueSets?.map((valueSet) => {
        return (
          <MenuItem
            key={valueSet?.name}
            value={valueSet?.name}
            data-testid={`value-set-option-${valueSet?.name}`}
          >
            {valueSet?.title}
          </MenuItem>
        );
      }) || [];

    // for required bindings, show only the binding value set (sorted)
    if (isBindingRequired && menuOptions.length > 0) {
      return sortMenuItems(menuOptions, (item) => item.props.children, false);
      // for non-required bindings, allow custom coding, binding value set and value sets used in CQL
    } else {
      const customCodeItem = (
        <MenuItem
          key="custom-code"
          value="Custom Code"
          data-testid="value-set-option-custom-code"
        >
          Custom Code
        </MenuItem>
      );
      return sortMenuItems(
        [customCodeItem, ...menuOptions],
        (item) => item.props.children,
        true
      );
    }
  };

  const getCodeSystemMenuOptions = () => {
    const codeSystems = selectedValueSet?.expansion?.contains?.map(
      (concept) => concept.system
    );
    if (codeSystems) {
      const uniqueCodeSystems = [...new Set(codeSystems)];
      const menuItems = uniqueCodeSystems.map((codeSystem) => {
        return (
          <MenuItem
            key={codeSystem}
            value={codeSystem}
            data-testid={`code-system-option-${codeSystem}`}
          >
            {codeSystem}
          </MenuItem>
        );
      });
      return sortMenuItems(menuItems, (item) => item.props.children, false);
    }
    return [];
  };

  const getCodeMenuOptions = () => {
    const codeItems =
      selectedValueSet?.expansion?.contains
        ?.filter((concept) => concept.system === selectedConcept?.system)
        .map((concept) => {
          return (
            <MenuItem
              key={concept.code}
              value={concept.code}
              data-testid={`code-option-${concept.code}`}
            >
              {`${concept.code} - ${concept.display}`}
            </MenuItem>
          );
        }) || [];
    return sortMenuItems(codeItems, (item) => item.props.children, false);
  };
  return (
    <div
      style={{ display: "flex", flexDirection: "column" }}
      data-component-type="CodingComponent"
    >
      <div className="element-editor-add-row">
        <div className="mm:w-3/4">
          <Select
            label="Value Set / Direct Reference Code"
            id={`value-set-selector-${label}`}
            inputProps={{
              "data-testid": `value-set-selector-input-${label}`,
            }}
            data-testid={`value-set-${label}`}
            readOnly={!canEdit}
            options={getValueSetMenuOptions()}
            value={selectedValueSet ? selectedValueSet?.name : ""}
            renderValue={(value) => {
              if (value === "") {
                return placeHolder("- Select -");
              }
              return selectedValueSet?.title;
            }}
            onChange={(e) => handleValueSetChange(e.target.value)}
            error={!!expansionErrorMessage}
            helperText={expansionErrorMessage}
          />
        </div>
        {canEdit && (
          <div className="mm:mt-5 mm:flex mm:items-center">
            {showDeleteButton && (
              <Tooltip title="Delete" placement="top" arrow>
                <IconButton
                  onClick={handleDeleteElement}
                  data-testid={`delete-button-${label}`}
                  aria-label={`delete ${label}`}
                  size="small"
                >
                  <DeleteOutlineIcon fontSize="small" color="error" />
                </IconButton>
              </Tooltip>
            )}
            {showAddAttributeButton && (
              <AddElementButton name="Coding" onClick={handleAddElement} />
            )}
          </div>
        )}
      </div>
      {selectedValueSet && (
        <div className="mm:flex mm:mt-3">
          {selectedValueSet.title == "Custom Code" ? (
            <>
              <div className="mm:w-1/2">
                <TextField
                  id="custom-code-system"
                  label="Custom Code System"
                  placeholder="Custom Code System"
                  required={true}
                  readOnly={!canEdit}
                  inputProps={{
                    "data-testid": "custom-code-system-input",
                  }}
                  data-testid="custom-code-system"
                  value={selectedConcept?.system || ""}
                  onChange={(event) =>
                    handleCodeSystemChange(event.target.value)
                  }
                  className="mm:w-full"
                />
              </div>
              <div className="mm:w-1/2 mm:pl-3">
                <TextField
                  id="custom-code"
                  label="Custom Code"
                  placeholder="Custom Code"
                  required={true}
                  readOnly={!canEdit || !selectedConcept?.system}
                  inputProps={{
                    "data-testid": "custom-code-input",
                  }}
                  data-testid="custom-code"
                  value={selectedConcept?.code || ""}
                  onChange={(event) => handleCodeChange(event.target.value)}
                  className="mm:w-full"
                />
              </div>
            </>
          ) : (
            <>
              <div className="mm:w-1/2">
                <Select
                  placeHolder={{
                    name: "Select Code System",
                    value: "",
                  }}
                  label="Code System"
                  id="code-system-selector"
                  inputProps={{
                    "data-testid": "code-system-selector-input",
                  }}
                  data-testid="code-system-selector"
                  readOnly={!canEdit}
                  required="true"
                  SelectDisplayProps={{
                    "aria-required": "true",
                  }}
                  options={getCodeSystemMenuOptions()}
                  value={selectedConcept?.system ? selectedConcept.system : ""}
                  onChange={(event) =>
                    handleCodeSystemChange(event.target.value)
                  }
                />
              </div>
              <div className="mm:w-1/2 mm:pl-3">
                <Select
                  label="Code"
                  id="code-selector"
                  inputProps={{
                    "data-testid": "code-selector-input",
                  }}
                  data-testid="code-selector"
                  readOnly={!canEdit}
                  required={true}
                  SelectDisplayProps={{
                    "aria-required": "true",
                  }}
                  options={getCodeMenuOptions()}
                  value={selectedConcept?.code ? selectedConcept.code : ""}
                  renderValue={(value) => {
                    if (value === "") {
                      return placeHolder("Select Code");
                    }
                    return `${selectedConcept?.code} - ${selectedConcept?.display}`;
                  }}
                  onChange={(event) => handleCodeChange(event.target.value)}
                />
              </div>
            </>
          )}
        </div>
      )}
      {!selectedValueSet &&
        value &&
        (value.system || value.code) &&
        !value.extension && (
          <>
            <div className="mm:flex mm:mt-3">
              <div className="mm:w-1/2">
                <ReadOnlyTextField
                  label="Code System"
                  id="code-system"
                  data-testid={`code-system-${value.code}`}
                  value={value.system}
                />
              </div>
              <div className="mm:w-1/2 mm:pl-3">
                <ReadOnlyTextField
                  label="Code"
                  id="code"
                  data-testid={`code-${value.code}`}
                  value={`${value.code} ${
                    value.display ? `- ${value.display}` : ""
                  }`}
                />
              </div>
            </div>
            {canEdit && (
              <div
                data-testid={`select-valueset-warning-${value.code}`}
                className="mm:mt-3 mm:text-sm mm:text-red-500"
              >
                To update code system or code please select a valid value set.
              </div>
            )}
          </>
        )}
    </div>
  );
};

export default CodingComponent;
