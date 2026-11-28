import { apiClient } from '@/core/api/client';
import { CursorPage } from '@/contracts/models';
import { TeamItem, TeamFilters } from '../types/team.types';

export interface TeamPageParams extends TeamFilters {
  cursor?: string;
  limit?: number;
}

export class TeamRepository {
  public async getTeamsPage(params?: TeamPageParams): Promise<CursorPage<TeamItem>> {
    return apiClient.get<CursorPage<TeamItem>>('/teams', { params });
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
