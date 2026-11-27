# Design system and shared component catalogue

Use existing V51 base palette as reference (actual V51 first CSS lines inspected): background #FBFAF7, ink #22231F, muted #696B65, line #E8E6DF, green #24674C, red #A74432, blue #254E73. Other values in design-tokens.json are proposed refinements, not exact extraction. Warm-neutral, professional, compact iOS-style app, green primary, calm illustrations, consistent cards. No glossy gradients, excessive shadows, overdecorated dashboard or huge text. Dark mode and additional theme presets use semantic tokens, not separate screens. Validate contrast in all states; font scaling supported (no blanket disable). Choose licensed system fonts; Marathi fallback must render correctly. Use native SafeAreaView, platform typography, appropriate hit targets (44pt iOS, 48dp Android), accessibility labels/roles/state and dynamic type; compact KPI cells may need accessible reflow or hit slop without overlap. Do not force one row when accessibility scaling makes it unreadable.

## Layer hierarchy
1. Tokens: colors, type scale, spacing, radius, border, elevation, motion, icon sizes, safe area, semantic statuses.
2. Primitives: AppText, Box, Stack, Row, AppButton, AppIconButton, AppPressable, AppImage, AppIcon, Divider, Badge, ProgressBar, Spacer. Typed variants/size/disabled/loading; no feature-specific data. Text contrast and press feedback consistent.
3. Components: generic reusable combinations; see catalogue.
4. Layouts and forms: safe area, keyboard, scrolling, headers, section spacing, validation, bottom sheet behavior.
5. Business feature components: task/employee/division cards and specific data; compose shared pieces. Do not put business logic into primitives.

## Component contracts (proposed TS interface shape)
| Component | Main inputs | Behavior |
|---|---|---|
| AppButton | variant primary/secondary/ghost/danger; size; loading; disabled; icon; label; onPress | Accessible, no double tap during async, shared press feedback |
| AppText | variant title/section/body/label/caption; tone; weight | Scale and wrap, semantic color |
| AppPressable | disabled, hitSlop, accessibilityLabel, onPress | Reduce motion, optional feedback selection |
| KpiStrip | items[{key,label,value,tone,onPress,accessibilityLabel}], compact | Six task cells one row at normal size; shared attendance variant, adaptive |
| PeriodSelector | preset, range, onChange, onOpenCalendar | Today/Week/Month, calendar same height, controlled |
| SearchBar | value, onChange, placeholder, micAction, clear | Inline mic/clear, debounce outside component, 1 input |
| SectionHeader | title, count?, actionLabel?, onAction? | Compact baseline aligned, no duplicate headings |
| HorizontalCardList | items, keyExtractor, renderItem, onEndReached | Horizontal scroll, virtualize as needed, maintain position |
| InfoGrid | fields[{label,value,action?}], columns | Compact metadata, text wrap, accessible link |
| SegmentedTabs | tabs[{key,label,icon,count}], activeKey,onChange | Underline style, preserved selected tab, responsive |
| StatusBadge | semantic status/tone/label | Not color-only, consistent mapping |
| AttachmentList | files, preview/download callbacks | Safe file types, loading/error, actual bytes not placeholders |
| BottomSheet | title, content, onDismiss, snapPoints | Native gestures, keyboard, safe-area, back handling |
| ConfirmDialog | title, summary, confirmLabel, destructive, onConfirm | Explicit review for risky actions, loading guard |
| EmptyState / ErrorState | title, description, action, mascotMood | Distinguish no data vs unavailable vs forbidden |
| Skeleton / QueryBoundary | state, children, retry | Keep cached content visible while refreshing |
| Toast | event ID, severity, message, optional action, dismissal | Nonblocking, queued/deduped, a11y announce, no duplicate toast |
| SettingsRow | icon,title,subtitle,status,control,onPress | 44/48 minimum, aligned status, collapse advanced details |
| Avatar | person name, photo, size, presence | Initials fallback; not identify person by color |
| PersonPicker | search, scope choices, selection, paging | Business pattern in employee feature, reuse form controls |

## Layouts
ScreenLayout (safe area, header, keyboard-aware scrolling or virtualized child, content padding); DashboardLayout (widget registry, compact gaps); DetailLayout (header summary, tabs, content, optional action bar); ListLayout (filters/search, list, skeleton/empty/error, refresh/paging); FormLayout (scroll, keyboard, sticky primary footer, validation focus); SettingsLayout (grouped rows); BottomSheetLayout; AuthLayout (OTP). Avoid nested vertical scrolls with virtualized lists; use ListHeaderComponent or one list per tab. No unconditional full-screen spinner on each query refresh.

## Form system
FormProvider wrapping RHF, FormTextInput, FormTextArea, FormSelect, FormMultiSelect, FormDatePicker, FormTimePicker, FormSearchSelect, FormSwitch, FormAttachmentPicker, FormVoiceRecorder, FormError, FormFooter. Controlled field + accessible label, error, required marker, disabled/loading; `Controller` for custom fields. Zod schemas live inside feature; server validation authoritative, map 400/422 errors to fields. Assign task form conditional recurrence, recipient contexts, due/duration validation; preserve draft; unsaved changes confirmation; bulk review; no hardcoded screen-specific inputs. Date picker uses business timezone conversion. Use i18n keys, not inline copy in JSX.

## Business components by feature
Dashboard: QuickAssignmentWidget, TaskKpiWidget, DailySummaryWidget, AttendanceWidget, DivisionWidget, TeamWidget, ProjectWidget, PeopleWidget, NeedsAttentionWidget, QuickAccessWidget. Typed registry of supported widget keys, capability predicate and data selector; preferences only reorder permitted optional widgets.
Organisation: DivisionCard (large Home / compact catalogue), TeamCard, ProjectCard, LeaderCard, EmployeeCard, ManagerInlinePanel (Tasks/Teams/People), MembershipChip, RoleSwitcher. Task: TaskCard, TaskSummaryCard, TaskActionBar, TaskTimeline, TaskComments, TaskAttachments, TaskScheduleFields, AssignmentReview, TaskFilterSheet. Attendance: AttendanceKpiStrip, AttendanceRecordRow, AttendanceFilterSheet, EmployeeAttendanceHistory. Admin: MatrixList, RoleEditor, GrantReview, MemberPicker, OnboardingForm. Profile: SettingsGroup, HomeOrderEditor, DeviceUnlockRow, FeedbackPreferences, PermissionRow. Auth: MobileLoginForm, OtpForm, AppLockScreen. Notifications: NotificationRow, QuickApprovalAction, UnreadBadge.

## Component documentation and change process
Each component has a story/playground case for default/disabled/loading/empty/error/long Marathi labels/dark mode/large text/narrow width. Visual regression snapshots on representative phones and tablet. A shared primitive API change requires affected story and feature test checks; use additive variants rather than breaking props. Enforce no raw color constants in feature UI, no local Button duplicates. Tests for screen reader labels, focus and reduced motion. No hardcoded numeric spacing outside tokens unless documented layout constraint.
