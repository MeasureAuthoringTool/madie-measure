import { AxiosError, AxiosResponse } from "axios";
import axios from "../../../../api/axios-instance";
import {
  QrdaGroupExportDTO,
  TestCaseServiceApi,
  SHIFT_TEST_CASE_DATES_ERROR,
  SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED,
} from "./useTestCaseServiceApi";
import { ScanValidationDto } from "./models/ScanValidationDto";
import {
  Measure,
  MeasureScoring,
  Model,
  PopulationType,
  TestCase,
  TestCaseExcelExportDto,
} from "@madie/madie-models";
import { measureCql } from "../components/editTestCase/groupCoverage/_mocks_/QdmCovergaeMeasureCql";
import { gzipJson } from "../../../../api/gzipJson";

jest.mock("../../../../api/axios-instance");
// jsdom has no CompressionStream; gzipJson itself is tested in src/api/gzipJson.test.ts.
jest.mock("../../../../api/gzipJson");

const mockMeasure = {
  id: "1",
  measureName: "measureName",
  createdBy: "testuser",
  cqlLibraryName: "testLibrary",
  cmsId: "1234",
  measureSetId: "1234",

  scoring: MeasureScoring.PROPORTION,
  groups: [
    {
      id: "1",
      scoring: MeasureScoring.PROPORTION,
      populationBasis: "boolean",
      populations: [
        {
          id: "id-1",
          name: PopulationType.INITIAL_POPULATION,
          definition: "ipp",
        },
        {
          id: "id-2",
          name: PopulationType.DENOMINATOR,
          definition: "denom",
        },
        {
          id: "id-3",
          name: PopulationType.NUMERATOR,
          definition: "num",
        },
      ],
    },
  ],
  model: Model.QDM_5_6,
  acls: [{ userId: "othertestuseratexample.com", roles: ["SHARED_WITH"] }],
  cql: measureCql,
} as unknown as Measure;

describe("TestCaseServiceApi Tests", () => {
  let testCaseService: TestCaseServiceApi;
  const baseUrl = "test.url";
  const measureId = "measure-123";
  const testCaseIds = ["tc1", "tc2", "tc3"];

  beforeEach(() => {
    const getAccessToken = jest.fn();
    testCaseService = new TestCaseServiceApi("test.url", getAccessToken);
  });

  it("should handle positive file validation", async () => {
    const responseDto: ScanValidationDto = {
      fileName: "fakefile.json",
      valid: true,
      error: null,
    };

    axios.post = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const response = await testCaseService.scanImportFile({});
    expect(response).toBeTruthy();
    expect(response.fileName).toEqual("fakefile.json");
    expect(response.valid).toBe(true);
    expect(response.error).toBeFalsy();
  });

  it("should handle negative file validation", async () => {
    const responseDto: ScanValidationDto = {
      fileName: "fakefile.json",
      valid: false,
      error: {
        codes: ["V100"],
        defaultMessage: "File validation failed with error code V100.",
        objectName: "fakefile.json",
      },
    };

    axios.post = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const response = await testCaseService.scanImportFile({});
    expect(response).toBeTruthy();
    expect(response.fileName).toEqual("fakefile.json");
    expect(response.valid).toBe(false);
    expect(response.error).toBeTruthy();
    expect(response.error.codes).toEqual(["V100"]);
    expect(response.error.defaultMessage).toEqual(
      "File validation failed with error code V100."
    );
  });

  it("should handle error calling file validation", async () => {
    const axiosError: AxiosError = {
      response: {
        status: 500,
        data: {},
      } as AxiosResponse,
      toJSON: jest.fn(),
    } as unknown as AxiosError;

    axios.post = jest.fn().mockRejectedValueOnce(axiosError);
    await expect(async () => {
      await testCaseService.scanImportFile({});
    }).rejects.toThrow(
      "Unable to scan the import file. Please try again later."
    );
  });

  it("test exportQRDA success", async () => {
    jest.useFakeTimers();
    const zippedQRDAData = new Blob(["zip-content"], {
      type: "application/octet-stream",
    });
    const pendingStatusBlob = {
      text: jest.fn().mockResolvedValue(JSON.stringify({ status: "PENDING" })),
    };
    axios.put = jest.fn().mockResolvedValueOnce({
      status: 202,
      data: { jobId: "job-123", status: "PENDING" },
    });
    axios.get = jest
      .fn()
      .mockResolvedValueOnce({
        status: 200,
        headers: { "content-type": "application/json" },
        data: pendingStatusBlob,
      })
      .mockResolvedValueOnce({
        status: 200,
        headers: { "content-type": "application/octet-stream" },
        data: zippedQRDAData,
      });

    const groupDTOs: QrdaGroupExportDTO[] = [
      {
        groupId: "1",
      } as QrdaGroupExportDTO,
    ];
    const exportPromise = testCaseService.exportQRDA("testMeasureId", {
      measure: mockMeasure,
      groupDTOs: groupDTOs,
    });

    await jest.advanceTimersByTimeAsync(10000);
    const qrdaData = await exportPromise;

    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(qrdaData).toEqual(zippedQRDAData);

    jest.useRealTimers();
  });

  it("test exportQRDA failure when poll reports failed", async () => {
    jest.useFakeTimers();
    const failedStatusBlob = {
      text: jest.fn().mockResolvedValue(JSON.stringify({ status: "FAILED" })),
    };

    axios.put = jest.fn().mockResolvedValueOnce({
      status: 202,
      data: { jobId: "job-123", status: "PENDING" },
    });
    axios.get = jest.fn().mockResolvedValueOnce({
      status: 200,
      headers: { "content-type": "application/json" },
      data: failedStatusBlob,
    });

    const groupDTOs: QrdaGroupExportDTO[] = [
      {
        groupId: "1",
      } as QrdaGroupExportDTO,
    ];

    const exportPromise = testCaseService.exportQRDA("testMeasureId", {
      measure: mockMeasure,
      groupDTOs: groupDTOs,
    });

    const exportExpectation = expect(exportPromise).rejects.toThrow(
      "Unable to Export QRDA"
    );
    await jest.advanceTimersByTimeAsync(5000);
    await exportExpectation;
    expect(axios.get).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
  });

  it("test exportQRDA failure when job stays PENDING past the poll deadline", async () => {
    jest.useFakeTimers();
    const pendingStatusBlob = {
      text: jest.fn().mockResolvedValue(JSON.stringify({ status: "PENDING" })),
    };

    axios.put = jest.fn().mockResolvedValueOnce({
      status: 202,
      data: { jobId: "job-123", status: "PENDING" },
    });
    axios.get = jest.fn().mockResolvedValue({
      status: 200,
      headers: { "content-type": "application/json" },
      data: pendingStatusBlob,
    });

    const groupDTOs: QrdaGroupExportDTO[] = [
      {
        groupId: "1",
      } as QrdaGroupExportDTO,
    ];

    const exportPromise = testCaseService.exportQRDA("testMeasureId", {
      measure: mockMeasure,
      groupDTOs,
    });

    const exportExpectation = expect(exportPromise).rejects.toThrow(
      "QRDA export timed out."
    );
    // Advance well past the overall polling deadline while the job keeps reporting PENDING.
    await jest.advanceTimersByTimeAsync(6 * 60 * 1000);
    await exportExpectation;

    jest.useRealTimers();
  });

  it("test exportQRDA failure when submit response is invalid", async () => {
    axios.put = jest.fn().mockResolvedValueOnce({
      status: 202,
      data: { status: "PENDING" },
    });

    const groupDTOs: QrdaGroupExportDTO[] = [
      {
        groupId: "1",
      } as QrdaGroupExportDTO,
    ];

    await expect(
      testCaseService.exportQRDA("testMeasureId", {
        measure: mockMeasure,
        groupDTOs: groupDTOs,
      })
    ).rejects.toThrow("Unable to Export QRDA");
  });

  it("test exportQRDA submit uses validateStatus for 202 only", async () => {
    axios.put = jest.fn().mockResolvedValueOnce({
      status: 202,
      data: { jobId: "job-123", status: "FAILED" },
    });

    const groupDTOs: QrdaGroupExportDTO[] = [
      {
        groupId: "1",
      } as QrdaGroupExportDTO,
    ];

    await expect(
      testCaseService.exportQRDA("testMeasureId", {
        measure: mockMeasure,
        groupDTOs,
      })
    ).rejects.toThrow("Unable to Export QRDA");

    const submitConfig = (axios.put as jest.Mock).mock.calls[0][2];
    expect(typeof submitConfig.validateStatus).toBe("function");
    expect(submitConfig.validateStatus(202)).toBe(true);
    expect(submitConfig.validateStatus(200)).toBe(false);
    expect(submitConfig.validateStatus(500)).toBe(false);
  });

  it("test exportQRDA poll uses validateStatus for 200 only", async () => {
    jest.useFakeTimers();
    const zippedQRDAData = new Blob(["zip-content"], {
      type: "application/octet-stream",
    });

    axios.put = jest.fn().mockResolvedValueOnce({
      status: 202,
      data: { jobId: "job-123", status: "PENDING" },
    });
    axios.get = jest.fn().mockResolvedValueOnce({
      status: 200,
      headers: { "content-type": "application/octet-stream" },
      data: zippedQRDAData,
    });

    const groupDTOs: QrdaGroupExportDTO[] = [
      {
        groupId: "1",
      } as QrdaGroupExportDTO,
    ];

    const exportPromise = testCaseService.exportQRDA("testMeasureId", {
      measure: mockMeasure,
      groupDTOs,
    });

    await jest.advanceTimersByTimeAsync(5000);
    await exportPromise;

    const pollConfig = (axios.get as jest.Mock).mock.calls[0][1];
    expect(typeof pollConfig.validateStatus).toBe("function");
    expect(pollConfig.validateStatus(200)).toBe(true);
    expect(pollConfig.validateStatus(202)).toBe(false);
    expect(pollConfig.validateStatus(500)).toBe(false);

    jest.useRealTimers();
  });

  it("test exportExcel success sends the DTOs gzipped", async () => {
    const excelBlob = new Blob(["excel-data"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const successResponse = { status: 200, data: excelBlob };
    axios.put = jest.fn().mockResolvedValueOnce(successResponse);
    const gzippedBody = new Blob(["gzipped"]);
    (gzipJson as jest.Mock).mockResolvedValueOnce(gzippedBody);

    const testCaseExcelExportDtos: TestCaseExcelExportDto[] = [
      {
        groupId: "group-1",
        groupNumber: "1",
        testCaseExecutionResults: [],
      },
    ];

    const result = await testCaseService.exportExcel(
      "testMeasureId",
      testCaseExcelExportDtos
    );

    expect(gzipJson).toHaveBeenCalledWith(testCaseExcelExportDtos);
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(axios.put).toHaveBeenCalledWith(
      "test.url/measures/testMeasureId/test-cases/excel",
      gzippedBody,
      expect.objectContaining({
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "Content-Encoding": "gzip",
        }),
        responseType: "blob",
      })
    );
    expect(result).toEqual(excelBlob);
  });

  it("test exportExcel failure", async () => {
    const errorResponse = { status: 500 };
    axios.put = jest.fn().mockRejectedValueOnce(errorResponse);

    const testCaseExcelExportDtos: TestCaseExcelExportDto[] = [
      {
        groupId: "group-1",
        groupNumber: "1",
        testCaseExecutionResults: [],
      },
    ];

    await expect(
      testCaseService.exportExcel("testMeasureId", testCaseExcelExportDtos)
    ).rejects.toEqual(errorResponse);

    expect(axios.put).toHaveBeenCalledTimes(1);
  });

  it("test createTestCase success", async () => {
    const responseDto: TestCase = {
      id: "1234",
      title: "TestCase1",
      validResource: false,
    } as TestCase;
    axios.post = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const testCase: TestCase = {
      title: "TestCase1",
    } as TestCase;

    const response = await testCaseService.createTestCase(
      testCase,
      "testMeasureId"
    );
    expect(response).toBeTruthy();
    expect(response).toEqual(responseDto);
    expect(axios.post).toHaveBeenCalledWith(
      "test.url/measures/testMeasureId/test-cases",
      testCase,
      expect.objectContaining({ params: undefined })
    );
  });

  it("test createTestCase clone includes source test case ID", async () => {
    axios.post = jest.fn().mockResolvedValueOnce({ data: { id: "clone-id" } });
    const testCase = { title: "Cloned test" } as TestCase;

    await testCaseService.createTestCase(
      testCase,
      "testMeasureId",
      "source-id"
    );

    expect(axios.post).toHaveBeenCalledWith(
      "test.url/measures/testMeasureId/test-cases",
      testCase,
      expect.objectContaining({ params: { sourceTestCaseId: "source-id" } })
    );
  });

  it("test createTestCase failure", async () => {
    const resp = {
      response: {
        status: 400,
      },
    };

    axios.post = jest.fn().mockRejectedValueOnce({ err: resp });

    const testCase: TestCase = {
      title: "TestCase1",
    } as TestCase;

    try {
      await testCaseService.createTestCase(testCase, "testMeasureId");
      expect(axios.get).toHaveBeenCalledTimes(1);
    } catch (err) {
      expect(err).not.toBeNull();
    }
  });

  it("should shiftQdmTestCaseDates successfully", async () => {
    const responseDto = {
      failed: [],
      shifted: ["1234"],
    };

    axios.put = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const testCase: TestCase = {
      id: "1234",
      json: "date1",
    } as TestCase;

    const result = await testCaseService.shiftQdmTestCaseDates(
      "testMeasureId",
      [testCase.id],
      1
    );
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(result.shifted).toContain("1234");
    expect(result.failed).toEqual([]);
  });

  it("should handle shiftQdmTestCaseDates failure with bad response", async () => {
    const responseDto = {
      status: 400,
      error: "Bad Request",
      message: "Error",
    };

    axios.put = jest.fn().mockResolvedValueOnce({ error: responseDto });

    const testCase: TestCase = {
      id: "1234",
      json: "date1",
    } as TestCase;

    try {
      const result = await testCaseService.shiftQdmTestCaseDates(
        "testMeasureId",
        [testCase.id],
        1
      );
      expect(axios.put).toHaveBeenCalledTimes(1);
      expect(result).not.toEqual(testCase);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftQdmTestCaseDates failure with no response", async () => {
    axios.put = jest.fn().mockResolvedValueOnce(null);

    const testCase: TestCase = {
      id: "1234",
      json: "date1",
    } as TestCase;

    try {
      const result = await testCaseService.shiftQdmTestCaseDates(
        "testMeasureId",
        [testCase.id],
        1
      );
      expect(axios.put).toHaveBeenCalledTimes(1);
      expect(result).not.toEqual(testCase);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftQdmTestCaseDates failure with lock exception 409", async () => {
    const responseDto = {
      response: {
        status: 409,
        error: "LockNotAcquired",
        message: "Error",
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(responseDto);

    const testCase: TestCase = {
      id: "1234",
      json: "date1",
    } as TestCase;

    try {
      const result = await testCaseService.shiftQdmTestCaseDates(
        "testMeasureId",
        [testCase.id],
        1
      );
      expect(axios.put).toHaveBeenCalledTimes(1);
      expect(result).not.toEqual(testCase);
    } catch (err) {
      expect(err).toEqual(
        new Error(SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED)
      );
    }
  });

  it("should handle shiftQiCoreTestCaseDates success", async () => {
    const responseDto = {
      failed: [],
      shifted: ["1234"],
    };
    axios.put = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const result = await testCaseService.shiftQiCoreTestCaseDates(
      "testMeasureId",
      ["testCaseId1"],
      1
    );
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(result.shifted).toContain("1234");
    expect(result.failed).toEqual([]);
  });

  it("should handle shiftQiCoreTestCaseDates failure with no response", async () => {
    axios.put = jest.fn().mockResolvedValueOnce(null);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftQiCoreTestCaseDates(
        "testMeasureId",
        ["testCaseId1"],
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftQiCoreTestCaseDates failure with bad response", async () => {
    const responseDto = {
      response: {
        status: 400,
        error: "Bad Request",
        message: "Error",
      },
    };
    axios.put = jest.fn().mockResolvedValueOnce(responseDto);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftQiCoreTestCaseDates(
        "testMeasureId",
        ["testCaseId1"],
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftQiCoreTestCaseDates failure with lock exception 409", async () => {
    const responseDto = {
      response: {
        status: 409,
        error: "LockNotAcquired",
        message: "Error",
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(responseDto);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftQiCoreTestCaseDates(
        "testMeasureId",
        ["testCaseId1"],
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(
        new Error(SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED)
      );
    }
  });

  it("should handle shiftAllQdmTestCaseDates successfully", async () => {
    const responseDto = {
      failed: [],
      shifted: ["1234"],
    };

    axios.get = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const result = await testCaseService.shiftAllQdmTestCaseDates(
      "testMeasureId",
      1
    );
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(result.shifted).toContain("1234");
    expect(result.failed).toEqual([]);
  });

  it("should handle shiftAllQdmTestCaseDates failure with no response", async () => {
    axios.put = jest.fn().mockResolvedValueOnce(null);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftAllQdmTestCaseDates(
        "testMeasureId",
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftAllQdmTestCaseDates failure other than 409", async () => {
    const responseDto = {
      response: {
        status: 404,
        error: "Other error",
        message: "Error",
      },
    };
    axios.put = jest.fn().mockResolvedValueOnce(responseDto);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftAllQdmTestCaseDates(
        "testMeasureId",
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftAllQdmTestCaseDates failure with 409", async () => {
    const responseDto = {
      response: {
        status: 409,
        error: "LockNotAcquired",
        message: "Error",
      },
    };

    axios.get = jest.fn().mockRejectedValueOnce(responseDto);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftAllQdmTestCaseDates(
        "testMeasureId",
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(
        new Error(SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED)
      );
    }
  });

  it("should handle shiftAllQiCoreTestCaseDates successfully", async () => {
    const responseDto = {
      failed: [],
      shifted: ["1234"],
    };

    axios.put = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const result = await testCaseService.shiftAllQiCoreTestCaseDates(
      "testMeasureId",
      1
    );
    expect(axios.put).toHaveBeenCalledTimes(1);
    expect(result.shifted).toContain("1234");
    expect(result.failed).toEqual([]);
  });

  it("should handle shiftAllQiCoreTestCaseDates failure with no response", async () => {
    axios.put = jest
      .fn()
      .mockResolvedValueOnce({ error: "something went wrong" });

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftAllQiCoreTestCaseDates(
        "testMeasureId",
        1
      );
      expect(axios.put).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftAllQiCoreTestCaseDates failure with bad response", async () => {
    const responseDto = {
      response: {
        status: 400,
        error: "Bad Request",
        message: "Error",
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(responseDto);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftAllQiCoreTestCaseDates(
        "testMeasureId",
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(new Error(SHIFT_TEST_CASE_DATES_ERROR));
    }
  });

  it("should handle shiftAllQiCoreTestCaseDates failure with 409", async () => {
    const responseDto = {
      response: {
        status: 409,
        error: "LockNotAcquired",
        message: "Error",
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(responseDto);

    const testCases: TestCase[] = [
      {
        id: "1234",
        json: "date1",
      },
    ] as TestCase[];

    try {
      const result = await testCaseService.shiftAllQiCoreTestCaseDates(
        "testMeasureId",
        1
      );
      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(result[0]).not.toEqual(testCases[0]);
    } catch (err) {
      expect(err).toEqual(
        new Error(SHIFT_TEST_CASE_DATES_ERROR_TEST_CASE_LOCKED)
      );
    }
  });

  it("should lockTestCase successfully", async () => {
    const response = {
      locked: false,
      lockedBy: "test.user",
      lockedId: "testCaseId",
    };
    axios.post = jest.fn().mockResolvedValueOnce({ data: response });

    const result = await testCaseService.lockTestCase(
      "testMeasureId",
      "testCaseId"
    );
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(result).toBe(response);
  });

  it("should handle lockTestCase failure", async () => {
    const response = {
      status: 400,
      error: "Bad Request",
      message: "Error",
    };

    axios.post = jest.fn().mockRejectedValueOnce({ error: response });

    try {
      const result = await testCaseService.lockTestCase(
        "testMeasureId",
        "testCaseId"
      );
      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(result).not.toBe(response);
    } catch (err) {
      expect(err).not.toBeNull();
    }
  });

  it("should unlockTestCase successfully", async () => {
    const response = {
      locked: false,
    };
    axios.delete = jest.fn().mockResolvedValueOnce({ data: response });

    const result = await testCaseService.unlockTestCase("testCaseId");
    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(result).toBe(response);
  });

  it("should handle lockTestCase failure", async () => {
    const response = {
      status: 400,
      error: "Bad Request",
      message: "Error",
    };

    axios.delete = jest.fn().mockRejectedValueOnce({ error: response });

    try {
      const result = await testCaseService.unlockTestCase("testCaseId");
      expect(axios.delete).toHaveBeenCalledTimes(1);
      expect(result).not.toBe(response);
    } catch (err) {
      expect(err).not.toBeNull();
    }
  });

  it("should updateTestCase successfully", async () => {
    const responseDto: TestCase = {
      id: "1234",
      title: "TestCase1",
      validResource: false,
    } as TestCase;

    axios.put = jest.fn().mockResolvedValueOnce({ data: responseDto });

    const testCase: TestCase = {
      title: "TestCase1",
    } as TestCase;

    const response = await testCaseService.updateTestCase(testCase, "M123");
    expect(response).toBeTruthy();
    expect(response).toEqual(responseDto);
  });

  it("should handle updateTestCase failure 423", async () => {
    const resp = {
      response: {
        status: 423,
        data: {
          message:
            "Unable to update Test Case. Test Case is locked by: another.user.",
        },
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(resp);

    const testCase: TestCase = {
      title: "TestCase1",
    } as TestCase;

    await expect(async () => {
      await testCaseService.updateTestCase(testCase, "M123");
    }).rejects.toThrow(
      "Unable to update Test Case. Test Case is locked by: another.user."
    );
  });

  it("should handle updateTestCase failure 400", async () => {
    const resp = {
      response: {
        status: 400,
        data: {
          message: "Error updating Test Case.",
        },
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(resp);

    const testCase: TestCase = {
      title: "TestCase1",
    } as TestCase;

    await expect(async () => {
      await testCaseService.updateTestCase(testCase, "M123");
    }).rejects.toThrow("Error updating Test Case.");
  });

  it("should handle other updateTestCase failure", async () => {
    const resp = {
      response: {
        status: 500,
        data: {
          message: "Error 500 in updating Test Case.",
        },
      },
    };

    axios.put = jest.fn().mockRejectedValueOnce(resp);

    const testCase: TestCase = {
      title: "TestCase1",
    } as TestCase;

    await expect(async () => {
      await testCaseService.updateTestCase(testCase, "M123");
    }).rejects.toThrow("Unable to update test case");
  });

  it("should return updated and failed arrays on success", async () => {
    const responseData = {
      failed: ["tc2"],
      updated: ["tc1", "tc3"],
    };
    axios.put = jest.fn().mockResolvedValueOnce({ data: responseData });

    const result = await testCaseService.updateQiCoreJsonWithGroupAndTitle(
      testCaseIds,
      measureId
    );

    expect(result).toEqual(responseData);
  });

  it("should return all updated when no failures", async () => {
    const responseData = {
      failed: [],
      updated: ["tc1", "tc2", "tc3"],
    };
    axios.put = jest.fn().mockResolvedValueOnce({ data: responseData });

    const result = await testCaseService.updateQiCoreJsonWithGroupAndTitle(
      testCaseIds,
      measureId
    );

    expect(result).toEqual(responseData);
  });

  it("should return all failed when no updates", async () => {
    const responseData = {
      failed: ["tc1", "tc2", "tc3"],
      updated: [],
    };
    axios.put = jest.fn().mockResolvedValueOnce({ data: responseData });

    const result = await testCaseService.updateQiCoreJsonWithGroupAndTitle(
      testCaseIds,
      measureId
    );

    expect(result).toEqual(responseData);
  });

  it("should throw error when axios.put rejects", async () => {
    axios.put = jest.fn().mockRejectedValueOnce(new Error("Network error"));

    await expect(
      testCaseService.updateQiCoreJsonWithGroupAndTitle(testCaseIds, measureId)
    ).rejects.toThrow("Unable to match JSON with UI values.");
  });
});
