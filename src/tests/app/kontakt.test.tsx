import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import ContactPage from '@/app/[locale]/kontakt/page';
import type { CompanyInfo } from '@/lib/companyInfo';

const COMPANY_INFO: CompanyInfo = {
    name: 'Pyttogpanne',
    legalName: 'Sjølyst Innovation AS',
    orgNumber: '123456789',
    vatRegistered: true,
    address: 'Mårvegen 21A, 4347 LYE',
    streetAddress: 'Mårvegen 21A',
    postalCode: '4347',
    addressLocality: 'LYE',
    addressRegion: 'Rogaland',
    email: 'sondre@sjolystinnovation.no',
    phone: '90987114',
};

function mockCompany(company: Partial<CompanyInfo>) {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
        new Response(JSON.stringify(company), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
}

async function renderPage() {
    render(await ContactPage({ params: Promise.resolve({ locale: 'no' }) }));
}

afterEach(() => vi.restoreAllMocks());

describe('contact page', () => {
    it('shows the email as a mailto link and the company details', async () => {
        mockCompany(COMPANY_INFO);
        await renderPage();

        expect(screen.getByRole('heading', { level: 1, name: 'Kontakt' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'sondre@sjolystinnovation.no' }))
            .toHaveAttribute('href', 'mailto:sondre@sjolystinnovation.no');
        expect(screen.getByText('Sjølyst Innovation AS')).toBeInTheDocument();
        expect(screen.getByText('123456789 MVA')).toBeInTheDocument();
        expect(screen.getByText('Mårvegen 21A, 4347 LYE')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'sjolystinnovation.no' }))
            .toHaveAttribute('href', 'https://www.sjolystinnovation.no/');
    });

    it('never shows the phone number', async () => {
        mockCompany(COMPANY_INFO);
        await renderPage();

        expect(screen.queryByText(/90987114/)).not.toBeInTheDocument();
        expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    });

    it('hides a row whose value is empty', async () => {
        mockCompany({ ...COMPANY_INFO, email: '', orgNumber: '', address: '' });
        await renderPage();

        expect(screen.queryByText('E-post')).not.toBeInTheDocument();
        expect(screen.queryByText('Org.nr')).not.toBeInTheDocument();
        expect(screen.queryByText('Adresse')).not.toBeInTheDocument();
        expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
        expect(screen.getByText('Sjølyst Innovation AS')).toBeInTheDocument();
    });

    it('shows an email it cannot link as plain text', async () => {
        mockCompany({ ...COMPANY_INFO, email: 'post @example.no' });
        await renderPage();

        expect(screen.getByText('post @example.no')).toBeInTheDocument();
        expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
    });
});
