import { mockTransport } from '@/core/api/mockTransport';
import { mockDivisions } from '@/core/api/mockFixtures';

describe('Division Details & Attendance Engine (DASH-02 & ATT-01)', () => {
  it('contains valid division catalog and leadership information', () => {
    const divisions = mockTransport.listDivisions();
    expect(divisions.length).toBeGreaterThan(0);

    const firstDiv = divisions[0];
    expect(firstDiv.name).toBeDefined();
    expect(firstDiv.code).toBeDefined();
    expect(firstDiv.leader.name).toBeDefined();
    expect(firstDiv.leader.designation).toBeDefined();
    expect(firstDiv.peopleCount).toBeGreaterThan(0);
  });

  it('calculates division-scoped KPIs consistently', () => {
    const div = mockDivisions[0];
    expect(div.taskKpis.total).toBe(div.taskKpis.open + div.taskKpis.closed);
    expect(div.taskKpis.completionPercentage).toBe(
      Math.round((div.taskKpis.closed / div.taskKpis.total) * 100)
    );
  });

  it('provides mutually exclusive attendance status KPIs', () => {
    const attKpis = mockTransport.getAttendanceKpis();
    expect(attKpis.present).toBeGreaterThan(0);
    expect(attKpis.late).toBeGreaterThan(0);
    expect(attKpis.absent).toBeGreaterThan(0);
    expect(attKpis.leave).toBeGreaterThan(0);

    const totalCalculated =
      attKpis.present + attKpis.late + attKpis.absent + attKpis.leave + attKpis.off;
    expect(totalCalculated).toBe(1050);
  });

  it('filters attendance records by status correctly', () => {
    const allRecords = mockTransport.getAttendanceRecords();
    expect(allRecords.length).toBeGreaterThan(0);

    const lateRecords = mockTransport.getAttendanceRecords('Late');
    expect(lateRecords.every((r) => r.status === 'Late')).toBe(true);

    const presentRecords = mockTransport.getAttendanceRecords('Present');
    expect(presentRecords.every((r) => r.status === 'Present')).toBe(true);
  });
});
