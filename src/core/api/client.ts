import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { appConfig } from '../config';
import { AppError } from '../errors/AppError';
import { mockTransport } from './mockTransport';
import { derivePeriodPresetFromRange } from './periodParams';
import { ProblemDetails } from '@/contracts/models';

class ApiClient {
  private instance: AxiosInstance;
  private token: string | null = null;
  private workspaceId: string = '1';
  private organisationId: string = '';
  private activeUserId: string | undefined = undefined;
  private workspaceAbortControllers: Map<string, Set<AbortController>> = new Map();
  private unauthorizedHandler: (() => Promise<string | null>) | null = null;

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

  public setActiveUserId(userId: string | undefined) {
    this.activeUserId = userId;
  }

  public getWorkspaceId(): string {
    return this.workspaceId;
  }

  public setOrganisation(organisationId: string) {
    this.organisationId = organisationId;
  }

  public setWorkspace(workspaceId: string) {
    if (this.workspaceId !== workspaceId) {
      this.cancelWorkspaceRequests(this.workspaceId);
    }
    this.workspaceId = workspaceId;
  }

  public cancelWorkspaceRequests(workspaceId: string = this.workspaceId) {
    const controllers = this.workspaceAbortControllers.get(workspaceId);
    if (controllers) {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    }
  }

  private registerRequestController(externalSignal?: AbortSignal): {
    signal: AbortSignal;
    cleanup: () => void;
  } {
    const wsId = this.workspaceId;
    const controller = new AbortController();
    let set = this.workspaceAbortControllers.get(wsId);
    if (!set) {
      set = new Set();
      this.workspaceAbortControllers.set(wsId, set);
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
      if (this.token) {
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      if (this.organisationId) {
        config.headers['x-organisation-id'] = this.organisationId;
      }
      config.headers['x-correlation-id'] = `cor_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      return config;
    });

    this.instance.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
        const status = error.response?.status;
        const url = originalRequest?.url || '';

        if (
          status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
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
        throw new AppError({
          title: 'Not Found',
          status: 404,
          detail: `Mock handler not registered for DELETE ${url}`,
        });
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
      return mockTransport.getDashboardHome(period) as unknown as T;
    }

    if (url === '/tasks') {
      const filtered = mockTransport.listTasks(config?.params);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/timeline')) {
      const parts = url.split('/');
      return mockTransport.paginate(
        mockTransport.getTimeline(parts[2]),
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/comments')) {
      const parts = url.split('/');
      return mockTransport.paginate(
        mockTransport.getComments(parts[2]),
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/tasks/')) {
      const parts = url.split('/');
      const task = mockTransport.getTask(parts[2]);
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
      return mockTransport.listDivisions() as unknown as T;
    }

    if (url.startsWith('/divisions/') && url.endsWith('/overview')) {
      const parts = url.split('/');
      const period =
        config?.params?.period ||
        derivePeriodPresetFromRange(config?.params?.from, config?.params?.to);
      return mockTransport.getDivisionOverview(parts[2], period) as unknown as T;
    }

    if (url === '/teams') {
      const filtered = mockTransport.listTeams(config?.params);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/teams/')) {
      const parts = url.split('/');
      const team = mockTransport.getTeam(parts[2]);
      if (!team) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Team ${parts[2]} not found` });
      }
      return team as unknown as T;
    }

    if (url === '/projects') {
      const filtered = mockTransport.listProjects(config?.params);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/projects/')) {
      const parts = url.split('/');
      const project = mockTransport.getProject(parts[2]);
      if (!project) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Project ${parts[2]} not found` });
      }
      return project as unknown as T;
    }

    if (url === '/employees') {
      const filtered = mockTransport.listEmployees(config?.params);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url.startsWith('/employees/')) {
      const parts = url.split('/');
      const emp = mockTransport.getEmployee(parts[2]);
      if (!emp) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Employee ${parts[2]} not found` });
      }
      return emp as unknown as T;
    }

    if (url === '/attendance/summary') {
      return mockTransport.getAttendanceKpis() as unknown as T;
    }

    if (url === '/attendance/records') {
      const filtered = mockTransport.getAttendanceRecords(config?.params?.status);
      return mockTransport.paginate(
        filtered,
        config?.params?.cursor,
        config?.params?.pageSize ?? config?.params?.limit
      ) as unknown as T;
    }

    if (url === '/me') {
      return {
        accountId: this.activeUserId || 'acc-1',
        employeeId: `emp-${this.activeUserId || '1'}`,
        organisationId: this.organisationId || 'org-scipl',
        roleAssignments: [
          {
            roleId: 'role-div-mgr',
            roleCode: 'DivisionManager',
            scopeType: 'division',
            scopeId: 'div-1',
            capabilities: ['dashboard.read', 'tasks.read', 'tasks.assign', 'tasks.close'],
          },
          {
            roleId: 'role-custom-surveyor',
            roleCode: 'CustomSurveyor',
            scopeType: 'project',
            scopeId: 'proj-1',
            capabilities: ['tasks.read', 'surveys.submit'],
          },
        ],
        memberships: {
          organisationId: this.organisationId || 'org-scipl',
          divisionIds: ['div-1'],
          teamIds: ['team-1', 'team-2'],
          projectIds: ['proj-1'],
        },
      } as unknown as T;
    }

    if (url === '/me/workspaces') {
      return mockTransport.listWorkspacesForUser(this.activeUserId) as unknown as T;
    }

    if (url === '/me/capabilities') {
      const workspaces = mockTransport.listWorkspacesForUser(this.activeUserId);
      const active = workspaces.find((w) => w.workspaceId === this.workspaceId) || workspaces[0];
      return active as unknown as T;
    }

    if (url === '/admin/audit-logs') {
      return mockTransport.listAuditLogs() as unknown as T;
    }

    if (url === '/admin/delegations') {
      return mockTransport.listRoleDelegations() as unknown as T;
    }

    if (url === '/notifications') {
      return mockTransport.listNotifications(config?.params) as unknown as T;
    }

    if (url === '/notifications/unread-count') {
      return { count: mockTransport.getUnreadNotificationCount() } as unknown as T;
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
      const phone = (data?.phone || '').trim();
      const cleanPhone = phone.replace(/\D/g, '');
      const matchedEmp = mockTransport.listEmployees().find((e) =>
        e.phone ? e.phone.replace(/\D/g, '').endsWith(cleanPhone.slice(-10)) : false
      );
      const user = matchedEmp
        ? {
          id: matchedEmp.id,
          name: matchedEmp.name,
          phone: matchedEmp.phone || phone,
          designation: matchedEmp.designation,
        }
        : {
          id: 'emp_1',
          name: 'Ashok Rao',
          phone: phone || '+91 98220 12345',
          designation: 'Managing Director',
        };

      this.activeUserId = user.id;

      return {
        accessToken: `mock_jwt_token_${user.id}_${Date.now()}`,
        refreshToken: `mock_refresh_token_${user.id}_${Date.now()}`,
        expiresInSeconds: 3600,
        workspaceSelectionRequired: false,
        user,
      } as unknown as T;
    }

    if (url === '/tasks') {
      return mockTransport.createTask(data) as unknown as T;
    }

    if (url === '/tasks/bulk') {
      return mockTransport.bulkCreateTasks(data) as unknown as T;
    }

    if (url === '/tasks/recurring') {
      return mockTransport.createRecurringTasks(data) as unknown as T;
    }

    if (url === '/notifications/read-all') {
      return mockTransport.markAllNotificationsAsRead() as unknown as T;
    }

    if (url.startsWith('/notifications/') && url.endsWith('/read')) {
      const parts = url.split('/');
      return mockTransport.markNotificationAsRead(parts[2]) as unknown as T;
    }

    if (url.startsWith('/notifications/') && url.endsWith('/action')) {
      const parts = url.split('/');
      return mockTransport.executeNotificationAction(parts[2], data.actionCode) as unknown as T;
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
      return mockTransport.executeTaskAction(parts[2], data, {
        ifMatch: String(ifMatch).trim(),
        idempotencyKey,
      }) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/comments')) {
      const parts = url.split('/');
      return mockTransport.addComment(parts[2], data.content) as unknown as T;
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
      return mockTransport.markNotificationAsRead(parts[2]) as unknown as T;
    }

    throw new AppError({
      title: 'Not Found',
      status: 404,
      detail: `Mock handler not registered for PATCH ${url}`,
    });
  }
}

export const apiClient = new ApiClient();
