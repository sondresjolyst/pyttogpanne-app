import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { request } from '@sjolystinnovation/app-kit/api';
import AdminSettingsPage from '@/app/[locale]/(protected)/admin/settings/page';
import { DictionaryProvider } from '@/i18n/DictionaryProvider';

const updateBranding = vi.fn();

vi.mock('@/services/settingsService', () => ({
    default: { get: vi.fn().mockResolvedValue({}), update: vi.fn() },
}));
vi.mock('@/services/brandingService', () => ({
    default: { update: (...args: unknown[]) => updateBranding(...args) },
}));

// The Error that the branding service throws when the API refuses a file.
const refused = (code: string) =>
    request(
        () =>
            Promise.reject(
                Object.assign(new Error('Request failed with status code 400'), {
                    isAxiosError: true,
                    response: {
                        status: 400,
                        data: {
                            errors: { Logo: ['The image must be a PNG, JPEG, WebP, GIF or ICO file of at most 2 MB.'] },
                            codes: { Logo: [code] },
                            limits: {},
                        },
                    },
                }),
            ),
        'Failed',
    ).catch((e: unknown) => e);

describe('the admin settings page', () => {
    it('shows the branding form in Norwegian', async () => {
        render(
            <DictionaryProvider locale="no">
                <AdminSettingsPage />
            </DictionaryProvider>,
        );

        expect(await screen.findByRole('heading', { name: 'Logo og ikon' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Lagre logo og ikon' })).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: 'Velg fil' })).toHaveLength(2);
        expect(screen.queryByText('Branding')).not.toBeInTheDocument();
    });

    it('shows a refused logo in Norwegian', async () => {
        updateBranding.mockRejectedValueOnce(await refused('invalidImage')).mockRejectedValueOnce(await refused('imageTooLarge'));
        render(
            <DictionaryProvider locale="no">
                <AdminSettingsPage />
            </DictionaryProvider>,
        );
        const logo = await screen.findByLabelText('Logo');
        await userEvent.upload(logo, new File(['x'], 'logo.png', { type: 'image/png' }));

        await userEvent.click(screen.getByRole('button', { name: 'Lagre logo og ikon' }));
        await waitFor(() => expect(logo).toHaveAccessibleDescription('Ugyldig filformat. Last opp en bildefil.'));

        await userEvent.click(screen.getByRole('button', { name: 'Lagre logo og ikon' }));
        await waitFor(() => expect(logo).toHaveAccessibleDescription('Filen er for stor. Last opp en fil på 2 MB eller mindre.'));
        expect(screen.queryByText(/PNG, JPEG, WebP, GIF or ICO/)).not.toBeInTheDocument();
    });
});
