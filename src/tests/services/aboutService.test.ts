import { describe, it, expect, beforeEach, vi } from 'vitest';
import aboutService, { type AboutInput, type AboutPage } from '@/services/aboutService';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));

vi.mock('@/services/axiosInstance', () => ({ default: api }));

const page: AboutPage = {
    intro: 'Turmat laget i én panne.',
    sections: [{ id: 1, title: null, bodyMarkdown: 'Turmat laget i én panne.', links: [{ id: 2, label: '@pyttogpanne', url: 'https://www.instagram.com/pyttogpanne/' }] }],
};

describe('about service', () => {
    beforeEach(() => {
        api.get.mockReset();
        api.put.mockReset();
    });

    it('loads the page from GET /about', async () => {
        api.get.mockResolvedValueOnce({ data: page });

        await expect(aboutService.get()).resolves.toEqual(page);
        expect(api.get).toHaveBeenCalledWith('/about');
    });

    it('saves the input with PUT /about', async () => {
        const input: AboutInput = { sections: [{ title: null, bodyMarkdown: 'Hei', links: [{ label: 'A', url: 'https://a.no' }] }] };
        api.put.mockResolvedValueOnce({ data: page });

        await expect(aboutService.save(input)).resolves.toEqual(page);
        expect(api.put).toHaveBeenCalledWith('/about', input);
    });
});
