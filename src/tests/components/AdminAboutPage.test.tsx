import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { request } from '@sjolystinnovation/app-kit/api';
import { resetTestMocks, toastSpies } from '@sjolystinnovation/app-kit/testing';
import AdminAboutPage from '@/app/[locale]/(protected)/admin/about/page';
import { DictionaryProvider } from '@/i18n/DictionaryProvider';
import { getDictionary } from '@/i18n/dictionaries';

const dict = getDictionary('no').admin.aboutPage;
const get = vi.fn();
const save = vi.fn();

vi.mock('@/services/aboutService', () => ({
    default: {
        get: (...args: unknown[]) => get(...args),
        save: (...args: unknown[]) => save(...args),
    },
}));
vi.mock('sonner', async () => (await import('@sjolystinnovation/app-kit/testing')).toastMock());

const seed = {
    intro: 'Velkommen',
    sections: [
        { id: 1, title: null, bodyMarkdown: 'Turmat laget i én panne.', links: [{ id: 10, label: '@pyttogpanne', url: 'https://www.instagram.com/pyttogpanne/' }] },
    ],
};

const twoSections = {
    intro: null,
    sections: [
        { id: 1, title: 'Først', bodyMarkdown: 'A', links: [{ id: 10, label: 'En', url: 'https://en.no/' }, { id: 11, label: 'To', url: 'https://to.no/' }] },
        { id: 2, title: 'Så', bodyMarkdown: 'B', links: [{ id: 12, label: 'Tre', url: 'https://tre.no/' }] },
    ],
};

// The Error that the service throws for the API's validation problem.
const refused = () =>
    request(
        () =>
            Promise.reject(
                Object.assign(new Error('Request failed with status code 400'), {
                    isAxiosError: true,
                    response: { status: 400, data: { errors: { 'Sections[0].Links[0].Url': ['Lenken må starte med https://.'] } } },
                }),
            ),
        'Failed',
    ).catch((e: unknown) => e);

const renderPage = () =>
    render(
        <DictionaryProvider locale="no">
            <AdminAboutPage />
        </DictionaryProvider>,
    );

const sectionCard = (n: number) => screen.getByRole('region', { name: `${dict.section} ${n}` });
const saveButton = () => screen.getByRole('button', { name: getDictionary('no').common.save });

describe('admin about page', () => {
    beforeEach(() => {
        resetTestMocks();
        get.mockReset().mockResolvedValue(seed);
        save.mockReset().mockResolvedValue(seed);
    });

    it('loads and shows the seed section text and link label', async () => {
        renderPage();

        expect(await screen.findByDisplayValue('Turmat laget i én panne.')).toBeInTheDocument();
        expect(screen.getByDisplayValue('@pyttogpanne')).toBeInTheDocument();
        expect(screen.getByDisplayValue('https://www.instagram.com/pyttogpanne/')).toBeInTheDocument();
    });

    it('adds an empty section and a link row in it', async () => {
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');

        await userEvent.click(screen.getByRole('button', { name: dict.addSection }));
        const card = sectionCard(2);
        expect(within(card).getByLabelText(dict.sectionTitle)).toHaveValue('');
        expect(within(card).queryByLabelText(dict.linkLabel)).not.toBeInTheDocument();

        await userEvent.click(within(card).getByRole('button', { name: dict.addLink }));
        expect(within(sectionCard(2)).getByLabelText(dict.linkLabel)).toHaveValue('');
        expect(within(sectionCard(1)).getAllByLabelText(dict.linkLabel)).toHaveLength(1);
    });

    it('saves sections in the new order after moving a section up', async () => {
        get.mockResolvedValue(twoSections);
        renderPage();
        await screen.findByDisplayValue('Først');

        await userEvent.click(within(sectionCard(2)).getByRole('button', { name: dict.moveSectionUp }));
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        const sent = save.mock.calls[0][0].sections;
        expect(sent.map((s: { title: string }) => s.title)).toEqual(['Så', 'Først']);
    });

    it('moves a link inside its own section only', async () => {
        get.mockResolvedValue(twoSections);
        renderPage();
        await screen.findByDisplayValue('Først');

        await userEvent.click(within(sectionCard(1)).getAllByRole('button', { name: dict.moveLinkDown })[0]);
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        const sent = save.mock.calls[0][0].sections;
        expect(sent[0].links.map((l: { label: string }) => l.label)).toEqual(['To', 'En']);
        expect(sent[1].links.map((l: { label: string }) => l.label)).toEqual(['Tre']);
    });

    it('leaves a removed section out of the payload', async () => {
        get.mockResolvedValue(twoSections);
        renderPage();
        await screen.findByDisplayValue('Først');

        await userEvent.click(within(sectionCard(1)).getByRole('button', { name: dict.removeSection }));
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save.mock.calls[0][0].sections.map((s: { title: string }) => s.title)).toEqual(['Så']);
    });

    it('sends exactly title, text and links, with empty strings as null', async () => {
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');

        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save).toHaveBeenCalledWith({
            intro: 'Velkommen',
            sections: [{ title: null, bodyMarkdown: 'Turmat laget i én panne.', links: [{ label: '@pyttogpanne', url: 'https://www.instagram.com/pyttogpanne/' }] }],
        });
    });

    it('can save an empty list', async () => {
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');

        await userEvent.click(within(sectionCard(1)).getByRole('button', { name: dict.removeSection }));
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalledWith({ intro: 'Velkommen', sections: [] }));
    });

    it('shows a 400 next to the url field and keeps all edits', async () => {
        save.mockRejectedValueOnce(await refused());
        renderPage();
        const text = await screen.findByDisplayValue('Turmat laget i én panne.');
        await userEvent.type(text, ' Mer.');
        await userEvent.click(screen.getByRole('button', { name: dict.addSection }));

        await userEvent.click(saveButton());

        const url = within(sectionCard(1)).getByLabelText(dict.linkUrl);
        await waitFor(() => expect(url).toHaveAccessibleDescription('Lenken må starte med https://.'));
        expect(screen.getByDisplayValue('Turmat laget i én panne. Mer.')).toBeInTheDocument();
        expect(sectionCard(2)).toBeInTheDocument();
    });

    it('clears a stale error when the sections are moved', async () => {
        get.mockResolvedValue(twoSections);
        save.mockRejectedValueOnce(await refused());
        renderPage();
        await screen.findByDisplayValue('Først');
        await userEvent.click(saveButton());
        const url = within(sectionCard(1)).getAllByLabelText(dict.linkUrl)[0];
        await waitFor(() => expect(url).toHaveAccessibleDescription('Lenken må starte med https://.'));

        await userEvent.click(within(sectionCard(1)).getByRole('button', { name: dict.moveSectionDown }));

        for (const field of screen.getAllByLabelText(dict.linkUrl)) expect(field).not.toHaveAccessibleDescription('Lenken må starte med https://.');
    });

    it('clears only the edited field error', async () => {
        save.mockRejectedValueOnce(await refused());
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');
        await userEvent.click(saveButton());
        const url = within(sectionCard(1)).getByLabelText(dict.linkUrl);
        await waitFor(() => expect(url).toHaveAccessibleDescription('Lenken må starte med https://.'));

        await userEvent.type(url, 'x');

        expect(url).not.toHaveAccessibleDescription('Lenken må starte med https://.');
    });

    it('disables adding a section at 20 and a link at 10', async () => {
        get.mockResolvedValue({
            sections: Array.from({ length: 20 }, (_, i) => ({
                id: i + 1,
                title: `S${i}`,
                bodyMarkdown: null,
                links: i === 0 ? Array.from({ length: 10 }, (_, j) => ({ id: 100 + j, label: `L${j}`, url: 'https://a.no/' })) : [],
            })),
        });
        renderPage();
        await screen.findByDisplayValue('S0');

        expect(screen.getByRole('button', { name: dict.addSection })).toBeDisabled();
        expect(within(sectionCard(1)).getByRole('button', { name: dict.addLink })).toBeDisabled();
        expect(within(sectionCard(2)).getByRole('button', { name: dict.addLink })).toBeEnabled();
    });

    it('shows the Norwegian save error when the save fails without field errors', async () => {
        save.mockRejectedValueOnce(new Error('Failed to save the about page'));
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');

        await userEvent.click(saveButton());

        await waitFor(() => expect(toastSpies.error).toHaveBeenCalledWith(dict.saveFailed));
    });

    it('loads the intro and sends it trimmed', async () => {
        renderPage();
        const intro = await screen.findByLabelText(dict.intro);
        expect(intro).toHaveValue('Velkommen');
        expect(intro).toHaveAccessibleDescription(dict.introHint);

        await userEvent.clear(intro);
        await userEvent.type(intro, '  Hei der  ');
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save.mock.calls[0][0].intro).toBe('Hei der');
    });

    it('sends a blank intro as null', async () => {
        renderPage();
        const intro = await screen.findByLabelText(dict.intro);

        await userEvent.clear(intro);
        await userEvent.type(intro, '   ');
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save.mock.calls[0][0].intro).toBeNull();
    });

    it('shows an intro error next to the intro field', async () => {
        save.mockRejectedValueOnce(
            await request(
                () =>
                    Promise.reject(
                        Object.assign(new Error('Request failed with status code 400'), {
                            isAxiosError: true,
                            response: { status: 400, data: { errors: { Intro: ['Introteksten kan ha maks 200 tegn'] } } },
                        }),
                    ),
                'Failed',
            ).catch((e: unknown) => e),
        );
        renderPage();
        const intro = await screen.findByLabelText(dict.intro);

        await userEvent.click(saveButton());

        await waitFor(() => expect(intro).toHaveAccessibleDescription(expect.stringContaining('Introteksten kan ha maks 200 tegn')));
    });

    it('trims the text before sending', async () => {
        renderPage();
        const body = await screen.findByDisplayValue('Turmat laget i én panne.');

        await userEvent.type(body, '  ');
        await userEvent.click(saveButton());

        await waitFor(() => expect(save).toHaveBeenCalled());
        expect(save.mock.calls[0][0].sections[0].bodyMarkdown).toBe('Turmat laget i én panne.');
    });

    it('blocks the save while a link row is incomplete', async () => {
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');
        await userEvent.click(within(sectionCard(1)).getByRole('button', { name: dict.addLink }));
        await userEvent.click(saveButton());

        const [, label] = within(sectionCard(1)).getAllByLabelText(dict.linkLabel);
        const [, url] = within(sectionCard(1)).getAllByLabelText(dict.linkUrl);
        expect(label).toHaveAccessibleDescription(dict.required);
        expect(url).toHaveAccessibleDescription(dict.required);
        expect(save).not.toHaveBeenCalled();
    });

    it('blocks the save when the intro is over 200 characters', async () => {
        renderPage();
        const intro = await screen.findByLabelText(dict.intro);

        await userEvent.clear(intro);
        await userEvent.click(intro);
        await userEvent.paste('a'.repeat(201));
        await userEvent.click(saveButton());

        expect(intro).toHaveAccessibleDescription(expect.stringContaining(dict.introTooLong));
        expect(save).not.toHaveBeenCalled();
    });

    it('clears the required message when the link field is filled', async () => {
        renderPage();
        await screen.findByDisplayValue('Turmat laget i én panne.');
        await userEvent.click(within(sectionCard(1)).getByRole('button', { name: dict.addLink }));
        await userEvent.click(saveButton());
        const label = within(sectionCard(1)).getAllByLabelText(dict.linkLabel)[1];
        expect(label).toHaveAccessibleDescription(dict.required);

        await userEvent.type(label, 'Ny');

        expect(label).not.toHaveAccessibleDescription(dict.required);
    });

    it('says that the legal links and the company line are always shown', async () => {
        renderPage();

        expect(await screen.findByText(dict.alwaysShown)).toBeInTheDocument();
    });
});
