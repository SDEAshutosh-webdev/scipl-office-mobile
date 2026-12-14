import { linkingConfig } from '@/navigation/linking.config';

describe('React Navigation Linking Configuration', () => {
  it('defines valid deep linking prefixes for SCIPL Office', () => {
    expect(linkingConfig.prefixes).toContain('sciploffice://');
    expect(linkingConfig.prefixes).toContain('https://office.scipl.com');
  });

  it('contains expected route path configurations', () => {
    const screens = linkingConfig.config?.screens as any;
    expect(screens).toBeDefined();
    expect(screens.Auth).toBeDefined();
    expect(screens.Main).toBeDefined();
    expect(screens.Main.screens.HomeTab.screens.Home).toBe('home');
    expect(screens.Main.screens.TasksTab.screens.TaskList).toBe('tasks');
  });
});
