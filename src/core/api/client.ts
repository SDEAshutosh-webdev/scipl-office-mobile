import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { appConfig } from '../config';
import { AppError } from '../errors/AppError';
import { isSyntheticMockToken } from '../storage/secureStorage';
import { i18n } from '@/i18n';
import {
  isAuthLifecycleUrl,
  isJwtExpiringSoon,
  isMatchingSessionOwnership,
  mapAxiosError,
  normalizeApiRequestUrl,
  sessionChangedError,
} from './backendEnvelope';

type TrackedRequestConfig = AxiosRequestConfig & {
  _retry?: boolean;
  _skipRefresh?: boolean;
  _requestSessionGeneration?: number;
  _requestAccountId?: string | null;
  _requestOrganisationId?: string | null;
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
  private forbiddenHandler: (() => void) | null = null;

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

  /** Called when the server answers 403, i.e. the user's permissions may have changed. */
  public setForbiddenHandler(handler: (() => void) | null) {
    this.forbiddenHandler = handler;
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
      const isRetry = Boolean(tracked._retry);
      if (!isRetry) {
        tracked._requestSessionGeneration = this.sessionGeneration;
        tracked._requestAccountId = this.activeUserId;
        tracked._requestOrganisationId = this.organisationId;
      }

      const isSameSession = () =>
        isMatchingSessionOwnership(tracked, this.sessionGeneration, this.activeUserId, this.organisationId, true);

      if (!isSameSession()) {
        return Promise.reject(sessionChangedError('Request aborted because active session changed.'));
      }

      const isAuthRoute = isAuthLifecycleUrl(config.url);
      const hasCallerAuth = !isRetry && Boolean(config.headers?.Authorization || config.headers?.authorization);
      if (hasCallerAuth) {
        tracked._skipRefresh = true;
        tracked._requestAccessToken = null;
      } else if (!isRetry) {
        let activeToken = this.token && !isSyntheticMockToken(this.token) ? this.token : null;
        if (activeToken && !isAuthRoute && isJwtExpiringSoon(activeToken, 30) && this.unauthorizedHandler) {
          try {
            const refreshed = await this.unauthorizedHandler();
            if (!isSameSession()) {
              return Promise.reject(sessionChangedError('Request aborted after session change during refresh.'));
            }
            if (refreshed) {
              activeToken = refreshed;
            } else if (isJwtExpiringSoon(activeToken, 0)) {
              tracked._retry = true;
              return Promise.reject(
                new AppError({ title: 'Session Expired', status: 401, detail: 'Unable to refresh expired access token.' })
              );
            }
          } catch (refreshErr) {
            if (!isSameSession()) {
              return Promise.reject(sessionChangedError('Request aborted after session change during refresh.'));
            }
            tracked._retry = true;
            return Promise.reject(mapAxiosError(refreshErr));
          }
        }
        tracked._requestAccessToken = activeToken;
        if (activeToken) config.headers.Authorization = `Bearer ${activeToken}`;
        if (tracked._requestOrganisationId) config.headers['x-organisation-id'] = tracked._requestOrganisationId;
      } else if (tracked._requestOrganisationId) {
        config.headers['x-organisation-id'] = tracked._requestOrganisationId;
      }

      if (!isSameSession()) {
        return Promise.reject(sessionChangedError('Request aborted before dispatch because session changed.'));
      }
      config.headers['x-correlation-id'] = `cor_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      config.headers['Accept-Language'] = i18n.getLocale();
      return config;
    });

    this.instance.interceptors.response.use(
      (response) => {
        const tracked = response.config as TrackedRequestConfig | undefined;
        const hasAuthHeader = Boolean(tracked?.headers?.Authorization || tracked?.headers?.authorization);
        if (tracked && !isAuthLifecycleUrl(tracked.url) && (tracked._requestAccessToken || tracked._retry || hasAuthHeader)) {
          if (!isMatchingSessionOwnership(tracked, this.sessionGeneration, this.activeUserId, this.organisationId, true)) {
            return Promise.reject(sessionChangedError('Discarded stale response from a previous session.'));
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
        if (status === 403) this.forbiddenHandler?.();
        if (
          status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          !originalRequest._skipRefresh &&
          !isAuthLifecycleUrl(originalRequest.url) &&
          this.unauthorizedHandler
        ) {
          if (!isMatchingSessionOwnership(originalRequest, this.sessionGeneration, this.activeUserId)) {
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

  private async execute<T>(
    run: (signal: AbortSignal) => Promise<AxiosResponse<T>>,
    externalSignal?: AbortSignal
  ): Promise<T> {
    const { signal, cleanup } = this.registerRequestController(externalSignal);
    try {
      const res = await run(signal);
      return res.data;
    } finally {
      cleanup();
    }
  }

  public get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.execute((signal) => this.instance.get<T>(url, { ...config, signal }), config?.signal as AbortSignal | undefined);
  }

  public post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.execute((signal) => this.instance.post<T>(url, data, { ...config, signal }), config?.signal as AbortSignal | undefined);
  }

  public patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.execute((signal) => this.instance.patch<T>(url, data, { ...config, signal }), config?.signal as AbortSignal | undefined);
  }

  public put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.execute((signal) => this.instance.put<T>(url, data, { ...config, signal }), config?.signal as AbortSignal | undefined);
  }

  public delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.execute((signal) => this.instance.delete<T>(url, { ...config, signal }), config?.signal as AbortSignal | undefined);
  }
}

export const apiClient = new ApiClient();
