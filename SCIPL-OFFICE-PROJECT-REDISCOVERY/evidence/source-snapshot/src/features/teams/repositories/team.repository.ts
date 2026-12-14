import { apiClient } from '@/core/api/client';
import { CursorPage } from '@/contracts/models';
import { TeamItem, TeamFilters } from '../types/team.types';

export interface TeamPageParams extends TeamFilters {
  cursor?: string;
  pageSize?: number;
  limit?: number;
}

export class TeamRepository {
  public async getTeamsPage(params?: TeamPageParams): Promise<CursorPage<TeamItem>> {
    if (!params) {
      return apiClient.get<CursorPage<TeamItem>>('/teams');
    }
    const { limit, pageSize, ...rest } = params;
    const resolvedPageSize = pageSize ?? limit;
    return apiClient.get<CursorPage<TeamItem>>('/teams', {
      params: {
        ...rest,
        ...(resolvedPageSize !== undefined ? { pageSize: resolvedPageSize } : {}),
      },
    });
  }

  public async getTeams(filters?: TeamFilters): Promise<TeamItem[]> {
    const page = await this.getTeamsPage(filters);
    return page.items;
  }

  public async getTeamById(id: string): Promise<TeamItem | undefined> {
    return apiClient.get<TeamItem>(`/teams/${id}`);
  }
}

export const teamRepository = new TeamRepository();
