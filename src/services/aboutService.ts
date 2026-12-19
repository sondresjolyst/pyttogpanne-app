import axiosInstance from './axiosInstance';
import { request } from '@sjolystinnovation/app-kit/api';

export interface AboutLink {
    id: number;
    label: string;
    url: string;
}

export interface AboutSection {
    id: number;
    title: string | null;
    bodyMarkdown: string | null;
    links: AboutLink[];
}

export interface AboutPage {
    intro: string | null;
    sections: AboutSection[];
}

export interface AboutLinkInput {
    label: string;
    url: string;
}

export interface AboutSectionInput {
    title?: string | null;
    bodyMarkdown?: string | null;
    links: AboutLinkInput[];
}

export interface AboutInput {
    intro?: string | null;
    sections: AboutSectionInput[];
}

const aboutService = {
    get: () => request(() => axiosInstance.get<AboutPage>('/about'), 'Kunne ikke laste om-siden'),

    save: (input: AboutInput) => request(() => axiosInstance.put<AboutPage>('/about', input), 'Kunne ikke lagre om-siden'),
};

export default aboutService;
