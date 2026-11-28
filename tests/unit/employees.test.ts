import { appConfig } from '@/core/config';
import { employeeRepository } from '@/features/employees/repositories/employee.repository';

describe('Employee Repository & Directory Tests', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(() => {
    appConfig.useMockApi = true;
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  it('lists all mock employees', async () => {
    const employees = await employeeRepository.getEmployees();
    expect(employees.length).toBeGreaterThan(0);
    expect(employees[0]).toHaveProperty('employeeCode');
    expect(employees[0]).toHaveProperty('todayAttendance');
  });

  it('filters employees by search query (name, code, or division)', async () => {
    const results = await employeeRepository.getEmployees({ query: 'Mahesh' });
    expect(results.length).toBe(1);
    expect(results[0].name).toBe('Mahesh Gaikwad');

    const codeResults = await employeeRepository.getEmployees({ query: 'SC-102' });
    expect(codeResults.length).toBe(1);
    expect(codeResults[0].employeeCode).toBe('SC-102');
  });

  it('filters employees by attendance status', async () => {
    const presentList = await employeeRepository.getEmployees({ status: 'Present' });
    expect(presentList.length).toBeGreaterThan(0);
    presentList.forEach((e) => expect(e.todayAttendance).toBe('Present'));
  });

  it('retrieves employee by ID', async () => {
    const emp = await employeeRepository.getEmployeeById('emp_101');
    expect(emp).toBeDefined();
    expect(emp?.name).toBe('Mahesh Gaikwad');
    expect(emp?.divisionName).toBe('Ward Infrastructure & Civil');
  });
});
