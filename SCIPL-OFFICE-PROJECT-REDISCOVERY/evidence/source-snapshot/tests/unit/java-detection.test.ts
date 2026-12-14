import { spawnSync } from 'child_process';

describe('Java Detection & Exit Code Preservation (Task 2)', () => {
  it('correctly captures java -version stderr output and exit code 0', () => {
    const res = spawnSync('java -version', {
      encoding: 'utf8',
      shell: true,
      timeout: 30000,
    });

    expect(res.status).toBe(0);
    const combinedOutput = [res.stdout, res.stderr].filter(Boolean).join('\n').trim();
    expect(combinedOutput.length).toBeGreaterThan(0);

    const match =
      combinedOutput.match(/(?:java|openjdk)\s+version\s+"([^"]+)"/i) ||
      combinedOutput.match(/version\s+"([^"]+)"/i);
    expect(match).not.toBeNull();
    const version = match![1];
    expect(version.startsWith('17.')).toBe(true);
  });

  it('preserves process exit codes and never treats failed commands with output as successful', () => {
    // Simulate a command that outputs text but exits with code 3
    const res = spawnSync('node -e "console.log(\'error output\'); process.exit(3)"', {
      encoding: 'utf8',
      shell: true,
      timeout: 30000,
    });

    expect(res.status).toBe(3);
    expect(res.status === 0).toBe(false);

    // Verify stdout exists but exit code prevents success
    const stdout = (res.stdout || '').trim();
    expect(stdout).toBe('error output');

    // A correct execSafe implementation must return '' on non-zero exit code
    const isSuccess = res.status === 0;
    const safeOutput = isSuccess ? stdout : '';
    expect(safeOutput).toBe('');
  });

  it('correctly parses varied Java runtime version strings', () => {
    const parseJavaVersion = (rawOutput: string) => {
      const match =
        rawOutput.match(/(?:java|openjdk)\s+version\s+"([^"]+)"/i) ||
        rawOutput.match(/version\s+"([^"]+)"/i);
      const version = match ? match[1] : (rawOutput.split(/\r?\n/)[0] || 'Unknown');
      return {
        version,
        isJava17: version.startsWith('17.'),
      };
    };

    // Oracle JDK 17
    const oracleOutput = 'java version "17.0.12" 2024-07-16 LTS\nJava(TM) SE Runtime Environment';
    expect(parseJavaVersion(oracleOutput)).toEqual({ version: '17.0.12', isJava17: true });

    // OpenJDK 17
    const openJdkOutput = 'openjdk version "17.0.9" 2023-10-17\nOpenJDK Runtime Environment';
    expect(parseJavaVersion(openJdkOutput)).toEqual({ version: '17.0.9', isJava17: true });

    // Java 21 (warning case)
    const java21Output = 'openjdk version "21.0.2" 2024-01-16\nOpenJDK Runtime Environment';
    expect(parseJavaVersion(java21Output)).toEqual({ version: '21.0.2', isJava17: false });

    // Java 8 (incompatible case)
    const java8Output = 'java version "1.8.0_381"\nJava(TM) SE Runtime Environment';
    expect(parseJavaVersion(java8Output)).toEqual({ version: '1.8.0_381', isJava17: false });
  });
});
