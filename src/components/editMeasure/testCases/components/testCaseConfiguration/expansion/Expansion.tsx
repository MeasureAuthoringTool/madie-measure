import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  RadioButton,
  MadieDiscardDialog,
  Toast,
  Select,
} from "@madie/madie-design-system/dist/react";
import { useFormik } from "formik";
import {
  DraftValueSetOverride,
  ManifestExpansion,
  Measure,
} from "@madie/madie-models";
import {
  measureStore,
  checkUserCanEdit,
  routeHandlerStore,
  useMeasureServiceApi,
  useTerminologyServiceApi,
} from "@madie/madie-util";
import "../testCaseConfiguration.scss";
import { MenuItem, Typography } from "@mui/material";
import * as Yup from "yup";
import * as _ from "lodash";
import DraftValueSetOverridesTable from "./DraftValueSetOverridesTable";
import {
  buildDraftValueSetOverrideRows,
  buildOverridesToSave,
  DraftValueSetOverrideRow,
  getOverriddenIdentifiers,
  getValueSetsFromCql,
} from "./DraftValueSetOverrideUtil";

const MANIFEST_LIST_ERROR = "Error fetching Manifest options : ";
const DRAFT_OVERRIDES_ERROR = "Error fetching draft value set overrides : ";

interface ToastState {
  open: boolean;
  type: string;
  message: string;
}

const CLOSED_TOAST: ToastState = { open: false, type: "", message: "" };

const useManifestList = (
  enabled: boolean,
  onError: (message: string) => void
): ManifestExpansion[] => {
  const terminologyServiceApi = useTerminologyServiceApi();
  const [manifestOptions, setManifestOptions] = useState<ManifestExpansion[]>(
    []
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;
    terminologyServiceApi
      .getManifestList()
      .then((response) => {
        if (!cancelled) {
          setManifestOptions(response.data);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          onError(
            MANIFEST_LIST_ERROR + error?.response?.data?.message?.toString()
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, onError]);

  return manifestOptions;
};

interface DraftValueSetOverridesState {
  savedOverrides: DraftValueSetOverride[];
  includedIdentifiers: string[];
  loading: boolean;
  dirty: boolean;
  toggleIncludeDraft: (identifier: string, includeDraft: boolean) => void;
  reset: () => void;
  save: (valueSetRows: DraftValueSetOverrideRow[]) => Promise<void>;
}

const useDraftValueSetOverrides = (
  measureId: string,
  enabled: boolean,
  onError: (message: string) => void
): DraftValueSetOverridesState => {
  const measureServiceApi = useMeasureServiceApi();
  const [savedOverrides, setSavedOverrides] = useState<DraftValueSetOverride[]>(
    []
  );
  const [includedIdentifiers, setIncludedIdentifiers] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const savedIdentifiers = useMemo(
    () => getOverriddenIdentifiers(savedOverrides),
    [savedOverrides]
  );

  useEffect(() => {
    if (!enabled || !measureId) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    measureServiceApi
      .getDraftValueSetOverrides(measureId)
      .then((overrides) => {
        if (!cancelled) {
          setSavedOverrides(overrides ?? []);
          setIncludedIdentifiers(getOverriddenIdentifiers(overrides ?? []));
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setSavedOverrides([]);
          setIncludedIdentifiers([]);
          onError(DRAFT_OVERRIDES_ERROR + (error?.message ?? ""));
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
  }, [measureId, enabled, onError]);

  const toggleIncludeDraft = useCallback(
    (identifier: string, includeDraft: boolean) => {
      setIncludedIdentifiers((previous) => {
        const without = previous.filter((included) => included !== identifier);
        return (includeDraft ? [...without, identifier] : without).sort();
      });
    },
    []
  );

  const reset = useCallback(
    () => setIncludedIdentifiers(savedIdentifiers),
    [savedIdentifiers]
  );

  const save = useCallback(
    async (valueSetRows: DraftValueSetOverrideRow[]) => {
      const updatedOverrides =
        await measureServiceApi.updateDraftValueSetOverrides(
          measureId,
          buildOverridesToSave(valueSetRows, includedIdentifiers)
        );
      setSavedOverrides(updatedOverrides ?? []);
      setIncludedIdentifiers(getOverriddenIdentifiers(updatedOverrides ?? []));
    },
    [measureId, includedIdentifiers]
  );

  return {
    savedOverrides,
    includedIdentifiers,
    loading,
    dirty: !_.isEqual(includedIdentifiers, savedIdentifiers),
    toggleIncludeDraft,
    reset,
    save,
  };
};

// The Expansion component now displays the manifest 'title' in the dropdown and as the selected value, but stores the 'id' in DB.
const Expansion = () => {
  const [measure, setMeasure] = useState<Measure>(measureStore.state);
  const measureServiceApi = useMeasureServiceApi();
  const { updateMeasure } = measureStore;
  const { updateRouteHandlerState } = routeHandlerStore;

  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(CLOSED_TOAST);

  useEffect(() => {
    const subscription = measureStore.subscribe(setMeasure);
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const canEdit = checkUserCanEdit(
    measure?.measureSet?.owner,
    measure?.measureSet?.acls
  );

  const handleToast = useCallback(
    (type: string, message: string, open: boolean) =>
      setToast({ type, message, open }),
    []
  );
  const handleToastError = useCallback(
    (message: string) => handleToast("danger", message, true),
    [handleToast]
  );
  const onToastClose = useCallback(
    () => setToast({ ...CLOSED_TOAST, type: "danger" }),
    []
  );

  const formik = useFormik({
    initialValues: {
      isManifestExpansion:
        !!measure?.testCaseConfiguration?.manifestExpansion?.id,
      manifestExpansionId:
        measure?.testCaseConfiguration?.manifestExpansion?.id || "",
    },
    validationSchema: Yup.object().shape({
      manifestExpansionId: Yup.string().when("isManifestExpansion", {
        is: true,
        then: Yup.string().required("Manifest Expansion is required"),
      }),
    }),
    enableReinitialize: true,
    onSubmit: async (values) => await handleSubmit(values),
  });
  const { resetForm, setFieldValue } = formik;
  const isManifestExpansion = formik.values.isManifestExpansion === true;

  const manifestOptions = useManifestList(
    isManifestExpansion,
    handleToastError
  );
  const overrides = useDraftValueSetOverrides(
    measure?.id,
    isManifestExpansion,
    handleToastError
  );

  const valueSetRows = useMemo(
    () =>
      buildDraftValueSetOverrideRows(
        isManifestExpansion ? getValueSetsFromCql(measure?.cql) : [],
        overrides.savedOverrides
      ),
    [measure?.cql, isManifestExpansion, overrides.savedOverrides]
  );

  const selectedManifest = useMemo(
    () =>
      manifestOptions?.find(
        (manifestOption) =>
          manifestOption.id === formik.values.manifestExpansionId
      ),
    [manifestOptions, formik.values.manifestExpansionId]
  );

  const savedManifestExpansion =
    measure?.testCaseConfiguration?.manifestExpansion;

  const selectedManifestExpansion = useMemo<ManifestExpansion>(() => {
    const manifestExpansionId = formik.values.manifestExpansionId;
    if (!manifestExpansionId) {
      return undefined;
    }
    const manifest =
      selectedManifest?.id === manifestExpansionId
        ? selectedManifest
        : savedManifestExpansion?.id === manifestExpansionId
        ? savedManifestExpansion
        : undefined;
    return manifest && { fullUrl: manifest.fullUrl, id: manifest.id };
  }, [
    selectedManifest,
    savedManifestExpansion,
    formik.values.manifestExpansionId,
  ]);

  const manifestSelected =
    isManifestExpansion && !!formik.values.manifestExpansionId;

  const isDirty = formik.dirty || overrides.dirty;

  const { reset: resetOverrides } = overrides;
  const resetExpansionForm = useCallback(() => {
    resetForm();
    resetOverrides();
  }, [resetForm, resetOverrides]);

  useEffect(() => {
    window.addEventListener("resetAllForms", resetExpansionForm);
    return () =>
      window.removeEventListener("resetAllForms", resetExpansionForm);
  }, [resetExpansionForm]);

  useEffect(() => {
    updateRouteHandlerState({
      canTravel: !isDirty,
      pendingRoute: "",
    });
  }, [isDirty]);

  const handleExpansionTypeChange = (selectedIsManifestExpansion: boolean) => {
    if (
      selectedIsManifestExpansion === formik.initialValues.isManifestExpansion
    ) {
      resetExpansionForm();
    } else {
      setFieldValue("isManifestExpansion", selectedIsManifestExpansion);
    }
  };

  const handleSubmit = async (values) => {
    const updatedMeasure: Measure = {
      ...measure,
      testCaseConfiguration: {
        ...measure.testCaseConfiguration,
        manifestExpansion: values?.isManifestExpansion
          ? selectedManifestExpansion ?? null
          : null,
      },
    };
    measureServiceApi
      .updateMeasureTestCaseConfiguration(
        updatedMeasure?.testCaseConfiguration,
        updatedMeasure.id
      )
      .then(async () => {
        if (values?.isManifestExpansion) {
          await overrides.save(valueSetRows);
        }
        handleToast("success", "Expansion details Updated Successfully", true);
        // updating measure will propagate update state site wide.
        updateMeasure(updatedMeasure);
      })
      // update to alert
      .catch((err) => {
        handleToast(
          "danger",
          "Error updating Expansion details: " +
            (err?.response?.data?.message?.toString() ?? err?.message),
          true
        );
      });
  };

  return (
    <form
      id="manifest-expansion-form"
      data-testid={`manifest-expansion-form`}
      className="test-case-config-form"
      onSubmit={formik.handleSubmit}
    >
      <div className="form-title">
        <h2>Expansion</h2>
        <Typography>
          <span>*</span>
          Indicates required field
        </Typography>
      </div>
      <div className="form-elements">
        <div className="radio-button-group input-field">
          <RadioButton
            row
            id="manifest-expansion"
            label="Choose Type"
            required
            options={[
              { label: "Latest", value: false },
              { label: "Manifest", value: true },
            ]}
            readOnly={!canEdit}
            value={Boolean(formik.values.isManifestExpansion)}
            onChange={(e) =>
              handleExpansionTypeChange(e.target.value === "true")
            }
          />
        </div>
        {isManifestExpansion && (
          <div className="select">
            <Select
              required
              label="Manifest"
              id="manifest-select"
              data-testid="manifest-select"
              inputProps={{ "data-testid": "manifest-select-input" }}
              name="manifest"
              value={selectedManifest?.title || ""}
              onChange={(e) =>
                setFieldValue(
                  "manifestExpansionId",
                  manifestOptions.find(
                    (option) => option.title === e.target.value
                  )?.id || ""
                )
              }
              SelectDisplayProps={{
                "aria-required": "true",
              }}
              readOnly={!canEdit}
              error={
                formik.touched.manifestExpansionId &&
                Boolean(formik.errors.manifestExpansionId)
              }
              helperText={
                formik.touched.manifestExpansionId &&
                formik.errors.manifestExpansionId
              }
              size="small"
              options={manifestOptions?.map((manifestOption) => (
                <MenuItem
                  key={manifestOption.id}
                  value={manifestOption.title}
                  data-testid={`manifest-option-${manifestOption.id}`}
                >
                  {manifestOption.title}
                </MenuItem>
              ))}
            />
          </div>
        )}
      </div>
      {manifestSelected && (
        <DraftValueSetOverridesTable
          valueSets={valueSetRows}
          includedIdentifiers={overrides.includedIdentifiers}
          onToggleIncludeDraft={overrides.toggleIncludeDraft}
          canEdit={canEdit}
          loading={overrides.loading}
          manifestExpansion={selectedManifestExpansion}
        />
      )}
      <div className="form-actions">
        <Button
          variant="outline"
          disabled={!isDirty || !canEdit}
          data-testid="manifest-expansion-discard-changes-button"
          onClick={() => setDiscardDialogOpen(true)}
          className="cancel-button"
        >
          Discard Changes
        </Button>
        <Button
          variant="cyan"
          disabled={!(formik.isValid && isDirty) || !canEdit}
          data-testid="manifest-expansion-save-button"
          type="submit"
          className="save-button"
        >
          Save
        </Button>
      </div>
      <Toast
        toastKey="manifest-expansion-toast"
        aria-live="polite"
        toastType={toast.type}
        testId={
          toast.type === "danger"
            ? "manifest-expansion-generic-error-text"
            : "manifest-expansion-success-text"
        }
        open={toast.open}
        message={toast.message}
        onClose={onToastClose}
        autoHideDuration={10000}
        closeButtonProps={{
          "data-testid": "close-error-button",
        }}
      />
      <MadieDiscardDialog
        open={discardDialogOpen}
        onContinue={() => {
          resetExpansionForm();
          setDiscardDialogOpen(false);
        }}
        onClose={() => {
          setDiscardDialogOpen(false);
        }}
      />
    </form>
  );
};
export default Expansion;
