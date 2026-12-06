import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  LayoutDashboard,
  Database,
  TrendingUp,
  Users,
  Target,
  Filter,
  MessageSquareText,
  Globe,
  Compass,
  FileSearch,
  Sparkles,
  Mail,
  Megaphone,
  Menu,
  X,
} from 'lucide-react';
import {
  CanonicalRecord,
  DashboardPayload,
  GlobalFilters,
  OpportunityWeights,
  SchemaMappingConfig,
  SourceId,
} from './lib/analytics/types';
import {
  applyGlobalFilters,
  DEFAULT_FILTERS,
  DEFAULT_OPPORTUNITY_WEIGHTS,
} from './lib/analytics/metricsEngine';
import {
  clearInMemoryAccessToken,
  getInMemoryAccessToken,
  initGoogleWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from './lib/firebaseAuth';
import { GlobalFilterBar } from './components/GlobalFilterBar';
import { EvidenceDrawer } from './components/EvidenceDrawer';
import {
  ExecutiveOverviewPage,
  HistoricalTrendsPage,
} from './components/OverviewAndTrendsPages';
import { SourcesAndQualityPage } from './components/SourcesAndQualityPage';
import {
  FunnelPaymentPage,
  NeedsPage,
  PersonasPage,
  VoiceOfCustomerPage,
} from './components/CustomersAndFunnelPages';
import {
  IranMarketPage,
  OpportunityRadarPage,
} from './components/MarketAndRadarPages';
import {
  AiAssistantPage,
  EvidenceExplorerPage,
} from './components/EvidenceAndAssistantPages';
import { EmailMarketingSheetPage } from './components/EmailMarketingSheetPage';
import { IntlContentIntelPage } from './components/IntlContentIntelPage';

type PageKey =
  | 'overview'
  | 'sources'
  | 'trends'
  | 'personas'
  | 'needs'
  | 'funnel'
  | 'voc'
  | 'market'
  | 'radar'
  | 'evidence'
  | 'marketing_sheet'
  | 'intl_content'
  | 'assistant';

const NAV_ITEMS: Array<{ key: PageKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'overview', label: 'نمای اجرایی', icon: LayoutDashboard },
  { key: 'sources', label: 'منابع و کیفیت داده', icon: Database },
  { key: 'trends', label: 'روندهای ۳ دوره', icon: TrendingUp },
  { key: 'personas', label: 'پرسوناهای مشتری', icon: Users },
  { key: 'needs', label: 'نیازها و چالش‌ها', icon: Target },
  { key: 'funnel', label: 'قیف و پرداخت', icon: Filter },
  { key: 'voc', label: 'صدای مشتری', icon: MessageSquareText },
  { key: 'market', label: 'بازار ایران', icon: Globe },
  { key: 'radar', label: 'رادار فرصت و Track A/B', icon: Compass },
  { key: 'evidence', label: 'کاوشگر شواهد', icon: FileSearch },
  { key: 'marketing_sheet', label: 'شیت ایمیل مارکتینگ', icon: Mail },
  { key: 'intl_content', label: 'محتوای بین‌الملل و API', icon: Megaphone },
  { key: 'assistant', label: 'دستیار هوشمند', icon: Sparkles },
];

const PAGES_WITH_GLOBAL_FILTER = new Set<PageKey>([
  'overview',
  'trends',
  'personas',
  'needs',
  'funnel',
  'voc',
  'radar',
  'evidence',
]);

export default function App() {
  const [payload, setPayload] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<PageKey>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [weights, setWeights] = useState<OpportunityWeights>(DEFAULT_OPPORTUNITY_WEIGHTS);
  const [selectedRecord, setSelectedRecord] = useState<CanonicalRecord | null>(null);

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasAccessToken, setHasAccessToken] = useState(false);
  const [sheetUrlDrafts, setSheetUrlDrafts] = useState<{ crm1: string; crm2: string; crm3: string }>({
    crm1: '',
    crm2: '',
    crm3: '',
  });

  useEffect(() => {
    const unsub = initGoogleWorkspaceAuth(
      (user) => {
        setGoogleUser(user);
        setHasAccessToken(Boolean(getInMemoryAccessToken()));
      },
      (user) => {
        setGoogleUser(user);
        setHasAccessToken(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/dashboard');
        if (!res.ok) throw new Error('دریافت داده‌های داشبورد ناموفق بود.');
        const data = (await res.json()) as DashboardPayload;
        if (active) {
          setPayload(data);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'خطای بارگذاری');
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredRecords = useMemo(() => {
    if (!payload) return [];
    return applyGlobalFilters(payload.records, filters);
  }, [payload, filters]);

  const handleGoogleSignIn = async () => {
    const res = await signInWithGoogleWorkspace();
    setGoogleUser(res.user);
    setHasAccessToken(true);
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setHasAccessToken(false);
  };

  const handleSyncGoogleSheets = async (urls: { crm1: string; crm2: string; crm3: string }) => {
    const token = getInMemoryAccessToken();
    if (!token) {
      setHasAccessToken(false);
      throw new Error('ابتدا با دکمه Sign in with Google وارد شوید.');
    }
    const resp = await fetch('/api/sources/sync-google-sheets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ urls }),
    });
    const data = await resp.json();
    if (resp.status === 401) {
      clearInMemoryAccessToken();
      setHasAccessToken(false);
    }
    if (!resp.ok) throw new Error(data.error || 'خطا در همگام‌سازی Google Sheets');
    const nextPayload = data as DashboardPayload;
    setPayload(nextPayload);
    setSheetUrlDrafts(nextPayload.sheetUrls);
  };

  const handleListDriveSheets = async (): Promise<
    Array<{ id: string; name: string; modifiedTime?: string; webViewLink?: string }>
  > => {
    const token = getInMemoryAccessToken();
    if (!token) {
      setHasAccessToken(false);
      throw new Error('ابتدا با دکمه Sign in with Google وارد شوید.');
    }
    const resp = await fetch('/api/sources/drive-sheets', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    if (resp.status === 401) {
      clearInMemoryAccessToken();
      setHasAccessToken(false);
    }
    if (!resp.ok) throw new Error(data.error || 'خطا در دریافت فهرست شیت‌های Google Drive');
    return data.files ?? [];
  };

  const handleUploadCrmFile = async (sourceId: SourceId, file: File) => {
    const isXlsx = /\.xlsx?$/i.test(file.name);
    let bodyPayload: Record<string, string>;
    if (isXlsx) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      bodyPayload = {
        sourceId,
        fileName: file.name,
        fileType: 'xlsx',
        contentBase64: btoa(binary),
      };
    } else {
      const rawText = await file.text();
      bodyPayload = {
        sourceId,
        fileName: file.name,
        fileType: 'csv',
        rawText,
      };
    }

    const resp = await fetch('/api/sources/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'خطا در آپلود فایل CRM');
    setPayload(data as DashboardPayload);
  };

  const handleUploadMarketFile = async (file: File) => {
    const rawText = await file.text();
    const resp = await fetch('/api/market/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText, fileName: file.name }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'خطا در بارگذاری پژوهش بازار');
    setPayload(data as DashboardPayload);
  };

  const handleUpdateMapping = async (mapping: SchemaMappingConfig) => {
    const resp = await fetch('/api/mapping/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mapping),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'خطا در به‌روزرسانی نگاشت');
    setPayload(data as DashboardPayload);
  };

  const handleClearData = async (mode: 'empty' | 'reset_snapshot') => {
    const resp = await fetch('/api/sources/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'خطا در پاک‌سازی کش');
    const nextPayload = data as DashboardPayload;
    setPayload(nextPayload);
    setSheetUrlDrafts(nextPayload.sheetUrls);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-sm text-slate-700">
          در حال بارگذاری و نرمال‌سازی داده‌های CRM و پژوهش بازار ایران...
        </div>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="rounded-xl border border-rose-200 bg-white px-6 py-5 text-sm text-rose-800">
          {error || 'خطا در راه‌اندازی داشبورد'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-hidden">
      {/* Top Bar (3-zone contract: Wordmark — Quick Links — Primary Action) */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 h-14 flex items-center justify-between gap-3 md:gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="باز کردن منوی ناوبری"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setActivePage('overview')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            GoalEarn Intelligence
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setActivePage('overview')}
            className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'overview' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            نمای اجرایی
          </button>
          <button
            type="button"
            onClick={() => setActivePage('trends')}
            className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'trends' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            روند ۳ دوره
          </button>
          <button
            type="button"
            onClick={() => setActivePage('market')}
            className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'market' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            بازار ایران
          </button>
          <button
            type="button"
            onClick={() => setActivePage('radar')}
            className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'radar' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            رادار فرصت‌ها
          </button>
          <button
            type="button"
            onClick={() => setActivePage('marketing_sheet')}
            className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'marketing_sheet' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            شیت ایمیل مارکتینگ
          </button>
          <button
            type="button"
            onClick={() => setActivePage('intl_content')}
            className={`hover:text-slate-900 whitespace-nowrap shrink-0 ${
              activePage === 'intl_content' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            محتوای بین‌الملل و API
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setActivePage('sources')}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            اتصال Google Sheets
          </button>
        </div>
      </header>

      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        {/* Sidebar Navigation (Desktop fixed 250px + Mobile drawer) */}
        <aside
          aria-label="منوی اصلی صفحات تحلیل"
          className={`no-print ${
            mobileMenuOpen ? 'fixed inset-y-14 right-0 z-40 block w-64 shadow-lg' : 'hidden'
          } lg:block lg:w-64 shrink-0 bg-white border-l border-slate-200 p-3 overflow-y-auto`}
        >
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActivePage(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 lg:p-6 space-y-6">
          {PAGES_WITH_GLOBAL_FILTER.has(activePage) && (
            <GlobalFilterBar
              filters={filters}
              onChange={setFilters}
              onReset={() => setFilters(DEFAULT_FILTERS)}
              totalCount={payload.records.length}
              filteredCount={filteredRecords.length}
              inventory={payload.inventory}
              filteredRecords={filteredRecords}
            />
          )}

          {activePage === 'overview' && (
            <ExecutiveOverviewPage
              payload={payload}
              filteredRecords={filteredRecords}
              weights={weights}
              onSelectRecord={setSelectedRecord}
              onNavigate={(k) => setActivePage(k as PageKey)}
            />
          )}

          {activePage === 'sources' && (
            <SourcesAndQualityPage
              payload={payload}
              googleUser={googleUser}
              hasAccessToken={hasAccessToken}
              sheetUrls={sheetUrlDrafts}
              onChangeSheetUrls={setSheetUrlDrafts}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleSignOut={handleGoogleSignOut}
              onListDriveSheets={handleListDriveSheets}
              onSyncGoogleSheets={handleSyncGoogleSheets}
              onUploadCrmFile={handleUploadCrmFile}
              onUploadMarketFile={handleUploadMarketFile}
              onUpdateMapping={handleUpdateMapping}
              onClearData={handleClearData}
            />
          )}

          {activePage === 'trends' && (
            <HistoricalTrendsPage filteredRecords={filteredRecords} payload={payload} />
          )}

          {activePage === 'personas' && (
            <PersonasPage filteredRecords={filteredRecords} onSelectRecord={setSelectedRecord} />
          )}

          {activePage === 'needs' && (
            <NeedsPage filteredRecords={filteredRecords} onSelectRecord={setSelectedRecord} />
          )}

          {activePage === 'funnel' && (
            <FunnelPaymentPage filteredRecords={filteredRecords} onSelectRecord={setSelectedRecord} />
          )}

          {activePage === 'voc' && (
            <VoiceOfCustomerPage filteredRecords={filteredRecords} onSelectRecord={setSelectedRecord} />
          )}

          {activePage === 'market' && <IranMarketPage payload={payload} />}

          {activePage === 'radar' && (
            <OpportunityRadarPage
              payload={payload}
              filteredRecords={filteredRecords}
              weights={weights}
              onChangeWeights={setWeights}
            />
          )}

          {activePage === 'evidence' && (
            <EvidenceExplorerPage
              payload={payload}
              filteredRecords={filteredRecords}
              onSelectRecord={setSelectedRecord}
            />
          )}

          {activePage === 'marketing_sheet' && (
            <EmailMarketingSheetPage
              activeVersionId={payload.activeSnapshot.versionId}
              onNavigateSources={() => setActivePage('sources')}
            />
          )}

          {activePage === 'intl_content' && (
            <IntlContentIntelPage activeVersionId={payload.activeSnapshot.versionId} />
          )}

          {activePage === 'assistant' && (
            <AiAssistantPage filters={filters} filteredCount={filteredRecords.length} />
          )}
        </main>
      </div>

      <EvidenceDrawer record={selectedRecord} onClose={() => setSelectedRecord(null)} />
    </div>
  );
}
