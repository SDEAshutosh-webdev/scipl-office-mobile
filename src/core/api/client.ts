import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { appConfig } from '../config';
import { AppError } from '../errors/AppError';
import { isSyntheticMockToken } from '../storage/secureStorage';
import { i18n } from '@/i18n';
import { ProblemDetails } from '@/contracts/models';
import { buildAppErrorFromApiResponse, isApiResponseEnvelope } from './backendEnvelope';

class ApiClient {
  private instance: AxiosInstance;
  private token: string | null = null;
  private organisationId: string | null = null;
  private devMockSessionActive = false;
  private scopedAbortControllers: Map<string, Set<AbortController>> = new Map();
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
    if (token && isSyntheticMockToken(token)) {
      this.token = null;
      return;
    }
    this.token = token;
  }

  public setDevMockSessionActive(active: boolean) {
    this.devMockSessionActive = active;
  }

  public setUnauthorizedHandler(handler: (() => Promise<string | null>) | null) {
    this.unauthorizedHandler = handler;
  }

  public setActiveUserId(_userId: string | undefined) {
    // Active identity is bound strictly via authenticated token.
  }

  public setOrganisation(organisationId: string | null) {
    if (this.organisationId && this.organisationId !== organisationId) {
      this.cancelOrganisationRequests(this.organisationId);
    }
    this.organisationId = organisationId;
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
      if (this.devMockSessionActive) {
        return Promise.reject(
          new AppError({
            title: 'Development Session Active',
            status: 503,
            kind: 'dev_mock_blocked',
            detail: 'Authenticated feature requests to real backend APIs are blocked during a development-only login session.',
          })
        );
      }
      config.baseURL = appConfig.apiBaseUrl;
      if (!config.baseURL) {
        return Promise.reject(
          new AppError({
            title: 'Configuration Error',
            status: 500,
            kind: 'config',
            detail: 'API_BASE_URL is not configured. Set API_BASE_URL in .env.',
          })
        );
      }
      if (
        config.url &&
        config.url.startsWith('/api/') &&
        config.baseURL.replace(/\/+$/, '').toLowerCase().endsWith('/api')
      ) {
        config.url = config.url.slice(4);
      }
      const hasExplicitAuth = Boolean(config.headers?.Authorization || config.headers?.authorization);
      if (hasExplicitAuth) {
        (config as AxiosRequestConfig & { _skipRefresh?: boolean })._skipRefresh = true;
      } else {
        if (this.token && !isSyntheticMockToken(this.token)) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        if (this.organisationId) {
          config.headers['x-organisation-id'] = this.organisationId;
        }
      }
      config.headers['x-correlation-id'] = `cor_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      config.headers['Accept-Language'] = i18n.getLocale();
      return config;
    });

    this.instance.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error instanceof AppError) {
          return Promise.reject(error);
        }
        const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean; _skipRefresh?: boolean }) | undefined;
        const status = error.response?.status;
        const url = (originalRequest?.url || '').toLowerCase();

        if (
          status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          !originalRequest._skipRefresh &&
          !url.includes('/auth/refresh') &&
          !url.includes('/auth/otp') &&
          !url.includes('/auth/send-otp') &&
          !url.includes('/auth/verify-otp') &&
          !url.includes('/auth/revoke-token') &&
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
          if (isApiResponseEnvelope(error.response.data)) {
            return Promise.reject(buildAppErrorFromApiResponse(error.response.data, status ?? 500));
          }
          const problem: ProblemDetails = error.response.data;
          return Promise.reject(new AppError({ ...problem, status: problem.status ?? status ?? 500 }));
        }
        const isTimeout = error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '');
        const isNetwork = !error.response && !isTimeout;
        return Promise.reject(
          new AppError({
            title: isTimeout
              ? 'Request Timeout'
              : isNetwork
                ? 'Backend Unavailable'
                : 'Network or server error',
            status: isTimeout ? 408 : isNetwork ? 0 : status || 500,
            kind: isTimeout ? 'timeout' : isNetwork ? 'network' : undefined,
            detail: error.message || 'Unable to reach SCIPL Office API.',
          })
        );
      }
    );
  }

  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      const res: AxiosResponse<T> = await this.instance.get(url, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      const res: AxiosResponse<T> = await this.instance.post(url, data, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      const res: AxiosResponse<T> = await this.instance.patch(url, data, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      const res: AxiosResponse<T> = await this.instance.put(url, data, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }

  public async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(config?.signal as AbortSignal | undefined);
    try {
      const res: AxiosResponse<T> = await this.instance.delete(url, { ...config, signal });
      return res.data;
    } finally {
      cleanup();
    }
  }
}

export const apiClient = new ApiClient();
