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
import useFormikResetOnEvent from "../../../../../common/useFormikResetOnEvent";
import DraftValueSetOverridesTable from "./DraftValueSetOverridesTable";
import {
  buildDraftValueSetOverrideRows,
  buildOverridesToSave,
  getOverriddenIdentifiers,
  getValueSetsFromCql,
} from "./DraftValueSetOverrideUtil";

// The Expansion component now displays the manifest 'title' in the dropdown and as the selected value, but stores the 'id' in DB.
const Expansion = () => {
  const [measure, setMeasure] = useState<Measure>(measureStore.state);
  const [manifestOptions, setManifestOptions] = useState<ManifestExpansion[]>(
    []
  );
  const measureServiceApi = useMeasureServiceApi();
  const terminologyServiceApi = useTerminologyServiceApi();
  const { updateMeasure } = measureStore;

  const { updateRouteHandlerState } = routeHandlerStore;

  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const [toastOpen, setToastOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>("");
  const [toastType, setToastType] = useState<string>("");

  const [savedOverrides, setSavedOverrides] = useState<DraftValueSetOverride[]>(
    []
  );
  const [loadingOverrides, setLoadingOverrides] = useState<boolean>(false);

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

  const onToastClose = () => {
    setToastType("danger");
    setToastMessage("");
    setToastOpen(false);
  };
  const handleToast = (type: string, message: string, open: boolean) => {
    setToastType(type);
    setToastMessage(message);
    setToastOpen(open);
  };

  const formik = useFormik({
    initialValues: {
      isManifestExpansion:
        !!measure?.testCaseConfiguration?.manifestExpansion?.id,
      manifestExpansionId:
        measure?.testCaseConfiguration?.manifestExpansion?.id || "",
      includeDraftIdentifiers: getOverriddenIdentifiers(savedOverrides),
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
  useFormikResetOnEvent(formik);
  const { resetForm } = formik;

  const cqlValueSets = useMemo(
    () =>
      formik.values.isManifestExpansion
        ? getValueSetsFromCql(measure?.cql)
        : [],
    [measure?.cql, formik.values.isManifestExpansion]
  );

  const valueSetRows = useMemo(
    () => buildDraftValueSetOverrideRows(cqlValueSets, savedOverrides),
    [cqlValueSets, savedOverrides]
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
    if (selectedManifest?.id === manifestExpansionId) {
      return {
        fullUrl: selectedManifest.fullUrl,
        id: selectedManifest.id,
      };
    }
    return savedManifestExpansion?.id === manifestExpansionId
      ? {
          fullUrl: savedManifestExpansion.fullUrl,
          id: savedManifestExpansion.id,
        }
      : undefined;
  }, [
    selectedManifest,
    savedManifestExpansion,
    formik.values.manifestExpansionId,
  ]);

  const manifestSelected =
    formik.values.isManifestExpansion === true &&
    !!formik.values.manifestExpansionId;

  const handleToggleIncludeDraft = useCallback(
    (identifier: string, includeDraft: boolean) => {
      formik.setFieldValue(
        "includeDraftIdentifiers",
        (includeDraft
          ? [
              ...formik.values.includeDraftIdentifiers.filter(
                (included) => included !== identifier
              ),
              identifier,
            ]
          : formik.values.includeDraftIdentifiers.filter(
              (included) => included !== identifier
            )
        ).sort()
      );
    },
    [formik.values.includeDraftIdentifiers, formik.setFieldValue]
  );

  const handleSubmit = async (values) => {
    let updatedMeasure: Measure;
    if (values?.isManifestExpansion) {
      updatedMeasure = {
        ...measure,
        testCaseConfiguration: {
          ...measure.testCaseConfiguration,
          manifestExpansion: {
            fullUrl: selectedManifest.fullUrl,
            id: selectedManifest.id,
          },
        },
      };
    } else {
      updatedMeasure = {
        ...measure,
        testCaseConfiguration: {
          ...measure.testCaseConfiguration,
          manifestExpansion: null,
        },
      };
    }
    measureServiceApi
      .updateMeasureTestCaseConfiguration(
        updatedMeasure?.testCaseConfiguration,
        updatedMeasure.id
      )
      .then(async () => {
        if (values?.isManifestExpansion) {
          await saveDraftValueSetOverrides(values.includeDraftIdentifiers);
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

  const saveDraftValueSetOverrides = async (includedIdentifiers: string[]) => {
    const overrides = buildOverridesToSave(valueSetRows, includedIdentifiers);
    const updatedOverrides =
      await measureServiceApi.updateDraftValueSetOverrides(
        measure.id,
        overrides
      );
    setSavedOverrides(updatedOverrides ?? []);
  };

  useEffect(() => {
    updateRouteHandlerState({
      canTravel: !formik.dirty,
      pendingRoute: "",
    });
  }, [formik.dirty]);

  // Fetch the list of manifests available in VSAC
  // List is fetched only when manifest option is selected,
  // The result is cached at service level in the backend
  useEffect(() => {
    if (formik.values.isManifestExpansion === true) {
      terminologyServiceApi
        .getManifestList()
        .then((response) => {
          setManifestOptions(response.data);
        })
        .catch((error) => {
          handleToast(
            "danger",
            "Error fetching Manifest options : " +
              error?.response?.data?.message?.toString(),
            true
          );
        });
    }

    if (
      formik.values.isManifestExpansion ===
      formik.initialValues.isManifestExpansion
    ) {
      resetForm();
    }
  }, [formik.values.isManifestExpansion]);

  useEffect(() => {
    let cancelled = false;
    if (formik.values.isManifestExpansion === true && measure?.id) {
      setLoadingOverrides(true);
      measureServiceApi
        .getDraftValueSetOverrides(measure.id)
        .then((overrides) => {
          if (!cancelled) {
            setSavedOverrides(overrides ?? []);
          }
        })
        .catch((error) => {
          if (!cancelled) {
            setSavedOverrides([]);
            handleToast(
              "danger",
              "Error fetching draft value set overrides : " +
                (error?.message ?? ""),
              true
            );
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoadingOverrides(false);
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [measure?.id, formik.values.isManifestExpansion]);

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
              formik.setFieldValue(
                "isManifestExpansion",
                e.target.value === "true"
              )
            }
          />
        </div>
        {formik.values.isManifestExpansion === true && (
          <div className="select">
            <Select
              required
              label="Manifest"
              id="manifest-select"
              data-testid="manifest-select"
              inputProps={{ "data-testid": "manifest-select-input" }}
              name="manifest"
              value={
                manifestOptions?.find(
                  (option) => option.id === formik.values.manifestExpansionId
                )?.title || ""
              }
              onChange={(e) => {
                const selected = manifestOptions.find(
                  (option) => option.title === e.target.value
                );
                formik.setFieldValue("manifestExpansionId", selected?.id || "");
              }}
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
              options={manifestOptions?.map((manifestOption) => {
                return (
                  <MenuItem
                    key={manifestOption.id}
                    value={manifestOption.title}
                    data-testid={`manifest-option-${manifestOption.id}`}
                  >
                    {manifestOption.title}
                  </MenuItem>
                );
              })}
            />
          </div>
        )}
      </div>
      {manifestSelected && (
        <DraftValueSetOverridesTable
          valueSets={valueSetRows}
          includedIdentifiers={formik.values.includeDraftIdentifiers}
          onToggleIncludeDraft={handleToggleIncludeDraft}
          canEdit={canEdit}
          loading={loadingOverrides}
          manifestExpansion={selectedManifestExpansion}
        />
      )}
      <div className="form-actions">
        <Button
          variant="outline"
          disabled={!formik.dirty || !canEdit}
          data-testid="manifest-expansion-discard-changes-button"
          onClick={() => setDiscardDialogOpen(true)}
          className="cancel-button"
        >
          Discard Changes
        </Button>
        <Button
          variant="cyan"
          disabled={!(formik.isValid && formik.dirty) || !canEdit}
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
        toastType={toastType}
        testId={
          toastType === "danger"
            ? "manifest-expansion-generic-error-text"
            : "manifest-expansion-success-text"
        }
        open={toastOpen}
        message={toastMessage}
        onClose={onToastClose}
        autoHideDuration={10000}
        closeButtonProps={{
          "data-testid": "close-error-button",
        }}
      />
      <MadieDiscardDialog
        open={discardDialogOpen}
        onContinue={() => {
          resetForm();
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
