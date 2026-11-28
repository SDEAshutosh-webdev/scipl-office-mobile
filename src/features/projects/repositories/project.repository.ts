import { apiClient } from '@/core/api/client';
import { CursorPage } from '@/contracts/models';
import { ProjectItem, ProjectFilters } from '../types/project.types';

export interface ProjectPageParams extends ProjectFilters {
  cursor?: string;
  limit?: number;
}

export class ProjectRepository {
  public async getProjectsPage(params?: ProjectPageParams): Promise<CursorPage<ProjectItem>> {
    return apiClient.get<CursorPage<ProjectItem>>('/projects', { params });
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
