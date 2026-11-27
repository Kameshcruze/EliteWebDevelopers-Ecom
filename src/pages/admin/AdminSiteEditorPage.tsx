import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, GripVertical, Lock, ArrowUp, ArrowDown } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useStore } from '../../context/StoreContext';
import type { HeroSlide, HomepageSection, SiteMenu, SitePage, SiteSettings } from '../../types';

const EDITOR_TABS = [
  { key: 'branding', label: 'Branding' },
  { key: 'homepage', label: 'Homepage' },
  { key: 'menus', label: 'Menus' },
  { key: 'pages', label: 'Pages' },
  { key: 'seo', label: 'SEO' },
  { key: 'contact', label: 'Contact' },
] as const;

type EditorTab = (typeof EDITOR_TABS)[number]['key'];

export function AdminSiteEditorPage() {
  const {
    settings,
    sections,
    menus,
    pages,
    hasEditorPasswordConfigured,
    editorUnlocked,
    editorMinutesLeft,
    unlockEditor,
    lockEditor,
    touchEditorActivity,
    updateSettings,
    updateSections,
    updateMenus,
    updatePage,
  } = useStore();
  const navigate = useNavigate();

  // Lock screen state
  const [lockPassword, setLockPassword] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  // Active editor state (drafts published on Publish)
  const [activeTab, setActiveTab] = useState<EditorTab>('homepage');
  const [draftSections, setDraftSections] = useState<HomepageSection[]>(sections);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(sections[0]?.id || 'sec-hero');
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);
  const [draftMenus, setDraftMenus] = useState<SiteMenu[]>(menus);
  const [selectedPageSlug, setSelectedPageSlug] = useState<string>(pages[0]?.slug || 'about');
  const [draftPages, setDraftPages] = useState<SitePage[]>(pages);
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'tablet' | 'desktop'>('desktop');
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    setUnlocking(true);
    try {
      const res = await unlockEditor(lockPassword);
      if (!res.ok) {
        setLockError(res.error || 'Incorrect editor password.');
        return;
      }
      setLockPassword('');
      setDraftSections(sections);
      setDraftSettings(settings);
      setDraftMenus(menus);
      setDraftPages(pages);
    } finally {
      setUnlocking(false);
    }
  };

  // LOCKED STATE (Matches Screenshot 5)
  if (!editorUnlocked) {
    return (
      <AdminLayout title="Site Editor" hideChromeOnMobile>
        <div className="min-h-[72vh] flex flex-col">
          <div className="lg:hidden mb-4">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              aria-label="Back to dashboard"
              className="w-[44px] h-[44px] -ml-2 flex items-center justify-center text-[var(--ink)] cursor-pointer"
            >
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center max-w-[400px] w-full mx-auto text-center py-8">
            <Lock size={40} strokeWidth={2} className="text-[var(--primary)] mb-5" />
            <h2 className="text-[28px] font-bold text-[var(--ink)]">Site Editor is locked</h2>
            <p className="mt-2 text-[15px] text-[var(--muted)] leading-relaxed">
              {hasEditorPasswordConfigured
                ? 'Enter the editor password to change your website content.'
                : 'Set an editor password (at least 6 characters) to unlock and protect your website content.'}
            </p>

            <form onSubmit={handleUnlock} className="w-full mt-7 text-left space-y-4">
              <div>
                <label htmlFor="editor-lock-pw" className="ds-label">
                  Editor password
                </label>
                <input
                  id="editor-lock-pw"
                  type="password"
                  value={lockPassword}
                  onChange={(e) => setLockPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="ds-input"
                />
              </div>

              {lockError && <p className="text-[13px] text-[#9E2424] font-medium">{lockError}</p>}

              <button type="submit" disabled={unlocking} className="ds-btn-primary w-full">
                {unlocking ? 'Unlocking...' : 'Unlock editor'}
              </button>
            </form>

            <p className="mt-5 text-[13px] text-[var(--muted)] leading-relaxed">
              Locks again after 15 minutes of inactivity. Only Owner and Editor roles can unlock.
            </p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  // UNLOCKED SITE EDITOR (Matches Screenshots 6, 7, 8)
  const activeSection =
    draftSections.find((s) => s.id === selectedSectionId) || draftSections[0];

  const updateSelectedSectionConfig = (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => {
    touchEditorActivity();
    setDraftSections((prev) =>
      prev.map((s) => (s.id === activeSection.id ? { ...s, config: updater(s.config) } : s))
    );
  };

  const toggleSection = (id: string, enabled: boolean) => {
    touchEditorActivity();
    setDraftSections((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftSections.length) return;
    touchEditorActivity();
    const copy = [...draftSections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setDraftSections(copy.map((s, idx) => ({ ...s, sort_order: idx + 1 })));
  };

  const handleDropSection = (dropIndex: number) => {
    if (dragIdx === null || dragIdx === dropIndex) return;
    touchEditorActivity();
    const copy = [...draftSections];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(dropIndex, 0, moved);
    setDraftSections(copy.map((s, idx) => ({ ...s, sort_order: idx + 1 })));
    setDragIdx(null);
  };

  const handleAddSection = () => {
    touchEditorActivity();
    const newSec: HomepageSection = {
      id: `sec-offer-${Date.now()}`,
      type: 'offer_banner',
      label: 'Promo banner',
      enabled: true,
      sort_order: draftSections.length + 1,
      config: {
        headline: '[Offer headline]',
        details: '[Offer details, code or deadline]',
        button_label: 'Claim offer',
        button_link: '/shop',
        image_url: null,
      },
    };
    setDraftSections((prev) => [...prev, newSec]);
    setSelectedSectionId(newSec.id);
  };

  const handleHeroImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        updateSelectedSectionConfig((cfg) => {
          const slides = (cfg.slides as HeroSlide[] | undefined) || [];
          if (slides.length > 0) {
            const nextSlides = [...slides];
            nextSlides[0] = { ...nextSlides[0], image_url: dataUrl };
            return { ...cfg, slides: nextSlides };
          }
          return { ...cfg, image_url: dataUrl };
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePublish = async () => {
    touchEditorActivity();
    await updateSections(draftSections, `updated ${activeSection?.label || 'Homepage'}`);
    await updateSettings(draftSettings);
    await updateMenus(draftMenus);
    for (const p of draftPages) {
      await updatePage(p);
    }
    setPublishNotice('Changes published to your live storefront.');
    window.setTimeout(() => setPublishNotice(null), 2500);
  };

  const renderSectionEditForm = (sec: HomepageSection, idPrefix: 'mobile' | 'desktop') => {
    if (sec.type === 'hero') {
      const slides = (sec.config.slides as HeroSlide[] | undefined) || [
        {
          id: 's1',
          headline: '[Headline for your business]',
          supporting_text: '[One line about your products or offer.]',
          button_label: 'Shop now',
          button_link: '/shop',
          image_url: null,
        },
      ];
      const slide = slides[0];
      const updateSlideField = (field: keyof HeroSlide, val: string) => {
        updateSelectedSectionConfig((cfg) => {
          const current = (cfg.slides as HeroSlide[] | undefined) || slides;
          const next = [...current];
          next[0] = { ...next[0], [field]: val };
          return { ...cfg, slides: next };
        });
      };

      return (
        <div className="space-y-4">
          <div>
            <label htmlFor={`${idPrefix}-ed-hero-headline`} className="ds-label">
              Headline
            </label>
            <input
              id={`${idPrefix}-ed-hero-headline`}
              type="text"
              value={slide.headline}
              onChange={(e) => updateSlideField('headline', e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-ed-hero-sub`} className="ds-label">
              Supporting text
            </label>
            <input
              id={`${idPrefix}-ed-hero-sub`}
              type="text"
              value={slide.supporting_text}
              onChange={(e) => updateSlideField('supporting_text', e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-ed-hero-btn`} className="ds-label">
              Button label
            </label>
            <input
              id={`${idPrefix}-ed-hero-btn`}
              type="text"
              value={slide.button_label}
              onChange={(e) => updateSlideField('button_label', e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-ed-hero-link`} className="ds-label">
              Button link
            </label>
            <input
              id={`${idPrefix}-ed-hero-link`}
              type="text"
              value={slide.button_link}
              onChange={(e) => updateSlideField('button_link', e.target.value)}
              className="ds-input"
            />
          </div>
          <div>
            <input
              ref={heroFileRef}
              type="file"
              accept="image/*"
              onChange={handleHeroImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => heroFileRef.current?.click()}
              className="w-full min-h-[112px] rounded-[12px] border-[1.5px] border-dashed border-[var(--input-border)] bg-[var(--bg)] hover:border-[var(--primary)] flex items-center justify-center p-4 text-[13px] font-medium text-[var(--muted)] cursor-pointer"
            >
              {slide.image_url ? 'Hero image uploaded — click to replace' : 'Drop hero image or browse'}
            </button>
          </div>
        </div>
      );
    }

    if (sec.type === 'offer_banner') {
      return (
        <div className="space-y-4">
          <div>
            <label className="ds-label">Offer headline</label>
            <input
              type="text"
              value={(sec.config.headline as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, headline: e.target.value }))
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Details / code / deadline</label>
            <input
              type="text"
              value={(sec.config.details as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, details: e.target.value }))
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Button label</label>
            <input
              type="text"
              value={(sec.config.button_label as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, button_label: e.target.value }))
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Button link</label>
            <input
              type="text"
              value={(sec.config.button_link as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, button_link: e.target.value }))
              }
              className="ds-input"
            />
          </div>
        </div>
      );
    }

    if (sec.type === 'newsletter') {
      return (
        <div className="space-y-4">
          <div>
            <label className="ds-label">Heading</label>
            <input
              type="text"
              value={(sec.config.heading as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, heading: e.target.value }))
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Newsletter pitch</label>
            <input
              type="text"
              value={(sec.config.pitch as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, pitch: e.target.value }))
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Button label</label>
            <input
              type="text"
              value={(sec.config.button_label as string) || ''}
              onChange={(e) =>
                updateSelectedSectionConfig((c) => ({ ...c, button_label: e.target.value }))
              }
              className="ds-input"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div>
          <label className="ds-label">Section heading</label>
          <input
            type="text"
            value={(sec.config.heading as string) || sec.label}
            onChange={(e) =>
              updateSelectedSectionConfig((c) => ({ ...c, heading: e.target.value }))
            }
            className="ds-input"
          />
        </div>
        <p className="text-[13px] text-[var(--muted)]">
          Toggle visibility on the left or reorder sections using drag handles or arrows.
        </p>
      </div>
    );
  };

  // Live Storefront Miniature Preview (Updates live as you edit)
  const renderLivePreview = () => {
    const heroSec = draftSections.find((s) => s.type === 'hero');
    const heroSlides = (heroSec?.config.slides as HeroSlide[] | undefined) || [];
    const hero = heroSlides[0];
    const widthClass =
      previewDevice === 'phone'
        ? 'max-w-[260px] mx-auto'
        : previewDevice === 'tablet'
          ? 'max-w-[340px] mx-auto'
          : 'w-full';

    return (
      <div className="rounded-[16px] bg-[var(--placeholder)] p-4 min-h-[420px] flex flex-col">
        <div
          className={`${widthClass} bg-[var(--bg)] rounded-[12px] border border-[var(--card-border)] overflow-hidden flex-1 flex flex-col transition-all`}
        >
          {draftSettings.announcement_enabled && (
            <div
              className="text-white text-[9px] font-medium text-center py-1 px-2 truncate"
              style={{ backgroundColor: draftSettings.primary_color }}
            >
              {draftSettings.announcement_text}
            </div>
          )}
          <div className="bg-white px-3 py-2 border-b border-[var(--card-border)] flex items-center justify-between text-[11px] font-bold">
            <span className="truncate">{draftSettings.business_name}</span>
            <span className="text-[9px] font-normal text-[var(--muted)]">Shop · Cart</span>
          </div>

          <div className="p-3 space-y-3 overflow-y-auto text-[10px]">
            {draftSections
              .filter((s) => s.enabled)
              .map((s) => {
                if (s.type === 'hero' && hero) {
                  return (
                    <div
                      key={s.id}
                      className={`grid gap-2 items-center ${
                        previewDevice === 'phone' ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-[12px] leading-tight text-[var(--ink)]">
                          {hero.headline}
                        </div>
                        <div className="text-[9px] text-[var(--muted)] mt-1">
                          {hero.supporting_text}
                        </div>
                        <span
                          className="inline-block mt-2 px-2.5 py-1 rounded-full text-white text-[9px] font-semibold"
                          style={{ backgroundColor: draftSettings.primary_color }}
                        >
                          {hero.button_label}
                        </span>
                      </div>
                      <div className="h-[64px] rounded-[8px] bg-[var(--placeholder)] overflow-hidden flex items-center justify-center text-[9px] text-[var(--muted)]">
                        {hero.image_url ? (
                          <img src={hero.image_url} alt="Hero" className="w-full h-full object-cover" />
                        ) : (
                          'Hero image'
                        )}
                      </div>
                    </div>
                  );
                }
                if (s.type === 'offer_banner') {
                  return (
                    <div key={s.id} className="bg-[var(--dark)] text-white rounded-[8px] p-2.5">
                      <div className="font-bold text-[10px]">
                        {(s.config.headline as string) || '[Offer headline]'}
                      </div>
                      <div className="text-[8px] text-white/75 mt-0.5">
                        {(s.config.details as string) || '[Offer details]'}
                      </div>
                    </div>
                  );
                }
                if (s.type === 'footer') {
                  return (
                    <div
                      key={s.id}
                      className="bg-[var(--dark)] text-white/80 rounded-[6px] px-2.5 py-2 text-[8px]"
                    >
                      © {draftSettings.business_name}
                    </div>
                  );
                }
                return (
                  <div
                    key={s.id}
                    className="bg-white border border-[var(--card-border)] rounded-[8px] px-2.5 py-2 flex items-center justify-between"
                  >
                    <span className="font-semibold text-[var(--ink)]">
                      {(s.config.heading as string) || s.label}
                    </span>
                    <span className="text-[8px] text-[var(--muted)]">Visible</span>
                  </div>
                );
              })}
          </div>
        </div>
        <div className="mt-2.5 text-center text-[11px] text-[var(--muted)]">
          Storefront preview updates as you edit
        </div>
      </div>
    );
  };

  const currentPage = draftPages.find((p) => p.slug === selectedPageSlug) || draftPages[0];

  const headerRight = (
    <div className="flex items-center gap-2.5">
      <span className="badge-green tabular-nums">Unlocked · {editorMinutesLeft} min left</span>
      <button
        type="button"
        onClick={() => lockEditor()}
        className="hidden md:inline-flex ds-btn-outline h-[44px] px-5 text-[14px]"
      >
        Lock now
      </button>
      <button
        type="button"
        onClick={handlePublish}
        className="hidden md:inline-flex ds-btn-primary h-[44px] px-6 text-[14px]"
      >
        Publish changes
      </button>
    </div>
  );

  return (
    <AdminLayout title="Site Editor" headerRight={headerRight}>
      {publishNotice && (
        <div className="mb-4 px-4 py-3 rounded-[12px] bg-[#DFEFE9] text-[#165B4A] text-[14px] font-medium">
          {publishNotice}
        </div>
      )}

      {/* Editor Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5 no-scrollbar">
        {EDITOR_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              touchEditorActivity();
              setActiveTab(tab.key);
            }}
            className={`ds-chip ${
              activeTab === tab.key ? 'ds-chip-active' : 'ds-chip-soft'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* HOMEPAGE TAB (Matches Screenshots 6, 7, 8) */}
      {activeTab === 'homepage' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Left column: Section list with drag handles & toggles */}
          <div className="md:col-span-5 xl:col-span-4 flex flex-col gap-2.5">
            {draftSections.map((sec, idx) => {
              const isSelected = sec.id === activeSection?.id;
              return (
                <div key={sec.id} className="flex flex-col gap-2.5">
                  <div
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropSection(idx)}
                    className={`bg-white rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'border-[1.5px] border-[var(--primary)]'
                        : 'border border-[var(--card-border)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        touchEditorActivity();
                        setSelectedSectionId(sec.id);
                      }}
                      className="flex items-center gap-2.5 flex-1 min-w-0 text-left min-h-[44px] cursor-pointer"
                    >
                      <GripVertical
                        size={16}
                        strokeWidth={2}
                        className="text-[var(--muted)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-[14px] font-bold text-[var(--ink)] truncate">
                        {sec.label}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${sec.label} up`}
                        className="w-[32px] h-[36px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp size={14} strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === draftSections.length - 1}
                        aria-label={`Move ${sec.label} down`}
                        className="w-[32px] h-[36px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown size={14} strokeWidth={2} />
                      </button>
                      <ToggleSwitch
                        checked={sec.enabled}
                        onChange={(v) => toggleSection(sec.id, v)}
                        ariaLabel={`Toggle ${sec.label}`}
                      />
                    </div>
                  </div>

                  {/* Phone inline edit form right below open section (Screenshot 6) */}
                  {isSelected && (
                    <div className="md:hidden bg-white border-[1.5px] border-[var(--primary)] rounded-[16px] p-5">
                      {renderSectionEditForm(sec, 'mobile')}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddSection}
              className="ds-btn-outline w-full mt-1"
            >
              Add section
            </button>

            {/* Mobile bottom Preview + Publish buttons (Screenshot 6) */}
            <div className="md:hidden grid grid-cols-2 gap-3 mt-4">
              <button
                type="button"
                onClick={() => setShowMobilePreview((v) => !v)}
                className="ds-btn-outline w-full"
              >
                {showMobilePreview ? 'Hide preview' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={handlePublish}
                className="ds-btn-primary w-full"
              >
                Publish
              </button>
            </div>

            {showMobilePreview && <div className="md:hidden mt-3">{renderLivePreview()}</div>}
          </div>

          {/* Middle column (Tablet/Desktop): Selected section form */}
          <div className="hidden md:block md:col-span-7 xl:col-span-4">
            {activeSection && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">
                    {activeSection.label}
                  </h2>
                  {/* Tablet preview switch inline (Screenshot 7) */}
                  <div className="xl:hidden inline-flex items-center bg-[var(--soft)] p-1 rounded-full">
                    {(['phone', 'tablet', 'desktop'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setPreviewDevice(d)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold capitalize cursor-pointer ${
                          previewDevice === d
                            ? 'bg-white text-[var(--ink)]'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ds-card">{renderSectionEditForm(activeSection, 'desktop')}</div>

                {/* Tablet live preview stacked under edit form (Screenshot 7) */}
                <div className="xl:hidden mt-4">{renderLivePreview()}</div>
              </>
            )}
          </div>

          {/* Right column (Desktop xl): Live preview with Phone/Tablet/Desktop switch (Screenshot 8) */}
          <div className="hidden xl:block xl:col-span-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[18px] font-bold text-[var(--ink)] leading-tight">
                Live preview
              </h2>
              <div className="inline-flex items-center bg-[var(--soft)] p-1 rounded-full shrink-0">
                {(['phone', 'tablet', 'desktop'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPreviewDevice(d)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold capitalize cursor-pointer ${
                      previewDevice === d
                        ? 'bg-white text-[var(--ink)]'
                        : 'text-[var(--muted)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            {renderLivePreview()}
          </div>
        </div>
      )}

      {/* BRANDING TAB */}
      {activeTab === 'branding' && (
        <div className="ds-card max-w-[640px] space-y-4">
          <h2 className="text-[18px] font-bold text-[var(--ink)]">Branding</h2>
          <div>
            <label className="ds-label">Business name</label>
            <input
              type="text"
              value={draftSettings.business_name}
              onChange={(e) => {
                touchEditorActivity();
                setDraftSettings({ ...draftSettings, business_name: e.target.value });
              }}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Primary colour</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={draftSettings.primary_color}
                onChange={(e) => {
                  touchEditorActivity();
                  setDraftSettings({ ...draftSettings, primary_color: e.target.value });
                }}
                className="w-12 h-12 rounded-[10px] border border-[var(--input-border)] cursor-pointer"
              />
              <input
                type="text"
                value={draftSettings.primary_color}
                onChange={(e) => {
                  touchEditorActivity();
                  setDraftSettings({ ...draftSettings, primary_color: e.target.value });
                }}
                className="ds-input max-w-[160px]"
              />
            </div>
          </div>
          <div>
            <span className="ds-label">Logo</span>
            <input
              ref={logoFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f || !f.type.startsWith('image/')) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    setDraftSettings({ ...draftSettings, logo_url: reader.result });
                  }
                };
                reader.readAsDataURL(f);
              }}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => logoFileRef.current?.click()}
                className="ds-chip"
              >
                Upload logo
              </button>
              {draftSettings.logo_url && (
                <button
                  type="button"
                  onClick={() => setDraftSettings({ ...draftSettings, logo_url: null })}
                  className="text-[13px] font-semibold text-[var(--muted)] underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[14px] font-medium">Show announcement bar</span>
            <ToggleSwitch
              checked={draftSettings.announcement_enabled}
              onChange={(v) => setDraftSettings({ ...draftSettings, announcement_enabled: v })}
              ariaLabel="Show announcement bar"
            />
          </div>
          <div>
            <label className="ds-label">Announcement bar text</label>
            <input
              type="text"
              value={draftSettings.announcement_text}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, announcement_text: e.target.value })
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Short footer description</label>
            <input
              type="text"
              value={draftSettings.short_description}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, short_description: e.target.value })
              }
              className="ds-input"
            />
          </div>
          <button type="button" onClick={handlePublish} className="ds-btn-primary">
            Publish changes
          </button>
        </div>
      )}

      {/* MENUS TAB */}
      {activeTab === 'menus' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {draftMenus.map((menu) => (
            <div key={menu.id} className="ds-card space-y-3">
              <h2 className="text-[17px] font-bold text-[var(--ink)]">{menu.title}</h2>
              {menu.items.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => {
                      touchEditorActivity();
                      setDraftMenus((prev) =>
                        prev.map((m) =>
                          m.id === menu.id
                            ? {
                                ...m,
                                items: m.items.map((it, i) =>
                                  i === idx ? { ...it, label: e.target.value } : it
                                ),
                              }
                            : m
                        )
                      );
                    }}
                    className="ds-input"
                    aria-label="Menu label"
                  />
                  <input
                    type="text"
                    value={item.url}
                    onChange={(e) => {
                      touchEditorActivity();
                      setDraftMenus((prev) =>
                        prev.map((m) =>
                          m.id === menu.id
                            ? {
                                ...m,
                                items: m.items.map((it, i) =>
                                  i === idx ? { ...it, url: e.target.value } : it
                                ),
                              }
                            : m
                        )
                      );
                    }}
                    className="ds-input"
                    aria-label="Menu URL"
                  />
                </div>
              ))}
            </div>
          ))}
          <div className="md:col-span-2">
            <button type="button" onClick={handlePublish} className="ds-btn-primary">
              Publish menus
            </button>
          </div>
        </div>
      )}

      {/* PAGES TAB */}
      {activeTab === 'pages' && currentPage && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 flex flex-col gap-2">
            {draftPages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setSelectedPageSlug(p.slug)}
                className={`text-left px-4 py-3.5 rounded-[14px] font-semibold text-[14px] border cursor-pointer ${
                  selectedPageSlug === p.slug
                    ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                    : 'bg-white border-[var(--card-border)] text-[var(--ink)]'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 ds-card space-y-4">
            <div>
              <label className="ds-label">Page title</label>
              <input
                type="text"
                value={currentPage.title}
                onChange={(e) => {
                  touchEditorActivity();
                  setDraftPages((prev) =>
                    prev.map((p) =>
                      p.slug === currentPage.slug ? { ...p, title: e.target.value } : p
                    )
                  );
                }}
                className="ds-input"
              />
            </div>

            {currentPage.slug === 'about' ? (
              <>
                {(currentPage.intro_paragraphs || []).map((para, idx) => (
                  <div key={idx}>
                    <label className="ds-label">Story paragraph {idx + 1}</label>
                    <textarea
                      rows={3}
                      value={para}
                      onChange={(e) => {
                        touchEditorActivity();
                        const nextParas = [...(currentPage.intro_paragraphs || [])];
                        nextParas[idx] = e.target.value;
                        setDraftPages((prev) =>
                          prev.map((p) =>
                            p.slug === currentPage.slug ? { ...p, intro_paragraphs: nextParas } : p
                          )
                        );
                      }}
                      className="ds-textarea"
                    />
                  </div>
                ))}
              </>
            ) : (
              currentPage.sections.map((sec, idx) => (
                <div
                  key={idx}
                  className="border border-[var(--card-border)] rounded-[12px] p-4 space-y-3"
                >
                  <div>
                    <label className="ds-label">Section heading</label>
                    <input
                      type="text"
                      value={sec.heading}
                      onChange={(e) => {
                        touchEditorActivity();
                        const nextSecs = [...currentPage.sections];
                        nextSecs[idx] = { ...nextSecs[idx], heading: e.target.value };
                        setDraftPages((prev) =>
                          prev.map((p) =>
                            p.slug === currentPage.slug ? { ...p, sections: nextSecs } : p
                          )
                        );
                      }}
                      className="ds-input"
                    />
                  </div>
                  <div>
                    <label className="ds-label">Section text</label>
                    <textarea
                      rows={3}
                      value={sec.body}
                      onChange={(e) => {
                        touchEditorActivity();
                        const nextSecs = [...currentPage.sections];
                        nextSecs[idx] = { ...nextSecs[idx], body: e.target.value };
                        setDraftPages((prev) =>
                          prev.map((p) =>
                            p.slug === currentPage.slug ? { ...p, sections: nextSecs } : p
                          )
                        );
                      }}
                      className="ds-textarea"
                    />
                  </div>
                </div>
              ))
            )}

            <button type="button" onClick={handlePublish} className="ds-btn-primary">
              Publish page
            </button>
          </div>
        </div>
      )}

      {/* SEO TAB */}
      {activeTab === 'seo' && (
        <div className="ds-card max-w-[600px] space-y-4">
          <h2 className="text-[18px] font-bold text-[var(--ink)]">Search engine optimisation</h2>
          <div>
            <label className="ds-label">Store SEO title</label>
            <input
              type="text"
              value={draftSettings.seo_title}
              onChange={(e) => setDraftSettings({ ...draftSettings, seo_title: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Meta description</label>
            <textarea
              rows={4}
              value={draftSettings.seo_description}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, seo_description: e.target.value })
              }
              className="ds-textarea"
            />
          </div>
          <button type="button" onClick={handlePublish} className="ds-btn-primary">
            Publish SEO settings
          </button>
        </div>
      )}

      {/* CONTACT TAB */}
      {activeTab === 'contact' && (
        <div className="ds-card max-w-[600px] space-y-4">
          <h2 className="text-[18px] font-bold text-[var(--ink)]">Contact details</h2>
          <div>
            <label className="ds-label">Shop address</label>
            <input
              type="text"
              value={draftSettings.shop_address}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, shop_address: e.target.value })
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Phone</label>
            <input
              type="text"
              value={draftSettings.contact_phone}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, contact_phone: e.target.value })
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Email</label>
            <input
              type="email"
              value={draftSettings.contact_email}
              onChange={(e) =>
                setDraftSettings({ ...draftSettings, contact_email: e.target.value })
              }
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Hours</label>
            <input
              type="text"
              value={draftSettings.shop_hours}
              onChange={(e) => setDraftSettings({ ...draftSettings, shop_hours: e.target.value })}
              className="ds-input"
            />
          </div>
          <button type="button" onClick={handlePublish} className="ds-btn-primary">
            Publish contact info
          </button>
        </div>
      )}
    </AdminLayout>
  );
}
