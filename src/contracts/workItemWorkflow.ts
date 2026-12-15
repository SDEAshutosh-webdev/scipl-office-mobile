export interface UpdateProgressDto {
  actualHours?: number | null;
  completedQuantity?: number | null;
}

export interface SubmitToLeadDto {
  comment?: string | null;
}

export interface RejectLeadReviewDto {
  reason?: string | null;
}

export interface ForwardToTesterDto {
  testerUserId: number;
  comment?: string | null;
}

export interface ReopenTaskDto {
  reopenReason?: string | null;
  comment?: string | null;
}

export interface CompleteTaskDto {
  comment?: string | null;
}

export interface CloseTaskDto {
  comment?: string | null;
}
