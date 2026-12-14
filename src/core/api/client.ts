import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { appConfig } from '../config';
import { AppError } from '../errors/AppError';
import { isSyntheticMockToken } from '../storage/secureStorage';
import { i18n } from '@/i18n';
import {
  isAuthLifecycleUrl,
  isJwtExpiringSoon,
  mapAxiosError,
  normalizeApiRequestUrl,
} from './backendEnvelope';

type TrackedRequestConfig = AxiosRequestConfig & {
  _retry?: boolean;
  _skipRefresh?: boolean;
  _requestSessionGeneration?: number;
  _requestAccountId?: string | null;
  _requestAccessToken?: string | null;
};

class ApiClient {
  private instance: AxiosInstance;
  private token: string | null = null;
  private activeUserId: string | null = null;
  private sessionGeneration = 0;
  private organisationId: string | null = null;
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

  public setUnauthorizedHandler(handler: (() => Promise<string | null>) | null) {
    this.unauthorizedHandler = handler;
  }

  public setActiveUserId(userId: string | undefined) {
    this.activeUserId = userId ?? null;
  }

  public setSessionGeneration(gen: number) {
    this.sessionGeneration = gen;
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
    this.instance.interceptors.request.use(async (config) => {
      const tracked = config as TrackedRequestConfig;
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
      config.url = normalizeApiRequestUrl(config.url, config.baseURL);
      if (tracked._requestSessionGeneration === undefined) {
        tracked._requestSessionGeneration = this.sessionGeneration;
        tracked._requestAccountId = this.activeUserId;
      }

      const isAuthRoute = isAuthLifecycleUrl(config.url);
      const hasExplicitAuth = Boolean(config.headers?.Authorization || config.headers?.authorization);
      if (hasExplicitAuth) {
        tracked._skipRefresh = true;
        tracked._requestAccessToken = null;
      } else {
        let activeToken = this.token && !isSyntheticMockToken(this.token) ? this.token : null;
        if (activeToken && !tracked._retry && !isAuthRoute && isJwtExpiringSoon(activeToken, 30) && this.unauthorizedHandler) {
          try {
            const refreshed = await this.unauthorizedHandler();
            if (refreshed && tracked._requestSessionGeneration === this.sessionGeneration && (!tracked._requestAccountId || tracked._requestAccountId === this.activeUserId)) {
              activeToken = refreshed;
            }
          } catch {
            // Fall back to existing token / HTTP 401 handling
          }
        }
        tracked._requestAccessToken = activeToken;
        if (activeToken) {
          config.headers.Authorization = `Bearer ${activeToken}`;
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
      (response) => {
        const tracked = response.config as TrackedRequestConfig | undefined;
        if (tracked && !tracked._skipRefresh && tracked._requestAccessToken) {
          const sameGeneration =
            tracked._requestSessionGeneration === undefined ||
            tracked._requestSessionGeneration === this.sessionGeneration;
          const sameAccount =
            !tracked._requestAccountId ||
            tracked._requestAccountId === this.activeUserId;
          if (!sameGeneration || !sameAccount) {
            return Promise.reject(
              new AppError({
                title: 'Session Changed',
                status: 401,
                detail: 'Discarded stale response from a previous session.',
              })
            );
          }
        }
        return response;
      },
      async (error) => {
        if (error instanceof AppError) {
          return Promise.reject(error);
        }
        const originalRequest = error.config as TrackedRequestConfig | undefined;
        const status = error.response?.status;
        if (
          status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          !originalRequest._skipRefresh &&
          !isAuthLifecycleUrl(originalRequest.url) &&
          this.unauthorizedHandler
        ) {
          const sameGeneration =
            originalRequest._requestSessionGeneration === undefined ||
            originalRequest._requestSessionGeneration === this.sessionGeneration;
          const sameAccount =
            !originalRequest._requestAccountId ||
            originalRequest._requestAccountId === this.activeUserId;

          if (!sameGeneration || !sameAccount) {
            return Promise.reject(mapAxiosError(error, status));
          }

          if (
            originalRequest._requestAccessToken &&
            this.token &&
            originalRequest._requestAccessToken !== this.token &&
            !isSyntheticMockToken(this.token)
          ) {
            originalRequest._retry = true;
            originalRequest.headers = {
              ...(originalRequest.headers || {}),
              Authorization: `Bearer ${this.token}`,
            };
            return this.instance.request(originalRequest);
          }

          originalRequest._retry = true;
          try {
            const newToken = await this.unauthorizedHandler();
            const stillSameSession =
              (originalRequest._requestSessionGeneration === undefined ||
                originalRequest._requestSessionGeneration === this.sessionGeneration) &&
              (!originalRequest._requestAccountId ||
                originalRequest._requestAccountId === this.activeUserId);

            if (newToken && stillSameSession) {
              originalRequest.headers = {
                ...(originalRequest.headers || {}),
                Authorization: `Bearer ${newToken}`,
              };
              return this.instance.request(originalRequest);
            }
          } catch (refreshErr) {
            return Promise.reject(mapAxiosError(refreshErr, status));
          }
        }

        return Promise.reject(mapAxiosError(error, status));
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
