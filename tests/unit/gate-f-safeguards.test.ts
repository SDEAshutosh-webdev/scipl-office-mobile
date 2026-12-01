import { attachmentService } from '@/engines/attachments/attachment.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';

describe('Gate F — Preserved Engineering Safeguards', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    attachmentService.clear();
  });

  it('detects missing attachment via native existence check even after process restart (empty deletedUris)', async () => {
    attachmentService.clear();
    const missingUri = 'file:///data/user/0/com.sciploffice/files/attachments/deleted-before-restart.jpg';
    jest.spyOn(attachmentAdapter, 'privateFileExists').mockResolvedValue(false);

    const exists = await attachmentService.verifyAttachmentExists(missingUri);
    expect(exists).toBe(false);
    expect(attachmentService.isFileDeletedOrPendingDeletion(missingUri)).toBe(true);
  });

  it('allows attachment when native existence check confirms file is present', async () => {
    attachmentService.clear();
    const presentUri = 'file:///data/user/0/com.sciploffice/files/attachments/present.jpg';
    jest.spyOn(attachmentAdapter, 'privateFileExists').mockResolvedValue(true);

    const exists = await attachmentService.verifyAttachmentExists(presentUri);
    expect(exists).toBe(true);
  });
});
