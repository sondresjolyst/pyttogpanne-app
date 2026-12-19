import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AdminOverview from '@/app/[locale]/(protected)/admin/page';
import { DictionaryProvider } from '@/i18n/DictionaryProvider';

describe('admin start page', () => {
    it('links to the about page editor', () => {
        render(
            <DictionaryProvider locale="no">
                <AdminOverview />
            </DictionaryProvider>,
        );

        const link = screen.getByRole('link', { name: /Om-siden/ });
        expect(link).toHaveAttribute('href', '/no/admin/about');
        expect(link).toHaveTextContent('Tekst og knapper på Om-siden i appen.');
    });
});
