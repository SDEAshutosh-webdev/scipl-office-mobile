import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChoiceChips } from '@/design-system/components/ChoiceChips';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useDivisionsQuery } from '@/features/divisions/hooks/useDivisions';
import { useCanCreateTask } from '@/features/tasks/hooks/useTaskRbacGuard';
import { useTranslation } from '@/i18n';
import { ScopedEmployeeSearchPicker } from '../components/ScopedEmployeeSearchPicker';

export const EmployeeDirectoryScreen: React.FC = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const canAssign = useCanCreateTask();
  const [divisionId, setDivisionId] = useState<string | undefined>();
  const { data: divisions = [] } = useDivisionsQuery();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <AppText variant="h1" weight="700">{t('org.employeesTitle')}</AppText>
          {canAssign ? (
            <AppButton
              label={`+ ${t('tasks.assignTask')}`}
              size="sm"
              onPress={() => navigation.navigate('AssignTask', {})}
            />
          ) : null}
        </View>
        {divisions.length > 1 ? (
          <ChoiceChips
            options={divisions}
            selectedId={divisionId}
            allLabel={t('home.allDivisions')}
            onSelect={setDivisionId}
          />
        ) : null}
      </View>
      <View style={styles.listWrap}>
        <ScopedEmployeeSearchPicker
          divisionId={divisionId}
          onPressEmployee={(emp) =>
            navigation.navigate('EmployeeDetail', {
              employeeId: emp.id,
              employeeCode: emp.employeeCode,
            })
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  header: { gap: 10, marginBottom: 10 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listWrap: { flex: 1 },
});
