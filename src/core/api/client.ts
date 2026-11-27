import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { appConfig } from '../config';
import { AppError } from '../errors/AppError';
import { mockTransport } from './mockTransport';
import { ProblemDetails } from '@/contracts/models';

class ApiClient {
  private instance: AxiosInstance;
  private token: string | null = null;
  private workspaceId: string = '1';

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

  public setWorkspace(workspaceId: string) {
    this.workspaceId = workspaceId;
  }

  private setupInterceptors() {
    this.instance.interceptors.request.use((config) => {
      if (this.token) {
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      config.headers['x-workspace-id'] = this.workspaceId;
      config.headers['x-correlation-id'] = `cor_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      return config;
    });

    this.instance.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.data) {
          const problem: ProblemDetails = error.response.data;
          return Promise.reject(new AppError(problem));
        }
        return Promise.reject(
          new AppError({
            title: 'Network or server error',
            status: error.response?.status || 500,
            detail: error.message,
          })
        );
      }
    );
  }

  // Central HTTP methods with dev mock transport interceptor
  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    if (appConfig.useMockApi) {
      return this.handleMockGet<T>(url, config);
    }
    const res: AxiosResponse<T> = await this.instance.get(url, config);
    return res.data;
  }

  public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    if (appConfig.useMockApi) {
      return this.handleMockPost<T>(url, data, config);
    }
    const res: AxiosResponse<T> = await this.instance.post(url, data, config);
    return res.data;
  }

  private async handleMockGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    // Artificial latency for realism
    await new Promise((resolve) => setTimeout(resolve, 80));

    if (url === '/dashboard/home') {
      return {
        taskKpis: mockTransport.getTaskKpis(),
        dailySummary: mockTransport.getDailySummary(),
        attendanceKpis: mockTransport.getAttendanceKpis(),
        divisions: mockTransport.listDivisions(),
        recentEmployees: mockTransport.listEmployees().slice(0, 5),
        priorityTasks: mockTransport.listTasks({ priority: 'Urgent' }).slice(0, 3),
      } as unknown as T;
    }

    if (url === '/tasks') {
      return mockTransport.listTasks(config?.params) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/timeline')) {
      const parts = url.split('/');
      return mockTransport.getTimeline(parts[2]) as unknown as T;
    }

    if (url.startsWith('/tasks/') && url.endsWith('/comments')) {
      const parts = url.split('/');
      return mockTransport.getComments(parts[2]) as unknown as T;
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

    if (url === '/teams') {
      return mockTransport.listTeams() as unknown as T;
    }

    if (url === '/projects') {
      return mockTransport.listProjects() as unknown as T;
    }

    if (url === '/employees') {
      return mockTransport.listEmployees() as unknown as T;
    }

    if (url === '/attendance/summary') {
      return mockTransport.getAttendanceKpis() as unknown as T;
    }

    if (url === '/attendance/records') {
      return mockTransport.getAttendanceRecords() as unknown as T;
    }

    if (url === '/me/workspaces') {
      return mockTransport.listWorkspaces() as unknown as T;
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

  private async handleMockPost<T>(url: string, data?: any, _config?: AxiosRequestConfig): Promise<T> {
    await new Promise((resolve) => setTimeout(resolve, 100));

    if (url === '/auth/otp/request') {
      return { success: true, message: 'OTP sent to mobile number' } as unknown as T;
    }

    if (url === '/auth/otp/verify') {
      return {
        accessToken: `mock_jwt_token_${Date.now()}`,
        refreshToken: `mock_refresh_token_${Date.now()}`,
        expiresIn: 3600,
        activeWorkspaceId: '1',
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
      return mockTransport.executeTaskAction(parts[2], data) as unknown as T;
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
}

export const apiClient = new ApiClient();
