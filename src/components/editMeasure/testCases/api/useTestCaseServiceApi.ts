import { AxiosResponse } from "axios";
import axios from "../../../../api/axios-instance";
import useServiceConfig from "../../../../api/useServiceConfig";
import { ServiceConfig } from "../../../../api/ServiceContext";
import {
  GroupedStratificationDto,
  HapiOperationOutcome,
  Measure,
  PopulationDto,
  TestCase,
  TestCaseExcelExportDto,
  TestCaseImportOutcome,
  TestCaseImportRequest,
} from "@madie/madie-models";
import { useOktaTokens } from "@madie/madie-util";
import { ScanValidationDto } from "./models/ScanValidationDto";
import { MadieError } from "../util/Utils";
import { gzipJson } from "../../../../api/gzipJson";

export interface QrdaTestCaseDTO {
  testCaseId: string;
  lastName: string;
  firstName: string;
  populations: Array<PopulationDto>;
  stratifications?: Array<GroupedStratificationDto>;
}

export interface QrdaGroupExportDTO {
  groupId: string;
  groupNumber: string;
  coverage: string;
  testCaseDTOs: QrdaTestCaseDTO[];
}

export type QrdaRequestDTO = {
  measure: Measure;
  groupDTOs: QrdaGroupExportDTO[];
};

type QrdaExportJobResponse = {
  jobId: string;
  status: QrdaExportJobStatus;
};

type QrdaExportJobStatus = "PENDING" | "COMPLETED" | "FAILED";

type QrdaExportJobState = {
  status: QrdaExportJobStatus;
  measureId?: string;
  jobId?: string;
};

const QRDA_EXPORT_POLL_INTERVAL_MS = 5000;
// Bounds total polling time so a stuck PENDING job can't hang the export forever.
const QRDA_EXPORT_POLL_TIMEOUT_MS = 5 * 60 * 1000;

export interface ShiftDatesResponse {
  failed: string[];
  shifted: string[];
}

export interface ImportTestCasesResponse {
  outcomes: TestCaseImportOutcome[];
  failed: string[];
}

export interface CopyResult {
  copiedTestCases: TestCase[];
  didClearExpectedValues: boolean;
  failedTestCases: TestCase[];
}

export const SHIFT_TEST_CASE_DATES_ERROR =
  "Unable to shift Test Case Dates. Please try again. If the issue continues, please contact helpdesk.";
export const SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED =
  "One or more of the Test Cases are locked by another user. Test Case Dates cannot be shifted.";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Poll requests use responseType "blob", so a JSON job status arrives as a Blob.
const parseQrdaJobState = async (payload: Blob): Promise<QrdaExportJobState> =>
  JSON.parse(await payload.text());

export class TestCaseServiceApi {
  constructor(private baseUrl: string, private getAccessToken: () => string) {}

  private getAuthHeaders() {
    return {
      Authorization: `Bearer ${this.getAccessToken()}`,
    };
  }

  async createTestCase(testCase: TestCase, measureId: string) {
    try {
      const response = await axios.post<TestCase>(
        `${this.baseUrl}/measures/${measureId}/test-cases`,
        testCase,
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (err) {
      if (err?.response?.status === 400) {
        throw new Error(err.response.data.message);
      }
      const message = `Unable to create new test case`;
      throw new Error(message);
    }
  }

  async getTestCasesByMeasureId(measureId: string): Promise<TestCase[]> {
    try {
      const response = await axios.get<TestCase[]>(
        `${this.baseUrl}/measures/${measureId}/test-cases`,
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data || [];
    } catch (err) {
      const message = "Unable to retrieve test cases, please try later.";
      throw new Error(message);
    }
  }

  async getTestCase(
    testCaseId: string,
    measureId: string,
    validateTest: boolean
  ): Promise<TestCase> {
    try {
      const response = await axios.get<TestCase>(
        `${this.baseUrl}/measures/${measureId}/test-cases/${testCaseId}`,
        {
          params: { validate: validateTest },
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (err) {
      // TODO: throw err to continue to display 404 page or
      //  throw with message to swap to error message?
      const message = "Unable to retrieve test case, please try later.";
      throw new Error(err);
    }
  }

  async getTestCaseSeriesForMeasure(measureId: string): Promise<string[]> {
    try {
      const response = await axios.get<string[]>(
        `${this.baseUrl}/measures/${measureId}/test-cases/series`,
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (err) {
      if (err?.response?.status === 404) {
        console.warn(
          `Cannot load series for non-existent measure with id [${measureId}]`,
          err
        );
        throw new Error(
          "Measure does not exist, unable to load test case series!"
        );
      }
      const message = "Unable to retrieve test case series, please try later.";
      throw new Error(message);
    }
  }

  async updateTestCase(testCase: TestCase, measureId: string) {
    try {
      const response = await axios.put<TestCase>(
        `${this.baseUrl}/measures/${measureId}/test-cases/${testCase.id}`,
        testCase,
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (err) {
      if (err?.response?.status === 400) {
        throw new MadieError(err.response.data.message);
      }
      if (err?.response?.status === 423) {
        throw new MadieError(err.response.data.message);
      }
      const message = `Unable to update test case`;
      throw new Error(message);
    }
  }

  async deleteTestCases(measureId: string, testCaseIds: string[]) {
    return await axios.delete(
      `${this.baseUrl}/measures/${measureId}/test-cases`,
      {
        data: [...testCaseIds],
        headers: this.getAuthHeaders(),
      }
    );
  }

  async importTestCases(
    measureId: string,
    testCasesImportRequest: TestCaseImportRequest[]
  ): Promise<AxiosResponse<ImportTestCasesResponse>> {
    return await axios.put(
      `${this.baseUrl}/measures/${measureId}/test-cases/imports`,
      testCasesImportRequest,
      {
        headers: this.getAuthHeaders(),
      }
    );
  }

  async exportTestCases(
    measureId: string,
    bundleType: string,
    testCaseIds: string[],
    signal
  ): Promise<AxiosResponse> {
    return await axios.put(
      `${this.baseUrl}/measures/${measureId}/test-cases/exports`,
      testCaseIds,
      {
        params: { bundleType: bundleType },
        headers: this.getAuthHeaders(),
        responseType: "blob",
        signal,
      }
    );
  }

  async validateTestCaseBundle(
    bundle: any,
    model: string,
    lenientPatientRefs: boolean
  ): Promise<HapiOperationOutcome> {
    try {
      const response = await axios.post<HapiOperationOutcome>(
        `${this.baseUrl}/validations/bundles`,
        bundle,
        {
          params: { model: model, lenientPatientRefs: lenientPatientRefs },
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (err) {
      const message = `Unable to validate test case bundle`;
      throw new Error(message);
    }
  }

  async scanImportFile(file: any): Promise<ScanValidationDto> {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await axios.post<ScanValidationDto>(
        `${this.baseUrl}/validations/files`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${this.getAccessToken()}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response.data;
    } catch (err) {
      throw new Error(
        "Unable to scan the import file. Please try again later."
      );
    }
  }

  /**
   * Updates the JSON of selected test cases to match the UI values.
   * Sets all "family" fields in the JSON to the group value entered in the UI,
   * and all "given" fields to the title value entered in the UI.
   */
  async updateQiCoreJsonWithGroupAndTitle(
    selectedTestCaseIds: string[],
    measureId: string
  ) {
    try {
      const response = await axios.put(
        `${this.baseUrl}/measures/${measureId}/test-cases/update-json-metadata`,
        selectedTestCaseIds,
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (err) {
      throw new Error("Unable to match JSON with UI values.");
    }
  }

  async exportQRDA(
    measureId: string,
    requestDto: QrdaRequestDTO
  ): Promise<Blob> {
    const url = `${this.baseUrl}/measures/${measureId}/test-cases/qrda`;
    const submitResponse = await axios.put<QrdaExportJobResponse>(
      url,
      requestDto,
      {
        headers: this.getAuthHeaders(),
        validateStatus: (status) => status === 202,
      }
    );

    const { jobId, status } = submitResponse.data || {};
    if (!jobId || !status) {
      throw new Error("Unable to Export QRDA");
    }

    let jobState = status;

    if (jobState === "FAILED") {
      throw new Error("Unable to Export QRDA");
    }

    const deadline = Date.now() + QRDA_EXPORT_POLL_TIMEOUT_MS;

    while (jobState === "PENDING" || jobState === "COMPLETED") {
      if (Date.now() >= deadline) {
        throw new Error("QRDA export timed out.");
      }

      await sleep(QRDA_EXPORT_POLL_INTERVAL_MS);
      const pollResponse = await axios.get<Blob>(`${url}/${jobId}`, {
        headers: this.getAuthHeaders(),
        responseType: "blob",
        validateStatus: (statusCode) => statusCode === 200,
      });

      const contentType = (
        (pollResponse.headers["content-type"] as string) || ""
      ).toLowerCase();

      if (contentType.includes("application/octet-stream")) {
        // Job finished: backend returns the QRDA zip package
        return pollResponse.data;
      }

      if (contentType.includes("application/json")) {
        // Job still running: backend returns the job status JSON
        jobState = (await parseQrdaJobState(pollResponse.data)).status;
      }

      if (jobState === "FAILED") {
        throw new Error("Unable to Export QRDA");
      }
    }

    throw new Error("Unable to Export QRDA");
  }

  async exportExcel(
    measureId: string,
    testCaseExcelExportDtos: TestCaseExcelExportDto[]
  ): Promise<Blob> {
    // Sent gzipped: uncompressed, large measures exceed the CMS WAF's 10 MB request limit.
    const response = await axios.put(
      `${this.baseUrl}/measures/${measureId}/test-cases/excel`,
      await gzipJson(testCaseExcelExportDtos),
      {
        headers: {
          ...this.getAuthHeaders(),
          "Content-Type": "application/json",
          "Content-Encoding": "gzip",
        },
        responseType: "blob",
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }
    );
    return response.data;
  }

  async shiftQdmTestCaseDates(
    measureId: string,
    testCaseIds: string[],
    shifted: number
  ): Promise<ShiftDatesResponse> {
    try {
      const response = await axios.put(
        `${this.baseUrl}/measures/${measureId}/test-cases/qdm/shift-dates`,
        testCaseIds,
        {
          headers: this.getAuthHeaders(),
          params: { shifted: shifted },
        }
      );
      if (!response || !response.data) {
        throw new Error(SHIFT_TEST_CASE_DATES_ERROR);
      }
      return response.data;
    } catch (err) {
      const message =
        err.response?.status === 409
          ? SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED
          : SHIFT_TEST_CASE_DATES_ERROR;
      throw new Error(message);
    }
  }

  async shiftQiCoreTestCaseDates(
    measureId: string,
    testCaseIds: string[],
    shifted: number
  ): Promise<ShiftDatesResponse> {
    try {
      const response = await axios.put(
        `${this.baseUrl}/measures/${measureId}/test-cases/qicore/shift-dates`,
        testCaseIds,
        {
          headers: {
            Authorization: `Bearer ${this.getAccessToken()}`,
          },
          params: { shifted: shifted },
        }
      );
      if (!response || !response.data) {
        throw new Error(SHIFT_TEST_CASE_DATES_ERROR);
      }
      return response.data;
    } catch (err) {
      const message =
        err.response?.status === 409
          ? SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED
          : SHIFT_TEST_CASE_DATES_ERROR;
      throw new Error(message);
    }
  }

  async shiftAllQdmTestCaseDates(
    measureId: string,
    shifted: number
  ): Promise<ShiftDatesResponse> {
    try {
      const response = await axios.get(
        `${this.baseUrl}/measures/${measureId}/test-cases/qdm/shift-all-dates`,
        {
          params: { shifted: shifted },
          headers: this.getAuthHeaders(),
        }
      );
      if (!response || !response.data) {
        throw new Error(SHIFT_TEST_CASE_DATES_ERROR);
      }
      return response.data;
    } catch (err) {
      const message =
        err.response?.status === 409
          ? SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED
          : SHIFT_TEST_CASE_DATES_ERROR;
      throw new Error(message);
    }
  }

  async shiftAllQiCoreTestCaseDates(
    measureId: string,
    shifted: number
  ): Promise<ShiftDatesResponse> {
    try {
      const response = await axios.put(
        `${this.baseUrl}/measures/${measureId}/test-cases/qicore/shift-all-dates`,
        {},
        {
          headers: this.getAuthHeaders(),
          params: { shifted: shifted },
        }
      );
      if (!response || !response.data) {
        throw new Error(SHIFT_TEST_CASE_DATES_ERROR);
      }
      return response.data;
    } catch (err) {
      const message =
        err.response?.status === 409
          ? SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED
          : SHIFT_TEST_CASE_DATES_ERROR;
      throw new Error(message);
    }
  }

  async copyTestCasesToMeasure(
    sourceMeasureId: string,
    targetMeasureId: string,
    testCaseIds: string[]
  ): Promise<CopyResult> {
    try {
      const response = await axios.put(
        `${this.baseUrl}/measures/${sourceMeasureId}/test-cases/copy-to?targetMeasureId=${targetMeasureId}`,
        testCaseIds,
        {
          headers: this.getAuthHeaders(),
        }
      );
      if (!response || !response.data) {
        throw new Error(`Unable to copy test cases`);
      }
      return response.data;
    } catch (err) {
      const message = `Unable to copy test cases`;
      throw new Error(message);
    }
  }

  async lockTestCase(measureId: string, testCaseId: string): Promise<any> {
    try {
      const response = await axios.post<String>(
        `${this.baseUrl}/measures/${measureId}/test-cases/${testCaseId}/lock`,
        {},
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (error) {
      throw new Error("Error locking test case");
    }
  }

  async unlockTestCase(testCaseId: string): Promise<any> {
    try {
      const response = await axios.delete<String>(
        `${this.baseUrl}/test-cases/${testCaseId}/lock`,
        {
          headers: this.getAuthHeaders(),
        }
      );
      return response.data;
    } catch (error) {
      throw new Error("Error unlocking test case");
    }
  }
}

const useTestCaseServiceApi = (): TestCaseServiceApi => {
  const serviceConfig: ServiceConfig = useServiceConfig();
  const { getAccessToken } = useOktaTokens();
  return new TestCaseServiceApi(
    serviceConfig?.measureService.baseUrl,
    getAccessToken
  );
};

export default useTestCaseServiceApi;
