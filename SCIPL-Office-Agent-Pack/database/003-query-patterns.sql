-- READ-ONLY REFERENCE EXAMPLES (commented). NOT a deployment migration.
-- Scope predicate MUST be constructed by trusted backend policy, not client-provided lists.
/*
-- A single server-scoped cohort shared with task list. @AllowedTaskIDs is a
-- server-generated table-valued parameter containing distinct authorized task IDs.
-- In production prefer directly applying an indexed policy predicate or a scoped query.
WITH Cohort AS (
 SELECT t.TaskID,s.Code,s.IsClosed
 FROM [Work].[Task] AS t
 JOIN [Work].[TaskStatusMaster] AS s ON s.TaskStatusMasterID=t.StatusID
 WHERE t.OrganisationID=@OrganisationID AND t.IsArchived=0
   AND t.AssignedAtUtc>=@FromUtc AND t.AssignedAtUtc<@ToExclusiveUtc
   AND EXISTS (SELECT 1 FROM @AllowedTaskIDs a WHERE a.TaskID=t.TaskID)
), Kpi AS (
 SELECT COUNT_BIG(*) AS Total,
 COALESCE(SUM(CONVERT(bigint,CASE WHEN IsClosed=0 THEN 1 ELSE 0 END)),0) AS [Open],
 COALESCE(SUM(CONVERT(bigint,CASE WHEN IsClosed=1 THEN 1 ELSE 0 END)),0) AS Closed,
 COALESCE(SUM(CONVERT(bigint,CASE WHEN Code='Hold' THEN 1 ELSE 0 END)),0) AS Hold,
 COALESCE(SUM(CONVERT(bigint,CASE WHEN Code='Reopened' THEN 1 ELSE 0 END)),0) AS Reopened
 FROM Cohort
)
SELECT *, COALESCE(CONVERT(int, ROUND(100.0*Closed/NULLIF(Total,0),0)),0) AS CompletionPercentage FROM Kpi;
*/
/*
-- Claim durable outbox rows, commit immediately, then process outside transaction.
-- Test locking hints against chosen database isolation / RCSI settings.
DECLARE @Now datetime2(3)=SYSUTCDATETIME(), @Lease uniqueidentifier=NEWID();
BEGIN TRANSACTION;
;WITH Claim AS (
 SELECT TOP (25) * FROM [System].[OutboxMessage] WITH (UPDLOCK,READPAST,ROWLOCK)
 WHERE ([State]='Pending' AND NextAttemptAtUtc<=@Now)
    OR ([State]='Processing' AND LeaseUntilUtc<=@Now)
 ORDER BY NextAttemptAtUtc,OutboxMessageID
)
UPDATE Claim SET [State]='Processing', LeaseToken=@Lease,
 LeaseUntilUtc=DATEADD(second,60,@Now),AttemptCount=AttemptCount+1
 OUTPUT inserted.OutboxMessageID,inserted.EventID,inserted.EventType,
 inserted.PayloadJson,inserted.LeaseToken;
COMMIT;
-- On success update only WHERE OutboxMessageID=@Id AND LeaseToken=@Lease
-- AND State='Processing'; clear lease, set CompletedAtUtc. Retry/backoff or dead-letter
-- similarly with same lease guard. Consumer processing must be idempotent.
*/
