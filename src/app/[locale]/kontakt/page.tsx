import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { formatOrgNumber, getCompanyInfo } from '@/lib/companyInfo';
import { mailtoHref } from '@/lib/contactLinks';
import { pageMetadata } from '@/lib/seo/site';

export const revalidate = 3600;

const WEBSITE = { href: 'https://www.sjolystinnovation.no/', label: 'sjolystinnovation.no' };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    if (!isLocale(locale)) return {};
    const dict = getDictionary(locale);

    return pageMetadata({
        locale,
        path: '/kontakt',
        title: dict.contact.title,
        description: dict.contact.intro,
    });
}

// The phone number in settings is left out on purpose: support goes through email.
export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    const dict = getDictionary(locale);
    const company = await getCompanyInfo();

    const email = company.email.trim();
    const emailHref = mailtoHref(email);
    const companyName = company.legalName.trim() || company.name.trim();
    const orgNumber = company.orgNumber.trim() ? formatOrgNumber(company) : '';
    const address = company.address.trim();

    const link = 'underline underline-offset-2 hover:text-gray-600';
    const rows: { label: string; value: ReactNode }[] = [];
    if (email) rows.push({ label: dict.contact.email, value: emailHref ? <a href={emailHref} className={link}>{email}</a> : email });
    if (companyName) rows.push({ label: dict.contact.company, value: companyName });
    if (orgNumber) rows.push({ label: dict.footer.orgNumber, value: orgNumber });
    if (address) rows.push({ label: dict.contact.address, value: address });
    rows.push({
        label: dict.contact.website,
        value: <a href={WEBSITE.href} target="_blank" rel="noopener noreferrer" className={link}>{WEBSITE.label}</a>,
    });

    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
            <h1 className="text-3xl font-black text-gray-900">{dict.contact.title}</h1>
            <p className="mt-1 text-gray-600 mb-8">{dict.contact.intro}</p>

            <dl className="grid grid-cols-1 sm:grid-cols-[max-content_1fr] gap-x-6 gap-y-1 sm:gap-y-3 text-gray-900">
                {rows.map(row => (
                    <div key={row.label} className="contents">
                        <dt className="text-sm text-gray-500 sm:text-base">{row.label}</dt>
                        <dd className="mb-3 sm:mb-0 min-w-0 [overflow-wrap:anywhere]">{row.value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
