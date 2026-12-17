import React, { useEffect, useRef, useState } from "react";

import "styled-components/macro";
import { TypeComponentProps } from "./TypeComponentProps";
import Box from "@mui/system/Box";
import { MenuItem, IconButton, Tooltip } from "@mui/material";
import { Select } from "@madie/madie-design-system/dist/react";
import * as _ from "lodash";
import AddElementButton from "../../../../../../../common/UIOnlyModelAgnostic/AddElementButton";
import "./CodesComponent.scss";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
  getMultipleCardinalityLabel,
  getExpansionErrorMessage,
  VALUE_SET_EXPANSION_ERROR_MESSAGES,
} from "./TypeUtil";
import { useTerminologyServiceApi } from "@madie/madie-util";
import { getValueSetUrlAndVersion } from "../../../../../../../../api/fhirDefinitionServiceUtilities";

const CodesComponent = ({
  canEdit,
  structureDefinition,
  label,
  value,
  onChange,
  resource,
  name,
  showAddAttributeButton,
  addTitle,
  handleAddElement,
  showDeleteButton = false,
  handleDeleteElement,
}: TypeComponentProps) => {
  const [codes, setCodes] = useState<any[]>([]);
  const terminologyService = useRef(useTerminologyServiceApi());
  const [codeValue, setCodeValue] = useState(value);
  const [expansionErrorMessage, setExpansionErrorMessage] =
    useState<string>(null);

  // Use hybrid test ID: prefer complete path from name when in array mode
  const formattedLabel = getMultipleCardinalityLabel(label);
  const testIdBase = name && name.includes("[") ? name : label;
  // Replace spaces with underscores to ensure a valid HTML id/data-testid
  const sanitizedId = testIdBase.replace(/\s+/g, "_");

  const flattenContains = (contains: any[] = []): any[] => {
    return contains.flatMap((concept) => [
      concept,
      ...flattenContains(concept?.contains || []),
    ]);
  };

  const getConceptLabel = (concept: any) =>
    concept.display?.trim() || concept.code;

  const getAndSetCodeValueFromResource = () => {
    // ["Patient", "extension[2]", "value[x]"]
    const splitLabel = label.split(".");
    if (
      splitLabel[0] === resource?.resourceType &&
      splitLabel[1]?.startsWith("extension")
    ) {
      const regex = /\[(\d+)\]/; // Matches a number inside square brackets
      const match = splitLabel[1].match(regex);
      if (match && match[1]) {
        // find the index of the Patient resource type -> extension. e.g. extension[2]
        const index = match[1];
        // Ensure resource has 'extension' property before accessing
        const extension =
          resource &&
          "extension" in resource &&
          Array.isArray((resource as any).extension)
            ? (resource as any).extension[index]
            : undefined;
        if (extension) {
          //{"url":"http://hl7.org/fhir/us/core/StructureDefinition/us-core-birthsex","valueCode":"M"}
          value = extension.valueCode;
          setCodeValue(extension.valueCode);
        }
      }
    }
  };

  // Update local state whenever Formik value changes
  useEffect(() => {
    setCodeValue(value);
  }, [value]);

  useEffect(() => {
    if (structureDefinition) {
      getAndSetCodeValueFromResource();
      const bindingValueSet = structureDefinition.binding?.valueSet;
      if (_.isEmpty(bindingValueSet)) {
        setExpansionErrorMessage(VALUE_SET_EXPANSION_ERROR_MESSAGES.NO_BINDING);
        setCodes([]);
      } else {
        const valueSetMeta = getValueSetUrlAndVersion(bindingValueSet);
        setExpansionErrorMessage(null);
        terminologyService.current
          .getValueSetExpansionByUrlAndVersion(
            valueSetMeta.url,
            valueSetMeta.version
          )
          .then((valueSetExpansion) => {
            if (!valueSetExpansion.errorCode) {
              if (valueSetExpansion?.valueSetExpansion) {
                const valueSet = JSON.parse(
                  valueSetExpansion?.valueSetExpansion
                );
                setCodes(flattenContains(valueSet?.expansion?.contains ?? []));
                setExpansionErrorMessage(null);
              }
            } else {
              setCodes([]);
              setExpansionErrorMessage(
                getExpansionErrorMessage(valueSetExpansion)
              );
            }
          })
          .catch((error) => {
            setCodes([]);
            setExpansionErrorMessage(
              VALUE_SET_EXPANSION_ERROR_MESSAGES.GENERIC_FAILURE
            );
            console.error(
              `An error occurred while fetching valueSet expansion for valueSet [${valueSetMeta.url}]`,
              error
            );
          });
      }
    }
  }, [structureDefinition]);

  return (
    <Box>
      <div
        className="element-editor-add-row"
        data-component-type="CodesComponent"
      >
        <div className="codes-select-container">
          <Select
            label={formattedLabel}
            id={`code-selector-${sanitizedId}`}
            inputProps={{
              "data-testid": `code-selector-input-${sanitizedId}`,
            }}
            data-testid={`code-selector-${sanitizedId}`}
            SelectDisplayProps={{
              "aria-required": "true",
            }}
            readOnly={!canEdit}
            options={
              codes && codes.length > 0
                ? [...codes]
                    .filter(
                      (concept, index, self) =>
                        index === self.findIndex((t) => t.code === concept.code)
                    )
                    .sort((a, b) =>
                      getConceptLabel(a)
                        .toLowerCase()
                        .localeCompare(getConceptLabel(b).toLowerCase())
                    )
                    .map((concept) => (
                      <MenuItem
                        key={concept.code}
                        value={concept.code}
                        data-testid={`code-option-${concept.code}`}
                      >
                        {getConceptLabel(concept)}
                      </MenuItem>
                    ))
                : []
            }
            value={value}
            renderValue={() => {
              const selectedConcept = codes?.find(
                (concept) => concept.code === codeValue
              );
              return selectedConcept ? getConceptLabel(selectedConcept) : "";
            }}
            onChange={(e) => {
              onChange(e.target.value);
              setCodeValue(e.target.value);
              setExpansionErrorMessage(null);
            }}
            error={!!expansionErrorMessage}
            helperText={expansionErrorMessage}
          />
        </div>
        {canEdit && (
          <div className="mm:mt-5 mm:flex mm:items-center">
            {showDeleteButton && (
              <Tooltip title="Delete" placement="top" arrow>
                <span>
                  <IconButton
                    onClick={handleDeleteElement}
                    data-testid={`delete-button-${testIdBase}`}
                    aria-label={`delete ${label}`}
                    size="small"
                  >
                    <DeleteOutlineIcon fontSize="small" color="error" />
                  </IconButton>
                </span>
              </Tooltip>
            )}
            {showAddAttributeButton && (
              <AddElementButton name={addTitle} onClick={handleAddElement} />
            )}
          </div>
        )}
      </div>
    </Box>
  );
};

export default CodesComponent;
