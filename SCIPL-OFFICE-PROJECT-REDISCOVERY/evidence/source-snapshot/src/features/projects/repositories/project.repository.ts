import { apiClient } from '@/core/api/client';
import { CursorPage } from '@/contracts/models';
import { ProjectItem, ProjectFilters } from '../types/project.types';

export interface ProjectPageParams extends ProjectFilters {
  cursor?: string;
  pageSize?: number;
  limit?: number;
}

export class ProjectRepository {
  public async getProjectsPage(params?: ProjectPageParams): Promise<CursorPage<ProjectItem>> {
    if (!params) {
      return apiClient.get<CursorPage<ProjectItem>>('/projects');
    }
    const { limit, pageSize, ...rest } = params;
    const resolvedPageSize = pageSize ?? limit;
    return apiClient.get<CursorPage<ProjectItem>>('/projects', {
      params: {
        ...rest,
        ...(resolvedPageSize !== undefined ? { pageSize: resolvedPageSize } : {}),
      },
    });
  }

  public async getProjects(filters?: ProjectFilters): Promise<ProjectItem[]> {
    const page = await this.getProjectsPage(filters);
    return page.items;
  }

  public async getProjectById(id: string): Promise<ProjectItem | undefined> {
    return apiClient.get<ProjectItem>(`/projects/${id}`);
  }
}

export const projectRepository = new ProjectRepository();
