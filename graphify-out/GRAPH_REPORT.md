# Graph Report - src  (2026-12-12)

## Corpus Check
- Corpus is ~43,751 words - fits in a single context window. You may not need a graph.

## Summary
- 699 nodes · 2896 edges · 27 communities (23 shown, 4 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25

## God Nodes (most connected - your core abstractions)
1. `AppError` - 159 edges
2. `Result` - 145 edges
3. `ok()` - 85 edges
4. `err()` - 82 edges
5. `getSupabaseClient()` - 52 edges
6. `mapPostgrestError()` - 37 edges
7. `Btn()` - 34 edges
8. `Profile` - 29 edges
9. `Finance()` - 29 edges
10. `App()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `PortalShell()` --calls--> `Sidebar()`  [EXTRACTED]
  App.tsx → presentation/components/Nav.tsx
- `App()` --calls--> `SplashScreen()`  [EXTRACTED]
  App.tsx → presentation/components/SplashScreen.tsx
- `App()` --calls--> `AdminUsersPage()`  [EXTRACTED]
  App.tsx → presentation/pages/AdminUsersPage.tsx
- `App()` --calls--> `Attendance()`  [EXTRACTED]
  App.tsx → presentation/pages/Attendance.jsx
- `App()` --calls--> `AttendanceReports()`  [EXTRACTED]
  App.tsx → presentation/pages/AttendanceReports.jsx

## Import Cycles
- None detected.

## Communities (27 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (42): IAdminService, IAuthService, AppError, err(), ok(), Result, AcademicGroup, GroupMember (+34 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (42): AuthSessionDTO, PaginatedResultDTO, PaginationDTO, AdminUser, AuthProviderInfo, ChangeEmailInput, ChangePasswordInput, EmailChangeResult (+34 more)

### Community 2 - "Community 2"
Cohesion: 0.19
Nodes (47): CollectionState, useLiveShared, useWide(), db, arabicDate(), currentMonth(), fmt(), LEVELS (+39 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (38): Evaluation, EvaluationCriterion, EvaluationScore, EvaluationTemplate, EvaluationPeriod, MONTHLY, WEEKLY, EvaluationTarget (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.18
Nodes (30): App(), PortalShell(), useAuthStore, Email, authService, homePathForRole(), AuthLayout(), AuthLayoutProps (+22 more)

### Community 5 - "Community 5"
Cohesion: 0.09
Nodes (35): useCollection(), DbBridge, GroupByOptions, WriteOptions, buildSeed(), COLLECTION_NAMES, CollectionName, collectionVersion() (+27 more)

### Community 6 - "Community 6"
Cohesion: 0.08
Nodes (27): attendanceTone(), shortDate(), permissionLabel(), BrandLockupProps, LogoMark(), LogoMarkProps, Wordmark(), WordmarkProps (+19 more)

### Community 7 - "Community 7"
Cohesion: 0.27
Nodes (23): barSvg(), chartSvg(), fmtDay(), fmtNum(), ganttDomain(), ganttSvg(), hbarSvg(), legend() (+15 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (13): ProfileRow, UserRoleDb, UserStatusDb, ApiErrorBody, AuthApiError, authApiUrl(), AppEnvConfig, env (+5 more)

### Community 9 - "Community 9"
Cohesion: 0.27
Nodes (6): MediaUploadRequest, MediaUploadResult, IUseCase, Err, Ok, CloudinaryUploadResponse

### Community 10 - "Community 10"
Cohesion: 0.25
Nodes (10): IMediaProviderRegistry, LessonAttachment, MediaAsset, MediaAssetType, AUDIO, IMAGE, VIDEO, MediaProviderName (+2 more)

### Community 11 - "Community 11"
Cohesion: 0.20
Nodes (4): IMediaProvider, CloudinaryMediaProvider, ExternalUrlMediaProvider, MediaProviderRegistry

### Community 12 - "Community 12"
Cohesion: 0.22
Nodes (9): MonthlyStat, Payment, PaymentStatus, CANCELLED, OVERDUE, PAID, PENDING, CreatePaymentInput (+1 more)

### Community 13 - "Community 13"
Cohesion: 0.13
Nodes (14): AvatarProps, BadgeProps, BadgeTone, BtnProps, BtnVariant, CardProps, EmptyStateProps, FieldProps (+6 more)

### Community 14 - "Community 14"
Cohesion: 0.18
Nodes (7): CATEGORIES, RECITERS, SURAHS, audio, Cover(), CREDITS, Library()

### Community 15 - "Community 15"
Cohesion: 0.27
Nodes (8): AuditLog, CreateAuditLogInput, IAuditLogRepository, mapAuditLogRow(), SupabaseAuditLogRepository, toRecordOrNull(), Json, TableRow

### Community 16 - "Community 16"
Cohesion: 0.23
Nodes (6): queryClient, queryKeys, rootElement, AppProviders(), AppProvidersProps, AuthProvider()

### Community 17 - "Community 17"
Cohesion: 0.17
Nodes (10): ErrorCode, CONFLICT, EMAIL_NOT_VERIFIED, EXTERNAL_SERVICE_ERROR, FORBIDDEN, NOT_FOUND, RATE_LIMITED, UNAUTHORIZED (+2 more)

### Community 18 - "Community 18"
Cohesion: 0.33
Nodes (9): AttendanceRecord, AttendanceSession, AttendanceStatus, ABSENT, EXCUSED, LATE, PRESENT, CreateAttendanceSessionInput (+1 more)

### Community 19 - "Community 19"
Cohesion: 0.24
Nodes (7): CaretIcon(), FAQS, HADITHS, LoginIcon(), MenuIcon(), StudentHome(), SUBJECTS

### Community 20 - "Community 20"
Cohesion: 0.27
Nodes (9): adminService, Select(), AdminUsersPage(), formatDate(), ROLE_OPTIONS, STATUS_LABEL, STATUS_OPTIONS, STATUS_TONE (+1 more)

### Community 21 - "Community 21"
Cohesion: 0.42
Nodes (5): IRealtimeService, RealtimeChangePayload, RealtimeEventType, UnsubscribeFn, SupabaseRealtimeService

### Community 22 - "Community 22"
Cohesion: 0.28
Nodes (6): Direction, Locale, UiState, useUiStore, AppShellLayout(), AppShellLayoutProps

## Knowledge Gaps
- **35 isolated node(s):** `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT` (+30 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 168 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppError` connect `Community 0` to `Community 1`, `Community 3`, `Community 8`, `Community 9`, `Community 10`, `Community 11`, `Community 12`, `Community 15`, `Community 17`, `Community 18`?**
  _High betweenness centrality (0.143) - this node is a cross-community bridge._
- **What connects `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND` to the rest of the system?**
  _35 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05507145346810736 - nodes in this community are weakly interconnected._
- **Why does `Result` connect `Community 0` to `Community 1`, `Community 3`, `Community 8`, `Community 9`, `Community 10`, `Community 11`, `Community 12`, `Community 15`, `Community 18`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.07204968944099378 - nodes in this community are weakly interconnected._
- **Why does `ok()` connect `Community 0` to `Community 1`, `Community 3`, `Community 8`, `Community 9`, `Community 10`, `Community 11`, `Community 15`, `Community 18`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.07215686274509804 - nodes in this community are weakly interconnected._