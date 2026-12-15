import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey } from '@/core/api/idempotency';
import { queryKeys } from '@/core/query/keys';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useSessionStore } from '@/engines/session/session.service';
import type {
  AddWorkItemCommentRequest,
  AssignDeveloperDto,
  AssignLeadDto,
  CloseTaskDto,
  CompleteTaskDto,
  CreateChecklistDto,
  CreateWorkItemDependencyDto,
  CreateWorkItemDto,
  ForwardToTesterDto,
  RejectLeadReviewDto,
  ReopenTaskDto,
  SubmitToLeadDto,
  UpdateChecklistTitleDto,
  UpdateProgressDto,
  UpdateWorkItemDto,
  WorkItemQueryParams,
} from '@/contracts/workItems';
import { workItemsRepository } from '../repositories/workItems.repository';

function invalidateWorkItemScope(
  qc: ReturnType<typeof useQueryClient>,
  organisationId: string,
  workItemId?: number
) {
  qc.invalidateQueries({ queryKey: queryKeys.tasks(organisationId) });
  qc.invalidateQueries({ queryKey: queryKeys.dashboard(organisationId) });
  qc.invalidateQueries({ queryKey: queryKeys.teams(organisationId) });
  qc.invalidateQueries({ queryKey: queryKeys.projects(organisationId) });
  if (workItemId) {
    qc.invalidateQueries({ queryKey: [...queryKeys.tasks(organisationId), 'workitem', workItemId] });
  }
}

export const useWorkItemCatalogsQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: [...queryKeys.taskCatalogs(organisationId), accountId, `perm:${permissionGeneration}`],
    queryFn: () => workItemsRepository.getCatalogs(),
    enabled: Boolean(isAuthenticated && organisationId),
    staleTime: 5 * 60 * 1000,
  });
};

export const useInfiniteWorkItemsQuery = (
  filters?: Omit<WorkItemQueryParams, 'pageNumber' | 'pageSize'>,
  pageSize: number = 20,
  enabled: boolean = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);

  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'workitems-list',
      { ...filters, pageSize },
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: ({ pageParam }) =>
      workItemsRepository.getWorkItems({
        ...filters,
        pageNumber: pageParam as number,
        pageSize,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length >= pageSize ? allPages.length + 1 : undefined,
    enabled: Boolean(enabled && isAuthenticated && organisationId),
  });
};

export const useWorkItemDetailQuery = (workItemId: number) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'workitem',
      workItemId,
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => workItemsRepository.getWorkItemById(workItemId),
    enabled: Boolean(isAuthenticated && organisationId && workItemId > 0),
  });
};

export const useCreateWorkItemMutation = () => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  const { emit } = useFeedbackStore();

  return useMutation({
    mutationFn: (vars: { dto: CreateWorkItemDto }) =>
      workItemsRepository.createWorkItem(vars.dto),
    onSuccess: (created) => {
      invalidateWorkItemScope(qc, organisationId, created.id);
      emit('task.assigned', { message: `Created ${created.itemKey || created.title || 'task'}` });
    },
    onError: () => {
      emit('error', { message: 'Failed to create work item' });
    },
  });
};

export const useUpdateWorkItemMutation = (workItemId: number) => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (dto: UpdateWorkItemDto) => workItemsRepository.updateWorkItem(workItemId, dto),
    onSuccess: () => invalidateWorkItemScope(qc, organisationId, workItemId),
  });
};

export const useAssignWorkItemMutations = (workItemId: number) => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  const assignLead = useMutation({
    mutationFn: (dto: AssignLeadDto) => workItemsRepository.assignLead(workItemId, dto),
    onSuccess: () => invalidateWorkItemScope(qc, organisationId, workItemId),
  });
  const assignDeveloper = useMutation({
    mutationFn: (dto: AssignDeveloperDto) => workItemsRepository.assignDeveloper(workItemId, dto),
    onSuccess: () => invalidateWorkItemScope(qc, organisationId, workItemId),
  });
  return { assignLead, assignDeveloper };
};

export const useWorkItemWorkflowMutations = (workItemId: number) => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  const onSuccess = () => invalidateWorkItemScope(qc, organisationId, workItemId);

  const updateProgress = useMutation({
    mutationFn: (dto: UpdateProgressDto) => workItemsRepository.updateProgress(workItemId, dto),
    onSuccess,
  });
  const submitReview = useMutation({
    mutationFn: (dto: SubmitToLeadDto) => workItemsRepository.submitReview(workItemId, dto),
    onSuccess,
  });
  const rejectReview = useMutation({
    mutationFn: (dto: RejectLeadReviewDto) => workItemsRepository.rejectReview(workItemId, dto),
    onSuccess,
  });
  const forwardQa = useMutation({
    mutationFn: (dto: ForwardToTesterDto) => workItemsRepository.forwardQa(workItemId, dto),
    onSuccess,
  });
  const reopenTask = useMutation({
    mutationFn: (dto: ReopenTaskDto) => workItemsRepository.reopenTask(workItemId, dto),
    onSuccess,
  });
  const completeTask = useMutation({
    mutationFn: (dto: CompleteTaskDto) => workItemsRepository.completeTask(workItemId, dto),
    onSuccess,
  });
  const closeTask = useMutation({
    mutationFn: (dto: CloseTaskDto) => workItemsRepository.closeTask(workItemId, dto),
    onSuccess,
  });

  return {
    updateProgress,
    submitReview,
    rejectReview,
    forwardQa,
    reopenTask,
    completeTask,
    closeTask,
  };
};

export const useChecklistMutations = (workItemId: number) => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  const onSuccess = () => invalidateWorkItemScope(qc, organisationId, workItemId);

  const createChecklist = useMutation({
    mutationFn: (dto: CreateChecklistDto) => workItemsRepository.createChecklist(workItemId, dto),
    onSuccess,
  });
  const toggleChecklist = useMutation({
    mutationFn: (vars: { checklistId: number; isCompleted: boolean }) =>
      workItemsRepository.toggleChecklist(vars.checklistId, vars.isCompleted),
    onSuccess,
  });
  const updateChecklistTitle = useMutation({
    mutationFn: (vars: { checklistId: number; dto: UpdateChecklistTitleDto }) =>
      workItemsRepository.updateChecklistTitle(vars.checklistId, vars.dto),
    onSuccess,
  });
  const deleteChecklist = useMutation({
    mutationFn: (checklistId: number) => workItemsRepository.deleteChecklist(checklistId),
    onSuccess,
  });

  return { createChecklist, toggleChecklist, updateChecklistTitle, deleteChecklist };
};

export const useDependencyMutations = (workItemId: number) => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  const onSuccess = () => invalidateWorkItemScope(qc, organisationId, workItemId);

  const createDependency = useMutation({
    mutationFn: (dto: CreateWorkItemDependencyDto) => {
      if (dto.successorItemId === workItemId) {
        return Promise.reject(new Error('A task cannot depend on itself.'));
      }
      return workItemsRepository.createDependency(workItemId, dto);
    },
    onSuccess,
  });
  const deleteDependency = useMutation({
    mutationFn: (dependencyId: number) => workItemsRepository.deleteDependency(dependencyId),
    onSuccess,
  });

  return { createDependency, deleteDependency };
};

export const useWorkItemCommentsQuery = (workItemId: number, enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  return useQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'workitem',
      workItemId,
      'comments',
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => workItemsRepository.getComments(workItemId),
    enabled: Boolean(enabled && organisationId && workItemId > 0),
  });
};

export const useAddWorkItemCommentMutation = (workItemId: number) => {
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (dto: AddWorkItemCommentRequest) => workItemsRepository.addComment(workItemId, dto),
    onSuccess: () => invalidateWorkItemScope(qc, organisationId, workItemId),
  });
};

export { createIdempotencyKey };
