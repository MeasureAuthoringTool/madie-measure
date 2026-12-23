import React, { useEffect, useMemo, useRef, useState } from "react";
import { MadieDialog, TextField } from "@madie/madie-design-system/dist/react";
import { Typography } from "@mui/material";
import { Box } from "@mui/system";
import { MadieJsonEditor } from "@madie/madie-editor";
import { ManifestExpansion } from "@madie/madie-models";
import { useTerminologyServiceApi } from "@madie/madie-util";
import {
  DraftValueSetOverrideRow,
  getValueSetUrl,
} from "./DraftValueSetOverrideUtil";

export const LOADING_EXPANSION_MESSAGE = "Loading expansion...";
export const NO_EXPANSION_MESSAGE =
  "No expansion is available for this value set.";
export const EXPANSION_ERROR_MESSAGE =
  "An error occurred, please try again. If the error persists, please contact the help desk.";

const formatExpansion = (valueSet: unknown): string => {
  if (!valueSet) {
    return "";
  }
  try {
    return JSON.stringify(valueSet, null, 2);
  } catch {
    return "";
  }
};

export interface ViewExpansionDialogProps {
  open: boolean;
  valueSet: DraftValueSetOverrideRow | null;
  includeDraft: boolean;
  manifestExpansion?: ManifestExpansion;
  onClose: () => void;
}

const ViewExpansionDialog = ({
  open,
  valueSet,
  includeDraft,
  manifestExpansion,
  onClose,
}: ViewExpansionDialogProps) => {
  const terminologyServiceApi = useRef(useTerminologyServiceApi()).current;
  const [expansion, setExpansion] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const url = useMemo(
    () => (valueSet ? getValueSetUrl(valueSet) : ""),
    [valueSet]
  );

  useEffect(() => {
    if (!open || !valueSet) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    setExpansion("");
    terminologyServiceApi
      .getValueSetExpansion(
        {
          oid: valueSet.oid,
          url: valueSet.url,
          includeDraft,
        },
        manifestExpansion
      )
      .then((expandedValueSet) => {
        if (!cancelled) {
          setExpansion(formatExpansion(expandedValueSet));
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError?.message ?? EXPANSION_ERROR_MESSAGE);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, valueSet, includeDraft, manifestExpansion?.id]);

  const statusMessage = (): string => {
    if (loading) {
      return LOADING_EXPANSION_MESSAGE;
    }
    if (error) {
      return error;
    }
    if (!expansion) {
      return NO_EXPANSION_MESSAGE;
    }
    return "";
  };

  const status = statusMessage();

  return (
    <MadieDialog
      title="View Valueset Expansion"
      dialogProps={{
        id: "view-value-set-expansion-modal",
        "data-testid": "view-value-set-expansion-modal",
        onClose,
        open,
        maxWidth: "lg",
        fullWidth: true,
      }}
      cancelButtonProps={{
        variant: "secondary",
        cancelText: "Close",
        "data-testid": "view-value-set-expansion-close-button",
      }}
    >
      <div>
        <Box sx={{ display: "flex", flexDirection: "row" }}>
          <TextField
            label="URL"
            id="view-value-set-expansion-url"
            data-testid="view-value-set-expansion-url-field"
            size="small"
            value={url}
            inputProps={{
              readOnly: true,
              "data-testid": "view-value-set-expansion-url-input",
            }}
          />
        </Box>
        <Box
          sx={{ display: "flex", flexDirection: "column", marginTop: "12px" }}
          data-testid="view-value-set-expansion-section"
        >
          <Typography
            component="div"
            style={{
              fontSize: 14,
              fontWeight: 500,
              fontFamily: "Rubik",
              color: "#333",
            }}
          >
            Expansion
          </Typography>
          {status ? (
            <div
              data-testid="view-value-set-expansion-status"
              style={{
                fontFamily: "Rubik",
                fontSize: 14,
                color: error ? "#AE1C1C" : "#333",
                marginTop: "8px",
              }}
            >
              {status}
            </div>
          ) : (
            <div
              id="view-value-set-expansion-json-editor"
              data-testid="view-value-set-expansion-json-editor"
              style={{ border: "1px solid #8c8f94", marginTop: "8px" }}
            >
              <MadieJsonEditor
                height="350px"
                theme="vs-dark"
                value={expansion}
                readOnly
                ariaLabel="Value set expansion"
                testId="view-value-set-expansion-editor"
                inputTestId="view-value-set-expansion-editor-input"
              />
            </div>
          )}
        </Box>
      </div>
    </MadieDialog>
  );
};

export default ViewExpansionDialog;
