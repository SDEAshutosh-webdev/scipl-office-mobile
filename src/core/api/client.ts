import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { appConfig } from '../config';
import { AppError } from '../errors/AppError';
import { mockTransport, MockAuthContext } from './mockTransport';
import { derivePeriodPresetFromRange } from './periodParams';
import { ProblemDetails } from '@/contracts/models';

class ApiClient {
  private instance: AxiosInstance;
  private token: string | null = null;
  private organisationId: string | null = null;
  private authContext: MockAuthContext | null = null;
  private scopedAbortControllers: Map<string, Set<AbortController>> = new Map();
  private unauthorizedHandler: (() => Promise<string | null>) | null = null;
  private mockIssuedTokens: Map<string, { accountId: string; expiresAtMs: number }> = new Map();

  constructor() {
    this.instance = axios.create({
      baseURL: appConfig.apiBaseUrl,
      timeout: appConfig.timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });

    this.setupInterceptors();
  }

  public setToken(token: string | null) {
    this.token = token;
  }

  public setUnauthorizedHandler(handler: (() => Promise<string | null>) | null) {
    this.unauthorizedHandler = handler;
  }

  public setActiveUserId(_userId: string | undefined) {
    // Active identity is bound strictly via authenticated token and authContext.
  }

  public setOrganisation(organisationId: string | null) {
    if (this.organisationId && this.organisationId !== organisationId) {
      this.cancelOrganisationRequests(this.organisationId);
    }
    this.organisationId = organisationId;
  }

  public setAuthContext(authContext: MockAuthContext | null) {
    this.authContext = authContext;
  }

  public cancelOrganisationRequests(organisationId: string | null = this.organisationId) {
    const scopeKey = organisationId || 'default';
    const controllers = this.scopedAbortControllers.get(scopeKey);
    if (controllers) {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    }
  }

  private registerRequestController(externalSignal?: AbortSignal): {
    signal: AbortSignal;
    cleanup: () => void;
  } {
    const scopeKey = this.organisationId || 'default';
    const controller = new AbortController();
    let set = this.scopedAbortControllers.get(scopeKey);
    if (!set) {
      set = new Set();
      this.scopedAbortControllers.set(scopeKey, set);
    }
    set.add(controller);

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort);
      }
    }

    return {
      signal: controller.signal,
      cleanup: () => {
        set?.delete(controller);
        if (externalSignal) {
          externalSignal.removeEventListener('abort', onExternalAbort);
        }
      },
    };
  }

  private setupInterceptors() {
    this.instance.interceptors.request.use((config) => {
      config.baseURL = appConfig.apiBaseUrl;
      const hasExplicitAuth = Boolean(config.headers?.Authorization || config.headers?.authorization);
      if (hasExplicitAuth) {
        (config as AxiosRequestConfig & { _skipRefresh?: boolean })._skipRefresh = true;
      } else {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        if (this.organisationId) {
          config.headers['x-organisation-id'] = this.organisationId;
        }
      }
      if (!appConfig.useMockApi && config.headers?.['x-mock-identity']) {
        delete config.headers['x-mock-identity'];
      }
      config.headers['x-correlation-id'] = `cor_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      return config;
    });

    this.instance.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean; _skipRefresh?: boolean }) | undefined;
        const status = error.response?.status;
        const url = originalRequest?.url || '';

        if (
          status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          !originalRequest._skipRefresh &&
          !url.includes('/auth/refresh') &&
          !url.includes('/auth/otp') &&
          this.unauthorizedHandler
        ) {
          originalRequest._retry = true;
          try {
            const newToken = await this.unauthorizedHandler();
            if (newToken) {
              originalRequest.headers = {
                ...(originalRequest.headers || {}),
                Authorization: `Bearer ${newToken}`,
              };
              return this.instance.request(originalRequest);
            }
          } catch {
            // Fall through to AppError rejection when refresh fails
          }
        }

        if (error.response?.data) {
          const problem: ProblemDetails = error.response.data;
          return Promise.reject(new AppError(problem));
        }
        return Promise.reject(
          new AppError({
            title: 'Network or server error',
            status: status || 500,
            detail: error.message,
          })
        );
      }
    );
  }

  // Central HTTP methods with dev mock transport interceptor
  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      if (appConfig.useMockApi) {
        return await this.handleMockGet<T>(url, { ...config, signal });
      }
      const res: AxiosResponse<T> = await this.instance.get(url, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      if (appConfig.useMockApi) {
        return await this.handleMockPost<T>(url, data, { ...config, signal });
      }
      const res: AxiosResponse<T> = await this.instance.post(url, data, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      if (appConfig.useMockApi) {
        return await this.handleMockPatch<T>(url, data, { ...config, signal });
      }
      const res: AxiosResponse<T> = await this.instance.patch(url, data, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      if (appConfig.useMockApi) {
        throw new AppError({
          title: 'Not Found',
          status: 404,
          detail: `Mock handler not registered for PUT ${url}`,
        });
      }
      const res: AxiosResponse<T> = await this.instance.put(url, data, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      if (appConfig.useMockApi) {
        return await this.handleMockDelete<T>(url, config);
      }
      const res: AxiosResponse<T> = await this.instance.delete(url, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  private async handleMockGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    // Artificial latency for realism
    await new Promise((resolve) => setTimeout(resolve, 40));

    if (config?.signal?.aborted) {
      throw new AppError({
        title: 'Request Cancelled',
        status: 499,
        detail: `Request to ${url} was aborted due to workspace or navigation change.`,
      });
    }

    if (url === '/dashboard/home') {
      const period =
        config?.params?.period ||
        derivePeriodPresetFromRange(config?.params?.from, config?.params?.to);
      return mockTransport.getDashboardHome(
        period,
        config?.params?.divisionId,
        this.authContext
      ) as unknown as T;
    }

    if (url === '/tasks') {
      const filtered = mockTransport.listTasks(config?.params, this.authContext);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url === '/tasks/summary') {
      return mockTransport.getTaskSummary(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/tasks/review-queue') {
      const filtered = mockTransport.listReviewQueue(config?.params, this.authContext);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url === '/tasks/review-queue/summary') {
      return mockTransport.getReviewQueueSummary(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/tasks/eligible-reviewers') {
      return mockTransport.getEligibleReviewers(config?.params, this.authContext) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/attachments')) {
      const parts = url.split('/');
      return mockTransport.paginate(
        mockTransport.getTaskAttachments(parts[2], this.authContext),
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/timeline')) {
      const parts = url.split('/');
      return mockTransport.paginate(
        mockTransport.getTimeline(parts[2], this.authContext),
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/comments')) {
      const parts = url.split('/');
      return mockTransport.paginate(
        mockTransport.getComments(parts[2], this.authContext),
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/')) {
      const parts = url.split('/');
      const task = mockTransport.getTask(parts[2], this.authContext);
      if (!task) {
        throw new AppError({
          title: 'Not Found',
          status: 404,
          detail: `Task ${parts[2]} not found`,
        });
      }
      return task as unknown as T;
    }

    if (url === '/divisions') {
      return mockTransport.listDivisions(this.authContext) as unknown as T;
    }

    if (url.startsWith('/divisions/') && url.endsWith('/overview')) {
      const parts = url.split('/');
      const period =
        config?.params?.period ||
        derivePeriodPresetFromRange(config?.params?.from, config?.params?.to);
      return mockTransport.getDivisionOverview(parts[2], period, this.authContext) as unknown as T;
    }

    if (url === '/teams') {
      const filtered = mockTransport.listTeams(config?.params, this.authContext);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/teams/')) {
      const parts = url.split('/');
      const team = mockTransport.getTeam(parts[2], this.authContext);
      if (!team) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Team ${parts[2]} not found` });
      }
      return team as unknown as T;
    }

    if (url === '/projects') {
      const filtered = mockTransport.listProjects(config?.params, this.authContext);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/projects/')) {
      const parts = url.split('/');
      const project = mockTransport.getProject(parts[2], this.authContext);
      if (!project) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Project ${parts[2]} not found` });
      }
      return project as unknown as T;
    }

    if (url === '/employees') {
      const filtered = mockTransport.listEmployees(config?.params, this.authContext);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/employees/')) {
      const parts = url.split('/');
      const emp = mockTransport.getEmployee(parts[2], this.authContext);
      if (!emp) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Employee ${parts[2]} not found` });
      }
      return emp as unknown as T;
    }

    if (url === '/analytics/compare') {
      return mockTransport.getCompareAnalytics(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/analytics/trends') {
      return mockTransport.getTrendAnalytics(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/attendance/summary') {
      return mockTransport.getAttendanceKpis(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/attendance/records') {
      const filtered = mockTransport.getAttendanceRecords(
        {
          period: config?.params?.period,
          from: config?.params?.from,
          to: config?.params?.to,
          timeZone: config?.params?.timeZone,
          status: config?.params?.status,
          divisionId: config?.params?.divisionId,
          teamId: config?.params?.teamId,
          projectId: config?.params?.projectId,
          employeeId: config?.params?.employeeId,
          query: config?.params?.query,
        },
        this.authContext
      );
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url === '/me') {
      if (!__DEV__) {
        throw new Error('Mock /me endpoint is not available in release builds');
      }
      const headers = (config?.headers as Record<string, string> | undefined) ?? {};
      const authHeader = headers.Authorization || headers.authorization || '';
      const rawToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : (this.token ?? '');
      if (!rawToken) {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Missing mock authentication token',
        });
      }

      const issued = this.mockIssuedTokens.get(rawToken);
      let resolvedAccountId: string | null = null;
      if (issued) {
        if (issued.expiresAtMs <= Date.now()) {
          this.mockIssuedTokens.delete(rawToken);
          throw new AppError({
            title: 'Unauthorized',
            status: 401,
            detail: 'Mock authentication token expired',
          });
        }
        resolvedAccountId = issued.accountId;
      } else if (this.token && rawToken === this.token) {
        // Restored session token from secureStorage across a process restart.
        // Check the registry first (token may have been re-registered after hot-reload).
        const reissued = this.mockIssuedTokens.get(rawToken);
        if (reissued) {
          if (reissued.expiresAtMs <= Date.now()) {
            this.mockIssuedTokens.delete(rawToken);
            throw new AppError({
              title: 'Unauthorized',
              status: 401,
              detail: 'Restored mock token has expired',
            });
          }
          resolvedAccountId = reissued.accountId;
        } else {
          // Cold-start / registry-loss fallback: strictly require valid embedded expiry and mock token format.
          const expMatch = rawToken.match(/_exp_(\d+)(?:_|$)/);
          if (!expMatch) {
            throw new AppError({
              title: 'Unauthorized',
              status: 401,
              detail: 'Restored mock token is missing expiry metadata',
            });
          }
          const expiresAtMs = Number(expMatch[1]);
          if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
            throw new AppError({
              title: 'Unauthorized',
              status: 401,
              detail: 'Restored mock token has expired or malformed expiry',
            });
          }
          const tokenMatch = rawToken.match(/^mock_jwt_token_(.+)_\d+_exp_\d+(?:_|$)/);
          resolvedAccountId = tokenMatch ? tokenMatch[1] : null;
        }
      }

      if (!resolvedAccountId) {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Invalid or unissued mock authentication token',
        });
      }

      const requestedIdentity = headers['x-mock-identity'];
      if (requestedIdentity && requestedIdentity !== resolvedAccountId) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Mock token ownership mismatch',
        });
      }

      return mockTransport.getLiveProfileForAccount(resolvedAccountId) as unknown as T;
    }

    if (url === '/admin/grantable-catalog') {
      return mockTransport.getActorGrantableScopeCatalog(this.authContext) as unknown as T;
    }

    if (url === '/admin/audit-logs') {
      return mockTransport.listAuditLogs(this.authContext) as unknown as T;
    }

    if (url === '/admin/delegations') {
      return mockTransport.listRoleDelegations(this.authContext) as unknown as T;
    }

    if (url === '/admin/departments') {
      return mockTransport.listAdminDepartments(this.authContext) as unknown as T;
    }

    if (url === '/admin/employees') {
      return mockTransport.listAdminEmployees(this.authContext) as unknown as T;
    }

    if (url === '/admin/roles') {
      return mockTransport.listCustomRoles(this.authContext) as unknown as T;
    }

    if (url.startsWith('/admin/employees/') && url.endsWith('/permissions')) {
      const parts = url.split('/');
      return mockTransport.getEmployeeRoleAssignmentsSummary(parts[3], this.authContext) as unknown as T;
    }

    if (url === '/admin/config') {
      return mockTransport.getAppConfig(this.authContext) as unknown as T;
    }

    if (url === '/notifications') {
      return mockTransport.listNotifications(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/notifications/unread-count') {
      return { count: mockTransport.getUnreadNotificationCount(this.authContext) } as unknown as T;
    }

    if (url === '/finance/summary') {
      return mockTransport.getFinancialSummary(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/finance/compare') {
      return mockTransport.getFinancialComparison(config?.params, this.authContext) as unknown as T;
    }

    if (url === '/finance/trends') {
      return mockTransport.getFinancialTrends(config?.params, this.authContext) as unknown as T;
    }

    if (url.startsWith('/tasks/batches/')) {
      const batchId = url.split('/')[3];
      return mockTransport.getAssignmentBatchSummary(batchId, this.authContext) as unknown as T;
    }

    throw new AppError({
      title: 'Not Found',
      status: 404,
      detail: `Mock handler not registered for GET ${url}`,
    });
  }

  private async handleMockPost<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    await new Promise((resolve) => setTimeout(resolve, 40));

    if (config?.signal?.aborted) {
      throw new AppError({
        title: 'Request Cancelled',
        status: 499,
        detail: `Request to ${url} was aborted due to workspace or navigation change.`,
      });
    }

    if (url === '/auth/otp/request') {
      return { success: true, message: 'OTP sent to mobile number' } as unknown as T;
    }

    if (url === '/auth/otp/verify') {
      if (!__DEV__) {
        throw new Error('Mock OTP verification is not available in release builds');
      }
      const phone = (data?.phone || '').trim();
      const otp = (data?.otp || '').trim();
      if (!otp || otp !== '123456') {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Invalid or expired OTP',
        });
      }
      const profile = mockTransport.authenticateMockIdentity(phone);

      const issuedAtMs = Date.now();
      const expiresInSeconds = 3600;
      const expiresAtMs = issuedAtMs + expiresInSeconds * 1000;
      const accessToken = `mock_jwt_token_${profile.accountId}_${issuedAtMs}_exp_${expiresAtMs}_${Math.random().toString(36).slice(2, 6)}`;
      const refreshToken = `mock_refresh_token_${profile.accountId}_${issuedAtMs}`;
      this.mockIssuedTokens.set(accessToken, {
        accountId: profile.accountId,
        expiresAtMs,
      });

      return {
        accessToken,
        refreshToken,
        expiresInSeconds: 3600,
        workspaceSelectionRequired: false,
        user: {
          id: profile.employeeId,
          accountId: profile.accountId,
          employeeId: profile.employeeId,
          organisationId: profile.organisationId,
          name: profile.displayName,
          phone: profile.phone ?? phone,
          designation: profile.designation,
        },
      } as unknown as T;
    }

    if (url === '/tasks') {
      return mockTransport.createTask(data, this.authContext) as unknown as T;
    }

    if (url === '/tasks/bulk') {
      return mockTransport.bulkCreateTasks(data, this.authContext) as unknown as T;
    }

    if (url === '/tasks/recurring') {
      return mockTransport.createRecurringTasks(data, this.authContext) as unknown as T;
    }

    if (url === '/attachments/upload') {
      return mockTransport.uploadAttachment(data, this.authContext) as unknown as T;
    }

    if (url === '/notifications/read-all') {
      return mockTransport.markAllNotificationsAsRead(this.authContext) as unknown as T;
    }

    if (url.startsWith('/notifications/') && url.endsWith('/read')) {
      const parts = url.split('/');
      return mockTransport.markNotificationAsRead(parts[2], this.authContext) as unknown as T;
    }

    if (url.startsWith('/notifications/') && url.endsWith('/action')) {
      const parts = url.split('/');
      return mockTransport.executeNotificationAction(
        parts[2],
        data.actionCode,
        this.authContext
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/actions')) {
      const parts = url.split('/');
      const headers = config?.headers as Record<string, string> | undefined;
      const ifMatch = headers?.['If-Match'] ?? headers?.['if-match'];
      if (!ifMatch || !String(ifMatch).trim()) {
        throw new AppError({
          title: 'Precondition Required',
          status: 428,
          detail: 'If-Match header is required for task actions.',
        });
      }
      const idempotencyKey = headers?.['Idempotency-Key'] ?? headers?.['idempotency-key'];
      return mockTransport.executeTaskAction(
        parts[2],
        data,
        {
          ifMatch: String(ifMatch).trim(),
          idempotencyKey,
        },
        this.authContext
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/comments')) {
      const parts = url.split('/');
      return mockTransport.addComment(parts[2], data.content, this.authContext) as unknown as T;
    }

    if (url === '/admin/org-units') {
      return mockTransport.upsertOrgUnit(data, this.authContext) as unknown as T;
    }

    if (url === '/admin/employees') {
      return mockTransport.onboardEmployee(data, this.authContext) as unknown as T;
    }

    if (url === '/admin/roles') {
      return mockTransport.createCustomRole(data, this.authContext) as unknown as T;
    }

    if (url === '/admin/role-assignments') {
      return mockTransport.assignScopedRole(data, this.authContext) as unknown as T;
    }

    if (url === '/admin/role-assignments/revoke') {
      return mockTransport.revokeScopedRole(
        data.employeeId,
        data.roleId,
        data.scopeType,
        data.scopeId,
        this.authContext
      ) as unknown as T;
    }

    if (url === '/admin/delegations') {
      return mockTransport.createDelegation(data, this.authContext) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/change-requests')) {
      const taskId = url.split('/')[2];
      return mockTransport.submitTaskChangeRequest(taskId, data, this.authContext) as unknown as T;
    }

    if (url.startsWith('/task-change-requests/') && url.endsWith('/decide')) {
      const requestId = url.split('/')[2];
      return mockTransport.decideTaskChangeRequest(requestId, data, this.authContext) as unknown as T;
    }

    throw new AppError({
      title: 'Not Found',
      status: 404,
      detail: `Mock handler not registered for POST ${url}`,
    });
  }

  private async handleMockPatch<T>(url: string, _data?: any, config?: AxiosRequestConfig): Promise<T> {
    await new Promise((resolve) => setTimeout(resolve, 40));

    if (config?.signal?.aborted) {
      throw new AppError({
        title: 'Request Cancelled',
        status: 499,
        detail: `Request to ${url} was aborted due to workspace or navigation change.`,
      });
    }

    if (url.startsWith('/notifications/') && url.endsWith('/read')) {
      const parts = url.split('/');
      return mockTransport.markNotificationAsRead(parts[2], this.authContext) as unknown as T;
    }

    if (url.startsWith('/admin/employees/') && url.endsWith('/activation')) {
      const parts = url.split('/');
      return mockTransport.setEmployeeActivation(
        parts[3],
        Boolean(_data?.isActive),
        this.authContext
      ) as unknown as T;
    }

    if (url.startsWith('/admin/employees/') && url.endsWith('/memberships')) {
      const parts = url.split('/');
      return mockTransport.updateEmployeeMemberships(
        parts[3],
        _data,
        this.authContext
      ) as unknown as T;
    }

    if (url.startsWith('/admin/roles/') && url.endsWith('/status')) {
      const parts = url.split('/');
      return mockTransport.toggleCustomRoleStatus(
        parts[3],
        Boolean(_data?.isActive),
        this.authContext
      ) as unknown as T;
    }

    if (url.startsWith('/admin/delegations/') && url.endsWith('/revoke')) {
      const parts = url.split('/');
      return mockTransport.revokeDelegation(parts[3], this.authContext) as unknown as T;
    }

    if (url === '/admin/config') {
      return mockTransport.updateAppConfig(_data, this.authContext) as unknown as T;
    }

    throw new AppError({
      title: 'Not Found',
      status: 404,
      detail: `Mock handler not registered for PATCH ${url}`,
    });
  }

  private async handleMockDelete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    await new Promise((resolve) => setTimeout(resolve, 40));

    if (config?.signal?.aborted) {
      throw new AppError({
        title: 'Request Cancelled',
        status: 499,
        detail: `Request to ${url} was aborted due to workspace or navigation change.`,
      });
    }

    if (url.startsWith('/admin/org-units/')) {
      const parts = url.split('/');
      return mockTransport.deleteOrgUnit(
        parts[3] as 'division' | 'department' | 'team' | 'project',
        parts[4],
        this.authContext
      ) as unknown as T;
    }

    throw new AppError({
      title: 'Not Found',
      status: 404,
      detail: `Mock handler not registered for DELETE ${url}`,
    });
  }
}

export const apiClient = new ApiClient();
