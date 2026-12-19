"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '@heroicons/react/24/outline';
import { toast } from '@sjolystinnovation/app-kit/toast';
import { fieldErrorTexts } from '@sjolystinnovation/app-kit/api';
import { TextArea, TextInput } from '@sjolystinnovation/app-kit/ui';

import aboutService, { type AboutInput, type AboutPage } from '@/services/aboutService';
import { useDictionary } from '@/i18n/DictionaryProvider';
import { move } from '@/lib/arrays';

interface LinkRow {
    key: number;
    label: string;
    url: string;
}

interface SectionRow {
    key: number;
    title: string;
    bodyMarkdown: string;
    links: LinkRow[];
}

const blank = (value: string): string | null => (value.trim() === '' ? null : value.trim());

const MAX_INTRO = 200;

const toInput = (intro: string, sections: SectionRow[]): AboutInput => ({
    intro: blank(intro),
    sections: sections.map(section => ({
        title: blank(section.title),
        bodyMarkdown: blank(section.bodyMarkdown),
        links: section.links.map(link => ({ label: link.label.trim(), url: link.url.trim() })),
    })),
});

const MAX_SECTIONS = 20;
const MAX_LINKS = 10;

const buttonClass = 'rounded-lg border border-gray-300 p-2 text-gray-600 hover:border-gray-400';
const dangerClass = 'rounded-lg border border-gray-300 p-2 text-gray-600 hover:border-red-400 hover:text-red-600';
const addClass = 'rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:border-gray-400';

const fromPage = (page: AboutPage, key: () => number): SectionRow[] =>
    page.sections.map(section => ({
        key: key(),
        title: section.title ?? '',
        bodyMarkdown: section.bodyMarkdown ?? '',
        links: section.links.map(link => ({ key: key(), label: link.label, url: link.url })),
    }));

export default function AboutEditor() {
    const { dict } = useDictionary();
    const text = dict.admin.aboutPage;

    const nextKey = useRef(1);
    const key = useCallback(() => nextKey.current++, []);

    const [intro, setIntro] = useState('');
    const [sections, setSections] = useState<SectionRow[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState('');
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    useEffect(() => {
        let cancelled = false;
        aboutService
            .get()
            .then(page => {
                if (cancelled) return;
                const rows = fromPage(page, key);
                setIntro(page.intro ?? '');
                setSections(rows);
                setSaved(JSON.stringify(toInput(page.intro ?? '', rows)));
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });
        return () => {
            cancelled = true;
        };
    }, [key]);

    const dirty = sections !== null && JSON.stringify(toInput(intro, sections)) !== saved;

    useEffect(() => {
        if (!dirty) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    if (failed) return <p className="text-gray-500">{text.loadFailed}</p>;
    if (sections === null) return <p className="text-gray-500">{dict.common.loading}</p>;

    // The API keys look like Sections[0].Links[1].Url. They are compared without case.
    const errorFor = (path: string) => errors[path.toLowerCase()]?.join(' ');

    // Errors are indexed by position, so a move, add or remove makes them stale.
    const changeSections = (change: (rows: SectionRow[]) => SectionRow[]) => {
        setErrors({});
        setSections(rows => rows && change(rows));
    };

    const clearError = (path: string) =>
        setErrors(current => {
            const rest = { ...current };
            delete rest[path.toLowerCase()];
            return rest;
        });

    const patchSection = (index: number, field: 'title' | 'bodyMarkdown', value: string) => {
        clearError(`sections[${index}].${field}`);
        setSections(rows => rows && rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
    };

    const patchLinks = (index: number, change: (links: LinkRow[]) => LinkRow[]) =>
        changeSections(rows => rows.map((row, i) => (i === index ? { ...row, links: change(row.links) } : row)));

    const patchLink = (index: number, linkIndex: number, field: 'label' | 'url', value: string) => {
        clearError(`sections[${index}].links[${linkIndex}].${field}`);
        setSections(rows =>
            rows && rows.map((row, i) => (i === index ? { ...row, links: row.links.map((link, j) => (j === linkIndex ? { ...link, [field]: value } : link)) } : row)),
        );
    };

    const onSave = async () => {
        const missing: Record<string, string[]> = {};
        if (intro.trim().length > MAX_INTRO) missing.intro = [text.introTooLong];
        sections.forEach((section, i) =>
            section.links.forEach((link, j) => {
                if (link.label.trim() === '') missing[`sections[${i}].links[${j}].label`] = [text.required];
                if (link.url.trim() === '') missing[`sections[${i}].links[${j}].url`] = [text.required];
            }),
        );
        if (Object.keys(missing).length > 0) {
            setErrors(missing);
            toast.error(text.required);
            return;
        }
        setSaving(true);
        try {
            const page = await aboutService.save(toInput(intro, sections));
            const rows = fromPage(page, key);
            setIntro(page.intro ?? '');
            setSections(rows);
            setSaved(JSON.stringify(toInput(page.intro ?? '', rows)));
            setErrors({});
            toast.success(text.saved);
        } catch (err) {
            const fields = Object.fromEntries(Object.entries(fieldErrorTexts(err, {})).map(([field, list]) => [field.toLowerCase(), list]));
            setErrors(fields);
            const first = Object.values(fields)[0]?.[0];
            toast.error(first ?? text.saveFailed);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="font-bold text-gray-900">{text.heading}</h2>
                <p className="mt-1 text-sm text-gray-600">{text.description}</p>
                <p className="mt-1 text-sm text-gray-600">{text.alwaysShown}</p>
            </div>

            <TextInput
                label={text.intro}
                value={intro}
                aria-describedby="about-intro-hint"
                error={errorFor('intro')}
                onChange={e => {
                    clearError('intro');
                    setIntro(e.target.value);
                }}
            />
            <p id="about-intro-hint" className="-mt-4 text-xs text-gray-500">{text.introHint}</p>

            {errorFor('sections') && <p role="alert" className="text-sm text-red-600">{errorFor('sections')}</p>}
            {sections.length === 0 && <p className="text-sm text-gray-500">{text.empty}</p>}

            {sections.map((section, index) => (
                <section key={section.key} aria-label={`${text.section} ${index + 1}`} className="rounded-2xl border border-gray-200 p-4 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-gray-900">{`${text.section} ${index + 1}`}</h3>
                        <div className="flex gap-1">
                            <button type="button" aria-label={text.moveSectionUp} onClick={() => changeSections(rows => move(rows, index, index - 1))} className={buttonClass}>
                                <ArrowUpIcon className="h-4 w-4" />
                            </button>
                            <button type="button" aria-label={text.moveSectionDown} onClick={() => changeSections(rows => move(rows, index, index + 1))} className={buttonClass}>
                                <ArrowDownIcon className="h-4 w-4" />
                            </button>
                            <button type="button" aria-label={text.removeSection} onClick={() => changeSections(rows => rows.filter((_, i) => i !== index))} className={dangerClass}>
                                <TrashIcon className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                    {errorFor(`sections[${index}]`) && <p role="alert" className="text-sm text-red-600">{errorFor(`sections[${index}]`)}</p>}

                    <TextInput
                        label={text.sectionTitle}
                        value={section.title}
                        error={errorFor(`sections[${index}].title`)}
                        onChange={e => patchSection(index, 'title', e.target.value)}
                    />
                    <div>
                        <TextArea
                            label={text.body}
                            value={section.bodyMarkdown}
                            error={errorFor(`sections[${index}].bodyMarkdown`)}
                            onChange={e => patchSection(index, 'bodyMarkdown', e.target.value)}
                        />
                        <p className="mt-1 text-xs text-gray-500">{text.bodyHint}</p>
                    </div>

                    <div className="space-y-3">
                        <h4 className="text-sm font-medium text-gray-700">{text.links}</h4>
                        {section.links.map((link, linkIndex) => (
                            <div key={link.key} className="grid grid-cols-1 sm:grid-cols-[1fr_2fr_auto] gap-2 items-end">
                                <TextInput
                                    label={text.linkLabel}
                                    value={link.label}
                                    error={errorFor(`sections[${index}].links[${linkIndex}].label`)}
                                    onChange={e => patchLink(index, linkIndex, 'label', e.target.value)}
                                />
                                <TextInput
                                    label={text.linkUrl}
                                    value={link.url}
                                    error={errorFor(`sections[${index}].links[${linkIndex}].url`)}
                                    onChange={e => patchLink(index, linkIndex, 'url', e.target.value)}
                                />
                                <div className="flex gap-1 pb-1">
                                    <button type="button" aria-label={text.moveLinkUp} onClick={() => patchLinks(index, links => move(links, linkIndex, linkIndex - 1))} className={buttonClass}>
                                        <ArrowUpIcon className="h-4 w-4" />
                                    </button>
                                    <button type="button" aria-label={text.moveLinkDown} onClick={() => patchLinks(index, links => move(links, linkIndex, linkIndex + 1))} className={buttonClass}>
                                        <ArrowDownIcon className="h-4 w-4" />
                                    </button>
                                    <button type="button" aria-label={text.removeLink} onClick={() => patchLinks(index, links => links.filter(l => l.key !== link.key))} className={dangerClass}>
                                        <TrashIcon className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                        <button type="button" onClick={() => patchLinks(index, links => [...links, { key: key(), label: '', url: '' }])} disabled={section.links.length >= MAX_LINKS} className={`${addClass} disabled:opacity-50`}>
                            {text.addLink}
                        </button>
                    </div>
                </section>
            ))}

            <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => changeSections(rows => [...rows, { key: key(), title: '', bodyMarkdown: '', links: [] }])} disabled={sections.length >= MAX_SECTIONS} className={`${addClass} disabled:opacity-50`}>
                    {text.addSection}
                </button>
                <button type="button" onClick={onSave} disabled={saving} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                    {saving ? dict.common.saving : dict.common.save}
                </button>
                {dirty && <span className="text-sm text-gray-500">{text.unsaved}</span>}
            </div>
        </div>
    );
}
