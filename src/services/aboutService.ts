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
    sections: AboutSectionInput[];
}

const aboutService = {
    get: () => request(() => axiosInstance.get<AboutPage>('/about'), 'Failed to load the about page'),

    save: (input: AboutInput) => request(() => axiosInstance.put<AboutPage>('/about', input), 'Failed to save the about page'),
};

export default aboutService;
