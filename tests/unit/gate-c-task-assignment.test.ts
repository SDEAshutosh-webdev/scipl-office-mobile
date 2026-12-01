import { attachmentService } from '@/engines/attachments/attachment.service';
import { AttachmentItem } from '@/design-system/components/AttachmentList';
import { mockTransport } from '@/core/api/mockTransport';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('Gate C — Task Assignment Experience Safeguards', () => {
  it('blocks submitting local-only attachments without verified serverAttachmentId', () => {
    const localOnly: AttachmentItem[] = [
      {
        id: 'att_local_1',
        name: 'site-photo.jpg',
        sizeBytes: 2048,
        mimeType: 'image/jpeg',
        scanStatus: 'PendingScan',
      },
    ];

    expect(() => attachmentService.getSubmittableServerAttachmentIds(localOnly)).toThrow();
  });

  it('creates a single task and bulk tasks cleanly in mockTransport', () => {
    const single = mockTransport.createTask(
      {
        title: 'Gate C Single Task',
        description: 'Inspect Ward 12 culvert',
        priority: 'High',
        dueAtUtc: '2026-12-03T18:00:00.000Z',
        recipient: { employeeId: 'emp_101', divisionId: '1' },
      },
      MD_TEST_AUTH_CONTEXT
    );
    expect(single.title).toBe('Gate C Single Task');
    expect(single.priority).toBe('High');

    const bulk = mockTransport.bulkCreateTasks(
      {
        title: 'Gate C Multi-Recipient Task',
        description: 'Safety briefing',
        priority: 'Normal',
        dueAtUtc: '2026-12-05T18:00:00.000Z',
        recipients: [
          { employeeId: 'emp_101', divisionId: '1' },
          { employeeId: 'emp_102', divisionId: '3' },
        ],
      },
      MD_TEST_AUTH_CONTEXT
    );
    expect(bulk).toHaveLength(2);
    expect(bulk[0].assignedTo.id).toBe('emp_101');
    expect(bulk[1].assignedTo.id).toBe('emp_102');
  });
});
