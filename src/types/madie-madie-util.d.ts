declare module "@madie/madie-util" {
  export const MadieAlert: React.ComponentType<any>;
  export const MinimizedAlertsProvider: React.ComponentType<{
    children: React.ReactNode;
  }>;
  export const MinimizedAlertsControl: React.ComponentType;
  export function padCmsId(cmsId: number | string | null | undefined): string;
  export function formatCmsId(
    cmsId: number | string | null | undefined,
    model: string | null | undefined
  ): string;

  import { LifeCycleFn } from "single-spa";
  import {
    Measure,
    Acl,
    TestCase,
    MeasureSearchCriteria,
    TestCaseConfiguration,
    EndorsementOrganization,
    MeasureHistoryActions,
    OwnershipType,
    ReviewStatus,
    MeasureSet,
    MeasureListDTO,
    MeasureSearchResult,
    CqlDiffResultDTO,
    LockInfo,
    HtmlDiffResponse,
    SharedUser,
    MeasureCounts,
    Comment,
    ManifestExpansion,
    Organization,
    DraftValueSetOverride,
  } from "@madie/madie-models";
  import { AxiosResponse } from "axios";
  import { Bundle, ValueSet as FhirValueSet } from "fhir/r4";
  import { CqmMeasure, ValueSet as QdmValueSet } from "cqm-models";

  export type OktaConfig = {
    baseUrl: string;
    issuer: string;
    clientId: string;
    redirectUri: string;
    scopes: string[];
    useClassicEngine: boolean;
  };

  export interface FeatureFlags {
    enableQdmRepeatTransfer: boolean;
    qdmHideJson: boolean;
    QICoreCompositeMeasure: boolean;
    DisplayOwner: boolean;
    MakeJSONMatchUI: boolean;
    MeasureReviewStatus?: boolean;
    MeasureChangeVersion?: boolean;
    Commenting?: boolean;
  }

  export interface ModelCapabilityStatement {
    model: string;
    modelShortName: string;
    family: string;
    version: string;
    baseFhirVersion?: string;
    primaryPatientProfile?: string;
    profileDocumentationBaseUrl?: string;
    supportsBuilder: boolean;
    supportsDraftCreation: boolean;
    validationMode: string;
    npmPackageId?: string;
    modelInfoPackageId?: string;
    active: boolean;
  }

  export interface UserRoles {
    roles: string[];
    isAdmin: boolean;
    isReviewer: boolean;
  }

  export interface ServiceConfig {
    measureService: {
      baseUrl: string;
    };
    elmTranslationService: {
      baseUrl: string;
    };
    terminologyService: {
      baseUrl: string;
    };
    features?: {
      export?: boolean;
      qdmToFhirConversion?: boolean;
      qdmHideJson?: boolean;
      enableQdmRepeatTransfer?: boolean;
      EnhancedTextFormatting?: boolean;
      QICoreCompositeMeasure?: boolean;
    };
  }

  export interface RouteHandlerState {
    canTravel: boolean;
    pendingRoute: string;
  }

  export enum ValueSetExpansionErrorCodes {
    TOO_COSTLY = "TOO_COSTLY",
    BUSINESS_RULE = "BUSINESS_RULE",
    NOT_SUPPORTED = "NOT_SUPPORTED",
    CODE_INVALID = "CODE_INVALID",
    NOT_FOUND = "NOT_FOUND",
  }

  export interface ValueSetExpansionResult {
    url: string;
    version: string;
    valueSetExpansion: string;
    errorCode: ValueSetExpansionErrorCodes;
  }

  export function shouldShowReviewCommentLink(args: {
    commentingEnabled?: boolean;
    currentUser?: string | null;
    canEdit?: boolean;
    reviewStatus?: string | null;
    hasReviewerRole?: boolean;
    assignedReviewers?: string[] | null;
    hasComments?: boolean;
  }): boolean;

  export const measureStore: {
    subscribe: (
      setMeasureState: React.Dispatch<React.SetStateAction<Measure>>
    ) => import("rxjs").Subscription;
    updateMeasure: (measure: Measure | null) => void;
    updateTestCases: (testCases: TestCase[] | null) => void;
    initialState: null;
    state: Measure;
  };

  export const routeHandlerStore: {
    subscribe: (
      setRouteHandlerState: React.Dispatch<React.SetStateAction<object>>
    ) => import("rxjs").Subscription;
    updateRouteHandlerState: (routeHandlerState: RouteHandlerState) => void;
    initialState: RouteHandlerState;
    state: RouteHandlerState;
  };

  export function useFeatureFlags(): FeatureFlags;

  export function ChangeVersionAction(props: {
    measures: Measure[];
    onClick: () => void;
    canEdit?: boolean;
  }): JSX.Element;

  export function ChangeVersionDialog(props: {
    measures: Measure[];
    open: boolean;
    onClose: () => void;
    onSubmit?: (payload: {
      measure: MeasureListDTO;
      inCorrectVersion: string;
      correctVersion?: string;
      draftVersion: string;
      intendedFinalVersion?: string;
    }) => Promise<void>;
    isSubmitting?: boolean;
  }): JSX.Element | null;

  export function useUserRoles(): UserRoles;

  export const featureFlagsStore: {
    subscribe: (
      setFeatureFlags: React.Dispatch<React.SetStateAction<FeatureFlags>>
    ) => import("rxjs").Subscription;
    updateFeatureFlags: (featureFlags: FeatureFlags | null) => void;
    initialState: FeatureFlags;
    state: FeatureFlags;
  };

  export const userRolesStore: {
    subscribe: (
      setUserRoles: React.Dispatch<React.SetStateAction<UserRoles>>
    ) => import("rxjs").Subscription;
    updateUserRoles: (roles: string[] | null) => void;
    initialState: UserRoles;
    state: UserRoles;
  };

  export function useServiceConfig(): ServiceConfig;
  export function getServiceConfig(): Promise<ServiceConfig>;
  export function getOktaConfig(): Promise<OktaConfig>;

  export function useKeyPress(targetKey: any): boolean;
  export const useOktaTokens: (storageKey?: string) => {
    getAccessToken: () => any;
    getAccessTokenObj: () => any;
    getUserName: () => any;
    getIdToken: () => any;
    getIdTokenObj: () => any;
  };
  export function useOnClickOutside(ref: any, handler: any): void;
  export function wafIntercept(): void;

  export type ValueSetSearchParams = {
    oid: string;
    url?: string;
    release?: string;
    version?: string;
    includeDraft?: boolean;
  };

  export type FhirValueSetSearchParams = {
    url: string;
    includeDraft?: boolean;
  };

  export type ValueSetExpansionParams = {
    oid?: string;
    url?: string;
    includeDraft?: boolean;
  };

  export class TerminologyServiceApi {
    constructor(baseUrl: string, getAccessToken: () => string);
    checkLogin(): Promise<Boolean>;
    loginUMLS(apiKey: string): Promise<string>;
    getExpansion(
      valueSetParams: FhirValueSetSearchParams[],
      manifestExpansion?: ManifestExpansion,
      draftValueSetOverrides?: DraftValueSetOverride[]
    ): Promise<FhirValueSet[]>;
    getValueSetExpansion(
      valueSetParams: ValueSetExpansionParams,
      manifestExpansion?: ManifestExpansion
    ): Promise<FhirValueSet>;
    getValueSetsExpansionForBundle(
      measureBundle: Bundle,
      manifestExpansion?: ManifestExpansion,
      draftValueSetOverrides?: DraftValueSetOverride[]
    ): Promise<FhirValueSet[]>;
    getValueSetsExpansionForUrls(urls: string[]): Promise<FhirValueSet[]>;
    getQdmValueSetsExpansion(
      cqmMeasure: CqmMeasure,
      manifestExpansion: ManifestExpansion,
      signal: AbortSignal,
      draftValueSetOverrides?: DraftValueSetOverride[]
    ): Promise<QdmValueSet[]>;
    getValueSetsOIDsFromCqmMeasure(
      cqmMeasure: CqmMeasure
    ): ValueSetSearchParams[];
    getValueSetUrlsFromBundle(
      measureBundle: Bundle
    ): FhirValueSetSearchParams[];
    getFhirValueSetsForDRCs(measureBundle: Bundle): FhirValueSet[];
    getOidFromString(oidString: string): string;
    getValueSetsForDRCs(cqmMeasure: CqmMeasure): FhirValueSet[];
    getDrcOid(cqmMeasure: CqmMeasure, code: string): string;
    getManifestList(): Promise<AxiosResponse<ManifestExpansion[]>>;
    getValueSetExpansionByUrlAndVersion(
      url: string,
      version?: string
    ): Promise<ValueSetExpansionResult>;
  }

  export function useTerminologyServiceApi(): TerminologyServiceApi;

  export interface RelevantElement {
    type: string;
    profile: string;
  }

  export class FhirElmTranslationServiceApi {
    constructor(baseUrl: string, getAccessToken: () => string);
    translateCqlToElm(cql: string, checkContext: boolean): Promise<any>;
    fetchTranslatorVersion(draft: boolean): Promise<string>;
    fetchRelevantDataElements(
      measure: Measure,
      signal?: AbortSignal
    ): Promise<Array<RelevantElement>>;
  }

  export function useFhirElmTranslationServiceApi(): FhirElmTranslationServiceApi;

  export class QdmElmTranslationServiceApi {
    constructor(baseUrl: string, getAccessToken: () => string);
    translateCqlToElm(cql: string): Promise<any>;
    fetchTranslatorVersion(draft: boolean): Promise<string>;
  }

  export function useQdmElmTranslationServiceApi(): QdmElmTranslationServiceApi;

  export class OrganizationApi {
    constructor(baseUrl: string, getAccessToken: () => string);
    getAllOrganizations(): Promise<Organization[]>;
  }

  export function useOrganizationApi(): OrganizationApi;

  export class MeasureServiceApi {
    constructor(baseUrl: string, getAccessToken: () => string);
    fetchModelCapabilityStatement(
      model: string
    ): Promise<ModelCapabilityStatement>;
    fetchMeasure(id: string): Promise<Measure>;
    getDraftValueSetOverrides(
      measureId: string
    ): Promise<DraftValueSetOverride[]>;
    updateDraftValueSetOverrides(
      measureId: string,
      draftValueSetOverrides: DraftValueSetOverride[]
    ): Promise<DraftValueSetOverride[]>;
    fetchMeasureBundle(measure: Measure, bundleType?: string): Promise<Bundle>;
    getMeasuresByMeasureSetId(
      measureSetId: string,
      sortByLatestVersion?: boolean,
      searchCriteria?: MeasureSearchCriteria
    ): Promise<MeasureListDTO[] | undefined>;
    fetchMeasuresByIds(measureIds: string[]): Promise<MeasureListDTO[]>;
    changeMeasureVersion(
      id: string,
      inCorrectVersion: string,
      draftVersion: string
    ): Promise<Measure>;
    searchMeasuresByCriteria(
      ownershipTypes: OwnershipType[],
      limit: string | number,
      page: number,
      sort: string,
      direction: string,
      searchCriteria: MeasureSearchCriteria,
      abortController: AbortController
    ): Promise<MeasureSearchResult>;
    searchMeasuresInReview(
      ownershipTypes: OwnershipType[],
      limit: string | number,
      page: number,
      sort: string,
      direction: string,
      searchCriteria?: MeasureSearchCriteria,
      abortController?: AbortController
    ): Promise<MeasureSearchResult>;

    createVersion(
      id: string,
      versionType: string
    ): Promise<AxiosResponse<Measure>>;
    checkValidVersion(
      id: string,
      versionType: string
    ): Promise<AxiosResponse<void>>;
    checkNextVersionNumber(
      id: string,
      versionType: string
    ): Promise<string | undefined>;
    draftMeasure(
      measureId: string,
      model: string,
      measureName: string
    ): Promise<AxiosResponse<Measure>>;
    cloneMeasure(id: string): Promise<Measure>;
    associateCmsId(
      qiCoreMeasureId: string,
      qdmMeasureId: string,
      copyMetaData: boolean
    ): Promise<MeasureSet>;
    deleteMeasure(id: string): Promise<AxiosResponse<Measure>>;
    unlockMeasures(): Promise<string[]>;
    unlockMeasure(measureId: string): Promise<LockInfo>;
    updateMeasureLock(measureId: string): Promise<LockInfo>;
    fetchHumanReadable(id: string): Promise<string>;
    fetchMeasureDraftStatuses(
      measureSetIds: string[]
    ): Promise<Record<string, boolean>>;
    getCqlDiff(oldMeasureId, newMeasureId): Promise<CqlDiffResultDTO>;
    getRecentMeasuresByMeasureSetId(
      measureSetIds: string[]
    ): Promise<Measure[] | undefined>;
    getSharedMeasures(
      measureIds: string[]
    ): Promise<Record<string, SharedUser[]>>;
    shareMeasures(
      measureUserIdMap: Map<string, string[]>
    ): Promise<Record<string, Acl[]>>;
    unshareMeasures(
      measureUserIdMap: Map<string, string[]>
    ): Promise<Record<string, Acl[]>>;
    getSharedAccessReportForMeasures(ids: Array<string>): Promise<Blob>;
    transferMeasures(
      measureIds: Array<string>,
      harpId: string,
      retainShareAccess: boolean
    ): Promise<AxiosResponse<string[]>>;
    updateMeasure(measure: Measure): Promise<AxiosResponse<Measure>>;
    getMeasureHistoryLogs(measureId: string): Promise<MeasureHistoryActions[]>;
    getMeasureCounts(): Promise<MeasureCounts>;
    getAllEndorsers(): Promise<EndorsementOrganization[]>;
    createCmsId(measureSetId: string): Promise<MeasureSet>;
    getReturnTypesForAllCqlFunctions(elmJson: string): {
      [key: string]: string;
    };
    getReturnTypesForAllCqlDefinitions(elmJson: string): {
      [key: string]: string;
    };
    getAllPopulationBasisOptions(): Promise<string[]>;
    updateMeasureTestCaseConfiguration(
      testCaseConfig: TestCaseConfiguration,
      measureId: String
    ): Promise<AxiosResponse<Measure>>;
    getAllOrganizations(): Promise<Organization[]>;
    updateGroup(group: Group, measureId: string): Promise<Group>;
    createGroup(group: Group, measureId: string): Promise<Group>;
    deleteMeasureGroup(groupId: string, measureId: string): Promise<Measure>;
    checkTestCasesLocked(measureId: string): Promise<boolean>;
    getCqmMeasure(
      measureId: String,
      abortController: AbortController
    ): Promise<Response>;
    getHumanReadableDiff(oldMeasureId, newMeasureId): Promise<HtmlDiffResponse>;
  }

  export class MeasureReviewServiceApi {
    constructor(baseUrl: string, getAccessToken: () => string);
    createMeasureReview(
      measureId: string,
      review: MeasureReview
    ): Promise<MeasureReview>;
    updateMeasureReview(
      measureId: string,
      review: MeasureReview
    ): Promise<MeasureReview>;
    getMeasureReview(measureId: string): Promise<MeasureReview | null>;
    getMeasureReviewsByMeasureSetId(
      measureSetId: string
    ): Promise<MeasureReview[]>;
  }

  export function useMeasureServiceApi(): MeasureServiceApi;
  export function useMeasureReviewServiceApi(): MeasureReviewServiceApi;
  export function useUserServiceApi(): UserServiceApi;
  export function useDocumentTitle(
    title: string,
    prevailOnMount?: boolean
  ): void;

  export function checkUserCanEdit(
    createdBy: string,
    acls: Array<Acl>,
    draft?: boolean
  ): boolean;

  export function checkUserCanDelete(
    createdBy: string,
    draft?: boolean
  ): boolean;

  export function wafIntercept(): void;

  export function useOwnerName(harpId: string): string;

  export function getOidFromString(
    oidString: string,
    dataModel: string
  ): string;

  export const bootstrap: LifeCycleFn<void>;
  export const mount: LifeCycleFn<void>;
  export const unmount: LifeCycleFn<void>;
  export const ApiContextProvider: React.Provider<ServiceConfig>;
  export const ApiContextConsumer: React.Consumer<ServiceConfig>;

  export function ExportAction(props: {
    measures: Measure[];
    onClick: (exportType: string) => void;
  }): React.ReactElement;
  export function ViewHRAction(props: {
    measures: Measure[];
    onClick: () => void;
  }): React.ReactElement;
  export function HistoryAction(props: {
    measures: Measure[];
    onClick: () => void;
  }): React.ReactElement;
  export function CompareVersionsAction(props: {
    measures: Measure[];
    onClick: () => void;
  }): React.ReactElement;
  export function ShareAction(props: {
    measures: Measure[];
    onClick: (option: string) => void;
    isOwner?: boolean;
    isSharedWithUser?: boolean;
    activeTab: number;
  }): React.ReactElement;
  export function TransferAction(props: {
    measures: Measure[];
    onClick: () => void;
    activeTab: number;
  }): React.ReactElement;

  export function ExportDialog(props: {
    downloadState?: string | null;
    failureMessage?: string | string[] | null;
    measureName?: string;
    open: boolean;
    handleContinueDialog?: () => void;
    handleCancelDialog?: () => void;
  }): React.ReactElement | null;
  export function ExportIcon(props: {
    downloadState: string;
  }): React.ReactElement | null;
  export function ViewHRModal(props: {
    open: boolean;
    onClose: () => void;
    exportMeasure?: (elmErrorSeverity: string) => void;
    measureId: string;
  }): React.ReactElement | null;
  export function ViewMeasureHistoryDialog(props: {
    measures: Measure[];
    open: boolean;
    onClose: Function;
  }): React.ReactElement | null;
  export function CompareVersionsDialog(props: {
    measures: Measure[] | null | undefined;
    open: boolean;
    onClose: Function;
  }): React.ReactElement | null;
  export function ShareDialog(props: {
    measures: Measure[];
    open: boolean;
    option: string;
    onClose: Function;
    onSave: Function;
    isAdmin?: boolean;
  }): React.ReactElement | null;
  export function TransferDialog(props: {
    measures: Measure[];
    open: boolean;
    onClose: Function;
    setStatusHandler: Function;
    isAdminTransfer?: boolean;
  }): React.ReactElement | null;
  export function ManageReviewDialog(props: {
    open: boolean;
    onClose: () => void;
    entityType: "measure" | "library";
    entityId?: string;
    entitySetId?: string;
    onSuccess?: () => void | Promise<void>;
  }): React.ReactElement | null;
  export function ReviewCommentLink(props: {
    onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
    className?: string;
    style?: React.CSSProperties;
    dataTestId?: string;
    commentCount?: number;
    unreadCount?: number;
  }): React.ReactElement;
  export function countComments(
    comments?: Comment[],
    hasReviewNote?: boolean
  ): number;
  export function countUnreadComments(
    comments?: Comment[],
    currentUserId?: string,
    hasUnreadReviewNote?: boolean
  ): number;
  export const REVIEW_ACTIVE_STATUSES: ReadonlySet<ReviewStatus>;

  export interface CommentSubSectionItem {
    id?: string;
    name: string;
  }

  export interface CommentSection {
    name: string;
    subSections: Array<string | CommentSubSectionItem>;
  }

  export interface ReviewComments {
    review: MeasureReview | null;
    comments: Comment[];
    addComment: (comment: Comment) => Promise<boolean>;
    updateComment: (comment: Comment) => Promise<boolean>;
    deleteComment: (comment: Comment) => Promise<boolean>;
    addReply: (parent: Comment, reply: Comment) => Promise<boolean>;
    updateReply: (parent: Comment, reply: Comment) => Promise<boolean>;
    deleteReply: (parent: Comment, reply: Comment) => Promise<boolean>;
    reloadReview: () => Promise<void>;
    markCommentsRead: (comments: Comment[]) => Promise<boolean>;
    hasUnreadReviewNote: boolean;
    markReviewNoteRead: () => Promise<boolean>;
  }
  export function useReviewComments(
    entityType: "measure" | "library",
    entityId: string | undefined,
    onError?: (message: string) => void
  ): ReviewComments;

  export interface CommentSectionLocation {
    activeMainSection?: string;
    activeSubSection: string;
    activeSubSectionId?: string;
  }

  export function CommentsFlyoutPanel(props: {
    open: boolean;
    onClose: () => void;
    onOpen?: () => void;
    entityType: "measure" | "library";
    sections: CommentSection[];
    activeSection: CommentSectionLocation;
    onNavigateToSection?: (location: CommentSectionLocation) => void;
    comments?: Comment[];
    currentUserName?: string;
    currentUserId?: string;
    onAddComment?: (comment: Comment) => void;
    onMarkCommentsRead?: (comments: Comment[]) => Promise<boolean>;
    reviewNoteUnread?: boolean;
    onMarkReviewNoteRead?: () => Promise<boolean>;
    onUpdateComment?: (comment: Comment) => void | Promise<boolean | void>;
    onDeleteComment?: (comment: Comment) => void | Promise<boolean | void>;
    onAddReply?: (
      parent: Comment,
      reply: Comment
    ) => void | Promise<boolean | void>;
    onUpdateReply?: (
      parent: Comment,
      reply: Comment
    ) => void | Promise<boolean | void>;
    onDeleteReply?: (
      parent: Comment,
      reply: Comment
    ) => void | Promise<boolean | void>;
    markedForReviewBy?: string;
    markedForReviewAt?: string;
  }): React.ReactElement;
  export const REVIEW_STATUS_OPTIONS: string[];
  export function getNewestMeasureInstance(measures: Measure[]): Measure;

  export function exportMeasure(
    setFailureMessage: (msg: string | string[] | null) => void,
    setDownloadState: (state: string | null) => void,
    abortController: { current: AbortController | null },
    measure: Measure,
    measureServiceApi: MeasureServiceApi,
    setToastOpen: (open: boolean) => void,
    setToastType: (type: string) => void,
    setToastMessage: (message: string) => void,
    elmErrorSeverity: string,
    bundleType?: string
  ): Promise<void>;
  export function downloadZipFile(
    exportData: any,
    ecqmTitle: string,
    model: string,
    version: string,
    warn: boolean,
    setToastOpen: (open: boolean) => void,
    setToastType: (type: string) => void,
    setToastMessage: (message: string) => void,
    setDownloadState: (state: string | null) => void
  ): void;
  export function generateTimestampedFileName(
    baseName: string,
    extension: string
  ): string;
  export function parseErrorMessageFromBlob(blob: Blob): Promise<string | null>;
  export const EXPORT_FAILURE_MESSAGE: string;

  export const COMPOSITE_VALIDATION_MESSAGES: {
    TWO_COMPONENTS_REQUIRED: string;
    SCORING_MUST_BE_COMPOSITE: string;
    COMPOSITE_SCORING_REQUIRED: string;
    COMPOSITE_SCORING_INVALID: string;
    COMPONENT_MEASURE_TYPES_INVALID: string;
    COMPONENT_POPULATION_BASIS_INVALID: string;
    UNABLE_TO_VALIDATE_COMPONENTS: string;
  };
  export const compositeScoringValues: string[];
  export function getAllowedScoringTypes(compositeScoring: string): string[];
  export function validateCompositeMeasure(
    measure: Measure,
    measureServiceApi: MeasureServiceApi
  ): Promise<string[]>;
  export function getCompositeValidationErrors(message: string): string[];
}
